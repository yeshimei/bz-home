/* ============================================================
 * bz home · 工作台 · 「BZ 工具」域组件（bz 本体功能）
 * 备忘录 / 日记本 / 收藏本 / 剪藏本 / 归物本 / 影院 / 知识盒
 *
 * 数据只读 ctx.data.bz（provider-bz 落盘快照）；打开主界面走
 * ctx.svc.act('bz', 'open', { key })。缺 / 错 / 空状态诚实降级。
 * 类名前缀 .bzhm-wb-bz-，样式在 widgets-bz.css。
 * ============================================================ */
import { setHtml } from '../ui/dom';
import type { BzSnap, WidgetContext, WorkbenchWidgetDef } from './types';

/* ---------------- 图标（20×20，stroke currentColor，1.6 细线） ---------------- */

const ICONS: Record<string, string> = {
  memo: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h10M5 10h10M5 16h6"/><path d="M3.5 4.5 4.5 5.5 3.5 6.5M3.5 10.5 4.5 11.5 3.5 12.5M3.5 16.5 4.5 17.5 3.5 18.5"/></svg>',
  diary: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3.5h8a1.5 1.5 0 0 1 1.5 1.5v11.5H6.5A1.5 1.5 0 0 1 5 15Z"/><path d="M8 7.5h4M8 10.5h4M8 13.5h2.5"/></svg>',
  fav: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.2 12.1 7.7l4.9.6-3.6 3.4.9 4.9L10 14.3 5.7 16.6l.9-4.9L3 8.3l4.9-.6Z"/></svg>',
  clip: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5h6v3H7z"/><path d="M10 6.5v10M7.5 10.5 5 15.5M12.5 10.5 15 15.5"/></svg>',
  bag: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 7.5a3.5 3.5 0 0 1 7 0"/><path d="M4.5 7.5h11l-1 9.5H5.5Z"/></svg>',
  film: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="13" height="12" rx="1.5"/><path d="M3.5 8h13M3.5 12h13M7.5 4v12M12.5 4v12"/></svg>',
  knowledge: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="10" cy="5.5" rx="6.5" ry="2.5"/><path d="M3.5 5.5v9c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-9M3.5 10c0 1.4 2.9 2.5 6.5 2.5S16.5 11.4 16.5 10"/></svg>',
};

function ic(name: string): string {
  return ICONS[name] ?? '';
}

/* ---------------- 通用渲染 ---------------- */

function bzSnap(ctx: WidgetContext): BzSnap {
  return ctx.data.bz;
}

function stateBox(ctx: WidgetContext, title: string, sub?: string, openKeyName?: string): void {
  const box = createDiv({ cls: openKeyName ? 'bzhm-wb-state is-action' : 'bzhm-wb-state' });
  box.appendChild(createDiv({ cls: 'bzhm-wb-state-t', text: title }));
  if (sub) box.appendChild(createDiv({ cls: 'bzhm-wb-state-s', text: sub }));
  if (openKeyName) {
    const btn = box.createEl('button', { cls: 'bzhm-wb-bz-openbtn', text: '去打开' });
    btn.addEventListener('click', () => { void openKey(ctx, openKeyName); });
  }
  ctx.el.replaceChildren(box);
}

/** 缺 / 错 / 空状态降级；返回 true 表示已渲染降级态 */
function renderStatus(ctx: WidgetContext, emptyTitle: string, openKeyName?: string): boolean {
  const snap = bzSnap(ctx);
  if (snap.status === 'missing') {
    stateBox(ctx, 'bz 未启用', '安装并启用 bz 后显示');
    return true;
  }
  if (snap.status === 'error') {
    stateBox(ctx, '读取失败', snap.message || '数据损坏');
    return true;
  }
  if (snap.status === 'empty') {
    stateBox(ctx, emptyTitle, snap.message || (openKeyName ? '点击进入对应面板' : ''), openKeyName);
    return true;
  }
  return false;
}

