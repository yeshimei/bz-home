import { beforeEach, describe, expect, it, vi } from 'vitest';
import { __setRequestUrlHandler } from 'obsidian';
import { _resetRemoteSourceForTests } from '../src/data/remote-source';
import {
  EMPTY_UPDATE_STATE,
  UPDATE_CHECK_GAP_MS,
  UPDATE_STATE_KEY,
  ensureLatestVersion,
  fetchLatestVersion,
  giteeManifestUrl,
  hasUpdate,
  ignoreVersion,
  markNotified,
  parseUpdateState,
  readUpdateState,
  shouldCheck,
  shouldNotify,
  versionFromManifest,
  writeUpdateState,
} from '../src/data/plugin-update';

beforeEach(() => {
  _resetRemoteSourceForTests();
  __setRequestUrlHandler(null);
  window.localStorage.clear();
});

describe('versionFromManifest', () => {
  it('只认本插件与字符串版本号', () => {
    expect(versionFromManifest(JSON.stringify({ id: 'bz-home', version: '1.2.3' }))).toBe('1.2.3');
    expect(versionFromManifest(JSON.stringify({ id: 'bz-home', version: '  1.2.3  ' }))).toBe('1.2.3');
  });

  it('坏 JSON / 换仓库 / 版本缺失都返回 null', () => {
    expect(versionFromManifest(null)).toBeNull();
    expect(versionFromManifest('')).toBeNull();
    expect(versionFromManifest('not json')).toBeNull();
    expect(versionFromManifest(JSON.stringify({ id: 'other', version: '1.0.0' }))).toBeNull();
    expect(versionFromManifest(JSON.stringify({ id: 'bz-home', version: 3 }))).toBeNull();
    expect(versionFromManifest(JSON.stringify({ id: 'bz-home', version: '   ' }))).toBeNull();
  });
});

describe('giteeManifestUrl', () => {
  const asset = (name: string, url: string) => ({ name, browser_download_url: url });

  it('取 manifest.json 资产地址', () => {
    const json = JSON.stringify({
      assets: [asset('main.js', 'https://gitee.com/a/b.js'), asset('manifest.json', 'https://gitee.com/a/manifest.json')],
    });
    expect(giteeManifestUrl(json)).toBe('https://gitee.com/a/manifest.json');
  });

  it('只认 https + gitee 域名', () => {
    const bad = (url: string) => JSON.stringify({ assets: [asset('manifest.json', url)] });
    expect(giteeManifestUrl(bad('http://gitee.com/a/manifest.json'))).toBeNull();
    expect(giteeManifestUrl(bad('https://evil.com/manifest.json'))).toBeNull();
    expect(giteeManifestUrl(bad('https://gitee.com.evil.com/manifest.json'))).toBeNull();
    expect(giteeManifestUrl(bad('https://cdn.gitee.com/a/manifest.json'))).toBe(
      'https://cdn.gitee.com/a/manifest.json',
    );
  });

  it('缺 assets / 坏 JSON / 非字符串地址返回 null', () => {
    expect(giteeManifestUrl(null)).toBeNull();
    expect(giteeManifestUrl('')).toBeNull();
    expect(giteeManifestUrl('not json')).toBeNull();
    expect(giteeManifestUrl(JSON.stringify({}))).toBeNull();
    expect(giteeManifestUrl(JSON.stringify({ assets: [] }))).toBeNull();
    expect(giteeManifestUrl(JSON.stringify({ assets: [asset('manifest.json', '')] }))).toBeNull();
    expect(giteeManifestUrl(JSON.stringify({ assets: [asset('manifest.json', 3)] }))).toBeNull();
  });
});

describe('shouldCheck / hasUpdate / shouldNotify', () => {
  it('没查过、隔满 24 小时、时间戳在未来都该查', () => {
    const now = 1_000_000_000;
    expect(shouldCheck({ ...EMPTY_UPDATE_STATE }, now)).toBe(true);
    expect(shouldCheck({ ...EMPTY_UPDATE_STATE, checkedAt: now - UPDATE_CHECK_GAP_MS }, now)).toBe(true);
    expect(shouldCheck({ ...EMPTY_UPDATE_STATE, checkedAt: now - UPDATE_CHECK_GAP_MS + 1 }, now)).toBe(false);
    expect(shouldCheck({ ...EMPTY_UPDATE_STATE, checkedAt: now + 10_000 }, now)).toBe(true);
  });

  it('hasUpdate 按数字段比较，空值不算更新', () => {
    expect(hasUpdate('0.2.0', '0.2.1')).toBe(true);
    expect(hasUpdate('0.2.1', '0.2.0')).toBe(false);
    expect(hasUpdate('0.2.1', '0.2.1')).toBe(false);
    expect(hasUpdate('', '0.2.1')).toBe(false);
    expect(hasUpdate('0.2.1', '')).toBe(false);
    expect(hasUpdate('0.2.1', '  ')).toBe(false);
  });

  it('提示过或忽略过的版本不再提示', () => {
    const base = { ...EMPTY_UPDATE_STATE };
    expect(shouldNotify(base, '0.2.1')).toBe(true);
    expect(shouldNotify(base, '')).toBe(false);
    expect(shouldNotify({ ...base, notified: '0.2.1' }, '0.2.1')).toBe(false);
    expect(shouldNotify({ ...base, ignored: '0.2.1' }, '0.2.1')).toBe(false);
    expect(shouldNotify({ ...base, ignored: '0.2.0' }, '0.2.1')).toBe(true);
  });
});

