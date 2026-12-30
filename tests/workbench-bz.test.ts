import { describe, expect, it, vi } from 'vitest';
import {
  actBz,
  buildDiary,
  diaryDateFromName,
  emptyBzSnap,
  loadBz,
  parseBelongings,
  parseCinema,
  parseCinemaNotes,
  parseClipbook,
  parseFavorites,
  parseKnowledge,
  parseMemoEntries,
} from '../src/workbench/provider-bz';
import { BZ_WIDGETS } from '../src/workbench/widgets-bz';
import type {
  ProviderDeps,
  BzSnap,
  WidgetContext,
  WorkbenchData,
  WorkbenchWidgetDef,
  WorkbenchServices,
} from '../src/workbench/types';

const NOW = new Date(2026, 11, 24, 10, 0, 0).getTime();

/* ---------------- 造 app / deps ---------------- */

interface MockApp {
  plugins: {
    plugins: Record<string, unknown>;
    manifests: Record<string, unknown>;
  };
  vault: {
    configDir: string;
    adapter: {
      exists: (p: string) => Promise<boolean>;
      read: (p: string) => Promise<string>;
    };
    getMarkdownFiles?: () => Array<{ path: string }>;
    cachedRead?: (f: { path: string }) => Promise<string>;
  };
  commands: { executeCommandById: ReturnType<typeof vi.fn> };
}

function makeApp(files: Record<string, string> = {}, installed = false, mdFiles: Array<{ path: string }> = []): MockApp {
  return {
    plugins: {
      plugins: installed ? { bz: {} } : {},
      manifests: {},
    },
    vault: {
      configDir: '.obsidian',
      adapter: {
        exists: async (p) => Object.prototype.hasOwnProperty.call(files, p),
        read: async (p) => files[p],
      },
      getMarkdownFiles: () => mdFiles,
      cachedRead: async (f) => files[f.path] ?? '',
    },
    commands: { executeCommandById: vi.fn(() => true) },
  };
}

function makeDeps(app: MockApp, opts: { runCommand?: ReturnType<typeof vi.fn> } = {}): ProviderDeps {
  return {
    app,
    runCommand: opts.runCommand ?? vi.fn(() => true),
    now: () => NOW,
  };
}

/* ---------------- provider 纯函数 ---------------- */

describe('parseMemoEntries', () => {
  it('区分未完成 / 逾期 / 今日到期 / 今日完成，脏字段归零', () => {
    const list = [
      { id: 'm1', title: '逾期事项', scene: '代码', priority: 'minor', created: '2026-12-20 09:00:00', completed: null, due: '2026-12-20 18:00:00' },
      { id: 'm2', title: '今日到期', scene: '学习', priority: 'minor', created: '2026-12-24 08:00:00', completed: null, due: '2026-12-24 18:00:00' },
      { id: 'm3', title: '未来到期', scene: '学习', priority: 'minor', created: '2026-12-23 08:00:00', completed: null, due: '2026-12-26 10:00:00' },
      { id: 'm4', title: '今天已完成', scene: '代码', priority: 'minor', created: '2026-12-24 07:00:00', completed: '2026-12-24 08:30:00', due: null },
      { id: 'm5', title: '早先完成', scene: '代码', priority: 'minor', created: '2026-12-01 07:00:00', completed: '2026-12-02 08:30:00', due: null },
      { id: 'bad', title: null, scene: null, priority: null, created: null, completed: null, due: null },
    ];
    const snap = parseMemoEntries(list, NOW);
    expect(snap.total).toBe(6);
    expect(snap.open).toBe(3);
    expect(snap.overdue).toBe(1);
    expect(snap.dueToday).toBe(1);
    expect(snap.doneToday).toBe(1);
    expect(snap.items).toHaveLength(3);
    expect(snap.items[0].title).toBeTruthy();
    expect(snap.items.every((x) => x.id));
  });

  it('空数组 / 非数组给零值', () => {
    expect(parseMemoEntries([], NOW)).toEqual({ open: 0, total: 0, overdue: 0, dueToday: 0, doneToday: 0, items: [] });
    expect(parseMemoEntries(undefined as unknown as Record<string, unknown>[], NOW).total).toBe(0);
  });
});

