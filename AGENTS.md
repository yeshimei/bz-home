# bz home —— 干活约定

> 通用开发与**安全保密**规矩见 `D:\Obsidian\skills\_shared\plugin-dev-rules.md` 第 7 节。

Obsidian 插件：一个可停靠的「超级首页」。入口面板只列入口；副本的第三页工作台通过各插件公开接口读取只读快照，用小部件展示，不嵌入其他插件的界面。

## 开发流程

一律按 skill `bz-dev-workflow`。本文件只写本仓硬约束与差异。

## 安全红线（高于其他约定）

1. 任何激活码、高级版激活码、赞助人激活码、兑换码、许可证 token，不得出现在源码、构建产物、
   测试、QA、文档、注释、提交信息或对话示例中。
2. 任何私钥、助记词、签名密钥、密钥 JSON、`.pem` 文件，不得进入仓库、`main.js`、截图或 git 历史。
3. 不得用 `BETA_CODES`、`PATRON_CODES` 这类明文数组做授权判断；赞助人码只认「插件内置公钥 + 本地验签」，
   内测短码只认「插件内置 SHA-512 哈希 + 本地比对」，源码里不存明文码。
4. 签发私钥只放在仓库外，由 `BZ_SIGNING_KEY` 指给 `scripts/issue-code.mjs`；不得复制进仓库。
5. 测试码必须运行时签发，不得提交；测试结束立即失效。
6. 提交前必须跑 `npm run security` 和 `npm run build`；推送也会走同一套扫描。扫描命中时停止提交，先轮换再清历史。
7. 发现泄露时先假定已泄露：作废旧码、重新签发、重写历史；已发出去的码只能换，不能靠改代码救回。
8. 处理激活/授权任务，先读 skill `bz-activation-security`；该 skill 与本文件冲突时，以更严格者为准。

详细应急流程见 skill `bz-activation-security`。

## 命名口径（唯一一套，代码 / 命令 / 文案 / 文档统一）

### 总称

- **首页**：插件本身（bz home）。不叫「内容首页」「主面板」「启动器」。
- **入口面板**：首页的内容——一页入口清单。不叫「首页面板」。
- **副本**：入口面板的独立实例；每份副本有自己的形态、入口显隐、浮窗位置与尺寸。
- **入口**：面板里的一条（图标 + 名称 + 行尾灰字）。
- **形态**：入口面板停靠后所处的容器与样子。
- **落点**：拖动时指针命中的区域，松手后决定变成哪种形态。
- **停靠**：把面板从一种形态搬到另一种形态的动作。**只作动词，不作形态名**。

### 形态（11 种，两类）

面板形态（直接显示完整入口面板）：

| 中文名 | 代码 id | 落点 |
|---|---|---|
| 浮窗 | `float` | 中间空白处 |
| 左栏页 | `left` | 左侧边栏 |
| 右栏页 | `right` | 右侧边栏 |
| 标签页 | `tab` | 上方标签条 |

缩略形态（收起成小入口，点击/悬停展开）：

| 中文名 | 代码 id | 落点 |
|---|---|---|
| 底栏 | `bottom` | 窗口底部 |
| 灵动岛 | `island` | 窗口最顶边 |
| 左贴边 | `edge-left` | 左侧边栏关着时的最左边 |
| 右贴边 | `edge-right` | 右侧边栏关着时的最右边 |
| 图标区 | `ribbon` | 左侧图标栏 |
| 状态栏 | `statusbar` | 右下状态栏 |
| 页眉图标 | `header` | 标签条右端的操作图标区 |

三种换形入口：面板顶部横杠、原生标签页的标签头、缩略形态自身（底栏 grip / 岛 / 贴边条 /
ribbon / 状态栏 / 页眉图标）。完整面板头行的形态图标是 11 形态下拉，不拖也能直达任意形态。

### 命名规则

1. 对外一律 2–3 字中文短名；左右用「左/右」前缀，不用「左侧边栏」「右上角图标区」这类长串。
2. 代码 id 只留一个词根；`bottom` 不叫 `dock`（`dock` 只作动词「停靠」），`statusbar` 不叫 `status`。
3. 动作用「停靠」，位置用「落点」，一条用「入口」，整个面板用「入口面板」。
4. 脚注统一句式：`当前：<副本名> · <形态名>`（移动端不带换形态提示）。
5. 命令统一 `bz-home:place-<形态>`；`bz-home:open` 保留。

