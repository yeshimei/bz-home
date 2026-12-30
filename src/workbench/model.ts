/* ============================================================
 * bz home · 工作台 · 纯状态层
 *
 * 只放纯函数：缺省、归一化、增删复制、排序、缩放、页面编排、入口行为。
 * 不碰 DOM、不碰 Obsidian，全部可在 vitest 里单测。
 * ============================================================ */
import type {
  MultiFormKey,
  PageId,
  PageOrder,
  SingleFormKey,
  TriggerConfig,
  TriggerKey,
  WidgetSettingDef,
  WidgetSettingValue,
  WidgetSettings,
  WidgetSettingsMap,
  WorkbenchConfig,
  WorkbenchItem,
  WorkbenchWidgetDef,
} from './types';

/** 布局 schema 版本。v1（无版本字段 / schema < 2）是旧 ROW_H=76 的大卡体系 */
export const WB_SCHEMA = 2;

/** 浮窗三栏并排时的固定列宽与工作台栅格最小可用宽（panel 断点与 host 默认宽共用） */
export const FLOAT_ENTRIES_COL = 240;
export const FLOAT_TIMELINE_COL = 280;
export const WB_GRID_MIN_WIDTH = 720;
export const WB_COL_PAD = 32;

/**
 * 浮窗含工作台的多页组合并排所需的最小正文宽：
 * 固定列宽（入口 240 / 时间线 280）+ 工作台自身左右内边距 32 + 栅格 12 列所需 720。
 * 每种页组合各算各的，不共用一个三栏大阈值。
 */
export function floatSideBySideMinWidth(pages: readonly PageId[]): number {
  let w = WB_GRID_MIN_WIDTH + WB_COL_PAD;
  if (pages.includes('entries')) w += FLOAT_ENTRIES_COL;
  if (pages.includes('timeline')) w += FLOAT_TIMELINE_COL;
  return w;
}

export const PAGE_IDS: readonly PageId[] = ['entries', 'timeline', 'workspace'];
export const PAGE_NAME: Record<PageId, string> = { entries: '入口', timeline: '时间线', workspace: '工作台' };

export const MULTI_FORMS: readonly MultiFormKey[] = ['float', 'bottom', 'island'];
export const MULTI_FORM_NAME: Record<MultiFormKey, string> = { float: '浮窗', bottom: '底栏', island: '灵动岛' };
/** 各多栏形态可放的页：底栏 / 灵动岛弹层只有 入口 + 时间线 */
export const MULTI_PAGES: Record<MultiFormKey, readonly PageId[]> = {
  float: PAGE_IDS,
  bottom: ['entries', 'timeline'],
  island: ['entries', 'timeline'],
};
export const MULTI_PAGE_DEFAULT: Record<MultiFormKey, PageOrder> = {
  float: { order: ['entries', 'timeline', 'workspace'], hidden: [] },
  bottom: { order: ['entries', 'timeline'], hidden: [] },
  island: { order: ['entries', 'timeline'], hidden: [] },
};

export const SINGLE_FORMS: readonly SingleFormKey[] = ['left', 'right', 'edge-left', 'edge-right'];
export const SINGLE_FORM_NAME: Record<SingleFormKey, string> = {
  left: '左栏页',
  right: '右栏页',
  'edge-left': '左贴边',
  'edge-right': '右贴边',
};

export const TRIGGER_KEYS: readonly TriggerKey[] = ['ribbon', 'statusbar', 'header', 'island', 'bottom', 'edge-left', 'edge-right'];
export const TRIGGER_NAME: Record<TriggerKey, string> = {
  ribbon: '图标区',
  statusbar: '状态栏',
  header: '页眉图标',
  island: '灵动岛',
  bottom: '底栏',
  'edge-left': '左贴边',
  'edge-right': '右贴边',
};

/** 组件 id（顺序即画廊里的顺序：读书 → 复习 → 记账 → 首页 → BZ 工具） */
export const WIDGET_IDS: readonly string[] = [
  'reader-continue', 'reader-goal', 'reader-shelf', 'reader-highlight', 'reader-heat',
  'reader-stats', 'reader-tts', 'reader-search', 'reader-bookmarks', 'reader-ai',
  'reader-progress', 'reader-milestone',
  'review-due', 'review-plan', 'review-decks', 'review-flash', 'review-cloze',
  'review-quiz', 'review-streak', 'review-heat', 'review-newcard', 'review-retention',
  'review-forecast', 'review-today', 'review-ratings',
  'bill-month', 'bill-quick-add', 'bill-donut', 'bill-trend', 'bill-budget',
  'bill-pending', 'bill-recent', 'bill-today', 'bill-top', 'bill-import',
  'bill-cashflow', 'bill-pace',
  'home-clock', 'home-pomodoro', 'home-todo', 'home-note', 'home-launch',
  'home-overview', 'home-countdown', 'home-today',
  'bz-memo', 'bz-diary', 'bz-favorites', 'bz-clipbook', 'bz-belongings',
  'bz-cinema', 'bz-knowledge',
];

export const MAX_ITEMS = 40;
export const MAX_W = 12;
export const MAX_H = 8;

