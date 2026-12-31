/* ============================================================
 * BZ Surface Protocol（BSP）v1 · 协议本体
 *
 * 一句话：**岛不是协议，卡才是。**
 *
 * bz home 把一个「状态卡（Card）」放到某个 surface 上（v1 只有灵动岛，
 * 之后可以是面板头、状态栏、锁屏……）。协议只认三样东西：
 *
 *   1. Card    —— 我有什么要给你看（blocks / actions / status / ttl）
 *   2. Action  —— 用户点了以后，回到 provider 的哪一段逻辑
 *   3. caps    —— 双方各自能吃什么，不认识的必须降级，不许崩
 *
 * 信封冻结（v1 之后只加字段，不改字段含义）：
 *   { v, kind, id, from, seq, ... }
 *
 * 第三方只需要「推送」：provider 发 card / event，host 发 action。
 * 「拉取」是 host 给自家插件留的后门（openSurface），不写进对外契约。
 *
 * 这一层不许 import obsidian、不许碰 DOM——一致性测试要在 node 里直接跑。
 * ============================================================ */

export const BSP_VERSION = 1 as const;

/** 表面：v1 只有岛；名字先占住，以后加不破坏旧 provider */
export const SURFACES = ['island', 'panel', 'statusbar'] as const;
export type SurfaceId = (typeof SURFACES)[number];

/** 卡片状态。重要性顺序与颜色语义都由它推出，provider 不用自己算分 */
export const STATUSES = ['live', 'due', 'done', 'ambient'] as const;
export type CardStatus = (typeof STATUSES)[number];

