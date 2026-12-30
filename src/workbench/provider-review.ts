/* ============================================================
 * bz home · 工作台 · bz Review（复习）域 provider
 *
 * 只读契约：
 *  - 插件未安装 / 未启用 → status 'missing'
 *  - 已安装但排期表为空 → status 'empty'
 *  - 落盘 JSON 解析失败 → status 'error' + message
 *  - 真实数据里没有的类别（如无来源的 AI 做题）给空数组，不编造
 *
 * 数据来源（与 bz-review 源码同口径）：
 *  - 插件目录 data.json → storagePath（缺省 bz-review/storage）
 *  - <storagePath>/review.json：排期条目数组（或 { items: [] }）
 *  - <storagePath>/review-quiz.json：按卡片钥匙索引的选择题库
 * ============================================================ */
import { invokeDomainApi, reviewLink } from './links';
import type {
  ActionResult,
  ProviderDeps,
  ReviewClozeCard,
  ReviewDeck,
  ReviewFlashCard,
  ReviewQuizCard,
  ReviewSnap,
  SourceStatus,
} from './types';

const PLUGIN_ID = 'bz-review';
const FALLBACK_DIR = 'bz-review/storage';
const DAY_MS = 86_400_000;
/** 到期预测桶位数：[0] 今天（含逾期），[1..13] 未来 1–13 天 */
const FORECAST_DAYS = 14;

/* ---------------- 落盘原始形状（宽松收口） ---------------- */

interface RawQa {
  q?: unknown;
  a?: unknown;
}

interface RawCloze {
  text?: unknown;
  blanks?: unknown;
}

interface RawCard {
  key?: unknown;
  bookTitle?: unknown;
  chapterTitle?: unknown;
  text?: unknown;
  displayTitle?: unknown;
  comment?: unknown;
  mode?: unknown;
  qa?: RawQa;
  cloze?: RawCloze;
}

interface RawHistory {
  timestamp?: unknown;
  rating?: unknown;
}

interface RawItem {
  id?: unknown;
  filePath?: unknown;
  name?: unknown;
  deck?: unknown;
  nextReviewDate?: unknown;
  lastReviewed?: unknown;
  completed?: unknown;
  suspended?: unknown;
  totalReviews?: unknown;
  reviewHistory?: unknown;
  card?: RawCard;
}

interface RawQuizQuestion {
  question?: unknown;
  options?: unknown;
  correctIndices?: unknown;
  explain?: unknown;
}

type RawQuizBank = Record<string, { questions?: unknown }>;

/* ---------------- App 内部形状（obsidian 未公开部分收口一处） ---------------- */

interface VaultAdapter {
  exists?: (path: string) => Promise<boolean>;
  read?: (path: string) => Promise<unknown>;
}

interface AppShape {
  vault?: { configDir?: unknown; adapter?: VaultAdapter };
  plugins?: {
    plugins?: Record<string, unknown>;
    manifests?: Record<string, unknown>;
  };
}

function asApp(app: unknown): AppShape {
  return app as AppShape;
}

function configDirOf(app: AppShape): string {
  const raw = app.vault?.configDir;
  if (typeof raw !== 'string' || !raw.trim()) return '.' + 'obsidian';
  return raw.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function pluginDirOf(app: AppShape, configDir: string): string {
  const dir = (app.plugins?.manifests?.[PLUGIN_ID] as { dir?: unknown } | undefined)?.dir;
  if (typeof dir === 'string' && dir.trim()) return dir.trim().replace(/^\/+|\/+$/g, '');
  return `${configDir}/plugins/${PLUGIN_ID}`;
}

interface ReadOutcome {
  ok: boolean;
  data: unknown;
  missing: boolean;
}

async function readJson(app: AppShape, path: string): Promise<ReadOutcome> {
  const adapter = app.vault?.adapter;
  if (!adapter?.exists || !adapter.read) return { ok: false, data: undefined, missing: true };
  try {
    if (!(await adapter.exists(path))) return { ok: false, data: undefined, missing: true };
    const raw = await adapter.read(path);
    if (typeof raw !== 'string') return { ok: false, data: undefined, missing: true };
    return { ok: true, data: JSON.parse(raw), missing: false };
  } catch {
    return { ok: false, data: undefined, missing: false };
  }
}

/* ---------------- 时间口径（与 timeline/collect.ts 一致） ---------------- */

function parseWhen(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value < 1e11 ? value * 1000 : value;
  }
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (!s) return null;
  const dayOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dayOnly) {
    return new Date(Number(dayOnly[1]), Number(dayOnly[2]) - 1, Number(dayOnly[3])).getTime();
  }
  const local = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (local) {
    return new Date(
      Number(local[1]), Number(local[2]) - 1, Number(local[3]),
      Number(local[4]), Number(local[5]), Number(local[6] ?? 0),
    ).getTime();
  }
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? parsed : null;
}

function dayStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 自然日差：负数逾期，0 今天，1 明天；拿不准 null */
function dayDiff(iso: unknown, now: number): number | null {
  const t = parseWhen(iso);
  if (t === null) return null;
  return Math.round((dayStart(t) - dayStart(now)) / DAY_MS);
}

function normalizeDir(value: unknown): string {
  let dir = typeof value === 'string' ? value.trim().replace(/\\/g, '/').replace(/\/+$/, '') : '';
  if (/\.json$/i.test(dir)) {
    const idx = dir.lastIndexOf('/');
    dir = idx >= 0 ? dir.slice(0, idx) : '';
  }
  return dir || FALLBACK_DIR;
}

/** 未知值安全转字符串：只收字符串 / 有限数字，其余归空串，避免对象落进字符串 */
function str(v: unknown): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function reviewItemsOf(data: unknown): RawItem[] {
  if (Array.isArray(data)) {
    return data.filter((x): x is RawItem => !!x && typeof x === 'object');
  }
  const list = (data as Record<string, unknown> | undefined)?.items;
  return Array.isArray(list)
    ? list.filter((x): x is RawItem => !!x && typeof x === 'object')
    : [];
}

/* ---------------- 缺省快照 ---------------- */

/** 一份空快照；status 与 message 由调用方按降级口径给 */
export function emptyReviewSnap(status: SourceStatus = 'empty', message?: string): ReviewSnap {
  return {
    status,
    message,
    due: 0,
    overdue: 0,
    todayNew: 0,
    tomorrow: 0,
    future: 0,
    streak: 0,
    retention: 0,
    reviewedToday: 0,
    decks: [],
    week: Array.from({ length: 7 }, () => 0),
    forecast: [],
    heat: Array.from({ length: 28 }, () => 0),
    flash: [],
    cloze: [],
    quiz: [],
    rated: { again: 0, hard: 0, good: 0, easy: 0 },
  };
}

/* ---------------- 读取与映射 ---------------- */

interface DeckAgg {
  id: string;
  name: string;
  due: number;
  total: number;
  goodEasy: number;
  rated: number;
}

