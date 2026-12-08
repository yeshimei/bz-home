/* ============================================================
 * bz home · 关于 / 支持作者 / 更新日志
 *
 * 三个界面共用一套纸感令牌（.bzhm-mdl-layer），结构与 bz / bz Reader
 * 的同名弹窗对齐：关于条 → 支持作者（赞赏码 + 名单）→ 更新日志（左侧
 * 版本栏 + 右侧正文）。弹窗挂在 body 上，不继承面板尺寸。
 * ============================================================ */
import { App, requestUrl } from 'obsidian';
import { brandHtml, iconHtml } from './panel';
import { REWARD_CODE } from './reward-code';
import type { ActivationRecord } from './activation';

export const REPO_URL = 'https://github.com/yeshimei/bz-home';
export const VIDEO_URL = 'https://www.bilibili.com/video/BV1tK4E6KE1B';
export const SPONSOR_URL = 'https://wzyp.cn/shop/IFCEI5I3';

const PATRONS_URLS = [
  'https://raw.githubusercontent.com/yeshimei/bz/master/docs/patrons.json',
  'https://gitee.com/ntbl/bz/raw/master/docs/patrons.json',
];

/* ---------------- 通用 ---------------- */

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openExternal(url: string): void {
  window.open(url, '_blank', 'noopener');
}

function svg(path: string, size = 14): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

const IC = {
  close: '<path d="M5 5l10 10M15 5L5 15"/>',
  github: '<path d="M10 2.9a7.1 7.1 0 0 0-2.24 13.84c.35.06.48-.15.48-.34v-1.2c-1.97.43-2.39-.95-2.39-.95-.32-.82-.79-1.04-.79-1.04-.65-.44.05-.43.05-.43.72.05 1.1.74 1.1.74.64 1.1 1.68.78 2.09.6.06-.47.25-.78.45-.96-1.57-.18-3.22-.79-3.22-3.5 0-.78.28-1.41.74-1.91-.08-.18-.32-.9.07-1.88 0 0 .6-.19 1.96.73a6.8 6.8 0 0 1 3.6 0c1.36-.92 1.96-.73 1.96-.73.39.98.15 1.7.07 1.88.46.5.74 1.13.74 1.91 0 2.72-1.66 3.32-3.24 3.5.26.22.49.66.49 1.33v1.98c0 .19.13.4.49.34A7.1 7.1 0 0 0 10 2.9Z"/>',
  video: '<rect x="3.2" y="4.6" width="13.6" height="10.8" rx="2.2"/><path d="M8.3 7.7l4.4 2.3-4.4 2.3Z"/>',
  heart: '<path d="M10 16.1S3.6 12.4 3.6 7.9A3.4 3.4 0 0 1 10 6a3.4 3.4 0 0 1 6.4 1.9c0 4.5-6.4 8.2-6.4 8.2Z"/>',
  shop: '<path d="M4 7h12l-1 9H5Z"/><path d="M7.2 7V5.2A2.8 2.8 0 0 1 10 2.5a2.8 2.8 0 0 1 2.8 2.7V7"/>',
  spark: '<path d="M10 3v3M10 14v3M3 10h3M14 10h3M5 5l2 2M13 13l2 2M15 5l-2 2M7 13l-2 2"/>',
  chevron: '<path d="M8 5l5 5-5 5"/>',
  check: '<path d="M4.2 10.4l3.6 3.6 8-8.4"/>',
};

function layerEl(cls: string): HTMLElement {
  const el = document.createElement('div');
  el.className = `bzhm-mdl-layer ${cls}`;
  return el;
}

function mountLayer(el: HTMLElement): void {
  document.body.appendChild(el);
}

/** 打开中的弹窗栈：Esc 只关最上面一层，避免支持作者一开就把关于一起关掉 */
const DIALOG_STACK: HTMLElement[] = [];

function pushDialog(layer: HTMLElement): void {
  DIALOG_STACK.push(layer);
}

function popDialog(layer: HTMLElement): void {
  const i = DIALOG_STACK.indexOf(layer);
  if (i >= 0) DIALOG_STACK.splice(i, 1);
}

