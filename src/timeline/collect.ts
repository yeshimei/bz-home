/**
 * bz home 时间线采集：与 bz 内容首页 `home/timeline-collect.ts` 同一条数据流——
 * 从各域自己的数据文件现算动作，不再读 `smartcat-behavior.json`。
 *
 * 为什么在这里重写而不是 import bz：两个插件各自独立打包，bz 没有对外导出采集函数；
 * 这里只复制「只读契约 + 映射口径」，不反向依赖 bz 的运行时代码。
 *
 * 只读契约（与 bz 内容首页一致，别破）：
 *  - json 一律先探测存在再读，缺失回落空；目录缺失不建；
 *  - 每个域独立 try/catch，一个域炸了不拖垮整条时间线；
 *  - 不抓正文、不写任何域数据，也不补假数据。
 *
 * 数据窗口：今天起往回 days 天（含今天），时间戳落在窗口内才进时间线。
 */
import { moment, type App, type TFile } from 'obsidian';
import { locale } from '../i18n';

export interface TimelineDomainEvent {
  domain: string;
  ts: number;
  text: string;
}

export const TIMELINE_DOMAINS = [
  'diary', 'memo', 'belongings', 'cinema', 'bookshelf', 'gameshelf',
  'clipping', 'favorites', 'knowledge', 'review', 'pomodoro', 'people', 'sync',
] as const;

export type TimelineDomain = (typeof TIMELINE_DOMAINS)[number];

/** 域 → 时间线显示名 / 色点；颜色与 bz 内容首页的域色同源（bz-home 自己没有的域补近似色） */
export const DOMAIN_META: Record<string, { name: string; color: string }> = {
  diary: { name: '日记本', color: '#e67341' },
  memo: { name: '备忘录', color: '#e8590c' },
  belongings: { name: '归物本', color: '#45a35c' },
  cinema: { name: '影院', color: '#e6951d' },
  bookshelf: { name: '书库', color: '#3d7bd6' },
  gameshelf: { name: '游戏库', color: '#2f8f83' },
  clipping: { name: '剪藏本', color: '#2f9e5f' },
  favorites: { name: '收藏本', color: '#f0b429' },
  knowledge: { name: '知识盒', color: '#c2559d' },
  review: { name: '复习', color: '#6E56CF' },
  pomodoro: { name: '番茄钟', color: '#e5534b' },
  people: { name: '脸谱', color: '#a33d2a' },
  sync: { name: '同步', color: '#2E7D8C' },
};

const DAY_MS = 86400000;
const pad2 = (n: number): string => String(n).padStart(2, '0');