function buildSnap(items: RawItem[], bank: RawQuizBank, now: number): ReviewSnap {
  const snap = emptyReviewSnap('ok');
  const deckMap = new Map<string, DeckAgg>();
  const dayCount = new Map<string, number>();
  const forecast = Array.from({ length: FORECAST_DAYS }, () => 0);
  const ratedKeys = new Set(['again', 'hard', 'good', 'easy']);
  let ratedTotal = 0;
  let goodEasy = 0;

  for (const it of items) {
    const card = it.card && typeof it.card === 'object' ? it.card : ({} as RawCard);
    const history: RawHistory[] = Array.isArray(it.reviewHistory)
      ? it.reviewHistory.filter((x): x is RawHistory => !!x && typeof x === 'object')
      : [];
    const completed = it.completed === true;
    const suspended = it.suspended === true;

    let hCount = 0;
    let deckGoodEasy = 0;
    let deckRated = 0;

    for (const h of history) {
      const ts = parseWhen(h.timestamp);
      const rating = typeof h.rating === 'string' ? h.rating : '';
      if (ts !== null) {
        hCount += 1;
        const key = dayKey(ts);
        dayCount.set(key, (dayCount.get(key) ?? 0) + 1);
      }
      if (rating && ratedKeys.has(rating)) {
        ratedTotal += 1;
        deckRated += 1;
        if (rating === 'good' || rating === 'easy') {
          goodEasy += 1;
          deckGoodEasy += 1;
        }
        const bucket = rating as 'again' | 'hard' | 'good' | 'easy';
        snap.rated[bucket] = (snap.rated[bucket] ?? 0) + 1;
      }
    }

    const isNew = (Number(it.totalReviews) || 0) === 0 && hCount === 0;
    const diff = completed || suspended ? null : dayDiff(it.nextReviewDate, now);

    if (diff !== null) {
      if (diff < 0) snap.overdue += 1;
      else if (diff === 0) snap.due += 1;
      else if (diff === 1) snap.tomorrow += 1;
      else snap.future += 1;
      // 预测桶：逾期与今天到期合并进 [0]；超出 14 天的不进预测
      if (diff <= 0) forecast[0] += 1;
      else if (diff < FORECAST_DAYS) forecast[diff] += 1;
    }
    if (isNew) snap.todayNew += 1;

    const ownDeck = str(it.deck).trim();
    const bookDeck = str(card.bookTitle).trim();
    const fp = str(it.filePath);
    const cut = fp.lastIndexOf('/');
    const hasCard = !!card && Object.keys(card).length > 0;
    const deckName = ownDeck
      || (hasCard ? (bookDeck || '未分组') : (fp ? (cut > 0 ? fp.slice(0, cut) : '根目录') : '未分组'));
    const deck = deckMap.get(deckName) ?? {
      id: deckName,
      name: deckName,
      due: 0,
      total: 0,
      goodEasy: 0,
      rated: 0,
    };
    deck.total += 1;
    if (diff !== null && diff <= 0) deck.due += 1;
    deck.goodEasy += deckGoodEasy;
    deck.rated += deckRated;
    deckMap.set(deckName, deck);

    /* ---- 闪卡 / 挖空 / 做题映射 ---- */
    const mode = str(card.mode).trim();
    const qa = card.qa && typeof card.qa === 'object' ? card.qa : null;
    const rawQ = str(qa?.q ?? card.displayTitle ?? it.name).trim();
    const rawA = str(qa?.a ?? card.text).trim();
    const cardId = str(it.id ?? it.filePath ?? rawQ).trim();
    /* 可评级 = 未完成、未暂停、今天到期或已逾期（bz-review 评级门禁同口径：未来日期会被拒） */
    const rateable = !completed && !suspended && (diff === null || diff <= 0);

    if (rawQ && (mode === 'flashcard' || mode === 'plain')) {
      const flash: ReviewFlashCard = { id: cardId, q: rawQ, a: rawA, deck: deckName, due: rateable };
      snap.flash.push(flash);
    }

    const cloze = card.cloze;
    if (mode === 'cloze' && cloze && typeof cloze.text === 'string') {
      const blank = Array.isArray(cloze.blanks) && cloze.blanks[0] != null
        ? str(cloze.blanks[0])
        : '';
      const m = /\{\{\d+\}\}/.exec(cloze.text);
      if (m) {
        const before = cloze.text.slice(0, m.index).trim();
        const after = cloze.text.slice(m.index + m[0].length).trim();
        const item: ReviewClozeCard = {
          id: cardId,
          before,
          answer: blank,
          after,
          hint: str(card.comment ?? card.chapterTitle).trim(),
          due: rateable,
        };
        snap.cloze.push(item);
      }
    }

    const key = str(card.key ?? it.filePath).trim();
    const entry = bank[key] as { questions?: RawQuizQuestion[] } | undefined;
    if (entry && Array.isArray(entry.questions)) {
      for (const qz of entry.questions) {
        const options = Array.isArray(qz.options) ? qz.options.map(str) : [];
        /* 卡片里是点选判分，只收「单答案且下标合法」的题；多选题留给复习面板里练 */
        const correct = Array.isArray(qz.correctIndices) ? qz.correctIndices.map((v) => Number(v)) : [];
        if (options.length < 2 || correct.length !== 1) continue;
        const ans = correct[0];
        if (!Number.isInteger(ans) || ans < 0 || ans >= options.length) continue;
        const quiz: ReviewQuizCard = {
          id: `${key}:${snap.quiz.length}`,
          q: str(qz.question).trim(),
          options,
          answer: ans,
          explain: str(qz.explain).trim(),
        };
        snap.quiz.push(quiz);
      }
    }
  }

  snap.decks = [...deckMap.values()].map((d): ReviewDeck => ({
    id: d.id,
    name: d.name,
    due: d.due,
    total: d.total,
    retention: d.rated > 0 ? d.goodEasy / d.rated : undefined,
    color: undefined,
  }));

  /* ---- 连续打卡：今天没复习就从昨天起算，同日去重 ---- */
  const daySet = new Set(dayCount.keys());
  let cursor = dayStart(now);
  if (!daySet.has(dayKey(cursor))) cursor -= DAY_MS;
  let streak = 0;
  while (daySet.has(dayKey(cursor))) {
    streak += 1;
    cursor -= DAY_MS;
  }
  snap.streak = streak;

  /* ---- 近 7 / 28 天复习量 ---- */
  const buckets = (days: number): number[] => {
    const out: number[] = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const t = dayStart(now) - i * DAY_MS;
      out.push(dayCount.get(dayKey(t)) ?? 0);
    }
    return out;
  };
  snap.week = buckets(7);
  snap.heat = buckets(28);
  snap.reviewedToday = dayCount.get(dayKey(now)) ?? 0;
  snap.retention = ratedTotal > 0 ? goodEasy / ratedTotal : 0;
  snap.forecast = forecast;

  return snap;
}

