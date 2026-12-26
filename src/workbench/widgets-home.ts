/* ============================================================
 * bz home · 工作台 · 「首页」域小组件
 * 时钟 / 番茄钟 / 待办 / 速记 / 快捷入口 / 今日概览 / 倒计时 / 今日动静
 *
 * 计时器统一走 ctx.interval（销毁自动清理）；写操作走 ctx.svc.act；
 * 打开真实入口走 ctx.svc.openEntry（缺省回落 act('home','launch')）。
 * ============================================================ */
import type {
  Domain,
  WidgetContext,
  WorkbenchWidgetDef,
} from './types';
import { setHtml } from '../ui/dom';
import { daysLeftBetween } from './provider-home';

const DOMAIN_VAR: Record<Domain, string> = {
  reader: 'var(--wb-c-reader)',
  review: 'var(--wb-c-review)',
  bill: 'var(--wb-c-bill)',
  home: 'var(--wb-c-home)',
  bz: 'var(--wb-c-bz)',
};

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/* ---------------- 设置值防御读取（model 已按类型夹紧，这里再兜一层） ---------------- */

const asBool = (v: unknown, def: boolean): boolean => {
  if (v === undefined || v === null || v === '') return def;
  return v === true || v === 'true' || v === 1 || v === '1';
};

const asNum = (v: unknown, lo: number, hi: number, def: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))
      ? Number(v)
      : NaN;
  if (!Number.isFinite(n)) return def;
  return Math.min(hi, Math.max(lo, Math.round(n)));
};

const asText = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

const COUNTDOWN_PRESETS = [
  { label: '元旦', date: '2027-01-01' },
  { label: '春节', date: '2027-02-06' },
  { label: '生日', date: '2027-03-12' },
];

const pad2 = (n: number): string => String(n).padStart(2, '0');

function makeRoot(ctx: WidgetContext, cls: string): HTMLElement {
  ctx.el.empty();
  const r = createDiv({ cls: `bzhm-wb-home-root ${cls}` });
  ctx.el.appendChild(r);
  return r;
}

/* ---------------- 1. 时钟 ---------------- */

function mountClock(ctx: WidgetContext): void {
  const h24 = asBool(ctx.settings.h24, true);
  const showSec = asBool(ctx.settings.seconds, true);
  const showDate = asBool(ctx.settings.date, true);

  const root = makeRoot(ctx, 'bzhm-wb-home-clock');
  setHtml(root,
    '<div class="bzhm-wb-home-clock-time">' +
      '<span class="bzhm-wb-home-clock-h"></span>' +
      '<span class="bzhm-wb-home-clock-colon">:</span>' +
      '<span class="bzhm-wb-home-clock-m"></span>' +
    '</div>' +
    '<div class="bzhm-wb-home-clock-meta">' +
      '<span class="bzhm-wb-home-clock-sec"></span>' +
      '<span class="bzhm-wb-home-clock-date"></span>' +
    '</div>');

  const hEl = root.querySelector('.bzhm-wb-home-clock-h') as HTMLElement;
  const mEl = root.querySelector('.bzhm-wb-home-clock-m') as HTMLElement;
  const colonEl = root.querySelector('.bzhm-wb-home-clock-colon') as HTMLElement;
  const secEl = root.querySelector('.bzhm-wb-home-clock-sec') as HTMLElement;
  const dateEl = root.querySelector('.bzhm-wb-home-clock-date') as HTMLElement;
  const metaEl = root.querySelector('.bzhm-wb-home-clock-meta') as HTMLElement;

  secEl.style.display = showSec ? '' : 'none';
  dateEl.style.display = showDate ? '' : 'none';
  metaEl.style.display = showSec || showDate ? '' : 'none';

  const render = (): void => {
    const n = new Date();
    const rawHour = n.getHours();
    hEl.textContent = pad2(h24 ? rawHour : (rawHour % 12 || 12));
    mEl.textContent = pad2(n.getMinutes());
    if (showSec) secEl.textContent = `${pad2(n.getSeconds())} 秒`;
    if (showDate) dateEl.textContent = `${n.getMonth() + 1}月${n.getDate()}日 ${WEEK[n.getDay()]}`;
    const breathe = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((n.getSeconds() / 59) * Math.PI * 2));
    colonEl.style.opacity = breathe.toFixed(2);
  };
  render();
  ctx.interval(render, 1000);
}

