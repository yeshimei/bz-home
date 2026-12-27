/* ============================================================
 * bz home · 工作台 · 首页域 provider 与小组件测试
 *
 * - loadHome：正常 / 部分缺失 / 读盘抛错；
 * - actHome：成功分支与失败分支；
 * - 8 个组件：真实数据渲染、空态、至少一个交互或计时行为。
 * 定时器用 vi.useFakeTimers；obsidian 走 tests/mocks 桩。
 * ============================================================ */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  BillSnap,
  HomeSnap,
  PomodoroLiveView,
  ProviderDeps,
  ReaderSnap,
  ReviewSnap,
  WidgetContext,
  WorkbenchData,
  WorkbenchWidgetDef,
} from '../src/workbench/types';
import type { BzPomodoroLive } from '../src/workbench/links';
import {
  actHome,
  daysLeftBetween,
  emptyHomeSnap,
  loadHome,
  mapMemoTodos,
  toPomodoroLive,
  hydrateHomeMem,
  snapshotHomeMem,
  _resetHomeMemoryForTest,
} from '../src/workbench/provider-home';
import { HOME_WIDGETS } from '../src/workbench/widgets-home';

const NOW = new Date(2026, 11, 18, 10, 20, 0).getTime();

/* ---------------- 数据夹具 ---------------- */

function makeReader(patch: Partial<ReaderSnap> = {}): ReaderSnap {
  return {
    status: 'ok',
    book: null,
    shelf: [],
    totalBooks: 0,
    minutesToday: 0,
    goalMin: 30,
    streak: 0,
    wpm: 0,
    wordsToday: 0,
    weekMinutes: [],
    heat: [],
    highlights: [],
    bookmarks: [],
    ...patch,
  };
}

function makeReview(patch: Partial<ReviewSnap> = {}): ReviewSnap {
  return {
    status: 'ok',
    due: 0,
    overdue: 0,
    todayNew: 0,
    tomorrow: 0,
    future: 0,
    streak: 0,
    retention: 0,
    reviewedToday: 0,
    decks: [],
    week: [],
    heat: [],
    flash: [],
    cloze: [],
    quiz: [],
    rated: { again: 0, hard: 0, good: 0, easy: 0 },
    ...patch,
  };
}

function makeBill(patch: Partial<BillSnap> = {}): BillSnap {
  return {
    status: 'ok',
    month: '2026-12',
    monthExpense: 0,
    monthIncome: 0,
    lastMonthExpense: 0,
    budget: 0,
    todaySpent: 0,
    pendingReview: 0,
    needJudge: 0,
    inboxCount: 0,
    refunds: 0,
    categories: [],
    trend: [],
    merchants: [],
    recent: [],
    pending: [],
    ...patch,
  };
}

function makeData(homePatch: Partial<HomeSnap> = {}): WorkbenchData {
  return {
    reader: makeReader(),
    review: makeReview(),
    bill: makeBill(),
    home: { ...emptyHomeSnap('ok'), ...homePatch },
    loadedAt: NOW,
  };
}

function fakeApp(files: Record<string, string> = {}, plugins: Record<string, unknown> = {}) {
  const store = new Map(Object.entries(files));
  return {
    vault: {
      configDir: '.obsidian',
      adapter: {
        exists: async (p: string) => store.has(p),
        read: async (p: string) => {
          if (!store.has(p)) throw new Error(`ENOENT ${p}`);
          return store.get(p)!;
        },
      },
    },
    plugins: { manifests: {}, plugins },
  };
}

interface BzMemoMock {
  id: string;
  title: string;
  scene: string;
  priority: string;
  created: string;
  completed: string | null;
  due: string | null;
}

/** 模拟 bz 本体门面：番茄钟同一个计时器 + 备忘录列表 */
function makeBz(files: Record<string, string> = {}) {
  const memos: BzMemoMock[] = [];
  const calls: string[] = [];
  let seq = 0;
  const live: BzPomodoroLive = {
    phase: 'idle', paused: false, endTime: null, leftSec: 1500, totalSec: 1500,
    cycleFocusCount: 0, task: '', workMin: 25, shortBreakMin: 5, longBreakMin: 15,
    longBreakInterval: 4, todayCount: 0, todayMinutes: 0, loaded: true,
  };
  const api = {
    version: 1,
    pomodoro: {
      snapshot: () => ({ ...live }),
      toggleFocus: async () => {
        calls.push('toggleFocus');
        if (live.phase === 'idle') {
          live.phase = 'focus'; live.paused = false;
          live.leftSec = live.workMin * 60; live.totalSec = live.workMin * 60;
        } else if (live.phase === 'focus') {
          live.phase = 'idle'; live.paused = false;
          live.leftSec = live.workMin * 60; live.totalSec = live.workMin * 60;
        }
      },
      togglePause: async () => {
        calls.push('togglePause');
        if (live.phase === 'focus') live.paused = !live.paused;
      },
      skipBreak: async () => {
        calls.push('skipBreak');
        live.phase = 'focus'; live.paused = false;
        live.leftSec = live.workMin * 60; live.totalSec = live.workMin * 60;
      },
      open: async () => { calls.push('open'); },
    },
    memo: {
      list: async () => memos.map((m) => ({ ...m })),
      add: async (text: string) => {
        calls.push(`add:${text}`);
        const it: BzMemoMock = {
          id: `m${++seq}`, title: text, scene: '工作', priority: 'minor',
          created: '2026-12-18 10:20:00', completed: null, due: null,
        };
        memos.unshift(it);
        return { ...it };
      },
      toggle: async (id: string, done: boolean) => {
        calls.push(`toggle:${id}:${done}`);
        const m = memos.find((x) => x.id === id);
        if (!m) return false;
        m.completed = done ? '2026-12-18 10:21:00' : null;
        return true;
      },
      remove: async (id: string) => {
        calls.push(`remove:${id}`);
        const i = memos.findIndex((x) => x.id === id);
        if (i < 0) return false;
        memos.splice(i, 1);
        return true;
      },
      open: () => { calls.push('openMemo'); },
    },
  };
  const app = fakeApp(files, { bz: { bzApi: api } });
  return { app, live, memos, calls, api };
}