describe('parseFavorites', () => {
  it('排除归档，置顶优先，计数与最近列表', () => {
    const list = [
      { type: 'GitHub', title: '甲', url: 'u1', pinned: false, created: '2026-12-20 09:00:00', id: '1' },
      { type: '链接', title: '乙', url: 'u2', pinned: true, created: '2026-12-21 09:00:00', id: '2' },
      { type: 'GitHub', title: '归档项', url: 'u3', pinned: false, created: '2026-12-19 09:00:00', id: '3', archived: true },
    ];
    const snap = parseFavorites(list);
    expect(snap.total).toBe(2);
    expect(snap.pinned).toBe(1);
    expect(snap.recent).toHaveLength(2);
    expect(snap.recent[0].title).toBe('乙');
  });

  it('空数组给零值', () => {
    expect(parseFavorites([])).toEqual({ total: 0, pinned: 0, recent: [] });
  });
});

describe('parseClipbook', () => {
  it('本周 / 累计篇数与时长，最近一篇', () => {
    const today = NOW;
    const weekAgo = NOW - 3 * 86_400_000;
    const root = {
      readLog: [
        { key: 'url:a', title: '今日文章一', src: '源', minutes: 5, ts: today },
        { key: 'url:a', title: '今日文章一', src: '源', minutes: 7, ts: today },
        { key: 'url:b', title: '本周文章二', src: '源', minutes: 3, ts: weekAgo },
        { key: 'url:c', title: '上周文章', src: '源', minutes: 4, ts: NOW - 10 * 86_400_000 },
      ],
    };
    const snap = parseClipbook(root, NOW);
    expect(snap.readTotal).toBe(3);
    expect(snap.readThisWeek).toBe(2);
    expect(snap.secondsTotal).toBe((12 + 3 + 4) * 60);
    expect(snap.recent[0].title).toBe('今日文章一');
  });

  it('坏结构给零值不抛错', () => {
    expect(parseClipbook(null, NOW)).toEqual({ readThisWeek: 0, readTotal: 0, secondsTotal: 0, recent: [] });
  });
});

describe('parseBelongings', () => {
  it('在库计数 / 估值 / 分类聚合，排除已丢弃转卖', () => {
    const root = {
      items: {
        i1: { id: 'i1', name: '相机', category: '数码', purchase_price: 1000, purchase_date: '2026-01-01', current_status: '使用中', created_date: '2026-01-01', last_updated: '2026-01-02' },
        i2: { id: 'i2', name: '镜头', category: '数码', purchase_price: 500, purchase_date: '2026-01-02', current_status: '闲置', created_date: '2026-01-02', last_updated: '2026-01-03' },
        i3: { id: 'i3', name: '旧机', category: '数码', purchase_price: 200, purchase_date: '2025-01-01', current_status: '已丢弃', created_date: '2025-01-01', last_updated: '2025-01-02' },
      },
    };
    const snap = parseBelongings(root);
    expect(snap.total).toBe(2);
    expect(snap.value).toBe(1500);
    expect(snap.categories[0]).toMatchObject({ name: '数码', count: 2, value: 1500 });
    expect(snap.recent).toHaveLength(2);
  });

  it('坏结构给零值', () => {
    expect(parseBelongings(null)).toEqual({ total: 0, value: 0, recent: [], categories: [] });
  });
});

describe('parseCinema', () => {
  it('想看 / 在看 / 看过计数（watched 归为看过）', () => {
    const root = {
      rows: [
        { sid: '1', name: '片甲', stars: null, at: '2026-12-20', group: 'want' },
        { sid: '2', name: '片乙', stars: 4, at: '2026-12-18', group: 'doing' },
        { sid: '3', name: '片丙', stars: 5, at: '2026-12-10', group: 'watched' },
      ],
    };
    const snap = parseCinema(root);
    expect(snap.want).toBe(1);
    expect(snap.doing).toBe(1);
    expect(snap.done).toBe(1);
    expect(snap.recent).toHaveLength(3);
  });
});

