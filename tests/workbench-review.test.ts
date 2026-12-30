/* ============================================================
 * bz home · 工作台 · bz Review（复习）域测试
 *
 * 覆盖：loadReview ok / empty / missing / error 与字段映射；
 *       actReview 成功 / 失败；10 个组件 mount（真实渲染 / 降级态 / 交互调 act）。
 * ============================================================ */
import { describe, expect, it, vi } from 'vitest';
import {
  actReview,
  emptyReviewSnap,
  loadReview,
} from '../src/workbench/provider-review';
import { REVIEW_WIDGETS } from '../src/workbench/widgets-review';
import type {
  ProviderDeps,
  ReviewSnap,
  WidgetContext,
  WidgetSettings,
  WorkbenchData,
  WorkbenchWidgetDef,
} from '../src/workbench/types';

const NOW = new Date(2026, 11, 18, 10, 0, 0).getTime();

/* ---------------- 假 App / 依赖 ---------------- */

function fakeApp(
  files: Record<string, string>,
  opts: {
    plugins?: Record<string, unknown>;
    manifests?: Record<string, unknown>;
  } = {},
): unknown {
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
    plugins: {
      manifests: opts.manifests ?? {},
      plugins: opts.plugins ?? {},
    },
  };
}

function makeDeps(app: unknown, runCommand?: (id: string) => boolean): ProviderDeps {
  return { app, runCommand, now: () => NOW };
}

/* ---------------- 样本数据 ---------------- */

const REVIEW_JSON = JSON.stringify([
  {
    id: 'r1',
    filePath: 'anki:guid:b1',
    name: '为什么不摘抄？',
    nextReviewDate: '2026-12-18 22:00:00',
    totalReviews: 1,
    reviewHistory: [{ timestamp: '2026-12-17T10:00:00Z', rating: 'good' }],
    card: {
      key: 'anki:guid:b1',
      bookTitle: '卡片笔记',
      text: '摘抄绕过自己的理解',
      mode: 'flashcard',
      qa: { q: '为什么不摘抄？', a: '摘抄绕过自己的理解' },
    },
  },
  {
    id: 'r2',
    filePath: 'anki:guid:b2',
    name: '逾期卡',
    nextReviewDate: '2026-12-17 09:00:00',
    totalReviews: 1,
    reviewHistory: [{ timestamp: '2026-12-16T10:00:00Z', rating: 'again' }],
    card: {
      key: 'anki:guid:b2',
      bookTitle: '卡片笔记',
      text: '逾期答案',
      mode: 'flashcard',
      qa: { q: '逾期问题？', a: '逾期答案' },
    },
  },
  {
    id: 'r3',
    filePath: 'manual:new1',
    name: '新卡',
    nextReviewDate: '2026-12-18 12:00:00',
    totalReviews: 0,
    reviewHistory: [],
    card: {
      key: 'manual:new1',
      bookTitle: '手动创建',
      text: '新卡答案',
      mode: 'flashcard',
      qa: { q: '新卡问题？', a: '新卡答案' },
    },
  },
  {
    id: 'r4',
    filePath: 'anki:guid:c1',
    name: '名句填空',
    nextReviewDate: '2026-12-18 09:00:00',
    totalReviews: 1,
    reviewHistory: [{ timestamp: '2026-07-20T10:00:00Z', rating: 'good' }],
    card: {
      key: 'anki:guid:c1',
      bookTitle: '古诗文',
      mode: 'cloze',
      cloze: { text: '问渠那得{{1}}。', blanks: ['为有源头活水来'] },
    },
  },
  {
    id: 'r5',
    filePath: 'manual:q1',
    name: '状态码解读',
    nextReviewDate: '2026-12-19 12:00:00',
    totalReviews: 0,
    reviewHistory: [],
    card: {
      key: 'manual:q1',
      bookTitle: 'HTTP 笔记',
      text: '状态码分类原文',
      mode: 'quiz',
      displayTitle: '5 开头状态码属于？',
    },
  },
]);

const QUIZ_JSON = JSON.stringify({
  'manual:q1': {
    questions: [
      {
        question: '5 开头状态码属于？',
        options: ['成功', '重定向', '客户端错误', '服务端错误'],
        correctIndices: [3],
        explain: '5 开头是服务端错误',
      },
    ],
  },
});

function reviewFiles(): Record<string, string> {
  return {
    '.obsidian/plugins/bz-review/manifest.json': JSON.stringify({ id: 'bz-review', name: 'bz Review', version: '0.1.0' }),
    '.obsidian/plugins/bz-review/data.json': JSON.stringify({ storagePath: 'bz-review/storage' }),
    'bz-review/storage/review.json': REVIEW_JSON,
    'bz-review/storage/review-quiz.json': QUIZ_JSON,
  };
}

/* ---------------- provider: 读取 ---------------- */

