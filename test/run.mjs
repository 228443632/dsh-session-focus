#!/usr/bin/env node
/**
 * Headless acceptance run for the session-focus bundle.
 *
 * Starts a throwaway HTTP server for test/harness.html, drives it through a
 * temporary headless Chrome over CDP, prints every assertion and saves one
 * screenshot per stage under .dsh/tmp/session-focus-test/shots/.
 *
 * Usage: node test/run.mjs            (CHROME_PATH overrides the browser)
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const OUT = resolve(ROOT, '.dsh/tmp/session-focus-test');
const SHOTS = join(OUT, 'shots');
const PROFILE = join(OUT, 'chrome-profile');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function freePort() {
  return new Promise((res, rej) => {
    const srv = net.createServer();
    srv.on('error', rej);
    srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => res(p)); });
  });
}

async function waitHttp(url, timeout) {
  const t0 = Date.now();
  for (;;) {
    try { const r = await fetch(url); if (r.ok) return r; } catch (e) { /* retry */ }
    if (Date.now() - t0 > timeout) throw new Error('timeout waiting for ' + url);
    await sleep(120);
  }
}

if (!existsSync(CHROME)) {
  console.error('Chrome not found at ' + CHROME + ' (set CHROME_PATH)');
  process.exit(2);
}
rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });
rmSync(PROFILE, { recursive: true, force: true });

const PORT = await freePort();
const CDP_PORT = await freePort();
const pageUrl = `http://127.0.0.1:${PORT}/test/harness.html`;

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  `--user-data-dir=${PROFILE}`, `--remote-debugging-port=${CDP_PORT}`,
  '--window-size=420,760', 'about:blank',
], { stdio: 'ignore' });

let ws;
let exitCode = 2;
try {
  await waitHttp(pageUrl, 6000);
  let page;
  const t0 = Date.now();
  while (!page) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      page = list.find(t => t.type === 'page');
    } catch (e) { /* not up yet */ }
    if (page) break;
    if (Date.now() - t0 > 9000) throw new Error('timeout waiting for Chrome DevTools target');
    await sleep(150);
  }

  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('CDP socket error')); });

  let seq = 0;
  const pending = new Map();
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve: ok, reject: bad } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) bad(new Error(JSON.stringify(message.error)));
      else ok(message.result);
    }
  };
  const send = (method, params = {}) => new Promise((ok, bad) => {
    const id = ++seq;
    pending.set(id, { resolve: ok, reject: bad });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error('page exception: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result ? r.result.value : undefined;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 420, height: 760, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url: pageUrl });

  const boot = Date.now();
  for (;;) {
    const ok = await evaluate("document.readyState === 'complete' && Array.isArray(window.__stages) && window.__stages.length > 0");
    if (ok) break;
    if (Date.now() - boot > 8000) throw new Error('harness did not boot: ' + await evaluate('document.body.innerText.slice(0, 300)'));
    await sleep(120);
  }

  const stages = await evaluate('window.__stages');
  console.log(`harness ready: ${stages.length} stages → ${pageUrl}\n`);

  let total = 0;
  let failed = 0;
  for (let i = 0; i < stages.length; i += 1) {
    const out = await evaluate(`window.__runStage(${i})`, true);
    const name = out.name || stages[i].name;
    console.log(`── [${i}] ${name} ──`);
    if (out.error) { console.log('  ✗ THREW: ' + out.error); failed += 1; }
    for (const r of out.results) {
      total += 1;
      if (r.ok) console.log(`  ✓ ${r.name}`);
      else { failed += 1; console.log(`  ✗ ${r.name}${r.detail ? '  → ' + r.detail : ''}`); }
    }
    if (out.info && Object.keys(out.info).length) console.log('  ℹ ' + JSON.stringify(out.info));
    if (name !== 'cleanup') {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(SHOTS, `${String(i).padStart(2, '0')}-${name}.png`), Buffer.from(shot.data, 'base64'));
    }
  }
  console.log(`\n${failed === 0 ? 'ALL PASS' : 'FAILED'} — ${total - failed}/${total} assertions passed`);
  console.log(`screenshots: ${SHOTS}`);
  exitCode = failed === 0 ? 0 : 1;
} catch (error) {
  console.error('runner error:', error && error.stack ? error.stack : error);
} finally {
  try { if (ws && ws.readyState === 1) ws.close(); } catch (e) { /* ignore */ }
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
  await sleep(300);
  try { rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  process.exit(exitCode);
}