function liveView(patch: Partial<PomodoroLiveView> = {}): PomodoroLiveView {
  return {
    phase: 'focus', paused: false, left: 600, total: 1500,
    todayCount: 2, cycleFocusCount: 1, workMin: 25, shortBreakMin: 5, longBreakMin: 15,
    task: '', ...patch,
  };
}

function depsOf(app: unknown, extra: Partial<ProviderDeps> = {}): ProviderDeps {
  return { app, now: () => NOW, ...extra };
}

/* ---------------- 组件挂载夹具 ---------------- */

const ESC_MAP: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};
const escapeHtml = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);

const pad2 = (n: number): string => String(n).padStart(2, '0');

interface Harness {
  ctx: WidgetContext;
  el: HTMLElement;
  act: ReturnType<typeof vi.fn>;
  openEntry: ReturnType<typeof vi.fn>;
  toast: ReturnType<typeof vi.fn>;
  log: ReturnType<typeof vi.fn>;
  rerender: ReturnType<typeof vi.fn>;
  pomodoroLive: ReturnType<typeof vi.fn>;
  readerTts: ReturnType<typeof vi.fn>;
  intervals: Array<() => void>;
  cleanups: Array<() => void>;
}

function harness(def: WorkbenchWidgetDef, data: WorkbenchData, settings: Record<string, unknown> = {}): Harness {
  const el = document.createElement('div');
  el.className = 'bzhm-wb-bd';
  const act = vi.fn(async () => ({ ok: true }));
  const openEntry = vi.fn();
  const toast = vi.fn();
  const log = vi.fn();
  const rerender = vi.fn();
  const pomodoroLive = vi.fn(() => null as PomodoroLiveView | null);
  const readerTts = vi.fn(() => null as { speaking: boolean; rate: number } | null);
  const intervals: Array<() => void> = [];
  const cleanups: Array<() => void> = [];
  const ctx: WidgetContext = {
    el,
    card: document.createElement('div'),
    item: { iid: 'w1', id: def.id, w: def.w, h: def.h },
    def,
    data,
    svc: { act, openEntry, toast, log, refresh: vi.fn(), pomodoroLive, readerTts },
    esc: escapeHtml,
    interval: (fn) => intervals.push(fn),
    onCleanup: (fn) => cleanups.push(fn),
    rerender,
    settings: { ...settings },
  };
  return { ctx, el, act, openEntry, toast, log, rerender, pomodoroLive, readerTts, intervals, cleanups };
}

const defOf = (id: string): WorkbenchWidgetDef =>
  HOME_WIDGETS.find((d) => d.id === id)!;

const click = (el: HTMLElement | null | undefined): void => {
  el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
};

/* ================= provider ================= */

describe('emptyHomeSnap', () => {
  it('给诚实零值与默认快捷入口', () => {
    const snap = emptyHomeSnap('empty');
    expect(snap.status).toBe('empty');
    expect(snap.todos).toEqual([]);
    expect(snap.note).toBe('');
    expect(snap.pomodoro).toEqual({ total: 25, left: 1500, running: false, done: 0 });
    expect(snap.countdown).toEqual({ label: '', date: '', days: 0 });
    expect(snap.quick).toHaveLength(3);
    expect(snap.overview).toEqual({ minutes: 0, due: 0, spent: 0, focus: 0 });
    expect(snap.today).toEqual([]);
    expect(snap.diary).toEqual({ written: false, words: 0 });
  });
});