async function openKey(ctx: WidgetContext, key: string): Promise<void> {
  const res = await ctx.svc.act('bz', 'open', { key });
  if (!res.ok && res.message) ctx.svc.toast(res.message);
}

function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s >= 3600) return `${Math.round(s / 3600)} 小时`;
  return `${Math.round(s / 60)} 分钟`;
}

function fmtPrice(n: number): string {
  const v = Math.max(0, Math.round(n * 100) / 100);
  return `¥${v.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`;
}

function statHtml(num: string, label: string): string {
  return `<div class="bzhm-wb-bz-stat"><span class="bzhm-wb-bz-num">${num}</span><span class="bzhm-wb-bz-lab">${label}</span></div>`;
}

function makeRoot(ctx: WidgetContext, cls: string): HTMLElement {
  const root = createDiv({ cls: `bzhm-wb-bz-root ${cls}` });
  ctx.el.replaceChildren(root);
  return root;
}

/* ---------------- 1. 备忘录（行内勾选完成 / 逾期标色 / 点标题进备忘录） ---------------- */

function mountMemo(ctx: WidgetContext): void {
  if (renderStatus(ctx, '还没有备忘录', 'memo')) return;
  const snap = bzSnap(ctx).memo;
  const scope = String(ctx.settings.scope ?? 'open');
  const count = Math.max(3, Math.min(12, Math.round(Number(ctx.settings.count) || 5)));

  let list = snap.items;
  if (scope === 'today') {
    const d = new Date(ctx.data.loadedAt || Date.now());
    const todayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    list = list.filter((x) => !x.overdue && x.due === todayKey);
  } else if (scope === 'overdue') list = list.filter((x) => x.overdue);
  list = list.slice(0, count);

  if (!list.length) {
    stateBox(ctx, scope === 'overdue' ? '没有逾期事项' : '没有待办事项', '', 'memo');
    return;
  }

  const root = makeRoot(ctx, 'bzhm-wb-bz-memo');
  setHtml(root,
    `<div class="bzhm-wb-bz-stats">` +
      statHtml(String(snap.open), '未完成') +
      statHtml(String(snap.dueToday), '今日到期') +
      statHtml(String(snap.overdue), '逾期') +
      statHtml(String(snap.doneToday), '今日完成') +
    `</div>` +
    `<div class="bzhm-wb-bz-list"></div>`);

  const listEl = root.querySelector('.bzhm-wb-bz-list') as HTMLElement;
  for (const it of list) {
    const row = createDiv({ cls: 'bzhm-wb-bz-item bzhm-wb-bz-memo-row' + (it.overdue ? ' is-overdue' : '') });
    row.dataset.key = 'memo';
    setHtml(row,
      `<button type="button" class="bzhm-wb-bz-check" data-act="toggle" data-id="${ctx.esc(it.id)}" title="标为完成">` +
        '<svg viewBox="0 0 20 20" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5 8.5 14 15 6.5"/></svg>' +
      '</button>' +
      `<div class="bzhm-wb-bz-main">` +
        `<div class="bzhm-wb-bz-title">${ctx.esc(it.title)}</div>` +
        `<div class="bzhm-wb-bz-sub">${ctx.esc(it.scene) || '备忘录'}${it.due ? ` · 截止 ${ctx.esc(it.due)}` : ''}</div>` +
      `</div>` +
      `<span class="bzhm-wb-bz-meta${it.overdue ? ' is-warn' : ''}">${it.overdue ? '逾期' : ctx.esc(it.due || '')}</span>`);
    listEl.appendChild(row);
  }

  root.addEventListener('click', (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('[data-act="toggle"]');
    if (btn) {
      e.stopPropagation();
      const id = btn.getAttribute('data-id') || '';
      if (!id) return;
      void ctx.svc.act('bz', 'memo-toggle', { id, done: true });
      return;
    }
    void openKey(ctx, 'memo');
  });
}

/* ---------------- 2. 日记本（点今天柱打开日记） ---------------- */

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