describe('loadReview', () => {
  it('已安装且有卡：字段映射与聚合口径', async () => {
    const snap = await loadReview(makeDeps(fakeApp(reviewFiles())));
    expect(snap.status).toBe('ok');

    // 到期 / 逾期 / 新卡 / 明天 / 未来（r1、r3、r4 今天到期；r3、r5 未复习新卡）
    expect(snap.due).toBe(3);
    expect(snap.overdue).toBe(1);
    expect(snap.todayNew).toBe(2);
    expect(snap.tomorrow).toBe(1);
    expect(snap.future).toBe(0);

    // 闪卡：flashcard / plain 带 qa
    expect(snap.flash).toHaveLength(3);
    expect(snap.flash[0]).toMatchObject({ q: '为什么不摘抄？', a: '摘抄绕过自己的理解', deck: '卡片笔记' });

    // 挖空：前后文 / 答案 / 提示
    expect(snap.cloze).toHaveLength(1);
    expect(snap.cloze[0]).toMatchObject({
      before: '问渠那得',
      answer: '为有源头活水来',
      after: '。',
    });

    // 做题：题库按钥匙拼接，选项 / 答案 / 解析
    expect(snap.quiz).toHaveLength(1);
    expect(snap.quiz[0]).toMatchObject({
      q: '5 开头状态码属于？',
      answer: 3,
      explain: '5 开头是服务端错误',
    });
    expect(snap.quiz[0].options).toHaveLength(4);

    // 牌组聚合
    const deckNames = snap.decks.map((d) => d.name);
    expect(deckNames).toEqual(expect.arrayContaining(['卡片笔记', '手动创建', '古诗文', 'HTTP 笔记']));
    const cardDeck = snap.decks.find((d) => d.name === '卡片笔记');
    expect(cardDeck?.total).toBe(2);
    expect(cardDeck?.due).toBe(2);

    // 评级分布与留存：good 2 / again 1 → 留存 2/3
    expect(snap.rated).toMatchObject({ again: 1, hard: 0, good: 2, easy: 0 });
    expect(snap.retention).toBeCloseTo(2 / 3);

    // 周 / 热力量表长度固定
    expect(snap.week).toHaveLength(7);
    expect(snap.heat).toHaveLength(28);
    expect(snap.reviewedToday).toBe(0);

    // 到期预测：[0] = 逾期 + 今天到期（r1/r2/r3/r4），[1] = 明天（r5），r4 超出 14 天不计
    expect(snap.forecast).toHaveLength(14);
    expect(snap.forecast[0]).toBe(4);
    expect(snap.forecast[1]).toBe(1);
    expect(snap.forecast.slice(2)).toEqual(Array.from({ length: 12 }, () => 0));
  });

  it('已安装但排期表为空：empty 诚实空态', async () => {
    const files = reviewFiles();
    files['bz-review/storage/review.json'] = '[]';
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('empty');
    expect(snap.message).toBe('还没有卡片');
    expect(snap.flash).toEqual([]);
    expect(snap.decks).toEqual([]);
  });

  it('插件未安装：missing', async () => {
    const snap = await loadReview(makeDeps(fakeApp({})));
    expect(snap.status).toBe('missing');
    expect(snap.message).toBe('bz Review 未启用');
  });

  it('落盘 JSON 损坏：error + message，不抛到上层', async () => {
    const files = reviewFiles();
    files['bz-review/storage/review.json'] = '{不是合法JSON';
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('error');
    expect(snap.message).toBeTruthy();
  });

  it('review.json 缺失但插件在：按 empty 处理', async () => {
    const files = reviewFiles();
    delete files['bz-review/storage/review.json'];
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('empty');
  });

  it('review.json 为 { items: [] } 外壳时同样解析', async () => {
    const files = reviewFiles();
    files['bz-review/storage/review.json'] = JSON.stringify({ items: JSON.parse(REVIEW_JSON) });
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('ok');
    expect(snap.flash.length).toBeGreaterThan(0);
    expect(snap.quiz.length).toBe(1);
  });

  it('storagePath 误配 .json 尾段时剥到所在目录', async () => {
    const files = reviewFiles();
    files['.obsidian/plugins/bz-review/data.json'] = JSON.stringify({ storagePath: 'bz-review/storage/review.json' });
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('ok');
    expect(snap.decks.length).toBeGreaterThan(0);
  });

  it('reviewHistory 非数组与 cloze 缺 blanks：防御分支不抛错', async () => {
    const items: Array<Record<string, unknown>> = JSON.parse(REVIEW_JSON);
    items[0].reviewHistory = null;
    const cloze = items.find((x) => (x.card as Record<string, unknown>).mode === 'cloze');
    if (cloze) delete (cloze.card as Record<string, Record<string, unknown>>).cloze!.blanks;
    const files = reviewFiles();
    files['bz-review/storage/review.json'] = JSON.stringify(items);
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('ok');
    expect(snap.cloze[0].answer).toBe('');
  });

  it('data.json 异常时回退缺省存储目录', async () => {
    const files = reviewFiles();
    files['.obsidian/plugins/bz-review/data.json'] = '[1,2,3]';
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('ok');
  });

  it('做题：只收单答案且下标合法的题，多选 / 越界 / 无答案 / 选项不足都不进卡片题库', async () => {
    const files = reviewFiles();
    files['bz-review/storage/review-quiz.json'] = JSON.stringify({
      'manual:q1': {
        questions: [
          { question: '单选', options: ['a', 'b'], correctIndices: [1], explain: '解析' },
          { question: '多选', options: ['a', 'b'], correctIndices: [0, 1], explain: '' },
          { question: '越界', options: ['a', 'b'], correctIndices: [5], explain: '' },
          { question: '无答案', options: ['a', 'b'], correctIndices: [], explain: '' },
          { question: '选项不够', options: ['a'], correctIndices: [0], explain: '' },
        ],
      },
    });
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.quiz.map((q) => q.q)).toEqual(['单选']);
    expect(snap.quiz[0]).toMatchObject({ answer: 1, explain: '解析' });
  });

  it('题库文件非对象时按空题库处理', async () => {
    const files = reviewFiles();
    files['bz-review/storage/review-quiz.json'] = '[1,2,3]';
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('ok');
    expect(snap.quiz).toEqual([]);
  });

  it('数值时间戳 / 纯日期字符串 / 外壳缺 items 均兼容', async () => {
    const items = [{
      id: 'r6',
      filePath: 'manual:r6',
      name: '数值时间',
      nextReviewDate: '2026-12-18',
      totalReviews: 1,
      reviewHistory: [{ timestamp: 1734432000000, rating: 'good' }],
      card: { bookTitle: '手动创建', mode: 'flashcard', qa: { q: '数值时间问题？', a: '答案' } },
    }];
    const files = reviewFiles();
    files['bz-review/storage/review.json'] = JSON.stringify(items);
    files['bz-review/storage/review-quiz.json'] = JSON.stringify({});
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('ok');
    expect(snap.due).toBeGreaterThan(0);

    files['bz-review/storage/review.json'] = JSON.stringify({ foo: [] });
    const empty = await loadReview(makeDeps(fakeApp(files)));
    expect(empty.status).toBe('empty');
  });
});