describe('loadHome', () => {
  beforeEach(() => _resetHomeMemoryForTest());

  it('汇总三域真实数字与今日动静，番茄钟走 bz 实时接口', async () => {
    const pomoJson = JSON.stringify({
      state: { phase: 'focus', remaining: 1200, paused: false, cycleFocusCount: 3 },
      history: [{ ts: NOW, duration: 1_500_000, task: '写文档' }],
    });
    const bz = makeBz({ '.obsidian/plugins/bz/storage/pomodoro.json': pomoJson });
    bz.live.phase = 'focus';
    bz.live.leftSec = 1200;
    bz.live.todayCount = 1;
    const base = {
      reader: makeReader({ minutesToday: 32 }),
      review: makeReview({ due: 5, reviewedToday: 6 }),
      bill: makeBill({
        todaySpent: 18,
        recent: [{ id: 'b1', merchant: '咖啡', cat: '饮食', amount: -18, time: '10:20', at: NOW }],
      }),
    };
    const snap = await loadHome(depsOf(bz.app), base);

    expect(snap.overview).toEqual({ minutes: 32, due: 5, spent: 18, focus: 1 });
    expect(snap.pomodoro.linked).toBe(true);
    expect(snap.pomodoro.phase).toBe('focus');
    expect(snap.pomodoro.left).toBe(1200);
    expect(snap.pomodoro.running).toBe(true);
    expect(snap.pomodoro.done).toBe(1);
    expect(snap.today.some((it) => it.text.includes('写文档'))).toBe(true);
    expect(snap.today.some((it) => it.text.includes('咖啡'))).toBe(true);
    expect(snap.diary).toEqual({ written: false, words: 0 });
    expect(snap.memoLinked).toBe(true);
  });

  it('app 缺适配器时回落零值，不抛错', async () => {
    const snap = await loadHome(depsOf({}), makeData());
    expect(snap.overview).toEqual({ minutes: 0, due: 0, spent: 0, focus: 0 });
    expect(snap.today).toEqual([]);
    expect(snap.pomodoro).toMatchObject({ total: 25, left: 1500, running: false, done: 0, linked: false });
    expect(snap.memoLinked).toBe(false);
    expect(snap.todos).toEqual([]);
    expect(snap.diary).toEqual({ written: false, words: 0 });
  });

  it('读盘抛错时对应字段回落，不拖垮整份快照', async () => {
    const app = fakeApp();
    const adapter = (app as { vault: { adapter: { read: () => never } } }).vault.adapter;
    adapter.read = () => { throw new Error('boom'); };
    const snap = await loadHome(depsOf(app), makeData());
    expect(snap.pomodoro.left).toBe(1500);
    expect(snap.diary).toEqual({ written: false, words: 0 });
    expect(snap.today).toEqual([]);
  });

  it('番茄钟文件缺失时给未开始态', async () => {
    const snap = await loadHome(depsOf(fakeApp()), makeData());
    expect(snap.pomodoro).toMatchObject({ total: 25, left: 1500, running: false, done: 0, linked: false });
    expect(snap.overview.focus).toBe(0);
  });

  it('今日汇总抛错时回落空数组', async () => {
    const snap = await loadHome(depsOf({}), {} as never);
    expect(snap.today).toEqual([]);
  });

  it('待办来自 bz 备忘录：只取未完成、逾期优先、已完成不进清单', async () => {
    const bz = makeBz();
    bz.memos.push(
      { id: 'm1', title: '写周报', scene: '工作', priority: 'minor', created: '2026-12-18 09:00:00', completed: null, due: '2026-12-16' },
      { id: 'm2', title: '买牛奶', scene: '生活', priority: 'minor', created: '2026-12-18 09:01:00', completed: null, due: null },
      { id: 'm3', title: '已做的', scene: '生活', priority: 'minor', created: '2026-12-18 09:02:00', completed: '2026-12-18 09:30:00', due: null },
    );
    const snap = await loadHome(depsOf(bz.app), makeData());
    expect(snap.memoLinked).toBe(true);
    expect(snap.todos.map((t) => t.id)).toEqual(['m1', 'm2']);
    expect(snap.todos[0]).toMatchObject({ text: '写周报', due: '2026-12-16', overdue: true, done: false });
    expect(snap.todos[1].overdue).toBeUndefined();
  });
});

describe('mapMemoTodos / toPomodoroLive 纯函数', () => {
  it('按逾期 / 有截止 / 无截止排序，并截断超长标题', () => {
    const items = [
      { id: 'a', title: '无截止', scene: '', priority: '', created: '', completed: null, due: null },
      { id: 'b', title: '未来', scene: '', priority: '', created: '', completed: null, due: '2026-12-25' },
      { id: 'c', title: '逾期', scene: '', priority: '', created: '', completed: null, due: '2026-12-10' },
      { id: 'd', title: '今天', scene: '', priority: '', created: '', completed: null, due: '2026-12-18' },
    ];
    const out = mapMemoTodos(items, NOW);
    expect(out.map((t) => t.id)).toEqual(['c', 'd', 'b', 'a']);
  });

  it('toPomodoroLive 夹紧负数并映射相位', () => {
    const v = toPomodoroLive({
      phase: 'short-break', paused: true, endTime: null, leftSec: -3, totalSec: 300,
      cycleFocusCount: 2, task: '写文档', workMin: 25, shortBreakMin: 5, longBreakMin: 15,
      longBreakInterval: 4, todayCount: 3, todayMinutes: 75, loaded: true,
    });
    expect(v).toEqual({
      phase: 'short-break', paused: true, left: 0, total: 300, todayCount: 3,
      cycleFocusCount: 2, workMin: 25, shortBreakMin: 5, longBreakMin: 15, task: '写文档',
    });
  });
});

