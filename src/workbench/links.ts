/* ============================================================
 * bz home · 工作台 · 跨插件联动访问层
 *
 * 各插件在实例上暴露的联动门面（bzApi / readerApi / reviewApi / bill 实例方法）都在这里
 * 安全探测：插件没装、版本旧、方法缺失一律返回 null，由调用方诚实降级，不抛错。
 * 同时提供「域数据变更」广播的订阅：插件写完数据后 dispatch DOM 事件，工作台即时刷新。
 * ============================================================ */
import type { Domain } from './types';

/* ---------------- bz 本体 ---------------- */

export type LivePomodoroPhase = 'idle' | 'focus' | 'short-break' | 'long-break';

export interface BzPomodoroLive {
  phase: LivePomodoroPhase;
  paused: boolean;
  endTime: number | null;
  leftSec: number;
  totalSec: number;
  cycleFocusCount: number;
  task: string;
  workMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  longBreakInterval: number;
  todayCount: number;
  todayMinutes: number;
  loaded: boolean;
}

export interface BzLinkMemo {
  id: string;
  title: string;
  scene: string;
  priority: string;
  created: string;
  completed: string | null;
  due: string | null;
}

interface BzLinkPomodoroApi {
  snapshot?: () => BzPomodoroLive;
  toggleFocus?: () => Promise<void>;
  togglePause?: () => Promise<void>;
  skipBreak?: () => Promise<void>;
  open?: () => Promise<void>;
}

interface BzLinkMemoApi {
  list?: () => Promise<BzLinkMemo[]>;
  add?: (text: string, scene?: string, due?: string) => Promise<BzLinkMemo | null>;
  toggle?: (id: string, done: boolean) => Promise<boolean>;
  remove?: (id: string) => Promise<boolean>;
  open?: () => void;
}

export interface DomainInvokeResult {
  ok: boolean;
  message?: string;
  data?: unknown;
}

/** 四个域插件统一门面契约：除各自结构化接口外，都提供命令清单与通用 invoke。
 *  以后工作台新增组件可直接用 invoke 调域插件能力，不必修改 provider / 域插件代码。 */
export interface DomainApiSurface {
  version?: number;
  invoke?: (action: string, payload?: Record<string, unknown>) => unknown;
  commands?: () => Array<{ id: string; name?: string }>;
  command?: (id: string) => boolean | Promise<boolean>;
  manifest?: () => string[];
}

export interface BzLinkApi extends DomainApiSurface {
  version?: number;
  pomodoro?: BzLinkPomodoroApi;
  memo?: BzLinkMemoApi;
}

/**
 * 通用门面调用：新组件传任意 action/payload 给域插件统一 invoke。
 * 插件没有 invoke 时返回 null（调用方按「不支持」处理）；异常收拢成失败结果。
 */
