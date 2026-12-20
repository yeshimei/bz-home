/* ============================================================
 * bz home · 工作台 · 纯状态层
 *
 * 只放纯函数：缺省、归一化、增删复制、排序、缩放、页面编排、入口行为。
 * 不碰 DOM、不碰 Obsidian，全部可在 vitest 里单测。
 * ============================================================ */
import type {
  PageId,
  PageOrder,
  SingleFormKey,
  TriggerConfig,
  TriggerKey,
  WorkbenchConfig,
  WorkbenchItem,
} from './types';

/** 布局 schema 版本。v1（无版本字段 / schema < 2）是旧 ROW_H=76 的大卡体系 */
export const WB_SCHEMA = 2;

export const PAGE_IDS: readonly PageId[] = ['entries', 'timeline', 'workspace'];
export const PAGE_NAME: Record<PageId, string> = { entries: '入口', timeline: '时间线', workspace: '工作台' };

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

/** 38 个组件 id（顺序即画廊里的顺序：读书 → 复习 → 记账 → 首页） */
export const WIDGET_IDS: readonly string[] = [
  'reader-continue', 'reader-goal', 'reader-shelf', 'reader-highlight', 'reader-heat',
  'reader-stats', 'reader-tts', 'reader-search', 'reader-bookmarks', 'reader-ai',
  'review-due', 'review-plan', 'review-decks', 'review-flash', 'review-cloze',
  'review-quiz', 'review-streak', 'review-heat', 'review-newcard', 'review-retention',
  'bill-month', 'bill-quick-add', 'bill-donut', 'bill-trend', 'bill-budget',
  'bill-pending', 'bill-recent', 'bill-today', 'bill-top', 'bill-import',
  'home-clock', 'home-pomodoro', 'home-todo', 'home-note', 'home-launch',
  'home-overview', 'home-countdown', 'home-today',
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
 * 38 个组件的默认尺寸与最小尺寸（12 列栅格；ROW_H 58 / GAP 12）。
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
  'review-due': { w: 3, h: 2, minW: 3, minH: 2 },
  'review-plan': { w: 4, h: 3, minW: 3, minH: 2 },
  'review-decks': { w: 4, h: 3, minW: 3, minH: 2 },
  'review-flash': { w: 6, h: 3, minW: 4, minH: 3 },
  'review-cloze': { w: 4, h: 3, minW: 4, minH: 3 },
  'review-quiz': { w: 6, h: 4, minW: 4, minH: 4 },
  'review-streak': { w: 3, h: 2, minW: 3, minH: 2 },
  'review-heat': { w: 4, h: 3, minW: 3, minH: 2 },
  'review-newcard': { w: 4, h: 3, minW: 3, minH: 3 },
  'review-retention': { w: 4, h: 3, minW: 3, minH: 2 },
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
  'home-clock': { w: 3, h: 2, minW: 3, minH: 2 },
  'home-pomodoro': { w: 4, h: 3, minW: 3, minH: 3 },
  'home-todo': { w: 4, h: 3, minW: 3, minH: 3 },
  'home-note': { w: 4, h: 3, minW: 3, minH: 2 },
  'home-launch': { w: 3, h: 2, minW: 3, minH: 2 },
  'home-overview': { w: 6, h: 2, minW: 4, minH: 2 },
  'home-countdown': { w: 3, h: 2, minW: 3, minH: 2 },
  'home-today': { w: 4, h: 3, minW: 4, minH: 2 },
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

/** 深拷贝一份配置，避免调用方改到缺省常量 */
export function cloneWorkbench(cfg: WorkbenchConfig): WorkbenchConfig {
  const triggers = {} as Record<TriggerKey, TriggerConfig>;
  for (const k of TRIGGER_KEYS) triggers[k] = { mode: cfg.triggers[k].mode, page: cfg.triggers[k].page };
  return {
    schema: cfg.schema,
    items: cfg.items.map((x) => ({ iid: x.iid, id: x.id, w: x.w, h: x.h })),
    pages: { float: copyOrder(cfg.pages.float), tab: copyOrder(cfg.pages.tab) },
    single: { ...cfg.single },
    triggers,
  };
}

/** 全新缺省：11 张默认卡（拼满 12 列四带）+ 浮窗三栏 + 缺省入口行为 */
export function defaultWorkbench(): WorkbenchConfig {
  return {
    schema: WB_SCHEMA,
    items: DEFAULT_ITEMS.map((id, i) => {
      const s = sizeOf(id);
      return { iid: 'w' + (i + 1), id, w: s.w, h: s.h };
    }),
    pages: {
      float: { order: ['entries', 'timeline', 'workspace'], hidden: [] },
      tab: copyOrder(TAB_PAGES),
    },
    single: { ...DEFAULT_SINGLE },
    triggers: cloneWorkbench({
      schema: WB_SCHEMA,
      items: [],
      pages: { float: { order: [...PAGE_IDS], hidden: [] }, tab: copyOrder(TAB_PAGES) },
      single: { ...DEFAULT_SINGLE },
      triggers: DEFAULT_TRIGGERS,
    }).triggers,
  };
}

function normOrder(raw: unknown, fallback: PageOrder): PageOrder {
  if (!raw || typeof raw !== 'object') return copyOrder(fallback);
  const src = raw as { order?: unknown; hidden?: unknown };
  const order: PageId[] = [];
  if (Array.isArray(src.order)) {
    for (const v of src.order) if (isPage(v) && !order.includes(v)) order.push(v);
  }
  if (!order.length) return copyOrder(fallback);
  const hidden: PageId[] = [];
  if (Array.isArray(src.hidden)) {
    // hidden 是 order 的子集（隐藏页仍留在 order 里记住顺序）
    for (const v of src.hidden) if (isPage(v) && order.includes(v) && !hidden.includes(v)) hidden.push(v);
  }
  return { order, hidden };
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
    out.pages = { float: normOrder(p.float, base.pages.float), tab: copyOrder(TAB_PAGES) };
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

/** 工作台可用宽度 → 栅格列数（12 / 8 / 6 / 2 四档） */
export function effCols(gridWidth: number): number {
  return gridWidth >= 720 ? 12 : gridWidth >= 460 ? 8 : gridWidth >= 360 ? 6 : 2;
}

/** 12 列下的 w 在 cols 列栅格里占几列；≤6 列时每张卡满宽，不截断 */
export function effSpan(w: number, cols: number): number {
  if (cols <= 6) return cols;
  return Math.max(1, Math.min(cols, Math.round((w * cols) / 12)));
}

/* ---------------- 页面编排 ---------------- */

/** 浮窗并排时可见的页（按配置顺序）；标签页固定只有工作台 */
export function visiblePages(cfg: WorkbenchConfig, form: 'float' | 'tab'): PageId[] {
  if (form === 'tab') return ['workspace'];
  const o = cfg.pages.float;
  const order = o.order.filter((p) => !o.hidden.includes(p));
  return order.length ? order : ['entries', 'timeline', 'workspace'];
}

/** 拖拽排序：newOrder 必须覆盖原有 order 的所有页；hidden 不变。标签页固定，不改 */
export function setPageOrder(cfg: WorkbenchConfig, form: 'float' | 'tab', newOrder: readonly PageId[]): WorkbenchConfig {
  if (form === 'tab') return cfg;
  const cur = cfg.pages.float;
  const order: PageId[] = [];
  for (const p of newOrder) if (isPage(p) && cur.order.includes(p) && !order.includes(p)) order.push(p);
  for (const p of cur.order) if (!order.includes(p)) order.push(p);
  if (order.length !== cur.order.length) return cfg;
  const next = cloneWorkbench(cfg);
  next.pages.float = { order, hidden: [...cur.hidden] };
  return next;
}

/** 显隐：至少保留一页可见；试图藏掉最后一页时原样返回。标签页固定，不改 */
export function togglePage(cfg: WorkbenchConfig, form: 'float' | 'tab', page: PageId, visible: boolean): WorkbenchConfig {
  if (form === 'tab') return cfg;
  const cur = cfg.pages.float;
  if (!cur.order.includes(page)) return cfg;
  const isVisible = !cur.hidden.includes(page);
  if (isVisible === visible) return cfg;
  if (!visible && cur.order.filter((p) => !cur.hidden.includes(p)).length <= 1) return cfg;
  const next = cloneWorkbench(cfg);
  const hidden = new Set(cur.hidden);
  if (visible) hidden.delete(page);
  else hidden.add(page);
  next.pages.float = { order: [...cur.order], hidden: cur.order.filter((p) => hidden.has(p)) };
  return next;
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

export { DEFAULT_SINGLE, DEFAULT_TRIGGERS, DEFAULT_ITEMS };