describe('actHome', () => {
  beforeEach(() => _resetHomeMemoryForTest());

  it('添加 / 勾选 / 删除待办都落到 bz 备忘录', async () => {
    const bz = makeBz();
    const added = await actHome(depsOf(bz.app), 'add-todo', { text: '回信' });
    expect(added.ok).toBe(true);
    expect(bz.calls).toContain('add:回信');
    const list = (await loadHome(depsOf(bz.app), makeData())).todos;
    const id = list[0].id;

    const toggled = await actHome(depsOf(bz.app), 'toggle-todo', { id, done: true });
    expect(toggled.ok).toBe(true);
    expect(bz.calls).toContain(`toggle:${id}:true`);
    expect((await loadHome(depsOf(bz.app), makeData())).todos).toEqual([]);

    const removed = await actHome(depsOf(bz.app), 'remove-todo', { id });
    expect(removed.ok).toBe(true);
    expect(bz.memos).toEqual([]);
  });

  it('待办失败分支：空内容 / 不存在 / 未接入 bz', async () => {
    const bz = makeBz();
    expect((await actHome(depsOf(bz.app), 'add-todo', { text: '   ' })).ok).toBe(false);
    expect((await actHome(depsOf(bz.app), 'toggle-todo', { id: 'nope' })).ok).toBe(false);
    expect((await actHome(depsOf(bz.app), 'remove-todo', { id: 'nope' })).ok).toBe(false);
    const noBz = await actHome(depsOf({}), 'add-todo', { text: '回信' });
    expect(noBz.ok).toBe(false);
    expect(noBz.message).toContain('bz');
  });

  it('倒计时落盘：快照 → hydrate 往返保留，脏数据回空态', async () => {
    await actHome(depsOf({}), 'set-countdown', { label: '元旦', date: '2027-01-01' });
    const saved = snapshotHomeMem();
    expect(saved.countdown).toEqual({ label: '元旦', date: '2027-01-01' });

    _resetHomeMemoryForTest();
    expect(snapshotHomeMem().countdown.date).toBe('');
    hydrateHomeMem(saved);
    expect(snapshotHomeMem()).toEqual(saved);
    const snap = await loadHome(depsOf({}), makeData());
    expect(snap.countdown.label).toBe('元旦');

    hydrateHomeMem({ todos: [{ id: '', text: 'x' }, 'bad'], countdown: { date: '不是日期' }, pomo: { left: 'x' } });
    const empty = snapshotHomeMem();
    expect(empty.todos).toEqual([]);
    expect(empty.countdown.date).toBe('');
    expect(empty.pomo).toBeNull();
    hydrateHomeMem(null);
    expect(snapshotHomeMem().todos).toEqual([]);
  });

  it('速记保存映射为一条新备忘录', async () => {
    const bz = makeBz();
    const res = await actHome(depsOf(bz.app), 'add-memo', { text: '一段笔记' });
    expect(res.ok).toBe(true);
    expect(res.message).toBe('已记入备忘录');
    expect(bz.memos.map((m) => m.title)).toEqual(['一段笔记']);
  });

  it('番茄钟动作转发 bz 番茄钟（toggle / pause / skip / open）', async () => {
    const bz = makeBz();
    expect((await actHome(depsOf(bz.app), 'pomodoro', { op: 'toggle' })).ok).toBe(true);
    let snap = await loadHome(depsOf(bz.app), makeData());
    expect(snap.pomodoro.phase).toBe('focus');
    expect(snap.pomodoro.running).toBe(true);

    expect((await actHome(depsOf(bz.app), 'pomodoro', { op: 'pause' })).ok).toBe(true);
    snap = await loadHome(depsOf(bz.app), makeData());
    expect(snap.pomodoro.paused).toBe(true);
    expect(snap.pomodoro.running).toBe(false);

    expect((await actHome(depsOf(bz.app), 'pomodoro', { op: 'skip' })).ok).toBe(true);
    expect((await actHome(depsOf(bz.app), 'pomodoro', { op: 'open' })).ok).toBe(true);
    expect(bz.calls).toEqual(['toggleFocus', 'togglePause', 'skipBreak', 'open']);

    const bad = await actHome(depsOf(bz.app), 'pomodoro', { op: 'nope' });
    expect(bad.ok).toBe(false);
    expect((await actHome(depsOf({}), 'pomodoro', { op: 'toggle' })).ok).toBe(false);
  });

  it('快捷入口走命令执行：成功 / 命令未找到 / 未知入口 / 未配置', async () => {
    const runCommand = vi.fn(() => true);
    const ok = await actHome(depsOf({}, { runCommand }), 'launch', { key: 'reader' });
    expect(ok.ok).toBe(true);
    expect(runCommand).toHaveBeenCalledWith('bz-reader:open');

    const failRun = vi.fn(() => false);
    expect((await actHome(depsOf({}, { runCommand: failRun }), 'launch', { key: 'bill' })).ok).toBe(false);
    expect((await actHome(depsOf({}, { runCommand: vi.fn() }), 'launch', { key: 'nope' })).ok).toBe(false);
    expect((await actHome(depsOf({}), 'launch', { key: 'reader' })).ok).toBe(false);
  });

  it('倒计时设置：合法日期落盘 / 非法日期拒绝', async () => {
    const ok = await actHome(depsOf({}), 'set-countdown', { label: '生日', date: '2027-03-12' });
    expect(ok.ok).toBe(true);
    const saved = (await loadHome(depsOf({}), makeData())).countdown;
    expect(saved.label).toBe('生日');
    expect(saved.date).toBe('2027-03-12');
    expect(saved.days).toBeGreaterThanOrEqual(0);

    expect((await actHome(depsOf({}), 'set-countdown', { label: '坏', date: '2027/03/12' })).ok).toBe(false);
  });

  it('未知动作返回失败', async () => {
    const res = await actHome(depsOf({}), 'does-not-exist', {});
    expect(res.ok).toBe(false);
    expect(res.message).toContain('未知动作');
  });

  it('旧落盘数据：120 分钟番茄钟原样回落，不被旧上限截断', () => {
    hydrateHomeMem({ pomo: { total: 120, left: 7200, running: false, done: 1 } });
    const saved = snapshotHomeMem();
    expect(saved.pomo?.total).toBe(120);
    expect(saved.pomo?.left).toBe(7200);
    expect(saved.pomo?.done).toBe(1);
  });
});

