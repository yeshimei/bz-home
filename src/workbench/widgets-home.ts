/* ============================================================
 * bz home · 工作台 · 「首页」域小组件
 * 时钟 / 番茄钟 / 待办 / 速记 / 今日概览 / 倒计时 / 今日动静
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
import { daysSignedBetween } from './provider-home';
import { locale, t as tr } from '../i18n';

const DOMAIN_VAR: Record<Domain, string> = {
  reader: 'var(--wb-c-reader)',
  review: 'var(--wb-c-review)',
  bill: 'var(--wb-c-bill)',
  sync: 'var(--wb-c-sync)',
  home: 'var(--wb-c-home)',
  bz: 'var(--wb-c-bz)',
};

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function clockDateText(n: Date): string {
  if (locale() === 'en') return n.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return `${n.getMonth() + 1}月${n.getDate()}日 ${WEEK[n.getDay()]}`;
}

/* ---------------- 设置值防御读取（model 已按类型夹紧，这里再兜一层） ---------------- */

const asBool = (v: unknown, def: boolean): boolean => {
  if (v === undefined || v === null || v === '') return def;
  return v === true || v === 'true' || v === 1 || v === '1';
};


/** 待办 / 速记 / 番茄钟实际要联动 bz：没装或没启用时给一句说明 + 一键处理按钮 */
function bzLinkBox(ctx: WidgetContext, title: string, tail: string): void {
  const st = ctx.companionStatus?.('bz') ?? 'ok';
  const box = createDiv({ cls: 'bzhm-wb-state' });
  box.appendChild(createDiv({ cls: 'bzhm-wb-state-t', text: title }));
  box.appendChild(createDiv({
    cls: 'bzhm-wb-state-s',
    text: (st === 'missing' ? tr('安装 bz 后') : tr('启用新版 bz 后')) + tr(tail),
  }));
  if (st !== 'ok') {
    const btn = createEl('button', {
      cls: 'bzhm-wb-need-btn bzhm-wb-state-btn',
      text: st === 'missing' ? tr('安装 bz') : tr('启用 bz'),
    });
    btn.type = 'button';
    btn.dataset.wbPlug = 'bz';
    btn.dataset.wbPlugState = st;
    box.appendChild(btn);
  }
  ctx.el.replaceChildren(box);
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

function makeRoot(ctx: WidgetContext, cls: string): HTMLElement {
  ctx.el.empty();
  const r = createDiv({ cls: `bzhm-wb-home-root ${cls}` });
  ctx.el.appendChild(r);
  return r;
}

/* ---------------- 1. 时钟（秒不再带「秒」单位） ---------------- */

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
      '<span class="bzhm-wb-home-clock-sec"></span>' +
    '</div>' +
    '<div class="bzhm-wb-home-clock-meta">' +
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
  metaEl.style.display = showDate ? '' : 'none';

  const render = (): void => {
    const n = new Date();
    const rawHour = n.getHours();
    hEl.textContent = pad2(h24 ? rawHour : (rawHour % 12 || 12));
    mEl.textContent = pad2(n.getMinutes());
    if (showSec) secEl.textContent = pad2(n.getSeconds());
    if (showDate) dateEl.textContent = clockDateText(n);
    const breathe = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((n.getSeconds() / 59) * Math.PI * 2));
    colonEl.style.opacity = breathe.toFixed(2);
  };
  render();
  ctx.interval(render, 1000);
}

/* ---------------- 2. 番茄钟（环下显示当前任务名 / 休息时显示下一段专注） ---------------- */

