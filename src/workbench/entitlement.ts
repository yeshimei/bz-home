/* ============================================================
 * bz home · 工作台 · 授权档位探测（组件解锁用）
 *
 * 读 bz reader / bz review / bz bill 各自 `<插件目录>/data.json` 里的激活码，
 * 按 bz 本体 bookshelf/reader-tier.ts 的同一套口径判当前有效档位：
 *   - 三段式码 `<前缀>.<base64url(payload)>.<sig>`，payload 带 patron / exp
 *   - 不验签（真假由对应插件自己判），只读「当前是否有效」：
 *     过期 / 被对应插件标记停用 → free
 *   - 前缀白名单：reader 只认 BZR*；review 认 BZP* + BZR*；bill 认 BZB* + BZR*
 *   - 赞助人码跨插件通用：任一域是 patron，或 bz home 本身是赞助人激活 → 全解锁
 *
 * 读不到文件 / 解析失败一律按 free，不编造授权。
 * ============================================================ */
import type {
  EntitlementTier,
  PaidDomain,
  WorkbenchEntitlement,
  WorkbenchWidgetDef,
} from './types';

const READER_PREFIXES: readonly string[] = ['BZR1', 'BZR2'];
const REVIEW_PREFIXES: readonly string[] = ['BZP1', 'BZP2', 'BZR1', 'BZR2'];
const BILL_PREFIXES: readonly string[] = ['BZB1', 'BZB2', 'BZR1', 'BZR2'];
const SYNC_PREFIXES: readonly string[] = ['BZS1', 'BZS2', 'BZR1', 'BZR2'];

/** 付费域对应的插件显示名（带锁提示用） */
export const LOCK_PLUGIN_NAME: Record<PaidDomain, string> = {
  reader: 'bz reader',
  review: 'bz review',
  bill: 'bz bill',
  sync: 'bz sync',
};

export interface LicenseFacts {
  patron: boolean;
  exp: number;
}