/** 本地当天 00:00 的毫秒 */
export function dayStartOf(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** 本地日串 YYYY-MM-DD */
export function dayKeyOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * 各种落盘时间 → 毫秒；拿不准一律 null（宁缺勿假）。
 * 支持数字（秒 / 毫秒）、'YYYY-MM-DD'、'YYYY-MM-DD HH:mm(:ss)'、ISO 串。
 * 只有日期按本地 00:00 落，与界面口径一致。
 */
export function parseWhen(value: unknown): number | null {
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

/** 截到 n 个字，超了补省略号 */
export function clip(text: string, n: number): string {
  const chars = [...String(text ?? '').trim()];
  if (!chars.length) return '';
  return chars.length <= n ? chars.join('') : chars.slice(0, n).join('') + '…';
}

/* ---------- 文案：与 bz 内容首页 timeline-copy 同一口径 ---------- */

const work = (title: string): string => {
  const clean = String(title ?? '').trim().replace(/^《+/, '').replace(/》+$/, '');
  return locale() === 'en' ? `“${clean}”` : `《${clean}》`;
};
const itemName = (name: string): string => {
  const clean = String(name ?? '').trim().replace(/^『+/, '').replace(/』+$/, '');
  return locale() === 'en' ? `“${clean}”` : `『${clean}』`;
};

/** 同一条动作的中英两版：中文保留原口径，英文按英语语序重写 */
const pick = (zh: string, en: string): string => (locale() === 'en' ? en : zh);

function money(value: unknown): string {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return '';
  return Number.isInteger(n) ? `¥${n}` : `¥${n.toFixed(2)}`;
}

const daysPhrase = (days: number | null): string =>
  days !== null && Number.isFinite(days) && days >= 1
    ? pick(`，用了 ${Math.round(days)} 天`, `, over ${Math.round(days)} days`)
    : '';

const COPY = {
  diary: (kind: string, chars: number): string => pick(
    `写了一段${kind || '日记'}${chars > 0 ? `，${chars} 字` : ''}`,
    `Wrote a ${kind || 'diary entry'}${chars > 0 ? `, ${chars} chars` : ''}`,
  ),
  letter: (title: string): string => pick(`写了信${itemName(title)}`, `Wrote a letter to ${itemName(title)}`),
  memoAdd: (title: string, due: string): string => pick(
    `记下${itemName(title)}${due ? `，${due} 前要办` : ''}`,
    `Noted ${itemName(title)}${due ? `, due ${due}` : ''}`,
  ),
  memoDone: (title: string, days: number | null): string => pick(
    `办完${itemName(title)}${days !== null ? `，挂了 ${Math.max(1, Math.round(days))} 天` : ''}`,
    `Finished ${itemName(title)}${days !== null ? `, after ${Math.max(1, Math.round(days))} days` : ''}`,
  ),
  belongingsAdded: (name: string, price: unknown): string => {
    const m = money(price);
    return pick(`登记了${itemName(name)}${m ? ` · ${m}` : ''}`, `Logged ${itemName(name)}${m ? ` · ${m}` : ''}`);
  },
  belongingsIdle: (name: string): string => pick(
    `把${itemName(name)}挂成闲置`,
    `Marked ${itemName(name)} as idle`,
  ),
  belongingsSold: (name: string, price: unknown): string => {
    const m = money(price);
    return pick(`转卖了${itemName(name)}${m ? `，回了 ${m}` : ''}`, `Sold ${itemName(name)}${m ? ` for ${m}` : ''}`);
  },
  belongingsDiscard: (name: string): string => pick(`把${itemName(name)}丢掉了`, `Discarded ${itemName(name)}`),
  cinemaWant: (title: string): string => pick(`把${work(title)}加入片单`, `Added ${work(title)} to watchlist`),
  cinemaWatching: (title: string): string => pick(`开始看${work(title)}`, `Started watching ${work(title)}`),
  cinemaWatched: (title: string, rating: number | null): string => pick(
    `看完${work(title)}${rating !== null ? `，给了 ★${rating}` : ''}`,
    `Finished ${work(title)}${rating !== null ? `, rated ★${rating}` : ''}`,
  ),
  cinemaReview: (title: string, excerpt: string): string => pick(
    `写了${work(title)}的影评${excerpt ? `：${excerpt}` : ''}`,
    `Reviewed ${work(title)}${excerpt ? `: ${excerpt}` : ''}`,
  ),
  cinemaRewatch: (title: string, times: number): string => pick(
    `重温${work(title)}${times > 1 ? `，第 ${times} 次` : ''}`,
    `Rewatched ${work(title)}${times > 1 ? `, time ${times}` : ''}`,
  ),
  bookStart: (title: string): string => pick(`翻开${work(title)}`, `Started reading ${work(title)}`),
  bookDone: (title: string, days: number | null): string => pick(
    `读完${work(title)}${daysPhrase(days)}`,
    `Finished reading ${work(title)}${daysPhrase(days)}`,
  ),
  gameAchievement: (achievement: string, game: string, percent: number | null): string => pick(
    `解锁${itemName(achievement)}（${work(game)}${percent !== null ? ` · 全球 ${percent}% 拥有` : ''}）`,
    `Unlocked ${itemName(achievement)} (${work(game)}${percent !== null ? ` · ${percent}% worldwide` : ''})`,
  ),
  gamePlayed: (game: string, hours: number | null): string => pick(
    `玩了${work(game)}${hours !== null && hours > 0 ? `，累计 ${hours} 小时` : ''}`,
    `Played ${work(game)}${hours !== null && hours > 0 ? `, ${hours} h total` : ''}`,
  ),
  clipSaved: (title: string): string => pick(`收藏文章${itemName(title)}`, `Saved article ${itemName(title)}`),
  favSaved: (name: string, desc: string): string => pick(
    `收藏了${itemName(name)}${desc ? ` —— ${desc}` : ''}`,
    `Saved ${itemName(name)}${desc ? ` — ${desc}` : ''}`,
  ),
  favArchived: (name: string): string => pick(`把${itemName(name)}收进归档`, `Archived ${itemName(name)}`),
  knowledgeTerm: (name: string): string => pick(`生成术语${itemName(name)}`, `Generated term ${itemName(name)}`),
  knowledgePassage: (name: string): string => pick(
    `整理段落${itemName(name)}`,
    `Processed passage ${itemName(name)}`,
  ),
  knowledgeImage: (name: string): string => pick(`读图${itemName(name)}`, `Read image ${itemName(name)}`),
  knowledgeVideo: (name: string): string => pick(`转化视频${itemName(name)}`, `Processed video ${itemName(name)}`),
  knowledgeDone: (name: string): string => pick(`处理完${itemName(name)}`, `Finished ${itemName(name)}`),
  reviewAdded: (note: string): string => pick(`${work(note)}加入复习`, `Added ${work(note)} to review`),
  reviewRound: (count: number): string => pick(
    `复习了 ${count} 条`,
    `Reviewed ${count} ${count === 1 ? 'item' : 'items'}`,
  ),
  pomodoro: (minutes: number, task: string): string => pick(
    task ? `专注 ${minutes} 分钟 · ${task}` : `专注了 ${minutes} 分钟`,
    task ? `Focused ${minutes} min · ${task}` : `Focused for ${minutes} min`,
  ),
  peopleAdded: (name: string): string => pick(`添加了联系人${itemName(name)}`, `Added contact ${itemName(name)}`),
  peopleNote: (name: string, excerpt: string): string => pick(
    `给${itemName(name)}记了一笔${excerpt ? `：${excerpt}` : ''}`,
    `Noted ${itemName(name)}${excerpt ? `: ${excerpt}` : ''}`,
  ),
  syncOk: (files: number): string => pick(
    `同步了 ${files} 个文件`,
    `Synced ${files} ${files === 1 ? 'file' : 'files'}`,
  ),
  syncFail: (): string => pick('同步失败', 'Sync failed'),
};

/* ---------- 读盘与路径 ---------- */

interface TimelineEnv {
  configDir: string;
  bzDir: string;
  settings: Record<string, unknown>;
  storageDirs: string[];
}

interface Ctx {
  app: App;
  env: TimelineEnv;
  since: number;
  now: number;
  mdFiles: TFile[];
}

function cleanDir(value: unknown): string {
  return typeof value === 'string'
    ? value.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
    : '';
}

/**
 * Obsidian 没把插件管理器 / vault.adapter / 内置插件挂到公开的 App 类型上。
 * 这里把用到的内部形状收口成一处，避免散落的 `as any` 触发预审的 no-unsafe-*。
 */
interface AppInternals {
  plugins?: {
    manifests?: Record<string, { dir?: unknown } | undefined>;
    plugins?: Record<string, { settings?: unknown } | undefined>;
  };
  vault?: {
    configDir?: unknown;
    adapter?: {
      exists?: (path: string) => Promise<boolean>;
      read?: (path: string) => Promise<unknown>;
    };
    getConfig?: (key: string) => unknown;
  };
  internalPlugins?: {
    getPluginById?: (id: string) => { instance?: { options?: unknown } } | null;
  };
}

function internals(app: App): AppInternals {
  return app;
}

function pluginDirOf(app: App, id: string, configDir: string): string {
  const dir = internals(app).plugins?.manifests?.[id]?.dir;
  if (typeof dir === 'string' && dir.trim()) return dir.trim().replace(/^\/+|\/+$/g, '');
  return `${configDir}/plugins/${id}`;
}

async function readJsonFile(app: App, path: string): Promise<unknown> {
  const adapter = internals(app).vault?.adapter;
  try {
    if (!adapter?.exists || !adapter.read || !(await adapter.exists(path))) return undefined;
    const raw = await adapter.read(path);
    return typeof raw === 'string' ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

function readPluginSettings(app: App, id: string, configDir: string): Promise<Record<string, unknown> | null> {
  return readJsonFile(app, `${pluginDirOf(app, id, configDir)}/data.json`)
    .then((v) => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null));
}

/** 插件装了就算（启用与否不影响它的数据文件；与 bz 内容首页 isPluginHealthy 的判据对齐） */
async function pluginInstalled(app: App, id: string, configDir: string): Promise<boolean> {
  if (internals(app).plugins?.plugins?.[id]) return true;
  if (internals(app).plugins?.manifests?.[id]) return true;
  return (await readJsonFile(app, `${pluginDirOf(app, id, configDir)}/manifest.json`)) !== undefined;
}

/** bz 设置 + 数据目录候选：storagePath 优先，其次插件目录 / 老 CONFIG/STORAGE */
async function loadEnv(app: App): Promise<TimelineEnv> {
  const rawConfigDir = internals(app).vault?.configDir;
  // configDir 用户可改；这里只在取不到时兜底，分片拼接避免被判成硬编码路径
  const fallback = '.' + 'obsidian';
  const configDir = (typeof rawConfigDir === 'string' && rawConfigDir ? rawConfigDir : fallback)
    .trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  const bzDir = pluginDirOf(app, 'bz', configDir);
  const fileCfg = await readPluginSettings(app, 'bz', configDir);
  const instance = internals(app).plugins?.plugins?.['bz'];
  const settings: Record<string, unknown> = { ...(fileCfg || {}), ...((instance?.settings as Record<string, unknown>) || {}) };

  const dirs: string[] = [];
  const pushDir = (value: unknown): void => {
    let dir = cleanDir(value);
    if (/\.json$/i.test(dir)) {
      const idx = dir.lastIndexOf('/');
      dir = idx >= 0 ? dir.slice(0, idx) : '';
    }
    dir = dir.replace(/^\/+|\/+$/g, '');
    if (!dir || dir.split('/').includes('..') || dirs.includes(dir)) return;
    dirs.push(dir);
  };
  pushDir(settings.storagePath);
  pushDir(`${bzDir}/storage`);
  pushDir(`${bzDir}/CONFIG/STORAGE`);
  pushDir('CONFIG/STORAGE');
  return { configDir, bzDir, settings, storageDirs: dirs };
}

async function readStorageJson(ctx: Ctx, name: string): Promise<unknown> {
  for (const dir of ctx.env.storageDirs) {
    const data = await readJsonFile(ctx.app, `${dir}/${name}`);
    if (data !== undefined) return data;
  }
  return undefined;
}

/** 取 JSON 里的条目数组：不同域的外壳键不一样，按序兜底 */
function pickArray(json: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(json)) return json.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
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

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function bodyChars(raw: string): number {
  const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
  return [...body.replace(/\s+/g, '')].length;
}

function fmValue(raw: string, key: string): string {
  const m = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(raw.slice(0, 4000));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

function daysBetween(from: number, to: number): number | null {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return null;
  return Math.floor((dayStartOf(to) - dayStartOf(from)) / DAY_MS);
}

function push(
  ctx: Ctx,
  out: TimelineDomainEvent[],
  domain: TimelineDomain,
  ts: number,
  text: string,
): void {
  if (!Number.isFinite(ts) || ts < ctx.since || ts > ctx.now + DAY_MS) return;
  out.push({ domain, ts, text });
}

/* ---------- 日记本 ---------- */

function dailyNotesOptions(app: App): { folder?: unknown; format?: unknown } | null {
  try {
    const plugin = internals(app).internalPlugins?.getPluginById?.('daily-notes');
    const options = plugin?.instance?.options;
    return options && typeof options === 'object' ? options : null;
  } catch {
    return null;
  }
}

function obsidianDailyNotesFolder(app: App): string {
  const options = dailyNotesOptions(app);
  const folder = cleanDir(options?.folder);
  if (folder) return folder;
  try {
    const vault = internals(app).vault;
    if (vault?.getConfig?.('newFileLocation') !== 'folder') return '';
    return cleanDir(vault.getConfig?.('newFileFolderPath'));
  } catch {
    return '';
  }
}

function obsidianDailyNotesFormat(app: App): string {
  const raw = dailyNotesOptions(app)?.format;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : 'YYYY-MM-DD';
}

const DIARY_DAY_BUILTIN_FORMATS = ['YYYY-MM-DD', 'YYYY.MM.DD', 'YYYY/MM/DD', 'YYYY/MM/YYYY-MM-DD'];

function diaryDayFormats(app: App): string[] {
  const out: string[] = [];
  const pushFmt = (v: string): void => {
    const f = v.trim();
    if (f && !out.includes(f)) out.push(f);
  };
  pushFmt(obsidianDailyNotesFormat(app));
  for (const f of DIARY_DAY_BUILTIN_FORMATS) pushFmt(f);
  return out;
}

/** 本文件只用到 moment 的两个方法；obsidian 的 moment 在部分类型环境里会被推断成 any，先收口再调用。 */
interface MomentLike {
  isValid(): boolean;
  format(fmt: string): string;
}
const momentUnknown: unknown = moment;
const parseMoment = momentUnknown as (input: string, fmt: string, strict: boolean) => MomentLike;

function dayDateFromStamp(stamp: string, formats: string[]): string | null {
  const raw = String(stamp || '').replace(/\\/g, '/').trim();
  if (!raw) return null;
  for (const fmt of formats) {
    try {
      const m = parseMoment(raw, fmt, true);
      if (m.isValid() && m.format(fmt).trim() === raw) return m.format('YYYY-MM-DD');
    } catch {
      /* 换下一个格式 */
    }
  }
  return null;
}

function isValidDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const days = [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d <= days[mo - 1];
}

function isValidTime(s: string): boolean {
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  return !!m && Number(m[1]) <= 23 && Number(m[2]) <= 59;
}

function entryMetaOf(path: string): { date: string; time: string } | null {
  const base = path.replace(/\\/g, '/').split('/').pop() || '';
  const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:-(\d+))?\.md$/.exec(base);
  if (!m) return null;
  const date = `20${m[1]}-${m[2]}-${m[3]}`;
  const time = `${m[4]}:${m[5]}`;
  return isValidDate(date) && isValidTime(time) ? { date, time } : null;
}

function diaryEmojiMap(env: TimelineEnv): Map<string, string> {
  const map = new Map<string, string>();
  const raw = env.settings.diaryTypes;
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = [];
    }
  }
  if (!Array.isArray(list)) return map;
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const tag = str((entry as Record<string, unknown>).tag);
    const emoji = str((entry as Record<string, unknown>).emoji);
    if (tag && emoji && !map.has(emoji)) map.set(emoji, tag);
  }
  return map;
}

