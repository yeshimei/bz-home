import { afterEach, describe, expect, it, vi } from 'vitest';
import { __setRequestUrlHandler } from 'obsidian';
import {
  COMPANIONS,
  COMPANION_COLOR,
  companionBadge,
  companionOf,
  companionRepoUrl,
  enableCompanion,
  installCompanion,
  isCompanionComingSoon,
  isCompanionHealthy,
  pluginDirOf,
  readCompanionState,
  type CompanionSpec,
} from '../src/companions';
import { t } from '../src/i18n';

const READER = COMPANIONS[0];
const MANIFEST = JSON.stringify({ id: 'bz-reader', version: '1.2.3' });
const MAIN = `/*! bz reader */\n${'x'.repeat(1200)}`;
const STYLES = '.x{color:red}';

interface FakeApp {
  app: {
    vault: {
      configDir: string;
      adapter: {
        read: ReturnType<typeof vi.fn>;
        write: ReturnType<typeof vi.fn>;
        mkdir: ReturnType<typeof vi.fn>;
        rename: ReturnType<typeof vi.fn>;
        remove: ReturnType<typeof vi.fn>;
        exists: ReturnType<typeof vi.fn>;
      };
    };
    plugins: {
      manifests: Record<string, { dir?: string; version?: string }>;
      enabledPlugins?: Set<string> | string[];
      plugins: Record<string, unknown>;
      loadManifests?: ReturnType<typeof vi.fn>;
      enablePluginAndSave?: ReturnType<typeof vi.fn>;
      enablePlugin?: ReturnType<typeof vi.fn>;
      saveConfig?: ReturnType<typeof vi.fn>;
      disablePlugin?: ReturnType<typeof vi.fn>;
      loadPlugin?: ReturnType<typeof vi.fn>;
    };
  };
  files: Map<string, string>;
  writes: string[];
}

function fakeApp(patch: { renameFails?: boolean; dropManifest?: boolean; dirExists?: boolean } = {}): FakeApp {
  const files = new Map<string, string>();
  const writes: string[] = [];
  const adapter = {
    read: vi.fn(async (p: string) => {
      if (!files.has(p)) throw new Error(`ENOENT ${p}`);
      return files.get(p)!;
    }),
    write: vi.fn(async (p: string, d: string) => {
      if (patch.dropManifest && p.endsWith('manifest.json')) return;
      files.set(p, d);
      writes.push(p);
    }),
    mkdir: vi.fn(async () => {}),
    rename: vi.fn(async (a: string, b: string) => {
      if (patch.renameFails) throw new Error('rename 失败');
      if (patch.dropManifest && b.endsWith('manifest.json')) throw new Error('skip manifest');
      if (!files.has(a)) throw new Error('没这个临时文件');
      files.set(b, files.get(a)!);
      files.delete(a);
    }),
    remove: vi.fn(async (p: string) => {
      files.delete(p);
    }),
    exists: vi.fn(async (p: string) => !!patch.dirExists && p === '.obsidian/plugins/bz-reader'),
  };
  const app = {
    vault: { configDir: '.obsidian', adapter },
    plugins: {
      manifests: {} as Record<string, { dir?: string; version?: string }>,
      enabledPlugins: new Set<string>(),
      plugins: {} as Record<string, unknown>,
    },
  };
  return { app, files, writes };
}

function route(map: Record<string, string | number>): void {
  __setRequestUrlHandler(async ({ url }) => {
    const hit = map[url];
    if (hit === undefined) throw new Error(`offline: ${url}`);
    if (typeof hit === 'number') return { status: hit, text: '' };
    return { status: 200, text: hit };
  });
}

const GH_MANIFEST = 'https://github.com/yeshimei/bz-reader/releases/latest/download/manifest.json';
const GH_MAIN = 'https://github.com/yeshimei/bz-reader/releases/latest/download/main.js';
const GH_STYLES = 'https://github.com/yeshimei/bz-reader/releases/latest/download/styles.css';
const GITEE_API = 'https://gitee.com/api/v5/repos/ntbl/bz-reader/releases/latest';
const GITEE_RAW = 'https://gitee.com/ntbl/bz-reader/raw/master/manifest.json';