/* ---------------- provider: 动作 ---------------- */

describe('actReview', () => {
  function pluginInstance() {
    return {
      reviewApi: {
        addCards: vi.fn(async () => ({ added: 1, exists: 0, notFound: 0 })),
        openCardFlow: vi.fn(),
        focusCard: vi.fn(async () => undefined),
        startRound: vi.fn(async () => ({ started: true })),
        rateCard: vi.fn(async () => ({ ok: true })),
        openQuizPractice: vi.fn(),
        openPanel: vi.fn(async () => undefined),
      },
    };
  }

  it('open：调用插件 openPanel，不跑旧命令', async () => {
    const inst = pluginInstance();
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const runCommand = vi.fn(() => true);
    const res = await actReview(makeDeps(app, runCommand), 'open');
    expect(res.ok).toBe(true);
    expect(inst.reviewApi.openPanel).toHaveBeenCalled();
    expect(runCommand).not.toHaveBeenCalled();
  });

  it('start-session：按范围 / 牌组调用插件 startRound，不跑旧命令', async () => {
    const inst = pluginInstance();
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const runCommand = vi.fn(() => true);
    const res = await actReview(makeDeps(app, runCommand), 'start-session', { scope: 'overdue' });
    expect(res.ok).toBe(true);
    expect(inst.reviewApi.startRound).toHaveBeenCalledWith({ scope: 'overdue' });
    expect(runCommand).not.toHaveBeenCalled();
    const deck = await actReview(makeDeps(app, runCommand), 'start-session', { deck: '卡片笔记' });
    expect(deck.ok).toBe(true);
    expect(inst.reviewApi.startRound).toHaveBeenLastCalledWith({ deck: '卡片笔记' });
  });

  it('open-flow：插件门面可用 → ok 并调用 openCardFlow', async () => {
    const inst = pluginInstance();
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const res = await actReview(makeDeps(app), 'open-flow', { deck: '卡片笔记' });
    expect(res.ok).toBe(true);
    expect(inst.reviewApi.openCardFlow).toHaveBeenCalledWith({ bookTitle: '卡片笔记' });
  });

  it('add-card：入参齐全且新增成功 → ok；缺字段 / 无插件 → 失败', async () => {
    const inst = pluginInstance();
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const deps = makeDeps(app);

    const ok = await actReview(deps, 'add-card', { q: '问题？', a: '答案' });
    expect(ok.ok).toBe(true);
    expect(inst.reviewApi.addCards).toHaveBeenCalled();

    const missing = await actReview(deps, 'add-card', { q: '', a: '答案' });
    expect(missing.ok).toBe(false);
    expect(missing.message).toBeTruthy();

    const noPlugin = await actReview(makeDeps(fakeApp({})), 'add-card', { q: '问题？', a: '答案' });
    expect(noPlugin.ok).toBe(false);
    expect(noPlugin.message).toBe('bz Review 未启用');
  });

  it('focus-card：有钥匙 → ok；缺钥匙 / 无插件 → 失败', async () => {
    const inst = pluginInstance();
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const res = await actReview(makeDeps(app), 'focus-card', { key: 'anki:guid:b1' });
    expect(res.ok).toBe(true);
    expect(inst.reviewApi.focusCard).toHaveBeenCalledWith('anki:guid:b1');

    const noKey = await actReview(makeDeps(app), 'focus-card', {});
    expect(noKey.ok).toBe(false);
  });

  it('open：带钥匙走 focusCard；无命令且无钥匙 → 失败', async () => {
    const inst = pluginInstance();
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const byKey = await actReview(makeDeps(app), 'open', { key: 'anki:guid:b1' });
    expect(byKey.ok).toBe(true);
    expect(inst.reviewApi.focusCard).toHaveBeenCalledWith('anki:guid:b1');

    const noCmd = await actReview(makeDeps(fakeApp({})), 'open');
    expect(noCmd.ok).toBe(false);
    expect(noCmd.message).toContain('bz Review');
  });

  it('start-session：插件门面缺位 → 失败，不回落旧命令', async () => {
    const runCommand = vi.fn(() => true);
    const res = await actReview(makeDeps(fakeApp({}), runCommand), 'start-session');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('bz Review');
    expect(runCommand).not.toHaveBeenCalled();
  });

  it('add-card：额度为 0 视为未加入；显式钥匙原样透传', async () => {
    const inst = pluginInstance();
    inst.reviewApi.addCards = vi.fn(async () => ({ added: 0, exists: 1, notFound: 0 }));
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const deps = makeDeps(app);

    const existed = await actReview(deps, 'add-card', { q: '问题？', a: '答案', key: 'manual:home:custom' });
    expect(existed.ok).toBe(false);
    expect(existed.message).toBe('卡片已存在或未能加入');
    expect(inst.reviewApi.addCards).toHaveBeenCalledWith([
      expect.objectContaining({ key: 'manual:home:custom', qa: { q: '问题？', a: '答案' } }),
    ]);
  });

  it('rate：走 bz Review 的真实评级接口；无接口 / 参数非法 → 失败', async () => {
    const inst = pluginInstance();
    inst.reviewApi.rateCard = vi.fn(async () => ({ ok: true }));
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const ok = await actReview(makeDeps(app), 'rate', { id: 'r1', rating: 'good' });
    expect(ok.ok).toBe(true);
    expect(inst.reviewApi.rateCard).toHaveBeenCalledWith('r1', 'good');

    const rejected = await actReview(makeDeps(app), 'rate', { id: 'r1', rating: 'great' });
    expect(rejected.ok).toBe(false);

    const noApi = await actReview(makeDeps(fakeApp({})), 'rate', { id: 'r1', rating: 'good' });
    expect(noApi.ok).toBe(false);
    expect(noApi.message).toContain('bz Review');
  });

  it('submit-cloze：按对错映射成真实评级（good / again）', async () => {
    const inst = pluginInstance();
    inst.reviewApi.rateCard = vi.fn(async () => ({ ok: true }));
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    await actReview(makeDeps(app), 'submit-cloze', { id: 'c1', ok: true });
    expect(inst.reviewApi.rateCard).toHaveBeenLastCalledWith('c1', 'good');
    await actReview(makeDeps(app), 'submit-cloze', { id: 'c1', ok: false });
    expect(inst.reviewApi.rateCard).toHaveBeenLastCalledWith('c1', 'again');
  });

  it('open-quiz：调复习插件的真实做题练习入口', async () => {
    const inst = pluginInstance();
    const app = fakeApp({}, { plugins: { 'bz-review': inst } });
    const res = await actReview(makeDeps(app), 'open-quiz', {});
    expect(res.ok).toBe(true);
    expect(inst.reviewApi.openQuizPractice).toHaveBeenCalled();
  });

  it('纯界面动作（翻面 / 下一张）放行；submit-cloze / answer-quiz / plan 不再假成功；未知动作失败', async () => {
    const deps = makeDeps(fakeApp({}));
    for (const action of ['reveal', 'next-flash', 'next-cloze', 'next-quiz']) {
      const res = await actReview(deps, action);
      expect(res.ok).toBe(true);
    }
    expect((await actReview(deps, 'submit-cloze', {})).ok).toBe(false);
    expect((await actReview(deps, 'answer-quiz', {})).ok).toBe(false);
    expect((await actReview(deps, 'plan', {})).ok).toBe(false);
    const unknown = await actReview(deps, 'no-such-action');
    expect(unknown.ok).toBe(false);
    expect(unknown.message).toBe('未知动作');
  });
});

