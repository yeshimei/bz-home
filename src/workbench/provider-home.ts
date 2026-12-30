/* ============================================================
 * bz home · 工作台 · 「首页」域 provider
 *
 * 时钟 / 番茄钟 / 待办 / 速记 / 快捷入口 / 今日概览 / 倒计时 / 今日动静
 *
 * 数据口径：
 *  - 概览（阅读分钟、到期、今日花费、专注段数）从 base 三域快照取真实数字；
 *  - 今日动静从 base 各域今日记录 + bz 番茄钟历史汇总；
 *  - 番茄钟 / 待办 / 速记直接接 bz 本体门面（app.plugins.plugins.bz.bzApi）：
 *    番茄钟读写同一个计时器（start/pause/skip 都作用于 bz 本体），待办即 bz 备忘录；
 *    bz 未启用或版本过旧（无 bzApi）→ 诚实降级（linked:false / memoLinked:false），不造本地假数据；
 *  - 倒计时是工作台自带小工具，仍走副本 data 落盘；
 *  - 任何一个域读失败只影响对应字段，不 throw。
 * ============================================================ */
import type {
  ActionResult,
  BillSnap,
  Domain,
  HomeAgendaItem,
  HomeSnap,
  HomeTodo,
  PomodoroLiveView,
  ProviderDeps,
  ReaderSnap,
  ReviewSnap,
  SourceStatus,
  WorkbenchData,
} from './types';
import { clip, dayKeyOf, dayStartOf, parseWhen } from '../timeline/collect';
import { bzLink, type BzLinkMemo, type BzPomodoroLive } from './links';

const DAY_MS = 86_400_000;
const POMO_TOTAL = 25 * 60;

/* ---------------- 真实入口（命令 id 与 companions.ts 同源） ---------------- */

const KEY_COMMAND: Record<string, string> = {
  reader: 'bz-reader:open',
  review: 'bz-review:review-open',
  bill: 'bz-bill:open-home',
};

const DEFAULT_QUICK: HomeSnap['quick'] = [
  { key: 'reader', name: '读书', domain: 'reader' },
  { key: 'review', name: '复习', domain: 'review' },
  { key: 'bill', name: '记账本', domain: 'bill' },
];

/* ---------------- 类型收口（Obsidian 内部 API，不散落 as any） ---------------- */

interface Adapter {
  exists?(path: string): Promise<boolean>;
  read?(path: string): Promise<unknown>;
}

interface VaultLike {
  configDir?: unknown;
  adapter?: Adapter;
}

interface AppLike {
  vault?: VaultLike;
  plugins?: { manifests?: Record<string, { dir?: unknown }>; plugins?: Record<string, unknown> };
}

interface PomoSnap {
  total: number;
  left: number;
  running: boolean;
  done: number;
}

interface PomoReal {
  snap: PomoSnap;
  todayCount: number;
  todayMinutes: number;
  events: Array<{ ts: number; text: string }>;
}

/* ---------------- 会话记忆（main.ts 接线持久化后替换此处读写） ---------------- */

interface HomeMem {
  todos: HomeTodo[];
  note: string;
  countdown: { label: string; date: string; days: number };
  /** 多目标倒计时（含主目标，去重按日期） */
  countdowns: Array<{ label: string; date: string }>;
  pomo: PomoSnap | null;
}

const mem: HomeMem = {
  todos: [],
  note: '',
  countdown: { label: '', date: '', days: 0 },
  countdowns: [],
  pomo: null,
};

/* ---------------- 读盘辅助（与 timeline/collect 同一套只读契约） ---------------- */

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

function cleanDir(value: unknown): string {
  return typeof value === 'string'
    ? value.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
    : '';
}