function mountPomodoro(ctx: WidgetContext): void {
  const liveNow = (): ReturnType<NonNullable<WidgetContext['svc']['pomodoroLive']>> | null =>
    ctx.svc.pomodoroLive ? ctx.svc.pomodoroLive() : null;
  const fromData = (): ReturnType<NonNullable<WidgetContext['svc']['pomodoroLive']>> | null => {
    const p = ctx.data.home.pomodoro;
    if (!p.linked || !p.phase) return null;
    return {
      phase: p.phase,
      paused: p.paused === true,
      left: p.left,
      total: p.total,
      todayCount: p.todayCount ?? p.done,
      cycleFocusCount: p.cycleFocusCount ?? 0,
      workMin: p.workMin ?? 25,
      shortBreakMin: p.shortBreakMin ?? 5,
      longBreakMin: p.longBreakMin ?? 15,
      task: p.task ?? '',
    };
  };
  let live = liveNow() ?? fromData();
  if (!live) {
    bzLinkBox(ctx, tr('番茄钟未接入'), '与番茄钟联动');
    return;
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
      '<div class="bzhm-wb-home-pomo-task"></div>' +
      '<div class="bzhm-wb-home-pomo-btns">' +
        '<button class="bzhm-wb-home-pomo-btn is-primary" data-op="toggle"></button>' +
        `<button class="bzhm-wb-home-pomo-btn" data-op="stop">${tr('停止')}</button>` +
      '</div>' +
      '<div class="bzhm-wb-home-pomo-done"></div>' +
    '</div>');

  const progEl = root.querySelector('.bzhm-wb-home-pomo-prog') as HTMLElement;
  const timeEl = root.querySelector('.bzhm-wb-home-pomo-time') as HTMLElement;
  const statusEl = root.querySelector('.bzhm-wb-home-pomo-status') as HTMLElement;
  const taskEl = root.querySelector('.bzhm-wb-home-pomo-task') as HTMLElement;
  const primaryBtn = root.querySelector('[data-op="toggle"]') as HTMLButtonElement;
  const stopBtn = root.querySelector('[data-op="stop"]') as HTMLButtonElement;
  const doneEl = root.querySelector('.bzhm-wb-home-pomo-done') as HTMLElement;
  const C = 2 * Math.PI * 42;
  progEl.style.strokeDasharray = String(C);

  type View = NonNullable<ReturnType<typeof liveNow>>;
  const phaseLabel = (v: View): string => {
    if (v.phase === 'short-break') return v.paused ? tr('短休暂停') : tr('短休中');
    if (v.phase === 'long-break') return v.paused ? tr('长休暂停') : tr('长休中');
    if (v.phase === 'focus') return v.paused ? tr('已暂停') : tr('专注中');
    return tr('准备开始');
  };
  const primaryOf = (v: View): { label: string; op: string } => {
    if (v.phase === 'idle') return { label: tr('开始专注'), op: 'toggle' };
    if (v.phase === 'focus') return { label: v.paused ? tr('继续') : tr('暂停'), op: 'pause' };
    return { label: tr('跳过休息'), op: 'skip' };
  };

  const paint = (v: View): void => {
    const left = Math.max(0, v.left);
    timeEl.textContent = `${pad2(Math.floor(left / 60))}:${pad2(left % 60)}`;
    const frac = v.total > 0 ? Math.min(1, left / v.total) : 0;
    progEl.style.strokeDashoffset = String(C * (1 - frac));
    statusEl.textContent = phaseLabel(v);
    const task = (v.task || '').trim();
    if (v.phase === 'focus' || v.phase === 'idle') {
      taskEl.textContent = task || tr('未命名任务');
      taskEl.className = 'bzhm-wb-home-pomo-task' + (task ? '' : ' is-empty');
    } else {
      taskEl.textContent = task ? tr('下一段专注：{task}', { task }) : tr('休息一下，下一段专注等你开始');
      taskEl.className = 'bzhm-wb-home-pomo-task is-break';
    }
    const primary = primaryOf(v);
    primaryBtn.textContent = primary.label;
    stopBtn.style.display = v.phase === 'focus' ? '' : 'none';
    doneEl.textContent = tr('今日已完成 {n} 段', { n: v.todayCount });
  };
  paint(live);

  ctx.interval(() => {
    const next = liveNow();
    if (next) paint(next);
  }, 1000);

  root.addEventListener('click', (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-op]');
    if (!btn) return;
    const cur = liveNow() ?? live;
    const isStop = btn === stopBtn;
    const op = isStop ? 'toggle' : primaryOf(cur).op;
    void ctx.svc.act('home', 'pomodoro', { op }).then(() => {
      const next = liveNow();
      if (next) paint(next);
    });
  });
}

/* ---------------- 3. 待办（到期日可选 / 逾期标色 / 删除可撤销 / 添加后保留输入） ---------------- */

let undoSlot: { text: string; due?: string; at: number } | null = null;