describe('parseKnowledge', () => {
  it('待整理 / 已归档 / 总数', () => {
    const list = [
      { id: 'k1', title: '未整理一', uploader: 'UP', status: 'pending', created: '2026-12-20 09:00:00' },
      { id: 'k2', title: '未整理二', uploader: 'UP', status: 'success', created: '2026-12-21 09:00:00' },
      { id: 'k3', title: '已归档', uploader: 'UP', status: 'success', created: '2026-12-19 09:00:00', archived: true },
    ];
    const snap = parseKnowledge(list);
    expect(snap.pending).toBe(2);
    expect(snap.done).toBe(1);
    expect(snap.total).toBe(3);
    expect(snap.recent).toHaveLength(3);
  });
});

describe('日记解析', () => {
  it('文件名解析 YYMMDDHHMM 与 legacy 日期', () => {
    expect(diaryDateFromName('2612241640.md')).toBe('2026-12-24');
    expect(diaryDateFromName('2612241640-2.md')).toBe('2026-12-24');
    expect(diaryDateFromName('2026-12-24.md')).toBe('2026-12-24');
    expect(diaryDateFromName('random.md')).toBeNull();
  });

  it('近 7 天旧→新，今日字数与连续天数', () => {
    const days = new Map<string, { words: number; title: string }>();
    const today = new Date(NOW);
    const d = (offset: number): string => {
      const t = new Date(NOW);
      t.setDate(t.getDate() - offset);
      return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    };
    days.set(d(0), { words: 320, title: '今天的日记' });
    days.set(d(1), { words: 180, title: '昨天' });
    days.set(d(2), { words: 90, title: '前天' });
    const snap = buildDiary(days, NOW);
    expect(snap.written).toBe(true);
    expect(snap.words).toBe(320);
    expect(snap.streak).toBe(3);
    expect(snap.days).toHaveLength(7);
    expect(snap.days[6].words).toBe(320);
    expect(snap.days[6].date).toBe(d(0));
  });

  it('今天没写时连续天数从昨天往前数', () => {
    const days = new Map<string, { words: number; title: string }>();
    const d = (offset: number): string => {
      const t = new Date(NOW);
      t.setDate(t.getDate() - offset);
      return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    };
    days.set(d(1), { words: 100, title: '昨天' });
    days.set(d(2), { words: 100, title: '前天' });
    const snap = buildDiary(days, NOW);
    expect(snap.written).toBe(false);
    expect(snap.streak).toBe(2);
  });

  it('近 7 天之外仍有日记文件时连续天数继续累加', () => {
    const days = new Map<string, { words: number; title: string }>();
    const present = new Set<string>();
    const d = (offset: number): string => {
      const t = new Date(NOW);
      t.setDate(t.getDate() - offset);
      return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    };
    // 近 7 天只读今天正文；更早的日期只进 present 集合
    days.set(d(0), { words: 20, title: '今天' });
    for (let i = 0; i <= 9; i += 1) present.add(d(i));
    const snap = buildDiary(days, NOW, present);
    expect(snap.streak).toBe(10);
    expect(snap.days).toHaveLength(7);
  });
});

describe('parseCinemaNotes', () => {
  it('按状态分组统计想看 / 在看 / 看过并按日期倒序', () => {
    const snap = parseCinemaNotes([
      { name: '甲', status: '想看', rating: 0, at: '2026-12-01' },
      { name: '乙', status: '在看', rating: 0, at: '2026-12-03' },
      { name: '丙', status: '看过', rating: 9, at: '2026-12-02' },
    ]);
    expect(snap).toMatchObject({ want: 1, doing: 1, done: 1 });
    expect(snap.recent.map((x) => x.name)).toEqual(['乙', '丙', '甲']);
    expect(snap.recent[1].stars).toBe(5);
  });
});

/* ---------------- loadBz 状态分支 ---------------- */

const STORAGE = '.obsidian/plugins/bz/storage';

function storageFiles(over: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(over)) out[`${STORAGE}/${k}`] = JSON.stringify(v);
  return out;
}