function configDirOf(app: AppLike): string {
  const raw = app.vault?.configDir;
  const fallback = '.' + 'obsidian';
  return (typeof raw === 'string' && raw ? raw : fallback)
    .trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function pluginDirOf(app: AppLike, id: string, configDir: string): string {
  const dir = app.plugins?.manifests?.[id]?.dir;
  if (typeof dir === 'string' && dir.trim()) return dir.trim().replace(/^\/+|\/+$/g, '');
  return `${configDir}/plugins/${id}`;
}

async function readJson(app: AppLike, path: string): Promise<unknown> {
  const adapter = app.vault?.adapter;
  try {
    if (!adapter?.exists || !adapter.read || !(await adapter.exists(path))) return undefined;
    const raw = await adapter.read(path);
    return typeof raw === 'string' ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

async function storageDirs(app: AppLike): Promise<string[]> {
  const configDir = configDirOf(app);
  const bzDir = pluginDirOf(app, 'bz', configDir);
  const cfg = (await readJson(app, `${bzDir}/data.json`) ?? {}) as Record<string, unknown>;
  const dirs: string[] = [];
  const pushDir = (value: unknown): void => {
    let dir = cleanDir(value);
    if (/\.json$/i.test(dir)) dir = dir.slice(0, dir.lastIndexOf('/'));
    dir = dir.replace(/^\/+|\/+$/g, '');
    if (!dir || dir.split('/').includes('..') || dirs.includes(dir)) return;
    dirs.push(dir);
  };
  pushDir(cfg.storagePath);
  pushDir(`${bzDir}/storage`);
  pushDir(`${bzDir}/CONFIG/STORAGE`);
  pushDir('CONFIG/STORAGE');
  return dirs;
}

async function readStorageJson(app: AppLike, name: string): Promise<unknown> {
  for (const dir of await storageDirs(app)) {
    const data = await readJson(app, `${dir}/${name}`);
    if (data !== undefined) return data;
  }
  return undefined;
}

function pickArray(json: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(json)) {
    return json.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  }
  if (json && typeof json === 'object') {
    for (const k of keys) {
      const v = (json as Record<string, unknown>)[k];
      if (Array.isArray(v)) return v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
      if (v && typeof v === 'object') {
        return Object.values(v as Record<string, unknown>)
          .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
      }
    }
  }
  return [];
}

/* ---------------- 番茄钟真实数据 ---------------- */

function emptyPomoReal(): PomoReal {
  return {
    snap: { total: 25, left: POMO_TOTAL, running: false, done: 0 },
    todayCount: 0,
    todayMinutes: 0,
    events: [],
  };
}

async function readPomodoro(deps: ProviderDeps, now: number): Promise<PomoReal> {
  const app = deps.app as AppLike;
  const json = await readStorageJson(app, 'pomodoro.json');
  if (!json || typeof json !== 'object') return emptyPomoReal();

  const root = json as Record<string, unknown>;
  const state = (root.state ?? {}) as Record<string, unknown>;
  const history = pickArray(root.history, []);
  const todayKey = dayKeyOf(now);

  let todayCount = 0;
  let todayMinutes = 0;
  const events: PomoReal['events'] = [];
  for (const it of history) {
    const ts = parseWhen(it.ts);
    if (ts === null || dayKeyOf(ts) !== todayKey) continue;
    const minutes = Math.round(num(it.duration) / 60000) || 25;
    todayCount += 1;
    todayMinutes += minutes;
    const task = str(it.task);
    events.push({ ts, text: task ? `专注 ${minutes} 分钟 · ${task}` : `专注了 ${minutes} 分钟` });
  }

  const remaining = typeof state.remaining === 'number' && Number.isFinite(state.remaining)
    ? state.remaining
    : POMO_TOTAL;
  const phase = str(state.phase) || 'idle';
  const paused = state.paused === true;
  const cycle = typeof state.cycleFocusCount === 'number' ? state.cycleFocusCount : 0;
  const snap: PomoSnap = {
    total: 25,
    left: Math.max(0, Math.min(POMO_TOTAL, remaining)),
    running: phase !== 'idle' && !paused,
    done: Math.max(cycle, todayCount),
  };
  return { snap, todayCount, todayMinutes, events };
}

/* ---------------- 日记真实数据 ---------------- */

async function readDiary(deps: ProviderDeps, now: number): Promise<{ written: boolean; words: number }> {
  const fallback = { written: false, words: 0 };
  const app = deps.app as AppLike;
  const json = await readStorageJson(app, 'diary.json');
  if (!json) return fallback;
  const items = pickArray(json, ['items', 'entries', 'list']);
  const todayKey = dayKeyOf(now);
  let words = 0;
  let written = false;
  for (const it of items) {
    const ts = parseWhen(it.date ?? it.day ?? it.at);
    if (ts === null || dayKeyOf(ts) !== todayKey) continue;
    written = true;
    words += num(it.words ?? it.chars ?? it.length ?? 0);
  }
  return { written, words };
}

/* ---------------- 今日动静汇总 ---------------- */

function hhmm(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function money(v: number): string {
  if (!Number.isFinite(v) || v === 0) return '¥0';
  return Number.isInteger(v) ? `¥${Math.abs(v)}` : `¥${Math.abs(v).toFixed(2)}`;
}

function buildToday(
  base: { reader: ReaderSnap; review: ReviewSnap; bill: BillSnap },
  pomo: PomoReal,
  now: number,
): HomeAgendaItem[] {
  const todayStart = dayStartOf(now);
  const out: HomeAgendaItem[] = [];
  const push = (ts: number, domain: Domain, text: string): void => {
    if (!Number.isFinite(ts) || ts < todayStart || ts > now + DAY_MS) return;
    out.push({ time: hhmm(ts), domain, text });
  };

  const rb = base.reader.book;
  if (rb && rb.lastReadAt) {
    push(rb.lastReadAt, 'reader', `在读《${clip(rb.short || rb.title, 18)}》`);
  }
  if (base.review.reviewedToday > 0) push(now, 'review', `复习了 ${base.review.reviewedToday} 条`);
  for (const tx of base.bill.recent) {
    if (tx.at) push(tx.at, 'bill', `${clip(tx.merchant, 14)} · ${money(tx.amount)}`);
  }
  for (const ev of pomo.events) push(ev.ts, 'home', ev.text);

  out.sort((a, b) => b.time.localeCompare(a.time));
  return out.slice(0, 8);
}

/**
 * 纯函数：目标日期距今还剩几天（同一天为 0，过去的日期为 0，非法日期为 0）。
 * 组件与 provider 共用，便于单测。
 */
export function daysLeftBetween(dateStr: string, now: number): number {
  return Math.max(0, daysSignedBetween(dateStr, now));
}

/** 距离目标日期的带符号天数：正数=还有几天，0=今天，负数=已过几天 */
export function daysSignedBetween(dateStr: string, now: number): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return 0;
  const today = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate());
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

/** 待办 / 速记 / 倒计时 / 番茄钟状态的落盘形状（挂在副本 data.home 下） */
export interface HomePersist {
  todos: HomeTodo[];
  note: string;
  countdown: { label: string; date: string; targets?: Array<{ label: string; date: string }> };
  pomo: PomoSnap | null;
}

/**
 * 校验并收口一份落盘数据；脏 / 缺字段回 undefined。
 * 读盘归一化与 hydrateHomeMem 共用同一套规则。
 */
export function normalizeHomePersist(state: unknown): HomePersist | undefined {
  if (!state || typeof state !== 'object') return undefined;
  const s = state as Record<string, unknown>;
  const todos: HomeTodo[] = Array.isArray(s.todos)
    ? s.todos
      .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
      .map((x) => ({ id: str(x.id), text: clip(str(x.text), 60), done: x.done === true }))
      .filter((t) => t.id && t.text)
      .slice(0, 50)
    : [];
  const note = typeof s.note === 'string' ? s.note : '';
  const cd = s.countdown && typeof s.countdown === 'object' ? (s.countdown as Record<string, unknown>) : null;
  const cdDate = cd ? str(cd.date) : '';
  const countdown: HomePersist['countdown'] = /^\d{4}-\d{2}-\d{2}$/.test(cdDate)
    ? { label: (cd && str(cd.label)) || '目标', date: cdDate }
    : { label: '', date: '' };
  const rawTargets = cd && Array.isArray((cd as { targets?: unknown }).targets) ? (cd as { targets: unknown[] }).targets : [];
  const targets = rawTargets
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ label: str(x.label) || '目标', date: str(x.date) }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.date))
    .slice(0, 8);
  if (countdown.date && !targets.some((x) => x.date === countdown.date)) targets.unshift({ label: countdown.label, date: countdown.date });
  countdown.targets = targets;
  const pm = s.pomo && typeof s.pomo === 'object' ? (s.pomo as Record<string, unknown>) : null;
  const pomo: PomoSnap | null = pm && typeof pm.left === 'number' && Number.isFinite(pm.left)
    ? {
      total: Math.min(120, Math.max(1, num(pm.total) || 25)),
      left: Math.max(0, Math.round(pm.left)),
      running: pm.running === true,
      done: Math.max(0, Math.round(num(pm.done))),
    }
    : null;
  return { todos, note, countdown, pomo };
}