function bindClose(layer: HTMLElement, close: () => void): void {
  layer.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null;
    if (t?.closest('[data-close]') || t === layer) close();
  });
}

function escKeyHandler(layer: HTMLElement, close: () => void): (e: KeyboardEvent) => void {
  return (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    while (DIALOG_STACK.length && !DIALOG_STACK[DIALOG_STACK.length - 1].isConnected) DIALOG_STACK.pop();
    if (DIALOG_STACK[DIALOG_STACK.length - 1] !== layer) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    close();
  };
}

/* ---------------- 关于 ---------------- */

export interface AboutOptions {
  version: string;
  activation?: ActivationRecord | null;
}

export function openAboutDialog(opts: AboutOptions): void {
  const layer = layerEl('bzhm-about-layer');
  const act = opts.activation;
  const badge = act
    ? `<span class="bzhm-about-badge${act.kind === 'patron' ? ' bzhm-about-badge--patron' : ''}">${act.kind === 'patron' ? '赞助人' : '内测版'}</span>`
    : '';
  layer.innerHTML = `
    <div class="bzhm-mdl-card bzhm-mdl-card--about" role="dialog" aria-modal="true" aria-label="关于 bz home">
      <div class="bzhm-mdl-head">
        <div class="bzhm-mdl-kicker"><span class="brandmark">${brandHtml(12)}</span> BZ HOME · ABOUT</div>
        <div class="bzhm-mdl-title">
          <h3>关于</h3>
          <button type="button" class="bzhm-mdl-x" data-close aria-label="关闭">${iconHtml('x', 15)}</button>
        </div>
      </div>
      <div class="bzhm-about-body bzhm-noscroll">
        <div class="bzhm-about-hero">
          <span class="bzhm-about-logo">${brandHtml(25)}</span>
          <div class="bzhm-about-id">
            <b>bz home</b>
            <span>v${esc(opts.version)} · 可停靠的入口面板</span>
          </div>
          ${badge}
        </div>
        <p class="bzhm-about-lead">本身不渲染任何域内容，只把读书、复习、记账和 Obsidian 命令收进一页入口。面板可以停靠到浮窗、侧栏、底栏、图标区、页眉等 11 种形态。</p>
        <div class="bzhm-about-grid">
          <button type="button" class="bzhm-about-cell" data-github>
            <span class="bzhm-about-cell-ic">${svg(IC.github, 16)}</span>
            <span><b>GitHub 仓库</b><span>源码、版本与反馈</span></span>
            <span class="bzhm-about-cell-go">${svg(IC.chevron, 12)}</span>
          </button>
          <button type="button" class="bzhm-about-cell" data-support>
            <span class="bzhm-about-cell-ic bzhm-about-cell-ic--heart">${svg(IC.heart, 16)}</span>
            <span><b>支持作者</b><span>赞赏码与支持者名单</span></span>
            <span class="bzhm-about-cell-go">${svg(IC.chevron, 12)}</span>
          </button>
          <button type="button" class="bzhm-about-cell" data-changelog>
            <span class="bzhm-about-cell-ic bzhm-about-cell-ic--spark">${svg(IC.spark, 16)}</span>
            <span><b>更新日志</b><span>按版本看新增、改进与修复</span></span>
            <span class="bzhm-about-cell-go">${svg(IC.chevron, 12)}</span>
          </button>
        </div>
        <div class="bzhm-about-facts">
          <span><i></i>11 种形态</span>
          <span><i></i>多副本独立停靠</span>
          <span><i></i>全局命令入口</span>
        </div>
      </div>
      <div class="bzhm-mdl-foot">
        <span>MIT · yeshimei</span>
        <button type="button" class="bzhm-mdl-btn" data-close>关闭</button>
      </div>
    </div>`;
  const close = (): void => {
    popDialog(layer);
    window.removeEventListener('keydown', onKey, true);
    layer.remove();
  };
  const onKey = escKeyHandler(layer, close);
  bindClose(layer, close);
  layer.querySelector('[data-github]')?.addEventListener('click', () => openExternal(REPO_URL));
  layer.querySelector('[data-support]')?.addEventListener('click', () => openSupportDialog());
  layer.querySelector('[data-changelog]')?.addEventListener('click', () => openChangelogDialog(opts.version));
  window.addEventListener('keydown', onKey, true);
  mountLayer(layer);
  pushDialog(layer);
  window.setTimeout(() => layer.querySelector<HTMLButtonElement>('[data-close]')?.focus(), 30);
}

