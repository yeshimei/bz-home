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
  ProviderDeps,
  ReaderSnap,
  ReviewSnap,
  WidgetContext,
  WorkbenchData,
  WorkbenchWidgetDef,
} from '../src/workbench/types';
import {
  actHome,
  emptyHomeSnap,
  loadHome,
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

function fakeApp(files: Record<string, string> = {}) {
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
    plugins: { manifests: {}, plugins: {} },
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

interface Harness {
  ctx: WidgetContext;
  el: HTMLElement;
  act: ReturnType<typeof vi.fn>;
  openEntry: ReturnType<typeof vi.fn>;
  toast: ReturnType<typeof vi.fn>;
  log: ReturnType<typeof vi.fn>;
  rerender: ReturnType<typeof vi.fn>;
  intervals: Array<() => void>;
  cleanups: Array<() => void>;
}

function harness(def: WorkbenchWidgetDef, data: WorkbenchData): Harness {
  const el = document.createElement('div');
  el.className = 'bzhm-wb-bd';
  const act = vi.fn(async () => ({ ok: true }));
  const openEntry = vi.fn();
  const toast = vi.fn();
  const log = vi.fn();
  const rerender = vi.fn();
  const intervals: Array<() => void> = [];
  const cleanups: Array<() => void> = [];
  const ctx: WidgetContext = {
    el,
    card: document.createElement('div'),
    item: { iid: 'w1', id: def.id, w: def.w, h: def.h },
    def,
    data,
    svc: { act, openEntry, toast, log, refresh: vi.fn() },
    esc: escapeHtml,
    interval: (fn) => intervals.push(fn),
    onCleanup: (fn) => cleanups.push(fn),
    rerender,
  };
  return { ctx, el, act, openEntry, toast, log, rerender, intervals, cleanups };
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

  it('汇总三域真实数字与今日动静', async () => {
    const pomoJson = JSON.stringify({
      state: { phase: 'focus', remaining: 1200, paused: false, cycleFocusCount: 3 },
      history: [{ ts: NOW, duration: 1_500_000, task: '写文档' }],
    });
    const base = {
      reader: makeReader({ minutesToday: 32 }),
      review: makeReview({ due: 5, reviewedToday: 6 }),
      bill: makeBill({
        todaySpent: 18,
        recent: [{ id: 'b1', merchant: '咖啡', cat: '饮食', amount: -18, time: '10:20', at: NOW }],
      }),
    };
    const snap = await loadHome(depsOf(fakeApp({ '.obsidian/plugins/bz/storage/pomodoro.json': pomoJson })), base);

    expect(snap.overview).toEqual({ minutes: 32, due: 5, spent: 18, focus: 1 });
    expect(snap.pomodoro).toEqual({ total: 25, left: 1200, running: true, done: 3 });
    expect(snap.today.length).toBeGreaterThanOrEqual(2);
    expect(snap.today.some((it) => it.text.includes('写文档'))).toBe(true);
    expect(snap.today.some((it) => it.text.includes('咖啡'))).toBe(true);
    expect(snap.diary).toEqual({ written: false, words: 0 });
    expect(snap.quick.map((q) => q.key)).toEqual(['reader', 'review', 'bill']);
  });

  it('app 缺适配器时回落零值，不抛错', async () => {
    const snap = await loadHome(depsOf({}), makeData());
    expect(snap.overview).toEqual({ minutes: 0, due: 0, spent: 0, focus: 0 });
    expect(snap.today).toEqual([]);
    expect(snap.pomodoro).toEqual({ total: 25, left: 1500, running: false, done: 0 });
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
    expect(snap.pomodoro).toEqual({ total: 25, left: 1500, running: false, done: 0 });
    expect(snap.overview.focus).toBe(0);
  });

  it('今日汇总抛错时回落空数组', async () => {
    const snap = await loadHome(depsOf({}), {} as never);
    expect(snap.today).toEqual([]);
  });

  it('会话记忆里的待办与速记随 loadHome 带回', async () => {
    await actHome(depsOf({}), 'add-todo', { text: '买牛奶' });
    await actHome(depsOf({}), 'save-note', { text: '记一下' });
    const snap = await loadHome(depsOf({}), makeData());
    expect(snap.todos).toEqual([{ id: expect.any(String), text: '买牛奶', done: false }]);
    expect(snap.note).toBe('记一下');
  });
});

describe('actHome', () => {
  beforeEach(() => _resetHomeMemoryForTest());

  it('添加 / 勾选 / 删除待办', async () => {
    const added = await actHome(depsOf({}), 'add-todo', { text: '回信' });
    expect(added.ok).toBe(true);
    const list = (await loadHome(depsOf({}), makeData())).todos;
    const id = list[0].id;

    const toggled = await actHome(depsOf({}), 'toggle-todo', { id });
    expect(toggled.ok).toBe(true);
    expect((await loadHome(depsOf({}), makeData())).todos[0].done).toBe(true);

    const removed = await actHome(depsOf({}), 'remove-todo', { id });
    expect(removed.ok).toBe(true);
    expect((await loadHome(depsOf({}), makeData())).todos).toEqual([]);
  });

  it('待办失败分支：空内容 / 不存在 / 重复删除', async () => {
    expect((await actHome(depsOf({}), 'add-todo', { text: '   ' })).ok).toBe(false);
    expect((await actHome(depsOf({}), 'toggle-todo', { id: 'nope' })).ok).toBe(false);
    expect((await actHome(depsOf({}), 'remove-todo', { id: 'nope' })).ok).toBe(false);
  });

  it('首页记忆落盘：快照 → hydrate 往返保留待办 / 速记 / 倒计时 / 番茄钟，脏数据回空态', async () => {
    await actHome(depsOf({}), 'add-todo', { text: '回信' });
    await actHome(depsOf({}), 'save-note', { text: '一段笔记' });
    await actHome(depsOf({}), 'set-countdown', { label: '元旦', date: '2027-01-01' });
    await actHome(depsOf({}), 'pomodoro-start');
    const saved = snapshotHomeMem();
    expect(saved.todos.map((t) => t.text)).toEqual(['回信']);
    expect(saved.note).toBe('一段笔记');
    expect(saved.countdown).toEqual({ label: '元旦', date: '2027-01-01' });
    expect(saved.pomo?.running).toBe(true);

    // 模拟插件重启：清空内存后从副本 data 恢复
    _resetHomeMemoryForTest();
    expect(snapshotHomeMem().todos).toEqual([]);
    hydrateHomeMem(saved);
    expect(snapshotHomeMem()).toEqual(saved);
    const snap = await loadHome(depsOf({}), makeData());
    expect(snap.todos[0].text).toBe('回信');
    expect(snap.countdown.label).toBe('元旦');
    expect(snap.note).toBe('一段笔记');

    hydrateHomeMem({ todos: [{ id: '', text: 'x' }, 'bad'], countdown: { date: '不是日期' }, pomo: { left: 'x' } });
    const empty = snapshotHomeMem();
    expect(empty.todos).toEqual([]);
    expect(empty.countdown.date).toBe('');
    expect(empty.pomo).toBeNull();
    hydrateHomeMem(null);
    expect(snapshotHomeMem().todos).toEqual([]);
  });

  it('速记保存', async () => {
    const res = await actHome(depsOf({}), 'save-note', { text: '一段笔记' });
    expect(res.ok).toBe(true);
    expect((await loadHome(depsOf({}), makeData())).note).toBe('一段笔记');
  });

  it('番茄钟开始 / 暂停 / 重置 / 完成', async () => {
    const started = await actHome(depsOf({}), 'pomodoro-start');
    expect(started.ok).toBe(true);
    expect((await loadHome(depsOf({}), makeData())).pomodoro.running).toBe(true);

    const paused = await actHome(depsOf({}), 'pomodoro-pause');
    expect(paused.ok).toBe(true);
    expect((await loadHome(depsOf({}), makeData())).pomodoro.running).toBe(false);

    await actHome(depsOf({}), 'pomodoro-start');
    const reset = await actHome(depsOf({}), 'pomodoro-reset');
    expect(reset.ok).toBe(true);
    const afterReset = (await loadHome(depsOf({}), makeData())).pomodoro;
    expect(afterReset.left).toBe(1500);
    expect(afterReset.running).toBe(false);

    const done = await actHome(depsOf({}), 'pomodoro-done');
    expect(done.ok).toBe(true);
    expect((await loadHome(depsOf({}), makeData())).pomodoro.done).toBe(1);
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
});

describe('home-pomodoro', () => {
  it('开始后随秒递减，重置回到 25:00', () => {
    const data = makeData({ pomodoro: { total: 25, left: 1500, running: false, done: 2 } });
    const h = harness(defOf('home-pomodoro'), data);
    defOf('home-pomodoro').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-pomo-time')?.textContent).toBe('25:00');

    click(h.el.querySelector('[data-act="toggle"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'pomodoro-start');
    h.intervals[0]();
    expect(h.el.querySelector('.bzhm-wb-home-pomo-time')?.textContent).toBe('24:59');

    click(h.el.querySelector('[data-act="reset"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'pomodoro-reset');
    expect(h.el.querySelector('.bzhm-wb-home-pomo-time')?.textContent).toBe('25:00');
  });

  it('走完一段记一次完成', () => {
    const data = makeData({ pomodoro: { total: 25, left: 1, running: true, done: 2 } });
    const h = harness(defOf('home-pomodoro'), data);
    defOf('home-pomodoro').mount(h.ctx);
    h.intervals[0]();
    expect(h.act).toHaveBeenCalledWith('home', 'pomodoro-done');
    expect(h.el.querySelector('.bzhm-wb-home-pomo-done')?.textContent).toBe('今日已完成 3 段');
  });
});

describe('home-todo', () => {
  it('渲染清单、勾选、添加、删除都走动作总线', () => {
    const data = makeData({
      todos: [
        { id: 't1', text: '买牛奶', done: false },
        { id: 't2', text: '回信', done: true },
      ],
    });
    const h = harness(defOf('home-todo'), data);
    defOf('home-todo').mount(h.ctx);
    expect(h.el.querySelectorAll('.bzhm-wb-home-todo-item')).toHaveLength(2);

    click(h.el.querySelector('[data-id="t1"] [data-act="toggle"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'toggle-todo', { id: 't1' });

    const input = h.el.querySelector('.bzhm-wb-home-todo-input') as HTMLInputElement;
    input.value = '新事项';
    click(h.el.querySelector('[data-act="add"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'add-todo', { text: '新事项' });

    input.value = '回车事项';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(h.act).toHaveBeenCalledWith('home', 'add-todo', { text: '回车事项' });

    click(h.el.querySelector('[data-id="t2"] [data-act="del"]'));
    expect(h.act).toHaveBeenCalledWith('home', 'remove-todo', { id: 't2' });
  });

  it('空清单不渲染条目', () => {
    const h = harness(defOf('home-todo'), makeData({ todos: [] }));
    defOf('home-todo').mount(h.ctx);
    expect(h.el.querySelectorAll('.bzhm-wb-home-todo-item')).toHaveLength(0);
  });
});

describe('home-note', () => {
  it('回显速记、统计字数，防抖与失焦保存', () => {
    const data = makeData({ note: '记一下' });
    const h = harness(defOf('home-note'), data);
    defOf('home-note').mount(h.ctx);
    const area = h.el.querySelector('.bzhm-wb-home-note-area') as HTMLTextAreaElement;
    expect(area.value).toBe('记一下');

    area.value = '补充';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    expect(h.el.querySelector('.bzhm-wb-home-note-words')?.textContent).toBe('2 字');

    // 清理时仍有待保存防抖：定时器被清掉，防抖保存不再触发
    h.cleanups[0]();
    vi.advanceTimersByTime(400);
    expect(h.act).not.toHaveBeenCalledWith('home', 'save-note', { text: '补充' });

    area.dispatchEvent(new Event('blur', { bubbles: true }));
    expect(h.act).toHaveBeenCalledWith('home', 'save-note', { text: '补充' });
    expect(h.act).toHaveBeenCalledTimes(1);
  });
});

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
  });

  it('全零显示诚实零值', () => {
    const h = harness(defOf('home-overview'), makeData());
    defOf('home-overview').mount(h.ctx);
    const nums = [...h.el.querySelectorAll('.bzhm-wb-home-overview-num')].map((n) => n.textContent);
    expect(nums).toEqual(['0', '0', '0', '0']);
  });
});

describe('home-countdown', () => {
  it('显示目标天数，切换预设落盘', () => {
    const data = makeData({ countdown: { label: '元旦', date: '2027-01-01', days: 14 } });
    const h = harness(defOf('home-countdown'), data);
    defOf('home-countdown').mount(h.ctx);
    expect(h.el.querySelector('.bzhm-wb-home-count-num')?.textContent).toBe('14');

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