/**
 * 从副本 data 恢复首页记忆（读盘或重载插件后调用）。
 * 传 null / 脏数据时回到干净空态，不抛错。
 */
export function hydrateHomeMem(state: unknown): void {
  mem.todos = [];
  mem.note = '';
  mem.countdown = { label: '', date: '', days: 0 };
  mem.countdowns = [];
  mem.pomo = null;
  const norm = normalizeHomePersist(state);
  if (!norm) return;
  mem.todos = norm.todos.map((t) => ({ ...t }));
  mem.note = norm.note;
  mem.countdown = { label: norm.countdown.label, date: norm.countdown.date, days: 0 };
  mem.countdowns = (norm.countdown.targets ?? []).map((x) => ({ ...x }));
  mem.pomo = norm.pomo ? { ...norm.pomo } : null;
}

/** 首页记忆的深拷贝快照，交给宿主落盘 */
export function snapshotHomeMem(): HomePersist {
  return {
    todos: mem.todos.map((t) => ({ ...t })),
    note: mem.note,
    countdown: {
      label: mem.countdown.label,
      date: mem.countdown.date,
      targets: mem.countdowns.map((x) => ({ ...x })),
    },
    pomo: mem.pomo ? { ...mem.pomo } : null,
  };
}

/** 仅测试用：清空会话记忆，保证用例隔离 */
export function _resetHomeMemoryForTest(): void {
  mem.todos = [];
  mem.note = '';
  mem.countdown = { label: '', date: '', days: 0 };
  mem.countdowns = [];
  mem.pomo = null;
}

