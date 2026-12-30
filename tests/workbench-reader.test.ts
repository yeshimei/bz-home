import { describe, expect, it, vi } from 'vitest';
import {
  actReader,
  emptyReaderSnap,
  loadReader,
} from '../src/workbench/provider-reader';
import { READER_WIDGETS } from '../src/workbench/widgets-reader';
import type {
  ProviderDeps,
  ReaderSnap,
  WidgetContext,
  WidgetSettings,
  WorkbenchData,
  WorkbenchWidgetDef,
  WorkbenchServices,
} from '../src/workbench/types';

const NOW = new Date(2026, 11, 18, 10, 0, 0).getTime();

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
      getResourcePath?: (p: string) => string;
    };
  };
  commands: { executeCommandById: ReturnType<typeof vi.fn> };
}

function makeApp(
  files: Record<string, string> = {},
  installed = false,
  resourcePath: (p: string) => string = (p) => `app://res/${p}`,
): MockApp {
  return {
    plugins: {
      plugins: installed ? { 'bz-reader': {} } : {},
      manifests: {},
    },
    vault: {
      configDir: '.obsidian',
      adapter: {
        exists: async (p) => Object.prototype.hasOwnProperty.call(files, p),
        read: async (p) => files[p],
        getResourcePath: resourcePath,
      },
    },
    commands: { executeCommandById: vi.fn(() => true) },
  };
}

function makeDeps(app: MockApp, opts: { runCommand?: ReturnType<typeof vi.fn>; copyText?: ReturnType<typeof vi.fn> } = {}): ProviderDeps {
  return {
    app,
    runCommand: opts.runCommand ?? vi.fn(() => true),
    copyText: opts.copyText,
    now: () => NOW,
  };
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function readerJson(books: unknown[], extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ version: 1, schemaVersion: 4, goal: 18, checkins: {}, books, ...extra });
}

function sampleBook(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'bvv9c8l',
    meta: { title: '意象思维与中国古代科学', author: '杨振宁', chapterCount: 7 },
    fileRef: { vaultPath: 'bz-reader/books/意象.pdf', format: 'pdf' },
    reading: {
      position: { percent: 0.6667, chapterTitle: '第 5 页', chapterIndex: 4 },
      stats: { totalReadTime: 57, lastReadTime: 1797185695890, startReadTime: 1797175680519 },
      sessions: [{ start: NOW - 3600_000, end: NOW - 3543_000, durationSeconds: 57, chapterTitle: '第 1 页' }],
    },
    notes: {
      highlights: [{ id: 'h1', text: '格物致知是中国传统的认知方式', chapterTitle: '第 5 页', createdAt: 1797185700000 }],
      excerpts: [],
      bookmarks: [{ id: 'bm1', percent: 0.6, chapterTitle: '第 3 页', label: '存一下', createdAt: 1797185701000 }],
    },
    addedAt: 1797175676904,
    updatedAt: 1797185698763,
    ...over,
  };
}

/* ---------------- loadReader ---------------- */