/* ---------------- 支持作者 ---------------- */

interface Patron {
  name: string;
  amount: number | 'patron';
  date: string;
  message?: string;
}

const FALLBACK_PATRONS: Patron[] = [
  { name: 'love of wisdom', amount: 'patron', date: '2026-12-07' },
  { name: 'floraLin', amount: 'patron', date: '2026-12-07' },
  { name: '辰阳', amount: 'patron', date: '2026-12-07' },
  { name: 'awdsn', amount: 'patron', date: '2026-12-06' },
  { name: '泽康', amount: 'patron', date: '2026-12-04' },
  { name: 'bz-fans', amount: 'patron', date: '2026-12-03' },
  { name: 'simon', amount: 'patron', date: '2026-12-03' },
  { name: '20250112UIm', amount: 'patron', date: '2026-12-03' },
  { name: '住在地球的外星人', amount: 8.88, date: '2026-12-03' },
  { name: '想去银河系', amount: 'patron', date: '2026-12-02' },
  { name: 'i FLAGELDEGATH', amount: 'patron', date: '2026-12-02' },
  { name: '止', amount: 'patron', date: '2026-12-01' },
  { name: 'E', amount: 'patron', date: '2026-12-01' },
  { name: '匿名', amount: 'patron', date: '2026-11-30' },
  { name: '小透明', amount: 'patron', date: '2026-11-30' },
  { name: '莲花生', amount: 'patron', date: '2026-11-28' },
  { name: '雅涵君', amount: 'patron', date: '2026-11-28' },
  { name: '南瓜', amount: 'patron', date: '2026-11-28' },
  { name: 'lain', amount: 'patron', date: '2026-11-28' },
  { name: 'Nexus', amount: 'patron', date: '2026-11-27' },
  { name: '玄雀', amount: 'patron', date: '2026-11-27', message: '祝开发顺利，吉星亨通，机魂大悦' },
  { name: '上善若水', amount: 'patron', date: '2026-11-27' },
  { name: 'BackOnMonday', amount: 'patron', date: '2026-11-26' },
  { name: '繆', amount: 'patron', date: '2026-11-26' },
  { name: 'ph', amount: 'patron', date: '2026-11-25' },
  { name: '刘', amount: 'patron', date: '2026-11-25' },
  { name: '诗随雨堕', amount: 'patron', date: '2026-11-25' },
  { name: '这题有问题', amount: 'patron', date: '2026-11-23' },
  { name: 'ZhangLe（25109）', amount: 'patron', date: '2026-11-23' },
  { name: '此情可待成追忆', amount: 'patron', date: '2026-11-19' },
  { name: 'Cole', amount: 'patron', date: '2026-11-19' },
  { name: '道格', amount: 'patron', date: '2026-11-18' },
  { name: '安拎', amount: 12, date: '2026-11-17', message: '加油啊佬，我也要开发哈哈，希望佬在后面分享一下记录心得' },
  { name: '马飞飞', amount: 8, date: '2026-11-13', message: '支持作者大大' },
];

function patronRows(list: Patron[]): string {
  if (!list.length) return '<div class="bzhm-sup-empty">名单还没拉到，稍后再试。</div>';
  const total = list.length;
  const items = list.map((p, i) => {
    const amount = p.amount === 'patron' ? '赞助人' : `¥${Number(p.amount).toString()}`;
    const no = String(total - i).padStart(2, '0');
    return `<li class="bzhm-sup-item">
      <span class="bzhm-sup-no">${no}</span>
      <div class="bzhm-sup-who-col">
        <div class="bzhm-sup-who-row">
          <b class="bzhm-sup-who">${esc(p.name)}</b>
          <span class="bzhm-sup-meta">
            <span class="bzhm-sup-amt">${esc(amount)}</span>
            <time class="bzhm-sup-when">${esc(String(p.date || '').replace(/-/g, '.'))}</time>
          </span>
        </div>
        ${p.message ? `<p class="bzhm-sup-msg">${esc(p.message)}</p>` : ''}
      </div>
    </li>`;
  }).join('');
  return `<ol class="bzhm-sup-names">${items}</ol>`;
}