function mountDiary(ctx: WidgetContext): void {
  if (renderStatus(ctx, '还没有日记', 'diary')) return;
  const snap = bzSnap(ctx).diary;

  const root = makeRoot(ctx, 'bzhm-wb-bz-diary');
  const maxWords = Math.max(1, ...snap.days.map((d) => d.words));
  const bars = snap.days.map((d, i) => {
    const date = new Date(`${d.date}T00:00:00`);
    const h = Math.round((d.words / maxWords) * 100);
    const isToday = i === snap.days.length - 1;
    return `<button type="button" class="bzhm-wb-bz-day${isToday ? ' is-today' : ''}" data-day="${ctx.esc(d.date)}" title="${ctx.esc(d.date)} · ${d.words} 字${isToday ? ' · 写今天的日记' : ''}">` +
      `<span class="bzhm-wb-bz-bar" style="height:${d.words > 0 ? Math.max(10, h) : 4}%"></span>` +
      `<span class="bzhm-wb-bz-day-lab">${isToday ? '今' : WEEK[date.getDay()]}</span>` +
    `</button>`;
  }).join('');

  setHtml(root,
    `<div class="bzhm-wb-bz-diary-top">` +
      `<div class="bzhm-wb-bz-diary-num">` +
        `<span class="bzhm-wb-bz-num">${snap.words}</span>` +
        `<span class="bzhm-wb-bz-lab">今日字数</span>` +
      `</div>` +
      `<div class="bzhm-wb-bz-diary-side">` +
        `<span class="bzhm-wb-bz-chip${snap.written ? ' is-on' : ''}">${snap.written ? '已写' : '未写'}</span>` +
        `<span class="bzhm-wb-bz-chip">连续 ${snap.streak} 天</span>` +
      `</div>` +
    `</div>` +
    `<div class="bzhm-wb-bz-days">${bars}</div>` +
    `<div class="bzhm-wb-bz-foot">点今天这一柱写日记</div>`);

  root.addEventListener('click', (e: MouseEvent) => {
    const day = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-bz-day');
    const todayDate = snap.days.length ? snap.days[snap.days.length - 1].date : '';
    if (day) {
      if ((day.dataset.day || '') === todayDate) void openKey(ctx, 'diary-write');
      else void openKey(ctx, 'diary');
      return;
    }
    void openKey(ctx, 'diary');
  });
}

/* ---------------- 3. 收藏本（点条目打开链接；另有全部收藏） ---------------- */

function mountFavorites(ctx: WidgetContext): void {
  if (renderStatus(ctx, '还没有收藏', 'favorites')) return;
  const snap = bzSnap(ctx).favorites;
  if (!snap.recent.length) {
    stateBox(ctx, '收藏列表为空', '', 'favorites');
    return;
  }

  const root = makeRoot(ctx, 'bzhm-wb-bz-fav');
  setHtml(root,
    `<div class="bzhm-wb-bz-stats">` +
      statHtml(String(snap.total), '收藏总数') +
      statHtml(String(snap.pinned), '置顶') +
    `</div>` +
    `<div class="bzhm-wb-bz-list"></div>` +
    `<div class="bzhm-wb-bz-foot-row"><button type="button" class="bzhm-wb-bz-allbtn" data-act="all">全部收藏 →</button></div>`);

  const listEl = root.querySelector('.bzhm-wb-bz-list') as HTMLElement;
  for (const it of snap.recent) {
    const row = createDiv({ cls: 'bzhm-wb-bz-item bzhm-wb-bz-click' });
    row.dataset.key = 'favorites';
    if (it.url) row.dataset.url = it.url;
    setHtml(row,
      `<span class="bzhm-wb-bz-ic">${ic('fav')}</span>` +
      `<div class="bzhm-wb-bz-main">` +
        `<div class="bzhm-wb-bz-title">${ctx.esc(it.title)}</div>` +
        `<div class="bzhm-wb-bz-sub">${ctx.esc(it.type) || '收藏'}${it.url ? ' · 点击打开链接' : ''}</div>` +
      `</div>` +
      `<span class="bzhm-wb-bz-meta">${ctx.esc(it.created.slice(5, 10))}</span>`);
    listEl.appendChild(row);
  }

  root.addEventListener('click', (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-act="all"]')) {
      void openKey(ctx, 'favorites');
      return;
    }
    const row = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-bz-item');
    if (!row) return;
    const url = row.dataset.url || '';
    if (url && ctx.svc.openUrl) ctx.svc.openUrl(url);
    else void openKey(ctx, 'favorites');
  });
}