export interface WidgetSizeSpec {
  w: number;
  h: number;
  minW: number;
  minH: number;
}

/**
 * 全部组件的默认尺寸与最小尺寸（12 列栅格；ROW_H 58 / GAP 12）。
 * 与 widgets-*.ts 的定义表同值，tests/workbench-model.test.ts 有一条断言守住两边不漂移。
 */
export const WIDGET_SIZES: Readonly<Record<string, WidgetSizeSpec>> = {
  'reader-continue': { w: 6, h: 3, minW: 4, minH: 3 },
  'reader-goal': { w: 4, h: 3, minW: 3, minH: 3 },
  'reader-shelf': { w: 4, h: 3, minW: 3, minH: 3 },
  'reader-highlight': { w: 4, h: 3, minW: 3, minH: 2 },
  'reader-heat': { w: 4, h: 3, minW: 3, minH: 2 },
  'reader-stats': { w: 4, h: 2, minW: 4, minH: 2 },
  'reader-tts': { w: 4, h: 2, minW: 3, minH: 2 },
  'reader-search': { w: 4, h: 3, minW: 3, minH: 2 },
  'reader-bookmarks': { w: 4, h: 3, minW: 3, minH: 2 },
  'reader-ai': { w: 4, h: 3, minW: 3, minH: 2 },
  'reader-progress': { w: 6, h: 3, minW: 4, minH: 2 },
  'reader-milestone': { w: 4, h: 2, minW: 3, minH: 2 },
  'review-due': { w: 3, h: 2, minW: 3, minH: 2 },
  'review-plan': { w: 4, h: 3, minW: 4, minH: 2 },
  'review-decks': { w: 4, h: 3, minW: 4, minH: 2 },
  'review-flash': { w: 6, h: 3, minW: 4, minH: 3 },
  'review-cloze': { w: 4, h: 3, minW: 4, minH: 3 },
  'review-quiz': { w: 6, h: 4, minW: 4, minH: 4 },
  'review-streak': { w: 3, h: 2, minW: 3, minH: 2 },
  'review-heat': { w: 4, h: 3, minW: 3, minH: 2 },
  'review-newcard': { w: 4, h: 3, minW: 3, minH: 3 },
  'review-retention': { w: 4, h: 3, minW: 3, minH: 2 },
  'review-forecast': { w: 4, h: 3, minW: 3, minH: 2 },
  'review-today': { w: 3, h: 2, minW: 3, minH: 2 },
  'review-ratings': { w: 4, h: 3, minW: 3, minH: 2 },
  'bill-month': { w: 6, h: 2, minW: 4, minH: 2 },
  'bill-quick-add': { w: 4, h: 3, minW: 4, minH: 3 },
  'bill-donut': { w: 4, h: 3, minW: 4, minH: 3 },
  'bill-trend': { w: 6, h: 3, minW: 4, minH: 3 },
  'bill-budget': { w: 3, h: 2, minW: 3, minH: 2 },
  'bill-pending': { w: 4, h: 3, minW: 4, minH: 3 },
  'bill-recent': { w: 4, h: 3, minW: 4, minH: 3 },
  'bill-today': { w: 3, h: 2, minW: 3, minH: 2 },
  'bill-top': { w: 3, h: 3, minW: 3, minH: 3 },
  'bill-import': { w: 4, h: 3, minW: 4, minH: 3 },
  'bill-cashflow': { w: 4, h: 2, minW: 3, minH: 2 },
  'bill-pace': { w: 4, h: 3, minW: 3, minH: 2 },
  'home-clock': { w: 3, h: 2, minW: 3, minH: 2 },
  'home-pomodoro': { w: 4, h: 3, minW: 3, minH: 3 },
  'home-todo': { w: 4, h: 3, minW: 3, minH: 3 },
  'home-note': { w: 4, h: 3, minW: 3, minH: 2 },
  'home-launch': { w: 3, h: 2, minW: 3, minH: 2 },
  'home-overview': { w: 6, h: 2, minW: 4, minH: 2 },
  'home-countdown': { w: 3, h: 2, minW: 3, minH: 2 },
  'home-today': { w: 4, h: 3, minW: 4, minH: 2 },
  'bz-memo': { w: 4, h: 3, minW: 3, minH: 2 },
  'bz-diary': { w: 4, h: 3, minW: 3, minH: 2 },
  'bz-favorites': { w: 4, h: 3, minW: 3, minH: 2 },
  'bz-clipbook': { w: 4, h: 2, minW: 3, minH: 2 },
  'bz-belongings': { w: 4, h: 3, minW: 3, minH: 2 },
  'bz-cinema': { w: 4, h: 3, minW: 3, minH: 2 },
  'bz-knowledge': { w: 4, h: 2, minW: 3, minH: 2 },
};

/**
 * 缺省工作台：四段等高带拼满 12 列，无空洞：
 * 3 行（继续阅读 + 闪卡）→ 2 行（时钟 + 今日到期 + 本月支出）→
 * 3 行（记一笔 + 分类占比 + 待办）→ 3 行（今日动静 + 速记 + 今日阅读）。
 */