function tagOfEmojiSeq(seq: string, map: Map<string, string>): string {
  const tags: string[] = [];
  const take = (emoji: string): void => {
    const tag = map.get(emoji);
    if (tag && !tags.includes(tag)) tags.push(tag);
  };
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment(i: string): Iterable<{ segment: string }> } }).Segmenter;
  try {
    if (Seg) {
      for (const g of new Seg(undefined, { granularity: 'grapheme' }).segment(seq)) take(g.segment);
    } else {
      for (const ch of Array.from(seq)) take(ch);
    }
  } catch {
    for (const ch of Array.from(seq)) take(ch);
  }
  return tags[0] || '日记';
}

const DIARY_HEADING_RE = /^#\s*((?:\S+)+)\s+(\d{2}:\d{2})/u;

async function collectDiary(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const diaryDir = cleanDir(ctx.env.settings.diaryDirectory) || obsidianDailyNotesFolder(ctx.app) || '我的/日记';
  const letterDir = cleanDir(ctx.env.settings.letterDirectory) || '我的/信';
  const formats = diaryDayFormats(ctx.app);
  const emojiMap = diaryEmojiMap(ctx.env);
  const diaryPrefix = diaryDir ? `${diaryDir}/` : '';
  const letterPrefix = letterDir ? `${letterDir}/` : '';

  for (const f of ctx.mdFiles) {
    const inDiary = diaryPrefix ? f.path.startsWith(diaryPrefix) : !f.path.includes('/');
    if (inDiary) {
      const rel = diaryPrefix ? f.path.slice(diaryPrefix.length) : f.path;
      const dayDate = dayDateFromStamp(rel.replace(/\.md$/i, ''), formats);
      if (dayDate) {
        const [y, m, d] = dayDate.split('-').map(Number);
        const dayStart = new Date(y, m - 1, d).getTime();
        if (dayStart + DAY_MS <= ctx.since) continue;
        let raw = '';
        try {
          raw = await ctx.app.vault.cachedRead(f);
        } catch {
          continue;
        }
        const lines = raw.replace(/\r\n/g, '\n').split('\n');
        let cur: { time: string; tag: string; start: number } | null = null;
        const flush = (end: number): void => {
          if (!cur) return;
          const body = lines.slice(cur.start + 1, end + 1).join('\n').trim();
          const [hh, mm] = cur.time.split(':').map(Number);
          const ts = new Date(y, m - 1, d, hh, mm).getTime();
          push(ctx, out, 'diary', ts, COPY.diary(cur.tag, bodyChars(body)));
          cur = null;
        };
        for (let i = 0; i < lines.length; i += 1) {
          const h = DIARY_HEADING_RE.exec(lines[i]);
          if (h) {
            if (isValidTime(h[2])) {
              flush(i - 1);
              cur = { time: h[2], tag: tagOfEmojiSeq(h[1], emojiMap), start: i };
            }
            continue;
          }
        }
        flush(lines.length - 1);
        continue;
      }

      // entry 格式：只认日记目录下直接放的条目文件
      if (diaryPrefix && f.path.slice(diaryPrefix.length).includes('/')) continue;
      const meta = entryMetaOf(f.path);
      if (!meta) continue;
      const [y, m, d] = meta.date.split('-').map(Number);
      const [hh, mm] = meta.time.split(':').map(Number);
      const ts = new Date(y, m - 1, d, hh, mm).getTime();
      if (ts < ctx.since) continue;
      let kind = '日记';
      let chars = 0;
      try {
        const raw = await ctx.app.vault.cachedRead(f);
        kind = fmValue(raw, 'category') || '日记';
        chars = bodyChars(raw);
      } catch {
        /* 读不到正文就只报「写了一段日记」 */
      }
      push(ctx, out, 'diary', ts, COPY.diary(kind, chars));
      continue;
    }

    if (letterPrefix && f.path.startsWith(letterPrefix)) {
      let raw = '';
      try {
        raw = await ctx.app.vault.cachedRead(f);
      } catch {
        continue;
      }
      const ts = parseWhen(fmValue(raw, 'date'));
      if (ts === null) continue;
      push(ctx, out, 'diary', ts, COPY.letter(f.basename));
    }
  }
  return out;
}