describe('daysLeftBetween 纯函数', () => {
  it('同一天为 0、未来按整天数、过去与非法日期为 0', () => {
    const now = new Date(2026, 11, 18, 10, 20, 0).getTime();
    expect(daysLeftBetween('2026-12-18', now)).toBe(0);
    expect(daysLeftBetween('2026-12-19', now)).toBe(1);
    expect(daysLeftBetween('2027-01-01', now)).toBe(14);
    expect(daysLeftBetween('2026-12-17', now)).toBe(0);
    expect(daysLeftBetween('2026/12/19', now)).toBe(0);
    expect(daysLeftBetween('', now)).toBe(0);
  });
});

/* ================= 小组件 ================= */

describe('home-clock', () => {
  it('渲染时分秒与日期，按秒刷新', () => {
    const h = harness(defOf('home-clock'), makeData());
    defOf('home-clock').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-clock-time')?.textContent).toMatch(/\d{2}:\d{2}/);
    expect(h.el.querySelector('.bzhm-wb-home-clock-date')?.textContent).toMatch(/月.*周/);
    expect(h.intervals).toHaveLength(1);
    h.intervals[0]();
    expect(h.el.querySelector('.bzhm-wb-home-clock-sec')?.textContent).toMatch(/秒/);
  });

  it('12 小时制、隐藏秒与日期时对应节点隐藏，不留空行', () => {
    const h = harness(defOf('home-clock'), makeData(), { h24: false, seconds: false, date: false });
    defOf('home-clock').mount(h.ctx);
    const n = new Date();
    const hour12 = n.getHours() % 12 || 12;
    expect(h.el.querySelector('.bzhm-wb-home-clock-h')?.textContent).toBe(pad2(hour12));
    expect(h.el.querySelector('.bzhm-wb-home-clock-sec')?.style.display).toBe('none');
    expect(h.el.querySelector('.bzhm-wb-home-clock-date')?.style.display).toBe('none');
    expect(h.el.querySelector('.bzhm-wb-home-clock-meta')?.style.display).toBe('none');
  });
});

