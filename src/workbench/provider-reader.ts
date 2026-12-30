/* ============================================================
 * bz home · 工作台 · bz Reader（读书）域 provider
 *
 * 只读 bz-reader 落盘数据，不反向依赖插件运行时代码：
 *  - 安装/启用判据与时间线 collect.ts 同口径（plugins 实例 / manifests / manifest.json）
 *  - 数据目录：插件 data.json 的 dataDir → bz-reader/storage → bz 阅读
 *  - 数据文件：`<目录>/bz-reader.json`
 *
 * 降级边界：
 *  - 插件读不到 → missing；插件在但没有书 / 没有数据文件 → empty
 *  - JSON 解析失败 / 结构损坏 → error + message；字段拿不到给零值 / 空数组，不编造
 * ============================================================ */
import { invokeDomainApi, readerLink } from './links';
import type {
  ActionResult,
  ProviderDeps,
  ReaderBook,
  ReaderBookmark,
  ReaderHighlight,
  ReaderSnap,
  SourceStatus,
} from './types';

const DAY_MS = 86_400_000;
const PLUGIN_ID = 'bz-reader';

/* ---------------- 内部形状收口（避免散落 as any） ---------------- */

interface PluginEntry {
  settings?: unknown;
}

interface AppPlugins {
  plugins?: Record<string, PluginEntry | undefined>;
  manifests?: Record<string, { dir?: unknown } | undefined>;
}

interface VaultAdapter {
  exists?: (path: string) => Promise<boolean>;
  read?: (path: string) => Promise<unknown>;
  getResourcePath?: (path: string) => string;
}

interface AppVault {
  configDir?: unknown;
  adapter?: VaultAdapter;
}

interface AppCommands {
  executeCommandById?: (id: string) => boolean;
}

interface AppInternals {
  plugins?: AppPlugins;
  vault?: AppVault;
  commands?: AppCommands;
}

function internals(app: unknown): AppInternals {
  if (!app || typeof app !== 'object') return {};
  return app;
}

function cleanDir(value: unknown): string {
  return typeof value === 'string'
    ? value.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
    : '';
}

