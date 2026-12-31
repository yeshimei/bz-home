/* ============================================================
 * bz home · 工作台 · bz-sync（同步）域 provider
 *
 * 只读契约（与契约第 5 节对齐，不写数据、不编造字段）：
 *  - 插件未安装 / 未启用 / syncApi 门面缺失或版本旧 → status 'missing'
 *  - 门面在、但没有可展示的同步数据 → status 'empty'
 *  - snapshot() 返回 ok:false / 解析坏 → status 'error' + message
 *  - 读取过程抛错 → 独立 try/catch 收拢成 error，不拖垮其它域
 *
 * 数据源只走 syncApi（snapshot() 等）；没有 syncApi 时安全降级成 missing。
 * ============================================================ */
import { invokeDomainApi, syncLink, type SyncLinkApi } from './links';
import type {
  ActionResult,
  ProviderDeps,
  SourceStatus,
  SyncRecord,
  SyncSnap,
} from './types';

/* ---------------- 基础归一化 ---------------- */

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const bool = (v: unknown): boolean => v === true;

function validStatus(v: unknown): SourceStatus | null {
  return v === 'ok' || v === 'empty' || v === 'missing' || v === 'error' ? v : null;
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/* ---------------- 空快照 ---------------- */

export function emptySyncSnap(status: SourceStatus = 'empty', message?: string): SyncSnap {
  return {
    status,
    message,
    loadedAt: 0,
    paused: false,
    syncing: false,
    online: false,
    lastSyncAt: null,
    devices: { total: 0, online: 0 },
    conflicts: { count: 0 },
    recent: [],
    storage: { bytes: 0, versions: 0, backups: 0 },
    license: { tier: 'free', status: '' },
  };
}

/* ---------------- 快照映射（宽松收口，缺字段给零值） ---------------- */

function recordsOf(raw: unknown): SyncRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: SyncRecord[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    const at = num(rec.at);
    if (at <= 0) continue;
    out.push({
      at,
      ok: bool(rec.ok),
      files: num(rec.files),
      ...(num(rec.bytes) > 0 ? { bytes: num(rec.bytes) } : {}),
    });
    if (out.length >= 5) break;
  }
  return out;
}

function snapOf(data: unknown, loadedAt: number): SyncSnap {
  const d = asRecord(data);
  const devices = asRecord(d.devices);
  const conflicts = asRecord(d.conflicts);
  const storage = asRecord(d.storage);
  const license = asRecord(d.license);
  const progressRaw = asRecord(d.progress);
  const progress = num(progressRaw.total) > 0
    ? { done: num(progressRaw.done), total: num(progressRaw.total) }
    : undefined;
  const namesRaw = Array.isArray(devices.names) ? devices.names.map((n) => str(n)).filter(Boolean) : [];
  const tier = license.tier === 'pro' || license.tier === 'patron' ? license.tier : 'free';
  return {
    status: 'ok',
    loadedAt,
    paused: bool(d.paused),
    syncing: bool(d.syncing),
    online: bool(d.online),
    lastSyncAt: num(d.lastSyncAt) > 0 ? num(d.lastSyncAt) : null,
    devices: {
      total: num(devices.total),
      online: num(devices.online),
      ...(namesRaw.length ? { names: namesRaw.slice(0, 6) } : {}),
    },
    conflicts: { count: num(conflicts.count) },
    ...(progress ? { progress } : {}),
    recent: recordsOf(d.recent),
    storage: {
      bytes: num(storage.bytes),
      versions: num(storage.versions),
      backups: num(storage.backups),
    },
    license: { tier, status: str(license.status) },
  };
}

/* ---------------- 读取 ---------------- */

export async function loadSync(deps: ProviderDeps): Promise<SyncSnap> {
  const now = deps.now ? deps.now() : Date.now();
  const api = syncLink(deps.app);
  if (!api) return emptySyncSnap('missing', 'bz sync 未启用');
  if (typeof api.snapshot !== 'function') return emptySyncSnap('missing', 'bz sync 版本过旧');

  try {
    const res = await api.snapshot();
    if (!res || res.ok !== true) {
      return emptySyncSnap('error', str(res?.message) || '同步状态读取失败');
    }
    const base = snapOf(res.data, num((res.data as Record<string, unknown> | undefined)?.loadedAt) || now);
    const status = validStatus(asRecord(res.data).status) ?? base.status;
    if (status === 'missing') return { ...base, status: 'missing', message: 'bz sync 未启用' };
    if (status === 'error') return { ...base, status: 'error', message: str(asRecord(res.data).message) || '同步数据解析出错' };
    if (status === 'empty') return { ...base, status: 'empty' };
    return { ...base, status: 'ok' };
  } catch (e: unknown) {
    const message = e instanceof Error && e.message ? e.message : '同步状态读取失败';
    return emptySyncSnap('error', message);
  }
}