## 硬约束

1. **入口面板不渲染域内容，工作台只读快照**：入口面板只列入口，不嵌入 bz / reader / review / bill / sync 的任何界面或数据；工作台是副本里的独立页签，只通过 provider 读取六个域（读书 / 复习 / 记账 / 同步 / 首页 / BZ 工具）的只读快照，用小部件展示，不嵌入其他插件的界面、不直接写域数据。
2. 视觉与 bz 内容首页同源：纸感 `--h-*` 令牌、入口行（彩点 + 域色图标 + 名称 + 行尾灰字）、
   圆点弹跳与 hover 暖色。改样式先对照 `D:\Obsidian\bz\src\home\styles.css`。
   **面板类名一律 `bzhm-` 前缀**：bz 首页也有一整套 `.bz-home-*` 同名类，两个插件同时启用时
   同名规则会互相覆盖（实测头行 padding、关闭钮、周历格都被对方抢走过），所以只对齐数值、不共用类名。
3. 内置入口含三个配套插件：读书（bz-reader）、复习（bz-review）、记账本（bz-bill），以及 `src/known.ts` 登记的 16 个 bz 主界面入口（未安装时占位显示，点开走安装引导）。
   安装链路与 bz 的 `core/reader-install` 同构：GitHub 主通道 → 码云备用，
   写 `main.js / styles.css / manifest.json`，manifest 最后写，再软加载启用。
4. 同一份副本的面板 DOM 只搬不重建；切换形态不丢滚动位置。
5. 生成物不手改：根 `main.js` / `styles.css` 由 esbuild 与 `scripts/build-css.mjs` 产出。
6. 中文输出；改完先跑 `tsc --noEmit`，再构建，再按 skill `obsidian-visual-test` 真机截图。
7. 副本隔离：每份副本一套 `Panel + HostManager + view type`；主副本（id `main`）沿用
   `bz-home-view` 旧 view type，升级后已停靠在侧栏的入口页不能变成空视图。
8. 内容入口只认安全目标：链接放行 `http(s) / obsidian / mailto`，脚本只执行库内 `.js`
   且默认弹确认；不要在入口里嵌入 `file://`、`javascript:` 或远程脚本。
9. 设置不跳 Obsidian 原生设置页：从入口面板右上角齿轮打开纸感设置层（常规 / 入口 / 时间线 / 工作台）；
   添加入口从入口栏「+」打开同一套纸感弹层。
10. 添加入口是万能入口：插件、核心 / 插件命令、笔记、文件（EPUB / 图片 / 视频 / 任意格式）、
    链接、脚本都能加入；脚本仍只认库内 `.js` 且运行前确认，文件按类型交给 bz Reader / 预览 /
    系统打开；入口只存指针，不搬内容。
11. **菜单与弹层只走纸感。** 图标右键菜单，以及任何从图标 / 面板长出来的菜单与弹层，一律用本仓
    纸感组件（`bzhm-menu` / `bzhm-mdl-*` + `--bz*` 令牌，样式在 `src/styles.css`），
    **不用 Obsidian 原生 `Menu` / `Modal`**；新弹层照现有纸感段写样式，别各长一套脸。
    图标链接口径：右键菜单最上面是「固定」开关（开了就不响应拖拽换形态，留在当前图标区）；
    下面三项——「链接至首页浮窗」（默认高亮）、「链接至 bz 功能」与「链接至其他」。
    「链接至 bz 功能」悬停 / 右方向键展开二级菜单，只列本副本面板里的 bz 主界面（插件命令、
    用户自建入口都不进），点一条即把图标链接到那条入口（只存入口 id，名字、图标与安装流程都
    跟着入口走）；「链接至其他」开独立纸感界面，按添加入口的方式搜目标、自动带出名称与图标，
    名称和图标都可改、图标可在全部 Obsidian 图标里搜；配好后「链接至其他」那项直接显示目标名称。在图标上右键只开菜单，**不执行图标动作**——Obsidian 的
    ribbon 回调挂在 pointerup 上、contextmenu 来得更晚，必须在 pointerdown 捕获阶段就判非左键，
    否则链接到「重载 Obsidian」时右键会把插件重载掉。
