# 会话聚焦 · Session Focus

给 DSH 左侧工作区浏览器加四种「谁在干活 / 我选中了谁 / 我在哪」的视觉提示，不改动宿主代码。

## 它做什么

1. **运行中的会话高亮**
   状态为 `ongoing` 的会话行（圆环 loading 的那一行）会得到淡蓝底、**右侧** 3px 蓝色竖条和一条很轻的呼吸光晕；hover 时仍保留宿主自己的悬停底色。竖条只属于会话行，目录行不带。
   状态以「运行中」为准：`session.running`，或会话自身不在跑但它的子代理目录里有运行中的子代理（此时状态点同样是 ongoing）。`warning`（待审批）和 `done`（完成未读）的会话本身不点亮——它们的原生状态点原样保留，便于区分「在干活」和「在等我」。

2. **当前选中会话：流动光边**
   宿主原生 `aria-selected="true"` 的会话行（`data-row-key="session:…"`）会得到：淡蓝底（主色 7%）、外发光、标题加粗（`font-weight: 600`），以及一圈 **2px 圆角光环**。环上一道白蓝光斑用 `conic-gradient` 沿边框匀速巡游，周期 `2.6s linear infinite`。光环画在 `::after` 上，通过双层 mask 只保留 2px 边框，外扩 2px 落在行间距里，不改变 32px 行高、不遮标题，也不压住右侧运行条。
   选中且正在运行时，底色加深到 14%，外发光与光环保留，右侧 3px 蓝条继续显示。非选中行、工作区 / 目录行不会出现光环；宿主的原生状态点原样保留。系统开启「减少动态效果」时，光斑停在固定相位（`34deg`）不旋转，选中底色、外发光与加粗仍然生效。

3. **父级 / 祖父级行高亮**
   侧栏工作区是按目录前缀嵌套的树（如 `聊天-通用 → 前端/前端-新核心项目 → zsampc-… → zsamp-cli`）。只要有任意一个运行中会话，它所在的工作区行及其所有祖先工作区行都会点亮，颜色从内到外逐级变淡：直接父级最深，祖父级浅一档，再往上变成一条很淡的底色。层级只标在 `workspace:` 行上，绝不落到会话行或搜索行。目录行只画背景色，**不画竖条 / 边框**（`box-shadow: inset` 只保留在运行中会话行的右侧）。
   折叠起来的组不渲染其会话行，因此高亮由会话/工作区数据模型推导，而不是靠 DOM 里已经挂载的行——折叠的父级同样会亮，展开后其运行行随即出现。

4. **定位当前会话**
   标题栏「工作区」和搜索图标之间新增一个准星按钮（`aria-label="定位当前会话"`）。点击后：
   - 有会话在运行或视图未聚焦时，按钮图标带一圈很轻的呼吸光环；
   - 若当前会话所在的分组被折叠，先自动展开（必要时逐级展开祖先和中间组）；
   - 若当前会话被收在「展开其余 N 个会话」后面，就逐档点开溢出按钮（每档 +5 行，接近底部时一次展开全部，最多 48 次点击），直到目标行出现；
   - 当前视图在搜索或归档结果里时，先退出搜索/归档回到常规树（按 Escape，必要时再点一次放大镜收起）；
   - 滚动到列表中央（尊重 `prefers-reduced-motion`），并给该行加约 2.4 秒的淡蓝填充 + 一圈蓝色外描边脉冲，之后自动淡出；
   - 当前会话是 subagent / side 会话且主视图仍保留其父会话时，目标就是侧栏里实际显示的那一行（父会话）。

   按钮的禁用状态跟随宿主：工作区树不可用、没有当前会话、或者在归档视图里时置灰并带提示 `title`。窄栏 rail 模式、搜索框展开时按钮自动隐藏。

## 怎么做的

