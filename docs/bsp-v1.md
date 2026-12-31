# BZ Surface Protocol（BSP）v1

**岛不是协议，状态卡才是。**

bz home 的灵动岛只是 BSP 的第一个 surface。任何一个插件都可以把一张「状态卡」推上来，
由 bz home 负责仲裁、渲染、限额和动作回传。v1 冻结了信封和字段含义，之后只能加字段、
加能力，不能改旧字段的意思。

- 协议版本：`1`
- 宿主全局键：`window['bz-home:surface']`
- 宿主上线广播：`bz-surface:host`（`document` + `window` 双通道）
- provider 上线广播：`bz-surface:provider`（`document` + `window` 双通道）
- 参考实现：`src/surface/protocol.ts`、`src/surface/registry.ts`、`src/surface/arbiter.ts`
- 最小示例：`devkit/example-provider/`
- 一致性测试：`npm run test:bsp`

---

## 1. 一分钟接入

```js
const api = window['bz-home:surface'];
if (!api) return; // 宿主没装 / 还没加载：下次 bz-surface:host 再试

const reply = api.hello(
  {
    id: 'my-plugin',
    name: 'My Plugin',
    version: '1.0.0',
    scopes: ['read'],
    icon: 'sparkles',
    accent: '#6E56CF',
  },
  {
    act: async (action, payload) => {
      if (action === 'refresh') return { ok: true, message: '已刷新' };
      return { ok: false, message: '不认识的动作' };
    },
  },
);
if (!reply.ok) return; // 被拒绝：看 reply.message

api.post({
  v: 1,
  kind: 'card',
  id: 'my-plugin-1',
  from: 'my-plugin',
  seq: 1,
  card: {
    key: 'today',
    status: 'live',
    since: Date.now(),
    ttl: 0,
    blocks: [
      { type: 'title', text: '今日进度', sub: '3 / 8 项' },
      { type: 'progress', value: 0.375, label: '任务' },
    ],
    actions: [{ id: 'refresh', label: '刷新', style: 'plain', icon: 'refresh-cw' }],
  },
});
```

第三方默认「待授权」：第一张卡会让岛弹一张授权卡，用户点「允许」之后才会显示。
bz 自家域（`bz-reader` / `bz-review` / `bz-bill`）不走第三方授权卡，但仍服从
**设置 → 灵动岛 → 应用** 里的应用总开关；`bz-home` / `bz-surface` 是宿主系统通道，始终放行。
移动端的顶部灵动岛是独立悬浮层：它不跟面板形态的移动端白名单走，位置按安全区贴顶；
空岛点击进灵动岛设置，有卡时点击展开卡片。

---

## 2. 信封

所有消息共用五个字段：

```ts
interface Envelope {
  v: 1;          // 协议版本
  kind: string;  // hello / card / action / result / event
  id: string;    // 本条消息 id，供日志与回执定位
  from: string;  // 发送方 provider id 或宿主 id
  seq?: number;  // card 必带；provider 自增
}
```

宿主只接受 provider 发来的 **`card` / `event`**。`hello` 是握手，`action` 是宿主回调，
`result` 是动作回执。provider 发 `action` / `result` 会被拒绝并计一次违规。

### 五种消息

| kind | 方向 | 作用 |
|---|---|---|
| `hello` | provider → host | 注册 provider，拿 caps / prefix |
| `card` | provider → host | 新增或替换一张卡（按 `key`） |
| `action` | host → provider | 用户点了卡上的动作 |
| `result` | provider → host | 动作结果，决定岛内联提示 |
| `event` | provider → host | 轻量事件，不占卡位 |

`hello` 返回：

```ts
{
  ok: boolean;
  v: 1;
  caps: SurfaceCaps;
  prefix: string; // 就是 provider.id；卡 key 会被强制加前缀
  message?: string;
}
```

---

## 3. Card

