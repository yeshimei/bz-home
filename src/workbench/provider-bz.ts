/* ============================================================
 * bz home · 工作台 · 「BZ 工具」域 provider（bz 本体）
 *
 * 只读 bz 主插件落盘数据：备忘录 / 日记本 / 收藏本 / 剪藏本 /
 * 归物本 / 影院 / 知识盒。不写任何域数据；读不到给诚实空值，不抛错。
 *
 * 数据目录：插件 data.json 的 storagePath → bz/storage → CONFIG/STORAGE；
 * 日记为 vault 内 markdown，目录取 data.json 的 diaryDirectory（空回落「我的/日记」）。
 * ============================================================ */
import { bzLink, invokeDomainApi } from './links';
import type {
  ActionResult,
  BzBelongingCategory,
  BzBelongingItem,
  BzCinemaItem,
  BzClipRead,
  BzDiaryDay,
  BzFavoriteItem,
  BzKnowledgeItem,
  BzMemoEntry,
  BzSnap,
  ProviderDeps,
  SourceStatus,
} from './types';

const PLUGIN_ID = 'bz';
const DAY_MS = 86_400_000;
const DEFAULT_DIARY_DIR = '我的/日记';
const DEFAULT_CINEMA_DIR = '我的/影视';

/* ---------------- 真实入口（命令 id 与 bz main.ts 同源） ---------------- */

const KEY_COMMAND: Record<string, string> = {
  memo: 'bz-memo-open',
  diary: 'bz-diary-open',
  'diary-write': 'bz-diary-write',
  favorites: 'bz-favorites-open',
  clipbook: 'bz-clipbook-open',
  belongings: 'bz-belongings-open',
  cinema: 'bz-cinema-open',
  knowledge: 'bz-knowledge-open',
};

/* ---------------- 内部形状收口（Obsidian 内部 API，不散落 as any） ---------------- */

interface Adapter {
  exists?(path: string): Promise<boolean>;
  read?(path: string): Promise<unknown>;
  listDir?(path: string): Promise<string[]>;
}

interface MdFile {
  path: string;
  basename?: string;
  stat?: { mtime?: number; ctime?: number };
}

interface VaultLike {
  configDir?: unknown;
  adapter?: Adapter;
  getMarkdownFiles?: () => MdFile[];
  cachedRead?: (file: MdFile) => Promise<string>;
}

interface AppLike {
  vault?: VaultLike;
  plugins?: { manifests?: Record<string, { dir?: unknown }>; plugins?: Record<string, unknown> };
}

/* ---------------- 基础归一化 ---------------- */

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const bool = (v: unknown): boolean => v === true;