describe('loadReader 状态分支', () => {
  it('插件未安装 / 未启用 → missing', async () => {
    const app = makeApp({});
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('missing');
    expect(snap.message).toBeTruthy();
    expect(snap.book).toBeNull();
    expect(snap.shelf).toEqual([]);
  });

  it('插件在但数据文件缺失 → empty', async () => {
    const app = makeApp({}, true);
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('empty');
    expect(snap.totalBooks).toBe(0);
  });

  it('数据损坏（坏 JSON）→ error + message', async () => {
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': '{oops' }, true);
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('error');
    expect(snap.message).toBeTruthy();
  });

  it('根节点不是对象（数组 / 标量）→ error', async () => {
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': '[]' }, true);
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('error');
  });

  it('适配器 exists 抛错 → 回落 empty，不炸', async () => {
    const app = {
      plugins: { plugins: { 'bz-reader': {} }, manifests: {} },
      vault: {
        configDir: '.obsidian',
        adapter: {
          exists: async () => { throw new Error('io'); },
          read: async () => '',
        },
      },
    };
    const snap = await loadReader({ app, now: () => NOW });
    expect(snap.status).toBe('empty');
  });

  it('sessions 缺失不是数组 → 按空会话处理', async () => {
    const rawBook = {
      id: 'b3',
      meta: { title: '无会话的书' },
      fileRef: { vaultPath: 'books/x.epub' },
      reading: { position: { percent: 0.2 }, stats: {} },
      notes: { highlights: [], excerpts: [], bookmarks: [] },
    };
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': readerJson([rawBook]) }, true);
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.book?.progress).toBe(20);
  });

  it('books 为空 → empty', async () => {
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': readerJson([]) }, true);
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('empty');
  });

  it('读到真实结构 → ok 且字段映射正确', async () => {
    const app = makeApp(
      { 'bz-reader/storage/bz-reader.json': readerJson([sampleBook()]) },
      true,
    );
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.totalBooks).toBe(1);
    expect(snap.book).toMatchObject({
      id: 'bvv9c8l',
      title: '意象思维与中国古代科学',
      author: '杨振宁',
      progress: 67,
    });
    expect(snap.goalMin).toBe(18);
    expect(snap.weekMinutes).toHaveLength(7);
    expect(snap.heat).toHaveLength(28);
    expect(snap.highlights).toHaveLength(1);
    expect(snap.highlights[0]).toMatchObject({
      text: '格物致知是中国传统的认知方式',
      book: '意象思维与中国古代科学',
      chapter: '第 5 页',
    });
    expect(snap.bookmarks).toHaveLength(1);
    expect(snap.bookmarks[0]).toMatchObject({ chapter: '第 3 页', note: '存一下', pct: 60 });
  });

  it('书封：meta.coverPath 经 adapter.getResourcePath 解析进 book / shelf；缺封面不编造', async () => {
    const withCover = sampleBook({ meta: { title: '有封面的书', coverPath: 'CONFIG/BZ READER/covers/a.jpg' } });
    const noCover = sampleBook({ id: 'b2', meta: { title: '没封面的书' } });
    const app = makeApp(
      { 'bz-reader/storage/bz-reader.json': readerJson([withCover, noCover]) },
      true,
      (p) => `app://local/${p}`,
    );
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.shelf.find((b) => b.id === 'bvv9c8l')?.cover).toBe('app://local/CONFIG/BZ READER/covers/a.jpg');
    expect(snap.shelf.find((b) => b.id === 'b2')?.cover).toBeUndefined();
  });

  it('coverPath 解析抛错 → 当没有封面，不炸', async () => {
    const book = sampleBook({ meta: { title: '解析失败', coverPath: 'covers/x.jpg' } });
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': readerJson([book]) }, true, () => {
      throw new Error('bad path');
    });
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.book?.cover).toBeUndefined();
  });

  it('读完本数与累计时长按真实会话统计', async () => {
    const done = sampleBook({
      id: 'done',
      meta: { title: '已读完的书', author: '某人', wordCount: 8000 },
      reading: {
        position: { percent: 1 },
        stats: { completedTime: NOW - 1000, lastReadTime: NOW - 2000 },
        sessions: [{ start: NOW - 2 * 3600_000, durationSeconds: 600, percent: 1 }],
      },
    });
    const reading = sampleBook({ id: 'reading' });
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': readerJson([done, reading]) }, true);
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.finishedBooks).toBe(1);
    // 600 + 57 秒 ≈ 11 分钟
    expect(snap.totalMinutes).toBe(11);
  });

  it('data.json 的 dataDir 优先作为数据目录', async () => {
    const app = makeApp(
      {
        'bz-reader/storage/bz-reader.json': readerJson([]),
        'custom/dir/bz-reader.json': readerJson([sampleBook()]),
        '.obsidian/plugins/bz-reader/data.json': JSON.stringify({ dataDir: 'custom/dir' }),
      },
      true,
    );
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.totalBooks).toBe(1);
  });

  it('字段缺失给零值 / 空值，不编造；空文本划线被丢', async () => {
    const rawBook = {
      id: 'b2',
      meta: {},
      fileRef: { vaultPath: 'bz-reader/books/另一本.epub' },
      reading: { position: { percent: 0.3 }, stats: {}, sessions: [] },
      notes: {
        highlights: [{ text: '', chapterTitle: 'x' }, { text: '   ' }],
        excerpts: [],
        bookmarks: [],
      },
    };
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': readerJson([rawBook]) }, true);
    const snap = await loadReader(makeDeps(app));
    expect(snap.status).toBe('ok');
    expect(snap.book?.title).toBe('另一本');
    expect(snap.book?.author).toBe('');
    expect(snap.book?.progress).toBe(30);
    expect(snap.highlights).toEqual([]);
    expect(snap.bookmarks).toEqual([]);
  });

  it('按天汇总：checkins 是秒，与同天会话取较大值不重复累加', async () => {
    const app = makeApp(
      {
        'bz-reader/storage/bz-reader.json': readerJson([sampleBook()], {
          // bz-reader 的 checkins 存秒；今天 checkins 19 分钟 + 同一本书今天 57 秒会话
          checkins: { '2026-12-17': 18 * 60, '2026-12-18': 19 * 60 },
        }),
      },
      true,
    );
    const snap = await loadReader(makeDeps(app));
    expect(snap.minutesToday).toBe(19);
    expect(snap.streak).toBe(2);
    expect(snap.weekMinutes[6]).toBe(19);
    expect(snap.heat[27]).toBe(19);
  });

  it('字数与速度：进度增量 × 全书字数，近 7 天汇总', async () => {
    const book = sampleBook({
      meta: { title: '有字数的书', author: '作者', wordCount: 10000 },
      reading: {
        position: { percent: 0.15 },
        stats: { lastReadTime: NOW - 1000 },
        sessions: [
          { start: NOW - 600_000, durationSeconds: 600, percent: 0.1 },
          { start: NOW - 86_400_000, durationSeconds: 600, percent: 0.05 },
        ],
      },
    });
    const app = makeApp({ 'bz-reader/storage/bz-reader.json': readerJson([book]) }, true);
    const snap = await loadReader(makeDeps(app));
    // 昨天 0→0.05 计 500 字，今天 0.05→0.10 计 500 字；近 7 天共 1000 字 / 20 分钟
    expect(snap.wordsToday).toBe(500);
    expect(snap.wpm).toBe(50);
  });
});

