# 会话聚焦 · Session Focus

给 DSH 左侧工作区浏览器加三种「谁在干活 / 我在哪」的视觉提示，不改动宿主代码。

## 它做什么

1. **运行中的会话高亮**
   状态为 `ongoing` 的会话行（圆环 loading 的那一行）会得到淡蓝底、**右侧** 3px 蓝色竖条和一条很轻的呼吸光晕；hover 时仍保留宿主自己的悬停底色。竖条只属于会话行，目录行不带。
   状态以「运行中」为准：`session.running`，或会话自身不在跑但它的子代理目录里有运行中的子代理（此时状态点同样是 ongoing）。`warning`（待审批）和 `done`（完成未读）的会话本身不点亮——它们的原生状态点原样保留，便于区分「在干活」和「在等我」。

2. **父级 / 祖父级行高亮**
   侧栏工作区是按目录前缀嵌套的树（如 `聊天-通用 → 前端/前端-新核心项目 → zsampc-… → zsamp-cli`）。只要有任意一个运行中会话，它所在的工作区行及其所有祖先工作区行都会点亮，颜色从内到外逐级变淡：直接父级最深，祖父级浅一档，再往上变成一条很淡的底色。层级只标在 `workspace:` 行上，绝不落到会话行或搜索行。目录行只画背景色，**不画竖条 / 边框**（`box-shadow: inset` 只保留在运行中会话行的右侧）。
   折叠起来的组不渲染其会话行，因此高亮由会话/工作区数据模型推导，而不是靠 DOM 里已经挂载的行——折叠的父级同样会亮，展开后其运行行随即出现。

3. **定位当前会话**
   标题栏「工作区」和搜索图标之间新增一个准星按钮（`aria-label="定位当前会话"`）。点击后：
   - 有会话在运行或视图未聚焦时，按钮图标带一圈很轻的呼吸光环；
   - 若当前会话所在的分组被折叠，先自动展开（必要时逐级展开祖先和中间组）；
   - 若当前会话被收在「展开其余 N 个会话」后面，就逐档点开溢出按钮（每档 +5 行，接近底部时一次展开全部，最多 48 次点击），直到目标行出现；
   - 当前视图在搜索或归档结果里时，先退出搜索/归档回到常规树（按 Escape，必要时再点一次放大镜收起）；
   - 滚动到列表中央（尊重 `prefers-reduced-motion`），并给该行加约 2.4 秒的淡蓝填充 + 一圈蓝色外描边脉冲，之后自动淡出；
   - 当前会话是 subagent / side 会话且主视图仍保留其父会话时，目标就是侧栏里实际显示的那一行（父会话）。

   按钮的禁用状态跟随宿主：工作区树不可用、没有当前会话、或者在归档视图里时置灰并带提示 `title`。窄栏 rail 模式、搜索框展开时按钮自动隐藏。

## 怎么做的

- 全部在 `client.js` 的 Client 插件里：订阅 `sessions.list`、`workspaces.list` 与 `uiSession.sessionStatus`（`getSnapshot` / `subscribe`），状态变化后用 `requestAnimationFrame` 合并重算。
- 高亮不直接改宿主的类名：在会话行与工作区行上写 `data-dsh-sf-run` / `data-dsh-sf-ancestor` / `data-dsh-sf-depth`，由插件注入的一份 CSS 画出来；不命中时还会主动摘除旧的标记。自身行用 `data-dsh-sf-run="1"`（背景 + 右侧 3px 蓝条），祖先行用 `data-dsh-sf-ancestor="1"` 加 `data-dsh-sf-depth="1..3"`（更深按 3 封顶，颜色不继续变淡；只有背景色，无竖条）。
- 祖先关系优先按工作区数据（`workspaceId`、`sessionIds`、路径前缀）推导：这对折叠组有效，也不依赖 CSS Modules 的哈希类名。DOM 侧用 `data-sidebar-list-area`、`data-row-key="session:<id>" | "workspace:<key>"` 与「每个分组容器的首个子元素就是它自己的工作区行」这一结构定位父级；找不到的会话 id 忽略，不误标。
- 定位按钮放在 `[data-sidebar-workspace-header]` 里 `div:has(> button[aria-expanded])` 的前面；按钮由插件原生创建并绑定 click，带独立的样式作用域。`data-sidebar-list-area` 或标题栏换掉时会在下一帧重新挂载。插件卸载时移除按钮、样式和所有 `data-dsh-sf-*` 标记，并把标题栏的 `margin-left: 0` 一并撤销。

## 适合的场景与已知边界

- 前提是官方工作区浏览器当前的 DOM 约定（`data-sidebar-list-area`、`data-sidebar-workspace-header`、行的 `data-row-key`、嵌套分组的首子行结构）。宿主大改布局后，优先失效的是按钮注入和父级 DOM 兜底；模型侧高亮仍可用。
- 「点击定位」只改视觉位置与临时高亮，不会切换当前会话，也不会改变宿主的选中态。
- 宿主对每个分组有自动水位：运行中 / 待处理 / 未读 / 当前会话在 50 行以内会自动展示，更靠后的普通会话藏在「展开其余」后。超过 50 位的运行中会话在收起的列表里没有挂载的行，此时它的工作区行会点亮，但会话行本身要等「展开其余」后才亮；定位按钮对当前会话会逐档点到它可见（这一步就是为此设计的）。
- 层级和「父级」的归属来自工作区列表快照（`workspaces.list.getSnapshot().items`）。若某个工作区没有 `workspaceId`（退化情况）则只做会话自身高亮与按钮定位。
- 窄栏 rail 模式不显示该按钮（那里没有工作区树标题栏）；搜索框展开时按钮让位给输入框。

## 安装与卸载

- GitHub 源安装：`dsh plugin --profile web add github:228443632/dsh-session-focus`；本地开发用插件管理器安装本目录（`install_bundle`）或 `dsh plugin --profile web add link:/绝对路径/dsh-session-focus`。包名 `dsh-session-focus`，声明 `engines.dsh: ^0.3.0-rc.4`。
- 卸载：在插件管理器停用或移除即可；插件卸载钩子会清理注入的 DOM 与样式。

## 验证

```bash
cd dsh-session-focus
node test/run.mjs        # 真实 Chromium，86 条断言，外加各阶段截图
node --check client.js && node --check index.js
```

`test/harness.html` 复刻了工作区树的 DOM 约定（路径嵌套的工作区、折叠组、展开其余、搜索、子代理、warning 状态点、rail），并在真实 Chromium 里加载 `client.js` 走完整流程：初始高亮 → 定位 → 折叠组定位 → 搜索态定位 → 溢出定位 → 停止运行后清除高亮 → 子代理当前会话回退到父行 → rail 隐藏 → 卸载清理。截图默认写到 `.dsh/tmp/session-focus-test/shots/`。
