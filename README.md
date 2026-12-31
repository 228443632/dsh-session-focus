<div align="center">
  <img src="./icon.svg" width="64" height="64" alt="dsh-session-focus icon" />
  <h1>dsh-session-focus</h1>
  <p><b>DSH 侧栏「会话聚焦」——谁在干活、干到哪一级、我现在在哪，一眼看到。</b></p>
  <p><sub>DeepSeek Harness Web 侧栏插件：进行中的会话呼吸高亮，父级 / 祖父级工作区逐级点亮，当前选中会话流动光边，一键定位当前会话。</sub></p>

  <p>
    <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-yellow.svg" /></a>
    <img alt="Supported DSH: ^0.4.0-rc.2" src="https://img.shields.io/badge/DSH-%5E0.4.0--rc.2-4d6bfe" />
    <img alt="Platform: DSH Web" src="https://img.shields.io/badge/Platform-DSH%20Web-1f6feb" />
    <img alt="Tests: 127 passed" src="https://img.shields.io/badge/Tests-127%20passed-brightgreen" />
    <img alt="Runtime dependencies: 0" src="https://img.shields.io/badge/runtime%20deps-0-lightgrey" />
  </p>

  <p>
    <a href="#-支持的版本">支持的版本</a> ·
    <a href="#-作用">作用</a> ·
    <a href="#-功能">功能</a> ·
    <a href="#-安装方式">安装方式</a> ·
    <a href="#-使用说明">使用说明</a> ·
    <a href="#-开发与测试">开发与测试</a>
  </p>

  <img alt="dsh-session-focus 界面效果：当前选中会话带流动的 2px 蓝白光边和淡蓝底，运行中的会话行带右侧蓝色竖条，父级与祖父级工作区只以逐级变淡的蓝色填充与强调色标题点亮，标题栏显示定位准星" src="./docs/assets/preview.png" width="360" />
  <br />
  <sub>界面效果（测试夹具渲染）：当前选中的「定位目标会话」带淡蓝底、加粗标题和一圈 2px 流动蓝白光边；运行中会话行是淡蓝底 + 右侧 3px 蓝条 + 轻呼吸；父级 / 祖父级目录行只有由深到浅的蓝色填充和强调色加粗标题（不画竖条 / 外框）；标题栏「工作区」与放大镜之间是定位准星。</sub>
  <br />
  <sub>橙色「等待审批」与绿色圆点是宿主原生状态点，插件原样保留。</sub>
</div>

---

## ✨ 作用

同时开多个会话时，DSH 侧栏里往往很难一眼看出四件事：**哪些会话正在跑**、**它们属于哪条工作区链路**、**当前选中的是哪一个会话**、**当前会话又被藏到了哪里**。本插件在不修改宿主源码、不新增任何运行时依赖的前提下，给左侧工作区树加上四种视觉提示：

| 你在找什么 | 插件给出的答案 |
| --- | --- |
| 谁在干活？ | 状态为 `ongoing` 的会话行：淡蓝底 + 右侧 3px 蓝条 + 很轻的呼吸光晕（目录 / 工作区行不带边框，只有背景色） |
| 它属于谁？ | 它所在的工作区行，以及所有祖父级工作区行，按距离由深到浅逐级点亮；折叠的分组同样亮 |
| 我选中了谁？ | 当前选中会话：淡蓝底 + 外发光 + 标题加粗，外面一圈 2px 流动蓝白光边；选中且正在运行时底色加深到 14%，右侧 3px 蓝条保留 |
| 我在哪？ | 点标题栏准星按钮：自动展开折叠组 / 展开溢出列表 / 退出搜索，然后滚动居中并高亮当前会话约 2.4 秒 |

## 🧩 功能

### 1. 运行中的会话高亮

- 以「运行中」为准：`session.running`，或会话自身不在跑但其子代理目录里有运行中的子代理（此时原生状态点同样是 `ongoing`）。
- 淡蓝底、**右侧** 3px 蓝色竖条、轻微呼吸光晕；hover 时保留宿主自己的悬停底色。竖条只加在**运行中的会话行**上，目录 / 工作区行不画。
- **只点亮在干活的会话**：`warning`（待审批）和 `done`（完成未读）不点亮。它们的原生状态点（橙色、未读点）保持原样，方便区分「在干活」和「在等我」。
- 停止运行后高亮立即撤掉，不会残留。