/* ---------------- 对外导出 ---------------- */

/** 空首页快照：status 与 message 可调，其余字段给诚实零值 / 空数组 */
export function emptyHomeSnap(status: SourceStatus = 'empty', message?: string): HomeSnap {
  return {
    status,
    message,
    todos: [],
    note: '',
    pomodoro: { total: 25, left: POMO_TOTAL, running: false, done: 0 },
    countdown: { label: '', date: '', days: 0 },
    quick: DEFAULT_QUICK.map((q) => ({ ...q })),
    overview: { minutes: 0, due: 0, spent: 0, focus: 0 },
    today: [],
    diary: { written: false, words: 0 },
    memoLinked: false,
  };
}

/** 读取首页域：概览 / 今日动静 / 待办 / 速记 / 番茄钟 / 倒计时 / 快捷入口 / 日记 */
/** bz 番茄钟实时快照 → 工作台视图（纯函数，便于单测） */
export function toPomodoroLive(live: BzPomodoroLive): PomodoroLiveView {
  return {
    phase: live.phase,
    paused: live.paused,
    left: Math.max(0, Math.round(live.leftSec)),
    total: Math.max(1, Math.round(live.totalSec)),
    todayCount: Math.max(0, Math.round(live.todayCount)),
    cycleFocusCount: Math.max(0, Math.round(live.cycleFocusCount)),
    workMin: live.workMin,
    shortBreakMin: live.shortBreakMin,
    longBreakMin: live.longBreakMin,
    task: live.task,
  };
}

/** bz 实时快照 → HomeSnap.pomodoro（保留旧字段兼容：total/left 为秒，running 含专注与休息，done=今日完成） */
function pomodoroSnapFromLive(live: BzPomodoroLive): HomeSnap['pomodoro'] {
  const v = toPomodoroLive(live);
  return {
    total: v.total,
    left: v.left,
    running: v.phase !== 'idle' && !v.paused,
    done: v.todayCount,
    linked: true,
    phase: v.phase,
    paused: v.paused,
    todayCount: v.todayCount,
    cycleFocusCount: v.cycleFocusCount,
    workMin: v.workMin,
    shortBreakMin: v.shortBreakMin,
    longBreakMin: v.longBreakMin,
    task: v.task,
  };
}

