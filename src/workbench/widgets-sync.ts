/* ============================================================
 * bz home · 工作台 · bz-sync（同步）域小组件
 * 5 张卡：同步总览 / 待处理冲突 / 设备在线 / 最近同步记录 / 数据占用
 * 交互一律走 ctx.svc.act('sync', action, payload)，不直接写快照。
 * 空态 / 加载态 / 带锁态：带锁由上层按 entitlement 拦截；本组件负责
 * missing / empty / error 三种诚实空态。
 * ============================================================ */
import { t } from '../i18n';
import { setHtml } from '../ui/dom';
import type {
  SyncSnap,
  WidgetContext,
  WidgetSettingDef,
  WorkbenchWidgetDef,
} from './types';

/* ---------------- 小工具 ---------------- */

const pad2 = (n: number): string => String(n).padStart(2, '0');

function whenLabel(at: number | null, now: number): string {
  if (!at || !Number.isFinite(at)) return t('未同步过');
  const d = new Date(at);
  const n = new Date(now);
  const sameDay = d.toDateString() === n.toDateString();
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  if (sameDay) return hm;
  const sameYear = d.getFullYear() === n.getFullYear();
  const md = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  return sameYear ? md : `${d.getFullYear()}-${md}`;
}

function fmtBytes(bytes: number): string {
  const v = Number(bytes) || 0;
  if (v <= 0) return '—';
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`;
  if (v < 1024 * 1024 * 1024) return `${(v / 1024 / 1024).toFixed(1)} MB`;
  return `${(v / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function statusLabel(s: SyncSnap): string {
  if (s.syncing) return t('同步中');
  if (s.paused) return t('已暂停');
  return s.online ? t('在线') : t('离线');
}

function statusTone(s: SyncSnap): 'ok' | 'warn' | 'muted' {
  if (s.syncing) return 'ok';
  if (s.paused) return 'muted';
  return s.online ? 'ok' : 'warn';
}

function act(ctx: WidgetContext, action: string, payload?: Record<string, unknown>): void {
  const call = payload === undefined
    ? ctx.svc.act('sync', action)
    : ctx.svc.act('sync', action, payload);
  void call.then((res) => {
    ctx.svc.toast(res.message ?? (res.ok ? t('已完成') : t('操作失败')));
  });
}

function mountState(ctx: WidgetContext, snap: SyncSnap): void {
  const title = snap.status === 'missing' ? t('bz sync 未启用')
    : snap.status === 'error' ? t('读取失败')
      : t('还没有同步记录');
  const sub = snap.message ?? (
    snap.status === 'missing' ? t('安装并启用 bz-sync 后显示同步概览')
      : snap.status === 'error' ? t('同步数据解析出错')
        : t('首次同步后这里会显示最近记录')
  );
  ctx.el.empty();
  const box = ctx.el.createDiv('bzhm-wb-state');
  box.createDiv('bzhm-wb-state-t').setText(title);
  box.createDiv('bzhm-wb-state-s').setText(sub);
  if (snap.status !== 'missing') {
    const btn = box.createEl('button', { cls: 'bzhm-wb-sync-mini-btn bzhm-wb-state-cta', text: t('打开同步中心') });
    btn.addEventListener('click', () => act(ctx, 'open-center'));
  }
}

/* ---------------- 1. 同步总览 ---------------- */

function mountOverview(ctx: WidgetContext): void {
  const s = ctx.data.sync;
  const now = ctx.data.loadedAt || Date.now();
  const tierText = s.license.tier === 'patron' ? 'Patron' : s.license.tier === 'pro' ? 'Pro' : t('免费版');
  const progress = s.progress && s.progress.total > 0
    ? Math.min(100, Math.round((s.progress.done / s.progress.total) * 100))
    : null;
  setHtml(ctx.el, `
    <div class="bzhm-wb-sync-ov">
      <div class="bzhm-wb-sync-ov-top">
        <span class="bzhm-wb-sync-chip is-${statusTone(s)}">${ctx.esc(statusLabel(s))}</span>
        <span class="bzhm-wb-sync-tier">${ctx.esc(tierText)}</span>
      </div>
      <div class="bzhm-wb-sync-ov-meta">
        <div><div class="bzhm-wb-sync-ov-num">${ctx.esc(whenLabel(s.lastSyncAt, now))}</div><div class="bzhm-wb-sync-ov-sub">${t('上次同步')}</div></div>
        <div><div class="bzhm-wb-sync-ov-num">${s.conflicts.count}</div><div class="bzhm-wb-sync-ov-sub">${t('待处理冲突')}</div></div>
      </div>
      ${progress !== null ? `<div class="bzhm-wb-sync-ov-prog"><div class="bzhm-wb-sync-ov-prog-bar" style="width:${progress}%"></div></div>` : ''}
      <div class="bzhm-wb-sync-ov-cta">
        <button type="button" class="bzhm-wb-sync-mini-btn" data-act="sync-now">${t('立即同步')}</button>
        ${s.paused ? `<button type="button" class="bzhm-wb-sync-mini-btn" data-act="resume">${t('恢复同步')}</button>` : ''}
        <button type="button" class="bzhm-wb-sync-mini-btn" data-act="open-center">${t('打开同步中心')}</button>
      </div>
    </div>`);
  ctx.el.addEventListener('click', (e: Event) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    act(ctx, el.dataset.act ?? 'open-center');
  });
}

/* ---------------- 2. 待处理冲突 ---------------- */

function mountConflicts(ctx: WidgetContext): void {
  const s = ctx.data.sync;
  const count = s.conflicts.count;
  if (count <= 0) {
    setHtml(ctx.el, `
      <div class="bzhm-wb-sync-empty">
        <div class="bzhm-wb-sync-empty-t">${t('没有待处理冲突')}</div>
        <div class="bzhm-wb-sync-empty-s">${t('两端改动一致时不会出现冲突')}</div>
      </div>`);
    return;
  }
  setHtml(ctx.el, `
    <div class="bzhm-wb-sync-conf">
      <div class="bzhm-wb-sync-conf-num">${count}</div>
      <div class="bzhm-wb-sync-conf-t">${t('个冲突待处理')}</div>
      <button type="button" class="bzhm-wb-sync-mini-btn" data-act="open-conflicts">${t('查看冲突')}</button>
    </div>`);
  ctx.el.addEventListener('click', (e: Event) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    act(ctx, el.dataset.act ?? 'open-conflicts');
  });
}

/* ---------------- 3. 设备在线 ---------------- */

function mountDevices(ctx: WidgetContext): void {
  const s = ctx.data.sync;
  const names = s.devices.names ?? [];
  const rows = names.length
    ? names.map((n) => `<li class="bzhm-wb-sync-dev-row"><span class="bzhm-wb-sync-dev-dot"></span><span>${ctx.esc(n)}</span></li>`).join('')
    : '';
  setHtml(ctx.el, `
    <div class="bzhm-wb-sync-dev">
      <div class="bzhm-wb-sync-dev-top">
        <span class="bzhm-wb-sync-dev-online">${s.devices.online}</span>
        <span class="bzhm-wb-sync-dev-total">/ ${s.devices.total} ${t('台设备')}</span>
      </div>
      ${rows ? `<ul class="bzhm-wb-sync-dev-list">${rows}</ul>` : `<div class="bzhm-wb-sync-empty-s">${t('暂无设备明细')}</div>`}
    </div>`);
}

/* ---------------- 4. 最近同步记录 ---------------- */

function mountRecords(ctx: WidgetContext): void {
  const s = ctx.data.sync;
  const now = ctx.data.loadedAt || Date.now();
  if (!s.recent.length) {
    setHtml(ctx.el, `
      <div class="bzhm-wb-sync-empty">
        <div class="bzhm-wb-sync-empty-t">${t('暂无同步记录')}</div>
        <div class="bzhm-wb-sync-empty-s">${t('首次同步后这里会列出最近几次记录')}</div>
      </div>`);
    return;
  }
  const rows = s.recent.map((r) => `
    <li class="bzhm-wb-sync-rec-row">
      <span class="bzhm-wb-sync-rec-dot ${r.ok ? 'is-ok' : 'is-bad'}"></span>
      <span class="bzhm-wb-sync-rec-time">${ctx.esc(whenLabel(r.at, now))}</span>
      <span class="bzhm-wb-sync-rec-files">${r.files} ${t('个文件')}</span>
      ${r.bytes ? `<span class="bzhm-wb-sync-rec-bytes">${ctx.esc(fmtBytes(r.bytes))}</span>` : ''}
    </li>`).join('');
  setHtml(ctx.el, `<ul class="bzhm-wb-sync-rec-list">${rows}</ul>`);
}

/* ---------------- 5. 数据占用 ---------------- */

function mountStorage(ctx: WidgetContext): void {
  const s = ctx.data.sync;
  setHtml(ctx.el, `
    <div class="bzhm-wb-sync-storage">
      <div class="bzhm-wb-sync-storage-num">${ctx.esc(fmtBytes(s.storage.bytes))}</div>
      <div class="bzhm-wb-sync-storage-row">
        <span>${t('版本历史')} ${s.storage.versions}</span>
        <span>${t('备份')} ${s.storage.backups}</span>
      </div>
      <button type="button" class="bzhm-wb-sync-mini-btn" data-act="open-versions">${t('查看版本')}</button>
    </div>`);
  ctx.el.addEventListener('click', (e: Event) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    act(ctx, el.dataset.act ?? 'open-versions');
  });
}