### 2. 当前选中会话：流动光边

- 由宿主原生的 `aria-selected="true"` 驱动（限定在 `data-row-key="session:…"` 的行上），纯 CSS 命中，不依赖 CSS Modules 哈希类名，也不占用宿主伪元素。
- 选中行得到：淡蓝底（主色 7%）+ 外发光 + 标题 `font-weight: 600`，外面套一圈 **2px 圆角光环**；环上一道白蓝光斑沿边框匀速巡游（`conic-gradient` 锥形渐变，`2.6s linear infinite`）。
- 光环由 `::after` + `mask-composite` 镂空出 2px 环，外扩 2px 落在行间距里；不改变 32px 行高、不遮挡标题、不压住右侧运行条。
- **选中且正在运行**：底色加深到 14%，外发光和光环保留，右侧 3px 蓝条继续显示。
- 只有选中的会话行才有光环：非选中行、工作区 / 目录行都不会出现；宿主原生状态点原样保留。
- 系统开启「减少动态效果」时，光斑停在固定相位不旋转；选中底色、外发光和加粗仍然生效。

### 3. 父级 / 祖父级工作区逐级高亮

- 侧栏工作区是按目录前缀嵌套的树（例如 `聊天-通用 → 前端/前端-新核心项目 → zsampc-pc-template-newcore → zsamp-cli`）。
- 只要有任意一个运行中会话，它所在的工作区行及其所有祖先工作区行都会点亮，越靠近会话越醒目：
  - 直接父级（会话所属目录）：主色约 15% 的蓝色填充 + 强调色、`font-weight: 600` 的标题；
  - 祖父级（上一级目录）：约 10.5% 的蓝色填充 + 稍浅一档的强调色、`font-weight: 600` 的标题；
  - 更高层祖先：仍保留约 8% 的可见填充与 500 字重的蓝调标题，不再继续淡到看不见（`depth ≥ 3` 共用这一档）。
- 高亮只落在 `workspace:` 行上，绝不落到会话行或搜索结果行。目录行只做底色 + 标题字色 / 字重，**不画竖条 / 外框 / 光环**；右侧 3px 竖条仅属于运行中的会话行。
- **折叠组也亮**：祖先关系主要由会话 / 工作区数据模型推导，而不是只扫描 DOM 里已挂载的行，所以收起的父级同样保持点亮。
- **0.4 的两种分组**：DSH 0.4 默认「按工作区」把各工作区平铺为同级分组；想在侧栏看到目录的父子嵌套，请点标题栏「视图选项」切到「按工作区树」。无论哪种模式，所属目录及其上级目录只要渲染在侧栏里就会按上表着色；树模式下逐级嵌套的父 / 祖父行同样生效。
- **0.4 的行包装**：0.4 的 `AnimatedRows` 给每个项目行 / 会话行套了一层 `span`（0.3 没有）。DOM 兜底按「容器首个子元素」识别分组头：项目行自身或其 `span` 包装才算，再沿 `groupSection → div[role=group] → groupSection` 向上数层级。列表末尾宿主自动附加的「未分组」（`data-row-key="workspace:"`，首个子元素就是项目行）只是散落会话的收纳桶，**不是工作区祖先**，永远不会被当作父级或祖父级点亮；它里面的运行中会话仍点亮自己的会话行。

### 4. 一键定位当前会话

标题栏「工作区」和搜索放大镜之间新增一个准星按钮（`aria-label="定位当前会话"`）。点击后：

1. 当前会话所在分组被折叠时，先自动展开（必要时逐级展开祖先和中间分组）；
2. 当前会话被收在「展开其余 N 个会话」后面时，逐档点开溢出按钮（每档 +5 行，接近底部时一次展开全部，最多 48 次点击），直到目标行出现；
3. 当前视图在搜索或归档结果里时，先退出搜索 / 归档，回到常规工作区树；
4. 把目标行滚动到列表中央（尊重 `prefers-reduced-motion`）；
5. 给该行加约 2.4 秒的淡蓝填充 + 蓝色外描边脉冲，随后自动淡出。

补充行为：

