/* ============================================================
 * bz home · 工作台 · bz Reader（读书）域小组件
 *
 * 数据只读 ctx.data.reader（provider-reader 落盘快照）；动作走
 * ctx.svc.act('reader', …)。缺 / 错 / 空状态一律诚实降级，不显示假数字。
 * 视觉对齐原型 widgets-reader.js，类名前缀 .bzhm-wb-reader-，样式在 widgets-reader.css。
 * ============================================================ */
import { setHtml } from '../ui/dom';
import { locale, t as tr } from '../i18n';
import type { ReaderBook, ReaderSnap, WidgetContext, WorkbenchWidgetDef } from './types';

/* ---------------- 图标（20×20，stroke currentColor，1.5 细线） ---------------- */

const ICONS: Record<string, string> = {
  prev: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 5.5 8 10l4.5 4.5"/></svg>',
  next: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 5.5 12 10l-4.5 4.5"/></svg>',
  play: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5.5 14 10l-7 4.5V5.5Z"/></svg>',
  pause: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5.5v9M13 5.5v9"/></svg>',
  speaker: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8v4h3l3.5 3.5v-11L7 8H4Z"/><path d="M13.5 7.5a3.5 3.5 0 0 1 0 5"/></svg>',
  flame: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16.5c-2.5 0-4-1.7-4-3.9 0-2.4 1.7-3.8 4-7.4 2.3 3.6 4 5 4 7.4 0 2.2-1.5 3.9-4 3.9Z"/></svg>',
  search: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="5"/><path d="m13 13 3 3"/></svg>',
  copy: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="8" height="8" rx="2"/><path d="M12 8V5.5A1.5 1.5 0 0 0 10.5 4H5.5A1.5 1.5 0 0 0 4 5.5v5A1.5 1.5 0 0 0 5.5 12H8"/></svg>',
  clock: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="6"/><path d="M10 7v3l2 1.5"/></svg>',
  book: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H16v12H5.5A1.5 1.5 0 0 0 4 16.5v-12Z"/><path d="M4 16.5A1.5 1.5 0 0 1 5.5 15H16"/><path d="M8 6.5h5"/></svg>',
  books: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 4.5A1.5 1.5 0 0 1 5 3h3.5v12H5A1.5 1.5 0 0 1 3.5 13.5v-9Z"/><path d="M10.5 3H14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 14 15h-3.5V3Z"/></svg>',
  target: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="3"/><circle cx="10" cy="10" r="0.6" fill="currentColor"/></svg>',
};

function ic(name: string): string {
  return ICONS[name] ?? '';
}

/* ---------------- 通用渲染 ---------------- */

function snapOf(ctx: WidgetContext): ReaderSnap {
  return ctx.data.reader;
}

function stateBox(ctx: WidgetContext, title: string, sub?: string): void {
  const box = createDiv({ cls: 'bzhm-wb-state' });
  box.appendChild(createDiv({ cls: 'bzhm-wb-state-t', text: tr(title) }));
  if (sub) box.appendChild(createDiv({ cls: 'bzhm-wb-state-s', text: tr(sub) }));
  /* 空态带出路：书架为空时给一个去阅读器的入口 */
  if (title.includes('空') || title.includes('还没有')) {
    const btn = box.createEl('button', { cls: 'bzhm-wb-reader-btn bzhm-wb-reader-btn-primary bzhm-wb-reader-state-cta', text: tr('去阅读器') });
    btn.addEventListener('click', () => { ctx.svc.openEntry('reader'); });
  }
  ctx.el.replaceChildren(box);
}

/** 缺 / 错 / 空状态统一降级；返回 true 表示已渲染降级态，组件不必再画内容 */
function renderStatus(ctx: WidgetContext): boolean {
  const snap = snapOf(ctx);
  if (snap.status === 'missing') {
    stateBox(ctx, tr('bz Reader 未启用'), tr('安装并启用 bz Reader 后显示书架'));
    return true;
  }
  if (snap.status === 'error') {
    stateBox(ctx, tr('读取失败'), snap.message || tr('数据损坏'));
    return true;
  }
  if (snap.status === 'empty') {
    stateBox(ctx, tr('书架是空的'), snap.message || tr('还没有阅读记录'));
    return true;
  }
  return false;
}