const DEFAULT_ITEMS: readonly string[] = [
  'reader-continue', 'review-flash',
  'home-clock', 'review-due', 'bill-month',
  'bill-quick-add', 'bill-donut', 'home-todo',
  'home-today', 'home-note', 'reader-goal',
];

const DEFAULT_SINGLE: Record<SingleFormKey, PageId> = {
  left: 'workspace',
  right: 'timeline',
  'edge-left': 'entries',
  'edge-right': 'timeline',
};

const DEFAULT_TRIGGERS: Record<TriggerKey, TriggerConfig> = {
  ribbon: { mode: 'float', page: 'entries' },
  statusbar: { mode: 'page', page: 'workspace' },
  header: { mode: 'page', page: 'timeline' },
  island: { mode: 'float', page: 'entries' },
  bottom: { mode: 'float', page: 'entries' },
  'edge-left': { mode: 'page', page: 'entries' },
  'edge-right': { mode: 'page', page: 'timeline' },
};

const isPage = (v: unknown): v is PageId => v === 'entries' || v === 'timeline' || v === 'workspace';
const hasKey = (obj: object, k: string): boolean => Object.keys(obj).includes(k);
const isTrigger = (v: unknown): v is TriggerKey => typeof v === 'string' && hasKey(TRIGGER_NAME, v);
const isSingle = (v: unknown): v is SingleFormKey => typeof v === 'string' && hasKey(SINGLE_FORM_NAME, v);
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(n)));

/** 标签页 / 笔记固定只显示工作台 */
const TAB_PAGES: PageOrder = { order: ['workspace'], hidden: [] };

function copyOrder(o: PageOrder): PageOrder {
  return { order: [...o.order], hidden: [...o.hidden] };
}

/** 某个组件的新版默认尺寸；未知 id 回落到给定兜底 */
export function sizeOf(id: string, fallback: WidgetSizeSpec = { w: 4, h: 3, minW: 2, minH: 2 }): WidgetSizeSpec {
  return WIDGET_SIZES[id] ?? fallback;
}

function copySettingsMap(map: WidgetSettingsMap | undefined): WidgetSettingsMap {
  const out: WidgetSettingsMap = {};
  if (!map) return out;
  for (const [id, vals] of Object.entries(map)) out[id] = { ...vals };
  return out;
}

/** 深拷贝一份配置，避免调用方改到缺省常量 */
export function cloneWorkbench(cfg: WorkbenchConfig): WorkbenchConfig {
  const triggers = {} as Record<TriggerKey, TriggerConfig>;
  for (const k of TRIGGER_KEYS) triggers[k] = { mode: cfg.triggers[k].mode, page: cfg.triggers[k].page };
  return {
    schema: cfg.schema,
    items: cfg.items.map((x) => ({ iid: x.iid, id: x.id, w: x.w, h: x.h })),
    pages: {
      float: copyOrder(cfg.pages.float),
      bottom: copyOrder(cfg.pages.bottom),
      island: copyOrder(cfg.pages.island),
      tab: copyOrder(cfg.pages.tab),
    },
    single: { ...cfg.single },
    triggers,
    widgetSettings: copySettingsMap(cfg.widgetSettings),
    onboarded: cfg.onboarded,
  };
}

/** 经典缺省：11 张默认卡（拼满 12 列四带）+ 浮窗三栏 + 缺省入口行为 */
export function defaultWorkbench(): WorkbenchConfig {
  return {
    schema: WB_SCHEMA,
    onboarded: true,
    items: DEFAULT_ITEMS.map((id, i) => {
      const s = sizeOf(id);
      return { iid: 'w' + (i + 1), id, w: s.w, h: s.h };
    }),
    pages: {
      float: copyOrder(MULTI_PAGE_DEFAULT.float),
      bottom: copyOrder(MULTI_PAGE_DEFAULT.bottom),
      island: copyOrder(MULTI_PAGE_DEFAULT.island),
      tab: copyOrder(TAB_PAGES),
    },
    single: { ...DEFAULT_SINGLE },
    triggers: Object.fromEntries(
      TRIGGER_KEYS.map((k) => [k, { mode: DEFAULT_TRIGGERS[k].mode, page: DEFAULT_TRIGGERS[k].page }]),
    ) as Record<TriggerKey, TriggerConfig>,
    widgetSettings: {},
  };
}

function normOrder(raw: unknown, fallback: PageOrder, allowed: readonly PageId[] = PAGE_IDS): PageOrder {
  if (!raw || typeof raw !== 'object') return copyOrder(fallback);
  const src = raw as { order?: unknown; hidden?: unknown };
  const order: PageId[] = [];
  if (Array.isArray(src.order)) {
    for (const v of src.order) if (isPage(v) && allowed.includes(v) && !order.includes(v)) order.push(v);
  }
  if (!order.length) return copyOrder(fallback);
  // 子集容器（底栏 / 灵动岛）缺的页补在末尾，保证两栏都在 order 里
  if (allowed.length < PAGE_IDS.length) {
    for (const p of allowed) if (!order.includes(p)) order.push(p);
  }
  const hidden: PageId[] = [];
  if (Array.isArray(src.hidden)) {
    // hidden 是 order 的子集（隐藏页仍留在 order 里记住顺序）
    for (const v of src.hidden) if (isPage(v) && order.includes(v) && !hidden.includes(v)) hidden.push(v);
  }
  return { order, hidden };
}