/** 卡片块。**未知块必须降级成 text**，这是协议对旧 host 的唯一硬要求 */
export const BLOCK_TYPES = [
  'title', 'progress', 'timer', 'rows', 'controls', 'form', 'series', 'badge', 'text', 'image',
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

/** 动作样式。danger 只给「删除 / 停用」这类，host 可以拒绝渲染 */
export const ACTION_STYLES = ['primary', 'plain', 'danger'] as const;
export type ActionStyle = (typeof ACTION_STYLES)[number];

/**
 * 卡片场景模板。auto = 宿主按 blocks 自动选；其余是 provider 的明确诉求。
 *
 * v1 的扩展规则：只追加，不删除、不改旧值。前 7 个是 B1 首发模板，
 * 后面是 SceneKit 的通用场景位；新宿主多认几个，旧宿主丢掉未知值按 auto 画。
 */
export const CARD_LAYOUTS = [
  'auto',
  'reader',
  'focus',
  'metric',
  'brief',
  'list',
  'form',
  'split',
  'rail',
  'pulse',
  'capture',
  'voice',
  'agenda',
  'review',
  'agent',
  'publish',
  'alert',
  'queue',
  'minimal',
] as const;
export type CardLayout = (typeof CARD_LAYOUTS)[number];

/* ---------------- provider 设置（宿主渲染，插件声明） ----------------
 *
 * 设置值不归宿主：provider 在 hello 里声明「有哪些项」，宿主只负责画出来
 * 并把用户改动回调给 provider。provider 自己持久化，自己决定怎么用。
 * 这样第三方接入不需要动宿主一行代码。
 */
export const SETTINGS_ITEM_KINDS = ['switch', 'segment'] as const;
export type SettingsItemKind = (typeof SETTINGS_ITEM_KINDS)[number];

/** 设置值只有两种：开关（boolean）与枚举（string） */
export type SettingsValue = boolean | string;

export interface SettingsOption {
  value: string;
  label: string;
}

export interface SettingsItem {
  id: string;
  kind: SettingsItemKind;
  label: string;
  /** 第二行说明，可为空 */
  sub?: string;
  /** 缺省值；switch 缺省 false，segment 缺省第一个选项 */
  default?: SettingsValue;
  /** segment 的选项，1–6 个 */
  options?: SettingsOption[];
  /** 该项当前不可改（provider 按运行状态决定），宿主置灰 */
  disabled?: boolean;
}

export interface SettingsGroup {
  id: string;
  label: string;
  /** 组下方的说明，可为空 */
  note?: string;
  items: SettingsItem[];
}

export interface ProviderSettings {
  groups: SettingsGroup[];
}

/** 限额：够一组真实设置用，又挡得住刷屏 */
export const MAX_SETTINGS_GROUPS = 6;
export const MAX_SETTINGS_ITEMS = 12;
export const MAX_SETTINGS_OPTIONS = 6;
export const MAX_SETTINGS_BYTES = 8 * 1024;

/** 外部 provider 拿到的说明书。以后加能力只追加，不删旧字段 */
export interface SurfaceCaps {
  v: typeof BSP_VERSION;
  surfaces: SurfaceId[];
  blocks: BlockType[];
  actionStyles: ActionStyle[];
  /** host 认识的场景模板；不认识 layout 的旧 host 会按 auto 处理 */
  layouts: CardLayout[];
  /** 单个 provider 同时最多几张卡 */
  maxCards: number;
  /** 单张卡 JSON 字节上限（UTF-8） */
  maxCardBytes: number;
  /** 每秒最多几条消息（令牌桶，允许短突发） */
  ratePerSecond: number;
  /** 卡片默认租约：provider 静默超过它，live 卡先下线 */
  leaseMs: number;
  /** host 能处理的 effect 种类 */
  effects: SurfaceEffectKind[];
}

export const HOST_CAPS: SurfaceCaps = {
  v: BSP_VERSION,
  surfaces: [...SURFACES],
  blocks: [...BLOCK_TYPES],
  actionStyles: [...ACTION_STYLES],
  layouts: [...CARD_LAYOUTS],
  maxCards: 3,
  maxCardBytes: 16 * 1024,
  ratePerSecond: 2,
  leaseMs: 5 * 60_000,
  effects: ['command', 'collapse', 'expand', 'refresh'],
};

export type SurfaceEffectKind = 'command' | 'collapse' | 'expand' | 'refresh';

export interface SurfaceProvider {
  /** 稳定 id：小写字母 / 数字 / 连字符 / 下划线 / 点，2–48 位；卡 key 会强制加它做前缀 */
  id: string;
  name: string;
  version: string;
  homepage?: string;
  /** 能力声明：read / review / bill / system… 只用于展示与授权说明 */
  scopes: string[];
  /** lucide 图标名（**不是 SVG path**；v1 冻结时就为第三方换掉这条） */
  icon?: string;
  /** 域色，十六进制；不给我们用保留色 */
  accent?: string;
  /** 应用列表里的一句话介绍；缺省由宿主给通用描述 */
  sub?: string;
  /** 应用列表排序：小的在前，缺省 100 */
  order?: number;
  /** 声明「上岛设置」的分组与项；宿主据此渲染设置页 */
  settings?: ProviderSettings;
  /** 各设置项的当前值；缺省走 item.default */
  settingsValues?: Record<string, SettingsValue>;
}

/* ---------------- blocks ---------------- */

export interface SurfaceAction {
  id: string;
  label: string;
  /** lucide 图标名 */
  icon?: string;
  style?: ActionStyle;
  /** 二次确认文案；缺省不确认 */
  confirm?: string;
}

export interface TitleBlock {
  type: 'title';
  text: string;
  sub?: string;
}

export interface ProgressBlock {
  type: 'progress';
  /** 0–1；越界会被夹住 */
  value: number;
  label?: string;
  /** 不确定进度（还在算） */
  indeterminate?: boolean;
}

export interface TimerBlock {
  type: 'timer';
  /** up = 正计时（本次已读）；down = 倒计时（离目标还差） */
  mode: 'up' | 'down';
  /** 正计时起点（毫秒戳）；有它时 host 自己每秒走，provider 不用心跳 */
  since?: number;
  /** down 模式的剩余秒数；up 模式没有 since 时的已过秒数 */
  seconds?: number;
  running?: boolean;
  label?: string;
}

export interface RowsBlock {
  type: 'rows';
  items: RowItem[];
}

/** 行状态：让 agent 步骤、同步阶段、冲突文件共用一套语义，不靠中文字符串猜颜色 */
export const ROW_STATES = ['done', 'active', 'idle', 'warn'] as const;
export type RowState = (typeof ROW_STATES)[number];

export interface RowItem {
  k: string;
  v: string;
  mono?: boolean;
  meta?: string;
  /** 行首缩略图（书封等）；与 image 块同一套地址白名单 */
  cover?: string;
  /** done = 已完成 / active = 进行中 / idle = 待开始 / warn = 需要处理 */
  state?: RowState;
}

export interface ControlsBlock {
  type: 'controls';
  actions: SurfaceAction[];
}

export interface FormField {
  id: string;
  label: string;
  value?: string;
  placeholder?: string;
  multiline?: boolean;
}

export interface FormBlock {
  type: 'form';
  fields: FormField[];
  submit: SurfaceAction;
}

export interface SeriesBlock {
  type: 'series';
  label?: string;
  /** 每根柱的值；host 按最大值归一化 */
  values: number[];
  caption?: string;
}

export interface BadgeBlock {
  type: 'badge';
  text: string;
  tone?: 'ok' | 'warn' | 'info';
}

/**
 * 图片块（v1 可选扩展）：只收 http(s) / app:// / data:image 三种地址。
 * 旧宿主的 isBlockType 不认识它，会按 text 降级——所以 provider 发图时
 * 同时带 `text` 作为回退文案，旧宿主就能显示书名而不是空一块。
 */
export interface ImageBlock {
  type: 'image';
  url: string;
  /** 回退文案（旧宿主降级成 text 时显示） */
  text?: string;
  alt?: string;
  /** 宽高比，0.3–3；宿主按它留位 */
  ratio?: number;
  fit?: 'cover' | 'contain';
}

export interface TextBlock {
  type: 'text';
  text: string;
  dim?: boolean;
}

export type SurfaceBlock =
  | TitleBlock
  | ProgressBlock
  | TimerBlock
  | RowsBlock
  | ControlsBlock
  | FormBlock
  | SeriesBlock
  | BadgeBlock
  | TextBlock
  | ImageBlock;

/** 收起胶囊专用的一段文案；缺省由 host 从 blocks 推导 */
export interface CardCompact {  title?: string;
  sub?: string;
  /** 右侧小图：百分比 / 圆环 / 细条 / 圆点 / 对勾 / 箭头 / 感叹号 */
  tail?: 'pct' | 'ring' | 'bar' | 'dots' | 'check' | 'arrow' | 'alert';
  /** pct / bar / dots / alert 的具体值（bar 传 0–100） */
  value?: string;
}

const COMPACT_TAILS = ['pct', 'ring', 'bar', 'dots', 'check', 'arrow', 'alert'] as const;

export interface SurfaceCard {
  /** provider 内的稳定 key；进 host 会被重写成 `<providerId>:<key>` */
  key: string;
  /** 收起形态的文案与右侧小图；不改展开卡 */
  compact?: CardCompact;
  /** 这张卡愿意上哪些 surface；缺省 ['island'] */
  surfaces?: SurfaceId[];
  status: CardStatus;
  /** 显式重要性（0–1000）；缺省按 status 推 */
  importance?: number;
  /** 状态从什么时候开始（毫秒戳）；用于排序与「刚刚」 */
  since: number;
  /** 毫秒；0 = 不过期。缺省按 status 推 */
  ttl?: number;
  /** 粘性：鼠标移开不自动收起，只能点关闭 / 用户操作 */
  sticky?: boolean;
  /** 域色；缺省用 provider.accent */
  accent?: string;
  /** 隐私卡：窗口失焦时只露标题，收起正文 */
  privacy?: boolean;
  /** 场景模板；缺省 auto（host 按 blocks 选） */
  layout?: CardLayout;
  blocks: SurfaceBlock[];
  /** 卡底按钮，最多 4 个；更多请放进 controls 块 */
  actions?: SurfaceAction[];
  /** 协议扩展位：host 不认识就忽略，不报错 */
  extensions?: Record<string, unknown>;
}

/* ---------------- 信封 ---------------- */

export interface SurfaceHelloMessage {
  v: typeof BSP_VERSION;
  kind: 'hello';
  id: string;
  from: string;
  provider: SurfaceProvider;
}

export interface SurfaceCardMessage {
  v: typeof BSP_VERSION;
  kind: 'card';
  id: string;
  from: string;
  seq: number;
  card: SurfaceCard;
}

export interface SurfaceActionMessage {
  v: typeof BSP_VERSION;
  kind: 'action';
  id: string;
  from: string;
  to: string;
  action: string;
  payload?: unknown;
}

export interface SurfaceResultMessage {
  v: typeof BSP_VERSION;
  kind: 'result';
  id: string;
  from: string;
  to: string;
  replyTo: string;
  ok: boolean;
  message?: string;
  effects?: SurfaceEffect[];
}

export interface SurfaceEventMessage {
  v: typeof BSP_VERSION;
  kind: 'event';
  id: string;
  from: string;
  name: string;
  data?: unknown;
}

export type SurfaceMessage =
  | SurfaceHelloMessage
  | SurfaceCardMessage
  | SurfaceActionMessage
  | SurfaceResultMessage
  | SurfaceEventMessage;

export interface SurfaceEffect {
  kind: SurfaceEffectKind;
  /** command 用：Obsidian 命令 id */
  command?: string;
  /** refresh 用：让 host 重画 */
  target?: string;
}

export interface SurfaceActionResult {
  ok: boolean;
  message?: string;
  effects?: SurfaceEffect[];
}

/** host 交给 provider 的动作处理器；返回值决定岛内联提示 */
export type SurfaceActionHandler = (
  action: string,
  payload?: unknown,
) => SurfaceActionResult | Promise<SurfaceActionResult>;

/**
 * host 把用户在设置页改的值交给 provider。key 是 `group.item`。
 * provider 负责持久化与重发卡；返回 ok=false 时宿主回滚界面并内联提示。
 * 与动作同口径：6 秒超时、异常计入违规。
 */
export type SurfaceConfigHandler = (
  key: string,
  value: SettingsValue,
) => SurfaceActionResult | Promise<SurfaceActionResult>;

export interface SurfaceHelloReply {
  ok: boolean;
  v: typeof BSP_VERSION;
  caps: SurfaceCaps;
  /** host 给的 provider 级 key 前缀（就是 provider.id） */
  prefix: string;
  message?: string;
  /**
   * 宿主实际收下了多少设置项；provider 可以拿它和自己声明的数量对账。
   * 不合法的 id / 未知 kind 会被静默丢弃，这里能看出少了几个。
   */
  settings?: { groups: number; items: number } | null;
}

/** 全局入口对象；第三方在 onload 里拿 window['bz-home:surface'] */
export interface BzSurfaceHostApi {
  v: typeof BSP_VERSION;
  caps: SurfaceCaps;
  hello(provider: SurfaceProvider, handlers?: {
    act?: SurfaceActionHandler;
    config?: SurfaceConfigHandler;
  }): SurfaceHelloReply;
  /** provider → host：只接受 card / event；其余 kind 一律拒绝并计入违规 */
  post(message: SurfaceMessage): void;
  /** 主动下线自己的全部卡片（禁用插件 / 关书时调；只认自己的 id） */
  leave(providerId: string, reason?: string): void;
  /** 看看 host 在不在线（第三方探活用） */
  ping(): { ok: boolean; v: number; caps: SurfaceCaps };
}

export const SURFACE_HOST_KEY = 'bz-home:surface';
export const SURFACE_HOST_EVENT = 'bz-surface:host';
export const SURFACE_PROVIDER_EVENT = 'bz-surface:provider';
/**
 * 用户撤销授权（或关掉应用总开关）时广播 `{ id }`，`document` + `window` 双通道。
 * provider 收到就停心跳、别再白推卡 —— 单向通知，宿主不接受任何回应。
 */
export const SURFACE_REVOKED_EVENT = 'bz-surface:revoked';

/** 保留域：名字与颜色只给 bz 自家域用，第三方不许占 */
export const RESERVED_PROVIDER_IDS = ['bz-reader', 'bz-review', 'bz-bill', 'bz-sync', 'bz-home', 'bz-surface'];

export const RESERVED_ACCENTS = ['#C9A46B', '#8a6a3a', '#7c5cd6', '#5f7f57', '#2E7D8C'];

/** 展示层用：这个颜色是不是 bz 自家保留色（大小写不敏感） */
export function isReservedAccent(color: string): boolean {
  return RESERVED_ACCENTS.some((c) => c.toLowerCase() === color.toLowerCase());
}

export const DEFAULT_STATUS_IMPORTANCE: Record<CardStatus, number> = {
  live: 900,
  due: 700,
  done: 600,
  ambient: 400,
};

export const DEFAULT_TTL_MS: Record<CardStatus, number> = {
  live: 90_000,
  due: 10 * 60_000,
  done: 2 * 60_000,
  ambient: 30 * 60_000,
};

export const MAX_IMPORTANCE = 1000;
export const MAX_BLOCKS = 12;
export const MAX_ACTIONS = 4;

/* ---------------- 取值与收口（纯函数，测试直接打） ---------------- */

export function isSurfaceId(value: unknown): value is SurfaceId {
  return typeof value === 'string' && (SURFACES as readonly string[]).includes(value);
}

export function isCardStatus(value: unknown): value is CardStatus {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
}

export function isCardLayout(value: unknown): value is CardLayout {
  return typeof value === 'string' && (CARD_LAYOUTS as readonly string[]).includes(value);
}

export function isBlockType(value: unknown): value is BlockType {
  return typeof value === 'string' && (BLOCK_TYPES as readonly string[]).includes(value);
}

export function isRowState(value: unknown): value is RowState {
  return typeof value === 'string' && (ROW_STATES as readonly string[]).includes(value);
}

export function clampText(value: unknown, max = 240): string {
  const text = typeof value === 'string' ? value
    : typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

export function clampImportance(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_IMPORTANCE, Math.max(0, Math.round(value)));
}

export function safeAccent(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const v = value.trim().toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(v)) return undefined;
  return v;
}