/* ---------------- 组件 mount ---------------- */

interface SvcSpy {
  act: ReturnType<typeof vi.fn>;
  toast: ReturnType<typeof vi.fn>;
  log: ReturnType<typeof vi.fn>;
}

function makeCtx(
  snap: ReviewSnap,
  svc: SvcSpy,
  settings: WidgetSettings = {},
): WidgetContext & { __cleanups: Array<() => void> } {
  const el = document.createElement('div');
  const card = document.createElement('div');
  card.append(el);
  const data = { review: snap, reader: {}, bill: {}, home: {}, loadedAt: 0 } as WorkbenchData;
  const def = REVIEW_WIDGETS[0];
  const cleanups: Array<() => void> = [];
  return {
    el,
    card,
    item: { iid: 't', id: def.id, w: 3, h: 2 },
    def,
    data,
    svc,
    settings,
    esc: (s: unknown): string =>
      String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)),
    interval: () => undefined,
    onCleanup: (fn) => cleanups.push(fn),
    rerender: () => undefined,
    __cleanups: cleanups,
  };
}

function svcSpy(): SvcSpy {
  return { act: vi.fn(async () => ({ ok: true })), toast: vi.fn(), log: vi.fn() };
}

async function okSnap(): Promise<ReviewSnap> {
  return loadReview(makeDeps(fakeApp(reviewFiles())));
}