async function act(ctx: WidgetContext, action: string, payload?: Record<string, unknown>) {
  const res = payload === undefined
    ? await ctx.svc.act('reader', action)
    : await ctx.svc.act('reader', action, payload);
  if (!res.ok && res.message) ctx.svc.toast(res.message);
  return res;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 检索关键词高亮：先转义再包 <mark> */
function highlight(text: string, query: string, esc: (s: unknown) => string): string {
  const safe = esc(text);
  if (!query) return safe;
  return safe.replace(new RegExp(escapeRegExp(query), 'ig'), (m) => `<mark>${m}</mark>`);
}

function closestAction(ev: Event): Element | null {
  const target = ev.target as Element | null;
  return target?.closest('[data-action]') ?? null;
}

/** 封面图加载失败（封面缓存被清 / 同步冲突 / 路径失效）→ 撤掉图，回退成书名色块 */
function bindCoverFallback(root: HTMLElement): void {
  for (const img of Array.from(root.querySelectorAll<HTMLImageElement>('img.bzhm-wb-reader-cover-img'))) {
    img.addEventListener('error', () => {
      const host = img.closest('.has-cover');
      img.remove();
      host?.classList.remove('has-cover');
    });
  }
}

/* ---------------- 设置读取与排序 ---------------- */

function settingStr(ctx: WidgetContext, key: string, fallback: string): string {
  const v = ctx.settings[key];
  return typeof v === 'string' && v ? v : fallback;
}


/** 书架排序：最近在读（默认）/ 进度从高到低 / 书名 */
function sortBooks(books: readonly ReaderBook[], sort: string): ReaderBook[] {
  const copy = [...books];
  if (sort === 'progress') copy.sort((a, b) => b.progress - a.progress);
  else if (sort === 'name') copy.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'));
  else copy.sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0));
  return copy;
}

/** 累计分钟 → 简短读数：不足 1 小时显示分，否则显示小时 */
function formatMinutes(total: number): string {
  if (total < 60) return `${total}`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m > 0 ? `${h}h${m}m` : `${h}h`;
}

/* ---------------- 1. 继续阅读 ---------------- */

function relTime(ts: number | undefined, nowMs: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date(nowMs || Date.now());
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const dk = (x: Date): string => `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`;
  if (dk(d) === dk(now)) return locale() === 'en' ? `Today ${hm}` : `今天 ${hm}`;
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dk(d) === dk(y)) return locale() === 'en' ? `Yesterday ${hm}` : `昨天 ${hm}`;
  return locale() === 'en' ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getMonth() + 1}月${d.getDate()}日`;
}

function mountContinue(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const book = snap.book;
  if (!book) {
    stateBox(ctx, tr('书架是空的'));
    return;
  }

  const coverColor = book.color ?? 'var(--wb-c-reader)';
  const cover = book.cover ?? '';
  const progress = Math.round(book.progress);
  const today = book.minutesToday ?? snap.minutesToday;
  const last = relTime(book.lastReadAt, ctx.data.loadedAt);
  const chapterRaw = (book.chapter || '').trim();
  const chapter = !chapterRaw
    ? ''
    : /^第.+章$/.test(chapterRaw)
      ? chapterRaw
      : /^\d+$/.test(chapterRaw)
        ? `第 ${chapterRaw} 章`
        : chapterRaw;

  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack bzhm-wb-reader-continue bzhm-wb-reader-click';
  root.dataset.action = 'open';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-row">` +
      `<div class="bzhm-wb-reader-cover${cover ? ' has-cover' : ''}" style="--cover:${coverColor}">` +
        (cover ? `<img class="bzhm-wb-reader-cover-img" src="${ctx.esc(cover)}" alt="" draggable="false">` : '') +
        `<span class="bzhm-wb-reader-cover-t">${ctx.esc(book.title)}</span>` +
        `<span class="bzhm-wb-reader-cover-p">${progress}%</span>` +
      `</div>` +
      `<div class="bzhm-wb-reader-main">` +
        `<div class="bzhm-wb-reader-title">${ctx.esc(book.title)}</div>` +
        `<div class="bzhm-wb-reader-sub">${ctx.esc([book.author || tr('未署名'), chapter].filter(Boolean).join(' · '))}</div>` +
        `<div class="bzhm-wb-reader-row">` +
          `<div class="bzhm-wb-reader-bar"><i style="width:${progress}%"></i></div>` +
          `<span class="bzhm-wb-reader-num-sm">${progress}%</span>` +
        `</div>` +
        `<div class="bzhm-wb-reader-sub bzhm-wb-reader-continue-meta">${ctx.esc(tr('今日已读 {n} 分钟', { n: today }))}${last ? ` · ${ctx.esc(tr('{time} 打开', { time: last }))}` : ''}</div>` +
      `</div>` +
    `</div>` +
    `<div class="bzhm-wb-reader-row bzhm-wb-reader-actions">` +
      `<button class="bzhm-wb-reader-btn bzhm-wb-reader-btn-primary" data-action="open">${ctx.esc(tr('接着读'))} <i>→</i></button>` +
    `</div>`,
  );

  root.addEventListener('click', (ev) => {
    const btn = closestAction(ev) ?? root;
    const action = btn.getAttribute('data-action');
    if (action === 'open') {
      void act(ctx, 'open-book', { id: book.id }).then((res) => {
        if (res.ok) ctx.svc.openEntry('reader');
      });
    }
  });
  ctx.el.replaceChildren(root);
  bindCoverFallback(root);
}