/**
 * UTF-8 字节数（不依赖 TextEncoder，node 与老宿主都能跑）。
 * 卡片限额按字节算，不是按字符算——中文一字符三字节，按字符算会放水三倍。
 */
export function utf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

export function cardBytes(card: SurfaceCard): number {
  try {
    return utf8Bytes(JSON.stringify(card));
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}

/** provider id 的命名收口：挡住 `bz-reader:` 这种冒充前缀 */
export function isProviderId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{1,47}$/.test(value);
}

export function isThirdParty(providerId: string): boolean {
  return !RESERVED_PROVIDER_IDS.includes(providerId);
}

/* ---------------- 设置收口 ---------------- */

/** 组 id / 项 id：小写、数字、下划线、连字符；不含点（值 key 用点拼接，必须可解析） */
const SETTINGS_ID_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/;

/**
 * 第三方 schema 是不可信输入：组/项/选项都限量，文案截断，认知外的控件整项丢弃。
 * 返回 null 表示「这份 schema 不能用」，宿主就当它没声明设置。
 */
export function normalizeSettings(raw: unknown): ProviderSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const groupsRaw = Array.isArray(src.groups) ? src.groups.slice(0, MAX_SETTINGS_GROUPS) : [];
  const groups: SettingsGroup[] = [];
  const seenGroup = new Set<string>();
  for (const g of groupsRaw) {
    if (!g || typeof g !== 'object') continue;
    const go = g as Record<string, unknown>;
    const id = clampText(go.id, 32);
    if (!SETTINGS_ID_RE.test(id) || seenGroup.has(id)) continue;
    const itemsRaw = Array.isArray(go.items) ? go.items.slice(0, MAX_SETTINGS_ITEMS) : [];
    const items: SettingsItem[] = [];
    const seenItem = new Set<string>();
    for (const it of itemsRaw) {
      const item = normalizeSettingsItem(it, seenItem);
      if (item) items.push(item);
    }
    if (!items.length) continue;
    seenGroup.add(id);
    const group: SettingsGroup = { id, label: clampText(go.label, 24) || id, items };
    if (typeof go.note === 'string' && go.note.trim()) group.note = clampText(go.note, 80);
    groups.push(group);
  }
  if (!groups.length) return null;
  const out: ProviderSettings = { groups };
  /* schema 不参与 16KB 卡片限额，单独立一条 */
  if (utf8Bytes(JSON.stringify(out)) > MAX_SETTINGS_BYTES) return null;
  return out;
}