export async function invokeDomainApi(
  api: DomainApiSurface | null | undefined,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<DomainInvokeResult | null> {
  if (!api || typeof api.invoke !== 'function') return null;
  try {
    const raw = await api.invoke(action, payload);
    if (raw && typeof raw === 'object') {
      const r = raw as { ok?: unknown; message?: unknown; data?: unknown };
      if (typeof r.ok === 'boolean') {
        return {
          ok: r.ok,
          ...(typeof r.message === 'string' && r.message ? { message: r.message } : {}),
          ...(r.data !== undefined ? { data: r.data } : {}),
        };
      }
      return { ok: true, data: raw };
    }
    if (typeof raw === 'boolean') return { ok: raw, data: raw };
    return raw === undefined ? { ok: true } : { ok: true, data: raw };
  } catch (e: unknown) {
    return { ok: false, message: e instanceof Error && e.message ? e.message : '操作失败' };
  }
}

/* ---------------- 通用探测 ---------------- */

interface PluginsHost {
  plugins?: { plugins?: Record<string, unknown> };
}

export function pluginInstance<T = Record<string, unknown>>(app: unknown, id: string): T | null {
  const plugins = (app as PluginsHost | null)?.plugins?.plugins;
  const inst = plugins?.[id];
  return inst && typeof inst === 'object' ? (inst as T) : null;
}

/** bz 本体联动门面；旧版本 bz 没有 bzApi → null */
export function bzLink(app: unknown): BzLinkApi | null {
  const inst = pluginInstance<{ bzApi?: BzLinkApi | null }>(app, 'bz');
  const api = inst?.bzApi;
  return api && typeof api === 'object' ? api : null;
}

/* ---------------- bz-reader ---------------- */

export interface ReaderLinkApi extends DomainApiSurface {
  openBookById?: (bookId: string) => Promise<boolean> | boolean;
  openHighlight?: (bookId: string, highlightId: string) => Promise<boolean> | boolean;
  openBookmark?: (bookId: string, bookmarkId: string) => Promise<boolean> | boolean;
  continueReader?: () => Promise<void> | void;
  openShelf?: () => void;
  openSearchPanel?: () => void;
  ttsToggle?: () => void;
  ttsChapter?: (dir: 'prev' | 'next') => Promise<boolean> | boolean;
  ttsState?: () => { speaking: boolean; bookId: string; chapterTitle?: string };
  getTtsRate?: () => number;
  setTtsRate?: (rate: number) => number;
}

export function readerLink(app: unknown): ReaderLinkApi | null {
  const inst = pluginInstance<{ readerApi?: ReaderLinkApi | null }>(app, 'bz-reader');
  const api = inst?.readerApi;
  return api && typeof api === 'object' ? api : null;
}

/* ---------------- bz-review ---------------- */

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface ReviewRateResult {
  ok: boolean;
  message?: string;
}

export interface ReviewStartResult {
  started: boolean;
  message?: string;
}

export interface ReviewLinkApi extends DomainApiSurface {
  startRound?: (opts: { scope?: string; deck?: string }) => Promise<ReviewStartResult>;
  rateCard?: (cardId: string, rating: ReviewRating) => Promise<ReviewRateResult>;
  openQuizPractice?: () => void;
  openPanel?: () => Promise<void> | void;
  focusCard?: (key: string) => Promise<void> | void;
  addCards?: (cards: unknown[]) => Promise<{ added?: number; exists?: number }>;
  openCardFlow?: (opts: Record<string, unknown>) => void;
}

export function reviewLink(app: unknown): ReviewLinkApi | null {
  const inst = pluginInstance<{ reviewApi?: ReviewLinkApi | null }>(app, 'bz-review');
  const api = inst?.reviewApi;
  return api && typeof api === 'object' ? api : null;
}

/* ---------------- bz-bill ---------------- */

export interface BillImportFile {
  name: string;
  bytes: Uint8Array;
}

export interface BillLinkApi extends DomainApiSurface {
  billApi?: DomainApiSurface;
  importFiles?: (files: BillImportFile[]) => Promise<{ stats?: { parsed?: number } }>;
  importFromBytes?: (name: string, bytes: Uint8Array) => Promise<{ stats?: { parsed?: number } }>;
  openReview?: () => Promise<void> | void;
  openHome?: () => Promise<void> | void;
  openBills?: () => Promise<void> | void;
  pickFile?: () => void;
  importManualEntry?: (input: Record<string, unknown>, opts?: { open?: boolean }) => Promise<{ added?: number; duplicate?: number }>;
  confirmPending?: (txnId?: unknown) => Promise<boolean> | boolean;
  ignorePending?: (txnId?: unknown) => Promise<boolean> | boolean;
}

/** bz-bill 的公开能力直接挂在插件实例上（main.ts 顶部方法），这里包成显式门面 */
export function billLink(app: unknown): BillLinkApi | null {
  const inst = pluginInstance<BillLinkApi>(app, 'bz-bill');
  return inst && (
    typeof inst.openHome === 'function'
    || typeof inst.importManualEntry === 'function'
    || typeof inst.billApi?.invoke === 'function'
  ) ? inst : null;
}

/* ---------------- bz-sync ---------------- */

/** bz-sync 门面统一返回形状（与契约第 5 节对齐；旧版本缺方法时调用方安全降级） */
export interface SyncApiResult<T = unknown> {
  ok: boolean;
  message?: string;
  data?: T;
}

export interface SyncLinkApi extends DomainApiSurface {
  snapshot?: () => Promise<SyncApiResult<unknown>>;
  status?: () => Promise<SyncApiResult<unknown>>;
  devices?: () => Promise<SyncApiResult<unknown>>;
  conflicts?: () => Promise<SyncApiResult<unknown>>;
  syncNow?: () => Promise<SyncApiResult<null>>;
  pause?: () => Promise<SyncApiResult<null>>;
  resume?: () => Promise<SyncApiResult<null>>;
  openCenter?: () => Promise<SyncApiResult<null>>;
  openSettings?: () => Promise<SyncApiResult<null>>;
  openConflicts?: () => Promise<SyncApiResult<null>>;
  openVersions?: (path?: string) => Promise<SyncApiResult<null>>;
  openPatrons?: () => Promise<SyncApiResult<null>>;
  openChangelog?: () => Promise<SyncApiResult<null>>;
  backupNow?: () => Promise<SyncApiResult<unknown>>;
  resolveConflict?: (id: string, choice: 'local' | 'remote' | 'merge') => Promise<SyncApiResult<null>>;
  unpairDevice?: (id: string) => Promise<SyncApiResult<null>>;
  licenseInfo?: () => Promise<SyncApiResult<unknown>>;
}

/** bz-sync 的 syncApi 挂在插件实例上；插件未装 / 版本旧 / 门面缺失一律返回 null，不抛错 */
export function syncLink(app: unknown): SyncLinkApi | null {
  const inst = pluginInstance<{ syncApi?: SyncLinkApi | null }>(app, 'bz-sync');
  const api = inst?.syncApi;
  return api && typeof api === 'object' ? api : null;
}

/* ---------------- 域数据变更广播 ---------------- */

/** 与 bz / bz-reader / bz-review / bz-bill 约定的跨插件事件名 */
export const DOMAIN_CHANGE_EVENT = 'bz:domain-changed';

export interface DomainChangeDetail {
  plugin: string;
  domain: string;
}

/** 订阅跨插件数据变更；返回退订函数。无 document 环境返回空退订。 */
export function onDomainChange(handler: (detail: DomainChangeDetail) => void): () => void {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') {
    return () => undefined;
  }
  const listener = (ev: Event): void => {
    const detail = (ev as CustomEvent).detail as Partial<DomainChangeDetail> | undefined;
    try {
      handler({ plugin: String(detail?.plugin ?? ''), domain: String(detail?.domain ?? '') });
    } catch {
      /* 单个监听器出错不影响事件分发 */
    }
  };
  document.addEventListener(DOMAIN_CHANGE_EVENT, listener);
  return () => document.removeEventListener(DOMAIN_CHANGE_EVENT, listener);
}

/** 插件名 → 工作台域（用于按域节流刷新）；无法映射时返回 null */
export function domainOfPlugin(plugin: string): Domain | null {
  if (plugin === 'bz') return 'bz';
  if (plugin === 'bz-reader') return 'reader';
  if (plugin === 'bz-review') return 'review';
  if (plugin === 'bz-bill') return 'bill';
  if (plugin === 'bz-sync') return 'sync';
  return null;
}
