/**
 * bz 首页时间线的数据源：只读小橘行为流 `smartcat-behavior.json`（ADR-0132 契约）。
 *
 * 为什么不做成 bz-home 自己记：入口层只知道「打开了哪个入口」，不知道读了几页、
 * 过了几张卡；这些动作只有 bz 各域自己知道。行为流是 bz 已经落盘的现成契约，
 * 这里只读、不写，缺失或损坏就回退到本机 L1 的「打开记录」，不猜、不补假数据。
 *
 * 文件在点目录 / 插件目录里，vault 索引看不见，必须走 adapter 直读。
 */
import type { App } from 'obsidian';
import type { PanelTimelineItem } from './panel';

interface BehaviorItem {
  source: string;
  type: string;
  name: string;
  rating: number | null;
  ts: number;
}

interface DomainMeta {
  name: string;
  color: string;
  /** 时间线一行下方的副题；行为流没有可靠细节，留空就不画这一行 */
  sub: string;
}

const DOMAINS: Record<string, DomainMeta> = {
  cinema: { name: '影院', color: '#e6951d', sub: '' },
  clipping: { name: '剪藏本', color: '#2f9e5f', sub: '' },
  memo: { name: '备忘录', color: '#e8590c', sub: '' },
  knowledge: { name: '知识盒', color: '#c2559d', sub: '' },
  favorites: { name: '收藏本', color: '#f0b429', sub: '' },
  review: { name: '复习', color: '#6E56CF', sub: '' },
  diary: { name: '日记本', color: '#e67341', sub: '' },
  pomodoro: { name: '番茄钟', color: '#e5534b', sub: '' },
  belongings: { name: '归物本', color: '#45a35c', sub: '' },
  bookshelf: { name: '书库', color: '#3d7bd6', sub: '' },
};

/** 行为流 source → 首页域 id（与 bz `home/behavior-timeline.ts` 的 SOURCE_DOMAIN 同表） */
const SOURCE_DOMAIN: Record<string, string> = {
  movie: 'cinema',
  news: 'clipping',
  memo: 'memo',
  knowledge: 'knowledge',
  literature: 'knowledge',
  'bili-downloader': 'knowledge',
  favorites: 'favorites',
  review: 'review',
  diary: 'diary',
  pomodoro: 'pomodoro',
  belongings: 'belongings',
  library: 'bookshelf',
};

const pad2 = (n: number): string => String(n).padStart(2, '0');

function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function normalizeItem(raw: unknown): BehaviorItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const it = raw as Record<string, unknown>;
  const source = typeof it.source === 'string' ? it.source : '';
  const type = typeof it.type === 'string' ? it.type : '';
  if (!source || !type) return null;
  const ts = Date.parse(String(it.timestamp ?? ''));
  if (!Number.isFinite(ts)) return null;
  const meta = (it.metadata ?? {}) as Record<string, unknown>;
  let name = typeof meta.name === 'string' ? meta.name.trim() : '';
  if (!name) {
    const desc = String(it.description ?? '');
    name = desc.replace(/^[a-z-]+:[a-z-]+\s*/i, '').trim();
  }
  const rating = typeof meta.rating === 'number' && Number.isFinite(meta.rating) ? meta.rating : null;
  return { source, type, name, rating, ts };
}

const wrap = (name: string, open: string, close: string): string => (name ? `${open}${name}${close}` : '');