describe('loadBz 状态分支', () => {
  it('未安装 → missing', async () => {
    const snap = await loadBz(makeDeps(makeApp({}, false)));
    expect(snap.status).toBe('missing');
    expect(snap.message).toBeTruthy();
  });

  it('已装但无数据文件 → empty', async () => {
    const snap = await loadBz(makeDeps(makeApp({}, true)));
    expect(snap.status).toBe('empty');
  });

  it('坏 JSON → error + message', async () => {
    const app = makeApp({ [`${STORAGE}/memo.json`]: '{oops' }, true);
    const snap = await loadBz(makeDeps(app));
    expect(snap.status).toBe('error');
    expect(snap.message).toBeTruthy();
  });

  it('正常数据 → ok，各域计数落盘', async () => {
    const files = storageFiles({
      'memo.json': [{ id: 'm1', title: '待办', scene: '代码', priority: 'minor', created: '2026-12-24 08:00:00', completed: null, due: null }],
      'favorites.json': [{ type: 'GitHub', title: '收藏一', url: 'u', pinned: true, created: '2026-12-20 09:00:00', id: '1' }],
      'clipbook.json': { readLog: [{ key: 'url:x', title: '文章', src: '源', minutes: 6, ts: NOW }] },
      'belongings.json': { items: { i1: { id: 'i1', name: '相机', category: '数码', purchase_price: 800, purchase_date: '2026-01-01', current_status: '使用中', last_updated: '2026-01-02' } } },
      'cinema-douban-mine.json': { rows: [{ sid: '1', name: '片', stars: 0, at: '2026-12-20', group: 'want' }] },
      'knowledge.json': [{ id: 'k1', title: '条目', uploader: 'UP', status: 'pending', created: '2026-12-20 09:00:00' }],
    });
    const app = makeApp(files, true, [{ path: '我的/日记/2612241640.md' }]);
    app.vault.cachedRead = async () => '---\ndate: 2026-12-24 16:40\n---\n今天写了一段日记';
    const snap = await loadBz(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.memo.open).toBe(1);
    expect(snap.favorites.total).toBe(1);
    expect(snap.clipbook.readTotal).toBe(1);
    expect(snap.belongings.total).toBe(1);
    expect(snap.cinema.want).toBe(1);
    expect(snap.knowledge.pending).toBe(1);
    expect(snap.diary.written).toBe(true);
  });
});

/* ---------------- 动作 ---------------- */

describe('actBz', () => {
  it('open 映射到 bz 主界面命令', async () => {
    const runCommand = vi.fn(() => true);
    const res = await actBz(makeDeps(makeApp({}, true), { runCommand }), 'open', { key: 'memo' });
    expect(res.ok).toBe(true);
    expect(runCommand).toHaveBeenCalledWith('bz-memo-open');
  });

  it('未知入口 / 未配命令执行 → 失败', async () => {
    const fail = await actBz(makeDeps(makeApp({}, true)), 'open', { key: 'nope' });
    expect(fail.ok).toBe(false);
    const noRunner = await actBz({ app: {}, now: () => NOW }, 'open', { key: 'memo' });
    expect(noRunner.ok).toBe(false);
  });

  it('未知动作 → 失败', async () => {
    const res = await actBz(makeDeps(makeApp({}, true)), 'frobnicate');
    expect(res.ok).toBe(false);
  });
});

/* ---------------- 组件挂载 ---------------- */

interface CtxHarness {
  ctx: WidgetContext;
  svc: WorkbenchServices;
  el: HTMLElement;
}