function mountTodo(ctx: WidgetContext): void {
  if (ctx.data.home.memoLinked === false) {
    bzLinkBox(ctx, tr('待办未接入'), '与备忘录联动');
    return;
  }
  const root = makeRoot(ctx, 'bzhm-wb-home-todo');
  setHtml(root, `
    <div class="bzhm-wb-home-todo-list"></div>
    <div class="bzhm-wb-home-todo-inputrow">
      <input class="bzhm-wb-home-todo-input" type="text" maxlength="60" placeholder="${ctx.esc(tr('添加待办，存进 bz 备忘录…'))}">
      <input class="bzhm-wb-home-todo-due" type="date" title="${ctx.esc(tr('到期日（可选）'))}" aria-label="${ctx.esc(tr('到期日（可选）'))}">
      <button class="bzhm-wb-home-todo-add" data-act="add" title="${ctx.esc(tr('添加待办'))}">
        <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 5v10M5 10h10"/></svg>
      </button>
    </div>
    <div class="bzhm-wb-home-todo-foot"><span class="bzhm-wb-home-todo-count"></span><button type="button" class="bzhm-wb-home-todo-undo" data-act="undo" hidden></button></div>`);

  const listEl = root.querySelector('.bzhm-wb-home-todo-list') as HTMLElement;
  const inputEl = root.querySelector('.bzhm-wb-home-todo-input') as HTMLInputElement;
  const dueEl = root.querySelector('.bzhm-wb-home-todo-due') as HTMLInputElement;
  const countEl = root.querySelector('.bzhm-wb-home-todo-count') as HTMLElement;
  const undoEl = root.querySelector('.bzhm-wb-home-todo-undo') as HTMLButtonElement;

  const dueLabel = (t: { due?: string; overdue?: boolean }): string => {
    if (!t.due) return '';
    const diff = daysSignedBetween(t.due, ctx.data.loadedAt || Date.now());
    if (diff < 0) return tr('逾期 {n} 天', { n: Math.abs(diff) });
    if (diff === 0) return tr('今天到期');
    if (diff === 1 && locale() === 'en') return tr('明天到期');
    return tr('{n} 天后', { n: diff });
  };

  const paintUndo = (): void => {
    const live = undoSlot && Date.now() - undoSlot.at < 8000 ? undoSlot : null;
    if (!live) {
      undoEl.hidden = true;
      undoEl.textContent = '';
      return;
    }
    undoEl.hidden = false;
    undoEl.textContent = tr('已删除「{name}」 · 撤销', { name: live.text.slice(0, 10) });
  };
  const paintCount = (): void => {
    const todos = ctx.data.home.todos;
    const overdue = todos.filter((t) => t.overdue).length;
    countEl.textContent = todos.length
      ? `${tr('待办 {n} 项', { n: todos.length })}${overdue ? ` · ${tr('逾期 {n}', { n: overdue })}` : ''}`
      : '';
    paintUndo();
  };

  const render = (): void => {
    const todos = ctx.data.home.todos;
    setHtml(listEl, todos.length
      ? todos.map((t) => {
        const dl = dueLabel(t);
        return `<div class="bzhm-wb-home-todo-item${t.done ? ' is-done' : ''}${t.overdue ? ' is-overdue' : ''}" data-id="${ctx.esc(t.id)}" data-due="${ctx.esc(t.due || '')}">` +
          `<button class="bzhm-wb-home-todo-check" data-act="toggle" title="${ctx.esc(tr('完成'))}">` +
            '<svg viewBox="0 0 20 20" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5 8.5 14 15 6.5"/></svg>' +
          '</button>' +
          '<span class="bzhm-wb-home-todo-text">' + ctx.esc(t.text) + '</span>' +
          (dl ? `<span class="bzhm-wb-home-todo-duetag${t.overdue ? ' is-overdue' : ''}">${ctx.esc(dl)}</span>` : '') +
          `<button class="bzhm-wb-home-todo-del" data-act="del" title="${ctx.esc(tr('删除（可撤销）'))}">` +
            '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 5l10 10M15 5 5 15"/></svg>' +
          '</button>' +
        '</div>';
      }).join('')
      : `<div class="bzhm-wb-home-todo-empty">${ctx.esc(tr('还没有待办，添加一条会记进 bz 备忘录'))}</div>`);
    paintCount();
  };
  render();

  const addTodo = (): void => {
    const text = inputEl.value.trim();
    if (!text) return;
    const due = dueEl.value && /^\d{4}-\d{2}-\d{2}$/.test(dueEl.value) ? dueEl.value : undefined;
    void ctx.svc.act('home', 'add-todo', { text, ...(due ? { due } : {}) }).then((res) => {
      if (res.ok) {
        inputEl.value = '';
        dueEl.value = '';
        ctx.rerender();
        window.setTimeout(() => { try { inputEl.focus(); } catch { /* 已卸载 */ } }, 0);
      } else if (res.message) {
        ctx.svc.toast(res.message);
      }
    });
  };

  root.addEventListener('click', (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('[data-act]');
    if (!btn) return;
    const action = btn.getAttribute('data-act');
    if (action === 'add') {
      addTodo();
      return;
    }
    if (action === 'undo') {
      const live = undoSlot;
      if (!live) return;
      undoSlot = null;
      void ctx.svc.act('home', 'add-todo', { text: live.text, ...(live.due ? { due: live.due } : {}) }).then((res) => {
        if (res.ok) ctx.svc.toast(tr('已恢复待办'));
        ctx.rerender();
      });
      return;
    }
    const item = (e.target as HTMLElement).closest('.bzhm-wb-home-todo-item');
    if (!item) return;
    const id = item.getAttribute('data-id') || '';
    const text = item.querySelector('.bzhm-wb-home-todo-text')?.textContent || '';
    const due = item.getAttribute('data-due') || undefined;
    if (action === 'toggle') {
      void ctx.svc.act('home', 'toggle-todo', { id, done: true }).then(() => ctx.rerender());
    } else if (action === 'del') {
      void ctx.svc.act('home', 'remove-todo', { id }).then((res) => {
        if (res.ok) {
          undoSlot = { text, ...(due ? { due } : {}), at: Date.now() };
          window.setTimeout(() => { if (undoSlot && Date.now() - undoSlot.at >= 7900) { undoSlot = null; paintUndo(); } }, 8100);
        }
        ctx.rerender();
      });
    }
  });

  inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter') addTodo();
  });
  // 每次 rerender/remount 后保留上次输入内容（仅不主动清空失焦内容）
  try { inputEl.value = draftTodoText; } catch { /* ignore */ }
  inputEl.addEventListener('input', () => { draftTodoText = inputEl.value; });
}