- 有会话在运行、或视图未聚焦时，准星图标带一圈很轻的呼吸光环。
- 当前会话是 subagent / side 会话、且主视图仍保留其父会话时，定位目标是侧栏里实际显示的那一行（父会话）。
- 定位**只改视觉位置与临时高亮**，不会切换当前会话，也不会改变宿主的选中态；定位脉冲与选中光边可以叠加，脉冲结束后选中光边仍在。
- 禁用态跟随宿主：工作区树不可用、没有当前会话、或处于归档视图时按钮置灰并给出 `title` 提示；窄栏 rail 模式、搜索框展开时按钮自动隐藏。

### 5. 轻量、可卸载

- 纯 Client 插件，无配置项、无设置页、无运行时依赖、不联网。
- 不改宿主代码与类名：只在行上写 `data-dsh-sf-*` 标记，由插件注入的一份 CSS 绘制。
- 状态变化通过 `requestAnimationFrame` 合并重算。
- 卸载时清理按钮、样式、标题栏上改过的 `margin-left` 以及所有 `data-dsh-sf-*` 标记，不留痕。

## 📦 支持的版本

| 项目 | 版本 / 范围 |
| --- | --- |
| **DSH**（`package.json` → `engines.dsh`） | **`^0.4.0-rc.2`**：下限为 `0.4.0-rc.2`、上限 `<0.5.0`（SemVer 预发布匹配下接受 `0.4.0-rc.2`、`0.4.0` 及之后的 0.4.x 稳定版；不再支持 0.3.x） |
| 已核对 / 实测的 DSH | `0.4.0-rc.2`（CLI 版本、宿主服务签名、工作区浏览器 DOM 约定与真实 Web 页面均按该版本核对） |
| 客户端平台 | DSH **Web** 侧栏（`dsh.client.platform = "web"`）；桌面端未单独验证 |
| 浏览器 | 现代 Chromium 内核（依赖 `:has()`、`scrollIntoView({ behavior })` 等现代 CSS / DOM 能力） |
| 运行时依赖 | 无第三方依赖；复用宿主已有的 `sessions`、`workspaces`、`uiSession:sessionStatus` 服务（DSH 0.4 的关联服务键写法） |
| 开发 / 测试环境 | Node.js v24.22.3、Google Chrome（headless, CDP） |
| npm 发布 | 未发布到 npm；当前只通过 GitHub 源分发 |

> DSH 会按 `engines.dsh` 校验兼容性：不在范围内的版本会被宿主以 `incompatible-version` 拒绝加载，而不是静默报错。**v0.3.0 起适配 DSH 0.4**：关联子服务键从 `uiSession.sessionStatus` 迁移为 `uiSession:sessionStatus`，因此不再接受 0.3.x。仍在 0.3.x 的用户请使用 v0.2.0（`github:228443632/dsh-session-focus#4e3771f`）。

## 🚀 安装方式

### 前置条件

- DSH **≥ 0.4.0-rc.2 且 < 0.5.0**（`^0.4.0-rc.2`）；
- 使用 GitHub 源安装时需要本机有 `git` 与 `pnpm`（`dsh plugin add` 会把参数原样交给 profile 目录里的 pnpm）。

### 方式一：一行命令（GitHub 源，推荐）

```bash
dsh plugin --profile web add github:228443632/dsh-session-focus
```

装完后**刷新 / 重开 DSH Web 页面**（必要时 `Cmd/Ctrl + Shift + R` 强制刷新），侧栏标题栏出现准星按钮即生效。无需任何配置。

> 想固定到某个提交或分支可写 `github:228443632/dsh-session-focus#<commit>`（默认跟随默认分支最新提交）。

### 方式二：插件管理器 / `plugin_manager`

- **DSH 界面**：打开插件管理 → 添加插件，填入 GitHub 源 `github:228443632/dsh-session-focus`（或仓库地址 `https://github.com/228443632/dsh-session-focus`），安装并启用 → 刷新页面。
- **Agent 工具**：`plugin_manager` → `install_bundle`，`target` 填 `github:228443632/dsh-session-focus`；安装后按提示启用。

### 方式三：本地源码 / 开发者

```bash
git clone https://github.com/228443632/dsh-session-focus.git
dsh plugin --profile web add link:/绝对路径/dsh-session-focus
```

或在本仓库目录里让 `plugin_manager` 的 `install_bundle` 直接安装该目录（本地目录以 `pnpm link` 方式接入，不经过打包）。改代码后刷新页面即可；如果是新增插件，需重新加载 Web 端。

### 验证安装成功