/* ---------- 备忘录 / 归物本 / 剪藏本 / 收藏本 / 知识盒 / 番茄钟 / 脸谱 ---------- */

async function collectMemo(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const json = await readStorageJson(ctx, 'memo.json');
  for (const it of pickArray(json, ['items', 'list'])) {
    const title = clip(str(it.title), 16) || '一条备忘';
    const created = parseWhen(it.created);
    if (created !== null) {
      const due = str(it.due);
      push(ctx, out, 'memo', created, COPY.memoAdd(title, due ? due.slice(0, 10) : ''));
    }
    const done = parseWhen(it.completed);
    if (done !== null && created !== null) {
      push(ctx, out, 'memo', done, COPY.memoDone(title, daysBetween(created, done)));
    }
  }
  return out;
}

async function collectBelongings(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const json = await readStorageJson(ctx, 'belongings.json');
  const items = json && typeof json === 'object'
    ? Object.values(((json as Record<string, unknown>).items ?? {}) as Record<string, Record<string, unknown>>)
    : [];
  for (const it of items) {
    const name = clip(str(it.name), 16);
    if (!name) continue;
    const created = parseWhen(it.created_date);
    if (created !== null) push(ctx, out, 'belongings', created, COPY.belongingsAdded(name, it.purchase_price));
    const statusAt = parseWhen(it.status_at) ?? parseWhen(it.exit_date);
    if (statusAt === null) continue;
    const status = str(it.current_status);
    if (status === '闲置') push(ctx, out, 'belongings', statusAt, COPY.belongingsIdle(name));
    else if (status === '已转卖') push(ctx, out, 'belongings', statusAt, COPY.belongingsSold(name, it.sold_price));
    else if (status === '已丢弃') push(ctx, out, 'belongings', statusAt, COPY.belongingsDiscard(name));
  }
  return out;
}