/* ---------------- 2. 今日阅读 ---------------- */

function mountGoal(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const minutes = snap.minutesToday;
  const goal = snap.goalMin;
  const left = Math.max(0, goal - minutes);
  const done = goal > 0 && minutes >= goal;
  const ratio = goal > 0 ? Math.min(1, minutes / goal) : 0;
  const C = 2 * Math.PI * 26;

  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack bzhm-wb-reader-goal';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-row">` +
      `<div class="bzhm-wb-reader-ring">` +
        `<svg viewBox="0 0 64 64" width="64" height="64">` +
          `<circle cx="32" cy="32" r="26" fill="none" stroke="var(--wb-line2)" stroke-width="5"/>` +
          `<circle cx="32" cy="32" r="26" fill="none" stroke="var(--wb-c-reader)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - ratio)).toFixed(2)}" transform="rotate(-90 32 32)"/>` +
        `</svg>` +
        `<div class="bzhm-wb-reader-ring-num">` +
          `<span class="bzhm-wb-reader-num-sm">${minutes}</span>` +
          `<span class="bzhm-wb-reader-sub">${ctx.esc(tr('/ {n} 分', { n: goal }))}</span>` +
        `</div>` +
      `</div>` +
      `<div class="bzhm-wb-reader-main">` +
        `<div class="bzhm-wb-reader-goal-state ${done ? 'is-done' : ''}">${ctx.esc(goal <= 0 ? tr('还没设每日目标') : done ? tr('已达标 ✓') : tr('还差 {n} 分钟', { n: left }))}</div>` +
        `<div class="bzhm-wb-reader-sub">${ic('flame')} ${ctx.esc(tr('连续'))} <span class="bzhm-wb-reader-num-sm">${snap.streak}</span> ${ctx.esc(tr('天'))}</div>` +
      `</div>` +
    `</div>`,
  );
  ctx.el.replaceChildren(root);
}

/* ---------------- 3. 书架（封面墙，hover 浮层显示书名 / 作者 / 进度） ---------------- */

function mountShelf(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  if (!snap.shelf.length) {
    stateBox(ctx, tr('书架是空的'));
    return;
  }

  const currentId = snap.book?.id ?? '';
  const sort = settingStr(ctx, 'sort', 'recent');
  const ordered = sortBooks(snap.shelf, sort);
  const root = createDiv();
  root.className = 'bzhm-wb-reader-shelf';
  for (const b of ordered.slice(0, 8)) {
    const item = createDiv({ cls: 'bzhm-wb-reader-shelf-item' + (b.id === currentId ? ' active' : '') + (b.cover ? ' has-cover' : '') });
    item.dataset.id = b.id;
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.style.setProperty('--cover', b.color ?? 'var(--wb-c-reader)');
    setHtml(
      item,
      (b.cover ? `<img class="bzhm-wb-reader-cover-img" src="${ctx.esc(b.cover)}" alt="" draggable="false">` : '') +
        `<span class="bzhm-wb-reader-cover-t">${ctx.esc(b.short || b.title)}</span>` +
        `<span class="bzhm-wb-reader-cover-p">${Math.round(b.progress)}%</span>` +
        `<span class="bzhm-wb-reader-shelf-tip" role="tooltip"><b>${ctx.esc(b.title)}</b><em>${ctx.esc(b.author || tr('未署名'))}</em><i>${ctx.esc(tr('已读 {n}%', { n: Math.round(b.progress) }))}${b.id === currentId ? ` · ${ctx.esc(tr('在读'))}` : ''}</i></span>`,
    );
    root.appendChild(item);
  }

  root.addEventListener('click', (ev) => {
    const target = ev.target as Element | null;
    const item = target?.closest('.bzhm-wb-reader-shelf-item');
    if (!item) return;
    const id = item.getAttribute('data-id') ?? '';
    void act(ctx, 'open-book', { id }).then((res) => {
      if (res.ok) ctx.svc.openEntry('reader');
    });
  });
  ctx.el.replaceChildren(root);
  bindCoverFallback(root);
}