function normalizeSettingsItem(raw: unknown, seen: Set<string>): SettingsItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = clampText(o.id, 32);
  if (!SETTINGS_ID_RE.test(id) || seen.has(id)) return null;
  const kind = typeof o.kind === 'string' && (SETTINGS_ITEM_KINDS as readonly string[]).includes(o.kind)
    ? (o.kind as SettingsItemKind)
    : null;
  /* 认不出的控件整项丢弃：设置项没法像未知块那样降级成一句话 */
  if (!kind) return null;
  const label = clampText(o.label, 24);
  if (!label) return null;
  const item: SettingsItem = { id, kind, label };
  if (typeof o.sub === 'string' && o.sub.trim()) item.sub = clampText(o.sub, 60);
  if (kind === 'segment') {
    const optsRaw = Array.isArray(o.options) ? o.options.slice(0, MAX_SETTINGS_OPTIONS) : [];
    const options: SettingsOption[] = [];
    const seenValue = new Set<string>();
    for (const op of optsRaw) {
      const oo = (op ?? {}) as Record<string, unknown>;
      const value = clampText(oo.value, 24);
      const optionLabel = clampText(oo.label, 16);
      if (!value || !optionLabel || seenValue.has(value)) continue;
      seenValue.add(value);
      options.push({ value, label: optionLabel });
    }
    /* 一个选项的分段没有意义 */
    if (options.length < 2) return null;
    item.options = options;
    const fallback = options[0].value;
    item.default = typeof o.default === 'string' && options.some((x) => x.value === o.default)
      ? o.default
      : fallback;
  } else {
    item.default = o.default === true;
  }
  if (o.disabled === true) item.disabled = true;
  seen.add(id);
  return item;
}

