import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BAD_TTL_MS,
  BUDGET_MS,
  PROXY_PREFIX,
  SOURCE_ORDER,
  TIMEOUT_JSON_MS,
  _resetRemoteSourceForTests,
  _setProbeHttpForTests,
  fetchFirstValid,
  healthyOrder,
  markBad,
  markGood,
  probeSources,
  proxyUrl,
  withBust,
} from '../src/data/remote-source';

const MANIFEST = JSON.stringify({ id: 'bz-home', version: '0.0.1' });

beforeEach(() => {
  _resetRemoteSourceForTests();
});

describe('常量与地址工具', () => {
  it('源顺序固定 github → proxy → gitee', () => {
    expect(SOURCE_ORDER).toEqual(['github', 'proxy', 'gitee']);
  });

  it('withBust 按有没有查询串选分隔符', () => {
    expect(withBust('https://a/b.json')).toMatch(/^https:\/\/a\/b\.json\?t=\d+$/);
    expect(withBust('https://a/b.json?x=1')).toMatch(/^https:\/\/a\/b\.json\?x=1&t=\d+$/);
  });

  it('proxyUrl 直接拼反代前缀', () => {
    expect(proxyUrl('https://raw.githubusercontent.com/a/b.json')).toBe(
      PROXY_PREFIX + 'https://raw.githubusercontent.com/a/b.json',
    );
  });
});

describe('healthyOrder', () => {
  it('没有任何标记时三条都在', () => {
    expect(healthyOrder()).toEqual(['github', 'proxy', 'gitee']);
  });

  it('标坏一条后先跳过它', () => {
    const now = 1_000_000;
    markBad('proxy', now);
    expect(healthyOrder(now + 1)).toEqual(['github', 'gitee']);
  });

  it('坏标记过期后恢复', () => {
    const now = 1_000_000;
    markBad('proxy', now);
    expect(healthyOrder(now + BAD_TTL_MS - 1)).toEqual(['github', 'gitee']);
    expect(healthyOrder(now + BAD_TTL_MS + 1)).toEqual(['github', 'proxy', 'gitee']);
  });

  it('连续失败把间隔拉长：5 → 10 → 20 → 50 分钟封顶', () => {
    const now = 1_000_000;
    const ttlAfter = (n: number): number => {
      _resetRemoteSourceForTests();
      for (let i = 0; i < n; i++) markBad('github', now);
      let t = 0;
      while (healthyOrder(now + t).includes('github') === false && t < 100 * BAD_TTL_MS) t += 60_000;
      return t;
    };
    expect(ttlAfter(1)).toBe(BAD_TTL_MS);
    expect(ttlAfter(2)).toBe(2 * BAD_TTL_MS);
    expect(ttlAfter(3)).toBe(4 * BAD_TTL_MS);
    expect(ttlAfter(4)).toBe(10 * BAD_TTL_MS);
    expect(ttlAfter(9)).toBe(10 * BAD_TTL_MS);
  });

  it('三条全坏时退回完整顺序，宁可白试也不静默', () => {
    const now = 1_000_000;
    for (const id of SOURCE_ORDER) markBad(id, now);
    expect(healthyOrder(now + 1)).toEqual(['github', 'proxy', 'gitee']);
  });

  it('markGood 清掉坏标记与失败计数', () => {
    const now = 1_000_000;
    markBad('github', now);
    markGood('github');
    expect(healthyOrder(now + 1)).toEqual(['github', 'proxy', 'gitee']);
  });
});

describe('probeSources', () => {
  it('三源并发探活，成功的源保留、失败的源短期跳过', async () => {
    const calls: string[] = [];
    _setProbeHttpForTests(async (url) => {
      calls.push(url);
      return url.includes('raw.githubusercontent.com') && !url.includes('gh-proxy') ? MANIFEST : 'not json';
    });

    await probeSources();

    expect(calls).toHaveLength(3);
    expect(healthyOrder()).toEqual(['github']);
  });

  it('10 分钟内重复调用不再发请求', async () => {
    const http = vi.fn(async () => MANIFEST);
    _setProbeHttpForTests(http);
    await probeSources();
    await probeSources();
    expect(http).toHaveBeenCalledTimes(3);
  });

  it('探活进行中再调，共用同一个 Promise', async () => {
    const http = vi.fn(async () => MANIFEST);
    _setProbeHttpForTests(http);
    const a = probeSources();
    const b = probeSources();
    expect(a).toBe(b);
    await Promise.all([a, b]);
    expect(http).toHaveBeenCalledTimes(3);
  });

  it('探活全挂时退回完整顺序', async () => {
    _setProbeHttpForTests(async () => null);
    await probeSources();
    expect(healthyOrder()).toEqual(['github', 'proxy', 'gitee']);
  });

  it('返回的不是本插件清单也算不通', async () => {
    _setProbeHttpForTests(async () => JSON.stringify({ id: 'someone-else' }));
    await probeSources();
    expect(healthyOrder()).toEqual(['github', 'proxy', 'gitee']);
  });
});

describe('fetchFirstValid', () => {
  it('按顺序取第一份合法内容，并标好该源', async () => {
    const now = 1_000_000;
    const order: string[] = [];
    const got = await fetchFirstValid(
      async (source) => {
        order.push(source);
        return source === 'proxy' ? MANIFEST : null;
      },
      () => true,
      { budgetMs: BUDGET_MS },
    );
    expect(order[0]).toBe('github');
    expect(got?.source).toBe('proxy');
    expect(healthyOrder(Date.now())).toContain('proxy');
    expect(now).toBeGreaterThan(0);
  });

  it('内容不合法只换源，不标坏', async () => {
    const got = await fetchFirstValid(
      async (source) => (source === 'gitee' ? 'good' : 'bad'),
      (text) => text === 'good',
    );
    expect(got).toEqual({ text: 'good', source: 'gitee' });
    expect(healthyOrder()).toEqual(['github', 'proxy', 'gitee']);
  });

  it('取数抛错当成没拿到，继续下一条', async () => {
    const got = await fetchFirstValid(
      async (source) => {
        if (source === 'github') throw new Error('boom');
        return 'ok';
      },
      () => true,
    );
    expect(got?.source).toBe('proxy');
  });

  it('全都不行返回 null', async () => {
    const got = await fetchFirstValid(async () => null, () => true);
    expect(got).toBeNull();
  });

  it('预算用尽直接返回 null，不再请求', async () => {
    const fetchOne = vi.fn(async () => 'ok');
    const got = await fetchFirstValid(fetchOne, () => true, { budgetMs: 0 });
    expect(got).toBeNull();
    expect(fetchOne).not.toHaveBeenCalled();
  });

  it('单源超时取配置值与剩余预算的较小者', async () => {
    const seen: number[] = [];
    await fetchFirstValid(
      async (_s, ms) => {
        seen.push(ms);
        return 'ok';
      },
      () => true,
      { timeoutMs: TIMEOUT_JSON_MS, budgetMs: 5_000 },
    );
    expect(seen[0]).toBeLessThanOrEqual(5_000);
    expect(seen[0]).toBeGreaterThan(0);
  });

  it('被标坏的源不再先试', async () => {
    markBad('github');
    const order: string[] = [];
    await fetchFirstValid(async (source) => {
      order.push(source);
      return 'ok';
    }, () => true);
    expect(order[0]).toBe('proxy');
  });
});