let draftTodoText = '';

/* ---------------- 4. 速记（本地草稿 / 已记入 · 查看） ---------------- */

const NOTE_DRAFT_KEY = 'bz-home-wb-note-draft';
const noteDrafts = new Map<string, string>();
function readDraft(key: string): string {
  return noteDrafts.get(key) ?? '';
}
function writeDraft(key: string, value: string): void {
  if (value) noteDrafts.set(key, value);
  else noteDrafts.delete(key);
}

function mountNote(ctx: WidgetContext): void {
  if (ctx.data.home.memoLinked === false) {
    bzLinkBox(ctx, tr('速记未接入'), '记进备忘录');
    return;
  }
  const root = makeRoot(ctx, 'bzhm-wb-home-note');
  setHtml(root,
    `<textarea class="bzhm-wb-home-note-area" placeholder="${ctx.esc(tr('记一条，存进 bz 备忘录…（⌘/Ctrl + Enter 保存）'))}"></textarea>` +
    '<div class="bzhm-wb-home-note-foot">' +
      '<span class="bzhm-wb-home-note-status"></span>' +
      '<span class="bzhm-wb-home-note-side">' +
        '<span class="bzhm-wb-home-note-words"></span>' +
        `<button type="button" class="bzhm-wb-home-note-save">${ctx.esc(tr('记入备忘录'))}</button>` +
      '</span>' +
    '</div>');

  const area = root.querySelector('.bzhm-wb-home-note-area') as HTMLTextAreaElement;
  const statusEl = root.querySelector('.bzhm-wb-home-note-status') as HTMLElement;
  const wordsEl = root.querySelector('.bzhm-wb-home-note-words') as HTMLElement;
  const saveBtn = root.querySelector('.bzhm-wb-home-note-save') as HTMLButtonElement;

  const refreshWords = (): void => {
    wordsEl.textContent = area.value ? tr('{n} 字', { n: area.value.length }) : '';
  };
  const save = (): void => {
    const text = area.value.trim();
    if (!text) return;
    saveBtn.disabled = true;
    void ctx.svc.act('home', 'add-memo', { text }).then((res) => {
      saveBtn.disabled = false;
      if (!res.ok) {
        statusEl.textContent = res.message || tr('未保存');
        return;
      }
      area.value = '';
      writeDraft(NOTE_DRAFT_KEY, '');
      refreshWords();
      setHtml(statusEl, `<span class="bzhm-wb-home-note-done">${ctx.esc(tr('已记入'))}</span><button type="button" class="bzhm-wb-home-note-view" data-act="view">${ctx.esc(tr('查看'))}</button>`);
      area.focus();
    });
  };

  area.value = readDraft(NOTE_DRAFT_KEY);
  refreshWords();
  area.addEventListener('input', () => {
    writeDraft(NOTE_DRAFT_KEY, area.value);
    refreshWords();
    statusEl.textContent = '';
  });
  area.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      save();
    }
  });
  saveBtn.addEventListener('click', save);
  statusEl.addEventListener('click', (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-act="view"]')) ctx.svc.openEntry('bz-memo-open');
  });
}