/* ---------------- 动作 ---------------- */

/** 动作 → syncApi 方法；命令 id 与契约第 4 节命令清单同源 */
const ACTION_METHOD: Record<string, keyof SyncLinkApi> = {
  'open-center': 'openCenter',
  'open': 'openCenter',
  'sync-now': 'syncNow',
  pause: 'pause',
  resume: 'resume',
  'open-conflicts': 'openConflicts',
  'open-versions': 'openVersions',
  'open-settings': 'openSettings',
  'open-patrons': 'openPatrons',
  'open-changelog': 'openChangelog',
  'backup-now': 'backupNow',
};

const ACTION_COMMAND: Record<string, string> = {
  'open-center': 'bz-sync:open-center',
  'open': 'bz-sync:open-center',
  'sync-now': 'bz-sync:sync-now',
  pause: 'bz-sync:pause',
  resume: 'bz-sync:resume',
  'open-conflicts': 'bz-sync:open-conflicts',
  'open-versions': 'bz-sync:open-versions',
  'open-settings': 'bz-sync:open-settings',
  'open-patrons': 'bz-sync:open-patrons',
  'open-changelog': 'bz-sync:open-changelog',
  'backup-now': 'bz-sync:backup-now',
};

function toResult(res: { ok: boolean; message?: string; data?: unknown } | null | undefined, fallback: string): ActionResult {
  if (!res) return { ok: false, message: fallback };
  return {
    ok: res.ok === true,
    ...(str(res.message) ? { message: str(res.message) } : {}),
    ...(res.data !== undefined ? { data: res.data } : {}),
  };
}

export async function actSync(
  deps: ProviderDeps,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<ActionResult> {
  const api = syncLink(deps.app);
  const runCommand = (id: string): boolean => (deps.runCommand ? deps.runCommand(id) : false);

  /* 专用动作：优先走 syncApi 方法，缺方法时回落命令 */
  if (action === 'resolve-conflict') {
    const id = str(payload.id);
    const choiceRaw = str(payload.choice);
    const choice: 'local' | 'remote' | 'merge' = choiceRaw === 'local' || choiceRaw === 'remote' || choiceRaw === 'merge' ? choiceRaw : 'merge';
    if (!id) return { ok: false, message: '缺少冲突编号' };
    if (api && typeof api.resolveConflict === 'function') {
      return toResult(await api.resolveConflict(id, choice), '请启用新版 bz sync 后处理冲突');
    }
    return { ok: false, message: '请启用新版 bz sync 后处理冲突' };
  }
  if (action === 'unpair-device') {
    const id = str(payload.id);
    if (!id) return { ok: false, message: '缺少设备编号' };
    if (api && typeof api.unpairDevice === 'function') {
      return toResult(await api.unpairDevice(id), '请启用新版 bz sync 后解绑设备');
    }
    return { ok: false, message: '请启用新版 bz sync 后解绑设备' };
  }

  const methodKey = ACTION_METHOD[action];
  if (methodKey && api) {
    const fn = api[methodKey];
    if (typeof fn === 'function') {
      const fnTyped = fn as (arg?: unknown) => Promise<{ ok: boolean; message?: string; data?: unknown }>;
      const arg = action === 'open-versions' ? str(payload.path) || undefined : undefined;
      return toResult(await fnTyped(arg), '动作执行失败');
    }
  }

  const command = ACTION_COMMAND[action];
  if (command && runCommand(command)) return { ok: true };

  /* 未知动作：走通用 invoke 门面；门面也没有就诚实返回未知 */
  const surface = api && typeof api.invoke === 'function' ? api : null;
  const res = await invokeDomainApi(surface, action, payload);
  return res ?? { ok: false, message: '未知动作' };
}
