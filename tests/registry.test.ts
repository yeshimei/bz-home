import { describe, expect, it } from 'vitest';
import {
  EntryRegistry,
  isBzMainEntry,
  isEntryTargetKind,
  normalizeIconLink,
  type BzHomeEntry,
} from '../src/registry';
import { KNOWN_ENTRIES } from '../src/known';

function makeApp(
  commands: Record<string, { name?: string; icon?: string } | null>,
  plugins: string[] = [],
): unknown {
  return {
    commands: { commands },
    plugins: { manifests: Object.fromEntries(plugins.map((id) => [id, {}])) },
  };
}

const entry = (patch: Partial<BzHomeEntry>): BzHomeEntry => ({ id: 'e', name: 'e', ...patch });

describe('isEntryTargetKind', () => {
  it('只认九种合法类型', () => {
    for (const kind of ['command', 'note', 'file', 'image', 'video', 'audio', 'link', 'script', 'entry']) {
      expect(isEntryTargetKind(kind)).toBe(true);
    }
    expect(isEntryTargetKind('folder')).toBe(false);
    expect(isEntryTargetKind('')).toBe(false);
    expect(isEntryTargetKind(undefined)).toBe(false);
    expect(isEntryTargetKind(3)).toBe(false);
  });
});

describe('normalizeIconLink（外部数据收口）', () => {
  it('非对象一律丢弃', () => {
    expect(normalizeIconLink(null)).toBeUndefined();
    expect(normalizeIconLink(undefined)).toBeUndefined();
    expect(normalizeIconLink('x')).toBeUndefined();
    expect(normalizeIconLink({})).toBeUndefined();
  });

  it('kind 不合法丢弃', () => {
    expect(normalizeIconLink({ target: { kind: 'folder' } })).toBeUndefined();
    expect(normalizeIconLink({ target: { kind: 'note' } })).toEqual({ target: { kind: 'note' } });
  });

  it('指向入口却没有入口 id 的丢掉', () => {
    expect(normalizeIconLink({ target: { kind: 'entry' } })).toBeUndefined();
    expect(normalizeIconLink({ target: { kind: 'entry', entryId: '   ' } })).toBeUndefined();
    expect(normalizeIconLink({ target: { kind: 'entry', entryId: 'bz-diary-open' } })).toEqual({
      target: { kind: 'entry', entryId: 'bz-diary-open' },
    });
  });

  it('name / icon 去空白，空串不落字段', () => {
    expect(
      normalizeIconLink({ target: { kind: 'command', command: 'x' }, name: '  看板 ', icon: '  star ' }),
    ).toEqual({ target: { kind: 'command', command: 'x' }, name: '看板', icon: 'star' });
    expect(normalizeIconLink({ target: { kind: 'command', command: 'x' }, name: '  ' })).toEqual({
      target: { kind: 'command', command: 'x' },
    });
  });
});

describe('register / unregister', () => {
  it('缺 id 或 name 直接忽略', () => {
    const r = new EntryRegistry();
    r.register(entry({ id: '', name: 'x' }));
    r.register(entry({ id: 'a', name: '' }));
    expect(r.list()).toHaveLength(0);
  });

  it('默认 icon 为 box、owner 为 external', () => {
    const r = new EntryRegistry();
    r.register({ id: 'a', name: 'A' });
    expect(r.get('a')).toMatchObject({ icon: 'box', owner: 'external' });
  });

  it('target.kind 不合法时入口保留、target 丢掉', () => {
    const r = new EntryRegistry();
    r.register({ id: 'a', name: 'A', target: { kind: 'folder' as never } });
    expect(r.get('a')?.target).toBeUndefined();
    expect(r.has('a')).toBe(true);
  });

  it('unregister / unregisterByOwner 只删该删的', () => {
    const r = new EntryRegistry();
    r.register({ id: 'a', name: 'A', owner: 'bz' });
    r.register({ id: 'b', name: 'B', owner: 'bz' });
    r.register({ id: 'c', name: 'C', owner: 'user' });
    r.unregisterByOwner('bz');
    expect(r.has('a')).toBe(false);
    expect(r.has('b')).toBe(false);
    expect(r.has('c')).toBe(true);
    r.unregister('c');
    expect(r.has('c')).toBe(false);
    expect(r.get('c')).toBeUndefined();
  });
});