/** 行为条目 → 一条时间线文案；噪声动作返回 null（与 bz 的映射表逐条对齐） */
function mapEvent(item: BehaviorItem): { text: string } | null {
  const key = `${item.source}:${item.type}`;
  // 复习启动条目没有名字（coverage-source 只发 {review, started}）
  if (key === 'review:started') return { text: '开始复习' };
  const name = item.name.trim();
  if (!name) return null;
  switch (key) {
    case 'movie:want': return { text: `${wrap(name, '《', '》')}加入片单` };
    case 'movie:watching': return { text: `开始看${wrap(name, '《', '》')}` };
    case 'movie:watched': return { text: `标记${wrap(name, '《', '》')}已看` };
    case 'movie:rated': return { text: `评价${wrap(name, '《', '》')}${item.rating !== null ? ` ★${item.rating}` : ''}` };
    case 'news:saved': return { text: `收藏文章${wrap(name, '『', '』')}` };
    case 'news:skipped': return { text: `已跳过${wrap(name, '『', '』')}` };
    case 'memo:added': return { text: `新增备忘录『${name}』` };
    case 'memo:completed': return { text: `完成『${name}』` };
    case 'knowledge:term-generated':
    case 'literature:term-generated': return { text: `生成术语${wrap(name, '『', '』')}` };
    case 'knowledge:passage-generated': return { text: `整理段落${wrap(name, '『', '』')}` };
    case 'knowledge:image-generated': return { text: `读图${wrap(name, '『', '』')}` };
    case 'knowledge:converted':
    case 'literature:converted': return { text: `转化${wrap(name, '『', '』')}` };
    case 'favorites:added': return { text: `收藏站点${wrap(name, '『', '』')}` };
    case 'bili-downloader:added': return { text: `添加下载${wrap(name, '『', '』')}` };
    case 'bili-downloader:converted': return { text: `下载完成${wrap(name, '『', '』')}` };
    default: return null;
  }
}

function normalizeDir(value: unknown): string {
  return String(value || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+$/, '')
    .replace(/\.json$/i, '')
    .replace(/\/[^/]+\.json$/i, '');
}

/** 候选路径：bz 设置里的 storagePath 优先，其次插件目录 / 老 CONFIG/STORAGE */
export function behaviorCandidates(app: App): string[] {
  const anyApp = app as any;
  const config = String(anyApp.vault?.configDir || '.obsidian');
  const bz = anyApp.plugins?.plugins?.['bz'];
  const manifest = anyApp.plugins?.manifests?.['bz'];
  const out: string[] = [];
  const push = (dir: string): void => {
    const d = normalizeDir(dir);
    if (d) out.push(`${d}/smartcat-behavior.json`);
  };

  if (bz?.settings?.storagePath) push(String(bz.settings.storagePath));
  const rel = String(bz?.manifest?.dir || manifest?.dir || '').replace(/^\/+|\/+$/g, '');
  const pluginDir = rel ? `${config}/plugins/${rel}` : `${config}/plugins/bz`;
  push(`${pluginDir}/storage`);
  push(`${pluginDir}/CONFIG/STORAGE`);
  push('CONFIG/STORAGE');
  return [...new Set(out)];
}

/** 读行为流并按本地日分桶，返回从新到旧的时间线条目（最多 limit 条） */
export async function readBehaviorTimeline(
  app: App,
  days: number,
  limit = 18,
  after = 0,
): Promise<PanelTimelineItem[]> {
  const anyApp = app as any;
  const adapter = anyApp.vault?.adapter;
  if (!adapter?.read) return [];
  let raw: string | null = null;
  for (const path of behaviorCandidates(app)) {
    try {
      if (await adapter.exists(path)) {
        raw = await adapter.read(path);
        break;
      }
    } catch {
      /* 目录不存在 / 没权限：试下一个候选 */
    }
  }
  if (!raw) return [];
  let items: unknown;
  try {
    items = (JSON.parse(raw) as Record<string, unknown>)?.items;
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];
  const cutoff = Date.now() - Math.max(1, days) * 86400000;
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  const collected: Array<{ ts: number; item: PanelTimelineItem }> = [];
  for (const rawItem of items) {
    const item = normalizeItem(rawItem);
    if (!item || item.ts < cutoff || item.ts <= after) continue;
    const ev = mapEvent(item);
    if (!ev) continue;
    const domainId = SOURCE_DOMAIN[item.source] || item.source;
    const meta = DOMAINS[domainId] || { name: domainId, color: '#8a8f99', sub: '' };
    const d = new Date(item.ts);
    collected.push({
      ts: item.ts,
      item: {
        day: dayKey(item.ts) === dayKey(todayStart)
          ? '今天'
          : (item.ts >= todayStart - 86400000 && item.ts < todayStart ? '昨天' : `${d.getMonth() + 1}月${d.getDate()}日`),
        time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
        name: meta.name,
        title: ev.text,
        sub: meta.sub,
        color: meta.color,
        at: item.ts,
      },
    });
  }
  // 行为流按时间升序落盘；时间线从新到旧
  return collected
    .sort((a, b) => b.ts - a.ts)
    .slice(0, limit)
    .map((x) => x.item);
}