1. 侧栏「工作区」标题与搜索放大镜之间出现准星按钮；
2. 任意会话开始运行时，该行出现淡蓝呼吸高亮，其工作区父级、祖父级同时点亮；
3. 当前选中的会话行出现淡蓝底 + 2px 流动光边 + 加粗标题；
4. 点击准星：列表滚动到当前会话并出现约 2.4 秒的描边脉冲。

### 更新 / 卸载

```bash
# 更新到 GitHub 默认分支最新版本后刷新页面
dsh plugin --profile web add github:228443632/dsh-session-focus

# 卸载
dsh plugin --profile web remove dsh-session-focus
```

通过插件管理器安装的，在插件管理里更新或停用 / 移除即可。卸载钩子会移除按钮、注入样式和所有临时标记。

> 如果你的 profile 不是 `web`，把命令里的 `--profile web` 换成实际 profile 名。

## 🎯 使用说明

安装后无需任何操作或配置，全部自动生效：

| 场景 | 表现 |
| --- | --- |
| 当前选中的会话（`aria-selected="true"`） | 淡蓝底（7%）+ 2px 流动光边 + 外发光 + 标题加粗；切换选中时旧行恢复、新行点亮 |
| 当前选中会话正在运行 | 底色加深到 14%，流动光边、外发光与右侧 3px 蓝条同时保留 |
| 会话运行中（含子代理运行中） | 该会话行淡蓝底 + 右侧蓝条 + 轻呼吸；其父级、祖父级工作区（目录）行只有由深到浅的背景色，**不画竖条** |
| 仅运行但未选中 | 保持淡蓝底 + 右侧蓝条 + 轻呼吸，没有选中光环 |
| 会话待审批（`warning`）/ 完成未读（`done`） | 不点亮本行；原生橙色点、未读点原样保留 |
| 会话运行结束 | 下一帧内撤掉运行蓝条与呼吸；若该行仍是当前选中会话，选中光环保留；若该工作区下已无运行中会话，祖先高亮随之撤掉 |
| 点击标题栏准星 | 展开折叠组 / 逐档展开溢出 / 退出搜索或归档 → 滚动居中 → 约 2.4 秒高亮脉冲 |
| 无当前会话 / 工作区树不可用 / 归档视图 | 准星置灰并显示 `title` 提示 |
| 窄栏 rail、搜索框展开 | 准星隐藏，让位给宿主布局 |
| 系统开启「减少动态效果」 | 选中光环停在固定相位，呼吸与滚动动画降级，定位仍可用 |

准星按钮还带 `aria-label="定位当前会话"`，与「工作区」标题、搜索、视图选项排在同一行，位于放大镜左侧，与搜索图标之间保留 6px 间距。

选中光环只跟随宿主的选中态；点准星触发的 2.4 秒定位脉冲不会改变选中态，两者可以同时出现。

## 🛠 实现要点

- **状态来源**：订阅 `sessions.list`、`workspaces.list` 与 `uiSession:sessionStatus`（`getSnapshot` / `subscribe`）；状态变化后用 `requestAnimationFrame` 合并重算。DSH 0.4 改变了 Cordis 关联子服务的键写法（`.` → `:`）：插件 `inject` 声明 `uiSession:sessionStatus`，安装时用 `ctx.get('uiSession:sessionStatus')` 读取，并保留 `ctx.uiSession.sessionStatus` 属性访问兜底；`sessions` 与 `workspaces` 两个服务名以及它们快照里的字段（`byId`、`parentId`、`origin`、`retainedBy.mainView`、`projectionsBySession`、`items[].workspaceId/path/sessionIds/title`）在 0.4.0-rc.2 中没有变化，0.4 的工作区环境改造未改变插件读取的 `path` 字段（现在承载默认环境的主目录）。
- **高亮绘制**：运行中的会话行写 `data-dsh-sf-run="1"`；祖先工作区行写 `data-dsh-sf-ancestor="1"` + `data-dsh-sf-depth="1..9"`（CSS 按 `1 / 2 / ≥3` 三档配色）；插件 CSS 负责底色、标题字色与字重、右侧蓝条（`inset -3px 0 0`）、呼吸与块间内缩间隙。不命中时主动摘除旧标记。
- **选中光环**：不写 JS 标记，CSS 直接命中 `[data-sidebar-list-area] [data-row-key^="session:"][aria-selected="true"]`。`@property --dsh-sf-angle` 注册角度变量，由 `@keyframes dsh-sf-flow` 驱动 `::after` 的 `conic-gradient(from var(--dsh-sf-angle), …)`；双层 mask（`content-box` + `xor`，标准写法为 `mask-composite: exclude`）只保留 2px 边框，`drop-shadow` 叠白蓝光晕。选中且正在运行时由 `[data-dsh-sf-run="1"][aria-selected="true"]` 规则覆盖底色为 14% 并追加 `inset -3px 0 0` 右条。
- **祖先推导**：优先用工作区数据（`workspaceId`、`sessionIds`、路径前缀）计算，对折叠组同样成立，也不依赖 CSS Modules 哈希类名；DOM 侧用 `data-sidebar-list-area`、`data-row-key="session:<id>" | "workspace:<key>"` 做兜底。查找分组头时同时兼容 0.3 的 `section > projectRow` 与 0.4 的 `section > span(包装) > projectRow`，跳过 `div[role=group]` 等容器，只把真正含项目行的分组计入深度。目录标题样式通过 `class` 含 `projectText` 的文字节点命中（0.3 / 0.4 均如此），其余视觉只用 `data-dsh-sf-*` 属性选择器。
- **按钮注入**：在 `[data-sidebar-workspace-header]` 内找搜索槽并插到它前面；由插件原生创建按钮、绑定 click、独立样式作用域；标题栏或列表区域被替换时下一帧重新挂载，并用 `:has(> 按钮)` 规则接管原搜索槽的 `margin-left`，避免两个 auto margin 把按钮顶到标题栏中间。
- **无侵入**：不改宿主代码、不覆盖宿主类名、不接管宿主导航；按钮禁用态与可见性跟随宿主状态。