describe('parseUpdateState / 读写', () => {
  it('空值给默认状态', () => {
    expect(parseUpdateState(null)).toEqual(EMPTY_UPDATE_STATE);
    expect(parseUpdateState(undefined)).toEqual(EMPTY_UPDATE_STATE);
    expect(parseUpdateState('')).toEqual(EMPTY_UPDATE_STATE);
  });

  it('接受对象与 JSON 字符串，字段去空白', () => {
    const expectState = { checkedAt: 123, notified: '1.0.0', ignored: '', latest: '1.1.0' };
    expect(parseUpdateState({ ...expectState, notified: ' 1.0.0 ' })).toEqual(expectState);
    expect(parseUpdateState(JSON.stringify(expectState))).toEqual(expectState);
  });

  it('坏数据逐字段退回默认值', () => {
    expect(parseUpdateState('not json')).toEqual(EMPTY_UPDATE_STATE);
    expect(parseUpdateState(42)).toEqual(EMPTY_UPDATE_STATE);
    expect(parseUpdateState({ checkedAt: -5, notified: 3, ignored: null, latest: {} })).toEqual(EMPTY_UPDATE_STATE);
  });

  it('写入后能读回', () => {
    writeUpdateState({ checkedAt: 99, notified: 'a', ignored: 'b', latest: 'c' });
    expect(JSON.parse(window.localStorage.getItem(UPDATE_STATE_KEY)!)).toEqual({
      checkedAt: 99,
      notified: 'a',
      ignored: 'b',
      latest: 'c',
    });
    expect(readUpdateState()).toEqual({ checkedAt: 99, notified: 'a', ignored: 'b', latest: 'c' });
  });

  it('localStorage 里的坏 JSON 退回默认状态', () => {
    window.localStorage.setItem(UPDATE_STATE_KEY, '{{{');
    expect(readUpdateState()).toEqual(EMPTY_UPDATE_STATE);
  });

  it('markNotified / ignoreVersion 只改对应字段', () => {
    writeUpdateState({ ...EMPTY_UPDATE_STATE, latest: '2.0.0' });
    markNotified('2.0.0');
    expect(readUpdateState()).toMatchObject({ latest: '2.0.0', notified: '2.0.0', ignored: '' });
    ignoreVersion('2.0.0');
    expect(readUpdateState()).toMatchObject({ notified: '2.0.0', ignored: '2.0.0' });
  });
});

describe('fetchLatestVersion', () => {
  it('GitHub 源拿到合法清单', async () => {
    __setRequestUrlHandler(async () => ({
      status: 200,
      text: JSON.stringify({ id: 'bz-home', version: '9.9.9' }),
    }));
    expect(await fetchLatestVersion()).toBe('9.9.9');
  });

  it('GitHub 与反代都挂时走码云：先取 release，再取资产', async () => {
    const seen: string[] = [];
    __setRequestUrlHandler(async (p) => {
      seen.push(p.url);
      if (p.url.includes('gitee.com/api/v5')) {
        return {
          status: 200,
          text: JSON.stringify({
            assets: [
              { name: 'main.js', browser_download_url: 'https://gitee.com/x/main.js' },
              { name: 'manifest.json', browser_download_url: 'https://gitee.com/x/manifest.json' },
            ],
          }),
        };
      }
      if (p.url === 'https://gitee.com/x/manifest.json') {
        return { status: 200, text: JSON.stringify({ id: 'bz-home', version: '3.2.1' }) };
      }
      return { status: 503, text: '' };
    });

    expect(await fetchLatestVersion()).toBe('3.2.1');
    expect(seen.some((u) => u.includes('gitee.com/api/v5'))).toBe(true);
  });

  it('三源都不通返回 null', async () => {
    __setRequestUrlHandler(async () => ({ status: 500, text: '' }));
    expect(await fetchLatestVersion()).toBeNull();
  });

  it('拿到的清单不是本插件也当失败', async () => {
    __setRequestUrlHandler(async () => ({
      status: 200,
      text: JSON.stringify({ id: 'other-plugin', version: '9.9.9' }),
    }));
    expect(await fetchLatestVersion()).toBeNull();
  });
});

describe('ensureLatestVersion', () => {
  it('24 小时内成功查过直接用缓存，不再发请求', async () => {
    writeUpdateState({ ...EMPTY_UPDATE_STATE, checkedAt: Date.now(), latest: '1.5.0' });
    const handler = vi.fn(async () => ({ status: 200, text: '{}' }));
    __setRequestUrlHandler(handler);
    expect(await ensureLatestVersion()).toBe('1.5.0');
    expect(handler).not.toHaveBeenCalled();
  });

  it('查到新版本后写缓存', async () => {
    __setRequestUrlHandler(async () => ({
      status: 200,
      text: JSON.stringify({ id: 'bz-home', version: '2.0.0' }),
    }));
    expect(await ensureLatestVersion()).toBe('2.0.0');
    expect(readUpdateState().latest).toBe('2.0.0');
    expect(readUpdateState().checkedAt).toBeGreaterThan(0);
  });

  it('拉不到时回退上次版本，从没拿到过才 null', async () => {
    writeUpdateState({ ...EMPTY_UPDATE_STATE, checkedAt: 1, latest: '1.1.1' });
    __setRequestUrlHandler(async () => ({ status: 500, text: '' }));
    expect(await ensureLatestVersion()).toBe('1.1.1');

    window.localStorage.clear();
    _resetRemoteSourceForTests();
    expect(await ensureLatestVersion()).toBeNull();
  });
});