describe('list 排序', () => {
  it('order 小的在前，缺省排最后', () => {
    const r = new EntryRegistry();
    r.register({ id: 'none', name: 'N' });
    r.register({ id: 'big', name: 'B', order: 800 });
    r.register({ id: 'small', name: 'S', order: 10 });
    expect(r.list().map((e) => e.id)).toEqual(['small', 'big', 'none']);
  });

  it('同 order 保持注册顺序，不按名字重排', () => {
    const r = new EntryRegistry();
    r.register({ id: 'z', name: 'Z', order: 50 });
    r.register({ id: 'a', name: 'A', order: 50 });
    expect(r.list().map((e) => e.id)).toEqual(['z', 'a']);
  });

  it('重复 id 覆盖而不新增', () => {
    const r = new EntryRegistry();
    r.register({ id: 'a', name: '旧' });
    r.register({ id: 'a', name: '新' });
    expect(r.list()).toHaveLength(1);
    expect(r.get('a')?.name).toBe('新');
  });
});

describe('discover：第三方插件不自动收入口', () => {
  it('第三方插件的 open / open-* / *-open 命令都不收', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'foo:open': { name: 'Foo: 打开面板', icon: 'home' },
          'foo:open-note': { name: '打开笔记' },
          'maomu-reader:open-book-学校学习打卡小程序.pdf': { name: 'Maomu Reader: 打开书' },
          'maomu-reader:open-library-window': { name: 'Maomu Reader: 在单独的窗口中打开库' },
          'carrot-home:focus-moment-open': { name: 'Carrot Home: 专注一刻：打开' },
        },
        ['foo', 'maomu-reader', 'carrot-home'],
      ),
    );
    expect(added).toBe(0);
    expect(r.list()).toHaveLength(0);
  });

  it('显示名与 bz 系列相同但插件 id 不同，也不收', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'fake-reader:open-book': { name: 'bz reader: 打开书' },
          'fake-reader:open-pdf': { name: 'bz reader: 打开 PDF' },
        },
        ['fake-reader'],
      ),
    );
    expect(added).toBe(0);
    expect(r.list()).toHaveLength(0);
  });

  it('插件 id 以 bz- 开头但命令不在主入口登记表里的，不收', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'bz-fake:open': { name: 'bz fake: 打开面板' },
          'bz-fake:open-book': { name: 'bz fake: 打开书' },
        },
        ['bz-fake'],
      ),
    );
    expect(added).toBe(0);
    expect(r.list()).toHaveLength(0);
  });

  it('排除子入口：quiz / report / analysis / 普通 settings', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'foo:quiz-open': { name: '练习' },
          'foo:report-open': { name: '报告' },
          'foo:bill-analysis-open': { name: '分析' },
          'foo:settings-open': { name: '设置' },
          'foo:open-settings': { name: '打开设置' },
        },
        ['foo'],
      ),
    );
    expect(added).toBe(0);
    expect(r.list()).toHaveLength(0);
  });

  it('未安装插件的命令（含核心命令）不收', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'core:open-vault': { name: '打开库' },
          'foobar:open': { name: '别人的' },
        },
        ['foo'],
      ),
    );
    expect(added).toBe(0);
  });

  it('命令表缺失返回 0，不抛错', () => {
    const r = new EntryRegistry();
    expect(r.discover({})).toBe(0);
    expect(r.discover(null)).toBe(0);
    expect(r.discover({ commands: { commands: null } })).toBe(0);
  });

  it('exclude 里的命令不收（内置配套插件不重复）', () => {
    const r = new EntryRegistry();
    const added = r.discover(makeApp({ 'foo:open': { name: '打开' } }, ['foo']), new Set(['foo:open']));
    expect(added).toBe(0);
  });

  it('已注册的同 id 不覆盖（外部/手动优先）', () => {
    const r = new EntryRegistry();
    r.register({ id: 'bz-diary-open', name: '手动名字', order: 1, owner: 'user' });
    const added = r.discover(makeApp({ 'bz-diary-open': { name: 'bz · 日记本' } }, ['bz']));
    expect(added).toBe(0);
    expect(r.get('bz-diary-open')?.name).toBe('手动名字');
  });

  it('发现阶段清掉不再命中的自动入口，主动注册的保留', () => {
    const r = new EntryRegistry();
    r.register({
      id: 'maomu-reader:open-book-x',
      name: 'Maomu Reader: 打开书',
      command: 'maomu-reader:open-book-x',
      owner: 'maomu-reader',
      autoDiscovered: true,
    });
    r.register({ id: 'external-entry', name: '主动注册', owner: 'external' });
    r.register({ id: 'third-entry', name: '第三方主动注册', owner: 'maomu-reader' });

    r.discover(makeApp({ 'maomu-reader:open-book-x': { name: 'Maomu Reader: 打开书' } }, ['maomu-reader']));

    expect(r.has('maomu-reader:open-book-x')).toBe(false);
    expect(r.has('external-entry')).toBe(true);
    expect(r.has('third-entry')).toBe(true);
  });
});