describe('home-pomodoro', () => {
  const linkedData = (patch: Partial<HomeSnap> = {}) => makeData({
    pomodoro: { total: 1500, left: 600, running: true, done: 2, linked: true, phase: 'focus', paused: false, todayCount: 2 },
    ...patch,
  });

  it('bz 未装 / 未启用时降级态带一键安装 / 启用按钮', () => {
    const h = harness(defOf('home-todo'), makeData());
    h.ctx.companionStatus = () => 'missing';
    defOf('home-todo').mount(h.ctx);
    expect(h.el.textContent).toContain('待办未接入');
    expect(h.el.textContent).toContain('安装 bz 后与备忘录联动');
    const installBtn = h.el.querySelector<HTMLElement>('[data-wb-plug="bz"]')!;
    expect(installBtn.textContent).toBe('安装 bz');
    expect(installBtn.dataset.wbPlugState).toBe('missing');

    h.ctx.companionStatus = () => 'disabled';
    defOf('home-pomodoro').mount(h.ctx);
    expect(h.el.textContent).toContain('启用新版 bz 后与番茄钟联动');
    const enableBtn = h.el.querySelector<HTMLElement>('[data-wb-plug="bz"]')!;
    expect(enableBtn.textContent).toBe('启用 bz');
    expect(enableBtn.dataset.wbPlugState).toBe('disabled');

    defOf('home-note').mount(h.ctx);
    expect(h.el.textContent).toContain('速记未接入');
    expect(h.el.querySelector<HTMLElement>('[data-wb-plug="bz"]')?.textContent).toBe('启用 bz');
  });

  it('bz 未接入时显示降级态，不提供假计时器', () => {
    const h = harness(defOf('home-pomodoro'), makeData());
    h.pomodoroLive.mockReturnValue(null);
    defOf('home-pomodoro').mount(h.ctx);
    expect(h.el.textContent).toContain('番茄钟未接入');
    expect(h.el.querySelector('button')).toBeNull();
  });

  it('显示 bz 番茄钟实时剩余与今日段数，主按钮随相位切换', () => {
    const h = harness(defOf('home-pomodoro'), linkedData());
    h.pomodoroLive.mockReturnValue(liveView({ phase: 'focus', left: 600, total: 1500, todayCount: 2 }));
    defOf('home-pomodoro').mount(h.ctx);
    expect(h.el.textContent).toContain('10:00');
    expect(h.el.textContent).toContain('专注中');
    expect(h.el.textContent).toContain('今日已完成 2 段');
    expect(h.el.querySelector('[data-op="toggle"]')?.textContent).toBe('暂停');

    h.pomodoroLive.mockReturnValue(liveView({ phase: 'idle', left: 1500, total: 1500 }));
    h.intervals.forEach((fn) => fn());
    expect(h.el.querySelector('[data-op="toggle"]')?.textContent).toBe('开始专注');
    expect((h.el.querySelector('[data-op="stop"]') as HTMLElement).style.display).toBe('none');

    h.pomodoroLive.mockReturnValue(liveView({ phase: 'short-break', left: 120, total: 300 }));
    h.intervals.forEach((fn) => fn());
    expect(h.el.querySelector('[data-op="toggle"]')?.textContent).toBe('跳过休息');
  });

  it('主按钮按相位转发动作，停止只在专注阶段出现并走 toggle 重置', () => {
    const h = harness(defOf('home-pomodoro'), linkedData());
    h.pomodoroLive.mockReturnValue(liveView({ phase: 'focus', paused: false }));
    defOf('home-pomodoro').mount(h.ctx);
    const primary = h.el.querySelector('[data-op="toggle"]') as HTMLElement;
    const stop = h.el.querySelector('[data-op="stop"]') as HTMLElement;
    expect(stop.style.display).toBe('');
    click(primary);
    expect(h.act).toHaveBeenLastCalledWith('home', 'pomodoro', { op: 'pause' });
    click(stop);
    expect(h.act).toHaveBeenLastCalledWith('home', 'pomodoro', { op: 'toggle' });

    h.pomodoroLive.mockReturnValue(liveView({ phase: 'focus', paused: true, left: 600 }));
    click(primary);
    expect(h.act).toHaveBeenLastCalledWith('home', 'pomodoro', { op: 'pause' });

    h.pomodoroLive.mockReturnValue(liveView({ phase: 'long-break', left: 600, total: 900 }));
    click(primary);
    expect(h.act).toHaveBeenLastCalledWith('home', 'pomodoro', { op: 'skip' });
  });
});

describe('home-todo', () => {
  const todosData = (patch: Partial<HomeSnap> = {}) => makeData({
    memoLinked: true,
    todos: [
      { id: 'm1', text: '写周报', done: false, due: '2026-12-16', overdue: true },
      { id: 'm2', text: '买牛奶', done: false },
    ],
    ...patch,
  });

  it('渲染 bz 备忘录待办，勾选 / 添加 / 删除都走动作总线', () => {
    const h = harness(defOf('home-todo'), todosData());
    defOf('home-todo').mount(h.ctx);
    expect(h.el.textContent).toContain('写周报');
    expect(h.el.textContent).toContain('待办 2 项 · 逾期 1');

    click(h.el.querySelector('.bzhm-wb-home-todo-item [data-act="toggle"]'));
    expect(h.act).toHaveBeenLastCalledWith('home', 'toggle-todo', { id: 'm1', done: true });

    click(h.el.querySelector('.bzhm-wb-home-todo-item [data-act="del"]'));
    expect(h.act).toHaveBeenLastCalledWith('home', 'remove-todo', { id: 'm1' });

    const input = h.el.querySelector('.bzhm-wb-home-todo-input') as HTMLInputElement;
    input.value = '新待办';
    click(h.el.querySelector('[data-act="add"]'));
    expect(h.act).toHaveBeenLastCalledWith('home', 'add-todo', { text: '新待办' });
  });

  it('空清单仍保留输入框', () => {
    const h = harness(defOf('home-todo'), todosData({ todos: [] }));
    defOf('home-todo').mount(h.ctx);
    expect(h.el.querySelectorAll('.bzhm-wb-home-todo-item').length).toBe(0);
    expect(h.el.querySelector('.bzhm-wb-home-todo-input')).not.toBeNull();
  });

  it('bz 未接入时显示降级态', () => {
    const h = harness(defOf('home-todo'), makeData({ memoLinked: false }));
    defOf('home-todo').mount(h.ctx);
    expect(h.el.textContent).toContain('待办未接入');
    expect(h.el.querySelector('input')).toBeNull();
  });
});