```ts
interface SurfaceCard {
  key: string;              // provider 内稳定 key，最长 64
  surfaces?: SurfaceId[];   // 缺省 ['island']
  status: 'live' | 'due' | 'done' | 'ambient';
  importance?: number;      // 0–1000，缺省按 status
  since: number;            // 毫秒戳，用于排序 / 计时
  ttl?: number;             // 毫秒；0 = 不过期；缺省按 status
  sticky?: boolean;         // 粘性卡不自动过期，也不因鼠标移开收起
  accent?: string;          // #rrggbb；不能占用保留色
  privacy?: boolean;        // 失焦时只露标题、正文打码
  layout?: 'auto' | 'reader' | 'focus' | 'metric' | 'brief' | 'list' | 'form'
    | 'split' | 'rail' | 'pulse' | 'capture' | 'voice' | 'agenda'
    | 'review' | 'agent' | 'publish' | 'alert' | 'queue' | 'minimal';
                            // 场景模板；缺省 auto，host 按 blocks 推导
  blocks: SurfaceBlock[];   // 最多 12 个
  compact?: {               // 收起胶囊的文案与右侧小图；不改展开卡，缺省由 host 推导
    title?: string;         // ≤ 48 字
    sub?: string;           // ≤ 64 字
    tail?: 'pct' | 'ring' | 'bar' | 'dots' | 'check' | 'arrow' | 'alert';
    value?: string;         // pct / bar / dots / alert 的具体值（bar 传 0–100），≤ 24 字
  };
  actions?: SurfaceAction[];// 卡底按钮，最多 4 个
  extensions?: Record<string, unknown>; // 宿主不认识就忽略
}
```

### status 的语义

| status | 含义 | 默认重要性 | 默认 ttl |
|---|---|---|---|
| `live` | 正在发生（阅读 / 播放 / 下载） | 900 | 90s |
| `due` | 需要用户看一眼或处理 | 700 | 10min |
| `done` | 刚完成，报个喜 | 600 | 2min |
| `ambient` | 背景信息（继续读、今日一句） | 400 | 30min |

仲裁排序 = `importance + 新近加成 + sticky 微调`。`done` 永远压不过 `live`，
`ambient` 不会主动展开。

### 场景模板（layout）

同一颗岛可以像系统灵动岛一样，按 App / 场景换布局。`layout` 是可选字段，
不认识的值会被丢弃并按 `auto` 推导；不传也不会破坏旧 provider。

| layout | 适合什么 | host 怎么画 |
|---|---|---|
| `reader` | 阅读、播放这类「正在进行 + 上下文」 | B1 三行阅读卡，标题/进度/统计/动作 |
| `focus` | 番茄钟、专注、倒计时 | 大圆环 + 中央时间，正文只留表盘 |
| `split` | 专注 + 当前任务，需要左右并看 | 左任务 / 右倒计时双栏，任务详情来自 text，时间来自 timer |
| `metric` | 今日统计、趋势、周报 | 大数字 + 迷你柱图，series 只出现一次 |
| `brief` | 一条提醒 / 继续读 / 轻通知 | 紧凑消息卡，正文放大，高度自动收到 176 |
| `list` | 清单、任务、多个条目 | 卡片式 rows，每条有独立底色和右列 meta |
| `form` | 需要用户填写再提交 | 表单优先，底部动作固定 |
| `rail` | 同步、上传、长任务的阶段轨道 | 五节点轨道 + 进度 + 阶段 rows |
| `pulse` | 索引、扫描、后台守护进程 | 大百分比 + 呼吸柱图 + 阶段 rows |
| `capture` | 快速记一笔 / 收件箱 | 目的地 chips + form 输入框 |
| `voice` | 语音速记、录音转写 | 波形 + 计时 + 转写 text |
| `agenda` | 下一件事、当日时间线 | 倒计时 + 右侧时间线，事件来自 rows |
| `review` | 间隔重复、今日复习 | 待复习数字 + 当前问题 + 四档评分动作 |
| `agent` | Agent / 自动化任务进度 | orb + 步骤 rows，行状态用 rows[].state |
| `publish` | 发布分支、改动文件、上传 | 轨道 + 文件 rows，和 rail 共用骨架但语义偏发布 |
| `alert` | 冲突、危险、需要人工比对 | 警告头 + 冲突 rows；只有 importance ≥ 900 才自动展开 |
| `queue` | 多张卡同时在线、任务群岛 | 把仲裁结果画成可点的小岛列表，点一行切到那张卡 |
| `minimal` | 只想留一个呼吸点 | 收起 44×40，只显示 orb；点击直接交给 provider 打开完整面板，不在岛内铺开 |
| `auto` | 不想管模板 | 按 form → focus → metric → list → brief → reader 推导 |

SceneKit 把「场景」和「内容」分开：provider 只决定 `layout`，host 决定骨架、最小高度、
胶囊形态和是否主动展开。展开最小高度：`brief` / `minimal` 176，`list` 240，
`agent` 300，`brief` / `minimal` 176，`list` 240；其余场景 280。内容更多时仍会在窗口内长高并内部滚动。
`minimal` 的胶囊是唯一的 44px orb，`alert` 是唯一需要 `importance ≥ 900` 才主动展开的场景，
`queue` 和 `minimal` 永不主动展开。