/* ---------------- 2. 番茄钟 ---------------- */

function mountPomodoro(ctx: WidgetContext): void {
  const focusMin = asNum(ctx.settings.focusMin, 5, 120, 25);
  const initial = ctx.data.home.pomodoro;
  let total = (initial.total || 25) * 60;
  let left = typeof initial.left === 'number' ? initial.left : total;
  let running = !!initial.running;
  let done = initial.done || 0;
  // 空闲态按设置的专注分钟数起算；进行中 / 暂停的真实会话保留快照剩余时间
  if (!running && left >= total) {
    total = focusMin * 60;
    left = total;
  }

  const root = makeRoot(ctx, 'bzhm-wb-home-pomo');
  setHtml(root,
    '<div class="bzhm-wb-home-pomo-ring">' +
      '<svg viewBox="0 0 100 100">' +
        '<circle class="bzhm-wb-home-pomo-track" cx="50" cy="50" r="42" fill="none" stroke-width="5"/>' +
        '<circle class="bzhm-wb-home-pomo-prog" cx="50" cy="50" r="42" fill="none" stroke-width="5" stroke-linecap="round"/>' +
      '</svg>' +
      '<div class="bzhm-wb-home-pomo-time"></div>' +
    '</div>' +
    '<div class="bzhm-wb-home-pomo-side">' +
      '<div class="bzhm-wb-home-pomo-status"></div>' +
      '<div class="bzhm-wb-home-pomo-btns">' +
        '<button class="bzhm-wb-home-pomo-btn is-primary" data-act="toggle"></button>' +
        '<button class="bzhm-wb-home-pomo-btn" data-act="reset">重置</button>' +
      '</div>' +
      '<div class="bzhm-wb-home-pomo-done"></div>' +
    '</div>');

  const progEl = root.querySelector('.bzhm-wb-home-pomo-prog') as HTMLElement;
  const timeEl = root.querySelector('.bzhm-wb-home-pomo-time') as HTMLElement;
  const statusEl = root.querySelector('.bzhm-wb-home-pomo-status') as HTMLElement;
  const toggleBtn = root.querySelector('[data-act="toggle"]') as HTMLButtonElement;
  const doneEl = root.querySelector('.bzhm-wb-home-pomo-done') as HTMLElement;
  const C = 2 * Math.PI * 42;
  progEl.style.strokeDasharray = String(C);

  const render = (): void => {
    timeEl.textContent = `${pad2(Math.floor(left / 60))}:${pad2(left % 60)}`;
    const frac = total > 0 ? left / total : 0;
    progEl.style.strokeDashoffset = String(C * (1 - frac));
    statusEl.textContent = running ? '专注中' : '已暂停';
    toggleBtn.textContent = running ? '暂停' : '开始';
    doneEl.textContent = `今日已完成 ${done} 段`;
  };
  render();

  ctx.interval(() => {
    if (!running) return;
    left -= 1;
    if (left <= 0) {
      left = 0;
      running = false;
      done += 1;
      void ctx.svc.act('home', 'pomodoro-done');
      ctx.svc.log('home', '完成 1 段专注');
    }
    render();
  }, 1000);

  root.addEventListener('click', (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    if (act === 'toggle') {
      if (!running) {
        // 空闲 / 刚重置才算全新开始，按设置的专注分钟数起；暂停后继续不打乱剩余时间
        const fresh = left >= total;
        running = true;
        if (fresh) {
          total = focusMin * 60;
          left = total;
          void ctx.svc.act('home', 'pomodoro-start', { minutes: focusMin });
        } else {
          void ctx.svc.act('home', 'pomodoro-start');
        }
        ctx.svc.log('home', '开始专注');
      } else {
        running = false;
        void ctx.svc.act('home', 'pomodoro-pause');
        ctx.svc.log('home', '暂停专注');
      }
    } else if (act === 'reset') {
      total = focusMin * 60;
      left = total;
      running = false;
      void ctx.svc.act('home', 'pomodoro-reset', { minutes: focusMin });
    }
    render();
  });
}