async function fetchPatrons(): Promise<Patron[]> {
  for (const url of PATRONS_URLS) {
    try {
      const res = await requestUrl({ url, throw: false });
      if (res.status >= 400) continue;
      const data = JSON.parse(res.text) as unknown;
      if (!Array.isArray(data)) continue;
      const list = data
        .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
        .map((p) => ({
          name: String(p.name ?? '').trim(),
          amount: p.amount === 'patron' ? 'patron' as const : Number(p.amount) || 0,
          date: String(p.date ?? ''),
          message: typeof p.message === 'string' ? p.message : '',
        }))
        .filter((p) => p.name);
      if (list.length) return list;
    } catch {
      /* 换下一条线路 */
    }
  }
  return [];
}

function readPatronsCache(): Patron[] {
  try {
    const raw = window.localStorage.getItem('bz-home:patrons:v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { list?: unknown };
    if (!Array.isArray(parsed.list)) return [];
    return parsed.list
      .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
      .map((p) => ({
        name: String(p.name ?? ''),
        amount: p.amount === 'patron' ? 'patron' as const : Number(p.amount) || 0,
        date: String(p.date ?? ''),
        message: typeof p.message === 'string' ? p.message : '',
      }))
      .filter((p) => p.name);
  } catch {
    return [];
  }
}

function patronCount(): number {
  return readPatronsCache().length;
}

export function openSupportDialog(): void {
  const layer = layerEl('bzhm-sup-layer');
  const cached = readPatronsCache();
  const initial = cached.length ? cached : FALLBACK_PATRONS;
  layer.innerHTML = `
    <div class="bzhm-sup-card" role="dialog" aria-modal="true" aria-label="支持作者">
      <button type="button" class="bzhm-sup-x" data-close aria-label="关闭">${svg(IC.close, 14)}</button>
      <header class="bzhm-sup-hd">
        <div class="bzhm-sup-kicker">支持作者</div>
        <p class="bzhm-sup-lead">插件、教程和维护都是一个人在做。用得顺手的话，扫码赞赏一杯咖啡；留名会出现在下面的名单里。</p>
      </header>
      <div class="bzhm-sup-code">
        <div class="bzhm-sup-code-box"><img src="${REWARD_CODE}" alt="微信赞赏码" draggable="false"></div>
        <p class="bzhm-sup-ways">扫码后用微信赞赏</p>
        <div class="bzhm-sup-exits">
          <button type="button" class="bzhm-sup-sponsor" data-shop>成为赞助人</button>
          <span class="bzhm-sup-exit-sep" aria-hidden="true">·</span>
          <button type="button" class="bzhm-sup-star" data-star>给个 Star</button>
        </div>
      </div>
      <div class="bzhm-sup-list">
        <div class="bzhm-sup-list-hd">
          <b>支持者名单</b>
          <span data-sup-count></span>
        </div>
        <div class="bzhm-sup-list-body bzhm-noscroll" data-sup-rows>${patronRows(initial)}</div>
      </div>
      <footer class="bzhm-sup-ft">
        <span class="bzhm-sup-note">谢谢每一位留名的人</span>
        <button type="button" class="bzhm-sup-done" data-close>知道了</button>
      </footer>
    </div>`;
  const close = (): void => {
    popDialog(layer);
    window.removeEventListener('keydown', onKey, true);
    layer.remove();
  };
  const onKey = escKeyHandler(layer, close);
  bindClose(layer, close);
  layer.querySelector('[data-shop]')?.addEventListener('click', () => openExternal(SPONSOR_URL));
  layer.querySelector('[data-star]')?.addEventListener('click', () => openExternal(REPO_URL));
  const countEl = layer.querySelector<HTMLElement>('[data-sup-count]');
  const rowsEl = layer.querySelector<HTMLElement>('[data-sup-rows]');
  const setCount = (n: number): void => {
    if (countEl) countEl.textContent = n ? String(n) : '';
  };
  setCount(initial.length);
  // 先读缓存，再后台刷新；失败就保留兜底名单，不阻塞弹窗。
  void (async () => {
    const list = await fetchPatrons();
    if (!layer.isConnected || !list.length) return;
    try {
      window.localStorage.setItem('bz-home:patrons:v1', JSON.stringify({ at: Date.now(), list }));
    } catch {
      /* 本地存储满了也不影响本次显示 */
    }
    if (rowsEl) rowsEl.innerHTML = patronRows(list);
    setCount(list.length);
  })();
  window.addEventListener('keydown', onKey, true);
  mountLayer(layer);
  pushDialog(layer);
}

/* ---------------- 更新日志 ---------------- */

interface NoteGroup {
  k: string;
  t: string;
}

interface Release {
  version: string;
  date: string;
  add?: NoteGroup[];
  imp?: NoteGroup[];
  fix?: NoteGroup[];
}

const RELEASES: Release[] = [
  {
    version: '0.1.0',
    date: '2026-12-08',
    add: [
      { k: '关于', t: '入口列第一行新增「关于」，支持作者与更新日志弹窗与 bz / bz Reader 同款。' },
      { k: '添加', t: '添加入口搜索接入 Obsidian 全部命令（与 Ctrl+P 同源），命令可直接加入入口页。' },
      { k: '内测', t: '内测版需要先在命令面板执行「输入内测码」完成激活，激活后才注册入口与视图。' },
    ],
    imp: [
      { k: '图标区', t: 'ribbon 去掉外描边，图标、点击区和字号与 Obsidian 原生功能区一致。' },
      { k: '页眉', t: '页眉图标接入拖动停靠，可直接拖到其它落点；状态栏同步原生尺寸。' },
      { k: '设置', t: '「添加入口」移到入口列表上方，打开就能看到，不用滚到底部。' },
    ],
  },
  {
    version: '0.0.9',
    date: '2026-12-07',
    add: [
      { k: '时间线', t: '新增 7 / 30 / 90 天时间线，记录打开过的入口。' },
    ],
    imp: [
      { k: '设置', t: '设置层改为原地更新，切换页签不再整窗重建。' },
      { k: '拖拽', t: '缩略形态加入首次拖动引导，成功停靠后自动收起。' },
    ],
    fix: [
      { k: '停靠', t: '修复标签页拖回侧栏时偶发空视图。' },
    ],
  },
  {
    version: '0.0.8',
    date: '2026-12-05',
    add: [
      { k: '形态', t: '11 种形态全部落地：浮窗、左右栏、标签页、底栏、灵动岛、贴边、图标区、状态栏、页眉。' },
      { k: '副本', t: '支持多副本，每份副本独立保存形态、入口显隐与浮窗位置。' },
    ],
    imp: [
      { k: '入口', t: '入口行统一为彩点 + 域色图标 + 名称 + 行尾灰字。' },
    ],
  },
];

const GROUP_META: Array<{ key: 'add' | 'imp' | 'fix'; label: string; cls: string }> = [
  { key: 'add', label: '新增', cls: 'add' },
  { key: 'imp', label: '改进', cls: 'imp' },
  { key: 'fix', label: '修复', cls: 'fix' },
];

function releaseCount(r: Release): number {
  return (r.add?.length || 0) + (r.imp?.length || 0) + (r.fix?.length || 0);
}

function releaseBody(r: Release): string {
  const groups = GROUP_META.map((g) => {
    const notes = r[g.key] || [];
    if (!notes.length) return '';
    return `<section class="bzhm-chgn-grp">
      <h4 class="bzhm-chgn-grp-hd"><i class="bzhm-chgn-g-${g.cls}"></i>${g.label}<span class="bzhm-chgn-grp-cnt">${notes.length}</span></h4>
      ${notes.map((n) => `<div class="bzhm-chgn-row"><span class="bzhm-chgn-k">${esc(n.k)}</span><span class="bzhm-chgn-t">${esc(n.t)}</span></div>`).join('')}
    </section>`;
  }).join('');
  return groups || '<div class="bzhm-chgn-empty">这个版本没有记录。</div>';
}

export function openChangelogDialog(version?: string): void {
  let active = Math.max(0, RELEASES.findIndex((r) => r.version === version));
  if (active < 0) active = 0;
  const layer = layerEl('bzhm-chgn-layer');
  layer.innerHTML = `
    <div class="bzhm-chgn-card" role="dialog" aria-modal="true" aria-label="更新日志">
      <aside class="bzhm-chgn-rail">
        <div class="bzhm-chgn-rail-hd"><span class="brandmark">${brandHtml(12)}</span><b>更新日志</b></div>
        <div class="bzhm-chgn-vers bzhm-noscroll" data-chgn-list>
          ${RELEASES.map((r, i) => `<button type="button" class="bzhm-chgn-v${i === active ? ' is-on' : ''}" data-chgn-index="${i}">
            <span class="v">v${esc(r.version)}</span>
            <span class="d">${esc(r.date.replace(/-/g, '.'))}</span>
            <span class="n">${releaseCount(r)}</span>
          </button>`).join('')}
        </div>
        <div class="bzhm-chgn-rail-ft">bz home · ${RELEASES.length} 个版本</div>
      </aside>
      <div class="bzhm-chgn-main">
        <button type="button" class="bzhm-chgn-close" data-close aria-label="关闭">${svg(IC.close, 14)}</button>
        <div class="bzhm-chgn-hd" data-chgn-head></div>
        <div class="bzhm-chgn-body bzhm-noscroll" data-chgn-body></div>
        <div class="bzhm-chgn-ft">
          <button type="button" class="bzhm-chgn-link" data-github aria-label="GitHub 仓库" title="GitHub 仓库">${svg(IC.github, 15)}</button>
          <button type="button" class="bzhm-chgn-link" data-video aria-label="视频教程" title="视频教程">${svg(IC.video, 15)}</button>
          <button type="button" class="bzhm-chgn-support" data-support>${svg(IC.heart, 14)}支持作者<span class="bzhm-chgn-count" data-chgn-count></span></button>
        </div>
      </div>
    </div>`;
  const head = layer.querySelector<HTMLElement>('[data-chgn-head]');
  const body = layer.querySelector<HTMLElement>('[data-chgn-body]');
  const list = layer.querySelector<HTMLElement>('[data-chgn-list]');
  const render = (index: number): void => {
    active = index;
    const r = RELEASES[index];
    if (!r) return;
    if (head) {
      head.innerHTML = `<div class="bzhm-chgn-eyebrow">RELEASE NOTES</div>
        <h3 class="bzhm-chgn-ver">v${esc(r.version)}<small>${index === 0 ? '当前' : esc(r.date.replace(/-/g, '.'))}</small></h3>
        <div class="bzhm-chgn-meta"><span>${esc(r.date.replace(/-/g, '.'))}</span><i class="bzhm-chgn-sep"></i><span>${releaseCount(r)} 条</span><i class="bzhm-chgn-sep"></i><span>bz home</span></div>`;
    }
    if (body) {
      body.innerHTML = releaseBody(r);
      body.scrollTop = 0;
    }
    list?.querySelectorAll<HTMLElement>('[data-chgn-index]').forEach((el) => {
      el.classList.toggle('is-on', Number(el.dataset.chgnIndex) === index);
    });
  };
  const close = (): void => {
    popDialog(layer);
    window.removeEventListener('keydown', onKey, true);
    layer.remove();
  };
  const onKey = escKeyHandler(layer, close);
  bindClose(layer, close);
  list?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-chgn-index]');
    if (!btn) return;
    render(Number(btn.dataset.chgnIndex || 0));
  });
  layer.querySelector('[data-github]')?.addEventListener('click', () => openExternal(REPO_URL));
  layer.querySelector('[data-video]')?.addEventListener('click', () => openExternal(VIDEO_URL));
  layer.querySelector('[data-support]')?.addEventListener('click', () => openSupportDialog());
  const countEl = layer.querySelector<HTMLElement>('[data-chgn-count]');
  if (countEl) {
    const n = patronCount() || FALLBACK_PATRONS.length;
    countEl.textContent = n > 99 ? '99+' : String(n);
  }
  render(active);
  window.addEventListener('keydown', onKey, true);
  mountLayer(layer);
  pushDialog(layer);
}