function okSnap(): BzSnap {
  return {
    status: 'ok',
    memo: {
      open: 3, total: 5, overdue: 1, dueToday: 1, doneToday: 1,
      items: [
        { id: 'm1', title: '逾期条目标题', scene: '代码', priority: 'minor', due: '2026-12-20', created: '2026-12-20 09:00:00', overdue: true },
        { id: 'm2', title: '今日到期条目', scene: '学习', priority: 'minor', due: '2026-12-24', created: '2026-12-24 08:00:00', overdue: false },
        { id: 'm3', title: '普通待办条目', scene: '学习', priority: 'minor', due: '', created: '2026-12-23 08:00:00', overdue: false },
      ],
    },
    diary: { written: true, words: 320, streak: 4, days: [
      { date: '2026-12-18', words: 0, title: '' },
      { date: '2026-12-19', words: 120, title: '昨天' },
      { date: '2026-12-20', words: 0, title: '' },
      { date: '2026-12-21', words: 200, title: '周一' },
      { date: '2026-12-22', words: 0, title: '' },
      { date: '2026-12-23', words: 180, title: '前天' },
      { date: '2026-12-24', words: 320, title: '今天' },
    ] },
    favorites: { total: 12, pinned: 2, recent: [
      { title: '收藏条目一', type: 'GitHub', url: 'u1', created: '2026-12-22 09:00:00' },
      { title: '收藏条目二', type: '链接', url: 'u2', created: '2026-12-21 09:00:00' },
    ] },
    clipbook: { readThisWeek: 3, readTotal: 28, secondsTotal: 1800, recent: [{ title: '最近阅读的剪藏文章', at: '2026-12-24' }] },
    belongings: { total: 14, value: 12345, recent: [
      { name: '相机', category: '数码', price: 5000, date: '2026-01-02' },
      { name: '镜头', category: '数码', price: 3000, date: '2026-01-01' },
    ], categories: [{ name: '数码', count: 6, value: 8000 }, { name: '音频', count: 4, value: 4345 }] },
    cinema: { want: 5, doing: 2, done: 40, recent: [
      { name: '想看影片甲', group: 'want', stars: 0, at: '2026-12-20' },
      { name: '在看影片乙', group: 'doing', stars: 4, at: '2026-12-18' },
      { name: '看过影片丙', group: 'done', stars: 5, at: '2026-12-10' },
    ] },
    knowledge: { pending: 3, done: 11, total: 14, recent: [
      { title: '待整理条目一', uploader: '影视飓风', status: 'pending', created: '2026-12-22 09:00:00' },
      { title: '待整理条目二', uploader: 'UP', status: 'success', created: '2026-12-21 09:00:00' },
    ] },
  };
}

function makeCtx(snap: BzSnap, settings: Record<string, unknown> = {}): CtxHarness {
  const el = document.createElement('div');
  const card = document.createElement('div');
  const act = vi.fn().mockResolvedValue({ ok: true });
  const svc: WorkbenchServices = {
    act,
    openEntry: vi.fn(),
    toast: vi.fn(),
    log: vi.fn(),
    refresh: vi.fn(),
    openUrl: vi.fn(),
  };
  const ctx: WidgetContext = {
    el,
    card,
    item: { iid: 'w1', id: 'x', w: 4, h: 3 },
    def: {} as WorkbenchWidgetDef,
    data: { bz: snap } as WorkbenchData,
    svc,
    settings,
    esc: (s: unknown) => String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    interval: () => undefined,
    onCleanup: () => undefined,
    rerender: () => undefined,
  };
  return { ctx, svc, el };
}

function mount(id: string, snap: BzSnap, settings: Record<string, unknown> = {}): CtxHarness {
  const def = BZ_WIDGETS.find((d) => d.id === id);
  if (!def) throw new Error(`未找到组件 ${id}`);
  const harness = makeCtx(snap, settings);
  def.mount(harness.ctx);
  return harness;
}