/* ---------------- 3. 待办 ---------------- */

function mountTodo(ctx: WidgetContext): void {
  const root = makeRoot(ctx, 'bzhm-wb-home-todo');
  setHtml(root,
    '<div class="bzhm-wb-home-todo-list"></div>' +
    '<div class="bzhm-wb-home-todo-inputrow">' +
      '<input class="bzhm-wb-home-todo-input" type="text" maxlength="60" placeholder="添加待办…">' +
      '<button class="bzhm-wb-home-todo-add" data-act="add" aria-label="添加">' +
        '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 5v10M5 10h10"/></svg>' +
      '</button>' +
    '</div>' +
    '<div class="bzhm-wb-home-todo-foot"><span class="bzhm-wb-home-todo-count"></span></div>');

  const listEl = root.querySelector('.bzhm-wb-home-todo-list') as HTMLElement;
  const inputEl = root.querySelector('.bzhm-wb-home-todo-input') as HTMLInputElement;
  const countEl = root.querySelector('.bzhm-wb-home-todo-count') as HTMLElement;

  const render = (): void => {
    const todos = ctx.data.home.todos;
    setHtml(listEl, todos.map((t) =>
      `<div class="bzhm-wb-home-todo-item${t.done ? ' is-done' : ''}" data-id="${ctx.esc(t.id)}">` +
        '<button class="bzhm-wb-home-todo-check" data-act="toggle" aria-label="勾选">' +
          '<svg viewBox="0 0 20 20" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5 8.5 14 15 6.5"/></svg>' +
        '</button>' +
        `<span class="bzhm-wb-home-todo-text">${ctx.esc(t.text)}</span>` +
        '<button class="bzhm-wb-home-todo-del" data-act="del" aria-label="删除">' +
          '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 5l10 10M15 5 5 15"/></svg>' +
        '</button>' +
      '</div>',
    ).join(''));
    const done = todos.filter((t) => t.done).length;
    countEl.textContent = `已完成 ${done} / ${todos.length}`;
  };
  render();

  const addTodo = (): void => {
    const text = inputEl.value.trim();
    if (!text) return;
    void ctx.svc.act('home', 'add-todo', { text });
    inputEl.value = '';
    ctx.rerender();
  };

  root.addEventListener('click', (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    if (act === 'add') {
      addTodo();
      return;
    }
    const item = (e.target as HTMLElement).closest('.bzhm-wb-home-todo-item');
    if (!item) return;
    const id = item.getAttribute('data-id') || '';
    if (act === 'toggle') {
      void ctx.svc.act('home', 'toggle-todo', { id });
      ctx.rerender();
    } else if (act === 'del') {
      void ctx.svc.act('home', 'remove-todo', { id });
      ctx.rerender();
    }
  });

  inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter') addTodo();
  });
}

/* ---------------- 4. 速记 ---------------- */