/* ---------------- actReader ---------------- */

describe('actReader 动作', () => {
  it('open-book / open-entry / 翻页 / 搜索 / 听书 映射到 bz-reader 命令', async () => {
    const runCommand = vi.fn(() => true);
    const deps = makeDeps(makeApp(), { runCommand });
    const cases: Array<[string, string]> = [
      ['open-book', 'bz-reader:continue'],
      ['open-entry', 'bz-reader:open'],
      ['prev-chapter', 'bz-reader:page-prev'],
      ['next-chapter', 'bz-reader:page-next'],
      ['search', 'bz-reader:search'],
      ['tts-toggle', 'bz-reader:tts'],
    ];
    for (const [action, commandId] of cases) {
      const res = await actReader(deps, action);
      expect(res.ok).toBe(true);
      expect(runCommand).toHaveBeenCalledWith(commandId);
    }
  });

  it('命令跑不起来 → ok:false，不假装成功', async () => {
    const deps = makeDeps(makeApp(), { runCommand: vi.fn(() => false) });
    const res = await actReader(deps, 'open-book');
    expect(res.ok).toBe(false);
    expect(res.message).toBeTruthy();
  });

  it('无 runCommand 钩子时回落 app.commands.executeCommandById', async () => {
    const app = makeApp();
    app.commands.executeCommandById.mockReturnValue(true);
    const deps: ProviderDeps = { app, now: () => NOW };
    const res = await actReader(deps, 'open-book');
    expect(res.ok).toBe(true);
    expect(app.commands.executeCommandById).toHaveBeenCalledWith('bz-reader:continue');
  });

  it('两个命令通道都没有 → ok:false', async () => {
    const app = makeApp();
    app.commands.executeCommandById.mockReturnValue(false);
    const deps: ProviderDeps = { app, now: () => NOW };
    const res = await actReader(deps, 'open-book');
    expect(res.ok).toBe(false);
  });

  it('app 上没有命令注册表 → ok:false', async () => {
    const deps: ProviderDeps = { app: {}, now: () => NOW };
    const res = await actReader(deps, 'open-book');
    expect(res.ok).toBe(false);
  });

  it('copy：有文本走 copyText，空文本 / 无环境失败', async () => {
    const copyText = vi.fn();
    const deps = makeDeps(makeApp(), { copyText });
    const ok = await actReader(deps, 'copy', { text: '金句' });
    expect(ok.ok).toBe(true);
    expect(copyText).toHaveBeenCalledWith('金句');

    const empty = await actReader(deps, 'copy', { text: '   ' });
    expect(empty.ok).toBe(false);

    const noEnv = await actReader(makeDeps(makeApp()), 'copy', { text: '金句' });
    expect(noEnv.ok).toBe(false);
  });

  it('add-minutes / ai-explain / open-bookmark 诚实降级', async () => {
    const deps = makeDeps(makeApp());
    for (const action of ['add-minutes', 'ai-explain', 'open-bookmark']) {
      const res = await actReader(deps, action);
      expect(res.ok).toBe(false);
      expect(res.message).toBeTruthy();
    }
  });

  it('未知动作 → ok:false', async () => {
    const res = await actReader(makeDeps(makeApp()), 'nope');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('nope');
  });
});