/* ---------------- 5. 今日概览（到期口径与复习今日一致；四格可点进对应域） ---------------- */

function mountOverview(ctx: WidgetContext): void {
  const d = ctx.data;
  const s = ctx.settings;
  const toDue = d.review.due + d.review.overdue + d.review.todayNew;
  const stats: Array<{ color: string; num: number; unit: string; label: string; entry: string }> = [];
  if (asBool(s.showMinutes, true)) stats.push({ color: DOMAIN_VAR.reader, num: d.reader.minutesToday, unit: '分钟', label: '阅读', entry: 'reader' });
  if (asBool(s.showDue, true)) stats.push({ color: DOMAIN_VAR.review, num: toDue, unit: '张', label: '待复习', entry: 'review' });
  if (asBool(s.showSpent, true)) stats.push({ color: DOMAIN_VAR.bill, num: d.bill.todaySpent, unit: '元', label: '花费', entry: 'bill' });
  if (asBool(s.showFocus, true)) stats.push({ color: DOMAIN_VAR.home, num: d.home.overview.focus, unit: '段', label: '专注', entry: 'bz-pomodoro-open' });

  const root = makeRoot(ctx, 'bzhm-wb-home-overview');
  if (!stats.length) {
    setHtml(root, '<div class="bzhm-wb-home-overview-empty">暂无概览项</div>');
    return;
  }
  setHtml(root, stats.map((st) =>
    `<button type="button" class="bzhm-wb-home-overview-stat" data-entry="${st.entry}" title="去${ctx.esc(st.label)}">` +
      `<span class="bzhm-wb-home-overview-dot" style="background:${st.color}"></span>` +
      `<span class="bzhm-wb-home-overview-lab">${ctx.esc(st.label)}</span>` +
      '<span class="bzhm-wb-home-overview-val">' +
        `<span class="bzhm-wb-home-overview-num">${ctx.esc(st.num)}</span>` +
        `<span class="bzhm-wb-home-overview-unit">${ctx.esc(st.unit)}</span>` +
      '</span>' +
    '</button>',
  ).join(''));
  root.addEventListener('click', (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('[data-entry]');
    if (!btn) return;
    ctx.svc.openEntry(btn.getAttribute('data-entry') || '');
  });
}

/* ---------------- 6. 倒计时（去掉内置节日/生日预设；支持多目标；过期显示已过 n 天） ---------------- */

let cdFormOpen = false;
let cdViewDate = '';