describe('discover：BZ 专区只收主界面', () => {
  it('扁平写法且已登记的主入口才收，名字/颜色/排位取自登记表', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'bz-diary-open': { name: 'bz · 日记本' },
          'bz-settings-panel-open': { name: 'bz · 设置' },
        },
        ['bz'],
      ),
    );
    expect(added).toBe(2);
    expect(r.get('bz-diary-open')).toMatchObject({
      name: '日记本',
      color: KNOWN_ENTRIES['bz-diary-open'].color,
      order: KNOWN_ENTRIES['bz-diary-open'].order,
      owner: 'bz',
    });
    expect(r.get('bz-settings-panel-open')?.name).toBe('设置');
  });

  it('未登记的子命令不收（账单视图 / 分析 / 未知动作）', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'bz:bill-view-open': { name: '账单视图' },
          'bz-bill-analysis-open': { name: '账单分析' },
          'bz-old-open': { name: '旧入口' },
        },
        ['bz'],
      ),
    );
    expect(added).toBe(0);
  });

  it('跳过与内置入口同义的命令、自己、以及 bz 内容首页', () => {
    const r = new EntryRegistry();
    const added = r.discover(
      makeApp(
        {
          'bz-review-open': { name: '复习计划' },
          'bz-home:open': { name: '首页' },
          'bz:home-open': { name: '内容首页' },
        },
        ['bz', 'bz-home'],
      ),
    );
    expect(added).toBe(0);
  });

  it('发现阶段清掉历史上收进来的非主界面 BZ 条目，companion / user / 外部不动', () => {
    const r = new EntryRegistry();
    r.register({ id: 'bz-old-open', name: '旧', owner: 'bz' });
    r.register({ id: 'bz-diary-open', name: '日记本', owner: 'bz' });
    r.register({ id: 'reader-x', name: '读书', owner: 'companion' });
    r.register({ id: 'mine', name: '我的', owner: 'user' });
    r.register({ id: 'ext', name: '外部', owner: 'external' });

    r.discover(makeApp({}, []));

    expect(r.has('bz-old-open')).toBe(false);
    expect(r.has('bz-diary-open')).toBe(true);
    expect(r.has('reader-x')).toBe(true);
    expect(r.has('mine')).toBe(true);
    expect(r.has('ext')).toBe(true);
  });
});

describe('isBzMainEntry', () => {
  it('companion 一律算主界面', () => {
    expect(isBzMainEntry({ id: 'anything', owner: 'companion' })).toBe(true);
  });

  it('bz / bz-* 只认登记表里的 id', () => {
    expect(isBzMainEntry({ id: 'bz-diary-open', owner: 'bz' })).toBe(true);
    expect(isBzMainEntry({ id: 'bz-bill-view-open', owner: 'bz' })).toBe(false);
    expect(isBzMainEntry({ id: 'bz-diary-open', owner: 'BZ' })).toBe(true);
  });

  it('非 bz 来源不算 BZ 主界面', () => {
    expect(isBzMainEntry({ id: 'foo:open', owner: 'foo' })).toBe(false);
    expect(isBzMainEntry({ id: 'x', owner: undefined })).toBe(false);
  });
});