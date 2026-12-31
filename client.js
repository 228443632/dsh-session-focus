/**
 * Browser half of the session-focus bundle.
 *
 * The stock Workspace browser owns the whole `sidebar.workspaces` region and
 * offers no seat inside its section header or its recursive Workspace tree.
 * This module therefore enhances that region from the outside:
 *
 *   - live Session rows are recognised from the host's own `running` facts
 *     (`uiSession:sessionStatus` associated service, falling back to summary.running and to
 *     the rendered `data-state="ongoing"` StateDot);
 *   - every Workspace row that owns or contains a live Session gets a tint,
 *     strongest on the nearest ancestor and lighter further up. The owning
 *     group is resolved from the Session model, so a FOLDED Workspace (whose
 *     rows are not mounted at all) still lights up together with all of its
 *     mounted ancestors;
 *   - a locate button is inserted before the header's search control. Pressing
 *     it resolves the current main-view Session from `sessions.list`, leaves
 *     content search, unfolds folded Workspace groups (or overflow rows) until
 *     the Session row exists, scrolls it into view and spotlights it briefly.
 *
 * Only stable host data attributes are read
 * (`data-sidebar-list-area`, `data-sidebar-workspace-header`, `data-row-key`,
 * `aria-expanded`, `aria-selected`, `role="treeitem"`, `data-state="ongoing"`).
 * No host stylesheet, class name or package module is imported.
 */