function mountNote(ctx: WidgetContext): void {
  const root = makeRoot(ctx, 'bzhm-wb-home-note');
  setHtml(root,
    '<textarea class="bzhm-wb-home-note-area" placeholder="随手记…"></textarea>' +
    '<div class="bzhm-wb-home-note-foot">' +
      '<span class="bzhm-wb-home-note-status"></span>' +
      '<span class="bzhm-wb-home-note-words"></span>' +
    '</div>');

  const area = root.querySelector('.bzhm-wb-home-note-area') as HTMLTextAreaElement;
  const statusEl = root.querySelector('.bzhm-wb-home-note-status') as HTMLElement;
  const wordsEl = root.querySelector('.bzhm-wb-home-note-words') as HTMLElement;
  area.value = ctx.data.home.note;

  let timer: number | null = null;
  const refreshWords = (): void => {
    wordsEl.textContent = `${area.value.length} 字`;
  };
  const save = (): void => {
    void ctx.svc.act('home', 'save-note', { text: area.value });
    statusEl.textContent = '已保存';
  };
  refreshWords();

  area.addEventListener('input', () => {
    refreshWords();
    statusEl.textContent = '';
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(save, 400);
  });
  area.addEventListener('blur', () => {
    if (timer) {
      window.clearTimeout(timer);
      timer = null;
    }
    save();
  });
  ctx.onCleanup(() => {
    if (timer) window.clearTimeout(timer);
  });
}

/* ---------------- 5. 快捷入口 ---------------- */

function mountLaunch(ctx: WidgetContext): void {
  const entries = ctx.data.home.quick;
  const root = makeRoot(ctx, 'bzhm-wb-home-launch');
  setHtml(root, entries.map((en) => {
    const color = DOMAIN_VAR[en.domain] || DOMAIN_VAR.home;
    return `<div class="bzhm-wb-home-launch-cell" data-key="${ctx.esc(en.key)}">` +
      '<div class="bzhm-wb-home-launch-top">' +
        `<span class="bzhm-wb-home-launch-dot" style="background:${color}"></span>` +
        `<span class="bzhm-wb-home-launch-name">${ctx.esc(en.name)}</span>` +
        '<svg class="bzhm-wb-home-launch-arrow" viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4.5 13 10l-5.5 5.5"/></svg>' +
      '</div>' +
    '</div>';
  }).join(''));

  root.addEventListener('click', (e: MouseEvent) => {
    const cell = (e.target as HTMLElement).closest('.bzhm-wb-home-launch-cell');
    if (!cell) return;
    const key = cell.getAttribute('data-key') || '';
    if (ctx.svc.openEntry) ctx.svc.openEntry(key);
    else void ctx.svc.act('home', 'launch', { key });
  });
}

/* ---------------- 6. 今日概览 ---------------- */

function mountOverview(ctx: WidgetContext): void {
  const d = ctx.data;
  const s = ctx.settings;
  const stats: Array<{ color: string; num: number; unit: string; label: string }> = [];
  if (asBool(s.showMinutes, true)) stats.push({ color: DOMAIN_VAR.reader, num: d.reader.minutesToday, unit: '分钟', label: '阅读' });
  if (asBool(s.showDue, true)) stats.push({ color: DOMAIN_VAR.review, num: d.review.due, unit: '张', label: '到期' });
  if (asBool(s.showSpent, true)) stats.push({ color: DOMAIN_VAR.bill, num: d.bill.todaySpent, unit: '元', label: '花费' });
  if (asBool(s.showFocus, true)) stats.push({ color: DOMAIN_VAR.home, num: d.home.overview.focus, unit: '段', label: '专注' });

  const root = makeRoot(ctx, 'bzhm-wb-home-overview');
  if (!stats.length) {
    setHtml(root, '<div class="bzhm-wb-home-overview-empty">暂无概览项</div>');
    return;
  }
  setHtml(root, stats.map((st) =>
    '<div class="bzhm-wb-home-overview-stat">' +
      `<span class="bzhm-wb-home-overview-dot" style="background:${st.color}"></span>` +
      `<span class="bzhm-wb-home-overview-lab">${ctx.esc(st.label)}</span>` +
      '<span class="bzhm-wb-home-overview-val">' +
        `<span class="bzhm-wb-home-overview-num">${ctx.esc(st.num)}</span>` +
        `<span class="bzhm-wb-home-overview-unit">${ctx.esc(st.unit)}</span>` +
      '</span>' +
    '</div>',
  ).join(''));
}

