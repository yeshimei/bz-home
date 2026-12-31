/**
 * 公告共用已读记录（纯逻辑 + 内存假 adapter）：读兜底、去重、FIFO 裁剪、写失败不拦。
 */
import { describe, expect, it } from 'vitest';
import {
  isAnnouncementSeen,
  readAnnouncementSeenIds,
  recordAnnouncementSeen,
  type AnnouncementSeenAdapter,
} from '../src/data/announcement-seen';

function memoryAdapter(store: Record<string, string> = {}) {
  const adapter: AnnouncementSeenAdapter = {
    exists: async (p) => p in store,
    read: async (p) => store[p],
    write: async (p, data) => { store[p] = data; },
  };
  return { adapter, store };
}

const CONFIG_DIR = 'plugins/bz-home';
const SEEN_PATH = `${CONFIG_DIR}/bz-announcement-seen.json`;

describe('公告共用已读', () => {
  it('文件不存在 → 空数组', async () => {
    const { adapter } = memoryAdapter();
    expect(await readAnnouncementSeenIds(adapter, CONFIG_DIR)).toEqual([]);
    expect(await readAnnouncementSeenIds(null, CONFIG_DIR)).toEqual([]);
  });

  it('JSON 坏 / ids 不是数组 → 空数组', async () => {
    const { adapter: a1 } = memoryAdapter({ [SEEN_PATH]: '{oops}' });
    expect(await readAnnouncementSeenIds(a1, CONFIG_DIR)).toEqual([]);
    const { adapter: a2 } = memoryAdapter({ [SEEN_PATH]: JSON.stringify({ ids: 'x' }) });
    expect(await readAnnouncementSeenIds(a2, CONFIG_DIR)).toEqual([]);
    const { adapter: a3 } = memoryAdapter({ [SEEN_PATH]: JSON.stringify({ ids: [1, null, 'ok'] }) });
    expect(await readAnnouncementSeenIds(a3, CONFIG_DIR)).toEqual(['ok']);
  });

  it('正常读取 ids 列表', async () => {
    const { adapter } = memoryAdapter({ [SEEN_PATH]: JSON.stringify({ ids: ['a', 'b'] }) });
    expect(await readAnnouncementSeenIds(adapter, CONFIG_DIR)).toEqual(['a', 'b']);
  });

  it('判已读：共享列表或本插件兜底 id 命中都算已读', () => {
    expect(isAnnouncementSeen(['a', 'b'], 'b', '')).toBe(true);
    expect(isAnnouncementSeen([], 'a', 'a')).toBe(true);
    expect(isAnnouncementSeen(['a'], 'b', '')).toBe(false);
  });

  it('记账：去重追加，裁剪到最近 50 条（FIFO）', async () => {
    const { adapter, store } = memoryAdapter({ [SEEN_PATH]: JSON.stringify({ ids: ['old'] }) });
    let ids = await recordAnnouncementSeen(adapter, CONFIG_DIR, ['old'], 'new');
    expect(ids).toEqual(['old', 'new']);
    expect(JSON.parse(store[SEEN_PATH]).ids).toContain('old');
    // 重复记同一条不会重复入账
    ids = await recordAnnouncementSeen(adapter, CONFIG_DIR, ids, 'new');
    expect(ids).toEqual(['old', 'new']);
    // 裁到 50：前面的丢掉
    const batch = Array.from({ length: 60 }, (_, i) => `id-${i}`);
    ids = await recordAnnouncementSeen(adapter, CONFIG_DIR, batch, 'last');
    expect(ids).toHaveLength(50);
    expect(ids[0]).toBe('id-11');
    expect(ids[ids.length - 1]).toBe('last');
    const saved = JSON.parse(store[SEEN_PATH]);
    expect(saved.ids).toHaveLength(50);
  });

  it('写共享文件失败不抛错，仍返回入账后的列表', async () => {
    const failing: AnnouncementSeenAdapter = {
      exists: async () => true,
      read: async () => '{"ids":[]}',
      write: async () => { throw new Error('denied'); },
    };
    const ids = await recordAnnouncementSeen(failing, CONFIG_DIR, [], 'x');
    expect(ids).toEqual(['x']);
  });
});