function obj(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function clip(text: string, n: number): string {
  const chars = [...text];
  return chars.length <= n ? text : chars.slice(0, n).join('') + '…';
}

function dayKeyOf(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** 数据目录候选：剔掉 .. / 隐藏段，非法回落默认目录 */
function normalizeDataDir(raw: unknown): string {
  const s = cleanDir(raw);
  if (!s) return 'bz-reader/storage';
  if (s.split('/').some((x) => x === '..' || x.startsWith('.'))) return 'bz-reader/storage';
  return s;
}

/* ---------------- 读盘 ---------------- */

function pluginDirOf(app: AppInternals, configDir: string): string {
  const dir = app.plugins?.manifests?.[PLUGIN_ID]?.dir;
  if (typeof dir === 'string' && dir.trim()) return dir.trim().replace(/^\/+|\/+$/g, '');
  return `${configDir}/plugins/${PLUGIN_ID}`;
}

/** 读 JSON 文件；缺失返回 undefined，解析失败抛出由上层收口成 error */
async function readJsonFile(app: AppInternals, path: string): Promise<unknown> {
  const adapter = app.vault?.adapter;
  if (!adapter?.exists || !adapter.read) return undefined;
  let exists = false;
  try {
    exists = await adapter.exists(path);
  } catch {
    return undefined;
  }
  if (!exists) return undefined;
  const raw = await adapter.read(path);
  if (typeof raw !== 'string') return undefined;
  return JSON.parse(raw) as unknown;
}

/* ---------------- 缺省快照 ---------------- */

/** meta.coverPath（vault 相对路径）→ 可放进 <img src> 的资源地址；没有或解析失败返回 undefined */
function coverUrlOf(app: AppInternals, coverPath: unknown): string | undefined {
  const path = str(coverPath);
  if (!path) return undefined;
  try {
    const url = app.vault?.adapter?.getResourcePath?.(path);
    return typeof url === 'string' && url ? url : undefined;
  } catch {
    return undefined;
  }
}

/** 空快照：所有计数给零值、列表给空数组，status / message 由调用方定 */
export function emptyReaderSnap(status: SourceStatus = 'empty', message?: string): ReaderSnap {
  return {
    status,
    message,
    book: null,
    shelf: [],
    totalBooks: 0,
    finishedBooks: 0,
    totalMinutes: 0,
    minutesToday: 0,
    goalMin: 0,
    streak: 0,
    wpm: 0,
    wordsToday: 0,
    weekMinutes: [0, 0, 0, 0, 0, 0, 0],
    heat: Array.from({ length: 28 }, () => 0),
    highlights: [],
    bookmarks: [],
  };
}

/* ---------------- 书籍 / 笔记映射 ---------------- */

interface MappedBook extends ReaderBook {
  _minutesToday: number;
  _lastRead: number;
  _highlights: ReaderHighlight[];
  _bookmarks: ReaderBookmark[];
  chapter?: string;
}

function mapBook(raw: unknown, todayKey: string, days: Record<string, number>, app: AppInternals): MappedBook | null {
  const b = obj(raw);
  if (!b) return null;
  const meta = obj(b.meta);
  const fileRef = obj(b.fileRef);
  const reading = obj(b.reading);
  const notes = obj(b.notes);
  const position = obj(reading?.position);
  const stats = obj(reading?.stats);

  const vaultPath = str(fileRef?.vaultPath);
  const pathName = vaultPath.split('/').pop()?.replace(/\.[^.]+$/, '') ?? '';
  const title = str(meta?.title) || pathName || '未命名';
  const author = str(meta?.author);
  const cover = coverUrlOf(app, meta?.coverPath);
  const percent = num(position?.percent);
  const progress = Math.min(100, Math.max(0, Math.round(percent * 100)));
  const chapter = str(position?.chapterTitle) || str(position?.chapter) || str(reading?.chapterTitle) || '';
  const id = str(b.id) || vaultPath || title;

  const sessions = Array.isArray(reading?.sessions)
    ? (reading.sessions as unknown[]).filter((s): s is Record<string, unknown> => !!obj(s))
    : [];
  let secondsToday = 0;
  for (const s of sessions) {
    const start = num(s.start);
    if (!start || start <= 0) continue;
    const sec = Math.max(0, Math.round(num(s.durationSeconds)));
    if (!sec) continue;
    if (dayKeyOf(start) === todayKey) secondsToday += sec;
  }

  const lastRead = Math.max(num(stats?.lastReadTime), num(b.updatedAt), num(b.addedAt));

  const highlights: ReaderHighlight[] = [];
  const rawHighlights = Array.isArray(notes?.highlights) ? notes.highlights as unknown[] : [];
  for (const h of rawHighlights) {
    const hh = obj(h);
    if (!hh) continue;
    const text = str(hh.text) || str(hh.comment);
    if (!text) continue;
    highlights.push({
      id: str(hh.id) || undefined,
      text,
      book: title,
      bookId: id,
      chapter: str(hh.chapterTitle),
      pct: 0,
      at: num(hh.createdAt) || undefined,
    });
  }

  const bookmarks: ReaderBookmark[] = [];
  const rawBookmarks = Array.isArray(notes?.bookmarks) ? notes.bookmarks as unknown[] : [];
  for (const bm of rawBookmarks) {
    const bb = obj(bm);
    if (!bb) continue;
    bookmarks.push({
      id: str(bb.id) || undefined,
      book: title,
      bookId: id,
      chapter: str(bb.chapterTitle) || str(bb.label) || '书签',
      note: str(bb.label),
      pct: Math.min(100, Math.max(0, Math.round(num(bb.percent) * 100))),
      at: num(bb.createdAt) || undefined,
    });
  }

  return {
    id,
    title,
    short: clip(title, 12),
    author,
    progress,
    chapter,
    cover,
    minutesToday: Math.round(secondsToday / 60),
    lastReadAt: lastRead || undefined,
    _minutesToday: secondsToday / 60,
    _lastRead: lastRead,
    _highlights: highlights,
    _bookmarks: bookmarks,
  };
}

/** 连续天数：今天没读不算断，从昨天接着数（与 bz-reader stats.ts 同口径，锚点中午） */
function computeStreak(days: Record<string, number>, now: number): number {
  const noon = new Date(now);
  noon.setHours(12, 0, 0, 0);
  let cursor = noon.getTime();
  if (!(days[dayKeyOf(cursor)] > 0)) cursor -= DAY_MS;
  let streak = 0;
  while (days[dayKeyOf(cursor)] > 0) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

function windowMinutes(days: Record<string, number>, now: number, count: number): number[] {
  const out: number[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const key = dayKeyOf(now - i * DAY_MS);
    out.push(Math.round(days[key] || 0));
  }
  return out;
}

/* ---------------- 加载 ---------------- */

export async function loadReader(deps: ProviderDeps): Promise<ReaderSnap> {
  const app = internals(deps.app);
  const now = deps.now?.() ?? Date.now();
  const fallback = '.' + 'obsidian';
  const configDir = cleanDir(app.vault?.configDir) || fallback;
  const pluginDir = pluginDirOf(app, configDir);

  let installed = !!(app.plugins?.plugins?.[PLUGIN_ID] || app.plugins?.manifests?.[PLUGIN_ID]);
  if (!installed) {
    const manifest = await readJsonFile(app, `${pluginDir}/manifest.json`);
    installed = manifest !== undefined;
  }
  if (!installed) {
    return emptyReaderSnap('missing', 'bz Reader 未安装或未启用');
  }

  try {
    const cfg = await readJsonFile(app, `${pluginDir}/data.json`);
    const cfgObj = obj(cfg);
    const dirs = [...new Set([normalizeDataDir(cfgObj?.dataDir), 'bz-reader/storage', 'bz 阅读'])];

    let raw: unknown;
    for (const dir of dirs) {
      const data = await readJsonFile(app, `${dir}/bz-reader.json`);
      if (data !== undefined) {
        raw = data;
        break;
      }
    }
    if (raw === undefined) {
      return emptyReaderSnap('empty', '还没有阅读数据');
    }

    const root = obj(raw);
    if (!root) {
      return emptyReaderSnap('error', 'bz Reader 数据结构损坏');
    }

    const rawBooks = Array.isArray(root.books) ? root.books : [];
    const todayKey = dayKeyOf(now);
    const days: Record<string, number> = {};

    // checkins：key 为本地日串，值为秒（bz-reader checkin.ts 按秒累加）
    const checkinSec: Record<string, number> = {};
    const checkins = obj(root.checkins);
    if (checkins) {
      for (const [key, value] of Object.entries(checkins)) {
        const sec = num(value);
        if (sec > 0) checkinSec[key] = sec;
      }
    }
    // 会话按天汇总的秒数与字数（与 bz-reader stats-rich 同口径：进度增量 × 全书字数）
    const sessionSec: Record<string, number> = {};
    const wordsByDay: Record<string, number> = {};
    let weekWords = 0;
    let weekSec = 0;
    const weekFrom = now - 6 * DAY_MS;

    const books: MappedBook[] = [];
    let allSec = 0;
    let finished = 0;
    for (const rawBook of rawBooks) {
      const mapped = mapBook(rawBook, todayKey, days, app);
      if (!mapped) continue;
      books.push(mapped);
      const reading = obj(obj(rawBook)?.reading);
      const meta = obj(obj(rawBook)?.meta);
      const statsRaw = obj(reading?.stats);
      const wordCount = Math.max(0, Math.round(num(meta?.wordCount)));
      const sessions = Array.isArray(reading?.sessions)
        ? (reading.sessions as unknown[]).filter((s): s is Record<string, unknown> => !!obj(s))
        : [];
      sessions.sort((a, b) => num(a.start) - num(b.start));
      const completed = num(statsRaw?.completedTime) > 0;
      if (completed || mapped.progress >= 99) finished += 1;
      let prevPct = 0;
      for (const ss of sessions) {
        const start = num(ss.start);
        if (!start || start <= 0) continue;
        const sec = Math.max(0, Math.round(num(ss.durationSeconds)));
        if (!sec) continue;
        allSec += sec;
        const k = dayKeyOf(start);
        sessionSec[k] = (sessionSec[k] || 0) + sec;
        const pct = typeof ss.percent === 'number' ? Math.min(1, Math.max(0, ss.percent)) : null;
        const delta = pct === null ? 0 : Math.max(0, pct - prevPct);
        if (pct !== null) prevPct = Math.max(prevPct, pct);
        const words = wordCount > 0 ? Math.round(delta * wordCount) : 0;
        if (words > 0) wordsByDay[k] = (wordsByDay[k] || 0) + words;
        if (start >= weekFrom) {
          weekSec += sec;
          weekWords += words;
        }
      }
    }

    // checkins 与 sessions 描述的是同一批阅读：同一天取较大值，避免重复累加
    for (const key of new Set([...Object.keys(checkinSec), ...Object.keys(sessionSec)])) {
      days[key] = Math.max(checkinSec[key] || 0, sessionSec[key] || 0) / 60;
    }
    const wpm = weekSec > 0 && weekWords > 0 ? Math.round(weekWords / (weekSec / 60)) : 0;
    const wordsToday = Math.round(wordsByDay[todayKey] || 0);

    if (!books.length) {
      return emptyReaderSnap('empty', '书架是空的');
    }

    books.sort((a, b) => b._lastRead - a._lastRead);
    const current = books[0];

    const highlights: ReaderHighlight[] = [];
    const bookmarks: ReaderBookmark[] = [];
    for (const b of books) {
      highlights.push(...b._highlights);
      bookmarks.push(...b._bookmarks);
    }
    highlights.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
    bookmarks.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));

    const shelf: ReaderBook[] = books.map((b) => ({
      id: b.id,
      title: b.title,
      short: b.short,
      author: b.author,
      progress: b.progress,
      chapter: b.chapter,
      cover: b.cover,
      minutesToday: b.minutesToday,
      lastReadAt: b.lastReadAt,
    }));

    /* 朗读实时状态（bz-reader ttsState）对齐到书：正在读哪本、哪一章 */
    let ttsSpeaking = false;
    let ttsBookTitle = '';
    let ttsChapter = '';
    try {
      const tts = readerLink(deps.app)?.ttsState?.();
      if (tts && typeof tts === 'object') {
        ttsSpeaking = tts.speaking === true;
        const tb = tts.bookId ? books.find((x) => x.id === tts.bookId) : undefined;
        if (tb) {
          ttsBookTitle = tb.title;
          ttsChapter = str(tts.chapterTitle) || tb.chapter || '';
        }
      }
    } catch { /* 朗读状态拿不到不影响读数 */ }

    return {
      status: 'ok',
      book: {
        id: current.id,
        title: current.title,
        short: current.short,
        author: current.author,
        progress: current.progress,
        chapter: current.chapter,
        cover: current.cover,
        minutesToday: current.minutesToday,
        lastReadAt: current.lastReadAt,
      },
      shelf,
      totalBooks: books.length,
      finishedBooks: finished,
      totalMinutes: Math.round(allSec / 60),
      minutesToday: Math.round(days[todayKey] || 0),
      goalMin: num(root.goal),
      streak: computeStreak(days, now),
      wpm,
      wordsToday,
      weekMinutes: windowMinutes(days, now, 7),
      heat: windowMinutes(days, now, 28),
      highlights,
      bookmarks,
      ttsSpeaking,
      ttsBookTitle,
      ttsChapter,
    };
  } catch (e: unknown) {
    const message = e instanceof Error && e.message ? e.message : 'bz Reader 数据解析失败';
    return emptyReaderSnap('error', message);
  }
}

/* ---------------- 动作 ---------------- */

const NEED_READER = '请启用新版 bz Reader';

export async function actReader(
  deps: ProviderDeps,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<ActionResult> {
  const api = readerLink(deps.app);
  const p = payload ?? {};

  switch (action) {
    case 'copy': {
      const text = typeof p.text === 'string' ? p.text.trim() : '';
      if (!text) return { ok: false, message: '没有可复制的内容' };
      if (typeof deps.copyText !== 'function') return { ok: false, message: '当前环境无法复制' };
      await deps.copyText(text);
      return { ok: true, message: '已复制' };
    }

    case 'open-book': {
      const id = typeof p.id === 'string' ? p.id.trim() : '';
      if (!api?.openBookById) return { ok: false, message: NEED_READER };
      if (!id) return { ok: false, message: '缺少书号' };
      try {
        const ok = await api.openBookById(id);
        return ok ? { ok: true } : { ok: false, message: '书架上没有这本书' };
      } catch {
        return { ok: false, message: '打开书籍失败' };
      }
    }

    case 'open-highlight': {
      const bookId = typeof p.bookId === 'string' ? p.bookId.trim() : '';
      const id = typeof p.id === 'string' ? p.id.trim() : '';
      if (!api?.openHighlight) return { ok: false, message: NEED_READER };
      if (!bookId || !id) return { ok: false, message: '缺少划线位置' };
      try {
        const ok = await api.openHighlight(bookId, id);
        return ok ? { ok: true, message: '已定位到原文' } : { ok: false, message: '没有找到这条划线，可能原书已更新' };
      } catch {
        return { ok: false, message: '定位原文失败' };
      }
    }

    case 'open-bookmark': {
      const bookId = typeof p.bookId === 'string' ? p.bookId.trim() : '';
      const id = typeof p.id === 'string' ? p.id.trim() : '';
      if (!api?.openBookmark) return { ok: false, message: NEED_READER };
      if (!bookId || !id) return { ok: false, message: '缺少书签位置' };
      try {
        const ok = await api.openBookmark(bookId, id);
        return ok ? { ok: true, message: '已跳到书签位置' } : { ok: false, message: '没有找到这个书签，可能原书已更新' };
      } catch {
        return { ok: false, message: '跳转书签失败' };
      }
    }

    case 'continue': {
      if (!api?.continueReader) return { ok: false, message: NEED_READER };
      await api.continueReader();
      return { ok: true };
    }

    case 'open-entry': {
      if (!api?.openShelf) return { ok: false, message: NEED_READER };
      api.openShelf();
      return { ok: true };
    }

    case 'search': {
      if (!api?.openSearchPanel) return { ok: false, message: NEED_READER };
      api.openSearchPanel();
      return { ok: true };
    }

    case 'tts-toggle': {
      if (!api?.ttsToggle) return { ok: false, message: NEED_READER };
      api.ttsToggle();
      return { ok: true };
    }

    case 'prev-chapter':
    case 'next-chapter': {
      const dir = action === 'prev-chapter' ? 'prev' : 'next';
      if (!api?.ttsChapter) return { ok: false, message: NEED_READER };
      try {
        const ok = await api.ttsChapter(dir);
        return ok
          ? { ok: true, message: dir === 'prev' ? '已切到上一章' : '已切到下一章' }
          : { ok: false, message: !api.ttsState?.()?.bookId ? '请先打开一本书' : (dir === 'prev' ? '已经是第一章' : '已经是最后一章') };
      } catch {
        return { ok: false, message: '切换章节失败' };
      }
    }

    case 'set-tts-rate': {
      const rate = Number(p.rate);
      if (!Number.isFinite(rate) || rate <= 0) return { ok: false, message: '语速无效' };
      if (!api?.setTtsRate) return { ok: false, message: NEED_READER };
      try {
        const next = api.setTtsRate(rate);
        return { ok: true, message: `语速 ${next}×` };
      } catch {
        return { ok: false, message: '语速保存失败' };
      }
    }

    case 'add-minutes':
      return { ok: false, message: '阅读时长在阅读器内自动累计' };

    case 'ai-explain':
      return { ok: false, message: 'AI 伴读请在阅读器内使用' };

    default: {
      const res = await invokeDomainApi(api, action, p);
      return res ?? { ok: false, message: `不支持的动作：${action}` };
    }
  }
}