12. **图标区条目 id = 插件 id + 标题。** Obsidian 的 `addRibbonIcon(icon, title)` 内部拿
    `manifest.id + ':' + title` 当条目键，同标题会被原生栏当同一条顶掉。每份副本的标题必须带
    副本名（`入口 · <副本名>`），停靠/离开都按登记时那个 id 调 `removeRibbonAction`，改名后也不能
    按新名字重算。
13. **界面保持简洁。** 分区、列表、弹层里不写解释性小字、说明段落或括号补充；只留操作必需的
    信息（标题、字段名、状态）。
14. **BZ 专区只收主界面。** bz 本体与 bz-* 插件只在 `src/known.ts` 登记过的命令算入口；
    账单审核、账单视图、分析、AI 对话这类子命令不自动进列表。新 BZ 插件要加入时先登记主入口。
    未公开的私有插件不登记，也不进 BZ 专区。第三方插件不按 `open` / `open-*` / `*-open`
    命令名自动发现，只走主动注册或用户手动添加。

## 灵动岛与 BSP

11. **BSP v1 只加字段，不删不改。** 协议正文 `docs/bsp-v1.md` 与 `src/surface/protocol.ts`
    必须同步；任何破坏性改动都开 v2，v1 继续可用。provider 只许推送 `card` / `event`，
    拉取与命令执行只作宿主自家后门。
12. **四道闸不能绕过。** 第三方 provider 首次推卡必须在岛上要授权；卡片过
    `normalizeCard`（未知块降 `text`）、16 KiB / 3 卡 / 2 条每秒限额、动作 6 秒超时与
    三次违规熔断。岛内动作只回内联提示，不弹 Obsidian 通知。
13. **岛是第一个 surface。** 新 surface（panel / statusbar）只消费 `arbitrate()` 的结果，
    不自己判断优先级；保留 provider id 与域色只给 bz 自家用。
14. **改协议先跑一致性测试。** `npm run test:bsp` 覆盖协议收口、仲裁与注册表；扩字段时
    先加断言再改实现。第三方接入材料在 `devkit/`，示例 provider 必须能独立启用。
15. **宿主事件双通道。** `bz-surface:host` / `bz-surface:provider` 同时派发到 `document` 与
    `window`，第三方监听任一都能重连；`bz-surface` / `bz-home` 不允许第三方 hello。
    `rows[].meta` 是可选右列，`timer.running:false` 必须保留为暂停；`rows[].state` 用
    `done / active / idle / warn` 四个语义值，不许在渲染层猜中文字符串。
16. **场景走 SceneKit，不写死 provider。** `src/surface/scene-kit.ts` 是 layout 的唯一规格表
    （最小高度、胶囊宽度、是否主动展开），`view.ts` 只按 scene 选 hero，`island.css` 只按
    `[data-scene]` 上样式。新增场景必须同时补 spec、hero、CSS、`docs/bsp-v1.md` 和
    `npm run test:bsp` 的 `missingSceneLayouts()` 断言；旧 layout 的含义不许改。
    收起态也要有场景身份：指标用 spark、语音用 wave、复习/清单/队列用数字、Agent 用 orb，不要所有场景共用同一个圆环。
17. **场景画廊是真机回归入口。** `devkit/scene-gallery/` 是独立第三方 provider，能逐个推
    18 个 layout；改完 SceneKit 先跑 `npm run test:bsp`，再用它做真机截图。

## 命令

- 构建：`node esbuild.config.mjs once`（产物直出测试库 `D:/ob/bz home/.obsidian/plugins/bz-home`，
  可用 `BZ_HOME_VAULT_DIR` 覆盖）
- 样式：`node scripts/build-css.mjs`
- 类型：`node node_modules/typescript/bin/tsc --noEmit`
- 测试：`npm test`（vitest，`tests/**/*.test.ts`；obsidian 用 `tests/mocks/obsidian.ts` 桩）
- 覆盖率：`npm run test:coverage`（v8，报告在 `coverage/`，不入库；门禁要求行/语句/函数 ≥80%、分支 ≥75%）
- 真机：`node C:\Users\PC\.agents\skills\obsidian-visual-test\scripts\obs-test.mjs`