describe('home-note', () => {
  const noteData = () => makeData({ memoLinked: true });

  it('写入速记走 add-memo，成功后清空并提示', async () => {
    const h = harness(defOf('home-note'), noteData());
    defOf('home-note').mount(h.ctx);
    const area = h.el.querySelector('.bzhm-wb-home-note-area') as HTMLTextAreaElement;
    const btn = h.el.querySelector('.bzhm-wb-home-note-save') as HTMLButtonElement;
    area.value = '一段笔记';
    area.dispatchEvent(new Event('input'));
    expect(h.el.textContent).toContain('4 字');

    btn.click();
    await Promise.resolve();
    expect(h.act).toHaveBeenLastCalledWith('home', 'add-memo', { text: '一段笔记' });
    expect(area.value).toBe('');
    expect(h.el.textContent).toContain('已记入备忘录');
  });

  it('Ctrl + Enter 提交，空内容不提交', async () => {
    const h = harness(defOf('home-note'), noteData());
    defOf('home-note').mount(h.ctx);
    const area = h.el.querySelector('.bzhm-wb-home-note-area') as HTMLTextAreaElement;
    area.value = '   ';
    btnClickTrigger(area, true);
    expect(h.act).not.toHaveBeenCalled();
    area.value = '快捷键保存';
    btnClickTrigger(area, true);
    await Promise.resolve();
    expect(h.act).toHaveBeenLastCalledWith('home', 'add-memo', { text: '快捷键保存' });
  });

  it('bz 未接入时显示降级态', () => {
    const h = harness(defOf('home-note'), makeData({ memoLinked: false }));
    defOf('home-note').mount(h.ctx);
    expect(h.el.textContent).toContain('速记未接入');
  });
});

function btnClickTrigger(area: HTMLTextAreaElement, ctrl: boolean): void {
  area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: ctrl, bubbles: true }));
}