describe('bz 组件挂载', () => {
  it('七个组件都在注册表且尺寸与 model 一致', () => {
    const sizes: Record<string, [number, number, number, number]> = {
      'bz-memo': [4, 3, 3, 3],
      'bz-diary': [4, 3, 3, 3],
      'bz-favorites': [4, 3, 3, 3],
      'bz-clipbook': [4, 3, 3, 3],
      'bz-belongings': [4, 3, 3, 3],
      'bz-cinema': [4, 3, 3, 3],
      'bz-knowledge': [4, 3, 3, 3],
    };
    for (const [id, [w, h, minW, minH]] of Object.entries(sizes)) {
      const def = BZ_WIDGETS.find((d) => d.id === id);
      expect(def, id).toBeTruthy();
      expect([def!.w, def!.h, def!.minW, def!.minH]).toEqual([w, h, minW, minH]);
      expect(def!.domain).toBe('bz');
    }
    expect(BZ_WIDGETS).toHaveLength(7);
  });

  it.each([
    ['bz-memo', 'memo'],
    ['bz-diary', 'diary'],
    ['bz-favorites', 'favorites'],
    ['bz-clipbook', 'clipbook'],
    ['bz-belongings', 'belongings'],
    ['bz-cinema', 'cinema'],
    ['bz-knowledge', 'knowledge'],
  ])('%s 渲染统计与条目，点击打开对应主界面', (id, key) => {
    const { el, svc } = mount(id, okSnap());
    const root = el.querySelector('.bzhm-wb-bz-root');
    expect(root).toBeTruthy();
    expect(el.textContent?.length).toBeGreaterThan(0);
    (id === 'bz-favorites' ? el.querySelector('.bzhm-wb-bz-allbtn') : root)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(svc.act).toHaveBeenCalledWith('bz', 'open', { key });
  });

  it('备忘录范围设置：逾期只列逾期条目', () => {
    const { el } = mount('bz-memo', okSnap(), { scope: 'overdue', count: 5 });
    const rows = el.querySelectorAll('.bzhm-wb-bz-item');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('逾期条目标题');
  });

  it('备忘录条数设置夹紧到 3–12', () => {
    const many = okSnap();
    many.memo.items = Array.from({ length: 12 }, (_, i) => ({
      id: `m${i}`, title: `条目 ${i}`, scene: '代码', priority: 'minor', due: '', created: '2026-12-24 08:00:00', overdue: false,
    }));
    const { el } = mount('bz-memo', many, { count: 12 });
    expect(el.querySelectorAll('.bzhm-wb-bz-item')).toHaveLength(12);
  });

  it('影院分组设置：切换到看过只列看过条目', () => {
    const { el } = mount('bz-cinema', okSnap(), { group: 'done' });
    const rows = el.querySelectorAll('.bzhm-wb-bz-item');
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('看过影片丙');
  });

  it('空态降级：无条目显示短句', () => {
    const empty = okSnap();
    empty.favorites.recent = [];
    const { el } = mount('bz-favorites', empty);
    expect(el.querySelector('.bzhm-wb-state')).toBeTruthy();
  });

  it('missing / error 状态显示降级框', () => {
    const missing = emptyBzSnap('missing', 'bz 未安装或未启用');
    const { el } = mount('bz-memo', missing);
    expect(el.querySelector('.bzhm-wb-state')).toBeTruthy();
    const err = emptyBzSnap('error', '数据损坏');
    const errEl = mount('bz-favorites', err).el;
    expect(errEl.querySelector('.bzhm-wb-state')).toBeTruthy();
  });

  it.each([
    ['bz-memo', 'memo'],
    ['bz-clipbook', 'clipbook'],
    ['bz-belongings', 'belongings'],
    ['bz-cinema', 'cinema'],
    ['bz-knowledge', 'knowledge'],
  ])('%s 空条目显示短句降级', (id, key) => {
    const empty = okSnap();
    if (key === 'memo') empty.memo.items = [];
    else if (key === 'clipbook') empty.clipbook.recent = [];
    else if (key === 'belongings') empty.belongings.recent = [];
    else if (key === 'cinema') empty.cinema.recent = [];
    else if (key === 'knowledge') empty.knowledge.recent = [];
    const { el } = mount(id, empty);
    expect(el.querySelector('.bzhm-wb-state')).toBeTruthy();
  });

  it('空条目 / 空快照点击降级框直达 bz 对应面板', () => {
    const empty = okSnap();
    empty.favorites.recent = [];
    const a = mount('bz-favorites', empty);
    a.el.querySelector('.bzhm-wb-bz-openbtn')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(a.svc.act).toHaveBeenCalledWith('bz', 'open', { key: 'favorites' });

    const b = mount('bz-clipbook', emptyBzSnap('empty'));
    b.el.querySelector('.bzhm-wb-bz-openbtn')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(b.svc.act).toHaveBeenCalledWith('bz', 'open', { key: 'clipbook' });
  });

  it('error 快照带 message 透传到降级框', () => {
    const err = emptyBzSnap('error', '读不到 memo.json');
    const { el } = mount('bz-knowledge', err);
    expect(el.textContent).toContain('读不到 memo.json');
  });
});
