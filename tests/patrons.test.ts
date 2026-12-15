import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PATRON_CACHE_KEY,
  PATRON_CACHE_TTL_MS,
  _resetPatronsForTests,
  _setPatronsHttpForTests,
  currentPatrons,
  normalizePatron,
  onPatronsChange,
  parsePatrons,
  patronsFetchedAt,
  patronsStatus,
  refreshPatrons,
} from '../src/data/patrons';

const valid = (patch: Record<string, unknown> = {}) => ({ name: '小明', amount: 12, date: '2026-01-05', ...patch });

function seedCache(list: unknown[], at = Date.now()): void {
  window.localStorage.setItem(PATRON_CACHE_KEY, JSON.stringify({ v: 1, at, list }));
}

beforeEach(() => {
  _resetPatronsForTests();
});

describe('normalizePatron', () => {
  it('收数字金额并四舍五入到分', () => {
    expect(normalizePatron(valid({ amount: 12.345 }))).toEqual({ name: '小明', amount: 12.35, date: '2026-01-05' });
  });

  it('收 patron 字符串（大小写与空白不敏感）', () => {
    expect(normalizePatron(valid({ amount: ' Patron ' }))?.amount).toBe('patron');
  });

  it('字符串数字故意不收', () => {
    expect(normalizePatron(valid({ amount: '12' }))).toBeNull();
  });

  it('金额非法（0、负数、过大、NaN）整条丢', () => {
    expect(normalizePatron(valid({ amount: 0 }))).toBeNull();
    expect(normalizePatron(valid({ amount: -1 }))).toBeNull();
    expect(normalizePatron(valid({ amount: 100000 }))).toBeNull();
    expect(normalizePatron(valid({ amount: Number.NaN }))).toBeNull();
    expect(normalizePatron(valid({ amount: true }))).toBeNull();
  });

  it('姓名去空白、控制字符换空格；空名与超长名丢', () => {
    expect(normalizePatron(valid({ name: '  小明  ' }))?.name).toBe('小明');
    expect(normalizePatron(valid({ name: 'a\u0000b\u007fc' }))?.name).toBe('a b c');
    expect(normalizePatron(valid({ name: '   ' }))).toBeNull();
    expect(normalizePatron(valid({ name: 'x'.repeat(41) }))).toBeNull();
    expect(normalizePatron(valid({ name: 3 }))).toBeNull();
  });

  it('日期必须是真实存在的 YYYY-MM-DD，年份限 2000–2100', () => {
    expect(normalizePatron(valid({ date: '2026-02-30' }))).toBeNull();
    expect(normalizePatron(valid({ date: '2026-13-01' }))).toBeNull();
    expect(normalizePatron(valid({ date: '1999-12-31' }))).toBeNull();
    expect(normalizePatron(valid({ date: '2026/01/05' }))).toBeNull();
    expect(normalizePatron(valid({ date: ' 2026-01-05 ' }))?.date).toBe('2026-01-05');
  });

  it('留言清控制字符并截到 120 字；空留言不落字段', () => {
    const long = normalizePatron(valid({ message: 'x'.repeat(200) }));
    expect(long?.message).toHaveLength(120);
    expect(normalizePatron(valid({ message: '  ' }))).not.toHaveProperty('message');
    expect(normalizePatron(valid({ message: '谢谢\n你' }))?.message).toBe('谢谢 你');
  });

  it('非对象 / 数组一律 null', () => {
    expect(normalizePatron(null)).toBeNull();
    expect(normalizePatron('x')).toBeNull();
    expect(normalizePatron([])).toBeNull();
  });
});

describe('parsePatrons', () => {
  it('接受对象与 JSON 字符串，按日期倒序', () => {
    const doc = {
      patrons: [
        valid({ name: '旧', date: '2025-01-01' }),
        valid({ name: '新', date: '2026-01-01' }),
      ],
    };
    expect(parsePatrons(doc)?.map((p) => p.name)).toEqual(['新', '旧']);
    expect(parsePatrons(JSON.stringify(doc))?.map((p) => p.name)).toEqual(['新', '旧']);
  });

  it('空数组合法，返回空名单', () => {
    expect(parsePatrons({ patrons: [] })).toEqual([]);
  });

  it('顶层结构不对返回 null', () => {
    expect(parsePatrons(null)).toBeNull();
    expect(parsePatrons('not json')).toBeNull();
    expect(parsePatrons([])).toBeNull();
    expect(parsePatrons({})).toBeNull();
    expect(parsePatrons({ patrons: 'x' })).toBeNull();
  });

  it('每条都坏视为不可用（防止一次手滑清空名单）', () => {
    expect(parsePatrons({ patrons: [{ name: '' }, { name: 'x', amount: '12', date: '2026-01-01' }] })).toBeNull();
  });

  it('坏一条丢一条，好的留下', () => {
    const list = parsePatrons({ patrons: [valid(), { name: '' }] });
    expect(list).toHaveLength(1);
  });

  it('最多收 500 条', () => {
    const patrons = Array.from({ length: 600 }, (_, i) => valid({ name: `p${i}` }));
    expect(parsePatrons({ patrons })).toHaveLength(500);
  });
});