provider 只需要在 card 上写 `layout`，不需要知道 DOM。`hello` 返回的
`caps.layouts` 会列出 host 支持的模板；旧 host 没有这个字段时按 `auto` 降级。
新增场景只追加 `CARD_LAYOUTS` 与 SceneKit spec，不改变旧 layout 的含义。

### 保留 id 与颜色

- 保留 provider id：`bz-reader`、`bz-review`、`bz-bill`、`bz-sync`、`bz-home`、`bz-surface`
- 保留域色：`#C9A46B`（reader）、`#7c5cd6`（review）、`#5f7f57`（bill）、`#2E7D8C`（sync）；旧 reader 色 `#8a6a3a` 仍保留兼容

第三方用保留 id / 颜色会被拒绝握手或收口掉颜色。`bz-surface` 与 `bz-home` 是宿主系统通道，
任何第三方都不能 `hello`；`bz-reader` / `bz-review` / `bz-bill` / `bz-sync` 是自家域命名空间，
默认放行但受设置页应用总开关控制，关掉后同样扣卡。
id 规则：`^[a-z0-9][a-z0-9._-]{1,47}$`。

---

## 4. Block

十种块，全部有长度 / 数量上限。**未知块必须降级成 `text`**，这是协议对旧宿主的唯一硬要求。

```ts
type SurfaceBlock =
  | { type: 'title'; text: string; sub?: string }
  | { type: 'progress'; value: number; label?: string; indeterminate?: boolean }
  | { type: 'timer'; mode: 'up' | 'down'; since?: number; seconds?: number; running?: boolean; label?: string }
  | { type: 'rows'; items: { k: string; v: string; mono?: boolean; meta?: string; cover?: string; state?: 'done' | 'active' | 'idle' | 'warn' }[] }
  | { type: 'controls'; actions: SurfaceAction[] }
  | { type: 'form'; fields: FormField[]; submit: SurfaceAction }
  | { type: 'series'; label?: string; values: number[]; caption?: string }
  | { type: 'badge'; text: string; tone?: 'ok' | 'warn' | 'info' }
  | { type: 'image'; url: string; text?: string; alt?: string; ratio?: number; fit?: 'cover' | 'contain' }
  | { type: 'text'; text: string; dim?: boolean };
```

`image` 与 `rows[].cover` 只收 http(s) / `app://` / `data:image`（≤ 200 KB）三种地址，其余按 `text` 降级；
`image` 没写 `text` 且地址不安全时整块丢弃。`ratio` 限 0.3–3，缺省 0.72。
发图时同时带 `text` 作回退文案，旧宿主把 `image` 降级成 `text` 后还能显示书名。

上限：每块文本 240 字（title 80 / badge 32 / 行值 64），`rows` 最多 8 行，
`series` 最多 14 根柱，`form` 最多 4 个字段，`controls` 最多 4 个动作。

`rows[].meta` 是行尾右列（时间、百分比、章节号），24 字以内；旧宿主忽略它即可，
新宿主在 B1 色彩胶囊里把它画成右侧灰字。`rows[].state` 是可选的语义状态：
`done` / `active` / `idle` / `warn`；Agent、同步阶段、冲突文件共用这一套，宿主不用猜中文字符串。
未知 state 会被丢掉，行仍然正常显示。`timer.running:false` 必须保留为 false，
否则暂停后宿主会继续走秒。

`timer.since` 是正计时起点：给了它，宿主自己每秒走，provider 不用为秒数心跳。

---

## 5. Action 与 effect

```ts
interface SurfaceAction {
  id: string;
  label: string;
  icon?: string;       // lucide 图标名，不是 SVG path
  style?: 'primary' | 'plain' | 'danger';
  confirm?: string;    // 二次确认文案
}
```

用户点动作 → host 调 `hello` 时注册的 `act(action, payload)` → 返回：

```ts
{
  ok: boolean;
  message?: string;   // 岛内联提示，不弹 Obsidian 通知
  effects?: Array<{
    kind: 'command' | 'collapse' | 'expand' | 'refresh';
    command?: string;  // command 用：Obsidian 命令 id
    target?: string;   // refresh 用
  }>;
}
```

动作超时 **6 秒**；连续 **3 次**异常 → 该 provider 熔断 **5 分钟**。
`danger` 样式会被宿主降级成普通按钮；真正危险的操作请自己再加 `confirm`。