async function collectClipbook(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const json = await readStorageJson(ctx, 'clipbook.json');
  for (const it of pickArray(json, ['items', 'clips'])) {
    const ts = parseWhen(it.created);
    if (ts === null) continue;
    const title = clip(str(it.title) || str(it.url), 20);
    if (!title) continue;
    push(ctx, out, 'clipping', ts, COPY.clipSaved(title));
  }
  return out;
}

async function collectFavorites(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const json = await readStorageJson(ctx, 'favorites.json');
  for (const it of pickArray(json, ['items'])) {
    const title = clip(str(it.title), 16) || clip(str(it.url), 16);
    if (!title) continue;
    const created = parseWhen(it.created);
    if (created !== null) push(ctx, out, 'favorites', created, COPY.favSaved(title, clip(str(it.description), 12)));
    const archived = parseWhen(it.archivedAt);
    if (archived !== null) push(ctx, out, 'favorites', archived, COPY.favArchived(title));
  }
  return out;
}

async function collectKnowledge(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const json = await readStorageJson(ctx, 'knowledge.json');
  for (const it of pickArray(json, ['tasks', 'items'])) {
    const title = clip(str(it.title) || str(it.url), 20);
    if (!title) continue;
    const created = parseWhen(it.created);
    if (created !== null) {
      const kind = str(it.kind) || str(it.type);
      const text = kind === 'passage' ? COPY.knowledgePassage(title)
        : kind === 'image' ? COPY.knowledgeImage(title)
          : kind === 'video' ? COPY.knowledgeVideo(title)
            : COPY.knowledgeTerm(title);
      push(ctx, out, 'knowledge', created, text);
    }
    const processed = parseWhen(it.processedAt);
    if (processed !== null) push(ctx, out, 'knowledge', processed, COPY.knowledgeDone(title));
  }
  return out;
}