/* ---------------- 组件挂载上下文 ---------------- */

function okSnap(): ReaderSnap {
  return {
    status: 'ok',
    book: {
      id: 'bvv9c8l',
      title: '意象思维与中国古代科学',
      short: '意象思维…',
      author: '杨振宁',
      progress: 67,
      minutesToday: 19,
      lastReadAt: 1797185695890,
    },
    shelf: [{
      id: 'bvv9c8l',
      title: '意象思维与中国古代科学',
      short: '意象思维…',
      author: '杨振宁',
      progress: 67,
      minutesToday: 19,
      lastReadAt: 1797185695890,
    }],
    totalBooks: 1,
    finishedBooks: 1,
    totalMinutes: 96,
    minutesToday: 19,
    goalMin: 18,
    streak: 2,
    wpm: 120,
    wordsToday: 320,
    weekMinutes: [0, 0, 0, 0, 0, 18, 19],
    heat: new Array(28).fill(0).map((_, i) => (i === 27 ? 19 : i === 26 ? 18 : 0)),
    highlights: [{ text: '格物致知是中国传统的认知方式', book: '意象思维…', chapter: '第 5 页', pct: 0, at: 1797185700000 }],
    bookmarks: [{ chapter: '第 3 页', note: '存一下', pct: 60, at: 1797185701000 }],
  };
}

interface CtxHarness {
  ctx: WidgetContext;
  svc: WorkbenchServices;
  el: HTMLElement;
  cleanups: Array<() => void>;
}

type TtsView = { speaking: boolean; rate: number };

function makeCtx(
  snap: ReaderSnap,
  settings: WidgetSettings = {},
  tts?: TtsView | null | (() => TtsView | null),
): CtxHarness {
  const el = document.createElement('div');
  const card = document.createElement('div');
  const act = vi.fn().mockResolvedValue({ ok: true });
  const svc = {
    act,
    openEntry: vi.fn(),
    toast: vi.fn(),
    log: vi.fn(),
    refresh: vi.fn(),
    openUrl: vi.fn(),
    readerTts: vi.fn(typeof tts === 'function' ? tts : () => tts ?? null),
  };
  const cleanups: Array<() => void> = [];
  const ctx: WidgetContext = {
    el,
    card,
    item: { iid: 'w1', id: 'x', w: 4, h: 3 },
    def: {} as WorkbenchWidgetDef,
    data: { reader: snap } as WorkbenchData,
    svc,
    esc: (s: unknown) => String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    interval: () => undefined,
    onCleanup: (fn) => cleanups.push(fn),
    rerender: () => undefined,
    settings,
  };
  return { ctx, svc, el, cleanups };
}

function mount(
  id: string,
  snap: ReaderSnap,
  settings?: WidgetSettings,
  tts?: TtsView | null | (() => TtsView | null),
): CtxHarness {
  const def = READER_WIDGETS.find((d) => d.id === id);
  if (!def) throw new Error(`未找到组件 ${id}`);
  const harness = makeCtx(snap, settings, tts);
  def.mount(harness.ctx);
  return harness;
}