/* ---------------- 4. 剪藏本（列最近 3 条，点条目进剪藏本） ---------------- */

function mountClipbook(ctx: WidgetContext): void {
  if (renderStatus(ctx, '还没有剪藏', 'clipbook')) return;
  const snap = bzSnap(ctx).clipbook;
  if (!snap.recent.length) {
    stateBox(ctx, '还没有阅读记录', '', 'clipbook');
    return;
  }

  const root = makeRoot(ctx, 'bzhm-wb-bz-clip');
  setHtml(root,
    `<div class="bzhm-wb-bz-stats">` +
      statHtml(String(snap.readThisWeek), '本周阅读') +
      statHtml(String(snap.readTotal), '累计篇数') +
      statHtml(fmtDuration(snap.secondsTotal), '累计时长') +
    `</div>` +
    `<div class="bzhm-wb-bz-list"></div>`);

  const listEl = root.querySelector('.bzhm-wb-bz-list') as HTMLElement;
  for (const it of snap.recent.slice(0, 3)) {
    const row = createDiv({ cls: 'bzhm-wb-bz-item bzhm-wb-bz-click' });
    row.dataset.key = 'clipbook';
    setHtml(row,
      `<span class="bzhm-wb-bz-ic">${ic('clip')}</span>` +
      `<div class="bzhm-wb-bz-main">` +
        `<div class="bzhm-wb-bz-title">${ctx.esc(it.title)}</div>` +
      `</div>` +
      `<span class="bzhm-wb-bz-meta">${ctx.esc(it.at)}</span>`);
    listEl.appendChild(row);
  }

  root.addEventListener('click', () => {
    void openKey(ctx, 'clipbook');
  });
}

/* ---------------- 5. 归物本（分类占比条，点物品进详情） ---------------- */

function mountBelongings(ctx: WidgetContext): void {
  if (renderStatus(ctx, '还没有登记物品', 'belongings')) return;
  const snap = bzSnap(ctx).belongings;
  if (!snap.recent.length) {
    stateBox(ctx, '物品列表为空', '', 'belongings');
    return;
  }

  const root = makeRoot(ctx, 'bzhm-wb-bz-bag');
  const total = Math.max(1, snap.total);
  const cats = snap.categories.map((c) => {
    const pct = Math.max(2, Math.round((c.count / total) * 100));
    return `<div class="bzhm-wb-bz-cat">` +
      `<div class="bzhm-wb-bz-cat-top"><span class="bzhm-wb-bz-cat-name">${ctx.esc(c.name)}</span>` +
      `<span class="bzhm-wb-bz-cat-meta">${c.count} 件 · ${fmtPrice(c.value)}</span></div>` +
      `<div class="bzhm-wb-bz-cat-bar"><i style="width:${pct}%"></i></div>` +
    `</div>`;
  }).join('');

  setHtml(root,
    `<div class="bzhm-wb-bz-stats">` +
      statHtml(String(snap.total), '在库件数') +
      statHtml(fmtPrice(snap.value), '在库估值') +
    `</div>` +
    `<div class="bzhm-wb-bz-cats">${cats}</div>` +
    `<div class="bzhm-wb-bz-list"></div>`);

  const listEl = root.querySelector('.bzhm-wb-bz-list') as HTMLElement;
  for (const it of snap.recent) {
    const row = createDiv({ cls: 'bzhm-wb-bz-item bzhm-wb-bz-click' });
    row.dataset.key = 'belongings';
    setHtml(row,
      `<span class="bzhm-wb-bz-ic">${ic('bag')}</span>` +
      `<div class="bzhm-wb-bz-main">` +
        `<div class="bzhm-wb-bz-title">${ctx.esc(it.name)}</div>` +
        `<div class="bzhm-wb-bz-sub">${ctx.esc(it.category)}</div>` +
      `</div>` +
      `<span class="bzhm-wb-bz-meta">${fmtPrice(it.price)}</span>`);
    listEl.appendChild(row);
  }

  root.addEventListener('click', () => {
    void openKey(ctx, 'belongings');
  });
}