---

## 6. 四道闸

### 6.1 准入

- `hello` 必须带合法 id；保留 id 直接拒绝。
- 第三方默认 `allowed=false`，第一张卡触发授权卡：
  - 「允许」→ 写入设置，扣下的那张卡原样放行；
  - 「拒绝」→ 写入设置，丢弃扣下的卡；
  - 10 分钟不回应 → 授权卡退回设置页，不长期霸占岛。
- 授权状态可在 **设置 → 灵动岛 → 应用** 里随时开关。列表按「BZ 内置 / 第三方」
  分组；点应用行进入内页，可分别控制出现时机、卡片内容、岛内动作、场景与外观、
  隐私与连接。应用总开关关闭时，内页细分设置保留但不生效。

### 6.2 安全渲染

- 卡与每个 block 都过 `normalizeCard` / `normalizeBlock`；
- 文本压平、截断；数字夹到合法区间；
- 未知 block 降级成 `text`；未知字段忽略；
- `extensions` 只透传，不执行。

### 6.3 资源限额

| 项 | 限额 |
|---|---|
| 消息速率 | 2 条/秒（允许 4 条突发） |
| 单卡大小 | 16 KiB（UTF-8 字节，不是字符） |
| 同时卡数 | 3 张 / provider |
| 租约 | 60 秒；live 卡静默超时先下线 |
| 块数 | 12 / 卡 |
| 动作数 | 4 / 卡 |

超限不会崩：卡被拒绝或截断，连续违规会熔断。

### 6.4 动作安全

- 6 秒超时，超时按失败计；
- 连续 3 次异常 → 熔断 5 分钟；
- 熔断期间 provider 仍可握手，但卡不显示；
- 设置页显示「已熔断」，5 分钟后自动恢复。

---

## 7. 设置页：provider 声明，宿主渲染

上岛设置由**插件自己声明**，宿主只负责画出来并把改动回传。宿主不认识任何插件的业务字段，
所以新插件接入时宿主不需要改代码。

在 `hello` 的 provider 里带 `settings`（声明）与 `settingsValues`（当前值），
在 `handlers` 里带 `config`（接收改动）：

```js
api.hello(
  {
    id: 'my-plugin', name: 'My Plugin', version: '1.0.0', scopes: ['read'],
    sub: '一句话介绍',   // 可选：应用列表第二行
    order: 200,          // 可选：列表排序，小的在前
    settings: {
      groups: [{
        id: 'moments',
        label: '出现时机',
        items: [
          { id: 'open', kind: 'switch', label: '打开一本书时', sub: '推一张阅读卡', default: true },
          { id: 'dwell', kind: 'segment', label: '自动收起', default: '6',
            options: [{ value: '0', label: '不收起' }, { value: '6', label: '6s' }] },
        ],
      }],
    },
    settingsValues: { 'moments.open': true, 'moments.dwell': '6' },
  },
  {
    act: async () => ({ ok: true }),
    config: async (key, value) => {
      // key 是 `group.item`：自己持久化，然后按新值重发卡
      this.save({ [key]: value });
      this.pushCard();
      return { ok: true };
    },
  },
);
```

收口与限额（宿主强制，不符合就丢，不抛错）：

| 项 | 约束 |
|---|---|
| 组数 | ≤ 6；空组丢弃 |
| 每组项数 | ≤ 12 |
| `kind` | 只有 `switch` / `segment`；未知 kind 整项丢弃 |
| 组 id / 项 id | 小写字母、数字、`_`、`-`，≤ 32；**不含点**（点用于拼 `group.item`） |
| label / sub | 24 / 60 字符，纯文本（宿主转义） |
| segment 选项 | 2–6 个；value ≤ 24，label ≤ 16 |
| 整份 schema | ≤ 8 KiB，超了整个忽略 |

值的语义：

- `hello` 里的 `settingsValues` 是**全量快照**：插件重启后以它为准。
- `post({ kind:'event', name:'settings', data:{ values } })` 是**覆盖式增量**：只改带上的 key；
  要回默认就显式传默认值，不靠删 key。也可以只带 `data.schema` 来换声明。
- 用户改动时宿主调 `config(key, value)`，成功即乐观回显；插件随后可用 event 覆盖成真实状态。
- 返回 `ok:false` 时宿主回滚并把 `message` 显示在设置页脚注（不弹通知）。
- 与动作同口径：6 秒超时；连续 3 次异常熔断 5 分钟。
- `label` / `sub` 由插件按**自己当前的界面语言**声明，宿主原样渲染、不做翻译：
  切语言后重发 `hello`（或发 event `settings` 带上新 `schema`）就能换文案。