/** 按 schema 收口一份值：未知 key 丢掉，类型不对退回默认值 */
export function normalizeSettingsValues(
  raw: unknown,
  settings: ProviderSettings | null,
): Record<string, SettingsValue> {
  const out: Record<string, SettingsValue> = {};
  if (!settings) return out;
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  for (const group of settings.groups) {
    for (const item of group.items) {
      const key = `${group.id}.${item.id}`;
      const value = src[key];
      if (item.kind === 'switch') {
        out[key] = typeof value === 'boolean' ? value : item.default === true;
      } else {
        const options = item.options ?? [];
        out[key] = typeof value === 'string' && options.some((o) => o.value === value)
          ? value
          : String(item.default ?? options[0]?.value ?? '');
      }
    }
  }
  return out;
}

/** 按 `group.item` 找设置项；找不到返回 null */
export function settingsItemByKey(
  settings: ProviderSettings | null,
  key: string,
): SettingsItem | null {
  if (!settings || typeof key !== 'string') return null;
  for (const group of settings.groups) {
    for (const item of group.items) {
      if (`${group.id}.${item.id}` === key) return item;
    }
  }
  return null;
}

/** 把一个改动收口成合法值；非法返回 undefined（调用方计违规） */
export function coerceSettingsValue(item: SettingsItem, value: unknown): SettingsValue | undefined {
  if (item.kind === 'switch') return typeof value === 'boolean' ? value : undefined;
  if (typeof value !== 'string') return undefined;
  return (item.options ?? []).some((o) => o.value === value) ? value : undefined;
}

