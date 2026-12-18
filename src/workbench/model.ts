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

export const PAGE_IDS: readonly PageId[] = ['entries', 'timeline', 'workspace'];
export const PAGE_NAME: Record<PageId, string> = { entries: '图标区', timeline: '时间线', workspace: '工作台' };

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

/** 缺省工作台：与原型一致，宽屏三栏时 8 列栅格刚好排满 */
const DEFAULT_ITEMS: ReadonlyArray<{ id: string; w: number; h: number }> = [
  { id: 'reader-continue', w: 6, h: 3 },
  { id: 'home-clock', w: 3, h: 2 },
  { id: 'review-due', w: 3, h: 2 },
  { id: 'bill-month', w: 6, h: 2 },
  { id: 'review-flash', w: 6, h: 4 },
  { id: 'bill-quick-add', w: 6, h: 4 },
  { id: 'home-todo', w: 4, h: 3 },
  { id: 'home-today', w: 4, h: 3 },
  { id: 'reader-goal', w: 3, h: 3 },
  { id: 'bill-donut', w: 6, h: 3 },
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

function copyOrder(o: PageOrder): PageOrder {
  return { order: [...o.order], hidden: [...o.hidden] };
}

/** 深拷贝一份配置，避免调用方改到缺省常量 */
export function cloneWorkbench(cfg: WorkbenchConfig): WorkbenchConfig {
  const triggers = {} as Record<TriggerKey, TriggerConfig>;
  for (const k of TRIGGER_KEYS) triggers[k] = { mode: cfg.triggers[k].mode, page: cfg.triggers[k].page };
  return {
    items: cfg.items.map((x) => ({ iid: x.iid, id: x.id, w: x.w, h: x.h })),
    pages: { float: copyOrder(cfg.pages.float), tab: copyOrder(cfg.pages.tab) },
    single: { ...cfg.single },
    triggers,
  };
}

/** 全新缺省：十张默认卡 + 三栏并排 + 缺省入口行为 */
export function defaultWorkbench(): WorkbenchConfig {
  return {
    items: DEFAULT_ITEMS.map((d, i) => ({ iid: 'w' + (i + 1), id: d.id, w: d.w, h: d.h })),
    pages: {
      float: { order: ['entries', 'timeline', 'workspace'], hidden: [] },
      tab: { order: ['entries', 'timeline', 'workspace'], hidden: [] },
    },
    single: { ...DEFAULT_SINGLE },
    triggers: cloneWorkbench({
      items: [], pages: { float: { order: [...PAGE_IDS], hidden: [] }, tab: { order: [...PAGE_IDS], hidden: [] } },
      single: { ...DEFAULT_SINGLE }, triggers: DEFAULT_TRIGGERS,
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

/** 归一化任意输入（旧 data.json 没有这个字段 / 手改坏了 / 新版多了未知 id） */
export function normalizeWorkbench(raw: unknown, knownIds: ReadonlySet<string> = new Set(WIDGET_IDS)): WorkbenchConfig {
  const base = defaultWorkbench();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Record<string, unknown>;
  const out = base;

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
      const w = clamp(Number(r.w) || 4, 1, MAX_W);
      const h = clamp(Number(r.h) || 2, 1, MAX_H);
      items.push({ iid, id, w, h });
    }
    out.items = items;
  }

  if (src.pages && typeof src.pages === 'object') {
    const p = src.pages as Record<string, unknown>;
    out.pages = { float: normOrder(p.float, base.pages.float), tab: normOrder(p.tab, base.pages.tab) };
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

/** 工作台可用宽度 → 栅格列数（12 / 8 / 6 / 2 四档；浮窗三栏时工作台列常落在 8 列档） */
export function effCols(gridWidth: number): number {
  return gridWidth >= 720 ? 12 : gridWidth >= 460 ? 8 : gridWidth >= 360 ? 6 : 2;
}

/** 12 列下的 w 在 cols 列栅格里占几列；≤6 列时每张卡满宽，不截断 */
export function effSpan(w: number, cols: number): number {
  if (cols <= 6) return cols;
  return Math.max(1, Math.min(cols, Math.round((w * cols) / 12)));
}

/* ---------------- 页面编排 ---------------- */

/** 浮窗 / 标签页并排时可见的页（按配置顺序） */
export function visiblePages(cfg: WorkbenchConfig, form: 'float' | 'tab'): PageId[] {
  const o = cfg.pages[form];
  return o.order.filter((p) => !o.hidden.includes(p));
}

/** 拖拽排序：newOrder 必须覆盖原有 order 的所有页；hidden 不变 */
export function setPageOrder(cfg: WorkbenchConfig, form: 'float' | 'tab', newOrder: readonly PageId[]): WorkbenchConfig {
  const cur = cfg.pages[form];
  const order: PageId[] = [];
  for (const p of newOrder) if (isPage(p) && cur.order.includes(p) && !order.includes(p)) order.push(p);
  for (const p of cur.order) if (!order.includes(p)) order.push(p);
  if (order.length !== cur.order.length) return cfg;
  const next = cloneWorkbench(cfg);
  next.pages[form] = { order, hidden: [...cur.hidden] };
  return next;
}

/** 显隐：至少保留一页可见；试图藏掉最后一页时原样返回 */
export function togglePage(cfg: WorkbenchConfig, form: 'float' | 'tab', page: PageId, visible: boolean): WorkbenchConfig {
  const cur = cfg.pages[form];
  if (!cur.order.includes(page)) return cfg;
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
  if (kind === 'float' || kind === 'tab') return visiblePages(cfg, kind);
  return [singlePageFor(cfg, kind)];
}

export { DEFAULT_SINGLE, DEFAULT_TRIGGERS };