const WIDGET_CASES: Array<{
  id: string;
  renderText: string;
  act?: string;
  selector?: string;
  fillInputs?: boolean;
}> = [
  { id: 'review-plan', renderText: '已逾期', act: 'start-session', selector: '[data-act="plan"]' },
  { id: 'review-decks', renderText: '卡片笔记', act: 'start-session', selector: '[data-act="deck"]' },
  { id: 'review-flash', renderText: '显示答案' },
  { id: 'review-cloze', renderText: '问渠那得', act: 'submit-cloze', selector: '[data-act="submit"]', fillInputs: true },
  { id: 'review-quiz', renderText: '5 开头状态码属于？' },
  { id: 'review-streak', renderText: '天连续打卡', act: 'open', selector: '[data-act="open"]' },
  { id: 'review-heat', renderText: '近 28 天' },
  { id: 'review-newcard', renderText: '加入牌组' },
  { id: 'review-forecast', renderText: '今天' },
  { id: 'review-today', renderText: '待复习', act: 'start-session', selector: '[data-act="start"]' },
  { id: 'review-ratings', renderText: '记住了' },
];

describe('REVIEW_WIDGETS 组件', () => {
  it('注册数量与 id 与契约一致', () => {
    expect(REVIEW_WIDGETS).toHaveLength(11);
    expect(REVIEW_WIDGETS.map((w) => w.id)).toEqual([
      'review-plan', 'review-decks', 'review-flash', 'review-cloze',
      'review-quiz', 'review-streak', 'review-heat', 'review-newcard',
      'review-forecast', 'review-today', 'review-ratings',
    ]);
  });

  for (const c of WIDGET_CASES) {
    const def = REVIEW_WIDGETS.find((w) => w.id === c.id) as WorkbenchWidgetDef;

    it(`${c.id}：真实数据渲染`, async () => {
      const snap = await okSnap();
      const svc = svcSpy();
      const ctx = makeCtx(snap, svc);
      def.mount(ctx);
      expect(ctx.el.textContent).toContain(c.renderText);
    });

    it(`${c.id}：missing 降级态`, () => {
      const svc = svcSpy();
      const ctx = makeCtx(emptyReviewSnap('missing', 'bz Review 未启用'), svc);
      def.mount(ctx);
      expect(ctx.el.textContent).toContain('bz Review 未启用');
      expect(ctx.el.querySelector('.bzhm-wb-state')).not.toBeNull();
    });

    it(`${c.id}：empty 降级态`, () => {
      const svc = svcSpy();
      const ctx = makeCtx(emptyReviewSnap('empty', '还没有卡片'), svc);
      def.mount(ctx);
      expect(ctx.el.textContent).toContain('还没有卡片');
    });

    if (c.selector && c.act) {
      it(`${c.id}：交互调用 svc.act`, async () => {
        const snap = await okSnap();
        const svc = svcSpy();
        const ctx = makeCtx(snap, svc);
        def.mount(ctx);

        if (c.fillInputs) {
          const inputs = ctx.el.querySelectorAll('input');
          inputs[0].value = '为有源头活水来';
          inputs[0].dispatchEvent(new Event('input'));
        }
        const btn = ctx.el.querySelector(c.selector) as HTMLElement;
        expect(btn).not.toBeNull();
        btn.click();
        await Promise.resolve();
        expect(svc.act).toHaveBeenCalledWith('review', c.act, expect.objectContaining({}));
        ctx.__cleanups.forEach((fn) => fn());
      });
    }
  }

  it('flash：翻面后出现答案与评级按钮', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-flash');
    const reveal = ctx.el.querySelector('[data-act="reveal"]') as HTMLElement;
    reveal.click();
    await Promise.resolve();
    expect(ctx.el.textContent).toContain('摘抄绕过自己的理解');
    expect(ctx.el.querySelectorAll('[data-act="rate"]')).toHaveLength(4);
  });

  it('flash：题目与答案在滚动区，评级按钮 / 显示答案按钮固定在滚动区外的卡片底部', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-flash');
    const card = ctx.el.querySelector('.bzhm-wb-review-flash-card') as HTMLElement;
    const frontScroll = card.querySelector('.bzhm-wb-review-flash-scroll') as HTMLElement;
    expect(frontScroll).not.toBeNull();
    expect(frontScroll.parentElement).toBe(card);
    expect(frontScroll.querySelector('.bzhm-wb-review-flash-q')).not.toBeNull();
    const reveal = card.querySelector('[data-act="reveal"]') as HTMLElement;
    expect(reveal).not.toBeNull();
    expect(frontScroll.contains(reveal)).toBe(false);

    reveal.click();
    await Promise.resolve();
    const backCard = ctx.el.querySelector('.bzhm-wb-review-flash-card') as HTMLElement;
    const backScroll = backCard.querySelector('.bzhm-wb-review-flash-scroll') as HTMLElement;
    expect(backScroll).not.toBeNull();
    expect(backScroll.parentElement).toBe(backCard);
    expect(backScroll.querySelector('.bzhm-wb-review-flash-q')).not.toBeNull();
    expect(backScroll.querySelector('.bzhm-wb-review-flash-a')).not.toBeNull();
    const rate = backCard.querySelector('.bzhm-wb-review-rate') as HTMLElement;
    expect(rate).not.toBeNull();
    expect(rate.parentElement).toBe(backCard);
    expect(backScroll.contains(rate)).toBe(false);
    expect(rate.querySelectorAll('[data-act="rate"]')).toHaveLength(4);
    expect(ctx.el.querySelector('.bzhm-wb-review-flash')?.classList.contains('is-revealed')).toBe(true);
  });

  it('flash：滚动区内容溢出时带底部渐隐，滚到底撤掉渐隐', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-flash');
    (ctx.el.querySelector('[data-act="reveal"]') as HTMLElement).click();
    await Promise.resolve();
    const sc = ctx.el.querySelector('.bzhm-wb-review-flash-scroll') as HTMLElement;
    Object.defineProperty(sc, 'clientHeight', { value: 80, configurable: true });
    Object.defineProperty(sc, 'scrollHeight', { value: 120, configurable: true });
    sc.scrollTop = 0;
    sc.dispatchEvent(new Event('scroll'));
    expect(sc.classList.contains('bzhm-wb-fade')).toBe(true);
    expect(sc.hasAttribute('data-wb-at-end')).toBe(false);
    sc.scrollTop = 40;
    sc.dispatchEvent(new Event('scroll'));
    expect(sc.hasAttribute('data-wb-at-end')).toBe(true);
  });

  it('quiz：卡片里直接刷题——点错标红标绿、出解析、统计答对，最后一题后从头再来', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-quiz');

    expect(ctx.el.textContent).toContain('5 开头状态码属于？');
    expect(ctx.el.textContent).toContain('1/1');
    expect(ctx.el.querySelectorAll('[data-act="pick"]')).toHaveLength(4);
    expect(ctx.el.querySelector('[data-act="next"]')).toBeNull();
    // 不点选项不会去调复习面板
    expect(svc.act).not.toHaveBeenCalled();

    // 选错（A 成功）
    (ctx.el.querySelector('[data-act="pick"][data-i="0"]') as HTMLElement).click();
    expect(ctx.el.querySelector('[data-act="pick"][data-i="0"]')?.classList.contains('is-no')).toBe(true);
    expect(ctx.el.querySelector('[data-act="pick"][data-i="3"]')?.classList.contains('is-ok')).toBe(true);
    expect(ctx.el.textContent).toContain('5 开头是服务端错误');
    expect(ctx.el.textContent).toContain('答对 0/1');
    expect(ctx.el.querySelectorAll('[data-act="pick"][disabled]')).toHaveLength(4);

    // 最后一题：按钮是从头再来，点了回到未作答状态
    const nextBtn = ctx.el.querySelector('[data-act="next"]') as HTMLElement;
    expect(nextBtn.textContent).toBe('从头再来');
    nextBtn.click();
    expect(ctx.el.textContent).toContain('点选项看对错与解析');
    expect(ctx.el.querySelector('.bzhm-wb-review-quiz-explain')).toBeNull();

    // 选对（D 服务端错误）
    (ctx.el.querySelector('[data-act="pick"][data-i="3"]') as HTMLElement).click();
    expect(ctx.el.textContent).toContain('答对 1/1');
    expect(ctx.el.querySelector('[data-act="pick"][data-i="3"]')?.classList.contains('is-ok')).toBe(true);

    // 去复习面板仍走真实 open-quiz
    (ctx.el.querySelector('[data-act="open-quiz"]') as HTMLElement).click();
    await Promise.resolve();
    expect(svc.act).toHaveBeenCalledWith('review', 'open-quiz', expect.objectContaining({}));
    ctx.__cleanups.forEach((fn) => fn());
  });

  it('quiz：多题时「下一题」推进进度并累计答对', async () => {
    const files = reviewFiles();
    files['bz-review/storage/review-quiz.json'] = JSON.stringify({
      'manual:q1': {
        questions: [
          { question: '第一题？', options: ['对', '错'], correctIndices: [0], explain: '' },
          { question: '第二题？', options: ['甲', '乙', '丙'], correctIndices: [2], explain: '' },
        ],
      },
    });
    const snap = await loadReview(makeDeps(fakeApp(files)));
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-quiz');
    expect(ctx.el.textContent).toContain('第一题？');
    (ctx.el.querySelector('[data-act="pick"][data-i="0"]') as HTMLElement).click();
    const next = ctx.el.querySelector('[data-act="next"]') as HTMLElement;
    expect(next.textContent).toBe('下一题');
    next.click();
    expect(ctx.el.textContent).toContain('第二题？');
    expect(ctx.el.textContent).toContain('2/2');
    expect(ctx.el.textContent).toContain('答对 1/1');
    (ctx.el.querySelector('[data-act="pick"][data-i="1"]') as HTMLElement).click();
    expect(ctx.el.textContent).toContain('答对 1/2');
    ctx.__cleanups.forEach((fn) => fn());
  });

  it('quiz：本地作答状态在数据刷新重挂后还在', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-quiz');
    (ctx.el.querySelector('[data-act="pick"][data-i="3"]') as HTMLElement).click();
    expect(ctx.el.textContent).toContain('答对 1/1');
    // 同 el 再挂一次（模拟其他域刷新触发整卡重挂）
    const ctx2 = { ...ctx, data: { ...ctx.data } };
    defMount(ctx2, 'review-quiz');
    expect(ctx2.el.textContent).toContain('答对 1/1');
    expect(ctx2.el.querySelector('[data-act="pick"][data-i="3"]')?.classList.contains('is-ok')).toBe(true);
    ctx.__cleanups.forEach((fn) => fn());
  });

  it('cloze：提交后按答案判分并显示下一题', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-cloze');
    const inp = ctx.el.querySelector('input') as HTMLInputElement;
    inp.value = '为有源头活水来';
    inp.dispatchEvent(new Event('input'));
    (ctx.el.querySelector('[data-act="submit"]') as HTMLElement).click();
    await Promise.resolve();
    expect(ctx.el.textContent).toContain('回答正确');
    expect(svc.act).toHaveBeenCalledWith('review', 'submit-cloze', expect.objectContaining({ ok: true }));
    (ctx.el.querySelector('[data-act="next"]') as HTMLElement).click();
    await Promise.resolve();
    expect(svc.act).toHaveBeenCalledWith('review', 'next-cloze', {});
  });

  it('decks 与 retention：域正常但无牌组时空态', () => {
    const snap = emptyReviewSnap('ok');
    for (const id of ['review-decks']) {
      const svc = svcSpy();
      const ctx = makeCtx(snap, svc);
      defMount(ctx, id);
      expect(ctx.el.textContent).toContain('还没有牌组');
    }
  });

  it('flash / cloze 没有到期卡时给诚实空态；quiz 题库为空时给提示', async () => {
    const snap = await okSnap();
    snap.flash = [];
    snap.cloze = [];
    snap.quiz = [];
    for (const [id, text] of [
      ['review-flash', '今天没有到期的闪卡'],
      ['review-cloze', '今天没有到期的挖空卡'],
      ['review-quiz', '题库还是空的'],
    ] as const) {
      const svc = svcSpy();
      const ctx = makeCtx(snap, svc);
      defMount(ctx, id);
      expect(ctx.el.textContent).toContain(text);
    }
  });

  it('flash / cloze 只列到期可评级的卡，未到期的卡不出现', async () => {
    const snap = await okSnap();
    snap.flash = snap.flash.map((c) => ({ ...c, due: false }));
    snap.cloze = snap.cloze.map((c) => ({ ...c, due: false }));
    for (const [id, text] of [
      ['review-flash', '今天没有到期的闪卡'],
      ['review-cloze', '今天没有到期的挖空卡'],
    ] as const) {
      const svc = svcSpy();
      const ctx = makeCtx(snap, svc);
      defMount(ctx, id);
      expect(ctx.el.textContent).toContain(text);
    }
  });

  it('flash：评级被插件拒绝时内联提示且不翻卡', async () => {
    const snap = await okSnap();
    const svc = {
      act: vi.fn(async () => ({ ok: false, message: '评级需在复习面板内完成' })),
      toast: vi.fn(),
      log: vi.fn(),
    };
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-flash');
    (ctx.el.querySelector('[data-act="reveal"]') as HTMLElement).click();
    await Promise.resolve();
    (ctx.el.querySelector('[data-act="rate"][data-key="good"]') as HTMLElement).click();
    await Promise.resolve();
    expect(ctx.el.textContent).toContain('评级需在复习面板内完成');
    expect(ctx.el.querySelector('.bzhm-wb-review-hint')).not.toBeNull();
  });

  it('error 降级态：显示读取失败', () => {
    const svc = svcSpy();
    const ctx = makeCtx(emptyReviewSnap('error', 'review.json 解析失败'), svc);
    defMount(ctx, 'review-today');
    expect(ctx.el.textContent).toContain('读取失败');
  });

  it('decks：打开失败时内联提示', async () => {
    const snap = await okSnap();
    const svc = {
      act: vi.fn(async () => ({ ok: false, message: 'bz Review 未启用' })),
      toast: vi.fn(),
      log: vi.fn(),
    };
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-decks');
    (ctx.el.querySelector('[data-act="deck"]') as HTMLElement).click();
    await Promise.resolve();
    expect(ctx.el.textContent).toContain('bz Review 未启用');
  });

  it('flash：评级成功后进入下一张', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    const ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-flash');
    (ctx.el.querySelector('[data-act="reveal"]') as HTMLElement).click();
    await Promise.resolve();
    (ctx.el.querySelector('[data-act="rate"][data-key="good"]') as HTMLElement).click();
    await Promise.resolve();
    expect(svc.act).toHaveBeenCalledWith('review', 'rate', expect.objectContaining({ rating: 'good' }));
    expect(ctx.el.textContent).toContain('2 / 3');
  });
});