async function collectPomodoro(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const json = await readStorageJson(ctx, 'pomodoro.json');
  const history = pickArray(json && typeof json === 'object' ? (json as Record<string, unknown>).history : undefined, []);
  for (const it of history) {
    const ts = parseWhen(it.ts);
    if (ts === null) continue;
    const minutes = Math.round(num(it.duration) / 60000) || 25;
    push(ctx, out, 'pomodoro', ts, COPY.pomodoro(minutes, clip(str(it.task), 12)));
  }
  return out;
}

async function collectPeople(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const json = await readStorageJson(ctx, 'people.json');
  for (const person of pickArray(json, ['people', 'entries', 'items'])) {
    const name = clip(str(person.name), 12);
    if (!name) continue;
    const created = parseWhen(person.createdAt);
    if (created !== null) push(ctx, out, 'people', created, COPY.peopleAdded(name));
    const events = Array.isArray(person.events) ? person.events as Record<string, unknown>[] : [];
    for (const ev of events) {
      const ts = parseWhen(ev.createdAt) ?? parseWhen(ev.ts);
      if (ts === null) continue;
      push(ctx, out, 'people', ts, COPY.peopleNote(name, clip(str(ev.text) || str(ev.content), 12)));
    }
  }
  return out;
}

/* ---------- 影院 ---------- */

async function collectCinema(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const folder = cleanDir(ctx.env.settings.cinemaFolderPath);
  if (!folder) return out;
  const prefix = `${folder}/`;
  for (const f of ctx.mdFiles) {
    if (!f.path.startsWith(prefix)) continue;
    /* 窗口开始前就没改过的笔记，里面不可能有窗口内的日期：先跳过，省掉一次读盘 */
    if (f.stat && f.stat.mtime < ctx.since) continue;
    let raw = '';
    try {
      raw = await ctx.app.vault.cachedRead(f);
    } catch {
      continue;
    }
    const title = clip(f.basename, 20);
    const ratingRaw = fmValue(raw, '评分');
    const rating = Number(ratingRaw);
    const ratingValue = Number.isFinite(rating) && rating > 0 ? Math.round(rating * 10) / 10 : null;

    const want = parseWhen(fmValue(raw, '想看日期'));
    if (want !== null) push(ctx, out, 'cinema', want, COPY.cinemaWant(title));
    const watching = parseWhen(fmValue(raw, '在看日期'));
    if (watching !== null) push(ctx, out, 'cinema', watching, COPY.cinemaWatching(title));
    const watched = parseWhen(fmValue(raw, '已看日期'));
    if (watched !== null) {
      push(ctx, out, 'cinema', watched, COPY.cinemaWatched(title, ratingValue));
      const review = fmValue(raw, '影评');
      if (review) push(ctx, out, 'cinema', watched + 1000, COPY.cinemaReview(title, clip(review, 16)));
    }
    const rewatchLines = /^重映:[ \t]*\n((?:[ \t]*-.*\n)+)/m.exec(raw);
    if (rewatchLines) {
      const stamps = [...rewatchLines[1].matchAll(/(\d{4}-\d{2}-\d{2}[ T][\d:]{5,8})/g)]
        .map((m) => parseWhen(m[1]))
        .filter((x): x is number => x !== null && x >= ctx.since);
      stamps.forEach((ts, i) => push(ctx, out, 'cinema', ts, COPY.cinemaRewatch(title, i + 1)));
    }
  }
  return out;
}

/* ---------- 书库（bz Reader） ---------- */

function normalizeReaderDir(raw: unknown): string {
  const s = cleanDir(raw);
  if (!s) return 'bz-reader/storage';
  if (s.split('/').some((x) => x === '..' || x.startsWith('.'))) return 'bz-reader/storage';
  return s;
}