/* ---------------- 6. 影院（星级可视化 + 分组切换 想看 / 在看 / 看过） ---------------- */

const CINEMA_LABEL: Record<string, string> = { want: '想看', doing: '在看', done: '看过' };
const CINEMA_STATES = ['want', 'doing', 'done'];

function starsHtml(stars: number): string {
  const n = Math.max(0, Math.min(5, Math.round(stars)));
  if (!n) return '';
  let out = '<span class="bzhm-wb-bz-stars" aria-label="' + n + ' 星">';
  for (let i = 1; i <= 5; i += 1) out += `<i class="${i <= n ? 'on' : ''}">★</i>`;
  return out + '</span>';
}

function mountCinema(ctx: WidgetContext): void {
  if (renderStatus(ctx, '还没有影片记录', 'cinema')) return;
  const snap = bzSnap(ctx).cinema;
  if (!snap.recent.length) {
    stateBox(ctx, '还没有影片记录', '', 'cinema');
    return;
  }
  let group = String(ctx.settings.group ?? 'want');
  if (!CINEMA_STATES.includes(group)) group = 'want';

  const root = makeRoot(ctx, 'bzhm-wb-bz-film');
  setHtml(root,
    `<div class="bzhm-wb-bz-tabs">` +
      CINEMA_STATES.map((g) => {
        const n = g === 'want' ? snap.want : g === 'doing' ? snap.doing : snap.done;
        return `<button type="button" class="bzhm-wb-bz-tab${g === group ? ' is-on' : ''}" data-group="${g}">${CINEMA_LABEL[g]} <b>${n}</b></button>`;
      }).join('') +
    `</div>` +
    `<div class="bzhm-wb-bz-list"></div>`);

  const listEl = root.querySelector('.bzhm-wb-bz-list') as HTMLElement;
  const paint = (): void => {
    for (const tab of Array.from(root.querySelectorAll<HTMLElement>('.bzhm-wb-bz-tab'))) {
      tab.classList.toggle('is-on', tab.dataset.group === group);
    }
    const rows = snap.recent.filter((x) => x.group === group).slice(0, 5);
    if (!rows.length) {
      setHtml(listEl, `<div class="bzhm-wb-bz-empty">${CINEMA_LABEL[group] || ''}里还没有影片</div>`);
      return;
    }
    setHtml(listEl, rows.map((it) =>
      `<div class="bzhm-wb-bz-item bzhm-wb-bz-click" data-key="cinema">` +
        `<span class="bzhm-wb-bz-ic">${ic('film')}</span>` +
        `<div class="bzhm-wb-bz-main">` +
          `<div class="bzhm-wb-bz-title">${ctx.esc(it.name)}</div>` +
        `</div>` +
        `<span class="bzhm-wb-bz-meta">${it.stars > 0 ? starsHtml(it.stars) : ctx.esc(it.at)}</span>` +
      `</div>`).join(''));
  };
  paint();

  root.addEventListener('click', (e: MouseEvent) => {
    const tab = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-bz-tab');
    if (tab) {
      group = tab.dataset.group || 'want';
      paint();
      return;
    }
    void openKey(ctx, 'cinema');
  });
}

/* ---------------- 7. 知识盒（点「待整理 n」进知识盒） ---------------- */