/** 全新首次进入：与经典缺省同一套卡，但先让用户从内置方案里选一套 */
export function freshWorkbench(): WorkbenchConfig {
  return { ...defaultWorkbench(), onboarded: false };
}

/**
 * 归一化任意输入（旧 data.json 没有这个字段 / 手改坏了 / 新版多了未知 id）。
 *
 * schema 迁移：读到无版本或 schema < WB_SCHEMA 的旧配置时，保留已选组件与顺序（iid、id 不动），
 * 但把每项尺寸重置为对应组件的新默认尺寸——旧版的 7×5 之类的存值是 ROW_H=76 时代的，
 * 放到新行高下会把整块板面撑爆。pages.tab 的历史值一律忽略。
 */
export function normalizeWorkbench(raw: unknown, knownIds: ReadonlySet<string> = new Set(WIDGET_IDS)): WorkbenchConfig {
  const base = defaultWorkbench();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Record<string, unknown>;
  const out = base;
  // 老数据没有 onboarded 字段 → 视为已引导，不弹首次选方案；显式 false 或全新（raw 为空）才引导
  out.onboarded = src.onboarded !== false;
  const rawSchema = Number(src.schema);
  const legacy = !Number.isFinite(rawSchema) || rawSchema < WB_SCHEMA;

  if (Array.isArray(src.items)) {
    const items: WorkbenchItem[] = [];
    const usedIid = new Set<string>();
    for (const it of src.items) {
      if (!it || typeof it !== 'object') continue;
      const r = it as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id : '';
      if (!knownIds.has(id)) continue;
      if (items.length >= MAX_ITEMS) break;
      let iid = typeof r.iid === 'string' && r.iid.trim() ? r.iid.trim() : '';
      if (!iid || usedIid.has(iid)) iid = 'w' + nextIidNumber(items, usedIid);
      usedIid.add(iid);
      if (legacy) {
        const s = WIDGET_SIZES[id];
        const w = s ? clamp(s.w, 1, MAX_W) : clamp(Number(r.w) || 4, 1, MAX_W);
        const h = s ? clamp(s.h, 1, MAX_H) : clamp(Number(r.h) || 3, 1, MAX_H);
        items.push({ iid, id, w, h });
      } else {
        const w = clamp(Number(r.w) || 4, 1, MAX_W);
        const h = clamp(Number(r.h) || 3, 1, MAX_H);
        items.push({ iid, id, w, h });
      }
    }
    out.items = items;
  }

  if (src.pages && typeof src.pages === 'object') {
    const p = src.pages as Record<string, unknown>;
    out.pages = {
      float: normOrder(p.float, base.pages.float),
      bottom: normOrder(p.bottom, base.pages.bottom, MULTI_PAGES.bottom),
      island: normOrder(p.island, base.pages.island, MULTI_PAGES.island),
      tab: copyOrder(TAB_PAGES),
    };
  }

  if (src.single && typeof src.single === 'object') {
    const s = src.single as Record<string, unknown>;
    for (const k of SINGLE_FORMS) { const p = s[k]; if (isPage(p)) out.single[k] = p; }
  }

  if (src.triggers && typeof src.triggers === 'object') {
    const t = src.triggers as Record<string, unknown>;
    for (const k of TRIGGER_KEYS) {
      const v = t[k];
      if (!v || typeof v !== 'object') continue;
      const r = v as Record<string, unknown>;
      out.triggers[k] = {
        mode: r.mode === 'page' ? 'page' : 'float',
        page: isPage(r.page) ? r.page : DEFAULT_TRIGGERS[k].page,
      };
    }
  }

  out.schema = WB_SCHEMA;
  out.widgetSettings = normalizeWidgetSettings(src.widgetSettings);
  return out;
}

function nextIidNumber(items: ReadonlyArray<WorkbenchItem>, used?: Set<string>): number {
  let max = 0;
  for (const it of items) {
    const m = /^w(\d+)$/.exec(it.iid);
    if (m) max = Math.max(max, Number(m[1]));
  }
  if (used) for (const iid of used) { const m = /^w(\d+)$/.exec(iid); if (m) max = Math.max(max, Number(m[1])); }
  return max + 1;
}

/* ---------------- 组件增删改 ---------------- */

export interface WidgetSize {
  w: number;
  h: number;
}

export function addItem(cfg: WorkbenchConfig, id: string, def: WidgetSize | undefined, knownIds: ReadonlySet<string> = new Set(WIDGET_IDS)): { cfg: WorkbenchConfig; iid: string } | null {
  if (!knownIds.has(id) || !def) return null;
  if (cfg.items.length >= MAX_ITEMS) return null;
  const next = cloneWorkbench(cfg);
  const n = nextIidNumber(next.items);
  const iid = 'w' + n;
  next.items.push({ iid, id, w: clamp(def.w, 1, MAX_W), h: clamp(def.h, 1, MAX_H) });
  return { cfg: next, iid };
}