/* ---------------- 7. 倒计时 ---------------- */

function mountCountdown(ctx: WidgetContext): void {
  const cur = ctx.data.home.countdown;
  const setLabel = asText(ctx.settings.label, 20);
  const setDate = asText(ctx.settings.date, 10);
  const custom = /^\d{4}-\d{2}-\d{2}$/.test(setDate);
  const presetIdx = COUNTDOWN_PRESETS.findIndex((p) => p.date === cur.date);
  let idx = presetIdx < 0 ? 0 : presetIdx;

  let target: { label: string; date: string; days: number } | null = custom
    ? { label: setLabel || '目标', date: setDate, days: daysLeftBetween(setDate, Date.now()) }
    : cur.date
      ? { label: cur.label || '目标', date: cur.date, days: cur.days || 0 }
      : null;

  const root = makeRoot(ctx, 'bzhm-wb-home-count');

  const render = (): void => {
    if (!target) {
      setHtml(root,
        '<div class="bzhm-wb-home-count-empty">' +
          '<div class="bzhm-wb-home-count-label">设置目标日期</div>' +
          '<div class="bzhm-wb-home-count-presets">' +
          COUNTDOWN_PRESETS.map((p, i) =>
            `<button class="bzhm-wb-btn" data-preset="${i}">${ctx.esc(p.label)}</button>`,
          ).join('') +
          '</div>' +
        '</div>');
      return;
    }
    const days = target.days;
    const nav = custom
      ? ''
      : '<div class="bzhm-wb-home-count-nav">' +
          '<button class="bzhm-wb-home-count-arrow" data-dir="-1" aria-label="上一个">' +
            '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 4.5 7 10l5.5 5.5"/></svg>' +
          '</button>' +
          '<button class="bzhm-wb-home-count-arrow" data-dir="1" aria-label="下一个">' +
            '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4.5 13 10l-5.5 5.5"/></svg>' +
          '</button>' +
        '</div>';
    setHtml(root,
      '<div class="bzhm-wb-home-count-head">' +
        `<span class="bzhm-wb-home-count-label">距 ${ctx.esc(target.label)}</span>` +
        nav +
      '</div>' +
      '<div class="bzhm-wb-home-count-val">' +
        `<span class="bzhm-wb-home-count-num">${ctx.esc(days)}</span>` +
        '<span class="bzhm-wb-home-count-unit">天</span>' +
      '</div>');
  };
  render();

  root.addEventListener('click', (e: MouseEvent) => {
    const preset = (e.target as HTMLElement).closest('[data-preset]');
    if (preset) {
      const p = COUNTDOWN_PRESETS[Number(preset.getAttribute('data-preset'))];
      void ctx.svc.act('home', 'set-countdown', { label: p.label, date: p.date });
      if (!custom && target) {
        target.date = p.date;
        target.label = p.label;
        target.days = daysLeftBetween(p.date, Date.now());
        render();
      }
      return;
    }
    if (custom) return;
    const arrow = (e.target as HTMLElement).closest('[data-dir]');
    if (!arrow || !target) return;
    idx = (idx + Number(arrow.getAttribute('data-dir')) + COUNTDOWN_PRESETS.length) % COUNTDOWN_PRESETS.length;
    const p = COUNTDOWN_PRESETS[idx];
    void ctx.svc.act('home', 'set-countdown', { label: p.label, date: p.date });
    target.date = p.date;
    target.label = p.label;
    target.days = daysLeftBetween(p.date, Date.now());
    render();
  });
}

/* ---------------- 8. 今日动静 ---------------- */