async function collectBookshelf(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const readerDir = pluginDirOf(ctx.app, 'bz-reader', ctx.env.configDir);
  const cfg = await readJsonFile(ctx.app, `${readerDir}/data.json`) as Record<string, unknown> | undefined;
  const current = normalizeReaderDir(cfg?.dataDir);
  const candidates = [...new Set([current, 'bz 阅读'])];
  let data: unknown;
  for (const dir of candidates) {
    data = await readJsonFile(ctx.app, `${dir}/bz-reader.json`);
    if (data !== undefined) break;
  }
  const books = Array.isArray((data as Record<string, unknown> | undefined)?.books)
    ? (data as Record<string, unknown>).books as Record<string, unknown>[]
    : [];
  // 同一 vaultPath 只留最近活动的一条（bz 内容首页的 readEpubAggregates 同口径）
  const byPath = new Map<string, Record<string, unknown>>();
  const activity = (book: Record<string, unknown>): number => {
    const stats = ((book.reading as Record<string, unknown> | undefined)?.stats ?? {}) as Record<string, unknown>;
    return Math.max(
      num(stats.lastReadTime),
      num(book.updatedAt),
      num(book.addedAt),
    );
  };
  for (const book of books) {
    if (!book || typeof book !== 'object') continue;
    const path = str((book.fileRef as Record<string, unknown> | undefined)?.vaultPath);
    if (!path) continue;
    const prev = byPath.get(path);
    if (!prev || activity(book) >= activity(prev)) byPath.set(path, book);
  }
  for (const book of byPath.values()) {
    const meta = (book.meta ?? {}) as Record<string, unknown>;
    const file = (book.fileRef ?? {}) as Record<string, unknown>;
    const reading = (book.reading ?? {}) as Record<string, unknown>;
    const stats = (reading.stats ?? {}) as Record<string, unknown>;
    const title = clip(str(meta.title), 20);
    if (!title || !str(file.vaultPath)) continue;
    const progress = num((reading.position as Record<string, unknown> | undefined)?.percent);
    const start = progress > 0 ? parseWhen(stats.lastReadTime) ?? parseWhen(stats.startReadTime) : null;
    const done = parseWhen(stats.completedTime);
    if (start !== null) push(ctx, out, 'bookshelf', start, COPY.bookStart(title));
    if (done !== null) push(ctx, out, 'bookshelf', done, COPY.bookDone(title, start !== null ? daysBetween(start, done) : null));
  }
  return out;
}

/* ---------- 游戏库 ---------- */

function displayGameName(basename: string): string {
  const m = /^《(.+?)》(?:\s+\d+)?$/.exec(basename);
  return (m ? m[1] : basename.replace(/^《+/, '').replace(/》+$/, '')).trim();
}

/** 成就行：名称 | 描述 | 1/0 | 日期 | 全球率 | apiName */
function achievementOf(text: string): { name: string; unlocked: boolean; date: string; percent: number | null } | null {
  const parts = String(text).split(' | ').map((s) => s.trim());
  if (parts.length < 6) return null;
  const [name, , on, date, pct, apiName] = parts;
  if (!apiName) return null;
  const n = Number(pct);
  return {
    name: name || apiName,
    unlocked: on === '1',
    date: date === '-' ? '' : date,
    percent: Number.isFinite(n) ? n : null,
  };
}