没声明 `settings` 的插件照样能上岛：列表里有总开关与连接信息，内页显示「该插件没有声明可选设置」。
设置页**不猜字段**——宿主不会根据卡片里的 block 反推配置项。

撤销授权时宿主广播 `bz-surface:revoked`（`detail = { id }`，`document` + `window` 双通道），
收到就停心跳，别继续空推被丢。

---

## 8. 握手与晚加载

宿主在 `onload` 时：

1. 安装 `window['bz-home:surface']`；
2. 在 `document` 与 `window` 上各广播一次 `bz-surface:host`（`detail` 是同一个 API 对象），
   兼容两种老写法；布局就绪后与 3 秒后各补发一次。

provider 两种接法（推荐两个都听，谁先到都能握手）：

```js
const api = window['bz-home:surface'];
if (api) connect(api);
document.addEventListener('bz-surface:host', (ev) => connect(ev.detail));
window.addEventListener('bz-surface:host', (ev) => connect(ev.detail));
```

`connect(api)` 必须用对象身份去重（`api === this.host` 就 return），否则同一次广播会重复 `hello`。
`hello` 可重复调用：同一 id 重复握手只更新 provider 信息与动作处理器，不清已推的卡。

provider 上线时宿主广播 `bz-surface:provider`（`detail` 是 provider 信息），设置页据此刷新列表。

---

## 9. 生命周期

| 时机 | 做什么 |
|---|---|
| 插件 `onload` | `hello`，按需推第一张卡 |
| 状态变化 | `post(card)`；同一 `key` 覆盖旧卡 |
| 心跳 | 每 20–30 秒重发同一张卡续租（live 卡必须） |
| 关书 / 停任务 | `post` 一张同 key 的 `done` 卡，或 `leave(providerId)` |
| 插件 `onunload` | `leave(providerId, 'unload')` |

`leave` 只清自己的卡，不会影响别的 provider。

---

## 10. 版本演进规则

v1 之后只允许：

- 给信封 / Card / Block / Action **加可选字段**；
- 给 `SURFACES`、`BLOCK_TYPES`、`ACTION_STYLES`、`effects` **追加**新值；
- 给 `HOST_CAPS` 追加新能力字段。

不允许：

- 改已有字段的类型或含义；
- 删已有字段 / 枚举值；
- 让旧 provider 的卡在未声明新能力时失效。

旧 host 遇到新 block 必须降级成 `text`；新 host 遇到旧 provider 必须按默认值补齐。
这条是「协议永久不改」的底线：**加，不删；降级，不崩。**

---

## 11. 安全与隐私

- 协议不提供读 vault、读文件、执行任意脚本的能力；provider 的动作在 provider 自己的进程里跑。
- host 只渲染 provider 给的文本与数字，不执行 HTML / SVG / JS。
- `privacy: true` 的卡在窗口失焦时只显示标题，正文与书名打码；全局隐私开关打开时所有卡都打码。窗口重新获得焦点会立刻撤销打码，不依赖 provider 下一次心跳。
- 第三方 id / 颜色 / 卡 key 都有前缀与保留域，不能冒充 bz 自家域。
- 不要在卡里放激活码、许可证、token、私钥或用户隐私原文；岛是常驻可见区域。
- **信任边界**：同进程插件之间没有密码学隔离。BSP 的准入、限额与熔断防的是误用和资源滥用，不防拥有 Node 权限的恶意插件；provider id 与保留域是命名空间，不是身份认证。真正敏感的能力（读文件、执行命令）始终留在各插件自己的权限里，由用户安装时的信任决定。

---

## 12. 调试清单

1. `window['bz-home:surface']` 是否存在？没有就同时监听 `document` / `window` 的 `bz-surface:host`。
2. `hello` 返回 `ok:false`？看 `message`：id 非法 / 保留 id / 版本不对。
3. 卡不显示？看设置页该 provider 是否「待授权」或「已熔断」。
4. 卡显示但动作没反应？`act` 是否在 6 秒内返回？连续异常会熔断。
5. 卡太大？用 `caps.maxCardBytes` 估算，中文按 3 字节算。
6. 晚加载？`bz-surface:host` 广播会补发。

一致性测试：

```bash
npm run test:bsp
```

它会在 Node 里直接打 `protocol.ts` / `arbiter.ts` / `registry.ts`，不启动 Obsidian。