/* ---------------- 4. 划线摘录（翻页计数替代圆点，去掉溢出） ---------------- */

function mountHighlight(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const range = settingStr(ctx, 'range', 'all');
  const currentTitle = snap.book?.title ?? '';
  const list = range === 'current' && currentTitle
    ? snap.highlights.filter((h) => h.book === currentTitle)
    : snap.highlights;
  if (!list.length) {
    stateBox(ctx, '还没有划线摘录');
    return;
  }

  let idx = 0;
  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-scroll"><blockquote class="bzhm-wb-reader-quote"></blockquote></div>` +
      `<div class="bzhm-wb-reader-sub bzhm-wb-reader-meta"></div>` +
      `<div class="bzhm-wb-reader-row bzhm-wb-reader-actions">` +
        `<div class="bzhm-wb-reader-nav">` +
          `<button class="bzhm-wb-reader-btn bzhm-wb-reader-btn-ghost" data-action="prev">${ic('prev')}</button>` +
          `<span class="bzhm-wb-reader-pager" data-pager></span>` +
          `<button class="bzhm-wb-reader-btn bzhm-wb-reader-btn-ghost" data-action="next">${ic('next')}</button>` +
        `</div>` +
        `<button class="bzhm-wb-reader-btn" data-action="open">${tr('看原文')}</button>` +
        `<button class="bzhm-wb-reader-btn" data-action="copy">${ic('copy')}${tr('复制')}</button>` +
      `</div>`,
  );

  const quote = root.querySelector('.bzhm-wb-reader-quote') as HTMLElement;
  const meta = root.querySelector('.bzhm-wb-reader-meta') as HTMLElement;
  const pager = root.querySelector('[data-pager]') as HTMLElement;

  const render = (): void => {
    const h = list[idx];
    quote.textContent = h.text;
    quote.dataset.bookId = h.bookId ?? '';
    quote.dataset.id = h.id ?? '';
    meta.textContent = [h.book, h.chapter].filter(Boolean).join(' · ');
    pager.textContent = `${idx + 1} / ${list.length}`;
  };
  render();

  root.addEventListener('click', (ev) => {
    const btn = closestAction(ev);
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    if (action === 'prev') {
      idx = (idx - 1 + list.length) % list.length;
      render();
    } else if (action === 'next') {
      idx = (idx + 1) % list.length;
      render();
    } else if (action === 'open') {
      const h = list[idx];
      void act(ctx, 'open-highlight', { bookId: h.bookId, id: h.id }).then((res) => {
        if (!res.ok && res.message) ctx.svc.toast(res.message);
      });
    } else if (action === 'copy') {
      void act(ctx, 'copy', { text: list[idx].text }).then((res) => { if (res.ok) ctx.svc.toast(tr('已复制这条摘录')); });
    }
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 5. 阅读热力（列=周，行=星期，今天描边，点格看当天） ---------------- */

function mountHeat(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const n = settingStr(ctx, 'days', '28') === '14' ? 14 : 28;
  const heat = snap.heat.slice(-n);
  const max = Math.max(1, ...heat);
  const level = (v: number): number => {
    if (!v) return 0;
    const r = v / max;
    return r < 0.25 ? 1 : r < 0.5 ? 2 : r < 0.75 ? 3 : 4;
  };
  const now = new Date(ctx.data.loadedAt || Date.now());
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1));
  const monIdx = (d: Date): number => (d.getDay() + 6) % 7;
  const offset = monIdx(start);
  const cols = Math.ceil((offset + n) / 7);
  const slots: string[] = [];
  for (let i = 0; i < cols * 7; i += 1) {
    const idx = i - offset;
    if (i < offset || idx >= n) {
      slots.push('<span class="bzhm-wb-reader-blank" aria-hidden="true"></span>');
      continue;
    }
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + idx);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const v = heat[idx] ?? 0;
    const label = locale() === 'en'
      ? `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()} · ${v} min`
      : `${d.getMonth() + 1}月${d.getDate()}日 · ${v} 分钟`;
    slots.push(`<button type="button" class="bzhm-wb-reader-cell l${level(v)}${key === todayKey ? ' is-today' : ''}" data-action="cell" data-label="${label}" title="${label}" aria-label="${label}"></button>`);
  }
  const week = heat.slice(-7).reduce((a, b) => a + b, 0);
  const sum = heat.reduce((a, b) => a + b, 0);
  const wds = locale() === 'en'
    ? ['<span>M</span><span></span><span>W</span><span></span><span>F</span><span></span><span>S</span>']
    : ['<span>一</span><span></span><span>三</span><span></span><span>五</span><span></span><span>日</span>'];

  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack bzhm-wb-reader-heat-root';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-heat-body">` +
      `<div class="bzhm-wb-reader-heat-wds">${wds}</div>` +
      `<div class="bzhm-wb-reader-heat" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr));grid-template-rows:repeat(7, minmax(0, 1fr))">${slots.join('')}</div>` +
    `</div>` +
    `<div class="bzhm-wb-reader-row bzhm-wb-reader-foot"><span class="bzhm-wb-reader-sub" data-detail>${ctx.esc(tr('近 {n} 天 {sum} 分钟 · 点格子看当天', { n, sum }))}</span><span class="bzhm-wb-reader-num-sm">${ctx.esc(tr('本周 {n}', { n: week }))}</span></div>`,
  );
  root.addEventListener('click', (ev) => {
    const btn = (ev.target as Element | null)?.closest<HTMLElement>('[data-action="cell"]');
    if (!btn) return;
    const detail = root.querySelector('[data-detail]');
    if (detail) detail.textContent = btn.dataset.label ?? '';
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 6. 阅读统计（周几标签 + 本周合计 + 柱 hover） ---------------- */

function mountStats(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const week = snap.weekMinutes;
  const max = Math.max(1, ...week);
  const sum = week.reduce((a, b) => a + b, 0);
  const now = new Date(ctx.data.loadedAt || Date.now());
  const wd = locale() === 'en' ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['日', '一', '二', '三', '四', '五', '六'];
  const bars = week
    .map((v, i) => {
      const h = Math.max(6, Math.round((v / max) * 100));
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (week.length - 1 - i));
      const label = tr('{day} · {n} min', { day: wd[d.getDay()], n: v });
      return `<div class="bzhm-wb-reader-bar-col" title="${label}"><i class="${v === 0 ? 'zero' : ''}" style="height:${h}%"></i><span class="bzhm-wb-reader-bar-lb${i === week.length - 1 ? ' is-today' : ''}">${wd[d.getDay()]}</span></div>`;
    })
    .join('');

  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-row bzhm-wb-reader-stat-row">` +
      `<div><div class="bzhm-wb-reader-num">${snap.wpm > 0 ? snap.wpm : '—'}</div><div class="bzhm-wb-reader-sub">${ctx.esc(tr('字 / 分钟'))}</div></div>` +
      `<div><div class="bzhm-wb-reader-num">${snap.wordsToday > 0 ? snap.wordsToday.toLocaleString() : '—'}</div><div class="bzhm-wb-reader-sub">${ctx.esc(tr('今日字数'))}</div></div>` +
      `<div class="bzhm-wb-reader-stat-week"><div class="bzhm-wb-reader-num">${sum}</div><div class="bzhm-wb-reader-sub">${ctx.esc(tr('本周分钟'))}</div></div>` +
    `</div>` +
    `<div class="bzhm-wb-reader-bars">${bars}</div>`,
  );
  ctx.el.replaceChildren(root);
}

