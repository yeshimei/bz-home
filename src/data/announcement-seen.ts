/* ============================================================
 * 公告共用已读记录（announcement-spec 8.3）
 *
 * 同一个库内六个插件共用一份已读记录，同一条公告只弹一次：
 *   - 文件：`<vault.configDir>/bz-announcement-seen.json`，结构 `{ "ids": ["…"] }`
 *   - 最多保留最近 50 条，超出丢最前面的（先进先出）
 *   - 读失败 / 文件不存在 / JSON 坏 / ids 不是数组 → 当空数组
 *   - 写失败不拦弹窗（本插件自己的 announcementSeenId 兜底照样写）
 *
 * 适配器走 Obsidian vault.adapter（exists / read / write），测试可注入内存假 adapter。
 * ============================================================ */

export interface AnnouncementSeenAdapter {
  exists(path: string): Promise<boolean>;
  read(path: string): Promise<string>;
  write(path: string, data: string): Promise<void>;
}

export const ANNOUNCEMENT_SEEN_FILE = 'bz-announcement-seen.json';
const SEEN_MAX = 50;

function joinSeenPath(configDir: string): string {
  const dir = String(configDir ?? '').trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  return dir ? `${dir}/${ANNOUNCEMENT_SEEN_FILE}` : ANNOUNCEMENT_SEEN_FILE;
}

/** 读已读 id 列表；任何异常都当作空数组 */
export async function readAnnouncementSeenIds(
  adapter: AnnouncementSeenAdapter | null | undefined,
  configDir: string,
): Promise<string[]> {
  if (!adapter?.exists || !adapter.read) return [];
  const path = joinSeenPath(configDir);
  try {
    if (!(await adapter.exists(path))) return [];
    const raw = await adapter.read(path);
    const doc: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!doc || typeof doc !== 'object') return [];
    const ids = (doc as Record<string, unknown>).ids;
    if (!Array.isArray(ids)) return [];
    return ids.filter((x): x is string => typeof x === 'string' && !!x);
  } catch {
    return [];
  }
}

/** 判已读：共享列表含该 id，或本插件自己的 announcementSeenId 等于该 id */
export function isAnnouncementSeen(ids: string[], id: string, ownSeen: string): boolean {
  return ids.includes(id) || ownSeen === id;
}

/**
 * 记已读：去重后追加，裁剪到最近 50 条（FIFO），写共享文件。
 * 写失败不抛错（仍弹窗）；返回写好后的列表（调用方可顺带兜底记账）。
 */
export async function recordAnnouncementSeen(
  adapter: AnnouncementSeenAdapter | null | undefined,
  configDir: string,
  ids: string[],
  id: string,
): Promise<string[]> {
  let next = ids.filter((x) => x !== id);
  next.push(id);
  if (next.length > SEEN_MAX) next = next.slice(next.length - SEEN_MAX);
  if (adapter?.exists && adapter.write) {
    const path = joinSeenPath(configDir);
    try {
      await adapter.write(path, JSON.stringify({ ids: next }));
    } catch {
      /* 隐私模式 / 权限不足：内存列表仍交给调用方兜底，不拦弹窗 */
    }
  }
  return next;
}