/** 读取 bz Review 排期表；缺失 / 空 / 错误各自落到对应 status */
export async function loadReview(deps: ProviderDeps): Promise<ReviewSnap> {
  const app = asApp(deps.app);
  const configDir = configDirOf(app);

  const installed = await reviewInstalled(app, configDir);
  if (!installed) return emptyReviewSnap('missing', 'bz Review 未启用');

  const dir = pluginDirOf(app, configDir);
  const cfg = await readJson(app, `${dir}/data.json`);
  const settings = cfg.ok && cfg.data && typeof cfg.data === 'object' && !Array.isArray(cfg.data)
    ? cfg.data as Record<string, unknown>
    : {};
  const storageDir = normalizeDir(settings.storagePath);

  const reviewFile = await readJson(app, `${storageDir}/review.json`);
  if (!reviewFile.ok) {
    if (reviewFile.missing) return emptyReviewSnap('empty', '还没有卡片');
    return emptyReviewSnap('error', 'review.json 解析失败');
  }
  const items = reviewItemsOf(reviewFile.data);
  if (!items.length) return emptyReviewSnap('empty', '还没有卡片');

  const bankFile = await readJson(app, `${storageDir}/review-quiz.json`);
  const bank: RawQuizBank = bankFile.ok && bankFile.data && typeof bankFile.data === 'object' && !Array.isArray(bankFile.data)
    ? bankFile.data as RawQuizBank
    : {};

  const now = deps.now ? deps.now() : Date.now();
  return buildSnap(items, bank, now);
}

async function reviewInstalled(app: AppShape, configDir: string): Promise<boolean> {
  if (app.plugins?.plugins?.[PLUGIN_ID]) return true;
  if (app.plugins?.manifests?.[PLUGIN_ID]) return true;
  const manifest = await readJson(app, `${pluginDirOf(app, configDir)}/manifest.json`);
  return manifest.ok;
}

/* ---------------- 动作总线 ---------------- */

interface ReviewApi {
  addCards?: (cards: unknown[]) => Promise<{ added?: number; exists?: number; notFound?: number }>;
  openCardFlow?: (opts: Record<string, unknown>) => void;
  focusCard?: (key: string) => Promise<void> | void;
  openPanel?: () => Promise<void> | void;
  openQuizPractice?: () => void;
  /** 按范围 / 牌组开始本轮（bz-review v8；返回 started=false 表示只打开了面板或没有可复习项） */
  startRound?: (opts: { scope?: string; deck?: string }) => Promise<{ started?: boolean; message?: string }> | { started?: boolean; message?: string };
}

interface ReviewPluginInstance {
  reviewApi?: ReviewApi;
}

function reviewInstance(app: unknown): ReviewPluginInstance | null {
  const plugins = asApp(app).plugins?.plugins as Record<string, ReviewPluginInstance | undefined> | undefined;
  return plugins?.[PLUGIN_ID] ?? null;
}


/** 纯界面动作：翻面 / 下一张 / 作答判分由组件本地状态完成，不碰插件数据 */
const LOCAL_ACTIONS = new Set([
  'reveal',
  'next-flash',
  'next-cloze',
  'next-quiz',
]);

function flowOpts(payload: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (typeof payload.deck === 'string' && payload.deck.trim()) out.bookTitle = payload.deck.trim();
  if (typeof payload.note === 'string' && payload.note.trim()) out.sourceLabel = payload.note.trim();
  return out;
}

/**
 * 复习域动作。能落到真实插件实例 / 命令的才标 ok；做不到的如实返回失败，
 * 不在工作台侧假装成功。
 */