/* ---------------- 定义 ---------------- */

function def(
  id: string,
  name: string,
  desc: string,
  w: number,
  h: number,
  minW: number,
  minH: number,
  inner: (ctx: WidgetContext) => void,
  settings?: WidgetSettingDef[],
): WorkbenchWidgetDef {
  return {
    id,
    domain: 'sync',
    name,
    desc,
    w,
    h,
    minW,
    minH,
    settings,
    mount: (ctx: WidgetContext) => {
      if (ctx.data.sync.status !== 'ok') {
        mountState(ctx, ctx.data.sync);
        return;
      }
      inner(ctx);
    },
  };
}

export const SYNC_WIDGETS: WorkbenchWidgetDef[] = [
  def('sync-overview', '同步总览', '在线状态、上次同步、冲突数与同步进度', 6, 2, 4, 2, mountOverview),
  def('sync-conflicts', '待处理冲突', '两端改动冲突，需要手动取舍', 4, 3, 4, 3, mountConflicts),
  def('sync-devices', '设备在线', '已接入设备与在线情况', 4, 3, 4, 3, mountDevices),
  def('sync-records', '最近同步记录', '最近几次同步的时间、文件数与体积', 4, 3, 4, 3, mountRecords),
  def('sync-storage', '数据占用', '同步数据体积、版本历史与备份份数', 3, 2, 3, 2, mountStorage),
];