export function removeItem(cfg: WorkbenchConfig, iid: string): WorkbenchConfig {
  if (!cfg.items.some((x) => x.iid === iid)) return cfg;
  const next = cloneWorkbench(cfg);
  next.items = next.items.filter((x) => x.iid !== iid);
  return next;
}

export function duplicateItem(cfg: WorkbenchConfig, iid: string): { cfg: WorkbenchConfig; iid: string } | null {
  const idx = cfg.items.findIndex((x) => x.iid === iid);
  if (idx < 0 || cfg.items.length >= MAX_ITEMS) return null;
  const next = cloneWorkbench(cfg);
  const src = next.items[idx];
  const newIid = 'w' + nextIidNumber(next.items);
  next.items.splice(idx + 1, 0, { iid: newIid, id: src.id, w: src.w, h: src.h });
  return { cfg: next, iid: newIid };
}

/** 把 fromIid 挪到 toIid 的位置（HTML5 DnD：落到目标卡片上即插到它前面/后面，按拖拽方向） */
export function moveItem(cfg: WorkbenchConfig, fromIid: string, toIid: string): WorkbenchConfig {
  if (fromIid === toIid) return cfg;
  const from = cfg.items.findIndex((x) => x.iid === fromIid);
  const to = cfg.items.findIndex((x) => x.iid === toIid);
  if (from < 0 || to < 0) return cfg;
  const next = cloneWorkbench(cfg);
  const [it] = next.items.splice(from, 1);
  next.items.splice(to, 0, it);
  return next;
}

export function resizeItem(cfg: WorkbenchConfig, iid: string, w: number, h: number, min?: WidgetSize): WorkbenchConfig {
  const idx = cfg.items.findIndex((x) => x.iid === iid);
  if (idx < 0) return cfg;
  const loW = min ? clamp(min.w, 1, MAX_W) : 1;
  const loH = min ? clamp(min.h, 1, MAX_H) : 1;
  const nw = clamp(w, loW, MAX_W);
  const nh = clamp(h, loH, MAX_H);
  const cur = cfg.items[idx];
  if (cur.w === nw && cur.h === nh) return cfg;
  const next = cloneWorkbench(cfg);
  next.items[idx] = { ...cur, w: nw, h: nh };
  return next;
}

/** 放大 / 缩小：整档 ±2 列，行数不动 */
export function growItem(cfg: WorkbenchConfig, iid: string, delta: number, min?: WidgetSize): WorkbenchConfig {
  const cur = cfg.items.find((x) => x.iid === iid);
  if (!cur) return cfg;
  return resizeItem(cfg, iid, cur.w + delta, cur.h, min);
}

/** 替换整份组件清单（设置面板「恢复默认」用） */
export function resetItems(cfg: WorkbenchConfig): WorkbenchConfig {
  const next = cloneWorkbench(cfg);
  next.items = defaultWorkbench().items;
  return next;
}

/* ---------------- 栅格几何 ---------------- */

/** 工作台可用宽度 → 栅格列数（12 / 8 / 6 / 2 四档；8 列需 ≥600 才不至于把 3 栏卡挤到截字，更窄直接竖列满宽） */
export function effCols(gridWidth: number): number {
  return gridWidth >= 720 ? 12 : gridWidth >= 600 ? 8 : gridWidth >= 360 ? 6 : 2;
}

/** 12 列下的 w 在 cols 列栅格里占几列；≤6 列时每张卡满宽，不截断 */
export function effSpan(w: number, cols: number): number {
  if (cols <= 6) return cols;
  return Math.max(1, Math.min(cols, Math.round((w * cols) / 12)));
}

/* ---------------- 页面编排 ---------------- */

/** 多栏宿主的可见页（按配置顺序）；底栏 / 灵动岛只认入口与时间线；标签页固定只有工作台 */
export function visiblePages(cfg: WorkbenchConfig, form: MultiFormKey | 'tab'): PageId[] {
  if (form === 'tab') return ['workspace'];
  const o = cfg.pages[form];
  const allowed = MULTI_PAGES[form];
  const order = o.order.filter((p) => allowed.includes(p) && !o.hidden.includes(p));
  return order.length ? order : [...allowed];
}

/** 拖拽排序：只收该形态允许的页；hidden 不变；缺页按原序补齐。标签页固定，不改 */
export function setPageOrder(cfg: WorkbenchConfig, form: MultiFormKey | 'tab', newOrder: readonly PageId[]): WorkbenchConfig {
  if (form === 'tab') return cfg;
  const cur = cfg.pages[form];
  const allowed = MULTI_PAGES[form];
  const order: PageId[] = [];
  for (const p of newOrder) if (isPage(p) && allowed.includes(p) && cur.order.includes(p) && !order.includes(p)) order.push(p);
  for (const p of cur.order) if (!order.includes(p)) order.push(p);
  if (order.length !== cur.order.length) return cfg;
  const next = cloneWorkbench(cfg);
  next.pages[form] = { order, hidden: [...cur.hidden] };
  return next;
}

