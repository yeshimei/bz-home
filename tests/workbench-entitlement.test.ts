import { describe, expect, it } from 'vitest';
import {
  LOCK_PLUGIN_NAME,
  billTierOf,
  emptyEntitlement,
  isWidgetLocked,
  loadEntitlement,
  mergeEntitlement,
  parseLicenseFacts,
  readerTierOf,
  reviewTierOf,
  syncTierOf,
  unlockedEntitlement,
} from '../src/workbench/entitlement';
import type { WorkbenchWidgetDef } from '../src/workbench/types';

/** 合成假码：`<前缀>.<base64url(payload)>.<sig>`（测试专用，与真实签发无关） */
function code(prefix: string, payload: Record<string, unknown>, sig = 'sig'): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${prefix}.${body}.${sig}`;
}

const NOW = Date.UTC(2026, 11, 24) / 1000;

describe('parseLicenseFacts', () => {
  it('拆出 patron / exp；v1 与 v2 都认', () => {
    expect(parseLicenseFacts(code('BZR2', { v: 2, id: 'x', plan: 'lifetime' }), ['BZR2'])).toEqual({ patron: false, exp: 0 });
    expect(parseLicenseFacts(code('BZR2', { v: 2, patron: true, plan: 'lifetime' }), ['BZR2'])).toEqual({ patron: true, exp: 0 });
    expect(parseLicenseFacts(code('BZR1', { v: 1, exp: 100 }), ['BZR1', 'BZR2'])).toEqual({ patron: false, exp: 100 });
  });

  it('前缀不在白名单 / 形状不对 / 载荷不是 JSON / 版本不对 → null', () => {
    expect(parseLicenseFacts(code('BZB2', { v: 2 }), ['BZR1', 'BZR2'])).toBeNull();
    expect(parseLicenseFacts('', ['BZR2'])).toBeNull();
    expect(parseLicenseFacts(null, ['BZR2'])).toBeNull();
    expect(parseLicenseFacts(42, ['BZR2'])).toBeNull();
    expect(parseLicenseFacts('BZR2.onlytwo', ['BZR2'])).toBeNull();
    expect(parseLicenseFacts('BZR2.!!!.sig', ['BZR2'])).toBeNull();
    expect(parseLicenseFacts(`${code('BZR2', { v: 2 })}.extra`, ['BZR2'])).toBeNull();
    expect(parseLicenseFacts(`BZR2.${Buffer.from('not json').toString('base64url')}.sig`, ['BZR2'])).toBeNull();
    expect(parseLicenseFacts(`BZR2.${Buffer.from('null').toString('base64url')}.sig`, ['BZR2'])).toBeNull();
    expect(parseLicenseFacts(code('BZR2', { v: 3 }), ['BZR2'])).toBeNull();
    expect(parseLicenseFacts(`BZR2.${Buffer.from('{"v":2').toString('base64url')}.sig`, ['BZR2'])).toBeNull();
  });

  it('exp 非数字 / 非正数按 0；patron 只认 true', () => {
    expect(parseLicenseFacts(code('BZR2', { v: 2, exp: 'soon', patron: 'yes' }), ['BZR2'])).toEqual({ patron: false, exp: 0 });
    expect(parseLicenseFacts(code('BZR2', { v: 2, exp: -5 }), ['BZR2'])).toEqual({ patron: false, exp: 0 });
    expect(parseLicenseFacts(code('BZR2', { v: 2, exp: 123 }), ['BZR2'])).toEqual({ patron: false, exp: 123 });
  });
});

describe('三域档位判定', () => {
  it('bz reader：只认 BZR*，entitlement.revoked 停用即 free', () => {
    const ok = { entitlement: { license: code('BZR2', { v: 2 }), revoked: false } };
    expect(readerTierOf(ok, NOW)).toBe('pro');
    expect(readerTierOf({ entitlement: { license: code('BZR2', { v: 2, patron: true }) } }, NOW)).toBe('patron');
    expect(readerTierOf({ entitlement: { license: code('BZR2', { v: 2, exp: NOW - 10 }) } }, NOW)).toBe('free');
    expect(readerTierOf({ entitlement: { license: code('BZR2', { v: 2, exp: NOW + 10 }) } }, NOW)).toBe('pro');
    expect(readerTierOf({ entitlement: { license: code('BZP2', { v: 2 }) } }, NOW)).toBe('free');
    expect(readerTierOf({ entitlement: { license: code('BZR2', { v: 2 }), revoked: true } }, NOW)).toBe('free');
    expect(readerTierOf({}, NOW)).toBe('free');
    expect(readerTierOf(null, NOW)).toBe('free');
    expect(readerTierOf({ entitlement: null }, NOW)).toBe('free');
  });

  it('bz review：认 BZP* + BZR*，licenseRevoked 停用即 free', () => {
    const ok = { licenseKey: code('BZP2', { v: 2 }), licenseRevoked: false };
    expect(reviewTierOf(ok, NOW)).toBe('pro');
    expect(reviewTierOf({ licenseKey: code('BZR2', { v: 2, patron: true }) }, NOW)).toBe('patron');
    expect(reviewTierOf({ licenseKey: code('BZB2', { v: 2 }) }, NOW)).toBe('free');
    expect(reviewTierOf({ licenseKey: code('BZP2', { v: 2 }), licenseRevoked: true }, NOW)).toBe('free');
    expect(reviewTierOf({ licenseKey: code('BZP2', { v: 2, exp: NOW - 1 }) }, NOW)).toBe('free');
    expect(reviewTierOf(undefined, NOW)).toBe('free');
  });

  it('bz bill：认 BZB* + BZR*；revokedMark 对当前码判死即 free', () => {    const k = code('BZB2', { v: 2 });
    expect(billTierOf({ licenseKey: k }, NOW)).toBe('pro');
    expect(billTierOf({ licenseKey: code('BZR2', { v: 2 }) }, NOW)).toBe('pro');
    expect(billTierOf({ licenseKey: code('BZR2', { v: 2, patron: true }) }, NOW)).toBe('patron');
    expect(billTierOf({ licenseKey: code('BZP2', { v: 2 }) }, NOW)).toBe('free');
    expect(billTierOf({ licenseKey: k, revokedMark: { code: k, deadAt: 123 } }, NOW)).toBe('free');
    // 停用标记是别的码 / deadAt=0 → 不影响当前码
    expect(billTierOf({ licenseKey: k, revokedMark: { code: 'other', deadAt: 123 } }, NOW)).toBe('pro');
    expect(billTierOf({ licenseKey: k, revokedMark: { code: k, deadAt: 0 } }, NOW)).toBe('pro');
    expect(billTierOf({}, NOW)).toBe('free');
    expect(billTierOf({ licenseKey: 123 }, NOW)).toBe('free');
  });

  it('bz sync：认 BZS1 / BZS2 / BZR1 / BZR2；licenseRevoked 停用即 free', () => {
    expect(syncTierOf({ licenseKey: code('BZS2', { v: 2 }) }, NOW)).toBe('pro');
    expect(syncTierOf({ licenseKey: code('BZS1', { v: 2 }) }, NOW)).toBe('pro');
    expect(syncTierOf({ licenseKey: code('BZR2', { v: 2, patron: true }) }, NOW)).toBe('patron');
    expect(syncTierOf({ licenseKey: code('BZR1', { v: 2 }) }, NOW)).toBe('pro');
    expect(syncTierOf({ licenseKey: code('BZB2', { v: 2 }) }, NOW)).toBe('free');
    expect(syncTierOf({ licenseKey: code('BZS2', { v: 2 }), licenseRevoked: true }, NOW)).toBe('free');
    expect(syncTierOf({ licenseKey: code('BZS2', { v: 2, exp: NOW - 1 }) }, NOW)).toBe('free');
    expect(syncTierOf(undefined, NOW)).toBe('free');
  });
});

describe('mergeEntitlement / isWidgetLocked', () => {
  it('任一域是 patron → 全局 patron 全解锁', () => {
    const e = mergeEntitlement({ reader: 'free', review: 'patron', bill: 'free', sync: 'free' });
    expect(e).toEqual({ patron: true, reader: 'patron', review: 'patron', bill: 'patron', sync: 'patron' });
    expect(mergeEntitlement({ reader: 'free', review: 'free', bill: 'free', sync: 'free' }, true).patron).toBe(true);
  });

  it('各域独立：自有高级版只解锁自己的域', () => {
    const e = mergeEntitlement({ reader: 'pro', review: 'free', bill: 'pro', sync: 'free' });
    expect(e).toEqual({ patron: false, reader: 'pro', review: 'free', bill: 'pro', sync: 'free' });
    expect(emptyEntitlement()).toEqual({ patron: false, reader: 'free', review: 'free', bill: 'free', sync: 'free' });
    expect(unlockedEntitlement()).toEqual({ patron: false, reader: 'pro', review: 'pro', bill: 'pro', sync: 'pro' });
  });

  it('isWidgetLocked：无 requires 永不上锁；requires 按域判；授权态缺失按锁', () => {
    const mk = (requires?: WorkbenchWidgetDef['requires']) => ({ requires }) as Pick<WorkbenchWidgetDef, 'requires'>;
    const ent = mergeEntitlement({ reader: 'pro', review: 'free', bill: 'free', sync: 'free' });
    expect(isWidgetLocked(mk(undefined), ent)).toBe(false);
    expect(isWidgetLocked(mk(undefined), emptyEntitlement())).toBe(false);
    expect(isWidgetLocked(mk('reader'), ent)).toBe(false);
    expect(isWidgetLocked(mk('review'), ent)).toBe(true);
    expect(isWidgetLocked(mk('bill'), ent)).toBe(true);
    expect(isWidgetLocked(mk('sync'), ent)).toBe(true);
    expect(isWidgetLocked(mk('bill'), ent)).toBe(true);
    expect(isWidgetLocked(mk('bill'), mergeEntitlement({ reader: 'free', review: 'free', bill: 'pro', sync: 'free' }))).toBe(false);
    expect(isWidgetLocked(mk('sync'), mergeEntitlement({ reader: 'free', review: 'free', bill: 'free', sync: 'pro' }))).toBe(false);
    expect(isWidgetLocked(mk('reader'), null)).toBe(true);
    expect(isWidgetLocked(mk('reader'), undefined)).toBe(true);
    expect(isWidgetLocked(mk('reader'), { patron: true, reader: 'patron', review: 'patron', bill: 'patron', sync: 'patron' })).toBe(false);
  });

  it('锁定提示用的插件名齐全', () => {
    expect(LOCK_PLUGIN_NAME).toEqual({ reader: 'bz reader', review: 'bz review', bill: 'bz bill', sync: 'bz sync' });
  });
});

describe('loadEntitlement（读三份 data.json）', () => {
  function appWith(files: Record<string, string | undefined>, opts: { dirs?: Record<string, string>; configDir?: string } = {}) {
    const read = async (p: string) => {
      const v = files[p];
      if (typeof v !== 'string') throw new Error('ENOENT');
      return v;
    };
    const exists = async (p: string) => typeof files[p] === 'string';
    return {
      vault: { configDir: opts.configDir, adapter: { exists, read } },
      plugins: { manifests: Object.fromEntries(Object.entries(opts.dirs || {}).map(([k, dir]) => [k, { dir }])) },
    };
  }
  const cfg = '.obsidian';
  const readerPath = `${cfg}/plugins/bz-reader/data.json`;
  const reviewPath = `${cfg}/plugins/bz-review/data.json`;
  const billPath = `${cfg}/plugins/bz-bill/data.json`;

  it('三域各自读到有效码 → 各自档位', async () => {
    const app = appWith({
      [readerPath]: JSON.stringify({ entitlement: { license: code('BZR2', { v: 2 }), revoked: false } }),
      [reviewPath]: JSON.stringify({ licenseKey: code('BZP2', { v: 2 }), licenseRevoked: false }),
      [billPath]: JSON.stringify({ licenseKey: code('BZB2', { v: 2 }) }),
    });
    expect(await loadEntitlement(app, { now: NOW })).toEqual({ patron: false, reader: 'pro', review: 'pro', bill: 'pro', sync: 'free' });
  });

  it('重命名插件目录时按 manifests.dir 读（不是硬编码路径）', async () => {
    const app = appWith({
      '.obsidian/plugins/bz-reader-custom/data.json': JSON.stringify({ entitlement: { license: code('BZR2', { v: 2 }) } }),
    }, { dirs: { 'bz-reader': '.obsidian/plugins/bz-reader-custom' } });
    const e = await loadEntitlement(app, { now: NOW });
    expect(e.reader).toBe('pro');
    expect(e.review).toBe('free');
  });

  it('自定义 configDir 生效', async () => {
    const app = appWith({
      '.config/plugins/bz-bill/data.json': JSON.stringify({ licenseKey: code('BZB2', { v: 2 }) }),
    }, { configDir: '.config' });
    expect((await loadEntitlement(app, { now: NOW })).bill).toBe('pro');
  });

  it('宿主自身是赞助人激活（patron=true）→ 全解锁；否则缺文件 / 坏 JSON / 无 adapter 都按 free', async () => {
    expect((await loadEntitlement(appWith({}), { patron: true, now: NOW })).patron).toBe(true);
    expect(await loadEntitlement(appWith({}), { now: NOW })).toEqual(emptyEntitlement());
    expect(await loadEntitlement(appWith({ [readerPath]: '{bad json', [reviewPath]: 'null', [billPath]: '[]' }), { now: NOW }))
      .toEqual(emptyEntitlement());
    expect(await loadEntitlement(null)).toEqual(emptyEntitlement());
    expect(await loadEntitlement({}, { now: NOW })).toEqual(emptyEntitlement());
    expect(await loadEntitlement({ vault: {} }, { now: NOW })).toEqual(emptyEntitlement());
  });

  it('过期码按 free；同库另有一域 patron 仍全解锁', async () => {
    const expired = code('BZR2', { v: 2, exp: NOW - 1 });
    const app = appWith({
      [readerPath]: JSON.stringify({ entitlement: { license: expired } }),
      [reviewPath]: JSON.stringify({ licenseKey: code('BZR2', { v: 2, patron: true }) }),
    });
    expect(await loadEntitlement(app, { now: NOW })).toEqual({ patron: true, reader: 'patron', review: 'patron', bill: 'patron', sync: 'patron' });
  });

  it('adapter.read 抛错 / 返回非字符串同样按 free，不抛异常', async () => {
    const app = {
      vault: {
        configDir: cfg,
        adapter: {
          exists: async () => true,
          read: async (p: string) => { if (p.includes('reader')) throw new Error('boom'); return { not: 'a string' }; },
        },
      },
    };
    expect(await loadEntitlement(app, { now: NOW })).toEqual(emptyEntitlement());
  });
});