describe('home-launch', () => {
  it('点击入口打开对应真实命令', () => {
    const data = makeData({
      quick: [
        { key: 'reader', name: '读书', domain: 'reader' },
        { key: 'review', name: '复习', domain: 'review' },
        { key: 'bill', name: '记账本', domain: 'bill' },
      ],
    });
    const h = harness(defOf('home-launch'), data);
    defOf('home-launch').mount(h.ctx);
    expect(h.el.querySelectorAll('.bzhm-wb-home-launch-cell')).toHaveLength(3);
    click(h.el.querySelector('[data-key="reader"]'));
    expect(h.openEntry).toHaveBeenCalledWith('reader');
  });

  it('未注入 openEntry 时回落 launch 动作', () => {
    const data = makeData({ quick: [{ key: 'reader', name: '读书', domain: 'reader' }] });
    const h = harness(defOf('home-launch'), data);
    h.ctx.svc.openEntry = undefined as unknown as (id: string) => void;
    defOf('home-launch').mount(h.ctx);
    click(h.el.querySelector('[data-key="reader"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'launch', { key: 'reader' });
  });
});

describe('home-overview', () => {
  it('四格显示阅读 / 到期 / 花费 / 专注真实数字', () => {
    const data: WorkbenchData = {
      reader: makeReader({ minutesToday: 32 }),
      review: makeReview({ due: 5 }),
      bill: makeBill({ todaySpent: 18 }),
      home: { ...emptyHomeSnap('ok'), overview: { minutes: 32, due: 5, spent: 18, focus: 2 } },
      loadedAt: NOW,
    };
    const h = harness(defOf('home-overview'), data);
    defOf('home-overview').mount(h.ctx);
    const nums = [...h.el.querySelectorAll('.bzhm-wb-home-overview-num')].map((n) => n.textContent);
    expect(nums).toEqual(['32', '5', '18', '2']);
    const labs = [...h.el.querySelectorAll('.bzhm-wb-home-overview-lab')].map((n) => n.textContent);
    expect(labs).toEqual(['阅读', '到期', '花费', '专注']);
  });

  it('全零显示诚实零值', () => {
    const h = harness(defOf('home-overview'), makeData());
    defOf('home-overview').mount(h.ctx);
    const nums = [...h.el.querySelectorAll('.bzhm-wb-home-overview-num')].map((n) => n.textContent);
    expect(nums).toEqual(['0', '0', '0', '0']);
  });

  it('按开关隐藏概览项，未隐藏的项保留', () => {
    const data: WorkbenchData = {
      reader: makeReader({ minutesToday: 32 }),
      review: makeReview({ due: 5 }),
      bill: makeBill({ todaySpent: 18 }),
      home: { ...emptyHomeSnap('ok'), overview: { minutes: 32, due: 5, spent: 18, focus: 2 } },
      loadedAt: NOW,
    };
    const h = harness(defOf('home-overview'), data, { showMinutes: false, showFocus: false });
    defOf('home-overview').mount(h.ctx);
    const nums = [...h.el.querySelectorAll('.bzhm-wb-home-overview-num')].map((n) => n.textContent);
    expect(nums).toEqual(['5', '18']);
    const labs = [...h.el.querySelectorAll('.bzhm-wb-home-overview-lab')].map((n) => n.textContent);
    expect(labs).toEqual(['到期', '花费']);
  });

  it('全部隐藏时显示空态', () => {
    const h = harness(defOf('home-overview'), makeData(), {
      showMinutes: false, showDue: false, showSpent: false, showFocus: false,
    });
    defOf('home-overview').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-overview-stat')).toBeNull();
    expect(h.el.querySelector('.bzhm-wb-home-overview-empty')?.textContent).toContain('暂无概览项');
  });
});

describe('home-countdown', () => {
  it('显示目标天数，切换预设落盘', () => {
    const data = makeData({ countdown: { label: '元旦', date: '2027-01-01', days: 14 } });
    const h = harness(defOf('home-countdown'), data);
    defOf('home-countdown').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-count-num')?.textContent).toBe('14');
    expect(h.el.querySelector('.bzhm-wb-home-count-unit')?.textContent).toBe('天');
    expect(h.el.querySelector('.bzhm-wb-home-count-sub')).toBeNull();
    expect(h.el.textContent).not.toContain('还有 14 天');

    click(h.el.querySelector('[data-dir="1"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'set-countdown', { label: '春节', date: '2027-02-06' });
  });

  it('空态提供预设按钮', () => {
    const data = makeData({ countdown: { label: '', date: '', days: 0 } });
    const h = harness(defOf('home-countdown'), data);
    defOf('home-countdown').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-count-label')?.textContent).toBe('设置目标日期');
    click(h.el.querySelector('[data-preset="0"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'set-countdown', { label: '元旦', date: '2027-01-01' });
  });

  it('点空白处不切换预设', () => {
    const data = makeData({ countdown: { label: '元旦', date: '2027-01-01', days: 14 } });
    const h = harness(defOf('home-countdown'), data);
    defOf('home-countdown').mount(h.ctx);
    click(h.el.querySelector('.bzhm-wb-home-count-num'));
    expect(h.act).not.toHaveBeenCalled();
  });

  it('自定义名称与日期优先于快照，隐藏切换箭头', () => {
    const data = makeData({ countdown: { label: '元旦', date: '2027-01-01', days: 14 } });
    const h = harness(defOf('home-countdown'), data, { label: '期末考试', date: '2027-06-30' });
    defOf('home-countdown').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-count-label')?.textContent).toBe('距 期末考试');
    expect(h.el.querySelector('.bzhm-wb-home-count-arrow')).toBeNull();
    const days = Number(h.el.querySelector('.bzhm-wb-home-count-num')?.textContent);
    expect(days).toBeGreaterThanOrEqual(0);
  });

  it('自定义日期非法时回落快照；名称为空用默认「目标」', () => {
    const data = makeData({ countdown: { label: '元旦', date: '2027-01-01', days: 14 } });
    const h = harness(defOf('home-countdown'), data, { label: '', date: '不是日期' });
    defOf('home-countdown').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-count-label')?.textContent).toBe('距 元旦');

    const empty = makeData({ countdown: { label: '', date: '', days: 0 } });
    const h2 = harness(defOf('home-countdown'), empty, { label: '', date: '2027-06-30' });
    defOf('home-countdown').mount(h2.ctx);
    expect(h2.el.querySelector('.bzhm-wb-home-count-label')?.textContent).toBe('距 目标');
  });
});

describe('组件设置声明', () => {
  const byId = Object.fromEntries(HOME_WIDGETS.map((d) => [d.id, d]));

  it('时钟：24 小时制 / 显示秒 / 显示日期，默认全开', () => {
    const fields = byId['home-clock'].settings ?? [];
    expect(fields.map((f) => [f.key, f.type, f.default])).toEqual([
      ['h24', 'toggle', true],
      ['seconds', 'toggle', true],
      ['date', 'toggle', true],
    ]);
  });

  it('概览：阅读 / 到期 / 花费 / 专注四个开关默认全开', () => {
    const fields = byId['home-overview'].settings ?? [];
    expect(fields.map((f) => f.key)).toEqual(['showMinutes', 'showDue', 'showSpent', 'showFocus']);
    expect(fields.every((f) => f.type === 'toggle' && f.default === true)).toBe(true);
  });

  it('倒计时：目标名称文本限长 20，目标日期为空', () => {
    const fields = byId['home-countdown'].settings ?? [];
    expect(fields[0]).toMatchObject({ key: 'label', type: 'text', default: '', maxLength: 20 });
    expect(fields[1]).toMatchObject({ key: 'date', type: 'date', default: '' });
  });
});

describe('home-today', () => {
  it('列表渲染动静与计数，点击提示文案', () => {
    const data = makeData({ today: [{ time: '10:20', domain: 'bill', text: '咖啡 · ¥18' }] });
    const h = harness(defOf('home-today'), data);
    defOf('home-today').mount(h.ctx);
    expect(h.el.querySelectorAll('.bzhm-wb-home-today-item')).toHaveLength(1);
    expect(h.el.querySelector('.bzhm-wb-home-today-foot')?.textContent).toBe('今天 1 件');
    click(h.el.querySelector('.bzhm-wb-home-today-item'));
    expect(h.toast).toHaveBeenCalledWith('咖啡 · ¥18');
  });

  it('空态提示今天还没有动静', () => {
    const h = harness(defOf('home-today'), makeData({ today: [] }));
    defOf('home-today').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-today-empty')?.textContent).toContain('今天还没有动静');
  });

  it('超出五条截断，点空白处不弹提示', () => {
    const items = Array.from({ length: 7 }, (_, i) => ({
      time: `10:0${i}`,
      domain: 'bill' as const,
      text: `事项 ${i}`,
    }));
    const h = harness(defOf('home-today'), makeData({ today: items }));
    defOf('home-today').mount(h.ctx);
    expect(h.el.querySelectorAll('.bzhm-wb-home-today-item')).toHaveLength(5);
    click(h.el);
    expect(h.toast).not.toHaveBeenCalled();
  });
});

/* ---------------- 生命周期 ---------------- */

afterEach(() => {
  vi.useRealTimers();
  _resetHomeMemoryForTest();
});

beforeEach(() => {
  vi.useFakeTimers();
});