- 全部在 `client.js` 的 Client 插件里：订阅 `sessions.list`、`workspaces.list` 与 `uiSession:sessionStatus`（`getSnapshot` / `subscribe`），状态变化后用 `requestAnimationFrame` 合并重算。DSH 0.4 起关联子服务键改用冒号写法：`inject` 声明 `uiSession:sessionStatus`，运行时通过 `ctx.get('uiSession:sessionStatus')`（或 `ctx.uiSession.sessionStatus` 属性）读取。
- 高亮不直接改宿主的类名：在会话行与工作区行上写 `data-dsh-sf-run` / `data-dsh-sf-ancestor` / `data-dsh-sf-depth`，由插件注入的一份 CSS 画出来；不命中时还会主动摘除旧的标记。自身行用 `data-dsh-sf-run="1"`（背景 + 右侧 3px 蓝条），祖先行用 `data-dsh-sf-ancestor="1"` 加 `data-dsh-sf-depth="1..3"`（更深按 3 封顶，颜色不继续变淡；只有背景色，无竖条）。
- 选中光环不需要 JS 标记：CSS 直接命中 `[data-sidebar-list-area] [data-row-key^="session:"][aria-selected="true"]`；`@property --dsh-sf-angle` 注册角度变量，`@keyframes dsh-sf-flow` 把它从 `0deg` 推到 `360deg`，驱动 `::after` 的 `conic-gradient(from var(--dsh-sf-angle), …)`。`mask-composite: exclude`（以及 `-webkit-mask-composite: xor` 前缀）只保留 2px 边框；`drop-shadow()` 叠出白蓝光晕。选中且正在运行由 `[data-dsh-sf-run="1"][aria-selected="true"]` 覆盖底色为 14%，并追加 `inset -3px 0 0 0 var(--dsh-sf-accent)`。
- 祖先关系优先按工作区数据（`workspaceId`、`sessionIds`、路径前缀）推导：这对折叠组有效，也不依赖 CSS Modules 的哈希类名。DOM 侧用 `data-sidebar-list-area`、`data-row-key="session:<id>" | "workspace:<key>"` 与「每个分组容器的首个子元素就是它自己的工作区行」这一结构定位父级；找不到的会话 id 忽略，不误标。
- 定位按钮放在 `[data-sidebar-workspace-header]` 里 `div:has(> button[aria-expanded])` 的前面；按钮由插件原生创建并绑定 click，带独立的样式作用域。`data-sidebar-list-area` 或标题栏换掉时会在下一帧重新挂载。插件卸载时移除按钮、样式和所有 `data-dsh-sf-*` 标记，并把标题栏的 `margin-left: 0` 一并撤销。

## 适合的场景与已知边界

- 前提是官方工作区浏览器当前的 DOM 约定（`data-sidebar-list-area`、`data-sidebar-workspace-header`、行的 `data-row-key`、嵌套分组的首子行结构）。宿主大改布局后，优先失效的是按钮注入和父级 DOM 兜底；模型侧高亮仍可用。
- 「点击定位」只改视觉位置与临时高亮，不会切换当前会话，也不会改变宿主的选中态；定位脉冲与选中光边可以叠加，脉冲结束后选中光边仍在。
- 选中光环依赖行的 `data-row-key="session:…"` 与 `aria-selected="true"`。搜索结果行 / 归档结果行没有稳定 `data-row-key`，因此不显示选中光环；点准星退出搜索后会回到工作区树里带光环的原行。
- 流动光环使用 `@property`、`conic-gradient`、`color-mix()`、`mask-composite` 与 `drop-shadow()`；在 `0.4.0-rc.2` 的真实 Web 页面（Chromium）上已实测光环随角度变量推进、标题加粗与右侧蓝条正常，其他内嵌内核未逐一验证。
- 版本适配：v0.3.0 起只面向 DSH `^0.4.0-rc.2`（关联服务键改为 `uiSession:sessionStatus`）；不再声明支持 0.3.x。工作区快照（`workspaceId` / `path` / `sessionIds` / `title`）与会话快照（`byId`、`parentId`、`origin`、`retainedBy.mainView`、`projectionsBySession`）字段仍兼容，`path` 在 0.4 中表示默认环境的主目录。
- 宿主对每个分组有自动水位：运行中 / 待处理 / 未读 / 当前会话在 50 行以内会自动展示，更靠后的普通会话藏在「展开其余」后。超过 50 位的运行中会话在收起的列表里没有挂载的行，此时它的工作区行会点亮，但会话行本身要等「展开其余」后才亮；定位按钮对当前会话会逐档点到它可见（这一步就是为此设计的）。
- 层级和「父级」的归属来自工作区列表快照（`workspaces.list.getSnapshot().items`）。若某个工作区没有 `workspaceId`（退化情况）则只做会话自身高亮与按钮定位。
- 窄栏 rail 模式不显示该按钮（那里没有工作区树标题栏）；搜索框展开时按钮让位给输入框。

## 安装与卸载

- GitHub 源安装：`dsh plugin --profile web add github:228443632/dsh-session-focus`；本地开发用插件管理器安装本目录（`install_bundle`）或 `dsh plugin --profile web add link:/绝对路径/dsh-session-focus`。包名 `dsh-session-focus`，声明 `engines.dsh: ^0.4.0-rc.2`（接受 0.4.0-rc.2 及之后的 0.4.x，拒绝 0.3.x）。
- 卸载：在插件管理器停用或移除即可；插件卸载钩子会清理注入的 DOM 与样式。

## 验证

```bash
cd dsh-session-focus
node test/run.mjs        # 真实 Chromium，103 条断言，外加各阶段截图
node --check client.js && node --check index.js
```

`test/harness.html` 复刻了工作区树的 DOM 约定（路径嵌套的工作区、折叠组、展开其余、搜索、子代理、warning 状态点、rail），服务表只暴露新版的 `uiSession:sessionStatus` 键；并在真实 Chromium 里加载 `client.js` 走完整流程：服务键与 inject 契约 → 初始高亮 → 选中态流动光边（选中空闲 / 选中且运行 / 仅运行 / 目录不命中 / reduced-motion 分支）→ 定位 → 折叠组定位 → 搜索态定位 → 溢出定位 → 停止运行后清除高亮 → 子代理当前会话回退到父行 → rail 隐藏 → 卸载清理。截图默认写到 `.dsh/tmp/session-focus-test/shots/`。