function mountToday(ctx: WidgetContext): void {
  const today = ctx.data.home.today;
  const top = today.slice(0, 5);
  const root = makeRoot(ctx, 'bzhm-wb-home-today');

  if (!top.length) {
    setHtml(root,
      '<div class="bzhm-wb-home-today-empty">' +
        '<div class="bzhm-wb-state-t">今天还没有动静</div>' +
      '</div>');
    return;
  }

  setHtml(root,
    '<div class="bzhm-wb-home-today-list">' +
      top.map((it) => {
        const color = DOMAIN_VAR[it.domain];
        return `<div class="bzhm-wb-home-today-item" data-text="${ctx.esc(it.text)}">` +
          `<span class="bzhm-wb-home-today-time">${ctx.esc(it.time)}</span>` +
          `<span class="bzhm-wb-home-today-dot" style="background:${color}"></span>` +
          `<span class="bzhm-wb-home-today-text">${ctx.esc(it.text)}</span>` +
        '</div>';
      }).join('') +
    '</div>' +
    `<div class="bzhm-wb-home-today-foot">今天 ${today.length} 件</div>`);

  root.addEventListener('click', (e: MouseEvent) => {
    const item = (e.target as HTMLElement).closest('.bzhm-wb-home-today-item');
    if (item) ctx.svc.toast(item.getAttribute('data-text') || '');
  });
}

/* ---------------- 注册表 ---------------- */

export const HOME_WIDGETS: WorkbenchWidgetDef[] = [
  {
    id: 'home-clock', domain: 'home', name: '时钟', desc: '当前时间与日期', w: 3, h: 2, minW: 3, minH: 2, mount: mountClock,
    settings: [
      { key: 'h24', label: '24 小时制', type: 'toggle', default: true },
      { key: 'seconds', label: '显示秒', type: 'toggle', default: true },
      { key: 'date', label: '显示日期', type: 'toggle', default: true },
    ],
  },
  {
    id: 'home-pomodoro', domain: 'home', name: '番茄钟', desc: '专注计时', w: 4, h: 3, minW: 3, minH: 3, mount: mountPomodoro,
    settings: [
      { key: 'focusMin', label: '专注分钟', type: 'number', default: 25, min: 5, max: 120, step: 5 },
    ],
  },
  { id: 'home-todo', domain: 'home', name: '待办', desc: '今日事项勾选与增删', w: 4, h: 3, minW: 3, minH: 3, mount: mountTodo },
  { id: 'home-note', domain: 'home', name: '速记', desc: '随手记下要点', w: 4, h: 3, minW: 3, minH: 2, mount: mountNote },
  { id: 'home-launch', domain: 'home', name: '快捷入口', desc: '直达各功能面板', w: 3, h: 2, minW: 3, minH: 2, mount: mountLaunch },
  {
    id: 'home-overview', domain: 'home', name: '今日概览', desc: '阅读复习支出专注一览', w: 6, h: 2, minW: 4, minH: 2, mount: mountOverview,
    settings: [
      { key: 'showMinutes', label: '阅读分钟', type: 'toggle', default: true },
      { key: 'showDue', label: '今日到期', type: 'toggle', default: true },
      { key: 'showSpent', label: '今日花费', type: 'toggle', default: true },
      { key: 'showFocus', label: '今日专注', type: 'toggle', default: true },
    ],
  },
  {
    id: 'home-countdown', domain: 'home', name: '倒计时', desc: '目标日期剩余天数', w: 3, h: 2, minW: 3, minH: 2, mount: mountCountdown,
    settings: [
      { key: 'label', label: '目标名称', type: 'text', default: '', maxLength: 20, placeholder: '自定义目标' },
      { key: 'date', label: '目标日期', type: 'date', default: '' },
    ],
  },
  { id: 'home-today', domain: 'home', name: '今日动静', desc: '今天的活动时间线', w: 4, h: 3, minW: 4, minH: 2, mount: mountToday },
];