/**
 * 把任意输入收口成一张能渲染的卡。
 * 收口失败返回 null（调用方计一次违规），**不抛错**——一张坏卡不能把岛带崩。
 */
export function normalizeCard(raw: unknown, provider: SurfaceProvider): SurfaceCard | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const key = clampText(src.key, 64);
  if (!key) return null;
  const status = isCardStatus(src.status) ? src.status : 'ambient';
  const since = typeof src.since === 'number' && Number.isFinite(src.since) ? src.since : Date.now();
  const surfaces = Array.isArray(src.surfaces)
    ? src.surfaces.filter(isSurfaceId)
    : (['island'] as SurfaceId[]);
  const blocksRaw = Array.isArray(src.blocks) ? src.blocks.slice(0, MAX_BLOCKS) : [];
  const blocks: SurfaceBlock[] = [];
  for (const item of blocksRaw) {
    const block = normalizeBlock(item);
    if (block) blocks.push(block);
  }
  const actions = normalizeActions(src.actions).slice(0, MAX_ACTIONS);
  const accent = safeAccent(src.accent) ?? safeAccent(provider.accent);
  const ttl = typeof src.ttl === 'number' && Number.isFinite(src.ttl)
    ? Math.max(0, Math.min(24 * 60 * 60_000, src.ttl))
    : DEFAULT_TTL_MS[status];
  const card: SurfaceCard = {
    key,
    status,
    since,
    ttl,
    importance: clampImportance(src.importance, DEFAULT_STATUS_IMPORTANCE[status]),
    surfaces: surfaces.length ? surfaces : ['island'],
    sticky: src.sticky === true,
    privacy: src.privacy === true,
    blocks,
    actions,
  };
  if (accent) card.accent = accent;
  const compact = normalizeCompact(src.compact);
  if (compact) card.compact = compact;
  if (isCardLayout(src.layout) && src.layout !== 'auto') card.layout = src.layout;
  if (src.extensions && typeof src.extensions === 'object') {
    card.extensions = src.extensions as Record<string, unknown>;
  }
  return card;
}