/* ---------------- 7. 听书（书名对齐 bookId，显示章节，支持上一章 / 下一章） ---------------- */

function mountTts(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  if (!snap.book) {
    stateBox(ctx, '打开书籍后可以听书');
    return;
  }

  const liveNow = () => (ctx.svc.readerTts ? ctx.svc.readerTts() : null);
  let live = liveNow();
  if (!live) {
    const box = createDiv({ cls: 'bzhm-wb-state' });
    box.appendChild(createDiv({ cls: 'bzhm-wb-state-t', text: '听书未接入' }));
    box.appendChild(createDiv({ cls: 'bzhm-wb-state-s', text: '请启用 bz Reader 后联动朗读' }));
    ctx.el.replaceChildren(box);
    return;
  }

  const nextRate = (cur: number): number => {
    const r = Math.round(Number(cur || 1) * 10) / 10;
    return r >= 2 ? 0.6 : Math.round((r + 0.1) * 10) / 10;
  };
  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack bzhm-wb-reader-tts';

  const bookForLive = () => {
    const id = live?.bookId;
    if (id) {
      const found = snap.shelf.find((b) => b.id === id);
      if (found) return found;
    }
    return snap.book ?? snap.shelf[0] ?? null;
  };

  const paint = (): void => {
    const on = !!live?.speaking;
    const book = bookForLive();
    if (!book) return;
    const chapter = on && live?.chapterTitle
      ? live.chapterTitle
      : book.chapter || '';
    setHtml(
      root,
      `<div class="bzhm-wb-reader-row">` +
        `<button type="button" class="bzhm-wb-reader-iconbtn" data-action="toggle" title="${tr('播放 / 暂停')}">${ic(on ? 'pause' : 'play')}</button>` +
        `<div class="bzhm-wb-reader-main">` +
          `<div class="bzhm-wb-reader-tts-title">${ic('speaker')} ${ctx.esc(book.title)}</div>` +
          `<div class="bzhm-wb-reader-sub bzhm-wb-reader-tts-ch">${ctx.esc(chapter || (on ? tr('正在朗读') : tr('上次读到')))}${on ? ` · ${tr('正在朗读')}` : ''}</div>` +
          `<div class="bzhm-wb-reader-wave${on ? ' is-on' : ''}"><i></i><i></i><i></i><i></i><i></i></div>` +
        `</div>` +
        `<button type="button" class="bzhm-wb-reader-btn" data-action="rate">${Number(live?.rate ?? 1).toFixed(1)}×</button>` +
      `</div>` +
      `<div class="bzhm-wb-reader-row bzhm-wb-reader-actions">` +
        `<button type="button" class="bzhm-wb-reader-btn bzhm-wb-reader-btn-ghost" data-action="prev-chapter">${ic('prev')}${tr('上一章')}</button>` +
        `<button type="button" class="bzhm-wb-reader-btn bzhm-wb-reader-btn-ghost" data-action="next-chapter">${tr('下一章')}${ic('next')}</button>` +
      `</div>`,
    );
  };
  paint();

  const sync = (): void => {
    const next = liveNow();
    if (next && (next.speaking !== live?.speaking || next.rate !== live?.rate || next.bookId !== live?.bookId || next.chapterTitle !== live?.chapterTitle)) {
      live = next;
      paint();
    }
  };
  ctx.interval(sync, 1000);

  root.addEventListener('click', (ev) => {
    const btn = closestAction(ev);
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    if (action === 'toggle') {
      void act(ctx, 'tts-toggle').then(() => {
        live = liveNow() ?? live;
        paint();
      });
    } else if (action === 'rate') {
      const next = nextRate(live?.rate ?? 1);
      void act(ctx, 'set-tts-rate', { rate: next }).then(() => {
        live = liveNow() ?? live;
        paint();
      });
    } else if (action === 'prev-chapter' || action === 'next-chapter') {
      void act(ctx, action).then((res) => {
        if (!res.ok && res.message) ctx.svc.toast(res.message);
        live = liveNow() ?? live;
        paint();
      });
    }
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 8. 摘录搜索（只搜摘录，不再冒充全库搜索） ---------------- */

function mountSearch(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const library = snap.highlights.map((h) => ({ id: h.id, bookId: h.bookId, book: h.book, chapter: h.chapter, text: h.text }));
  if (!library.length) {
    stateBox(ctx, '还没有摘录可搜', '在阅读器里划线后，这里可以按书名 / 章节 / 摘录搜索');
    return;
  }

  let q = '';
  const esc = (s: unknown): string => ctx.esc(s);
  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-row">` +
      `<div class="bzhm-wb-reader-search-box">${ic('search')}<input class="bzhm-wb-reader-input" placeholder="${ctx.esc(tr('搜摘录 / 章节 / 书名'))}"></div>` +
      `<span class="bzhm-wb-reader-count bzhm-wb-reader-sub"></span>` +
    `</div>` +
    `<div class="bzhm-wb-reader-scroll bzhm-wb-reader-search-results"></div>`,
  );

  const results = root.querySelector('.bzhm-wb-reader-search-results') as HTMLElement;
  const count = root.querySelector('.bzhm-wb-reader-count') as HTMLElement;

  const render = (): void => {
    const query = q.trim().toLowerCase();
    const list = library.filter((it) =>
      !query || `${it.book} ${it.chapter} ${it.text}`.toLowerCase().includes(query),
    );
    setHtml(
      results,
      list.length === 0 ? `<div class="bzhm-wb-reader-empty">${ctx.esc(tr('没有匹配的摘录'))}</div>` : list
        .map((it) => {
          const title = `${highlight(it.book, q, esc)} · ${highlight(it.chapter, q, esc)}`;
          return `<div class="bzhm-wb-reader-item" role="button" tabindex="0" data-id="${esc(it.id ?? '')}" data-book-id="${esc(it.bookId ?? '')}" data-book="${esc(it.book)}" data-chapter="${esc(it.chapter)}">` +
            `<div class="bzhm-wb-reader-main">` +
              `<div class="bzhm-wb-reader-item-title">${title}</div>` +
              `<div class="bzhm-wb-reader-item-text">${highlight(it.text, q, esc)}</div>` +
            `</div></div>`;
        })
        .join(''),
    );
    count.textContent = tr('{n} 条', { n: list.length });
  };
  render();

  const onInput = (ev: Event): void => {
    const target = ev.target as HTMLInputElement;
    if (target.classList.contains('bzhm-wb-reader-input')) {
      q = target.value;
      render();
    }
  };
  const onClick = (ev: Event): void => {
    const target = ev.target as Element | null;
    const it = target?.closest('.bzhm-wb-reader-item');
    if (!it) return;
    const bookId = it.getAttribute('data-book-id') || '';
    const id = it.getAttribute('data-id') || '';
    void act(ctx, 'open-highlight', { bookId, id }).then((res) => {
      if (!res.ok && res.message) ctx.svc.toast(res.message);
    });
  };
  const onKey = (ev: Event): void => {
    const key = (ev as KeyboardEvent).key;
    if (key !== 'Enter' && key !== ' ') return;
    const target = ev.target as Element | null;
    if (!target?.classList.contains('bzhm-wb-reader-item')) return;
    ev.preventDefault();
    onClick(ev);
  };
  root.addEventListener('input', onInput);
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);
  ctx.onCleanup(() => {
    root.removeEventListener('input', onInput);
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKey);
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 9. 书签（标书名；点一下直接跳到书签位置） ---------------- */

function mountBookmarks(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const list = snap.bookmarks;
  if (!list.length) {
    stateBox(ctx, '还没有书签', '读到哪里想标记时，在阅读器里加一个书签');
    return;
  }

  const book = snap.book;
  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  const listEl = createDiv({ cls: 'bzhm-wb-reader-scroll' });
  for (const bm of list) {
    const sameBook = book && (!bm.bookId || bm.bookId === book.id);
    const active = sameBook && Math.abs(bm.pct - book.progress) <= 6;
    const row = createDiv({ cls: 'bzhm-wb-reader-item bzhm-wb-reader-bm' + (active ? ' active' : '') });
    row.dataset.pct = String(bm.pct);
    row.dataset.id = bm.id ?? '';
    row.dataset.bookId = bm.bookId ?? '';
    row.setAttribute('role', 'button');
    row.setAttribute('tabindex', '0');
    row.title = tr('点一下跳到这条书签的位置');
    setHtml(
      row,
      `<div class="bzhm-wb-reader-main">` +
        `<div class="bzhm-wb-reader-item-title">${ctx.esc(bm.book || book?.title || '')}${bm.book ? ' · ' : ''}${ctx.esc(bm.chapter)}</div>` +
        `<div class="bzhm-wb-reader-sub">${ctx.esc(bm.note || tr('（无备注）'))}</div>` +
      `</div>` +
      `<span class="bzhm-wb-reader-num-sm">${Math.round(bm.pct)}%</span>`,
    );
    listEl.appendChild(row);
  }
  root.appendChild(listEl);
  root.appendChild(createDiv({ cls: 'bzhm-wb-reader-sub bzhm-wb-reader-bm-tip', text: tr('点一条书签可跳到对应位置') }));

  const openBookmark = (row: HTMLElement): void => {
    const idx = Array.from(listEl.querySelectorAll('.bzhm-wb-reader-bm')).indexOf(row);
    const bm = list[idx];
    if (!bm) return;
    void act(ctx, 'open-bookmark', { bookId: bm.bookId, id: bm.id }).then((res) => {
      if (res.ok) ctx.svc.toast(tr('已跳到书签位置'));
      else if (res.message) ctx.svc.toast(res.message);
    });
  };
  root.addEventListener('click', (ev) => {
    const row = (ev.target as Element | null)?.closest<HTMLElement>('.bzhm-wb-reader-bm');
    if (row) openBookmark(row);
  });
  root.addEventListener('keydown', (ev: KeyboardEvent) => {
    const key = ev.key;
    if (key !== 'Enter' && key !== ' ') return;
    const row = (ev.target as Element | null)?.closest<HTMLElement>('.bzhm-wb-reader-bm');
    if (!row) return;
    ev.preventDefault();
    openBookmark(row);
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 10. 读书里程碑（在读 = 总数 − 已读完，四格可点） ---------------- */

function mountMilestone(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  if (!snap.shelf.length) {
    stateBox(ctx, tr('书架是空的'));
    return;
  }
  const reading = Math.max(0, snap.totalBooks - snap.finishedBooks);
  const bookUnit = locale() === 'en' ? '' : tr('本');
  const cells = [
    { icon: 'target', value: String(snap.finishedBooks), unit: bookUnit, label: tr('已读完') },
    { icon: 'books', value: String(reading), unit: bookUnit, label: tr('在读') },
    { icon: 'flame', value: String(snap.streak), unit: tr('天'), label: tr('连续') },
    {
      icon: 'clock',
      value: formatMinutes(snap.totalMinutes),
      unit: snap.totalMinutes >= 60 ? '' : tr('分'),
      label: tr('累计阅读'),
    },
  ];
  const root = createDiv();
  root.className = 'bzhm-wb-reader-ms';
  setHtml(
    root,
    cells.map((c) =>
      `<button type="button" class="bzhm-wb-reader-ms-cell" data-action="open" title="${ctx.esc(tr('去阅读器看{label}', { label: c.label }))}">` +
        `<span class="bzhm-wb-reader-ms-ic">${ic(c.icon)}</span>` +
        `<div class="bzhm-wb-reader-ms-main">` +
          `<div class="bzhm-wb-reader-ms-v">` +
            `<span class="bzhm-wb-reader-ms-num">${c.value}</span>` +
            (c.unit ? `<span class="bzhm-wb-reader-unit">${c.unit}</span>` : '') +
          `</div>` +
          `<div class="bzhm-wb-reader-sub">${c.label}</div>` +
        `</div>` +
      `</button>`).join(''),
  );
  root.addEventListener('click', (ev) => {
    if (!closestAction(ev)) return;
    ctx.svc.openEntry('reader');
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 注册表 ---------------- */

const SHELF_SORT_OPTIONS = [
  { label: '最近在读', value: 'recent' },
  { label: '进度从高到低', value: 'progress' },
  { label: '书名', value: 'name' },
];

export const READER_WIDGETS: WorkbenchWidgetDef[] = [
  { id: 'reader-continue', domain: 'reader', name: '继续阅读', desc: '接着上次的位置读，显示章节与今日已读', w: 6, h: 3, minW: 4, minH: 3, mount: mountContinue },
  { id: 'reader-goal', domain: 'reader', name: '今日阅读', desc: '今日目标进度与还差多少分钟', w: 4, h: 3, minW: 3, minH: 3, mount: mountGoal },
  {
    id: 'reader-shelf', domain: 'reader', name: '书架', desc: '封面墙，悬停看书名 / 作者 / 进度', w: 4, h: 3, minW: 3, minH: 3, mount: mountShelf,
    settings: [
      { key: 'sort', label: '排序', type: 'select', default: 'recent', options: SHELF_SORT_OPTIONS },
    ],
  },
  {
    id: 'reader-highlight', domain: 'reader', name: '划线摘录', desc: '翻阅、跳回原文并复制金句', w: 4, h: 3, minW: 3, minH: 3, mount: mountHighlight,
    settings: [
      { key: 'range', label: '范围', type: 'select', default: 'all', options: [
        { label: '全部书籍', value: 'all' },
        { label: '仅当前书籍', value: 'current' },
      ] },
    ],
  },
  {
    id: 'reader-heat', domain: 'reader', name: '阅读热力', desc: '近 28 天阅读节律：列是周、行是星期', w: 4, h: 3, minW: 3, minH: 3, mount: mountHeat,
    settings: [
      { key: 'days', label: '天数', type: 'select', default: '28', options: [
        { label: '近 28 天', value: '28' },
        { label: '近 14 天', value: '14' },
      ] },
    ],
  },
  { id: 'reader-stats', domain: 'reader', name: '阅读统计', desc: '速度、字数与本周柱状（带周几与本周合计）', w: 4, h: 3, minW: 4, minH: 3, mount: mountStats },
  { id: 'reader-tts', domain: 'reader', name: '听书', desc: '正在朗读的书与章节、上一章 / 下一章与倍速', w: 4, h: 3, minW: 3, minH: 3, mount: mountTts },
  { id: 'reader-search', domain: 'reader', name: '摘录搜索', desc: '在划线摘录里按书名 / 章节 / 摘录搜索', w: 4, h: 3, minW: 3, minH: 2, mount: mountSearch },
  { id: 'reader-bookmarks', domain: 'reader', name: '书签', desc: '标书名，点一下跳到书签位置', w: 4, h: 3, minW: 3, minH: 3, mount: mountBookmarks },
  { id: 'reader-milestone', domain: 'reader', name: '读书里程碑', desc: '已读完、在读、连续与累计时长', w: 4, h: 3, minW: 3, minH: 3, mount: mountMilestone },
];
