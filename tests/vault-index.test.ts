import { describe, expect, it, vi } from 'vitest';
import { debounce, kindOfExt, VaultIndex } from '../src/vault-index';

const files = [
  { path: '笔记.md', stat: { mtime: 111 } },
  { path: 'a/笔记.md' },
  { path: 'a/b/读书笔记.md', stat: { mtime: 222 } },
  { path: 'archive/old.pdf' },
  { path: 'img/pic.PNG' },
  { path: 'noext' },
];

function makeIndex(list = files): VaultIndex {
  return new VaultIndex({ getFiles: () => list });
}

describe('kindOfExt', () => {
  it('按后缀分类，大小写不敏感，未知为 file', () => {
    expect(kindOfExt('PNG')).toBe('image');
    expect(kindOfExt('md')).toBe('note');
    expect(kindOfExt('mp3')).toBe('audio');
    expect(kindOfExt('mp4')).toBe('video');
    expect(kindOfExt('js')).toBe('script');
    expect(kindOfExt('pdf')).toBe('pdf');
    expect(kindOfExt('')).toBe('file');
    expect(kindOfExt('xyz')).toBe('file');
  });
});

describe('构造与 build', () => {
  it('接受 { vault: { getFiles } } 与直接 { getFiles }', () => {
    const wrapped = new VaultIndex({ vault: { getFiles: () => files } });
    const direct = new VaultIndex({ getFiles: () => files });
    expect(wrapped.build()).toBe(6);
    expect(direct.build()).toBe(6);
  });

  it('未构建时 isBuilt 为 false，构建后 size 正确', () => {
    const idx = makeIndex();
    expect(idx.isBuilt).toBe(false);
    expect(idx.size).toBe(0);
    expect(idx.build()).toBe(6);
    expect(idx.isBuilt).toBe(true);
    expect(idx.size).toBe(6);
  });

  it('已构建且未置脏时 O(1) 返回，不重复扫库', () => {
    const getFiles = vi.fn(() => files);
    const idx = new VaultIndex({ getFiles });
    idx.build();
    idx.build();
    idx.search('笔记');
    expect(getFiles).toHaveBeenCalledTimes(1);
  });

  it('invalidate 后下次 build 重扫，能拿到新文件', () => {
    let list = [...files];
    const idx = new VaultIndex({ getFiles: () => list });
    idx.build();
    idx.invalidate();
    expect(idx.isBuilt).toBe(false);

    list = [...files, { path: 'new.md' }];
    expect(idx.build()).toBe(7);
    expect(idx.byPath('new.md')).not.toBeNull();
  });

  it('build(force) 强制重建', () => {
    const getFiles = vi.fn(() => files);
    const idx = new VaultIndex({ getFiles });
    idx.build();
    idx.build(true);
    expect(getFiles).toHaveBeenCalledTimes(2);
  });

  it('条目字段：dir / name / ext / kind / mtime', () => {
    const idx = makeIndex();
    const e = idx.byPath('a/b/读书笔记.md');
    expect(e).toMatchObject({
      path: 'a/b/读书笔记.md',
      dir: 'a/b',
      name: '读书笔记.md',
      ext: 'md',
      kind: 'note',
      mtime: 222,
    });
    expect(idx.byPath('noext')).toMatchObject({ dir: '', name: 'noext', ext: '', kind: 'file', mtime: 0 });
    expect(idx.byPath('img/pic.PNG')).toMatchObject({ ext: 'png', kind: 'image' });
  });
});

describe('byPath / byName', () => {
  it('byPath 精确命中，找不到返回 null', () => {
    const idx = makeIndex();
    expect(idx.byPath('a/笔记.md')?.name).toBe('笔记.md');
    expect(idx.byPath('a')).toBeNull();
    expect(idx.byPath('')).toBeNull();
  });

  it('byName 先认完整文件名，再认去扩展名的基础名', () => {
    const idx = makeIndex();
    expect(idx.byName('笔记.md')?.path).toBe('笔记.md');
    expect(idx.byName('笔记')?.path).toBe('笔记.md');
    expect(idx.byName('PIC.PNG')?.path).toBe('img/pic.PNG');
    expect(idx.byName('读书笔记')?.path).toBe('a/b/读书笔记.md');
  });

  it('空名与未知名返回 null', () => {
    const idx = makeIndex();
    expect(idx.byName('')).toBeNull();
    expect(idx.byName('   ')).toBeNull();
    expect(idx.byName('missing')).toBeNull();
  });
});

describe('search', () => {
  it('空查询返回空数组', () => {
    const idx = makeIndex();
    expect(idx.search('')).toEqual([]);
    expect(idx.search('   ')).toEqual([]);
  });

  it('三档：名称前缀 > 名称包含 > 仅路径包含', () => {
    const idx = makeIndex();
    const paths = idx.search('笔记').map((h) => h.entry.path);
    expect(paths).toEqual(['笔记.md', 'a/笔记.md', 'a/b/读书笔记.md']);
    expect(idx.search('笔记').map((h) => h.score)).toEqual([300, 300, 200]);
    expect(idx.search('archive').map((h) => h.entry.path)).toEqual(['archive/old.pdf']);
    expect(idx.search('archive')[0].score).toBe(100);
  });

  it('同档短名优先，再按路径深浅', () => {
    const idx = makeIndex();
    const paths = idx.search('md').map((h) => h.entry.path);
    expect(paths).toEqual(['笔记.md', 'a/笔记.md', 'a/b/读书笔记.md']);
  });

  it('大小写不敏感', () => {
    const idx = makeIndex();
    expect(idx.search('PIC').map((h) => h.entry.path)).toEqual(['img/pic.PNG']);
    expect(idx.search('old').map((h) => h.entry.path)).toEqual(['archive/old.pdf']);
  });

  it('limit 截断，limit <= 0 视为不限', () => {
    const idx = makeIndex();
    expect(idx.search('笔记', 1)).toHaveLength(1);
    expect(idx.search('笔记', 0)).toHaveLength(3);
    expect(idx.search('笔记', -5)).toHaveLength(3);
  });

  it('首次 search 会自动构建索引', () => {
    const idx = makeIndex();
    expect(idx.search('noext')).toHaveLength(1);
    expect(idx.isBuilt).toBe(true);
  });
});

describe('debounce', () => {
  it('窗口内多次调用只执行最后一次，cancel 后不执行', async () => {
    const fn = vi.fn();
    const d = debounce(fn, 20);
    d();
    d();
    d();
    await new Promise((r) => setTimeout(r, 45));
    expect(fn).toHaveBeenCalledTimes(1);

    d();
    d.cancel();
    await new Promise((r) => setTimeout(r, 45));
    expect(fn).toHaveBeenCalledTimes(1);
  });
});