function click(el: HTMLElement, selector: string): void {
  el.querySelector(selector)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

describe('组件注册', () => {
  it('12 个组件 id / 尺寸与契约一致', () => {
    const expectSizes: Record<string, [number, number, number, number]> = {
      'reader-continue': [6, 3, 4, 3],
      'reader-goal': [4, 3, 3, 3],
      'reader-shelf': [4, 3, 3, 3],
      'reader-highlight': [4, 3, 3, 2],
      'reader-heat': [4, 3, 3, 2],
      'reader-stats': [4, 2, 4, 2],
      'reader-tts': [4, 2, 3, 2],
      'reader-search': [4, 3, 3, 2],
      'reader-bookmarks': [4, 3, 3, 2],
      'reader-ai': [4, 3, 3, 2],
      'reader-progress': [6, 3, 4, 2],
      'reader-milestone': [4, 2, 3, 2],
    };
    expect(READER_WIDGETS).toHaveLength(12);
    for (const def of READER_WIDGETS) {
      expect(def.domain).toBe('reader');
      const [w, h, minW, minH] = expectSizes[def.id];
      expect([def.w, def.h, def.minW, def.minH]).toEqual([w, h, minW, minH]);
    }
  });

  it('设置项声明：key / type / default / options 齐全', () => {
    const byId = new Map(READER_WIDGETS.map((d) => [d.id, d]));
    const shelf = byId.get('reader-shelf')!.settings!;
    expect(shelf).toHaveLength(1);
    expect(shelf[0]).toMatchObject({ key: 'sort', type: 'select', default: 'recent' });
    expect(shelf[0].options?.map((o) => o.value)).toEqual(['recent', 'progress', 'name']);

    const highlight = byId.get('reader-highlight')!.settings!;
    expect(highlight[0]).toMatchObject({ key: 'range', type: 'select', default: 'all' });
    expect(highlight[0].options?.map((o) => o.value)).toEqual(['all', 'current']);

    const heat = byId.get('reader-heat')!.settings!;
    expect(heat[0]).toMatchObject({ key: 'days', type: 'select', default: '28' });
    expect(heat[0].options?.map((o) => o.value)).toEqual(['28', '14']);

    const progress = byId.get('reader-progress')!.settings!;
    expect(progress[0]).toMatchObject({ key: 'sort', type: 'select', default: 'recent' });
    const count = progress[1];
    expect(count).toMatchObject({ key: 'count', type: 'number', default: 5, min: 2, max: 10, step: 1 });

    expect(byId.get('reader-milestone')!.settings).toBeUndefined();
  });

  it('缺 / 错 / 空状态：10 张卡都渲染诚实空态', () => {
    const states: Array<['missing' | 'error' | 'empty', string]> = [
      ['missing', 'bz Reader 未启用'],
      ['error', '读取失败'],
      ['empty', '书架是空的'],
    ];
    for (const def of READER_WIDGETS) {
      for (const [status, text] of states) {
        const snap = emptyReaderSnap(status, status === 'error' ? '数据损坏' : undefined);
        const harness = makeCtx(snap);
        def.mount(harness.ctx);
        expect(harness.el.textContent).toContain(text);
        expect(harness.el.querySelector('.bzhm-wb-state')).toBeTruthy();
      }
    }
  });
});

describe('reader-continue', () => {
  it('渲染真实书名 / 进度，打开动作走 act', async () => {
    const { el, svc } = mount('reader-continue', okSnap());
    expect(el.textContent).toContain('意象思维与中国古代科学');
    expect(el.textContent).toContain('67%');
    click(el, '[data-action="open"]');
    expect(svc.act).toHaveBeenCalledWith('reader', 'open-book', { id: 'bvv9c8l' });
    await flush();
    expect(svc.openEntry).toHaveBeenCalledWith('reader');
  });

  it('不再带上一章 / 下一章箭头，只剩「接着读」', () => {
    const { el } = mount('reader-continue', okSnap());
    expect(el.querySelector('[data-action="prev"]')).toBeNull();
    expect(el.querySelector('[data-action="next"]')).toBeNull();
    expect(el.querySelector('.bzhm-wb-reader-nav')).toBeNull();
    expect(el.querySelector('[data-action="open"]')).toBeTruthy();
  });

  it('有书封时渲染封面图（走 vault 资源地址）；没有封面仍是书名色块', () => {
    const snap = okSnap();
    snap.book = { ...snap.book!, cover: 'app://local/covers/a.jpg' };
    snap.shelf = [{ ...snap.shelf[0], cover: 'app://local/covers/a.jpg' }];
    const withCover = mount('reader-continue', snap);
    const cover = withCover.el.querySelector('.bzhm-wb-reader-cover');
    expect(cover?.classList.contains('has-cover')).toBe(true);
    const img = cover?.querySelector<HTMLImageElement>('img.bzhm-wb-reader-cover-img');
    expect(img?.getAttribute('src')).toBe('app://local/covers/a.jpg');
    expect(img?.getAttribute('draggable')).toBe('false');

    // 图片加载失败 → 撤掉图并退回书名色块
    img!.dispatchEvent(new Event('error'));
    expect(cover?.classList.contains('has-cover')).toBe(false);
    expect(cover?.querySelector('img.bzhm-wb-reader-cover-img')).toBeNull();
    expect(cover?.textContent).toContain('意象思维与中国古代科学');

    const noCover = mount('reader-continue', okSnap());
    expect(noCover.el.querySelector('.bzhm-wb-reader-cover')?.classList.contains('has-cover')).toBe(false);
    expect(noCover.el.querySelector('img.bzhm-wb-reader-cover-img')).toBeNull();
  });
});

describe('reader-continue 空态', () => {
  it('当前无打开书籍 → 空态', () => {
    const snap = okSnap();
    snap.book = null;
    const { el } = mount('reader-continue', snap);
    expect(el.textContent).toContain('书架是空的');
  });
});

describe('reader-goal', () => {
  it('只读展示今日分钟 / 目标 / 连续天数，不再有「读 10 分钟」这种假按钮', () => {
    const { el } = mount('reader-goal', okSnap());
    expect(el.textContent).toContain('19');
    expect(el.textContent).toContain('18 分');
    expect(el.textContent).toContain('2');
    expect(el.querySelector('[data-action="add"]')).toBeNull();
    expect(el.querySelector('button')).toBeNull();
  });
});

describe('reader-shelf', () => {
  it('渲染书架条目，点击打开对应书', () => {
    const { el, svc } = mount('reader-shelf', okSnap());
    expect(el.querySelector('.bzhm-wb-reader-shelf-item')).toBeTruthy();
    click(el, '.bzhm-wb-reader-shelf-item');
    expect(svc.act).toHaveBeenCalledWith('reader', 'open-book', { id: 'bvv9c8l' });
  });

  it('书架条目有封面图时挂图；加载失败退回书名色块', () => {
    const snap = okSnap();
    snap.shelf = [{ ...snap.shelf[0], cover: 'app://local/covers/a.jpg' }];
    const { el } = mount('reader-shelf', snap);
    const item = el.querySelector('.bzhm-wb-reader-shelf-item')!;
    expect(item.classList.contains('has-cover')).toBe(true);
    const img = item.querySelector<HTMLImageElement>('img.bzhm-wb-reader-cover-img')!;
    expect(img.getAttribute('src')).toBe('app://local/covers/a.jpg');
    img.dispatchEvent(new Event('error'));
    expect(item.classList.contains('has-cover')).toBe(false);
    expect(item.textContent).toContain('意象思维…');
  });
});

describe('reader-shelf 空态', () => {
  it('书架列表为空 → 空态', () => {
    const snap = okSnap();
    snap.shelf = [];
    const { el } = mount('reader-shelf', snap);
    expect(el.textContent).toContain('书架是空的');
  });
});

describe('reader-highlight', () => {
  it('渲染金句，翻页与复制', () => {
    const { el, svc } = mount('reader-highlight', okSnap());
    expect(el.textContent).toContain('格物致知是中国传统的认知方式');
    click(el, '[data-action="copy"]');
    expect(svc.act).toHaveBeenCalledWith('reader', 'copy', { text: '格物致知是中国传统的认知方式' });
    click(el, '[data-action="next"]');
    expect(el.querySelector('.bzhm-wb-reader-dots i.on')).toBeTruthy();
    click(el, '[data-action="prev"]');
    expect(el.querySelector('.bzhm-wb-reader-dots i.on')).toBeTruthy();
  });

  it('无划线摘录 → 空态', () => {
    const snap = okSnap();
    snap.highlights = [];
    const { el } = mount('reader-highlight', snap);
    expect(el.textContent).toContain('还没有划线摘录');
  });
});

describe('reader-heat', () => {
  it('渲染 28 格与本周分钟', () => {
    const { el } = mount('reader-heat', okSnap());
    expect(el.querySelectorAll('.bzhm-wb-reader-cell')).toHaveLength(28);
    expect(el.textContent).toContain('本周');
  });
});

describe('reader-stats', () => {
  it('渲染速度 / 字数 / 本周柱', () => {
    const { el } = mount('reader-stats', okSnap());
    expect(el.textContent).toContain('120');
    expect(el.textContent).toContain('320');
    expect(el.querySelectorAll('.bzhm-wb-reader-bar-col')).toHaveLength(7);
  });
});

describe('reader-tts', () => {
  it('播放暂停与语速都走 bz Reader 真实接口，状态从插件回读', async () => {
    let state: TtsView = { speaking: false, rate: 1 };
    const { el, svc } = mount('reader-tts', okSnap(), {}, () => state);
    expect(el.querySelector('.bzhm-wb-reader-wave.is-on')).toBeNull();

    state = { speaking: true, rate: 1 };
    click(el, '[data-action="toggle"]');
    await new Promise((r) => setTimeout(r, 0));
    expect(svc.act).toHaveBeenCalledWith('reader', 'tts-toggle');
    expect(el.querySelector('.bzhm-wb-reader-wave.is-on')).toBeTruthy();

    click(el, '[data-action="rate"]');
    await new Promise((r) => setTimeout(r, 0));
    expect(svc.act).toHaveBeenLastCalledWith('reader', 'set-tts-rate', { rate: 1.1 });
  });

  it('bz Reader 未接入（旧版）→ 降级态', () => {
    const { el } = mount('reader-tts', okSnap(), {}, null);
    expect(el.textContent).toContain('听书未接入');
  });

  it('当前无打开书籍 → 空态', () => {
    const snap = okSnap();
    snap.book = null;
    const { el } = mount('reader-tts', snap);
    expect(el.textContent).toContain('打开书籍后可以听书');
  });
});

describe('reader-search', () => {
  it('输入过滤结果，点条目开对应书，点「全库」打开 Reader 搜索面板', () => {
    const { el, svc } = mount('reader-search', okSnap());
    const input = el.querySelector('.bzhm-wb-reader-input') as HTMLInputElement;
    expect(el.textContent).toContain('1 条');
    input.value = '不存在的词';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(el.textContent).toContain('0 条');
    input.value = '格物';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(el.textContent).toContain('1 条');
    click(el, '.bzhm-wb-reader-item');
    expect(svc.act).toHaveBeenCalledWith('reader', 'open-book', expect.objectContaining({ id: expect.any(String) }));
    click(el, '[data-action="full-search"]');
    expect(svc.act).toHaveBeenCalledWith('reader', 'search');
  });

  it('无检索内容 → 空态', () => {
    const snap = okSnap();
    snap.highlights = [];
    const { el } = mount('reader-search', snap);
    expect(el.textContent).toContain('全库还没有可检索的内容');
  });

  it('卸载时清理输入 / 点击监听器', () => {
    const harness = makeCtx(okSnap());
    const def = READER_WIDGETS.find((d) => d.id === 'reader-search')!;
    def.mount(harness.ctx);
    expect(harness.cleanups).toHaveLength(1);
    harness.cleanups.forEach((fn) => fn());
  });
});

describe('reader-bookmarks', () => {
  it('渲染书签行，点击走 open-entry', () => {
    const { el, svc } = mount('reader-bookmarks', okSnap());
    expect(el.textContent).toContain('第 3 页');
    expect(el.textContent).toContain('60%');
    click(el, '.bzhm-wb-reader-item');
    expect(svc.act).toHaveBeenCalledWith('reader', 'open-entry');
  });

  it('无书签 → 空态', () => {
    const snap = okSnap();
    snap.bookmarks = [];
    const { el } = mount('reader-bookmarks', snap);
    expect(el.textContent).toContain('还没有书签');
  });
});

function multiSnap(): ReaderSnap {
  const snap = okSnap();
  snap.shelf = [
    { id: 'a', title: '长安的荔枝', short: '长安…', author: '马伯庸', progress: 30, lastReadAt: 3 },
    { id: 'b', title: '月亮与六便士', short: '月亮…', author: '毛姆', progress: 80, lastReadAt: 2 },
    { id: 'c', title: '意象思维与中国古代科学', short: '意象…', author: '杨振宁', progress: 67, lastReadAt: 1 },
  ];
  snap.book = snap.shelf[0];
  snap.finishedBooks = 1;
  snap.totalBooks = 3;
  snap.totalMinutes = 128;
  return snap;
}

describe('reader-progress', () => {
  it('默认按最近在读渲染清单，点击条目打开对应书', async () => {
    const { el, svc } = mount('reader-progress', multiSnap());
    const rows = el.querySelectorAll('.bzhm-wb-reader-prog');
    expect(rows).toHaveLength(3);
    expect(el.textContent).toContain('长安的荔枝');
    expect(el.textContent).toContain('30%');
    click(el, '.bzhm-wb-reader-prog');
    expect(svc.act).toHaveBeenCalledWith('reader', 'open-book', { id: 'a' });
    await flush();
    expect(svc.openEntry).toHaveBeenCalledWith('reader');
  });

  it('按进度从高到低排序', () => {
    const { el } = mount('reader-progress', multiSnap(), { sort: 'progress' });
    const titles = Array.from(el.querySelectorAll('.bzhm-wb-reader-prog-title')).map((n) => n.textContent);
    expect(titles).toEqual(['月亮与六便士', '意象思维与中国古代科学', '长安的荔枝']);
  });

  it('按书名排序', () => {
    const { el } = mount('reader-progress', multiSnap(), { sort: 'name' });
    const ids = Array.from(el.querySelectorAll('.bzhm-wb-reader-prog')).map((n) => n.dataset.id);
    expect(ids).toHaveLength(3);
  });

  it('显示本数设置截断清单', () => {
    const { el } = mount('reader-progress', multiSnap(), { count: 2 });
    expect(el.querySelectorAll('.bzhm-wb-reader-prog')).toHaveLength(2);
  });

  it('书架为空 → 空态', () => {
    const snap = multiSnap();
    snap.shelf = [];
    const { el } = mount('reader-progress', snap);
    expect(el.textContent).toContain('书架是空的');
  });
});

describe('reader-milestone', () => {
  it('渲染读完 / 在读 / 连续 / 累计时长', () => {
    const { el } = mount('reader-milestone', multiSnap());
    const cells = el.querySelectorAll('.bzhm-wb-reader-ms-cell');
    expect(cells).toHaveLength(4);
    expect(el.textContent).toContain('已读完');
    expect(el.textContent).toContain('1');
    expect(el.textContent).toContain('在读');
    expect(el.textContent).toContain('3');
    expect(el.textContent).toContain('连续');
    expect(el.textContent).toContain('2');
    expect(el.textContent).toContain('累计阅读');
    expect(el.textContent).toContain('2h8m');
  });

  it('不足 1 小时的累计时长显示分钟', () => {
    const snap = multiSnap();
    snap.totalMinutes = 45;
    const { el } = mount('reader-milestone', snap);
    expect(el.textContent).toContain('45');
    expect(el.textContent).toContain('分');
  });

  it('空书架 → 空态', () => {
    const snap = multiSnap();
    snap.shelf = [];
    const { el } = mount('reader-milestone', snap);
    expect(el.textContent).toContain('书架是空的');
  });
});

describe('reader-highlight 范围设置', () => {
  it('仅当前书籍：只显示同名书的摘录', () => {
    const snap = okSnap();
    snap.book = { ...snap.book!, title: '意象思维与中国古代科学' };
    snap.highlights = [
      { text: '甲金句', book: '意象思维与中国古代科学', chapter: '第一章', pct: 0, at: 1 },
      { text: '乙金句', book: '另一本书', chapter: '第二章', pct: 0, at: 2 },
    ];
    const { el } = mount('reader-highlight', snap, { range: 'current' });
    expect(el.textContent).toContain('甲金句');
    expect(el.textContent).not.toContain('乙金句');
  });

  it('全部书籍（默认）：不过滤，轮播两条', () => {
    const snap = okSnap();
    snap.highlights = [
      { text: '甲金句', book: '书 A', chapter: '第一章', pct: 0, at: 1 },
      { text: '乙金句', book: '书 B', chapter: '第二章', pct: 0, at: 2 },
    ];
    const { el } = mount('reader-highlight', snap, { range: 'all' });
    expect(el.querySelectorAll('.bzhm-wb-reader-dots i')).toHaveLength(2);
    expect(el.textContent).toContain('甲金句');
    click(el, '[data-action="next"]');
    expect(el.textContent).toContain('乙金句');
  });

  it('仅当前书籍且没有匹配摘录 → 空态', () => {
    const snap = okSnap();
    snap.book = { ...snap.book!, title: '当前这本书' };
    const { el } = mount('reader-highlight', snap, { range: 'current' });
    expect(el.textContent).toContain('还没有划线摘录');
  });
});

describe('reader-heat 天数设置', () => {
  it('默认近 28 天', () => {
    const { el } = mount('reader-heat', okSnap());
    expect(el.querySelectorAll('.bzhm-wb-reader-cell')).toHaveLength(28);
  });

  it('近 14 天只渲染 14 格', () => {
    const { el } = mount('reader-heat', okSnap(), { days: '14' });
    const cells = el.querySelectorAll('.bzhm-wb-reader-cell');
    expect(cells).toHaveLength(14);
    expect(el.querySelector('.bzhm-wb-reader-heat')?.classList.contains('days14')).toBe(true);
  });
});

describe('reader-shelf 排序设置', () => {
  it('按进度从高到低重排封面', () => {
    const { el } = mount('reader-shelf', multiSnap(), { sort: 'progress' });
    const ids = Array.from(el.querySelectorAll('.bzhm-wb-reader-shelf-item')).map((n) => n.dataset.id);
    expect(ids).toEqual(['b', 'c', 'a']);
  });
});

describe('reader-ai', () => {
  it('诚实空态，打开按钮走 open-entry', async () => {
    const { el, svc } = mount('reader-ai', okSnap());
    expect(el.textContent).toContain('AI 伴读');
    click(el, '[data-action="open"]');
    expect(svc.act).toHaveBeenCalledWith('reader', 'open-entry');
    await flush();
    expect(svc.openEntry).toHaveBeenCalledWith('reader');
  });
});
