/* ============================================================
 * bz home · 工作台 · 「首页」域 provider
 *
 * 时钟 / 番茄钟 / 待办 / 速记 / 快捷入口 / 今日概览 / 倒计时 / 今日动静
 *
 * 数据口径：
 *  - 概览（阅读分钟、到期、今日花费、专注段数）从 base 三域快照取真实数字；
 *  - 今日动静从 base 各域今日记录 + bz 番茄钟历史汇总；
 *  - 待办 / 速记 / 倒计时 / 会话内番茄钟状态走模块内会话记忆：
 *    本仓 main.ts 尚未把插件 data 注入 provider，落盘链路在 main.ts 接线后
 *    直接把 mem 替换成持久化读写即可；组件层不假设数据来自磁盘；
 *  - 任何一个域读失败只影响对应字段，不 throw。
 * ============================================================ */
import type {
  ActionResult,
  BillSnap,
  Domain,
  HomeAgendaItem,
  HomeSnap,
  HomeTodo,
  ProviderDeps,
  ReaderSnap,
  ReviewSnap,
  SourceStatus,
  WorkbenchData,
} from './types';
import { clip, dayKeyOf, dayStartOf, parseWhen } from '../timeline/collect';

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
  pomo: PomoSnap | null;
}

const mem: HomeMem = {
  todos: [],
  note: '',
  countdown: { label: '', date: '', days: 0 },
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
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return 0;
  const today = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate());
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.max(0, Math.ceil((target.getTime() - today.getTime()) / DAY_MS));
}

/** 番茄钟专注分钟数收口：1–120，非法输入回落 undefined（调用方保留原值） */
function normalizeFocusMinutes(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  const x = Math.round(v);
  return x >= 1 && x <= 120 ? x : undefined;
}

/** 待办 / 速记 / 倒计时 / 番茄钟状态的落盘形状（挂在副本 data.home 下） */
export interface HomePersist {
  todos: HomeTodo[];
  note: string;
  countdown: { label: string; date: string };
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
  const countdown = /^\d{4}-\d{2}-\d{2}$/.test(cdDate)
    ? { label: (cd && str(cd.label)) || '目标', date: cdDate }
    : { label: '', date: '' };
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
  mem.pomo = null;
  const norm = normalizeHomePersist(state);
  if (!norm) return;
  mem.todos = norm.todos.map((t) => ({ ...t }));
  mem.note = norm.note;
  mem.countdown = { ...norm.countdown, days: 0 };
  mem.pomo = norm.pomo ? { ...norm.pomo } : null;
}

/** 首页记忆的深拷贝快照，交给宿主落盘 */
export function snapshotHomeMem(): HomePersist {
  return {
    todos: mem.todos.map((t) => ({ ...t })),
    note: mem.note,
    countdown: { label: mem.countdown.label, date: mem.countdown.date },
    pomo: mem.pomo ? { ...mem.pomo } : null,
  };
}

/** 仅测试用：清空会话记忆，保证用例隔离 */
export function _resetHomeMemoryForTest(): void {
  mem.todos = [];
  mem.note = '';
  mem.countdown = { label: '', date: '', days: 0 };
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
  };
}

/** 读取首页域：概览 / 今日动静 / 待办 / 速记 / 番茄钟 / 倒计时 / 快捷入口 / 日记 */
export async function loadHome(
  deps: ProviderDeps,
  base: { reader: ReaderSnap; review: ReviewSnap; bill: BillSnap },
): Promise<HomeSnap> {
  const now = deps.now ? deps.now() : Date.now();
  const reader = base.reader ?? ({} as ReaderSnap);
  const review = base.review ?? ({} as ReviewSnap);
  const bill = base.bill ?? ({} as BillSnap);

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

  const countDate = mem.countdown.date;
  const countdown = { ...mem.countdown, days: countDate ? daysLeftBetween(countDate, now) : 0 };

  return {
    status: 'ok',
    todos: mem.todos.map((t) => ({ ...t })),
    note: mem.note,
    pomodoro: mem.pomo ?? pomo.snap,
    countdown,
    quick: DEFAULT_QUICK.map((q) => ({ ...q })),
    overview: {
      minutes: num(reader.minutesToday),
      due: num(review.due),
      spent: num(bill.todaySpent),
      focus: pomo.todayCount,
    },
    today,
    diary,
  };
}