function mountKnowledge(ctx: WidgetContext): void {
  if (renderStatus(ctx, '知识盒是空的', 'knowledge')) return;
  const snap = bzSnap(ctx).knowledge;
  if (!snap.recent.length) {
    stateBox(ctx, '还没有条目', '', 'knowledge');
    return;
  }

  const root = makeRoot(ctx, 'bzhm-wb-bz-know');
  setHtml(root,
    `<div class="bzhm-wb-bz-stats">` +
      `<button type="button" class="bzhm-wb-bz-stat bzhm-wb-bz-pending${snap.pending > 0 ? ' is-pending' : ''}" data-act="pending" title="去知识盒整理">` +
        `<span class="bzhm-wb-bz-num">${snap.pending}</span><span class="bzhm-wb-bz-lab">待整理</span>` +
      `</button>` +
      statHtml(String(snap.done), '已归档') +
      statHtml(String(snap.total), '总数') +
    `</div>` +
    `<div class="bzhm-wb-bz-list"></div>`);

  const listEl = root.querySelector('.bzhm-wb-bz-list') as HTMLElement;
  for (const it of snap.recent) {
    const row = createDiv({ cls: 'bzhm-wb-bz-item bzhm-wb-bz-click' });
    row.dataset.key = 'knowledge';
    setHtml(row,
      `<span class="bzhm-wb-bz-ic">${ic('knowledge')}</span>` +
      `<div class="bzhm-wb-bz-main">` +
        `<div class="bzhm-wb-bz-title">${ctx.esc(it.title)}</div>` +
        `<div class="bzhm-wb-bz-sub">${ctx.esc(it.uploader)}${it.status === 'pending' ? ' · 待整理' : ''}</div>` +
      `</div>` +
      `<span class="bzhm-wb-bz-meta">${ctx.esc(it.created.slice(5, 10))}</span>`);
    listEl.appendChild(row);
  }

  root.addEventListener('click', () => {
    void openKey(ctx, 'knowledge');
  });
}

/* ---------------- 注册表 ---------------- */

export const BZ_WIDGETS: WorkbenchWidgetDef[] = [
  {
    id: 'bz-memo', domain: 'bz', name: '备忘录', desc: '行内勾选完成，逾期标色，点标题进备忘录',
    w: 4, h: 3, minW: 3, minH: 3,
    settings: [
      { key: 'count', label: '显示条数', type: 'number', default: 5, min: 3, max: 12, step: 1 },
      { key: 'scope', label: '范围', type: 'select', default: 'open', options: [
        { value: 'open', label: '全部未完成' },
        { value: 'today', label: '今日到期' },
        { value: 'overdue', label: '逾期' },
      ] },
    ],
    mount: mountMemo,
  },
  { id: 'bz-diary', domain: 'bz', name: '日记本', desc: '今日字数与连续天数，点今天柱写日记', w: 4, h: 3, minW: 3, minH: 3, mount: mountDiary },
  { id: 'bz-favorites', domain: 'bz', name: '收藏本', desc: '最近收藏，点条目开链接，全部收藏入口', w: 4, h: 3, minW: 3, minH: 3, mount: mountFavorites },
  { id: 'bz-clipbook', domain: 'bz', name: '剪藏本', desc: '本周阅读与累计，最近 3 条', w: 4, h: 3, minW: 3, minH: 3, mount: mountClipbook },
  { id: 'bz-belongings', domain: 'bz', name: '归物本', desc: '件数估值、分类占比条与物品列表', w: 4, h: 3, minW: 3, minH: 3, mount: mountBelongings },
  {
    id: 'bz-cinema', domain: 'bz', name: '影院', desc: '想看 / 在看 / 看过切换，星级可视化',
    w: 4, h: 3, minW: 3, minH: 3,
    settings: [
      { key: 'group', label: '默认分组', type: 'select', default: 'want', options: [
        { value: 'want', label: '想看' },
        { value: 'doing', label: '在看' },
        { value: 'done', label: '看过' },
      ] },
    ],
    mount: mountCinema,
  },
  { id: 'bz-knowledge', domain: 'bz', name: '知识盒', desc: '待整理、已归档与总数，点待整理进知识盒', w: 4, h: 3, minW: 3, minH: 3, mount: mountKnowledge },
];