/* ---------------- provider: 到期预测边界 ---------------- */

describe('loadReview forecast 聚合', () => {
  function forecastItem(id: string, date: string): Record<string, unknown> {
    return {
      id,
      filePath: `manual:${id}`,
      name: id,
      nextReviewDate: date,
      totalReviews: 1,
      reviewHistory: [{ timestamp: '2026-12-10T10:00:00Z', rating: 'good' }],
      card: { bookTitle: '手动创建', mode: 'flashcard', qa: { q: `${id}？`, a: '答案' } },
    };
  }

  it('逾期 / 今天 / 第 13 天入桶；第 14 天与完成 / 暂停卡不计', async () => {
    const items = [
      forecastItem('ov', '2026-12-17 09:00:00'),
      forecastItem('today', '2026-12-18 12:00:00'),
      forecastItem('d1', '2026-12-19 12:00:00'),
      forecastItem('d3', '2026-12-21 12:00:00'),
      forecastItem('d13', '2026-12-31 12:00:00'),
      forecastItem('d14', '2027-01-01 12:00:00'),
      { ...forecastItem('done', '2026-12-19 12:00:00'), completed: true },
      { ...forecastItem('susp', '2026-12-19 12:00:00'), suspended: true },
    ];
    const files = reviewFiles();
    files['bz-review/storage/review.json'] = JSON.stringify(items);
    files['bz-review/storage/review-quiz.json'] = '{}';
    const snap = await loadReview(makeDeps(fakeApp(files)));
    expect(snap.status).toBe('ok');
    expect(snap.forecast).toEqual([2, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  });
});

/* ---------------- 组件：设置项与空态 ---------------- */

function defOf(id: string): WorkbenchWidgetDef {
  return REVIEW_WIDGETS.find((w) => w.id === id) as WorkbenchWidgetDef;
}

function snapWithDecks(n: number): ReviewSnap {
  const snap = emptyReviewSnap('ok');
  snap.decks = Array.from({ length: n }, (_, i) => ({
    id: `d${i}`,
    name: `牌组 ${i + 1}`,
    due: i,
    total: 10,
    retention: 0.9,
  }));
  return snap;
}

describe('新组件设置与空态', () => {
  it('设置项声明：forecast 7/14 默认 7；heat 7/14/28 默认 28；decks 上限默认全部', () => {
    const fc = defOf('review-forecast');
    expect(fc.settings?.map((s) => s.key)).toEqual(['days']);
    const fcDays = fc.settings?.[0];
    expect(fcDays?.type).toBe('select');
    expect(fcDays?.default).toBe('7');
    expect(fcDays?.options?.map((o) => o.value)).toEqual(['7', '14']);

    const heatDays = defOf('review-heat').settings?.[0];
    expect(heatDays?.key).toBe('days');
    expect(heatDays?.default).toBe('28');
    expect(heatDays?.options?.map((o) => o.value)).toEqual(['7', '14', '28']);

    const max = defOf('review-decks').settings?.[0];
    expect(max?.key).toBe('max');
    expect(max?.default).toBe('all');

    expect(defOf('review-today').settings ?? []).toEqual([]);
    expect(defOf('review-ratings').settings ?? []).toEqual([]);
  });

  it('forecast：默认 7 根柱，设置 14 天渲染 14 根', async () => {
    const snap = await okSnap();
    const svc = svcSpy();
    let ctx = makeCtx(snap, svc);
    defMount(ctx, 'review-forecast');
    expect(ctx.el.querySelectorAll('.bzhm-wb-review-fc-col')).toHaveLength(7);

    ctx = makeCtx(snap, svc, { days: '14' });
    defMount(ctx, 'review-forecast');
    expect(ctx.el.querySelectorAll('.bzhm-wb-review-fc-col')).toHaveLength(14);
  });

  it('forecast：全 0 时空态', () => {
    const snap = emptyReviewSnap('ok');
    snap.forecast = Array.from({ length: 14 }, () => 0);
    const ctx = makeCtx(snap, svcSpy());
    defMount(ctx, 'review-forecast');
    expect(ctx.el.textContent).toContain('近期没有到期卡片');
  });

  it('heat：设置 7 天只渲染 7 格并显示近 7 天', () => {
    const snap = emptyReviewSnap('ok');
    snap.heat = Array.from({ length: 28 }, (_, i) => i % 3);
    const ctx = makeCtx(snap, svcSpy(), { days: '7' });
    defMount(ctx, 'review-heat');
    expect(ctx.el.querySelectorAll('.bzhm-wb-review-heat-cell:not(.is-blank)')).toHaveLength(7);
    expect(ctx.el.textContent).toContain('近 7 天');
  });

  it('decks：设置上限 5 只渲染 5 个牌组', () => {
    const ctx = makeCtx(snapWithDecks(12), svcSpy(), { max: '5' });
    defMount(ctx, 'review-decks');
    expect(ctx.el.querySelectorAll('.bzhm-wb-review-deck')).toHaveLength(5);
  });

  it('ratings：全 0 时空态；有数据时四档齐全', async () => {
    const empty = emptyReviewSnap('ok');
    let ctx = makeCtx(empty, svcSpy());
    defMount(ctx, 'review-ratings');
    expect(ctx.el.textContent).toContain('还没有评分记录');

    const snap = await okSnap();
    ctx = makeCtx(snap, svcSpy());
    defMount(ctx, 'review-ratings');
    expect(ctx.el.textContent).toContain('忘了');
    expect(ctx.el.textContent).toContain('简单');
    expect(ctx.el.textContent).toContain('记住了');
  });

  it('today：待复习 = 到期 + 新卡，并展示已复习与逾期', async () => {
    const snap = await okSnap();
    const ctx = makeCtx(snap, svcSpy());
    defMount(ctx, 'review-today');
    const big = ctx.el.querySelector('.bzhm-wb-review-today-big');
    expect(big?.textContent).toBe('6');
    expect(ctx.el.textContent).toContain('已复习');
    expect(ctx.el.textContent).toContain('逾期');
  });
});

function defMount(ctx: WidgetContext, id: string): void {
  const def = REVIEW_WIDGETS.find((w) => w.id === id) as WorkbenchWidgetDef;
  def.mount(ctx);
}