function mountCountdown(ctx: WidgetContext): void {
  const c = ctx.data.home.countdown;
  const targets = (c.targets && c.targets.length
    ? c.targets
    : (c.date ? [{ label: c.label || tr('目标'), date: c.date, days: c.days, overdue: !!c.overdue }] : []))
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const root = makeRoot(ctx, 'bzhm-wb-home-count');
  const countCard = root.closest('.bzhm-wb-card') as HTMLElement | null;
  if (countCard && /\bspan\s+2\b/.test(countCard.style.gridArea || '')) root.classList.add('is-compact');
  const defaultLabel = String(ctx.settings.label ?? '').trim().slice(0, 20);
  const defaultDateRaw = String(ctx.settings.date ?? '').trim();
  const defaultDate = /^\d{4}-\d{2}-\d{2}$/.test(defaultDateRaw) ? defaultDateRaw : '';

  const render = (): void => {
    if (!targets.length || cdFormOpen) {
      setHtml(root,
        '<div class="bzhm-wb-home-count-empty">' +
          '<div class="bzhm-wb-home-count-form">' +
            `<input class="bzhm-wb-home-count-lab" type="text" maxlength="12" placeholder="${ctx.esc(tr('目标名称（如：考试）'))}" value="${ctx.esc(defaultLabel)}">` +
            `<input class="bzhm-wb-home-count-date" type="date" value="${ctx.esc(defaultDate)}">` +
            `<button type="button" class="bzhm-wb-home-count-add" data-act="add">${ctx.esc(tr('添加目标'))}</button>` +
          '</div>' +
          (targets.length ? `<button type="button" class="bzhm-wb-home-count-cancel" data-act="cancel">${ctx.esc(tr('取消'))}</button>` : `<div class="bzhm-wb-home-count-hint">${ctx.esc(tr('选一个日期，开始倒计时'))}</div>`) +
        '</div>');
      return;
    }
    const picked = targets.find((t) => t.date === cdViewDate) ?? targets[0];
    const diff = daysSignedBetween(picked.date, ctx.data.loadedAt || Date.now());
    const val = Math.abs(diff);
    const head = diff < 0 ? tr('{name} 已过', { name: picked.label }) : diff === 0 ? tr('{name} 就是今天', { name: picked.label }) : tr('距 {name}', { name: picked.label });
    const valHtml = diff === 0
      ? `<span class="bzhm-wb-home-count-num">${ctx.esc(tr('今天'))}</span>`
      : `<span class="bzhm-wb-home-count-num">${val}</span><span class="bzhm-wb-home-count-unit">${ctx.esc(tr('天'))}</span>`;
    const others = targets.map((t) => {
      const dd = daysSignedBetween(t.date, ctx.data.loadedAt || Date.now());
      const txt = dd < 0 ? tr('已过 {n} 天', { n: Math.abs(dd) }) : dd === 0 ? tr('今天') : tr('{n} 天', { n: dd });
      const on = t.date === picked.date;
      return `<button type="button" class="bzhm-wb-home-count-chip${on ? ' is-on' : ''}" data-pick="${ctx.esc(t.date)}" title="${ctx.esc(t.date)}">` +
        `<span class="bzhm-wb-home-count-chip-l">${ctx.esc(t.label)}</span><span class="bzhm-wb-home-count-chip-d${dd < 0 ? ' is-overdue' : ''}">${txt}</span></button>`;
    }).join('');
    setHtml(root,
      '<div class="bzhm-wb-home-count-head">' +
        `<span class="bzhm-wb-home-count-label">${ctx.esc(head)}</span>` +
        '<span class="bzhm-wb-home-count-ops">' +
          `<button type="button" class="bzhm-wb-home-count-more" data-act="open-form" title="${ctx.esc(tr('新增目标'))}">＋</button>` +
          `<button type="button" class="bzhm-wb-home-count-rm" data-act="remove" data-date="${ctx.esc(picked.date)}" title="${ctx.esc(tr('移除这个目标'))}">×</button>` +
        '</span>' +
      '</div>' +
      `<div class="bzhm-wb-home-count-val${diff < 0 ? ' is-overdue' : ''}">${valHtml}</div>` +
      `<div class="bzhm-wb-home-count-date-txt">${ctx.esc(picked.date)}</div>` +
      (targets.length > 1 ? `<div class="bzhm-wb-home-count-chips">${others}</div>` : ''));
  };
  render();

  root.addEventListener('click', (e: MouseEvent) => {
    const actBtn = (e.target as HTMLElement).closest('[data-act]');
    if (actBtn) {
      const action = actBtn.getAttribute('data-act');
      if (action === 'open-form') {
        cdFormOpen = true;
        render();
        return;
      }
      if (action === 'cancel') {
        cdFormOpen = false;
        render();
        return;
      }
      if (action === 'add') {
        const lab = root.querySelector<HTMLInputElement>('.bzhm-wb-home-count-lab')?.value.trim() || '';
        const date = root.querySelector<HTMLInputElement>('.bzhm-wb-home-count-date')?.value || '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          ctx.svc.toast(tr('先选一个目标日期'));
          return;
        }
        cdFormOpen = false;
        cdViewDate = date;
        void ctx.svc.act('home', 'set-countdown', { label: lab || tr('目标'), date }).then(() => ctx.rerender());
        return;
      }
      if (action === 'remove') {
        const date = actBtn.getAttribute('data-date') || '';
        void ctx.svc.act('home', 'remove-countdown', { date }).then(() => {
          if (cdViewDate === date) cdViewDate = '';
          ctx.rerender();
        });
        return;
      }
    }
    const chip = (e.target as HTMLElement).closest('[data-pick]');
    if (chip) {
      cdViewDate = chip.getAttribute('data-pick') || '';
      render();
    }
  });
  // 允许直接回车提交
  root.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).matches('.bzhm-wb-home-count-lab, .bzhm-wb-home-count-date')) {
      const btn = root.querySelector<HTMLButtonElement>('[data-act="add"]');
      btn?.click();
    }
  });
}