/** 显隐：至少保留一页可见；试图藏掉最后一页时原样返回。标签页固定，不改 */
export function togglePage(cfg: WorkbenchConfig, form: MultiFormKey | 'tab', page: PageId, visible: boolean): WorkbenchConfig {
  if (form === 'tab') return cfg;
  const cur = cfg.pages[form];
  if (!MULTI_PAGES[form].includes(page) || !cur.order.includes(page)) return cfg;
  const isVisible = !cur.hidden.includes(page);
  if (isVisible === visible) return cfg;
  if (!visible && cur.order.filter((p) => !cur.hidden.includes(p)).length <= 1) return cfg;
  const next = cloneWorkbench(cfg);
  const hidden = new Set(cur.hidden);
  if (visible) hidden.delete(page);
  else hidden.add(page);
  next.pages[form] = { order: [...cur.order], hidden: cur.order.filter((p) => hidden.has(p)) };
  return next;
}

/** 恢复某个多栏形态的缺省编排；已是缺省时原样返回 */
export function resetPageOrder(cfg: WorkbenchConfig, form: MultiFormKey | 'tab'): WorkbenchConfig {
  if (form === 'tab') return cfg;
  const cur = cfg.pages[form];
  const def = MULTI_PAGE_DEFAULT[form];
  const same = cur.hidden.length === 0 && cur.order.length === def.order.length
    && cur.order.every((p, i) => p === def.order[i]);
  if (same) return cfg;
  const next = cloneWorkbench(cfg);
  next.pages[form] = copyOrder(def);
  return next;
}

/** 组件清单是否完全一致（顺序 + id + 尺寸；不看 iid） */
export function itemsEqual(a: readonly WorkbenchItem[], b: readonly WorkbenchItem[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((x, i) => x.id === b[i].id && x.w === b[i].w && x.h === b[i].h);
}

/** 把重新拖好的可见页顺序填回完整顺序：隐藏页留在原槽位 */
export function mergeVisibleOrder(order: readonly PageId[], hidden: readonly PageId[], visible: readonly PageId[]): PageId[] {
  let k = 0;
  return order.map((p) => (hidden.includes(p) ? p : (visible[k++] ?? p)));
}

/** 左栏页 / 右栏页 / 贴边：单页选择 */
export function setSingle(cfg: WorkbenchConfig, key: SingleFormKey, page: PageId): WorkbenchConfig {
  if (!isSingle(key) || !isPage(page) || cfg.single[key] === page) return cfg;
  const next = cloneWorkbench(cfg);
  next.single[key] = page;
  return next;
}

export function singlePageFor(cfg: WorkbenchConfig, key: SingleFormKey): PageId {
  return cfg.single[key] || DEFAULT_SINGLE[key];
}

/** 图标区 / 状态栏 / 页眉图标 / 灵动岛 / 底栏 / 贴边：点击行为 */
export function setTrigger(cfg: WorkbenchConfig, key: TriggerKey, patch: Partial<TriggerConfig>): WorkbenchConfig {
  if (!isTrigger(key)) return cfg;
  const cur = cfg.triggers[key];
  const mode = patch.mode === 'page' || patch.mode === 'float' ? patch.mode : cur.mode;
  const page = patch.page && isPage(patch.page) ? patch.page : cur.page;
  if (mode === cur.mode && page === cur.page) return cfg;
  const next = cloneWorkbench(cfg);
  next.triggers[key] = { mode, page };
  return next;
}

/**
 * 单页宿主（左栏页 / 右栏页 / 贴边）最终显示哪一页：
 * 贴边的「左贴边 / 右贴边」配置与单页宿主共用 single 表；其它形态按入参 page 显示。
 */
export function triggerOpens(kind: 'float' | 'tab' | 'left' | 'right' | 'edge-left' | 'edge-right', cfg: WorkbenchConfig): PageId[] {
  if (kind === 'tab') return ['workspace'];
  if (kind === 'float') return visiblePages(cfg, 'float');
  return [singlePageFor(cfg, kind)];
}

/* ---------------- 组件设置 ---------------- */

function coerceSetting(f: WidgetSettingDef, v: unknown): WidgetSettingValue {
  switch (f.type) {
    case 'toggle': {
      if (v === true || v === 'true') return true;
      if (v === false || v === 'false') return false;
      return f.default === true;
    }
    case 'number': {
      const raw = typeof v === 'number' && Number.isFinite(v)
        ? v
        : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))
          ? Number(v)
          : Number(f.default);
      const lo = typeof f.min === 'number' ? f.min : -Infinity;
      const hi = typeof f.max === 'number' ? f.max : Infinity;
      let x = Math.min(hi, Math.max(lo, Number.isFinite(raw) ? raw : Number(f.default) || 0));
      const step = typeof f.step === 'number' && f.step > 0 ? f.step : 0;
      if (step) {
        const base = typeof f.min === 'number' ? f.min : 0;
        x = Math.round((x - base) / step) * step + base;
      }
      return Math.round(x * 1000) / 1000;
    }
    case 'select': {
      const s = typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';
      const opts = f.options ?? [];
      return opts.some((o) => o.value === s) ? s : String(f.default);
    }
    case 'date': {
      const s = typeof v === 'string' ? v.trim() : '';
      return /^\d{4}-\d{2}-\d{2}$/.test(s) || s === '' ? s : String(f.default ?? '');
    }
    case 'text':
    default: {
      const s = typeof v === 'string' ? v.trim() : '';
      const fallback = typeof f.default === 'string' ? f.default : '';
      const max = typeof f.maxLength === 'number' && f.maxLength > 0 ? f.maxLength : 40;
      return (s || fallback).slice(0, max);
    }
  }
}