function bytesOf(s: string): Uint8Array | null {
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** 拆激活码 payload；形状不对 / 前缀不在白名单 / JSON 坏 → null */
export function parseLicenseFacts(code: unknown, prefixes: readonly string[]): LicenseFacts | null {
  const raw = typeof code === 'string' ? code.trim() : '';
  if (!raw) return null;
  const parts = raw.split('.');
  if (parts.length !== 3) return null;
  if (!prefixes.includes(parts[0])) return null;
  const bytes = bytesOf(parts[1]);
  if (!bytes) return null;
  try {
    const doc = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown> | null;
    if (!doc || typeof doc !== 'object') return null;
    if (doc.v !== 1 && doc.v !== 2) return null;
    const exp = typeof doc.exp === 'number' && Number.isFinite(doc.exp) && doc.exp > 0 ? doc.exp : 0;
    return { patron: doc.patron === true, exp };
  } catch {
    return null;
  }
}

function tierOfFacts(facts: LicenseFacts | null, now: number): EntitlementTier {
  if (!facts) return 'free';
  if (facts.exp > 0 && facts.exp <= now) return 'free';
  return facts.patron ? 'patron' : 'pro';
}

/** bz reader data.json → 档位（`entitlement.license`，`entitlement.revoked` 停用即 free） */
export function readerTierOf(cfg: unknown, now: number): EntitlementTier {
  const ent = (cfg as { entitlement?: Record<string, unknown> } | null)?.entitlement;
  if (!ent || typeof ent !== 'object') return 'free';
  if (ent.revoked === true) return 'free';
  return tierOfFacts(parseLicenseFacts(ent.license, READER_PREFIXES), now);
}

/** bz review data.json → 档位（顶层 `licenseKey`，`licenseRevoked` 停用即 free） */
export function reviewTierOf(cfg: unknown, now: number): EntitlementTier {
  const c = cfg as { licenseKey?: unknown; licenseRevoked?: unknown } | null;
  if (!c || typeof c !== 'object') return 'free';
  if (c.licenseRevoked === true) return 'free';
  return tierOfFacts(parseLicenseFacts(c.licenseKey, REVIEW_PREFIXES), now);
}

/** bz bill data.json → 档位（顶层 `licenseKey`，`revokedMark` 对当前码判死即 free） */
export function billTierOf(cfg: unknown, now: number): EntitlementTier {
  const c = cfg as {
    licenseKey?: unknown;
    revokedMark?: { code?: unknown; deadAt?: unknown } | null;
  } | null;
  if (!c || typeof c !== 'object') return 'free';
  const code = typeof c.licenseKey === 'string' ? c.licenseKey.trim() : '';
  const mark = c.revokedMark;
  if (mark && typeof mark === 'object'
    && typeof mark.deadAt === 'number' && mark.deadAt > 0
    && typeof mark.code === 'string' && mark.code.trim() === code) {
    return 'free';
  }
  return tierOfFacts(parseLicenseFacts(code, BILL_PREFIXES), now);
}

/** bz sync data.json → 档位（顶层 `licenseKey`，`licenseRevoked` 停用即 free） */
export function syncTierOf(cfg: unknown, now: number): EntitlementTier {
  const c = cfg as { licenseKey?: unknown; licenseRevoked?: unknown } | null;
  if (!c || typeof c !== 'object') return 'free';
  if (c.licenseRevoked === true) return 'free';
  return tierOfFacts(parseLicenseFacts(c.licenseKey, SYNC_PREFIXES), now);
}

export function emptyEntitlement(): WorkbenchEntitlement {
  return { patron: false, reader: 'free', review: 'free', bill: 'free', sync: 'free' };
}

/** 全解锁（测试桩 / 兜底用） */
export function unlockedEntitlement(): WorkbenchEntitlement {
  return { patron: false, reader: 'pro', review: 'pro', bill: 'pro', sync: 'pro' };
}

/** 合并四域档位 + bz home 自身的赞助人激活；任一域 patron → 全 patron */
export function mergeEntitlement(
  tiers: { reader: EntitlementTier; review: EntitlementTier; bill: EntitlementTier; sync: EntitlementTier },
  homePatron = false,
): WorkbenchEntitlement {
  const patron = homePatron
    || tiers.reader === 'patron' || tiers.review === 'patron'
    || tiers.bill === 'patron' || tiers.sync === 'patron';
  if (patron) return { patron: true, reader: 'patron', review: 'patron', bill: 'patron', sync: 'patron' };
  return { patron: false, reader: tiers.reader, review: tiers.review, bill: tiers.bill, sync: tiers.sync };
}

/** 这个组件当前是否该显示带锁提示 */
export function isWidgetLocked(
  def: Pick<WorkbenchWidgetDef, 'requires'>,
  ent: WorkbenchEntitlement | null | undefined,
): boolean {
  if (!def.requires) return false;
  if (!ent) return true;
  if (ent.patron) return false;
  return ent[def.requires] === 'free';
}

/* ---------------- 从磁盘读三份 data.json ---------------- */

interface Adapter {
  exists?(path: string): Promise<boolean>;
  read?(path: string): Promise<unknown>;
}

interface AppLike {
  vault?: { configDir?: unknown; adapter?: Adapter };
  plugins?: { manifests?: Record<string, { dir?: unknown }> };
}

function configDirOf(app: AppLike): string {
  const raw = app.vault?.configDir;
  const fallback = '.' + 'obsidian';
  return (typeof raw === 'string' && raw ? raw : fallback)
    .trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function pluginDirOf(app: AppLike, id: string, configDir: string): string {
  const dir = app.plugins?.manifests?.[id]?.dir;
  if (typeof dir === 'string' && dir.trim()) return dir.trim().replace(/^\/+|\/+$/g, '');
  return `${configDir}/plugins/${id}`;
}

async function readPluginData(app: AppLike, id: string, configDir: string): Promise<unknown> {
  const adapter = app.vault?.adapter;
  if (!adapter?.exists || !adapter.read) return undefined;
  const path = `${pluginDirOf(app, id, configDir)}/data.json`;
  try {
    if (!(await adapter.exists(path))) return undefined;
    const raw = await adapter.read(path);
    return typeof raw === 'string' ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * 读取四域授权态。
 * @param app Obsidian app（或同形测试桩）
 * @param opts.patron bz home 自身是不是赞助人激活（宿主从 activationInfo 传）
 * @param opts.now 当前时间戳（测过期码）
 */
export async function loadEntitlement(
  app: unknown,
  opts: { patron?: boolean; now?: number } = {},
): Promise<WorkbenchEntitlement> {
  const a = (app ?? {}) as AppLike;
  const now = opts.now ?? Date.now();
  const cfgDir = configDirOf(a);
  const [r, v, b, s] = await Promise.all([
    readPluginData(a, 'bz-reader', cfgDir).catch(() => undefined),
    readPluginData(a, 'bz-review', cfgDir).catch(() => undefined),
    readPluginData(a, 'bz-bill', cfgDir).catch(() => undefined),
    readPluginData(a, 'bz-sync', cfgDir).catch(() => undefined),
  ]);
  return mergeEntitlement(
    {
      reader: readerTierOf(r, now),
      review: reviewTierOf(v, now),
      bill: billTierOf(b, now),
      sync: syncTierOf(s, now),
    },
    opts.patron === true,
  );
}