describe('本机缓存', () => {
  it('启动时从 localStorage 恢复，状态 ready', () => {
    seedCache([valid({ name: '缓存里的人' })]);
    _resetPatronsForTests();
    expect(currentPatrons().map((p) => p.name)).toEqual(['缓存里的人']);
    expect(patronsStatus()).toBe('ready');
    expect(patronsFetchedAt()).toBeGreaterThan(0);
  });

  it('版本号不对的缓存不认', () => {
    window.localStorage.setItem(PATRON_CACHE_KEY, JSON.stringify({ v: 0, at: 1, list: [valid()] }));
    _resetPatronsForTests();
    expect(currentPatrons()).toEqual([]);
    expect(patronsStatus()).toBe('idle');
  });

  it('坏 JSON 的缓存不认，也不抛错', () => {
    window.localStorage.setItem(PATRON_CACHE_KEY, '{{{');
    _resetPatronsForTests();
    expect(currentPatrons()).toEqual([]);
  });

  it('缓存里每条都坏也当没有', () => {
    seedCache([{ name: '' }]);
    _resetPatronsForTests();
    expect(currentPatrons()).toEqual([]);
  });
});

describe('refreshPatrons', () => {
  it('拉成功后进内存 + 写缓存 + 通知订阅者', async () => {
    _setPatronsHttpForTests(async () => JSON.stringify({ patrons: [valid({ name: '线上' })] }));
    const seen: string[][] = [];
    onPatronsChange((list) => seen.push(list.map((p) => p.name)));

    expect(patronsStatus()).toBe('idle');
    const p = refreshPatrons({ force: true });
    expect(patronsStatus()).toBe('loading');
    expect(await p).toBe(true);

    expect(currentPatrons().map((p2) => p2.name)).toEqual(['线上']);
    expect(patronsStatus()).toBe('ready');
    expect(seen).toEqual([['线上']]);
    expect(window.localStorage.getItem(PATRON_CACHE_KEY)).toContain('线上');
  });

  it('三源全挂：状态 failed、名单仍为空、返回 false', async () => {
    _setPatronsHttpForTests(async () => null);
    const fn = vi.fn();
    onPatronsChange(fn);
    expect(await refreshPatrons({ force: true })).toBe(false);
    expect(patronsStatus()).toBe('failed');
    expect(currentPatrons()).toEqual([]);
    expect(fn).toHaveBeenCalled();
  });

  it('HTTP 抛错也当失败处理，不冒泡', async () => {
    _setPatronsHttpForTests(async () => {
      throw new Error('boom');
    });
    await expect(refreshPatrons({ force: true })).resolves.toBe(false);
    expect(patronsStatus()).toBe('failed');
  });

  it('已有好数据时，后续失败不清名单', async () => {
    _setPatronsHttpForTests(async () => JSON.stringify({ patrons: [valid({ name: '在' })] }));
    await refreshPatrons({ force: true });

    _setPatronsHttpForTests(async () => null);
    expect(await refreshPatrons({ force: true })).toBe(false);
    expect(currentPatrons().map((p) => p.name)).toEqual(['在']);
    expect(patronsStatus()).toBe('ready');
  });

  it('24 小时内拉过成功内容就不再发请求', async () => {
    const http = vi.fn(async () => JSON.stringify({ patrons: [valid()] }));
    _setPatronsHttpForTests(http);
    await refreshPatrons({ force: true });
    expect(await refreshPatrons()).toBe(false);
    expect(http).toHaveBeenCalledTimes(1);
  });

  it('失败后 60 秒内不重复请求，但 force 可以', async () => {
    const http = vi.fn(async () => null);
    _setPatronsHttpForTests(http);
    await refreshPatrons({ force: true });
    const afterFirst = http.mock.calls.length;
    expect(afterFirst).toBeGreaterThan(0);

    expect(await refreshPatrons()).toBe(false);
    expect(http).toHaveBeenCalledTimes(afterFirst);

    await refreshPatrons({ force: true });
    expect(http.mock.calls.length).toBeGreaterThan(afterFirst);
  });

  it('并发调用只发一轮请求', async () => {
    const http = vi.fn(async () => JSON.stringify({ patrons: [valid()] }));
    _setPatronsHttpForTests(http);
    const a = refreshPatrons({ force: true });
    const b = refreshPatrons({ force: true });
    await Promise.all([a, b]);
    expect(http).toHaveBeenCalledTimes(1);
  });

  it('退订后不再收到通知', async () => {
    _setPatronsHttpForTests(async () => JSON.stringify({ patrons: [valid()] }));
    const fn = vi.fn();
    const off = onPatronsChange(fn);
    off();
    await refreshPatrons({ force: true });
    expect(fn).not.toHaveBeenCalled();
  });

  it('TTL 常量是 24 小时', () => {
    expect(PATRON_CACHE_TTL_MS).toBe(24 * 60 * 60 * 1000);
  });
});