更完整的设计、DOM 约定与边界说明见 [docs/DETAIL.md](./docs/DETAIL.md)。

## 🧪 开发与测试

仓库自带一个复刻侧栏 DOM 约定的真实浏览器夹具（`test/harness.html`）和一个通过 CDP 驱动 headless Chrome 的测试脚本（`test/run.mjs`）：

```bash
git clone https://github.com/228443632/dsh-session-focus.git
cd dsh-session-focus

node --check client.js
node --check index.js

# 需要本机安装 Google Chrome；可用 CHROME_PATH 指定其他路径
node test/run.mjs
```

当前结果：**127 / 127 断言通过**。覆盖：0.4 关联服务键契约（`inject` 为 `uiSession:sessionStatus`、不含旧键、夹具只提供新键时插件仍能初始化）、运行中高亮模型、子代理运行中继承、warning / done 不点亮、父级与祖先层级深度、**0.4 包装后的 `span.rowWrap` 行 DOM**、**仅凭 `data-state="ongoing"` 时 DOM 兜底穿透包装点亮直接父级 / 父级 / 祖父级（depth 1 / 2 / 3）且不误标无关目录与列表末尾的「未分组」伪目录**、**「未分组」里的运行中会话只点亮自身、不产生父级填充**、**目录三档填充的 alpha 递增关系（depth1 ≥ .14 > depth2 ≥ .10 > depth3 ≥ .07）**、**目录标题强调色 / 字重（父级与祖父级 600、更高层 500、无关目录 400）**、**目录只有填充（无外扩光环、无左侧竖条）**、标题栏按钮与搜索图标间距、高亮块内缩间隙、选中空闲 / 选中且运行的底色与外发光、2px 锥形光环与 `drop-shadow`、光环外扩 2px 与圆角继承、标题加粗、仅运行 / 非选中 / 目录行不出现光环、右侧 3px 蓝条保留、`prefers-reduced-motion` 定格分支、折叠组定位、搜索态定位、视图菜单按钮干扰、溢出列表逐档定位、停止运行后清除、子代理当前会话回退到父行、窄栏 rail 隐藏、动态启用停用与卸载清理。

脚本同时在各阶段把截图写到 `.dsh/tmp/session-focus-test/shots/`（已在 `.gitignore` 中忽略）。

> 夹具测试在真实 Chromium 中加载真实的 `client.js`，但它不是宿主本身：真实 DSH 页面的登录态与完整布局不在自动化覆盖内，升级 DSH 后请以实际页面为准。

## 📁 目录结构