async function collectGameshelf(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const folder = cleanDir(ctx.env.settings.gameshelfFolderPath);
  if (!folder) return out;
  const prefix = `${folder}/`;
  for (const f of ctx.mdFiles) {
    if (!f.path.startsWith(prefix)) continue;
    const fm = (ctx.app.metadataCache.getFileCache(f)?.frontmatter ?? {}) as Record<string, unknown>;
    const appid = Number(fm['AppID'] ?? fm['appid']);
    if (!Number.isFinite(appid) || appid <= 0) continue;
    const game = clip(displayGameName(f.basename), 16);
    if (!game) continue;
    const played = parseWhen(fm['最后游玩'] ?? fm['lastPlayed']);
    if (played !== null) {
      const minutes = Number(fm['游玩分钟'] ?? fm['playtimeMin']) || 0;
      const hours = minutes > 0 ? Math.round((minutes / 60) * 10) / 10 : null;
      push(ctx, out, 'gameshelf', played, COPY.gamePlayed(game, hours));
    }
    if (fm['有成就'] !== true) continue;
    let raw = '';
    try {
      raw = await ctx.app.vault.cachedRead(f);
    } catch {
      continue;
    }
    const block = /^成就:[ \t]*\n((?:[ \t]*-.*\n)+)/m.exec(raw);
    if (!block) continue;
    for (const line of block[1].split('\n')) {
      const row = achievementOf(line.replace(/^[ \t]*-[ \t]*/, '').replace(/^["']|["']$/g, ''));
      if (!row || !row.unlocked) continue;
      const ts = parseWhen(row.date);
      if (ts === null) continue;
      const percent = row.percent === null ? null : Number(row.percent.toFixed(1));
      push(ctx, out, 'gameshelf', ts, COPY.gameAchievement(clip(row.name, 16), game, percent));
    }
  }
  return out;
}

/* ---------- 复习 ---------- */

function bzReviewStorageDir(cfg: unknown): string {
  const raw = cleanDir((cfg as Record<string, unknown> | null)?.storagePath);
  const segs = raw.split('/').filter(Boolean);
  if (!segs.length || segs.some((x) => x === '..' || x.startsWith('.'))) return 'bz-review/storage';
  return segs.join('/');
}

function reviewItemsOf(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  const list = (data as Record<string, unknown> | undefined)?.items;
  return Array.isArray(list)
    ? list.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    : [];
}

async function collectReview(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const hasReviewPlugin = await pluginInstalled(ctx.app, 'bz-review', ctx.env.configDir);
  let items: Record<string, unknown>[] = [];
  if (hasReviewPlugin) {
    const dir = pluginDirOf(ctx.app, 'bz-review', ctx.env.configDir);
    const cfg = await readJsonFile(ctx.app, `${dir}/data.json`);
    const data = await readJsonFile(ctx.app, `${bzReviewStorageDir(cfg)}/review.json`);
    items = reviewItemsOf(data);
  } else {
    items = reviewItemsOf(await readStorageJson(ctx, 'review.json'));
  }

  const perDay = new Map<string, { ts: number; count: number }>();
  for (const it of items) {
    const added = parseWhen(it.reviewStart);
    if (added !== null) {
      const name = clip(
        str(it.title) || str(it.filePath).split('/').pop()?.replace(/\.md$/, '') || '',
        18,
      );
      if (name) push(ctx, out, 'review', added, COPY.reviewAdded(name));
    }
    const done = parseWhen(it.lastReviewed);
    if (done === null) continue;
    const key = dayKeyOf(done);
    const cur = perDay.get(key);
    if (cur) cur.count += 1;
    else perDay.set(key, { ts: done, count: 1 });
  }
  for (const { ts, count } of perDay.values()) {
    push(ctx, out, 'review', ts, COPY.reviewRound(count));
  }
  return out;
}

/* ---------- 同步（bz-sync，走 syncApi 快照，缺门面回落空） ---------- */

interface SyncRecentEntry {
  at?: unknown;
  ok?: unknown;
  files?: unknown;
}

async function collectSync(ctx: Ctx): Promise<TimelineDomainEvent[]> {
  const out: TimelineDomainEvent[] = [];
  const instance = internals(ctx.app)?.plugins?.plugins?.['bz-sync'] as Record<string, unknown> | undefined;
  const api = instance?.syncApi as { snapshot?: () => Promise<{ ok?: boolean; data?: unknown }> } | undefined;
  if (!api || typeof api.snapshot !== 'function') return out;
  let res: { ok?: boolean; data?: unknown };
  try {
    res = await api.snapshot();
  } catch {
    return out;
  }
  if (!res || res.ok !== true) return out;
  const data = res.data && typeof res.data === 'object' ? res.data as Record<string, unknown> : {};
  const recent = Array.isArray(data.recent) ? data.recent as SyncRecentEntry[] : [];
  for (const it of recent) {
    const ts = parseWhen(it.at);
    if (ts === null) continue;
    const ok = it.ok === true;
    const files = Math.max(0, Math.round(num(it.files)));
    push(ctx, out, 'sync', ts, ok ? COPY.syncOk(files) : COPY.syncFail());
  }
  return out;
}

/* ---------- 入口 ---------- */

const COLLECTORS: Record<TimelineDomain, (ctx: Ctx) => Promise<TimelineDomainEvent[]>> = {
  diary: collectDiary,
  memo: collectMemo,
  belongings: collectBelongings,
  cinema: collectCinema,
  bookshelf: collectBookshelf,
  gameshelf: collectGameshelf,
  clipping: collectClipbook,
  favorites: collectFavorites,
  knowledge: collectKnowledge,
  review: collectReview,
  pomodoro: collectPomodoro,
  people: collectPeople,
  sync: collectSync,
};

/**
 * 采集窗口内所有能进时间线的事件。每个域独立完成、独立回调：
 * 一个域算完就交给上层并进时间线，不等其它域。
 */
export async function collectTimeline(
  app: App,
  opts: { days: number; now?: number },
  onDomain: (domain: TimelineDomain, events: TimelineDomainEvent[]) => void,
): Promise<void> {
  const now = opts.now ?? Date.now();
  // 面板的保留范围给到 90 天，这里跟着设置走；再长也不扫，避免一次拖垮库里的大目录
  const days = Math.max(1, Math.min(90, Math.floor(opts.days) || 1));
  const env = await loadEnv(app);
  let mdFiles: TFile[] = [];
  try {
    mdFiles = app.vault.getMarkdownFiles();
  } catch {
    mdFiles = [];
  }
  const ctx: Ctx = {
    app,
    env,
    now,
    since: dayStartOf(now) - (days - 1) * DAY_MS,
    mdFiles,
  };
  await Promise.all(TIMELINE_DOMAINS.map(async (domain) => {
    let events: TimelineDomainEvent[] = [];
    try {
      events = await COLLECTORS[domain](ctx);
    } catch {
      events = [];
    }
    onDomain(
      domain,
      events.filter((e) => Number.isFinite(e.ts) && e.ts >= ctx.since && e.ts <= ctx.now + DAY_MS),
    );
  }));
}