/** bz 备忘录列表 → 工作台待办（只取未完成；逾期/今日到期优先，无截止按创建倒序） */
export function mapMemoTodos(items: BzLinkMemo[], now: number): HomeTodo[] {
  const todayKey = dayKeyOf(now);
  const out: HomeTodo[] = [];
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || it.completed) continue;
    const title = str(it.title);
    if (!title) continue;
    const due = str(it.due);
    const day = /^\d{4}-\d{2}-\d{2}/.test(due) ? due.slice(0, 10) : '';
    out.push({ id: str(it.id), text: clip(title, 80), done: false, ...(day ? { due: day, overdue: day < todayKey } : {}) });
  }
  const rank = (t: HomeTodo): number => (t.overdue ? 0 : t.due ? 1 : 2);
  out.sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    if (a.due && b.due && a.due !== b.due) return a.due < b.due ? -1 : 1;
    return 0;
  });
  return out.slice(0, 40);
}

export async function loadHome(
  deps: ProviderDeps,
  base: { reader: ReaderSnap; review: ReviewSnap; bill: BillSnap },
): Promise<HomeSnap> {
  const now = deps.now ? deps.now() : Date.now();
  const reader = base.reader ?? ({} as ReaderSnap);
  const review = base.review ?? ({} as ReviewSnap);
  const bill = base.bill ?? ({} as BillSnap);
  const bz = bzLink(deps.app);

  let live: BzPomodoroLive | null = null;
  try {
    live = bz?.pomodoro?.snapshot ? bz.pomodoro.snapshot() : null;
  } catch {
    live = null;
  }

  let pomo: PomoReal;
  let diary: { written: boolean; words: number };
  let today: HomeAgendaItem[] = [];
  try {
    pomo = await readPomodoro(deps, now);
  } catch {
    pomo = emptyPomoReal();
  }
  try {
    diary = await readDiary(deps, now);
  } catch {
    diary = { written: false, words: 0 };
  }
  try {
    today = buildToday({ reader, review, bill }, pomo, now);
  } catch {
    today = [];
  }

  let todos: HomeTodo[] = [];
  let memoLinked = false;
  if (bz?.memo?.list) {
    try {
      const items = await bz.memo.list();
      memoLinked = true;
      todos = mapMemoTodos(Array.isArray(items) ? items : [], now);
    } catch {
      memoLinked = false;
      todos = [];
    }
  }

  const countTargets = (mem.countdowns.length
    ? mem.countdowns
    : (mem.countdown.date ? [{ label: mem.countdown.label, date: mem.countdown.date }] : []))
    .map((t) => {
      const diff = daysSignedBetween(t.date, now);
      return { label: t.label || '目标', date: t.date, days: Math.abs(diff), overdue: diff < 0 };
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const primaryTarget = countTargets[0];
  const countdown = primaryTarget
    ? {
      label: primaryTarget.label,
      date: primaryTarget.date,
      days: primaryTarget.days,
      overdue: primaryTarget.overdue,
      targets: countTargets,
    }
    : { ...mem.countdown, days: 0, targets: [] };

  return {
    status: 'ok',
    todos,
    note: '',
    pomodoro: live ? pomodoroSnapFromLive(live) : { ...pomo.snap, linked: false },
    countdown,
    quick: DEFAULT_QUICK.map((q) => ({ ...q })),
    overview: {
      minutes: num(reader.minutesToday),
      due: num(review.due) + num(review.overdue) + num(review.todayNew),
      spent: num(bill.todaySpent),
      focus: live ? Math.max(0, Math.round(num(live.todayCount))) : pomo.todayCount,
    },
    today,
    diary,
    memoLinked,
  };
}

/**
 * 首页动作：联动 bz 本体（番茄钟 / 备忘录）+ 工作台倒计时与快捷入口。
 *  - 待办：toggle-todo / add-todo / remove-todo → bz 备忘录
 *  - 速记：add-memo → bz 备忘录新增一条
 *  - 番茄钟：pomodoro { op: toggle|pause|skip|open } → bz 番茄钟同一计时器
 *  - 倒计时：set-countdown（工作台自带，落副本 data）
 */
export async function actHome(
  deps: ProviderDeps,
  action: string,
  payload: Record<string, unknown> = {},
  _data?: WorkbenchData,
): Promise<ActionResult> {
  const p = payload ?? {};
  const bz = bzLink(deps.app);
  const noBz = (): ActionResult => ({ ok: false, message: 'bz 未启用或版本过旧' });

  switch (action) {
    case 'toggle-todo': {
      const id = str(p.id);
      if (!id) return { ok: false, message: '待办不存在' };
      const memo = bz?.memo;
      if (!memo?.toggle) return noBz();
      const done = p.done === undefined ? true : p.done === true;
      const ok = await memo.toggle(id, done);
      return ok ? { ok: true, message: done ? '已完成' : '已恢复' } : { ok: false, message: '条目不存在' };
    }

    case 'add-todo':
    case 'add-memo': {
      const text = str(p.text);
      if (!text) return { ok: false, message: '内容为空' };
      const memo = bz?.memo;
      if (!memo?.add) return noBz();
      const due = str(p.due);
      const dueOk = /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : undefined;
      const item = dueOk ? await memo.add(clip(text, 120), undefined, dueOk) : await memo.add(clip(text, 120));
      if (!item) return { ok: false, message: '未保存' };
      return { ok: true, message: action === 'add-memo' ? '已记入备忘录' : '已添加到备忘录' };
    }

    case 'remove-todo': {
      const id = str(p.id);
      if (!id) return { ok: false, message: '待办不存在' };
      const memo = bz?.memo;
      if (!memo?.remove) return noBz();
      const ok = await memo.remove(id);
      return ok ? { ok: true, message: '已删除' } : { ok: false, message: '待办不存在' };
    }

    case 'pomodoro': {
      const op = str(p.op);
      const api = bz?.pomodoro;
      if (!api) return noBz();
      if (op === 'toggle' && api.toggleFocus) {
        await api.toggleFocus();
        return { ok: true };
      }
      if (op === 'pause' && api.togglePause) {
        await api.togglePause();
        return { ok: true };
      }
      if (op === 'skip' && api.skipBreak) {
        await api.skipBreak();
        return { ok: true };
      }
      if (op === 'open' && api.open) {
        await api.open();
        return { ok: true };
      }
      return { ok: false, message: `未知番茄钟动作 ${op}` };
    }

    case 'launch': {
      const key = str(p.key);
      const cmd = KEY_COMMAND[key];
      if (!cmd) return { ok: false, message: '未知入口' };
      if (!deps.runCommand) return { ok: false, message: '未配置命令执行' };
      const ok = deps.runCommand(cmd);
      return ok ? { ok: true } : { ok: false, message: '命令未找到' };
    }

    case 'set-countdown': {
      const date = str(p.date);
      const label = str(p.label);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: '日期格式不正确' };
      const now = deps.now ? deps.now() : Date.now();
      const list = (mem.countdowns.length ? mem.countdowns : (mem.countdown.date ? [{ label: mem.countdown.label, date: mem.countdown.date }] : []))
        .filter((x) => x.date !== date);
      list.push({ label: label || '目标', date });
      list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      mem.countdowns = list.slice(0, 8);
      const first = mem.countdowns[0];
      mem.countdown = first ? { label: first.label, date: first.date, days: daysLeftBetween(first.date, now) } : { label: '', date: '', days: 0 };
      return { ok: true, message: '已设置' };
    }

    case 'remove-countdown': {
      const date = str(p.date);
      if (!date) return { ok: false, message: '目标不存在' };
      const now = deps.now ? deps.now() : Date.now();
      mem.countdowns = (mem.countdowns.length ? mem.countdowns : (mem.countdown.date ? [{ label: mem.countdown.label, date: mem.countdown.date }] : []))
        .filter((x) => x.date !== date);
      const first = mem.countdowns[0];
      mem.countdown = first ? { label: first.label, date: first.date, days: daysLeftBetween(first.date, now) } : { label: '', date: '', days: 0 };
      return { ok: true, message: '已移除' };
    }

    default:
      return { ok: false, message: `未知动作 ${action}` };
  }
}