function obj(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function cleanDir(value: unknown): string {
  return typeof value === 'string'
    ? value.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
    : '';
}

function dayKeyOf(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function clip(text: string, n: number): string {
  const chars = [...text];
  return chars.length <= n ? text : chars.slice(0, n).join('') + '…';
}

/* ---------------- 读盘 ---------------- */

function configDirOf(app: AppLike): string {
  const raw = app.vault?.configDir;
  const fallback = '.' + 'obsidian';
  return (typeof raw === 'string' && raw ? raw : fallback)
    .trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function pluginDirOf(app: AppLike, configDir: string): string {
  const dir = app.plugins?.manifests?.[PLUGIN_ID]?.dir;
  if (typeof dir === 'string' && dir.trim()) return dir.trim().replace(/^\/+|\/+$/g, '');
  return `${configDir}/plugins/${PLUGIN_ID}`;
}

/** 读 JSON；缺失返回 undefined，解析失败抛错由上层收口 */
async function readJsonFile(app: AppLike, path: string): Promise<unknown> {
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

async function storageDirs(app: AppLike, cfg: Record<string, unknown>): Promise<string[]> {
  const configDir = configDirOf(app);
  const bzDir = pluginDirOf(app, configDir);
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

async function readStorageJson(app: AppLike, dirs: string[], name: string): Promise<unknown> {
  for (const dir of dirs) {
    const data = await readJsonFile(app, `${dir}/${name}`);
    if (data !== undefined) return data;
  }
  return undefined;
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is Record<string, unknown> => !!obj(x));
}

/* ---------------- 备忘录 ---------------- */

function localMinuteStr(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day} ${hh}:${mm}`;
}

function memoDueOverdue(due: string, todayKey: string, nowStr: string): boolean {
  if (!due) return false;
  const dueDate = due.slice(0, 10);
  if (dueDate < todayKey) return true;
  if (dueDate > todayKey) return false;
  return due.replace('T', ' ') <= nowStr;
}

export function parseMemoEntries(list: unknown, now: number): BzSnap['memo'] {
  const rows = asArray(list);
  const todayKey = dayKeyOf(now);
  const nowStr = localMinuteStr(now);
  const items: BzMemoEntry[] = [];
  let open = 0;
  let overdue = 0;
  let dueToday = 0;
  let doneToday = 0;

  for (const raw of rows) {
    const completed = str(raw.completed);
    const due = str(raw.due);
    const entry: BzMemoEntry = {
      id: str(raw.id),
      title: str(raw.title),
      scene: str(raw.scene),
      priority: str(raw.priority),
      due: due ? due.slice(0, 10) : '',
      created: str(raw.created),
      overdue: false,
    };
    if (!entry.id || !entry.title) continue;
    if (completed) {
      if (completed.slice(0, 10) === todayKey) doneToday += 1;
      continue;
    }
    open += 1;
    const od = memoDueOverdue(due, todayKey, nowStr);
    entry.overdue = od;
    if (od) overdue += 1;
    else if (due && due.slice(0, 10) === todayKey) dueToday += 1;
    items.push(entry);
  }

  items.sort((a, b) => b.created.localeCompare(a.created));
  return { open, total: rows.length, overdue, dueToday, doneToday, items };
}

/* ---------------- 收藏本 ---------------- */

export function parseFavorites(list: Record<string, unknown>[]): BzSnap['favorites'] {
  const visible = list.filter((x) => !bool(x.archived));
  const pinned = visible.filter((x) => bool(x.pinned));
  const recent: BzFavoriteItem[] = [...visible]
    .sort((a, b) => {
      const pa = bool(a.pinned) ? 1 : 0;
      const pb = bool(b.pinned) ? 1 : 0;
      if (pa !== pb) return pb - pa;
      return str(b.created).localeCompare(str(a.created));
    })
    .slice(0, 6)
    .map((x) => ({
      title: str(x.title),
      type: str(x.type),
      url: str(x.url),
      created: str(x.created),
    }));
  return { total: visible.length, pinned: pinned.length, recent };
}

/* ---------------- 剪藏本 ---------------- */

function weekStartOf(now: number): number {
  const d = new Date(now);
  const offset = (d.getDay() + 6) % 7; // 周一为一周之始
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
  return start.getTime();
}

export function parseClipbook(root: unknown, now: number): BzSnap['clipbook'] {
  const log = asArray(obj(root)?.readLog);
  const weekStart = weekStartOf(now);
  const allKeys = new Set<string>();
  const weekKeys = new Set<string>();
  const secByKey: Record<string, number> = {};
  const rs = obj(root)?.readSeconds;
  if (rs) {
    for (const k of Object.keys(rs)) secByKey[k] = Math.max(0, num(rs[k]));
  }
  const logSec: Record<string, number> = {};

  for (const e of log) {
    const key = str(e.key);
    if (!key) continue;
    const ts = num(e.ts);
    const minutes = Math.max(0, Math.round(num(e.minutes)));
    logSec[key] = (logSec[key] || 0) + minutes * 60;
    allKeys.add(key);
    if (ts >= weekStart) weekKeys.add(key);
  }
  for (const k of Object.keys(logSec)) {
    secByKey[k] = Math.max(secByKey[k] || 0, logSec[k]);
  }
  const secondsTotal = Object.values(secByKey).reduce((s, v) => s + v, 0);

  const recent: BzClipRead[] = [...log]
    .filter((e) => str(e.title))
    .sort((a, b) => num(b.ts) - num(a.ts))
    .slice(0, 3)
    .map((e) => {
      const ts = num(e.ts);
      const at = ts > 0 ? dayKeyOf(ts) : '';
      return { title: str(e.title), at };
    });

  return { readThisWeek: weekKeys.size, readTotal: allKeys.size, secondsTotal, recent };
}

/* ---------------- 归物本 ---------------- */

const EXITED_STATUS = new Set(['已转卖', '已丢弃']);

export function parseBelongings(root: unknown): BzSnap['belongings'] {
  const items = Object.values(obj(root)?.items ?? {}).filter(
    (x): x is Record<string, unknown> => !!obj(x),
  );
  const inStock = items.filter((x) => !EXITED_STATUS.has(str(x.current_status)));

  const catMap = new Map<string, BzBelongingCategory>();
  let value = 0;
  const recent: BzBelongingItem[] = [];

  for (const raw of inStock) {
    const price = Math.max(0, num(raw.purchase_price));
    value += price;
    const name = str(raw.category) || '未分类';
    const cat = catMap.get(name) ?? { name, count: 0, value: 0 };
    cat.count += 1;
    cat.value += price;
    catMap.set(name, cat);
  }

  const categories = [...catMap.values()]
    .sort((a, b) => b.count - a.count || b.value - a.value)
    .slice(0, 5);

  for (const raw of inStock) {
    recent.push({
      name: str(raw.name),
      category: str(raw.category) || '未分类',
      price: Math.max(0, num(raw.purchase_price)),
      date: str(raw.purchase_date) || str(raw.last_updated).slice(0, 10),
    });
  }
  recent.sort((a, b) => b.date.localeCompare(a.date));

  return { total: inStock.length, value: Math.round(value * 100) / 100, recent: recent.slice(0, 4), categories };
}

/* ---------------- 影院 ---------------- */

const CINEMA_GROUP: Record<string, 'want' | 'doing' | 'done'> = {
  want: 'want',
  doing: 'doing',
  watched: 'done',
  done: 'done',
};

export function parseCinema(root: unknown): BzSnap['cinema'] {
  const rows = asArray(obj(root)?.rows);
  let want = 0;
  let doing = 0;
  let done = 0;
  const recent: BzCinemaItem[] = [];

  for (const raw of rows) {
    const group = CINEMA_GROUP[str(raw.group)];
    if (!group) continue;
    if (group === 'want') want += 1;
    else if (group === 'doing') doing += 1;
    else done += 1;
    recent.push({
      name: str(raw.name),
      group,
      stars: Math.max(0, Math.round(num(raw.stars))),
      at: str(raw.at),
    });
  }

  recent.sort((a, b) => b.at.localeCompare(a.at));
  return { want, doing, done, recent: recent.slice(0, 40) };
}

interface CinemaNote {
  name: string;
  status: string;
  rating: number;
  at: string;
}

/** 极简 frontmatter 解析：影视笔记是 key: value 单行字段，不引入 YAML 依赖 */
function simpleFrontmatter(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec((text || '').replace(/\r\n/g, '\n'));
  if (!m) return out;
  for (const line of m[1].split('\n')) {
    const kv = /^\s*([^:#][^:]*?)\s*:\s*(.*?)\s*$/.exec(line);
    if (!kv) continue;
    out[kv[1].trim()] = kv[2].replace(/^['"]|['"]$/g, '').trim();
  }
  return out;
}

function cinemaGroupOf(status: string): 'want' | 'doing' | 'done' | null {
  const s = status.trim();
  if (!s) return null;
  if (s === '想看' || s === 'want' || s === 'wish') return 'want';
  if (s === '在看' || s === 'doing' || s === 'watching') return 'doing';
  if (s === '已看' || s === '看过' || s === 'watched' || s === 'done') return 'done';
  return null;
}

export function parseCinemaNotes(notes: CinemaNote[]): BzSnap['cinema'] {
  let want = 0;
  let doing = 0;
  let done = 0;
  const recent: BzCinemaItem[] = [];
  for (const n of notes) {
    const group = cinemaGroupOf(n.status);
    if (!group) continue;
    if (group === 'want') want += 1;
    else if (group === 'doing') doing += 1;
    else done += 1;
    const rating = n.rating > 0 ? Math.max(0, Math.min(10, n.rating)) : 0;
    recent.push({
      name: n.name,
      group,
      stars: rating > 0 ? Math.max(1, Math.round(rating / 2)) : 0,
      at: n.at,
    });
  }
  recent.sort((a, b) => b.at.localeCompare(a.at));
  return { want, doing, done, recent: recent.slice(0, 40) };
}

function movieNameFromFile(file: MdFile): string {
  const raw = file.basename ? String(file.basename) : String(file.path || '').split('/').pop()?.replace(/\.md$/i, '') || '';
  return raw.replace(/^《|》$/g, '').trim();
}

async function readCinema(app: AppLike, cfgObj: Record<string, unknown>, now: number): Promise<BzSnap['cinema']> {
  const vault = app.vault;
  const dir = cleanDir(cfgObj.cinemaFolderPath) || DEFAULT_CINEMA_DIR;
  const files = typeof vault?.getMarkdownFiles === 'function' ? vault.getMarkdownFiles() : [];
  const prefix = dir ? `${dir}/` : '';
  const notes: CinemaNote[] = [];
  for (const file of files) {
    const rel = String(file.path || '').replace(/^\/+/, '');
    if (prefix && !rel.startsWith(prefix)) continue;
    let text = '';
    try {
      if (typeof vault?.cachedRead === 'function') text = await vault.cachedRead(file);
      else if (typeof vault?.adapter?.read === 'function') {
        const raw = await vault.adapter.read(file.path);
        text = typeof raw === 'string' ? raw : '';
      }
    } catch {
      text = '';
    }
    if (!text) continue;
    const fm = simpleFrontmatter(text);
    const status = str(fm['状态']) || str(fm.status);
    if (!cinemaGroupOf(status)) continue;
    const ratingRaw = str(fm['评分']) || str(fm.rating) || str(fm['我的评分']);
    const rating = Number.parseFloat(ratingRaw);
    const at = str(fm['观影日期']) || str(fm['已看日期']) || str(fm['在看日期']) || str(fm['想看日期'])
      || str(fm['标记日期']) || str(fm['加入日期']) || str(fm['更新时间'])
      || (file.stat?.mtime ? dayKeyOf(num(file.stat.mtime)) : '');
    const name = movieNameFromFile(file);
    if (!name) continue;
    notes.push({ name, status, rating: Number.isFinite(rating) ? rating : 0, at });
  }
  void now;
  return parseCinemaNotes(notes);
}

/* ---------------- 知识盒 ---------------- */

export function parseKnowledge(list: Record<string, unknown>[]): BzSnap['knowledge'] {
  let pending = 0;
  let done = 0;
  const recent: BzKnowledgeItem[] = [];

  for (const raw of list) {
    const archived = bool(raw.archived);
    if (archived) done += 1;
    else pending += 1;
    recent.push({
      title: str(raw.title),
      uploader: str(raw.uploader),
      status: str(raw.status),
      created: str(raw.created),
    });
  }

  recent.sort((a, b) => {
    const pa = a.status === 'pending' ? 1 : 0;
    const pb = b.status === 'pending' ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return b.created.localeCompare(a.created);
  });

  return { pending, done, total: list.length, recent: recent.slice(0, 4) };
}

/* ---------------- 日记（vault markdown） ---------------- */

const DIARY_ENTRY_RE = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:-(\d+))?\.md$/;
const DIARY_LEGACY_RE = /^(\d{4})-(\d{2})-(\d{2})\.md$/;

/** 文件名 → YYYY-MM-DD；非条目命名返回 null */
export function diaryDateFromName(name: string): string | null {
  const m = DIARY_ENTRY_RE.exec(name);
  if (m) return `20${m[1]}-${m[2]}-${m[3]}`;
  const l = DIARY_LEGACY_RE.exec(name);
  if (l) return `${l[1]}-${l[2]}-${l[3]}`;
  return null;
}

function frontmatterDate(text: string): string | null {
  const m = /^date:\s*(\d{4}-\d{2}-\d{2})/m.exec(text);
  return m ? m[1] : null;
}

function bodyOf(text: string): string {
  const t = (text || '').replace(/\r\n/g, '\n');
  const fm = /^---\n[\s\S]*?\n---\n/.exec(t);
  return fm ? t.slice(fm[0].length) : t;
}

function wordsOf(body: string): number {
  return (body || '').replace(/\s/g, '').length;
}

function titleOf(body: string): string {
  const line = (body || '').split('\n').map((s) => s.trim()).find((s) => s && !/^#+\s*/.test(s));
  if (!line) return '';
  return clip(line.replace(/^[*#\s]+|[*#\s]+$/g, ''), 18);
}

interface DiaryDayAcc {
  words: number;
  title: string;
}

export function buildDiary(days: Map<string, DiaryDayAcc>, now: number, presentDates?: Set<string>): BzSnap['diary'] {
  const todayKey = dayKeyOf(now);
  const week: BzDiaryDay[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const key = dayKeyOf(now - i * DAY_MS);
    const acc = days.get(key);
    week.push({ date: key, words: acc?.words ?? 0, title: acc?.title ?? '' });
  }
  const today = days.get(todayKey);
  const written = !!today && today.words > 0;

  /* 连续天数按「有日记文件的日期」算；近 7 天之外的旧文件只用于补足连续天数 */
  const have = (key: string): boolean => (presentDates ? presentDates.has(key) : days.has(key));
  let streak = 0;
  const cursor = new Date(now);
  if (!have(dayKeyOf(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  while (have(dayKeyOf(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { written, words: today?.words ?? 0, streak, days: week };
}

async function readDiary(app: AppLike, cfgObj: Record<string, unknown>, now: number): Promise<BzSnap['diary']> {
  const vault = app.vault;
  const diaryDir = cleanDir(cfgObj.diaryDirectory) || DEFAULT_DIARY_DIR;

  const files = typeof vault?.getMarkdownFiles === 'function' ? vault.getMarkdownFiles() : [];
  const prefix = diaryDir ? `${diaryDir}/` : '';
  const recentFrom = now - 6 * DAY_MS;
  const days = new Map<string, DiaryDayAcc>();
  const presentDates = new Set<string>();

  for (const file of files) {
    const rel = String(file.path || '').replace(/^\/+/, '');
    if (prefix && !rel.startsWith(prefix)) continue;
    const name = rel.split('/').pop() ?? '';
    let dateKey = diaryDateFromName(name);
    if (!dateKey) continue;

    const fileKey = dayKeyOf(new Date(`${dateKey}T00:00:00`).getTime());
    presentDates.add(fileKey);
    if (fileKey < dayKeyOf(recentFrom)) continue; // 只读近 7 天 + 今天的正文，旧日期只记连续天数

    let text = '';
    try {
      if (typeof vault?.cachedRead === 'function') {
        text = await vault.cachedRead(file);
      } else if (typeof vault?.adapter?.read === 'function') {
        const raw = await vault.adapter.read(file.path);
        text = typeof raw === 'string' ? raw : '';
      }
    } catch {
      text = '';
    }
    const fmDate = frontmatterDate(text);
    if (fmDate) {
      dateKey = fmDate;
      presentDates.add(fmDate);
    }
    const body = bodyOf(text);
    const acc = days.get(dateKey) ?? { words: 0, title: '' };
    acc.words += wordsOf(body);
    if (!acc.title) acc.title = titleOf(body);
    days.set(dateKey, acc);
  }

  return buildDiary(days, now, presentDates);
}

/* ---------------- 缺省快照 ---------------- */

/** 空快照：所有计数给零值、列表给空数组，status / message 由调用方定 */
export function emptyBzSnap(status: SourceStatus = 'empty', message?: string): BzSnap {
  return {
    status,
    message,
    memo: { open: 0, total: 0, overdue: 0, dueToday: 0, doneToday: 0, items: [] },
    diary: { written: false, words: 0, streak: 0, days: [] },
    favorites: { total: 0, pinned: 0, recent: [] },
    clipbook: { readThisWeek: 0, readTotal: 0, secondsTotal: 0, recent: [] },
    belongings: { total: 0, value: 0, recent: [], categories: [] },
    cinema: { want: 0, doing: 0, done: 0, recent: [] },
    knowledge: { pending: 0, done: 0, total: 0, recent: [] },
  };
}

/* ---------------- 加载 ---------------- */

export async function loadBz(deps: ProviderDeps): Promise<BzSnap> {
  const app = (deps.app ?? {}) as AppLike;
  const now = deps.now?.() ?? Date.now();
  const configDir = configDirOf(app);
  const pluginDir = pluginDirOf(app, configDir);

  let installed = !!(app.plugins?.plugins?.[PLUGIN_ID] || app.plugins?.manifests?.[PLUGIN_ID]);
  if (!installed) {
    const manifest = await readJsonFile(app, `${pluginDir}/manifest.json`);
    installed = manifest !== undefined;
  }
  if (!installed) {
    return emptyBzSnap('missing', 'bz 未安装或未启用');
  }

  let cfgRaw: unknown;
  try {
    cfgRaw = await readJsonFile(app, `${pluginDir}/data.json`);
  } catch {
    return emptyBzSnap('error', 'bz 数据损坏');
  }
  const cfg = obj(cfgRaw) ?? {};
  const dirs = await storageDirs(app, cfg);

  try {
    const [memoRaw, favoritesRaw, clipRaw, belongRaw, cinemaRaw, knowledgeRaw] = await Promise.all([
      readStorageJson(app, dirs, 'memo.json'),
      readStorageJson(app, dirs, 'favorites.json'),
      readStorageJson(app, dirs, 'clipbook.json'),
      readStorageJson(app, dirs, 'belongings.json'),
      readStorageJson(app, dirs, 'cinema-douban-mine.json'),
      readStorageJson(app, dirs, 'knowledge.json'),
    ]);

    let cinema: BzSnap['cinema'] = { want: 0, doing: 0, done: 0, recent: [] };
    try {
      cinema = await readCinema(app, cfg, now);
    } catch {
      cinema = { want: 0, doing: 0, done: 0, recent: [] };
    }
    if (cinema.recent.length === 0) cinema = parseCinema(cinemaRaw);

    if (memoRaw === undefined && favoritesRaw === undefined && clipRaw === undefined
      && belongRaw === undefined && cinemaRaw === undefined && knowledgeRaw === undefined
      && cinema.recent.length === 0) {
      return emptyBzSnap('empty', '还没有 bz 数据');
    }

    const memo = parseMemoEntries(asArray(memoRaw), now);
    const favorites = parseFavorites(asArray(favoritesRaw));
    const clipbook = parseClipbook(clipRaw, now);
    const belongings = parseBelongings(belongRaw);
    const knowledge = parseKnowledge(asArray(knowledgeRaw));

    let diary: BzSnap['diary'] = { written: false, words: 0, streak: 0, days: [] };
    try {
      diary = await readDiary(app, cfg, now);
    } catch {
      diary = { written: false, words: 0, streak: 0, days: [] };
    }

    return {
      status: 'ok',
      memo,
      diary,
      favorites,
      clipbook,
      belongings,
      cinema,
      knowledge,
    };
  } catch (e: unknown) {
    const message = e instanceof Error && e.message ? e.message : 'bz 数据解析失败';
    return emptyBzSnap('error', message);
  }
}

/* ---------------- 动作 ---------------- */

export async function actBz(
  deps: ProviderDeps,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<ActionResult> {
  if (action === 'open') {
    const cmd = KEY_COMMAND[str(payload.key ?? '')];
    if (!cmd) return { ok: false, message: '未知入口' };
    if (!deps.runCommand) return { ok: false, message: '未配置命令执行' };
    return deps.runCommand(cmd) ? { ok: true } : { ok: false, message: '命令未找到' };
  }
  /* 备忘录行内勾选：走 bz 备忘录门面（与 bz 面板同一套落盘） */
  if (action === 'memo-toggle') {
    const id = str(payload.id);
    const done = payload.done !== false;
    if (!id) return { ok: false, message: '条目不存在' };
    const memo = bzLink(deps.app)?.memo;
    if (!memo?.toggle) return { ok: false, message: 'bz 未启用或版本过旧' };
    const ok = await memo.toggle(id, done);
    return ok ? { ok: true, message: done ? '已完成' : '已恢复' } : { ok: false, message: '条目不存在' };
  }
  const res = await invokeDomainApi(bzLink(deps.app), action, payload);
  return res ?? { ok: false, message: `未知动作 ${action}` };
}