window.__ModuleLoader__.load({
  id: 'dsh-session-focus',
  factory() {
    'use strict';

    const STYLE_ATTR = 'data-dsh-sf-style';
    const BTN_ATTR = 'data-dsh-sf-locate-btn';
    const RUN_ATTR = 'data-dsh-sf-run';
    const ANC_ATTR = 'data-dsh-sf-ancestor';
    const DEPTH_ATTR = 'data-dsh-sf-depth';
    const LOCATED_ATTR = 'data-dsh-sf-located';
    const LIST_AREA = '[data-sidebar-list-area]';
    const HEADER = '[data-sidebar-workspace-header]';
    const LOCATE_HOLD_MS = 2800;
    const MAX_REVEAL_STEPS = 48;

    const COPY = {
      label: '定位当前会话',
      labelDisabled: '定位当前会话（当前没有会话）',
      hint: '定位当前会话',
      hintNone: '当前没有可定位的会话',
    };

    const ICON_SVG = [
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true" focusable="false">',
      '<circle cx="12" cy="12" r="6.25" stroke="currentColor" stroke-width="1.6"/>',
      '<circle class="dsh-sf-locate-core" cx="12" cy="12" r="1.9" fill="currentColor"/>',
      '<path d="M12 2.25v3.5M12 18.25v3.5M2.25 12h3.5M18.25 12h3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      '</svg>',
    ].join('');

    const CSS_TEXT = `
/* ── Locate current session button ─────────────────────────────────────── */
[${BTN_ATTR}] {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-left: auto;
  margin-right: 2px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #6b7280);
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}
[${BTN_ATTR}]:hover:not(:disabled) {
  background-color: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.06));
  color: var(--dsw-alias-label-primary, #111827);
}
[${BTN_ATTR}]:active:not(:disabled) { transform: scale(0.94); }
[${BTN_ATTR}]:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: -2px;
}
[${BTN_ATTR}]:disabled { opacity: 0.38; cursor: default; }
[${BTN_ATTR}] svg { display: block; pointer-events: none; }
[${BTN_ATTR}][data-dsh-sf-active="1"] .dsh-sf-locate-core {
  fill: var(--dsw-alias-state-business-primary, #4d6bfe);
  animation: dsh-sf-core 1.8s ease-in-out infinite;
}
@keyframes dsh-sf-core {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

/* The button is a direct child of the header, inserted right before the search
   wrapper. The wrapper carries margin-left:auto; hand that auto margin to the
   button so the two sit together on the right, with a small explicit gap on
   top of the host's flex gap. (The button's own margin-right:2px does that.) */
[data-sidebar-workspace-header]:has(> [${BTN_ATTR}]) > [${BTN_ATTR}] + div {
  margin-left: 0;
}
/* Collapsed rail has no search slot; the button is hidden there. The
   expanded-search case is handled in JS so other header buttons that carry
   aria-expanded (view options menu) never hide it by accident. */
[data-sidebar-workspace-header]:not(:has(button[aria-expanded])) > [${BTN_ATTR}] {
  display: none;
}

/* ── Gap between lit rows ──────────────────────────────────────────────── */
/* Rows are 32px border-box boxes. Transparent block borders + padding-box
   clipping inset the painted highlight by 2px top and bottom, so a running
   row and its lit ancestors keep a visible gap instead of fusing into one slab. */
[data-sidebar-list-area] [${RUN_ATTR}="1"],
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"],
[data-sidebar-list-area] [data-row-key^="session:"][aria-selected="true"],
[data-sidebar-list-area] [${LOCATED_ATTR}="1"] {
  border-block: 2px solid transparent;
  background-clip: padding-box;
}

/* ── Selected session row ──────────────────────────────────────────────── */
/* Only the session row that carries aria-selected="true" gets the flowing
   2px border. The ring is a masked pseudo-element so the row itself keeps its
   32px box; the right-edge bar stays exclusive to running sessions. */
@property --dsh-sf-angle {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}
@keyframes dsh-sf-flow {
  to { --dsh-sf-angle: 360deg; }
}
[data-sidebar-list-area] [data-row-key^="session:"][aria-selected="true"] {
  --dsh-sf-accent: var(--dsw-alias-state-business-primary, #4d6bfe);
  position: relative;
  z-index: 1;
  background-color: rgba(77, 107, 254, 0.07);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 7%, transparent);
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--dsh-sf-accent) 16%, transparent),
    0 0 12px color-mix(in srgb, var(--dsh-sf-accent) 26%, transparent);
  font-weight: 600;
}
[data-sidebar-list-area] [data-row-key^="session:"][aria-selected="true"]::after {
  content: "";
  position: absolute;
  inset: -2px;
  padding: 2px;
  border-radius: inherit;
  pointer-events: none;
  background: conic-gradient(
    from var(--dsh-sf-angle),
    color-mix(in srgb, var(--dsh-sf-accent) 50%, transparent) 0deg,
    color-mix(in srgb, var(--dsh-sf-accent) 50%, transparent) 150deg,
    #6d8cff 190deg,
    #9fb8ff 222deg,
    #fff 248deg,
    #fff 266deg,
    #9fb8ff 292deg,
    #6d8cff 324deg,
    color-mix(in srgb, var(--dsh-sf-accent) 50%, transparent) 360deg
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  filter:
    drop-shadow(0 0 1.5px rgba(255, 255, 255, 1))
    drop-shadow(0 0 4px color-mix(in srgb, var(--dsh-sf-accent) 85%, transparent))
    drop-shadow(0 0 9px color-mix(in srgb, #8fb0ff 55%, transparent));
  animation: dsh-sf-flow 2.6s linear infinite;
}

/* ── Running session rows ──────────────────────────────────────────────── */
[data-sidebar-list-area] [${RUN_ATTR}="1"] {
  --dsh-sf-accent: var(--dsw-alias-state-business-primary, #4d6bfe);
  background-color: rgba(77, 107, 254, 0.08);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 10%, transparent);
  /* Running-session bar sits on the right edge: negative x-offset keeps it inside the row. */
  box-shadow: inset -3px 0 0 0 var(--dsh-sf-accent);
}
[data-sidebar-list-area] [${RUN_ATTR}="1"]:hover {
  background-color: rgba(77, 107, 254, 0.15);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 15%, transparent);
}
[data-sidebar-list-area] [${RUN_ATTR}="1"][aria-selected="true"] {
  background-color: rgba(77, 107, 254, 0.14);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 14%, transparent);
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--dsh-sf-accent) 16%, transparent),
    0 0 12px color-mix(in srgb, var(--dsh-sf-accent) 26%, transparent),
    inset -3px 0 0 0 var(--dsh-sf-accent);
}
[data-sidebar-list-area] [${RUN_ATTR}="1"] > span:first-child [data-state="ongoing"] {
  filter: drop-shadow(0 0 3px color-mix(in srgb, var(--dsh-sf-accent) 55%, transparent));
  animation: dsh-sf-breathe 1.8s ease-in-out infinite;
}
@keyframes dsh-sf-breathe {
  0%, 100% { opacity: 0.78; }
  50% { opacity: 1; }
}

/* ── Parent / grandparent Workspace rows ───────────────────────────────── */
/* DSH 0.4 renders each Workspace row as a folder item. Ancestors get fill
   only (no bars, no outline): nearest row strongest, then fades by depth.
   Title weight + accent colour carry the hierarchy so it reads even when the
   pale fill is hard to tell from the hover grey. */
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"] {
  --dsh-sf-accent: var(--dsw-alias-state-business-primary, #4d6bfe);
  background-color: rgba(77, 107, 254, 0.08);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 8%, transparent);
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"]:hover {
  background-color: rgba(77, 107, 254, 0.115);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 11.5%, transparent);
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"] [class*="projectText"] {
  color: color-mix(in srgb, var(--dsh-sf-accent) 68%, var(--dsw-alias-label-primary, #0f1115));
  font-weight: 500;
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"] > span:first-child {
  color: color-mix(in srgb, var(--dsh-sf-accent) 55%, var(--dsw-alias-label-tertiary, #6b7280));
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="1"] {
  background-color: rgba(77, 107, 254, 0.15);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 15%, transparent);
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="1"]:hover {
  background-color: rgba(77, 107, 254, 0.19);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 19%, transparent);
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="1"] [class*="projectText"] {
  color: var(--dsh-sf-accent);
  font-weight: 600;
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="1"] > span:first-child {
  color: var(--dsh-sf-accent);
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="2"] {
  background-color: rgba(77, 107, 254, 0.105);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 10.5%, transparent);
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="2"]:hover {
  background-color: rgba(77, 107, 254, 0.14);
  background-color: color-mix(in srgb, var(--dsh-sf-accent) 14%, transparent);
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="2"] [class*="projectText"] {
  color: color-mix(in srgb, var(--dsh-sf-accent) 82%, var(--dsw-alias-label-primary, #0f1115));
  font-weight: 600;
}
[data-sidebar-list-area] [data-row-key^="workspace:"][${ANC_ATTR}="1"][${DEPTH_ATTR}="2"] > span:first-child {
  color: color-mix(in srgb, var(--dsh-sf-accent) 78%, var(--dsw-alias-label-primary, #0f1115));
}

/* ── Temporary spotlight after pressing locate ─────────────────────────── */
[data-sidebar-list-area] [${LOCATED_ATTR}="1"] {
  --dsh-sf-accent: var(--dsw-alias-state-business-primary, #4d6bfe);
  outline: 2px solid var(--dsh-sf-accent);
  outline-offset: -2px;
  scroll-margin-block: 64px;
  animation: dsh-sf-spot 2600ms var(--ds-ease-out, cubic-bezier(0.2, 0.8, 0.2, 1)) 1;
}
@keyframes dsh-sf-spot {
  0% { background-color: color-mix(in srgb, var(--dsh-sf-accent) 30%, transparent); }
  35% { background-color: color-mix(in srgb, var(--dsh-sf-accent) 7%, transparent); }
  60% { background-color: color-mix(in srgb, var(--dsh-sf-accent) 24%, transparent); }
  100% { background-color: color-mix(in srgb, var(--dsh-sf-accent) 8%, transparent); }
}

@media (prefers-reduced-motion: reduce) {
  [${BTN_ATTR}] { transition: none; }
  [${BTN_ATTR}][data-dsh-sf-active="1"] .dsh-sf-locate-core { animation: none; }
  [data-sidebar-list-area] [${RUN_ATTR}="1"] > span:first-child [data-state="ongoing"] { animation: none; }
  [data-sidebar-list-area] [data-row-key^="session:"][aria-selected="true"]::after {
    animation: none;
    --dsh-sf-angle: 34deg;
  }
  [data-sidebar-list-area] [${LOCATED_ATTR}="1"] { animation: none; }
}
`;

    /** Normalize separators for comparison without interpreting POSIX backslashes as separators. */
    function folderPath(path) {
      const windows = /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\');
      return (windows ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '');
    }

    /**
     * Nearest registered ancestor directory, excluding the directory itself.
     * A mirrored copy of the Workspace browser's `owningParentFolder`.
     */
    function owningParentFolder(path, parents) {
      if (typeof path !== 'string') return undefined;
      const child = folderPath(path);
      let owner;
      let length = -1;
      for (const parent of parents) {
        if (typeof parent !== 'string') continue;
        const root = folderPath(parent);
        if (root.length > length && child !== root && child.startsWith(`${root}/`)) {
          owner = parent;
          length = root.length;
        }
      }
      return owner;
    }

    function readService(ctx, name) {
      try {
        const viaGet = typeof ctx.get === 'function' ? ctx.get(name) : undefined;
        if (viaGet !== undefined && viaGet !== null) return viaGet;
      } catch (error) {
        /* fall back to property access */
      }
      try {
        return name.split(/[.:]/).reduce((value, key) => (value === undefined || value === null ? undefined : value[key]), ctx);
      } catch (error) {
        return undefined;
      }
    }

    function install(ctx) {
      const doc = document;
      const win = window;

      /* ── services ─────────────────────────────────────────────────────── */
      const sessions = readService(ctx, 'sessions');
      const workspaces = readService(ctx, 'workspaces');
      const sessionStatus = readService(ctx, 'uiSession:sessionStatus')
        || (readService(ctx, 'uiSession') || {}).sessionStatus;
      const statusSource = sessionStatus && typeof sessionStatus.getSnapshot === 'function' ? sessionStatus : null;

      /* ── state ───────────────────────────────────────────────────────── */
      let styleEl = null;
      let button = null;
      let observer = null;
      let rafId = 0;
      let locateTimer = 0;
      let locatedRow = null;
      let locating = false;
      let disposed = false;
      const unsubscribers = [];

      /* ── small DOM helpers ───────────────────────────────────────────── */
      function applyAttr(el, name, value) {
        if (value === null || value === undefined) {
          if (el.hasAttribute(name)) el.removeAttribute(name);
        } else if (el.getAttribute(name) !== value) {
          el.setAttribute(name, value);
        }
      }

      function frames(n) {
        return new Promise(resolve => {
          let left = Math.max(1, n | 0);
          const tick = () => {
            left -= 1;
            if (left <= 0) resolve();
            else win.requestAnimationFrame(tick);
          };
          win.requestAnimationFrame(tick);
        });
      }

      function listen(source, listener) {
        if (!source || typeof source.subscribe !== 'function') return;
        try {
          const off = source.subscribe(listener);
          if (typeof off === 'function') unsubscribers.push(off);
        } catch (error) {
          /* a store without a usable subscription still works through DOM observation */
        }
      }

      function snapshotOf(store) {
        try {
          return store && typeof store.getSnapshot === 'function' ? store.getSnapshot() : undefined;
        } catch (error) {
          return undefined;
        }
      }

      /* ── current main-view session (mirrors ui-workspace's resolver) ─── */
      function deriveCurrentId() {
        try {
          const list = snapshotOf(sessions && sessions.list);
          if (list && list.byId) {
            let session = Object.values(list.byId).find(row => row && row.retainedBy && (row.retainedBy.mainView || 0) > 0);
            const seen = new Set();
            while (
              session
              && (session.origin === 'subagent' || session.origin === 'side')
              && session.parentId !== undefined
              && !seen.has(session.id)
            ) {
              seen.add(session.id);
              const parent = list.byId[session.parentId];
              if (!parent) break;
              session = parent;
            }
            if (session && session.id) return String(session.id);
          }
        } catch (error) {
          /* fall through to the DOM hint */
        }
        try {
          const selected = doc.querySelector(LIST_AREA + ' [data-row-key^="session:"][aria-selected="true"]');
          const key = selected && selected.getAttribute('data-row-key');
          if (key && key.startsWith('session:')) return key.slice('session:'.length);
        } catch (error) { /* ignore */ }
        return undefined;
      }

      /* ── model readers ──────────────────────────────────────────────── */
      /**
       * Every Session that is live right now: its own run flag is true, or one
       * of its subagents is running. Mirrors `sessionNode` / `runningChildCount`
       * in ui-workspace (status table first, summary as the fallback).
       */
      function activeSessionIds() {
        const snapshot = snapshotOf(sessions && sessions.list);
        if (!snapshot || !snapshot.byId) return null;
        const table = snapshotOf(statusSource);
        const isRunning = id => {
          const st = table && typeof table.get === 'function' ? table.get(id) : undefined;
          if (st && st.running !== undefined && st.running !== null) return st.running === true;
          const summary = snapshot.byId[id];
          return !!summary && summary.running === true;
        };
        const ids = new Set();
        for (const id of Object.keys(snapshot.byId)) {
          if (isRunning(id)) {
            ids.add(id);
            continue;
          }
          const projection = snapshot.projectionsBySession ? snapshot.projectionsBySession[id] : undefined;
          const catalog = projection && projection.values ? projection.values.subagentCatalog : undefined;
          if (Array.isArray(catalog) && catalog.some(child => child && child.id !== undefined && isRunning(child.id))) {
            ids.add(id);
          }
        }
        return ids;
      }

      /**
       * Workspace membership and the nested-folder parent map, derived from the
       * same snapshot fields the host tree uses.
       */
      function workspaceIndex() {
        const snapshot = snapshotOf(workspaces && workspaces.list);
        const items = snapshot && Array.isArray(snapshot.items) ? snapshot.items : null;
        if (!items) return null;
        const owner = new Map();
        const pathToKey = new Map();
        for (const item of items) {
          if (!item || item.workspaceId === undefined || item.workspaceId === null) continue;
          const key = String(item.workspaceId);
          if (typeof item.path === 'string') pathToKey.set(item.path, key);
          if (Array.isArray(item.sessionIds)) {
            for (const sid of item.sessionIds) owner.set(String(sid), key);
          }
        }
        const parents = new Map();
        const paths = Array.from(pathToKey.keys());
        for (const [path, key] of pathToKey) {
          const ownerPath = owningParentFolder(path, paths);
          parents.set(key, ownerPath === undefined ? undefined : pathToKey.get(ownerPath));
        }
        return { owner, parents };
      }

      function ancestorKeysOf(index, groupKey) {
        if (!index || groupKey === undefined || groupKey === '') return undefined;
        if (!index.parents.has(groupKey)) return undefined;
        const keys = new Set();
        let current = index.parents.get(groupKey);
        while (current !== undefined && !keys.has(current)) {
          keys.add(current);
          current = index.parents.get(current);
        }
        return keys;
      }

      /* ── locate button ──────────────────────────────────────────────── */
      function createButton() {
        const el = doc.createElement('button');
        el.type = 'button';
        el.setAttribute(BTN_ATTR, '');
        el.setAttribute('aria-label', COPY.label);
        el.title = COPY.hint;
        el.innerHTML = ICON_SVG;
        el.addEventListener('click', onLocateClick);
        return el;
      }

      /**
       * The host's workspace header has three parts: label, search slot and
       * actions. The search slot is the first direct child holding a toggle
       * with aria-expanded; actions come after it and may hold aria-expanded
       * buttons of their own (view options), so never query the whole header.
       */
      function searchSlot(header) {
        for (const child of Array.from(header.children)) {
          const toggle = child.querySelector('button[aria-expanded]');
          if (toggle) return { wrapper: child, toggle };
        }
        return null;
      }

      function ensureButton() {
        const header = doc.querySelector(HEADER);
        if (!header) {
          if (button && button.parentElement) button.remove();
          return null;
        }
        const slot = searchSlot(header);
        if (!slot) {
          if (button && button.parentElement) button.remove();
          return null;
        }
        if (!button) button = createButton();
        if (button.parentElement !== header || button.nextElementSibling !== slot.wrapper) {
          header.insertBefore(button, slot.wrapper);
        }
        const expanded = slot.toggle.getAttribute('aria-expanded') === 'true';
        const wanted = expanded ? 'none' : '';
        if (button.style.display !== wanted) button.style.display = wanted;
        return button;
      }

      function syncButtonMeta(runningCount) {
        if (!button) return;
        const disabled = deriveCurrentId() === undefined;
        if (button.disabled !== disabled) button.disabled = disabled;
        const active = runningCount > 0 ? '1' : '0';
        if (button.getAttribute('data-dsh-sf-active') !== active) button.setAttribute('data-dsh-sf-active', active);
        const hint = disabled ? COPY.hintNone : COPY.hint;
        if (button.title !== hint) button.title = hint;
        const label = disabled ? COPY.labelDisabled : COPY.label;
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      }

      /* ── highlight derivation ───────────────────────────────────────── */
      /**
       * The Workspace project row a section container announces, if any.
       * Accepts both the flat 0.3 layout (`section > projectRow`) and the
       * 0.4 row wrapper (`section > span > projectRow`). Nested child groups
       * live inside `div[role=group]`, whose first elements are sections,
       * not rows, so they never count as an ancestor header. Only the first
       * child is considered: a `list[role=tree]` starts with a group section
       * (or, for 「未分组」, directly with its project row), and scanning every
       * child would mistake that grandchild row for the list's own header.
       * The 0.4 animated-row wrapper is a `span`; any other element between
       * the section and its row is not unwrapped.
       */
      function groupHeaderOf(container) {
        const first = container.firstElementChild;
        if (!first) return null;
        if ((first.getAttribute('data-row-key') || '').startsWith('workspace:')) return first;
        if (first.tagName !== 'SPAN') return null;
        const inner = first.firstElementChild;
        if (inner && (inner.getAttribute('data-row-key') || '').startsWith('workspace:')) return inner;
        return null;
      }

      function reconcile() {
        const listArea = doc.querySelector(LIST_AREA);
        const runRows = new Set();
        const ancestors = new Map(); // Workspace row -> depth (1 = nearest visible ancestor)

        if (listArea) {
          const wsRows = Array.from(listArea.querySelectorAll('[data-row-key^="workspace:"]'));
          const sessionRowsByKey = new Map();
          for (const r of listArea.querySelectorAll('[data-row-key^="session:"]')) {
            sessionRowsByKey.set(r.getAttribute('data-row-key'), r);
          }
          const rowByKey = new Map();
          for (const w of wsRows) rowByKey.set(w.getAttribute('data-row-key'), w);

          // 1) Rendered rows. A mounted row is live when its leading status
          //    slot shows the host's ongoing loader, or when the model says the
          //    Session is running. Content search rows have no data-row-key and
          //    are accepted through role="treeitem".
          const candidates = listArea.querySelectorAll('[data-row-key^="session:"],[role="treeitem"]');
          for (const row of candidates) {
            const key = row.getAttribute('data-row-key') || '';
            const isSession = key.startsWith('session:');
            if (key !== '' && !isSession) continue;
            const lead = row.firstElementChild;
            if (!lead) continue;
            // Only the leading status slot counts; hover-card content never does.
            if (!lead.querySelector('[data-state="ongoing"]')) continue;
            runRows.add(row);
            if (!isSession) continue;
            // Walk up the section wrappers. Each `groupSection` renders its
            // project row first, followed by child groups and then its own
            // rows, so a row's nearest section header is its direct parent,
            // the next one up is the grandparent, and so on. DSH 0.4 wraps
            // every row in an animated `span`, so the project row is either a
            // direct child of the section or the first element inside that
            // wrapper — never assume `firstElementChild` is the row itself.
            let depth = 0;
            let el = row.parentElement;
            while (el && el !== listArea) {
              const header = groupHeaderOf(el);
              // 「未分组」 is the host's bucket for stray Sessions, not a
              // Workspace ancestor. Its row carries the empty key and must
              // never be highlighted as a parent.
              if (header && (header.getAttribute('data-row-key') || '').length > 'workspace:'.length) {
                depth += 1;
                const previous = ancestors.get(header);
                if (previous === undefined || depth < previous) ancestors.set(header, depth);
              }
              el = el.parentElement;
            }
          }

          // 2) Model-driven pass. Session rows only exist for EXPANDED groups,
          //    so the DOM alone cannot light a folded Workspace or its parents.
          //    Every live Session walks its Workspace parent chain; each row
          //    that is actually rendered receives a rank among the rendered
          //    ancestors (owning group = 1, parent = 2, ...).
          try {
            const active = activeSessionIds();
            if (active && active.size > 0) {
              const index = workspaceIndex();
              if (index) {
                for (const sid of active) {
                  const own = index.owner.get(String(sid));
                  if (own === undefined || own === '') continue; // ungrouped / subagent-only membership
                  let current = own;
                  let rank = 0;
                  const seen = new Set();
                  while (current !== undefined && !seen.has(current)) {
                    seen.add(current);
                    const row = rowByKey.get('workspace:' + current);
                    if (row) {
                      rank += 1;
                      const previous = ancestors.get(row);
                      if (previous === undefined || rank < previous) ancestors.set(row, rank);
                    }
                    current = index.parents.get(current);
                  }
                }
              }
              // Also mark mounted Session rows the model knows as live, even if
              // their primary dot is a pending-interaction warning rather than a
              // loader. Both facts describe one running Session.
              for (const sid of active) {
                const row = sessionRowsByKey.get('session:' + sid);
                if (row) runRows.add(row);
              }
            }
          } catch (error) { /* DOM-only highlighting still stands */ }
        }

        // Reconcile only nodes that changed.
        for (const el of doc.querySelectorAll(`[${RUN_ATTR}],[${ANC_ATTR}]`)) {
          applyAttr(el, RUN_ATTR, runRows.has(el) ? '1' : null);
          const depth = ancestors.get(el);
          applyAttr(el, ANC_ATTR, depth === undefined ? null : '1');
          applyAttr(el, DEPTH_ATTR, depth === undefined ? null : String(Math.min(depth, 9)));
        }
        for (const el of runRows) applyAttr(el, RUN_ATTR, '1');
        for (const [el, depth] of ancestors) {
          applyAttr(el, ANC_ATTR, '1');
          applyAttr(el, DEPTH_ATTR, String(Math.min(depth, 9)));
        }
        return runRows.size;
      }

      function sync() {
        rafId = 0;
        if (disposed) return;
        ensureButton();
        const runningCount = reconcile();
        syncButtonMeta(runningCount);
      }

      function schedule() {
        if (disposed || rafId) return;
        rafId = win.requestAnimationFrame(sync);
      }

      /* ── locating ───────────────────────────────────────────────────── */
      function findTargetRow(id) {
        const area = doc.querySelector(LIST_AREA);
        if (!area) return null;
        const wanted = 'session:' + id;
        for (const row of area.querySelectorAll('[data-row-key^="session:"]')) {
          if (row.getAttribute('data-row-key') === wanted) return row;
        }
        return null;
      }

      /**
       * Leave content search so the real (grouped) Session row can be revealed.
       * Controlled React inputs ignore plain value assignment, so go through the
       * prototype setter, then let Escape (or the toggle itself) close the field.
       */
      async function leaveSearch() {
        const header = doc.querySelector(HEADER);
        if (!header) return false;
        const slot = searchSlot(header);
        const input = slot ? slot.wrapper.querySelector('input') : null;
        const toggle = slot && slot.toggle.getAttribute('aria-expanded') === 'true' ? slot.toggle : null;
        const query = input && typeof input.value === 'string' ? input.value : '';
        if (query === '' && !toggle) return false;
        if (input) {
          const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value');
          if (setter && typeof setter.set === 'function' && query !== '') {
            try {
              setter.set.call(input, '');
              input.dispatchEvent(new Event('input', { bubbles: true }));
              input.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true,
              }));
            } catch (error) { /* the toggle below still closes the field */ }
          }
        }
        await frames(3);
        if (disposed) return false;
        const headerNow = doc.querySelector(HEADER);
        const slotNow = headerNow ? searchSlot(headerNow) : null;
        const stillOpen = slotNow && slotNow.toggle.getAttribute('aria-expanded') === 'true' ? slotNow.toggle : null;
        if (stillOpen) {
          stillOpen.click();
          await frames(3);
        }
        return true;
      }

      /**
       * Workspace key owning the Session: its Workspace id, '' for the ungrouped
       * bucket, or undefined when the Workspace catalog is unavailable.
       */
      function groupKeyOf(sessionId) {
        const snapshot = snapshotOf(workspaces && workspaces.list);
        if (!snapshot || !Array.isArray(snapshot.items)) return undefined;
        for (const item of snapshot.items) {
          if (!item || !Array.isArray(item.sessionIds)) continue;
          if (item.sessionIds.some(sid => String(sid) === String(sessionId))) return String(item.workspaceId);
        }
        return '';
      }

      async function revealRow(id) {
        let row = findTargetRow(id);
        if (row) return row;

        // 1) A content-search view replaces the tree; return to the tree first.
        if (await leaveSearch()) {
          if (disposed) return null;
          row = findTargetRow(id);
          if (row) return row;
        }

        const groupKey = groupKeyOf(id);
        const index = workspaceIndex();
        const ancestorsOfOwn = ancestorKeysOf(index, groupKey);
        const wantedWorkspace = groupKey === undefined ? undefined : 'workspace:' + groupKey;
        const wantedOverflow = groupKey === undefined ? undefined : 'overflow:' + groupKey;

        // 2) Unfold the owning group (or the folded ancestor that hides it), and
        //    raise the owning group's session watermark until the row exists.
        for (let step = 0; step < MAX_REVEAL_STEPS; step += 1) {
          if (disposed) return null;
          const area = doc.querySelector(LIST_AREA);
          if (!area) return null;
          const wsRows = Array.from(area.querySelectorAll('[data-row-key^="workspace:"]'));
          const rowKeys = new Set(wsRows.map(w => w.getAttribute('data-row-key')));
          const folded = wsRows.filter(w => w.getAttribute('aria-expanded') === 'false');
          let acted = false;

          if (folded.length > 0) {
            const keyOf = w => (w.getAttribute('data-row-key') || '').slice('workspace:'.length);
            if (wantedWorkspace === undefined) {
              // No owning group known: open what is folded; the final lookup decides.
              for (const w of folded) { w.click(); acted = true; }
            } else if (folded.some(w => w.getAttribute('data-row-key') === wantedWorkspace)) {
              // The owning group itself is folded.
              for (const w of folded) {
                if (w.getAttribute('data-row-key') === wantedWorkspace) { w.click(); acted = true; }
              }
            } else if (!rowKeys.has(wantedWorkspace)) {
              // The owning group's row is not rendered: a folded ancestor hides it.
              if (ancestorsOfOwn !== undefined) {
                for (const w of folded) {
                  if (ancestorsOfOwn.has(keyOf(w))) { w.click(); acted = true; }
                }
              } else {
                for (const w of folded) { w.click(); acted = true; }
              }
            }
            // Otherwise the owning group is already open: leave other groups alone.
          }

          if (!acted) {
            const overflow = Array.from(area.querySelectorAll('[data-row-key^="overflow:"]'))
              .filter(b => b.getAttribute('aria-expanded') !== 'true');
            let pick;
            if (wantedOverflow === undefined) pick = overflow[0];
            else pick = overflow.find(b => b.getAttribute('data-row-key') === wantedOverflow);
            if (pick) { pick.click(); acted = true; }
          }

          if (!acted) break;
          await frames(3);
          if (disposed) return null;
          row = findTargetRow(id);
          if (row) return row;
          // Give a slow React commit one more beat before re-evaluating; an
          // immediate re-click on the same fold toggle would undo it.
          await frames(3);
          if (disposed) return null;
          row = findTargetRow(id);
          if (row) return row;
        }
        return findTargetRow(id);
      }

      function clearLocated() {
        if (locateTimer) {
          win.clearTimeout(locateTimer);
          locateTimer = 0;
        }
        if (locatedRow) {
          locatedRow.removeAttribute(LOCATED_ATTR);
          locatedRow = null;
        }
      }

      async function onLocateClick() {
        if (locating || disposed) return;
        const id = deriveCurrentId();
        if (!id) return;
        locating = true;
        try {
          clearLocated();
          const row = await revealRow(id);
          if (!row || disposed) return;
          // Restart the spotlight even if the same row was highlighted before.
          row.removeAttribute(LOCATED_ATTR);
          void row.offsetWidth;
          row.setAttribute(LOCATED_ATTR, '1');
          locatedRow = row;
          const reduced = typeof win.matchMedia === 'function'
            && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
          try {
            row.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
          } catch (error) {
            row.scrollIntoView();
          }
          locateTimer = win.setTimeout(() => {
            locateTimer = 0;
            if (locatedRow === row) {
              row.removeAttribute(LOCATED_ATTR);
              locatedRow = null;
            }
          }, LOCATE_HOLD_MS);
        } finally {
          locating = false;
        }
      }

      /* ── wiring ─────────────────────────────────────────────────────── */
      styleEl = doc.querySelector(`style[${STYLE_ATTR}]`);
      if (!styleEl) {
        styleEl = doc.createElement('style');
        styleEl.setAttribute(STYLE_ATTR, '');
        (doc.head || doc.documentElement).appendChild(styleEl);
      }
      styleEl.textContent = CSS_TEXT;

      observer = new MutationObserver(schedule);
      observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true });

      listen(sessions && sessions.list, schedule);
      listen(workspaces && workspaces.list, schedule);
      listen(statusSource, schedule);

      sync();

      return function cleanup() {
        disposed = true;
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (rafId) {
          win.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        for (const off of unsubscribers.splice(0)) {
          try { off(); } catch (error) { /* ignore */ }
        }
        clearLocated();
        for (const el of doc.querySelectorAll(`[${RUN_ATTR}],[${ANC_ATTR}],[${LOCATED_ATTR}]`)) {
          el.removeAttribute(RUN_ATTR);
          el.removeAttribute(ANC_ATTR);
          el.removeAttribute(DEPTH_ATTR);
          el.removeAttribute(LOCATED_ATTR);
        }
        if (button) {
          button.removeEventListener('click', onLocateClick);
          if (button.parentElement) button.remove();
          button = null;
        }
        if (styleEl) {
          styleEl.remove();
          styleEl = null;
        }
      };
    }

    return {
      inject: ['sessions', 'workspaces', 'uiSession:sessionStatus'],
      apply(ctx) {
        ctx.effect(() => install(ctx));
      },
    };
  },
});