function normalizeCompact(raw: unknown): CardCompact | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const c = raw as Record<string, unknown>;
  const out: CardCompact = {};
  if (typeof c.title === 'string') out.title = clampText(c.title, 48);
  if (typeof c.sub === 'string') out.sub = clampText(c.sub, 64);
  if (typeof c.value === 'string') out.value = clampText(c.value, 24);
  if (typeof c.tail === 'string' && (COMPACT_TAILS as readonly string[]).includes(c.tail)) {
    out.tail = c.tail as CardCompact['tail'];
  }
  return Object.keys(out).length ? out : undefined;
}

function normalizeActions(raw: unknown): SurfaceAction[] {
  if (!Array.isArray(raw)) return [];
  const out: SurfaceAction[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const id = clampText(a.id, 48);
    const label = clampText(a.label, 24);
    if (!id || !label) continue;
    const style = typeof a.style === 'string' && (ACTION_STYLES as readonly string[]).includes(a.style)
      ? (a.style as ActionStyle)
      : 'plain';
    const action: SurfaceAction = { id, label, style };
    if (typeof a.icon === 'string') action.icon = clampText(a.icon, 32);
    if (typeof a.confirm === 'string') action.confirm = clampText(a.confirm, 80);
    out.push(action);
  }
  return out;
}