/** 确保会话内番茄钟状态已初始化（优先从真实文件带出剩余秒数） */
async function currentPomo(deps: ProviderDeps): Promise<PomoSnap> {
  if (mem.pomo) return mem.pomo;
  const now = deps.now ? deps.now() : Date.now();
  const real = await readPomodoro(deps, now);
  mem.pomo = real.snap;
  return mem.pomo;
}

/**
 * 首页动作：
 * toggle-todo / add-todo / remove-todo / save-note /
 * pomodoro-start / pomodoro-pause / pomodoro-reset / launch / set-countdown
 */
export async function actHome(
  deps: ProviderDeps,
  action: string,
  payload: Record<string, unknown> = {},
  _data?: WorkbenchData,
): Promise<ActionResult> {
  const p = payload ?? {};

  switch (action) {
    case 'toggle-todo': {
      const id = str(p.id);
      const todo = mem.todos.find((t) => t.id === id);
      if (!todo) return { ok: false, message: '待办不存在' };
      todo.done = p.done === undefined ? !todo.done : !!p.done;
      return { ok: true, message: todo.done ? '已完成' : '已取消勾选' };
    }

    case 'add-todo': {
      const text = str(p.text);
      if (!text) return { ok: false, message: '内容为空' };
      const id = `t${Date.now()}${mem.todos.length}`;
      mem.todos.push({ id, text: clip(text, 60), done: false });
      return { ok: true, message: '已添加' };
    }

    case 'remove-todo': {
      const id = str(p.id);
      const before = mem.todos.length;
      mem.todos = mem.todos.filter((t) => t.id !== id);
      return mem.todos.length === before
        ? { ok: false, message: '待办不存在' }
        : { ok: true, message: '已删除' };
    }

    case 'save-note': {
      mem.note = str(p.text);
      return { ok: true, message: '已保存' };
    }

    case 'pomodoro-start': {
      const pomo = await currentPomo(deps);
      const minutes = normalizeFocusMinutes(p.minutes);
      // 全新开始才按设置的分钟数重置；暂停后继续走这里不传 minutes，不打乱正在跑的计时
      if (minutes !== undefined && pomo.left >= pomo.total * 60) {
        pomo.total = minutes;
        pomo.left = minutes * 60;
      }
      pomo.running = true;
      return { ok: true, message: '开始专注' };
    }

    case 'pomodoro-pause': {
      const pomo = await currentPomo(deps);
      pomo.running = false;
      return { ok: true, message: '已暂停' };
    }

    case 'pomodoro-reset': {
      const pomo = await currentPomo(deps);
      const minutes = normalizeFocusMinutes(p.minutes);
      if (minutes !== undefined) pomo.total = minutes;
      pomo.left = pomo.total * 60;
      pomo.running = false;
      return { ok: true, message: '已重置' };
    }

    case 'pomodoro-done': {
      const pomo = await currentPomo(deps);
      pomo.done += 1;
      pomo.running = false;
      return { ok: true, message: '专注完成' };
    }

    case 'launch': {
      const key = str(p.key);
      const cmd = KEY_COMMAND[key];
      if (!cmd) return { ok: false, message: '未知入口' };
      if (!deps.runCommand) return { ok: false, message: '未配置命令执行' };
      const ok = deps.runCommand(cmd);
      return ok ? { ok: true, message: key } : { ok: false, message: '命令未找到' };
    }

    case 'set-countdown': {
      const date = str(p.date);
      const label = str(p.label);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: '日期格式不正确' };
      const now = deps.now ? deps.now() : Date.now();
      mem.countdown = { label: label || '目标', date, days: daysLeftBetween(date, now) };
      return { ok: true, message: '已设置' };
    }

    default:
      return { ok: false, message: `未知动作 ${action}` };
  }
}