function githubOk(): void {
  route({ [GH_MANIFEST]: MANIFEST, [GH_MAIN]: MAIN, [GH_STYLES]: STYLES });
}

afterEach(() => {
  __setRequestUrlHandler(null);
  vi.restoreAllMocks();
});

describe('内置入口清单', () => {
  it('四个入口按 reader → review → bill → sync 排列', () => {
    expect(COMPANIONS.map((c) => c.id)).toEqual(['bz-reader', 'bz-review', 'bz-bill', 'bz-sync']);
    expect(companionOf('bz-bill')?.entryName).toBe('记账本');
    expect(companionOf('bz-sync')?.command).toBe('bz-sync:open-center');
    expect(companionOf('nope')).toBeNull();
  });

  it('四个入口都有主色与仓库地址', () => {
    for (const spec of COMPANIONS) {
      expect(COMPANION_COLOR[spec.id]).toMatch(/^#[0-9a-f]{6}$/i);
      expect(companionRepoUrl(spec)).toBe(`https://github.com/${spec.repoSlug}`);
    }
  });
});

describe('pluginDirOf', () => {
  it('Obsidian 清单里的目录优先', () => {
    const { app } = fakeApp();
    app.plugins.manifests['bz-reader'] = { dir: '/abs/plugins/bz-reader/' };
    expect(pluginDirOf(app, READER)).toBe('abs/plugins/bz-reader');
  });

  it('没有清单时用 configDir 标准位置，取不到退回 .obsidian', () => {
    const { app } = fakeApp();
    expect(pluginDirOf(app, READER)).toBe('.obsidian/plugins/bz-reader');
    app.vault.configDir = '';
    expect(pluginDirOf(app, READER)).toBe('.obsidian/plugins/bz-reader');
    app.vault.configDir = '/自定义配置/';
    expect(pluginDirOf(app, READER)).toBe('自定义配置/plugins/bz-reader');
  });
});

describe('readCompanionState', () => {
  it('磁盘 manifest 为准：版本去 v 前缀，装好且健康', async () => {
    const { app, files } = fakeApp();
    files.set('.obsidian/plugins/bz-reader/manifest.json', JSON.stringify({ id: 'bz-reader', version: 'v2.1.0' }));
    const st = await readCompanionState(app, READER);
    expect(st).toMatchObject({ id: 'bz-reader', installed: true, version: '2.1.0', broken: false });
  });

  it('磁盘没有但目录在：算半装（broken）', async () => {
    const { app } = fakeApp({ dirExists: true });
    const st = await readCompanionState(app, READER);
    expect(st).toMatchObject({ installed: true, broken: true, version: '' });
  });

  it('内存清单有记录、磁盘查不到：不算 broken', async () => {
    const { app } = fakeApp();
    app.vault.adapter.exists.mockRejectedValue(new Error('adapter 未就绪'));
    app.plugins.manifests['bz-reader'] = { version: '1.0.0' };
    const st = await readCompanionState(app, READER);
    expect(st).toMatchObject({ installed: true, broken: false, version: '1.0.0' });
  });

  it('manifest 里 id 不对：不算读到文件', async () => {
    const { app, files } = fakeApp({ dirExists: true });
    files.set('.obsidian/plugins/bz-reader/manifest.json', JSON.stringify({ id: 'bz-bill', version: '9.9.9' }));
    const st = await readCompanionState(app, READER);
    expect(st).toMatchObject({ installed: true, broken: true, version: '' });
  });

  it('根本没有目录：未安装', async () => {
    const { app } = fakeApp();
    expect((await readCompanionState(app, READER)).installed).toBe(false);
  });

  it('启用状态三种形状都认', async () => {
    const a = fakeApp();
    a.app.plugins.enabledPlugins = new Set(['bz-reader']);
    expect((await readCompanionState(a.app, READER)).enabled).toBe(true);

    const b = fakeApp();
    b.app.plugins.enabledPlugins = ['bz-reader'];
    expect((await readCompanionState(b.app, READER)).enabled).toBe(true);

    const c = fakeApp();
    c.app.plugins.plugins['bz-reader'] = {};
    c.app.plugins.enabledPlugins = undefined;
    expect((await readCompanionState(c.app, READER)).enabled).toBe(true);

    const d = fakeApp();
    d.app.plugins.enabledPlugins = [];
    expect((await readCompanionState(d.app, READER)).enabled).toBe(false);
  });

  it('没有 plugins 对象时按未启用算，不抛错', async () => {
    const { app } = fakeApp();
    (app as { plugins?: unknown }).plugins = undefined;
    const st = await readCompanionState(app, READER);
    expect(st.enabled).toBe(false);
    expect(st.dir).toBe('.obsidian/plugins/bz-reader');
  });

  it('exists 抛错不覆盖内存判断', async () => {
    const { app } = fakeApp();
    app.vault.adapter.exists.mockRejectedValue(new Error('炸'));
    app.plugins.manifests['bz-reader'] = { version: '1.0.0' };
    expect((await readCompanionState(app, READER)).installed).toBe(true);
  });
});

describe('健康与灰字', () => {
  it('只有装好且没坏才健康', () => {
    expect(isCompanionHealthy({ id: 'x', dir: '', installed: true, version: '', enabled: false, broken: false })).toBe(true);
    expect(isCompanionHealthy({ id: 'x', dir: '', installed: true, version: '', enabled: true, broken: true })).toBe(false);
    expect(isCompanionHealthy({ id: 'x', dir: '', installed: false, version: '', enabled: true, broken: false })).toBe(false);
  });

  it('灰字随状态切换', () => {
    const base = { id: 'bz-reader', dir: '', version: '', enabled: true, broken: false };
    expect(companionBadge(null, READER)).toBe(t(READER.desc));
    expect(companionBadge({ ...base, installed: false }, READER)).toBe(t('未安装 · 点击安装'));
    expect(companionBadge({ ...base, installed: true, enabled: false }, READER)).toBe(t('已安装 · 点击启用'));
    expect(companionBadge({ ...base, installed: true }, READER)).toBe(t(READER.desc));
  });

  it('还没发布的 bz sync 没装时标「即将上线」，装好照常显示', () => {
    const sync = COMPANIONS.find((c) => c.id === 'bz-sync')!;
    const base = { id: 'bz-sync', dir: '', version: '', enabled: false, broken: false };
    expect(isCompanionComingSoon({ ...base, installed: false }, sync)).toBe(true);
    expect(isCompanionComingSoon(null, sync)).toBe(true);
    expect(companionBadge({ ...base, installed: false }, sync)).toBe(t('即将上线'));
    expect(companionBadge({ ...base, installed: true, broken: true }, sync)).toBe(t('即将上线'));
    expect(companionBadge({ ...base, installed: true, enabled: true }, sync)).toBe(t(sync.desc));
    expect(isCompanionComingSoon({ ...base, installed: false }, READER)).toBe(false);
  });
});

describe('installCompanion · GitHub 主通道', () => {
  it('下载、写盘、核对、启用一条链走通', async () => {
    const { app, files, writes } = fakeApp();
    app.plugins.enablePluginAndSave = vi.fn(async (id: string) => {
      app.plugins.plugins[id] = {};
    });
    githubOk();
    const stages: string[] = [];
    const res = await installCompanion(app, READER, { onStage: (s) => stages.push(s) });

    expect(res).toEqual({ version: '1.2.3', dir: '.obsidian/plugins/bz-reader', enabled: true, via: 'github' });
    expect(files.get('.obsidian/plugins/bz-reader/main.js')).toBe(MAIN);
    expect(files.get('.obsidian/plugins/bz-reader/styles.css')).toBe(STYLES);
    expect(files.get('.obsidian/plugins/bz-reader/manifest.json')).toBe(MANIFEST);
    expect(writes.filter((p) => p.endsWith('.bz-tmp'))).toHaveLength(3);
    expect(stages[0]).toBe(t('获取最新版…'));
    expect(stages).toContain(t('启用插件…'));
    expect(app.plugins.enabledPlugins.has('bz-reader')).toBe(true);
  });

  it('同一插件的并发安装共用一次下载', async () => {
    const { app } = fakeApp();
    githubOk();
    const a = installCompanion(app, READER);
    const b = installCompanion(app, READER);
    expect(a).toBe(b);
    await a;
  });

  it('逐级建目录，已存在不报错', async () => {
    const { app } = fakeApp();
    app.vault.adapter.mkdir.mockRejectedValue(new Error('已存在'));
    githubOk();
    await installCompanion(app, READER);
    expect(app.vault.adapter.mkdir.mock.calls.map((c) => c[0])).toEqual([
      '.obsidian',
      '.obsidian/plugins',
      '.obsidian/plugins/bz-reader',
    ]);
  });

  it('rename 失败退回直写并清临时文件', async () => {
    const { app, files } = fakeApp({ renameFails: true });
    githubOk();
    await installCompanion(app, READER);
    expect(files.get('.obsidian/plugins/bz-reader/main.js')).toBe(MAIN);
    expect(files.has('.obsidian/plugins/bz-reader/main.js.bz-tmp')).toBe(false);
  });

  it('没有写权限的宿主直接报错', async () => {
    const { app } = fakeApp();
    delete (app.vault as { adapter?: unknown }).adapter;
    githubOk();
    await expect(installCompanion(app, READER)).rejects.toThrow('当前环境无法写入插件文件');
  });
});

describe('installCompanion · 备用通道与失败', () => {
  it('GitHub 挂了走码云 Release', async () => {
    const { app } = fakeApp();
    route({
      [GITEE_API]: JSON.stringify({ tag_name: 'v2.0.0' }),
      'https://gitee.com/ntbl/bz-reader/releases/download/v2.0.0/manifest.json': JSON.stringify({ id: 'bz-reader', version: '2.0.0' }),
      'https://gitee.com/ntbl/bz-reader/releases/download/v2.0.0/main.js': MAIN,
      'https://gitee.com/ntbl/bz-reader/releases/download/v2.0.0/styles.css': STYLES,
    });
    const res = await installCompanion(app, READER);
    expect(res).toMatchObject({ version: '2.0.0', via: 'gitee' });
  });

  it('码云 API 也挂时退到 raw master', async () => {
    const { app } = fakeApp();
    route({
      [GITEE_RAW]: JSON.stringify({ id: 'bz-reader', version: '0.9.1' }),
      'https://gitee.com/ntbl/bz-reader/releases/download/0.9.1/main.js': MAIN,
      'https://gitee.com/ntbl/bz-reader/releases/download/0.9.1/styles.css': STYLES,
    });
    expect((await installCompanion(app, READER)).version).toBe('0.9.1');
  });

  it('两条通道都拿不到清单时报双方原因', async () => {
    const { app } = fakeApp();
    __setRequestUrlHandler(async () => {
      throw new Error('断网');
    });
    await expect(installCompanion(app, READER)).rejects.toThrow(/两条通道都拿不到最新版/);
  });

  it('清单不是 JSON / id 不对 / 没版本号都拒收', async () => {
    const cases = ['<html>', JSON.stringify({ id: 'bz-bill', version: '1.0.0' }), JSON.stringify({ id: 'bz-reader' })];
    for (const text of cases) {
      const { app } = fakeApp();
      __setRequestUrlHandler(async () => ({ status: 200, text }));
      await expect(installCompanion(app, READER)).rejects.toThrow(/两条通道都拿不到最新版/);
    }
  });

  it('main.js 太小或拿到网页时拒装', async () => {
    const { app } = fakeApp();
    route({
      [GH_MANIFEST]: MANIFEST,
      [GH_MAIN]: 'tiny',
      [GH_STYLES]: STYLES,
      'https://gitee.com/ntbl/bz-reader/releases/download/1.2.3/main.js': 'tiny',
      'https://gitee.com/ntbl/bz-reader/releases/download/1.2.3/styles.css': STYLES,
      'https://gitee.com/ntbl/bz-reader/raw/master/manifest.json': MANIFEST,
    });
    await expect(installCompanion(app, READER)).rejects.toThrow(/内容不完整/);

    const b = fakeApp();
    route({
      [GH_MANIFEST]: MANIFEST,
      [GH_MAIN]: `<!doctype html>${'x'.repeat(1200)}`,
      [GH_STYLES]: STYLES,
    });
    await expect(installCompanion(b.app, READER)).rejects.toThrow(/拿到的是网页/);
  });

  it('装完版本对不上要报错（提示可重试）', async () => {
    const { app } = fakeApp({ dropManifest: true, dirExists: true });
    githubOk();
    await expect(installCompanion(app, READER)).rejects.toThrow(/安装后版本对不上/);
  });
});

describe('enableCompanion', () => {
  it('插件实例已加载时直接算成功', async () => {
    const { app } = fakeApp();
    app.plugins.plugins['bz-reader'] = {};
    expect(await enableCompanion(app, READER)).toBe(true);
  });

  it('先关再开，然后补启用集合', async () => {
    const { app } = fakeApp();
    app.plugins.enabledPlugins = new Set(['bz-reader']);
    app.plugins.disablePlugin = vi.fn(async () => {});
    app.plugins.enablePluginAndSave = vi.fn(async (id: string) => {
      app.plugins.plugins[id] = {};
    });
    expect(await enableCompanion(app, READER)).toBe(true);
    expect(app.plugins.disablePlugin).toHaveBeenCalledWith('bz-reader');
    expect(app.plugins.saveConfig).toBeUndefined();
  });

  it('没有 enablePluginAndSave 时退回 enablePlugin + saveConfig', async () => {
    const { app } = fakeApp();
    app.plugins.enablePlugin = vi.fn(async (id: string) => {
      app.plugins.plugins[id] = {};
    });
    app.plugins.saveConfig = vi.fn(async () => {});
    expect(await enableCompanion(app, READER)).toBe(true);
    expect(app.plugins.saveConfig).toHaveBeenCalled();
  });

  it('只改开关没加载实例时补一次 loadPlugin', async () => {
    const { app } = fakeApp();
    app.plugins.enablePlugin = vi.fn(async () => {});
    app.plugins.loadPlugin = vi.fn(async (id: string) => {
      app.plugins.plugins[id] = {};
    });
    expect(await enableCompanion(app, READER)).toBe(true);
    expect(app.plugins.loadPlugin).toHaveBeenCalledWith('bz-reader');
  });

  it('启用集合是数组时用 push', async () => {
    const { app } = fakeApp();
    app.plugins.enabledPlugins = [];
    app.plugins.enablePluginAndSave = vi.fn(async (id: string) => {
      app.plugins.plugins[id] = {};
    });
    app.plugins.saveConfig = vi.fn(async () => {});
    await enableCompanion(app, READER);
    expect(app.plugins.enabledPlugins).toEqual(['bz-reader']);
  });

  it('启用接口全失败时不抛错，只回 false', async () => {
    const { app } = fakeApp();
    app.plugins.enablePluginAndSave = vi.fn(async () => {
      throw new Error('炸');
    });
    app.plugins.loadManifests = vi.fn(async () => {
      throw new Error('也炸');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await enableCompanion(app, READER)).toBe(false);
    expect(warn).toHaveBeenCalled();
  });

  it('没有任何 plugins 对象时回 false', async () => {
    expect(await enableCompanion({}, READER)).toBe(false);
  });
});