/** 收集一份落盘设置里合法可留的键值（脏值丢弃，防手改把配置撑爆） */
export function normalizeWidgetSettings(raw: unknown): WidgetSettingsMap {
  const out: WidgetSettingsMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  let n = 0;
  for (const [id, vals] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= 80) break;
    if (!id || id.length > 48 || !vals || typeof vals !== 'object' || Array.isArray(vals)) continue;
    const rec: WidgetSettings = {};
    let m = 0;
    for (const [k, v] of Object.entries(vals as Record<string, unknown>)) {
      if (m >= 24) break;
      if (!k || k.length > 40) continue;
      if (typeof v === 'string') { rec[k] = v.slice(0, 200); m += 1; } else if (typeof v === 'number' && Number.isFinite(v)) { rec[k] = v; m += 1; } else if (typeof v === 'boolean') { rec[k] = v; m += 1; }
    }
    if (m > 0) { out[id] = rec; n += 1; }
  }
  return out;
}

/** 某组件当前生效的设置：声明里的 default 打底，落盘值逐项校验后覆盖 */
export function widgetSettingsOf(
  cfg: WorkbenchConfig,
  def: Pick<WorkbenchWidgetDef, 'id' | 'settings'>,
): WidgetSettings {
  const out: WidgetSettings = {};
  const fields = def.settings ?? [];
  if (!fields.length) return out;
  const saved = cfg.widgetSettings?.[def.id];
  for (const f of fields) {
    const v = saved && Object.prototype.hasOwnProperty.call(saved, f.key) ? saved[f.key] : f.default;
    out[f.key] = coerceSetting(f, v);
  }
  return out;
}

/** 改一个组件的一个设置项（返回新配置；不原地改） */
export function setWidgetSetting(
  cfg: WorkbenchConfig,
  widgetId: string,
  key: string,
  value: WidgetSettingValue,
): WorkbenchConfig {
  if (!widgetId || !key) return cfg;
  const next = cloneWorkbench(cfg);
  const cur = { ...((next.widgetSettings ?? {})[widgetId] ?? {}) };
  cur[key] = typeof value === 'string' ? value.slice(0, 200) : value;
  next.widgetSettings = { ...(next.widgetSettings ?? {}), [widgetId]: cur };
  return next;
}

/** 清掉某个组件的全部设置（回到声明里的 default） */
export function resetWidgetSettings(cfg: WorkbenchConfig, widgetId: string): WorkbenchConfig {
  if (!cfg.widgetSettings || !Object.prototype.hasOwnProperty.call(cfg.widgetSettings, widgetId)) return cfg;
  const next = cloneWorkbench(cfg);
  const copy = { ...(next.widgetSettings ?? {}) };
  delete copy[widgetId];
  next.widgetSettings = copy;
  return next;
}

/* ---------------- 默认布局（预设） ---------------- */

export interface LayoutPresetItem {
  id: string;
  /** 缺省取 WIDGET_SIZES 的默认尺寸 */
  w?: number;
  h?: number;
}

export interface LayoutPreset {
  id: string;
  name: string;
  desc: string;
  items: readonly LayoutPresetItem[];
  /** 首次展示时标「新增」（只影响卡片角标，不影响套用） */
  isNew?: boolean;
}

/**
 * 9 套默认布局：不再分免费 / 赞助人，谁都能一键套用；
 * 含付费插件组件的布局，免费用户套用后由组件自己显示带锁提示。
 * 第一套「起步」只用 bz home 自带组件，外部插件一个都没装也能开箱可用。
 */