/** 未知块降级成 text：老 host 看到新块时唯一的正确姿势 */
export function normalizeBlock(raw: unknown): SurfaceBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const type = b.type;
  if (!isBlockType(type)) {
    const text = clampText(b.text, 240);
    return text ? { type: 'text', text, dim: true } : null;
  }
  switch (type) {
    case 'title': {
      const text = clampText(b.text, 80);
      if (!text) return null;
      const out: TitleBlock = { type, text };
      if (typeof b.sub === 'string') out.sub = clampText(b.sub, 120);
      return out;
    }
    case 'progress': {
      const value = typeof b.value === 'number' && Number.isFinite(b.value)
        ? Math.min(1, Math.max(0, b.value))
        : 0;
      const out: ProgressBlock = { type, value };
      if (typeof b.label === 'string') out.label = clampText(b.label, 40);
      if (b.indeterminate === true) out.indeterminate = true;
      return out;
    }
    case 'timer': {
      const mode = b.mode === 'down' ? 'down' : 'up';
      const out: TimerBlock = { type, mode };
      if (typeof b.since === 'number' && Number.isFinite(b.since)) out.since = b.since;
      if (typeof b.seconds === 'number' && Number.isFinite(b.seconds)) {
        out.seconds = Math.max(0, Math.round(b.seconds));
      }
      if (typeof b.running === 'boolean') out.running = b.running;
      if (typeof b.label === 'string') out.label = clampText(b.label, 40);
      return out;
    }
    case 'rows': {
      const items = Array.isArray(b.items) ? b.items.slice(0, 8) : [];
      const rows = items
        .map((it) => {
          const o = (it ?? {}) as Record<string, unknown>;
          const row: RowItem = {
            k: clampText(o.k, 32),
            v: clampText(o.v, 64),
          };
          if (o.mono === true) row.mono = true;
          if (typeof o.meta === 'string' && o.meta) row.meta = clampText(o.meta, 24);
          if (isRowState(o.state)) row.state = o.state;
          if (typeof o.cover === 'string' && isSafeImageUrl(o.cover)) row.cover = o.cover;
          return row;
        })
        .filter((it) => it.k || it.v);
      return rows.length ? { type, items: rows } : null;
    }
    case 'controls': {
      const actions = normalizeActions(b.actions).slice(0, MAX_ACTIONS);
      return actions.length ? { type, actions } : null;
    }
    case 'form': {
      const fields = Array.isArray(b.fields) ? b.fields.slice(0, 4) : [];
      const norm = fields
        .map((f) => {
          const o = (f ?? {}) as Record<string, unknown>;
          const id = clampText(o.id, 32);
          const label = clampText(o.label, 40);
          if (!id || !label) return null;
          const field: FormField = { id, label };
          if (typeof o.value === 'string') field.value = clampText(o.value, 200);
          if (typeof o.placeholder === 'string') field.placeholder = clampText(o.placeholder, 80);
          if (o.multiline === true) field.multiline = true;
          return field;
        })
        .filter((f): f is FormField => !!f);
      const submit = normalizeActions([b.submit])[0];
      return norm.length && submit ? { type, fields: norm, submit } : null;
    }
    case 'series': {
      const values = Array.isArray(b.values)
        ? b.values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).slice(0, 14)
        : [];
      if (!values.length) return null;
      const out: SeriesBlock = { type, values };
      if (typeof b.label === 'string') out.label = clampText(b.label, 40);
      if (typeof b.caption === 'string') out.caption = clampText(b.caption, 60);
      return out;
    }
    case 'badge': {
      const text = clampText(b.text, 32);
      if (!text) return null;
      const tone = b.tone === 'ok' || b.tone === 'warn' ? b.tone : 'info';
      return { type, text, tone };
    }
    case 'text': {
      const text = clampText(b.text, 240);
      if (!text) return null;
      return { type, text, ...(b.dim === true ? { dim: true } : {}) };
    }
    case 'image': {
      const url = typeof b.url === 'string' ? b.url.trim() : '';
      if (!isSafeImageUrl(url)) {
        /* 不安全地址按协议降级成 text，别让坏图占位 */
        const text = clampText(b.text ?? b.alt ?? '', 80);
        return text ? { type: 'text', text, dim: true } : null;
      }
      const out: ImageBlock = { type, url };
      if (typeof b.text === 'string') out.text = clampText(b.text, 80);
      if (typeof b.alt === 'string') out.alt = clampText(b.alt, 80);
      if (typeof b.ratio === 'number' && Number.isFinite(b.ratio)) {
        out.ratio = Math.min(3, Math.max(0.3, b.ratio));
      }
      if (b.fit === 'contain') out.fit = 'contain';
      return out;
    }
    default:
      return null;
  }
}

/** 图片地址白名单：http(s) / app:// / data:image。别让 javascript: 或超长串进 DOM */
function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(url)) {
    return url.length <= 200_000;
  }
  if (url.length > 1000) return false;
  return /^https?:\/\/[^\s<>"']+$/i.test(url) || /^app:\/\/[^\s<>"']+$/i.test(url);
}

/** 卡片是否过期。ttl=0 永不过期；sticky 不自动过期 */
export function isExpired(card: SurfaceCard, now: number): boolean {
  if (card.sticky) return false;
  if (!card.ttl) return false;
  return now - card.since > card.ttl;
}

/**
 * 排序分：status 基准 + 「刚刚变过」的加成 + 粘性微调。
 * 加成随时间线性衰减，不抢 status 的层级（done 永远压不过 live）。
 */
export function cardScore(card: SurfaceCard, now: number): number {
  const base = clampImportance(card.importance, DEFAULT_STATUS_IMPORTANCE[card.status]);
  const age = Math.max(0, now - card.since);
  const recency = Math.max(0, 60_000 - age) / 60_000 * 80;
  return base + recency + (card.sticky ? 10 : 0);
}