```text
dsh-session-focus/
├── client.js            # 全部逻辑：状态订阅、高亮模型、按钮注入、定位流程、注入样式
├── index.js             # Host 半边（空实现，渲染全在 Client）
├── cordis.patch.yml     # bundle patch：向 profile 插入 dsh-session-focus 行
├── package.json         # 清单：engines.dsh、exports、files、dsh.bundle / dsh.client
├── icon.svg             # 原创图标（36×36）
├── locale/
│   ├── zh.json          # 元数据：会话聚焦
│   └── en.json          # 元数据：Session focus
├── docs/
│   ├── DETAIL.md        # 设计、实现与边界说明（同时作为插件详情页）
│   └── assets/preview.png
├── test/
│   ├── harness.html     # 侧栏 DOM 约定夹具
│   └── run.mjs          # headless Chrome / CDP 验收脚本
├── README.md
├── LICENSE              # MIT
└── .gitignore
```

## ⚠️ 已知边界

- 插件依赖官方工作区浏览器当前的 DOM 约定（`data-sidebar-list-area`、`data-sidebar-workspace-header`、行的 `data-row-key`、0.4 由 `AnimatedRows` 给每行加的 `span` 包装、`groupSection` / `div[role=group]` 的嵌套结构）与 `dsh-client-ui-workspace` 的服务签名；已在 `0.4.0-rc.2` 的真实页面上逐项核对。宿主大改布局后，优先失效的是按钮注入和父级 DOM 兜底；模型侧高亮仍然可用。这类问题欢迎提 Issue。
- DSH 0.4 默认分组是「按工作区」：所有工作区行平铺在顶层，侧栏里不会画出目录父子嵌套。这是宿主行为，不是祖先高亮丢失；切到「按工作区树」后嵌套行会渲染出来，插件按上述层级给父 / 祖父行上色。
- 目录标题的强调色 / 加粗命中 `class` 中带 `projectText` 的标题节点（0.3、0.4 都存在的命名约定）。若未来宿主重命名该 CSS Modules 类，填充色仍生效，只是标题字色与字重会退回宿主默认。
- 宿主对每个分组有自动水位：运行中 / 待处理 / 未读 / 当前会话在 50 行以内自动展示，更靠后的普通会话藏在「展开其余」后。因此**超过 50 位的运行中会话**在收起时没有挂载行：它的工作区行会点亮，但会话行本身要等「展开其余」后才亮；定位按钮对当前会话会逐档点开直到可见。
- 层级与父级归属来自 `workspaces.list.getSnapshot().items`；某个工作区缺少 `workspaceId`（退化情况）时只做会话自身高亮与按钮定位。
- 只高亮「运行中」，不包含待审批 / 完成未读，这是有意设计而非遗漏。
- 运行态高亮只包含「运行中」；选中态由宿主 `aria-selected="true"` 决定，两者独立，可以叠加。
- 选中光环依赖行的 `data-row-key="session:…"` 与 `aria-selected="true"`。搜索结果行 / 归档结果行没有稳定 `data-row-key`，因此不显示选中光环；点准星退出搜索后会回到工作区树里带光环的原行。
- 流动光环使用 `@property`、`conic-gradient`、`color-mix()` 与 `mask-composite`；在 `0.4.0-rc.2` 的真实 Web 页面（Chromium）上已实测光环随角度变量推进、标题加粗与右侧蓝条正常，其他内嵌浏览器内核未逐一验证。
- 版本兼容范围：v0.3.x（含 v0.3.1）只适配 DSH `^0.4.0-rc.2`，不向后兼容 0.3.x（旧版请固定到 v0.2.0 的提交 `4e3771f`）。DSH 0.4.0 正式版或后续 rc 若调整 `uiSession:sessionStatus` 服务签名、工作区行 DOM（如 `AnimatedRows` 的包装 / 类名）或 `WorkspaceView` 字段，需要重新核对；跨大版本升级后请以真实页面为准。
- 定位不会切换当前会话，也不会改变宿主的选中态；它只负责把视图滚到那里并亮一下。
- 目前仅通过 GitHub 分发，未发布 npm、未上架任何插件市场；配色跟随宿主 CSS 变量，但未在所有内置主题下逐一人工验证。
- 真实登录后的 DSH Web 页面未纳入自动化测试；夹具测试通过不代表所有宿主版本、所有主题或桌面端都验证过。

## 📄 License

[MIT](./LICENSE) © 2026 bianpengfei

反馈与建议：欢迎在 [Issues](https://github.com/228443632/dsh-session-focus/issues) 里提问题或贴出 DSH 版本与截图。