export const LAYOUT_PRESETS: readonly LayoutPreset[] = [
  {
    id: 'starter',
    name: '起步',
    desc: '只用 bz home 自带组件，装上就能用',
    isNew: true,
    items: [
      { id: 'home-todo' }, { id: 'home-note' }, { id: 'home-clock' },
      { id: 'home-pomodoro' }, { id: 'home-countdown' }, { id: 'home-launch' },
      { id: 'home-overview' },
    ],
  },
  {
    id: 'classic',
    name: '经典',
    desc: '读书、复习、记账与日常工具各就各位',
    items: [
      { id: 'reader-continue' }, { id: 'review-flash' },
      { id: 'home-clock' }, { id: 'review-due' }, { id: 'bill-month' },
      { id: 'bill-quick-add' }, { id: 'bill-donut' }, { id: 'home-todo' },
      { id: 'home-today' }, { id: 'home-note' }, { id: 'reader-goal' },
    ],
  },
  {
    id: 'light',
    name: '轻装上阵',
    desc: '待办、速记、番茄钟打头，时钟与倒计时压阵',
    items: [
      { id: 'home-todo' }, { id: 'home-pomodoro' }, { id: 'home-note' },
      { id: 'home-clock' }, { id: 'home-countdown' }, { id: 'home-launch' }, { id: 'review-due' },
    ],
  },
  {
    id: 'record',
    name: '记录与回顾',
    desc: '速记与待办当主角，日记和今日花费各留一格',
    items: [
      { id: 'home-note' }, { id: 'home-todo' }, { id: 'bz-diary' },
      { id: 'home-clock' }, { id: 'home-launch' }, { id: 'home-countdown' }, { id: 'bill-today' },
    ],
  },
  {
    id: 'focus',
    name: '专注模式',
    desc: '工具区全在上面，下面两张是读写主线',
    items: [
      { id: 'home-clock' }, { id: 'home-countdown' }, { id: 'home-launch' }, { id: 'review-today' },
      { id: 'home-pomodoro' }, { id: 'home-todo' }, { id: 'home-note' },
      { id: 'reader-continue' }, { id: 'review-flash' },
    ],
  },
  {
    id: 'allday',
    name: '全天候',
    desc: '上午待办与番茄钟，白天读书复习，晚上记账写日记',
    items: [
      { id: 'home-todo' }, { id: 'home-pomodoro' }, { id: 'bz-diary' },
      { id: 'reader-continue' }, { id: 'review-flash' },
      { id: 'home-clock' }, { id: 'review-due' }, { id: 'home-launch' }, { id: 'home-countdown' },
      { id: 'bill-month' }, { id: 'home-overview' },
    ],
  },
  {
    id: 'exam',
    name: '备考冲刺',
    desc: '计划、到期预测、做题连成一条线，阅读目标在旁边盯着',
    items: [
      { id: 'review-plan' }, { id: 'review-forecast' }, { id: 'reader-goal' },
      { id: 'review-quiz' }, { id: 'review-due' }, { id: 'home-clock' },
      { id: 'review-today' }, { id: 'home-countdown' },
      { id: 'reader-continue' }, { id: 'review-flash' },
    ],
  },
  {
    id: 'ledger',
    name: '读写与账',
    desc: '阅读进度、记账、日记同屏，一天的花销和想法都在这儿',
    items: [
      { id: 'reader-progress' }, { id: 'bill-trend' },
      { id: 'bill-month' }, { id: 'home-overview' },
      { id: 'bill-quick-add' }, { id: 'bz-diary' }, { id: 'home-note' },
      { id: 'home-clock' }, { id: 'bill-budget' }, { id: 'home-countdown' }, { id: 'home-launch' },
    ],
  },
  {
    id: 'bz-tools',
    name: 'BZ 工具台',
    desc: '备忘录、日记、影院、收藏、剪藏、归物、知识盒与待办一屏收齐',
    items: [
      { id: 'bz-memo' }, { id: 'bz-diary' }, { id: 'bz-cinema' },
      { id: 'bz-favorites' }, { id: 'bz-belongings' }, { id: 'home-todo' },
      { id: 'bz-clipbook' }, { id: 'bz-knowledge' }, { id: 'home-clock', w: 4 },
    ],
  },
];

export function layoutPreset(id: string): LayoutPreset | undefined {
  return LAYOUT_PRESETS.find((p) => p.id === id);
}

/** 预设展开成组件清单（iid 从 w1 起；未知 / 查不到尺寸的跳过） */
export function presetItems(preset: LayoutPreset): WorkbenchItem[] {
  const out: WorkbenchItem[] = [];
  for (const it of preset.items) {
    const size = WIDGET_SIZES[it.id];
    if (!size || !WIDGET_IDS.includes(it.id)) continue;
    if (out.length >= MAX_ITEMS) break;
    out.push({
      iid: 'w' + (out.length + 1),
      id: it.id,
      w: clamp(it.w ?? size.w, 1, MAX_W),
      h: clamp(it.h ?? size.h, 1, MAX_H),
    });
  }
  return out;
}

/** 套用一套默认布局：只换组件清单（id / 尺寸 / 顺序），页面编排、入口行为与组件设置不动 */
export function applyPreset(cfg: WorkbenchConfig, presetId: string): WorkbenchConfig {
  const preset = layoutPreset(presetId);
  if (!preset) return cfg;
  const items = presetItems(preset);
  if (!items.length) return cfg;
  const next = cloneWorkbench(cfg);
  next.items = items;
  next.onboarded = true;
  return next;
}

/** 跳过首次方案选择：保留当前组件清单，只标记已引导 */
export function skipOnboarding(cfg: WorkbenchConfig): WorkbenchConfig {
  if (cfg.onboarded === true) return cfg;
  const next = cloneWorkbench(cfg);
  next.onboarded = true;
  return next;
}

/** 从零开始自己挑组件：清空组件清单并标记已引导（页面编排与组件设置保留） */
export function blankWorkbench(cfg: WorkbenchConfig): WorkbenchConfig {
  if (cfg.onboarded === true && cfg.items.length === 0) return cfg;
  const next = cloneWorkbench(cfg);
  next.items = [];
  next.onboarded = true;
  return next;
}

export { DEFAULT_SINGLE, DEFAULT_TRIGGERS, DEFAULT_ITEMS };