/* ---------------- 7. 今日动静（点条目按域下钻） ---------------- */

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

  const drillable = (dom: string): boolean => dom === 'reader' || dom === 'review' || dom === 'bill';
  setHtml(root,
    '<div class="bzhm-wb-home-today-list">' +
      top.map((it) => {
        const color = DOMAIN_VAR[it.domain];
        const can = drillable(it.domain);
        return `<div class="bzhm-wb-home-today-item${can ? ' is-click' : ''}" data-domain="${ctx.esc(it.domain)}" data-text="${ctx.esc(it.text)}" title="${can ? '去对应面板' : ctx.esc(it.text)}">` +
          `<span class="bzhm-wb-home-today-time">${ctx.esc(it.time)}</span>` +
          `<span class="bzhm-wb-home-today-dot" style="background:${color}"></span>` +
          `<span class="bzhm-wb-home-today-text">${ctx.esc(it.text)}</span>` +
        '</div>';
      }).join('') +
    '</div>' +
    `<div class="bzhm-wb-home-today-foot">今天 ${today.length} 件</div>`);

  root.addEventListener('click', (e: MouseEvent) => {
    const item = (e.target as HTMLElement).closest('.bzhm-wb-home-today-item');
    if (!item) return;
    const dom = item.getAttribute('data-domain') || '';
    if (drillable(dom)) ctx.svc.openEntry(dom);
    else ctx.svc.toast(item.getAttribute('data-text') || '');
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
  { id: 'home-pomodoro', domain: 'home', name: '番茄钟', desc: '与 bz 番茄钟同一计时器，显示当前任务', w: 4, h: 3, minW: 3, minH: 3, mount: mountPomodoro },
  { id: 'home-todo', domain: 'home', name: '待办', desc: '与 bz 备忘录联动的待办，可设到期、删除可撤销', w: 4, h: 3, minW: 3, minH: 3, mount: mountTodo },
  { id: 'home-note', domain: 'home', name: '速记', desc: '随手记一条，本地草稿，存进 bz 备忘录', w: 4, h: 3, minW: 3, minH: 3, mount: mountNote },
  {
    id: 'home-overview', domain: 'home', name: '今日概览', desc: '阅读待复习支出专注一览，点击进入对应域', w: 6, h: 3, minW: 4, minH: 3, mount: mountOverview,
    settings: [
      { key: 'showMinutes', label: '阅读分钟', type: 'toggle', default: true },
      { key: 'showDue', label: '待复习', type: 'toggle', default: true },
      { key: 'showSpent', label: '今日花费', type: 'toggle', default: true },
      { key: 'showFocus', label: '今日专注', type: 'toggle', default: true },
    ],
  },
  {
    id: 'home-countdown', domain: 'home', name: '倒计时', desc: '多目标日期倒计时，过期显示已过天数', w: 4, h: 3, minW: 3, minH: 3, mount: mountCountdown,
    settings: [
      { key: 'label', label: '新目标默认名称', type: 'text', default: '', maxLength: 20, placeholder: '添加目标时的默认名称' },
      { key: 'date', label: '新目标默认日期', type: 'date', default: '' },
    ],
  },
  { id: 'home-today', domain: 'home', name: '今日动静', desc: '今天的活动时间线，点击按域下钻', w: 4, h: 3, minW: 4, minH: 3, mount: mountToday },
];