export async function actReview(
  deps: ProviderDeps,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<ActionResult> {
  switch (action) {
    case 'open': {
      const inst = reviewInstance(deps.app);
      const api = inst?.reviewApi;
      const key = str(payload.key).trim();
      if (key) {
        if (!api?.focusCard) return { ok: false, message: '请启用新版 bz Review' };
        await api.focusCard(key);
        return { ok: true, message: '已定位卡片' };
      }
      if (!api?.openPanel) return { ok: false, message: '请启用新版 bz Review' };
      await api.openPanel();
      return { ok: true, message: '已打开复习面板' };
    }

    case 'start-session': {
      const scope = str(payload.scope);
      const deck = str(payload.deck);
      const api = reviewInstance(deps.app)?.reviewApi;
      const label = deck
        ? `已开始复习「${deck}」`
        : scope === 'overdue' ? '已开始本轮复习 · 从逾期开始'
          : scope === 'today' ? '已开始本轮复习 · 今天要复习的'
            : scope === 'future' ? '已打开复习面板 · 未来到期在「未来」列'
              : '已开始本轮复习';
      if (!api?.startRound) return { ok: false, message: '请启用新版 bz Review' };
      try {
        const res = await api.startRound({ ...(scope ? { scope } : {}), ...(deck ? { deck } : {}) });
        if (res && res.started === false) return { ok: true, message: res.message || label };
        return { ok: true, message: label };
      } catch {
        return { ok: false, message: '开始复习失败' };
      }
    }

    case 'open-flow': {
      const api = reviewInstance(deps.app)?.reviewApi;
      if (!api?.openCardFlow) return { ok: false, message: 'bz Review 未启用' };
      api.openCardFlow(flowOpts(payload));
      return { ok: true, message: '已打开制卡流程' };
    }

    case 'add-card': {
      const api = reviewInstance(deps.app)?.reviewApi;
      if (!api?.addCards) return { ok: false, message: 'bz Review 未启用' };
      const q = str(payload.q ?? payload.question).trim();
      const a = str(payload.a ?? payload.answer).trim();
      if (!q || !a) return { ok: false, message: '问题和答案不能为空' };
      const key = typeof payload.key === 'string' && payload.key.trim()
        ? payload.key.trim()
        : `manual:home:${Date.now().toString(36)}`;
      const summary = await api.addCards([{
        key,
        bookTitle: str(payload.deck ?? payload.bookTitle) || '手动创建',
        text: a,
        qa: { q, a },
        mode: 'flashcard',
        displayTitle: q,
      }]);
      if ((summary.added ?? 0) > 0) return { ok: true, message: '已加入复习' };
      return { ok: false, message: '卡片已存在或未能加入' };
    }

    case 'focus-card': {
      const api = reviewInstance(deps.app)?.reviewApi;
      const key = str(payload.key).trim();
      if (!api?.focusCard || !key) return { ok: false, message: '未找到目标卡片' };
      await api.focusCard(key);
      return { ok: true, message: '已定位卡片' };
    }

    case 'rate': {
      const id = str(payload.id).trim();
      const rating = str(payload.rating);
      if (!id) return { ok: false, message: '未找到目标卡片' };
      if (rating !== 'again' && rating !== 'hard' && rating !== 'good' && rating !== 'easy') {
        return { ok: false, message: '评级无效' };
      }
      const api = reviewLink(deps.app);
      if (!api?.rateCard) return { ok: false, message: '需要启用新版 bz Review 才能评级' };
      try {
        return await api.rateCard(id, rating);
      } catch {
        return { ok: false, message: '评级失败' };
      }
    }

    case 'submit-cloze': {
      const id = str(payload.id).trim();
      if (!id) return { ok: false, message: '未找到目标卡片' };
      const api = reviewLink(deps.app);
      if (!api?.rateCard) return { ok: false, message: '需要启用新版 bz Review 才能评级' };
      try {
        return await api.rateCard(id, payload.ok === true ? 'good' : 'again');
      } catch {
        return { ok: false, message: '评级失败' };
      }
    }

    case 'open-quiz': {
      const api = reviewLink(deps.app);
      if (!api?.openQuizPractice) return { ok: false, message: '请启用新版 bz Review' };
      api.openQuizPractice();
      return { ok: true };
    }

    case 'answer-quiz':
      return { ok: false, message: '请在做题练习中作答' };

    case 'plan': {
      const api = reviewLink(deps.app);
      if (!api?.openPanel) return { ok: false, message: '请启用新版 bz Review' };
      await api.openPanel();
      return { ok: true };
    }

    default: {
      if (LOCAL_ACTIONS.has(action)) return { ok: true };
      const res = await invokeDomainApi(reviewLink(deps.app), action, payload);
      return res ?? { ok: false, message: '未知动作' };
    }
  }
}
