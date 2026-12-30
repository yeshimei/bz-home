/* ============================================================
 * bz home · 工作台 · bz Reader（读书）域小组件
 *
 * 数据只读 ctx.data.reader（provider-reader 落盘快照）；动作走
 * ctx.svc.act('reader', …)。缺 / 错 / 空状态一律诚实降级，不显示假数字。
 * 视觉对齐原型 widgets-reader.js，类名前缀 .bzhm-wb-reader-，样式在 widgets-reader.css。
 * ============================================================ */
import { setHtml } from '../ui/dom';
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
  box.appendChild(createDiv({ cls: 'bzhm-wb-state-t', text: title }));
  if (sub) box.appendChild(createDiv({ cls: 'bzhm-wb-state-s', text: sub }));
  ctx.el.replaceChildren(box);
}

/** 缺 / 错 / 空状态统一降级；返回 true 表示已渲染降级态，组件不必再画内容 */
function renderStatus(ctx: WidgetContext): boolean {
  const snap = snapOf(ctx);
  if (snap.status === 'missing') {
    stateBox(ctx, 'bz Reader 未启用', '安装并启用 bz Reader 后显示书架');
    return true;
  }
  if (snap.status === 'error') {
    stateBox(ctx, '读取失败', snap.message || '数据损坏');
    return true;
  }
  if (snap.status === 'empty') {
    stateBox(ctx, '书架是空的', snap.message || '还没有阅读记录');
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

function settingNum(ctx: WidgetContext, key: string, fallback: number, min: number, max: number): number {
  const raw = Number(ctx.settings[key]);
  const n = Number.isFinite(raw) ? raw : fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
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

function mountContinue(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const book = snap.book;
  if (!book) {
    stateBox(ctx, '书架是空的');
    return;
  }

  const coverColor = book.color ?? 'var(--wb-c-reader)';
  const cover = book.cover ?? '';
  const progress = Math.round(book.progress);

  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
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
        `<div class="bzhm-wb-reader-sub">${ctx.esc(book.author) || '未署名'}</div>` +
        `<div class="bzhm-wb-reader-row">` +
          `<div class="bzhm-wb-reader-bar"><i style="width:${progress}%"></i></div>` +
          `<span class="bzhm-wb-reader-num-sm">${progress}%</span>` +
        `</div>` +
      `</div>` +
    `</div>` +
    `<div class="bzhm-wb-reader-row bzhm-wb-reader-actions">` +
      `<div class="bzhm-wb-reader-nav">` +
        `<button class="bzhm-wb-reader-btn bzhm-wb-reader-btn-ghost" data-action="prev" title="上一章">${ic('prev')}</button>` +
        `<button class="bzhm-wb-reader-btn bzhm-wb-reader-btn-ghost" data-action="next" title="下一章">${ic('next')}</button>` +
      `</div>` +
      `<button class="bzhm-wb-reader-btn bzhm-wb-reader-btn-primary" data-action="open">接着读</button>` +
    `</div>`,
  );

  root.addEventListener('click', (ev) => {
    const btn = closestAction(ev);
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    if (action === 'open') {
      void act(ctx, 'open-book', { id: book.id }).then((res) => {
        if (res.ok) ctx.svc.openEntry('reader');
      });
    } else if (action === 'prev') {
      void act(ctx, 'prev-chapter');
    } else if (action === 'next') {
      void act(ctx, 'next-chapter');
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
          `<span class="bzhm-wb-reader-sub">/ ${goal} 分</span>` +
        `</div>` +
      `</div>` +
      `<div class="bzhm-wb-reader-main">` +
        `<div class="bzhm-wb-reader-sub">${ic('flame')} 连续 <span class="bzhm-wb-reader-num-sm">${snap.streak}</span> 天</div>` +
      `</div>` +
    `</div>`,
  );
  ctx.el.replaceChildren(root);
}

/* ---------------- 3. 书架 ---------------- */

function mountShelf(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  if (!snap.shelf.length) {
    stateBox(ctx, '书架是空的');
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
    item.style.setProperty('--cover', b.color ?? 'var(--wb-c-reader)');
    setHtml(
      item,
      (b.cover ? `<img class="bzhm-wb-reader-cover-img" src="${ctx.esc(b.cover)}" alt="" draggable="false">` : '') +
        `<span class="bzhm-wb-reader-cover-t">${ctx.esc(b.short || b.title)}</span>` +
        `<span class="bzhm-wb-reader-cover-p">${Math.round(b.progress)}%</span>`,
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

/* ---------------- 4. 划线摘录 ---------------- */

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
          `<div class="bzhm-wb-reader-dots"></div>` +
          `<button class="bzhm-wb-reader-btn bzhm-wb-reader-btn-ghost" data-action="next">${ic('next')}</button>` +
        `</div>` +
        `<button class="bzhm-wb-reader-btn" data-action="copy">${ic('copy')}复制</button>` +
      `</div>`,
  );

  const quote = root.querySelector('.bzhm-wb-reader-quote') as HTMLElement;
  const meta = root.querySelector('.bzhm-wb-reader-meta') as HTMLElement;
  const dots = root.querySelector('.bzhm-wb-reader-dots') as HTMLElement;

  const render = (): void => {
    const h = list[idx];
    quote.textContent = h.text;
    meta.textContent = [h.book, h.chapter].filter(Boolean).join(' · ');
    setHtml(
      dots,
      list.map((_, i) => `<i class="${i === idx ? 'on' : ''}"></i>`).join(''),
    );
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
    } else if (action === 'copy') {
      void act(ctx, 'copy', { text: list[idx].text });
    }
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 5. 阅读热力 ---------------- */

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

  const cells = heat
    .map((v) => `<div class="bzhm-wb-reader-cell l${level(v)}" title="${v} 分钟"></div>`)
    .join('');
  const week = heat.slice(-7).reduce((a, b) => a + b, 0);

  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-heat${n === 14 ? ' days14' : ''}">${cells}</div>` +
      `<div class="bzhm-wb-reader-row bzhm-wb-reader-foot"><span class="bzhm-wb-reader-sub">本周</span><span class="bzhm-wb-reader-num-sm">${week} 分钟</span></div>`,
  );
  ctx.el.replaceChildren(root);
}

/* ---------------- 6. 阅读统计 ---------------- */

function mountStats(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const week = snap.weekMinutes;
  const max = Math.max(1, ...week);
  const bars = week
    .map((v) => {
      const h = Math.max(6, Math.round((v / max) * 100));
      return `<div class="bzhm-wb-reader-bar-col"><i class="${v === 0 ? 'zero' : ''}" style="height:${h}%"></i></div>`;
    })
    .join('');

  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-row bzhm-wb-reader-stat-row">` +
      `<div><div class="bzhm-wb-reader-num">${snap.wpm > 0 ? snap.wpm : '—'}</div><div class="bzhm-wb-reader-sub">字 / 分钟</div></div>` +
      `<div><div class="bzhm-wb-reader-num">${snap.wordsToday > 0 ? snap.wordsToday.toLocaleString() : '—'}</div><div class="bzhm-wb-reader-sub">今日字数</div></div>` +
    `</div>` +
    `<div class="bzhm-wb-reader-bars">${bars}</div>`,
  );
  ctx.el.replaceChildren(root);
}

/* ---------------- 7. 听书 ---------------- */

function mountTts(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const book = snap.book;
  if (!book) {
    stateBox(ctx, '打开书籍后可以听书');
    return;
  }

  const liveNow = () => (ctx.svc.readerTts ? ctx.svc.readerTts() : null);
  let live = liveNow();
  if (!live) {
    const box = createDiv({ cls: 'bzhm-wb-state' });
    box.appendChild(createDiv({ cls: 'bzhm-wb-state-t', text: '听书未接入' }));
    box.appendChild(createDiv({ cls: 'bzhm-wb-state-s', text: '启用新版 bz Reader 后联动朗读' }));
    ctx.el.replaceChildren(box);
    return;
  }

  /* 与 bz-reader 的 TTS_RATE_RANGE（0.6–2.0，步长 0.1）同口径，避免写回时被夹成别的值 */
  const nextRate = (cur: number): number => {
    const r = Math.round(Number(cur || 1) * 10) / 10;
    return r >= 2 ? 0.6 : Math.round((r + 0.1) * 10) / 10;
  };
  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack bzhm-wb-reader-tts';

  const paint = (): void => {
    const on = !!live?.speaking;
    setHtml(
      root,
      `<div class="bzhm-wb-reader-row">` +
        `<button class="bzhm-wb-reader-iconbtn" data-action="toggle" title="播放 / 暂停">${ic(on ? 'pause' : 'play')}</button>` +
        `<div class="bzhm-wb-reader-main">` +
          `<div class="bzhm-wb-reader-sub">${ic('speaker')} ${ctx.esc(book.title)}</div>` +
          `<div class="bzhm-wb-reader-wave${on ? ' is-on' : ''}"><i></i><i></i><i></i><i></i><i></i></div>` +
        `</div>` +
        `<button class="bzhm-wb-reader-btn" data-action="rate">${Number(live?.rate ?? 1).toFixed(1)}×</button>` +
      `</div>`,
    );
  };
  paint();

  const sync = (): void => {
    const next = liveNow();
    if (next && (next.speaking !== live?.speaking || next.rate !== live?.rate)) {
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
    }
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 8. 全库搜索 ---------------- */

function mountSearch(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const library = snap.highlights.map((h) => ({ book: h.book, chapter: h.chapter, text: h.text }));
  if (!library.length) {
    stateBox(ctx, '全库还没有可检索的内容');
    return;
  }

  let q = '';
  const esc = (s: unknown): string => ctx.esc(s);
  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  setHtml(
    root,
    `<div class="bzhm-wb-reader-row">` +
      `<div class="bzhm-wb-reader-search-box">${ic('search')}<input class="bzhm-wb-reader-input" placeholder="搜摘录 / 章节 / 书名"></div>` +
      `<button class="bzhm-wb-reader-btn" data-action="full-search">全库</button>` +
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
      list
        .map((it) => {
          const title = `${highlight(it.book, q, esc)} · ${highlight(it.chapter, q, esc)}`;
          return `<div class="bzhm-wb-reader-item" data-book="${esc(it.book)}" data-chapter="${esc(it.chapter)}">` +
            `<div class="bzhm-wb-reader-main">` +
              `<div class="bzhm-wb-reader-item-title">${title}</div>` +
              `<div class="bzhm-wb-reader-item-text">${highlight(it.text, q, esc)}</div>` +
            `</div></div>`;
        })
        .join(''),
    );
    count.textContent = `${list.length} 条`;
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
    if (target?.closest('[data-action="full-search"]')) {
      void act(ctx, 'search');
      return;
    }
    const it = target?.closest('.bzhm-wb-reader-item');
    if (!it) return;
    const title = it.getAttribute('data-book') || '';
    const book = snap.shelf.find((b) => b.title === title || b.short === title);
    void act(ctx, book ? 'open-book' : 'open-entry', book ? { id: book.id } : undefined).then((res) => {
      if (res.ok) ctx.svc.openEntry('reader');
    });
  };
  root.addEventListener('input', onInput);
  root.addEventListener('click', onClick);
  ctx.onCleanup(() => {
    root.removeEventListener('input', onInput);
    root.removeEventListener('click', onClick);
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 9. 书签 ---------------- */

function mountBookmarks(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  const list = snap.bookmarks;
  if (!list.length) {
    stateBox(ctx, '还没有书签');
    return;
  }

  const book = snap.book;
  const root = createDiv();
  root.className = 'bzhm-wb-reader-scroll';
  for (const bm of list) {
    const active = book && Math.abs(bm.pct - book.progress) <= 6;
    const row = createDiv({ cls: 'bzhm-wb-reader-item' + (active ? ' active' : '') });
    row.dataset.pct = String(bm.pct);
    setHtml(
      row,
      `<div class="bzhm-wb-reader-main">` +
        `<div class="bzhm-wb-reader-item-title">${ctx.esc(bm.chapter)}</div>` +
        `<div class="bzhm-wb-reader-sub">${ctx.esc(bm.note)}</div>` +
      `</div>` +
      `<span class="bzhm-wb-reader-num-sm">${Math.round(bm.pct)}%</span>`,
    );
    root.appendChild(row);
  }

  root.addEventListener('click', () => {
    void act(ctx, 'open-entry');
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 10. AI 伴读 ---------------- */

function mountAi(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const root = createDiv();
  root.className = 'bzhm-wb-reader-stack';
  setHtml(
    root,
    `<div class="bzhm-wb-state">` +
      `<div class="bzhm-wb-state-t">AI 伴读</div>` +
      `<div class="bzhm-wb-state-s">摘要 · 解释 · 翻译</div>` +
    `</div>` +
    `<div class="bzhm-wb-reader-row"><button class="bzhm-wb-reader-btn" data-action="open">打开 bz Reader</button></div>`,
  );

  root.addEventListener('click', (ev) => {
    const btn = closestAction(ev);
    if (!btn) return;
    void act(ctx, 'open-entry').then((res) => {
      if (res.ok) ctx.svc.openEntry('reader');
    });
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 11. 读书进度 ---------------- */

function mountProgress(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  if (!snap.shelf.length) {
    stateBox(ctx, '书架是空的');
    return;
  }
  const sort = settingStr(ctx, 'sort', 'recent');
  const count = settingNum(ctx, 'count', 5, 2, 10);
  const list = sortBooks(snap.shelf, sort).slice(0, count);

  const root = createDiv();
  root.className = 'bzhm-wb-reader-progress';
  const rows = list.map((b) => {
    const pct = Math.round(b.progress);
    const author = b.author
      ? `<div class="bzhm-wb-reader-sub bzhm-wb-reader-prog-author">${ctx.esc(b.author)}</div>`
      : '';
    return `<div class="bzhm-wb-reader-prog" data-action="open-book" data-id="${ctx.esc(b.id)}">` +
      `<div class="bzhm-wb-reader-main">` +
        `<div class="bzhm-wb-reader-prog-title">${ctx.esc(b.title)}</div>` + author +
      `</div>` +
      `<div class="bzhm-wb-reader-prog-side">` +
        `<span class="bzhm-wb-reader-num-sm">${pct}%</span>` +
        `<div class="bzhm-wb-reader-bar"><i style="width:${pct}%"></i></div>` +
      `</div>` +
    `</div>`;
  }).join('');
  setHtml(root, `<div class="bzhm-wb-reader-scroll">${rows}</div>`);

  root.addEventListener('click', (ev) => {
    const row = closestAction(ev);
    if (!row) return;
    const id = row.getAttribute('data-id') ?? '';
    void act(ctx, 'open-book', { id }).then((res) => {
      if (res.ok) ctx.svc.openEntry('reader');
    });
  });
  ctx.el.replaceChildren(root);
}

/* ---------------- 12. 读书里程碑 ---------------- */

function mountMilestone(ctx: WidgetContext): void {
  if (renderStatus(ctx)) return;
  const snap = snapOf(ctx);
  if (!snap.shelf.length) {
    stateBox(ctx, '书架是空的');
    return;
  }
  const cells = [
    { icon: 'target', value: String(snap.finishedBooks), unit: '本', label: '已读完' },
    { icon: 'books', value: String(snap.totalBooks), unit: '本', label: '在读' },
    { icon: 'flame', value: String(snap.streak), unit: '天', label: '连续' },
    {
      icon: 'clock',
      value: formatMinutes(snap.totalMinutes),
      unit: snap.totalMinutes >= 60 ? '' : '分',
      label: '累计阅读',
    },
  ];
  const root = createDiv();
  root.className = 'bzhm-wb-reader-ms';
  setHtml(
    root,
    cells.map((c) =>
      `<div class="bzhm-wb-reader-ms-cell">` +
        `<span class="bzhm-wb-reader-ms-ic">${ic(c.icon)}</span>` +
        `<div class="bzhm-wb-reader-ms-main">` +
          `<div class="bzhm-wb-reader-ms-v">` +
            `<span class="bzhm-wb-reader-ms-num">${c.value}</span>` +
            (c.unit ? `<span class="bzhm-wb-reader-unit">${c.unit}</span>` : '') +
          `</div>` +
          `<div class="bzhm-wb-reader-sub">${c.label}</div>` +
        `</div>` +
      `</div>`).join(''),
  );
  ctx.el.replaceChildren(root);
}

/* ---------------- 注册表 ---------------- */

const SHELF_SORT_OPTIONS = [
  { label: '最近在读', value: 'recent' },
  { label: '进度从高到低', value: 'progress' },
  { label: '书名', value: 'name' },
];

export const READER_WIDGETS: WorkbenchWidgetDef[] = [
  { id: 'reader-continue', domain: 'reader', name: '继续阅读', desc: '接着上次的位置读', w: 6, h: 3, minW: 4, minH: 3, mount: mountContinue },
  { id: 'reader-goal', domain: 'reader', name: '今日阅读', desc: '今日目标与连续天数', w: 4, h: 3, minW: 3, minH: 3, mount: mountGoal },
  {
    id: 'reader-shelf', domain: 'reader', name: '书架', desc: '在几本书之间切换', w: 4, h: 3, minW: 3, minH: 3, mount: mountShelf,
    settings: [
      { key: 'sort', label: '排序', type: 'select', default: 'recent', options: SHELF_SORT_OPTIONS },
    ],
  },
  {
    id: 'reader-highlight', domain: 'reader', name: '划线摘录', desc: '翻阅并复制金句', w: 4, h: 3, minW: 3, minH: 2, mount: mountHighlight,
    settings: [
      { key: 'range', label: '范围', type: 'select', default: 'all', options: [
        { label: '全部书籍', value: 'all' },
        { label: '仅当前书籍', value: 'current' },
      ] },
    ],
  },
  {
    id: 'reader-heat', domain: 'reader', name: '阅读热力', desc: '近 28 天阅读节律', w: 4, h: 3, minW: 3, minH: 2, mount: mountHeat,
    settings: [
      { key: 'days', label: '天数', type: 'select', default: '28', options: [
        { label: '近 28 天', value: '28' },
        { label: '近 14 天', value: '14' },
      ] },
    ],
  },
  { id: 'reader-stats', domain: 'reader', name: '阅读统计', desc: '速度、字数与本周分钟', w: 4, h: 2, minW: 4, minH: 2, mount: mountStats },
  { id: 'reader-tts', domain: 'reader', name: '听书', desc: '听书播放与倍速', w: 4, h: 2, minW: 3, minH: 2, mount: mountTts },
  { id: 'reader-search', domain: 'reader', name: '全库搜索', desc: '按书名章节正文检索', w: 4, h: 3, minW: 3, minH: 2, mount: mountSearch },
  { id: 'reader-bookmarks', domain: 'reader', name: '书签', desc: '跳回收藏的位置', w: 4, h: 3, minW: 3, minH: 2, mount: mountBookmarks },
  { id: 'reader-ai', domain: 'reader', name: 'AI 伴读', desc: '摘要 解释 翻译', w: 4, h: 3, minW: 3, minH: 2, mount: mountAi },
  {
    id: 'reader-progress', domain: 'reader', name: '读书进度', desc: '多本书的进度清单', w: 6, h: 3, minW: 4, minH: 2, mount: mountProgress,
    settings: [
      { key: 'sort', label: '排序', type: 'select', default: 'recent', options: SHELF_SORT_OPTIONS },
      { key: 'count', label: '显示本数', type: 'number', default: 5, min: 2, max: 10, step: 1 },
    ],
  },
  { id: 'reader-milestone', domain: 'reader', name: '读书里程碑', desc: '读完、连续与累计时长', w: 4, h: 2, minW: 3, minH: 2, mount: mountMilestone },
];
