/* ============================================================
 * bz home · 工作台 · 卡头状态摘要（一卡一句话）
 *
 * 每个组件在卡头右侧给一句当前最要紧的状态（如「超支 ¥320」「3 笔待审核」
 * 「今天还差 12 分钟」），扫一眼卡头就知道整块在说什么。
 * 组件定义里显式声明 status 时以定义为准；这里集中放缺省映射，便于统一维护。
 * ============================================================ */
import { t } from '../i18n';
import { billCurrencySymbol } from './currency';
import type { SyncSnap, WidgetStatus, WidgetStatusFn, WorkbenchData } from './types';

/** 同步运行态的文案与色调（卡头摘要与卡片内 chip 共用一份优先级） */
export function syncRunState(s: SyncSnap): { text: string; tone: 'ok' | 'warn' | 'muted' } {
  if (s.syncing) return { text: t('同步中'), tone: 'ok' };
  if (s.paused) return { text: t('已暂停'), tone: 'muted' };
  return s.online ? { text: t('在线'), tone: 'ok' } : { text: t('离线'), tone: 'warn' };
}

const money = (n: number): string => `${billCurrencySymbol()}${Math.round(n).toLocaleString('en-US')}`;
const pct = (a: number, b: number): string => (b > 0 ? `${Math.round((a / b) * 100)}%` : '0%');

const MAP: Record<string, WidgetStatusFn> = {
  /* ---------------- 读书 ---------------- */
  'reader-continue': (d): WidgetStatus | null => {
    const b = d.reader.book;
    if (!b) return null;
    return { text: t('已读 {n}%', { n: Math.round(b.progress) }), tone: 'muted' };
  },
  'reader-goal': (d): WidgetStatus | null => {
    if (d.reader.status === 'empty') return { text: t('还没开始读'), tone: 'muted' };
    const left = d.reader.goalMin - d.reader.minutesToday;
    if (left <= 0) return { text: t('今日已达标 ✓'), tone: 'ok' };
    return { text: t('还差 {n} 分钟', { n: left }), tone: left > d.reader.goalMin * 0.5 ? 'warn' : 'muted' };
  },
  'reader-shelf': (d): WidgetStatus | null => {
    const n = d.reader.shelf.length;
    if (!n) return { text: t('书架是空的'), tone: 'muted' };
    return { text: t('在读 {n} 本', { n }), tone: 'muted' };
  },
  'reader-highlight': (d): WidgetStatus | null => {
    const n = d.reader.highlights.length;
    return n ? { text: `${n} 条摘录`, tone: 'muted' } : { text: '还没划线', tone: 'muted' };
  },
  'reader-heat': (d): WidgetStatus | null => {
    const sum = d.reader.heat.reduce((a, b) => a + b, 0);
    return { text: sum > 0 ? `近 28 天 ${sum} 分钟` : '近 28 天未读', tone: 'muted' };
  },
  'reader-stats': (d): WidgetStatus | null => {
    const sum = d.reader.weekMinutes.reduce((a, b) => a + b, 0);
    return { text: t('本周 {n} 分钟', { n: sum }), tone: 'muted' };
  },
  'reader-tts': (d): WidgetStatus | null => {
    const live = d.reader.ttsSpeaking === true;
    return live ? { text: '正在朗读', tone: 'ok' } : { text: '未在播放', tone: 'muted' };
  },
  'reader-search': (d): WidgetStatus | null => {
    const n = d.reader.highlights.length;
    return n ? { text: `${n} 条摘录可搜`, tone: 'muted' } : { text: '还没有摘录', tone: 'muted' };
  },
  'reader-bookmarks': (d): WidgetStatus | null => {
    const n = d.reader.bookmarks.length;
    return n ? { text: `${n} 个书签`, tone: 'muted' } : { text: '还没有书签', tone: 'muted' };
  },
  'reader-milestone': (d): WidgetStatus | null => {
    if (d.reader.status === 'empty') return { text: t('还没开始读'), tone: 'muted' };
    return { text: `读完 ${d.reader.finishedBooks} 本`, tone: 'muted' };
  },

  /* ---------------- 复习 ---------------- */
  'review-today': (d): WidgetStatus | null => {
    const r = d.review;
    const total = r.due + r.overdue + r.todayNew;
    if (r.status === 'empty') return { text: t('还没有卡片'), tone: 'muted' };
    if (total <= 0) return { text: r.reviewedToday > 0 ? t('今天已完成 ✓') : t('今天没有任务'), tone: 'ok' };
    if (r.overdue > 0) return { text: t('逾期 {n} 张', { n: r.overdue }), tone: 'warn' };
    return { text: t('今天还剩 {n} 张', { n: total }), tone: 'muted' };
  },
  'review-plan': (d): WidgetStatus | null => {
    const r = d.review;
    const total = r.due + r.overdue + r.todayNew;
    if (r.status === 'empty') return { text: '还没有卡片', tone: 'muted' };
    return total > 0 ? { text: `今天 ${total} 张待处理`, tone: r.overdue > 0 ? 'warn' : 'muted' } : { text: '今天已清空 ✓', tone: 'ok' };
  },
  'review-decks': (d): WidgetStatus | null => {
    const r = d.review;
    if (!r.decks.length) return { text: '还没有牌组', tone: 'muted' };
    const due = r.decks.reduce((a, x) => a + x.due, 0);
    return due > 0 ? { text: `${due} 张到期`, tone: 'muted' } : { text: `${r.decks.length} 个牌组`, tone: 'muted' };
  },
  'review-flash': (d): WidgetStatus | null => {
    const n = d.review.flash.length;
    return n ? { text: t('{n} 张可评', { n }), tone: 'muted' } : { text: t('暂无到期卡片'), tone: 'muted' };
  },
  'review-cloze': (d): WidgetStatus | null => {
    const n = d.review.cloze.length;
    return n ? { text: `${n} 题可练`, tone: 'muted' } : { text: '暂无填空题', tone: 'muted' };
  },
  'review-quiz': (d): WidgetStatus | null => {
    const n = d.review.quiz.length;
    return n ? { text: `题库 ${n} 题`, tone: 'muted' } : { text: '题库是空的', tone: 'muted' };
  },
  'review-streak': (d): WidgetStatus | null => {
    const s = d.review.streak;
    return s > 0 ? { text: t('连续 {n} 天', { n: s }), tone: 'ok' } : { text: t('今天还没复习'), tone: 'muted' };
  },
  'review-heat': (d): WidgetStatus | null => {
    const sum = d.review.week.reduce((a, b) => a + b, 0);
    return { text: `本周 ${sum} 张`, tone: 'muted' };
  },
  'review-newcard': (): WidgetStatus => ({ text: 'Ctrl+Enter 保存', tone: 'muted' }),
  'review-forecast': (d): WidgetStatus | null => {
    const r = d.review;
    if (r.status === 'empty') return { text: '暂无预测', tone: 'muted' };
    return { text: `明天 ${r.tomorrow} 张`, tone: 'muted' };
  },
  'review-ratings': (d): WidgetStatus | null => {
    const t = d.review.rated;
    const n = t.again + t.hard + t.good + t.easy;
    return n > 0 ? { text: `历史累计 ${n} 次`, tone: 'muted' } : { text: '还没有评分', tone: 'muted' };
  },

  /* ---------------- 记账 ---------------- */
  'bill-month': (d): WidgetStatus | null => {
    const b = d.bill;
    if (b.status === 'empty') return { text: '还没记过账', tone: 'muted' };
    if (b.budget > 0) {
      const left = b.budget - b.monthExpense;
      if (left < 0) return { text: `超支 ${money(-left)}`, tone: 'warn' };
      return { text: `预算还剩 ${money(left)}`, tone: 'muted' };
    }
    return { text: `本月 ${money(b.monthExpense)}`, tone: 'muted' };
  },
  'bill-quick-add': (d): WidgetStatus | null => {
    const b = d.bill;
    if (b.status === 'empty') return { text: t('记下第一笔'), tone: 'muted' };
    return (b.todayCount ?? 0) > 0 ? { text: t('今天已记 {n} 笔', { n: b.todayCount ?? 0 }), tone: 'muted' } : { text: t('今天还没记'), tone: 'muted' };
  },
  'bill-donut': (d): WidgetStatus | null => {
    const c = d.bill.categories[0];
    if (!c || d.bill.monthExpense <= 0) return { text: t('本月还没有支出'), tone: 'muted' };
    return { text: `${c.name} ${pct(c.value, d.bill.monthExpense)}`, tone: 'muted' };
  },
  'bill-trend': (d): WidgetStatus | null => {
    if (d.bill.status === 'empty') return { text: '还没有走势', tone: 'muted' };
    return { text: t('本月 {money}', { money: money(d.bill.monthExpense) }), tone: 'muted' };
  },
  'bill-budget': (d): WidgetStatus | null => {
    const b = d.bill;
    const list = b.budgets ?? [];
    if (b.budget > 0) {
      const left = b.budget - b.monthExpense;
      return left < 0 ? { text: t('超支 {money}', { money: money(-left) }), tone: 'warn' } : { text: t('总预算还剩 {money}', { money: money(left) }), tone: 'muted' };
    }
    if (!list.length) return { text: '还没设预算', tone: 'muted' };
    const over = list.filter((x) => x.spent > x.limit).length;
    if (over > 0) return { text: `${over} 个分类超支`, tone: 'warn' };
    return { text: `${list.length} 个分类预算`, tone: 'muted' };
  },
  'bill-pending': (d): WidgetStatus | null => {
    const n = d.bill.pendingReview;
    if (n > 0) return { text: `${n} 笔待审核`, tone: 'warn' };
    return { text: '全部审完 ✓', tone: 'ok' };
  },
  'bill-recent': (d): WidgetStatus | null => {
    const n = d.bill.recent.length;
    return n ? { text: `最近 ${n} 笔`, tone: 'muted' } : { text: '还没有流水', tone: 'muted' };
  },
  'bill-today': (d): WidgetStatus | null => {
    const n = d.bill.todayCount ?? 0;
    return n > 0 ? { text: t('今日 {n} 笔', { n }), tone: 'muted' } : { text: t('今天还没花'), tone: 'muted' };
  },
  'bill-top': (d): WidgetStatus | null => {
    const n = d.bill.merchants.length;
    return n ? { text: `${n} 个商户`, tone: 'muted' } : { text: '本月还没有消费', tone: 'muted' };
  },
  'bill-import': (d): WidgetStatus | null => {
    const last = d.bill.lastImport;
    if (last && last.rows > 0) return { text: `上次导入 ${last.rows} 条`, tone: 'muted' };
    const n = d.bill.inboxCount ?? 0;
    return n > 0 ? { text: `信箱 ${n} 个文件`, tone: 'warn' } : { text: '拖文件来导入', tone: 'muted' };
  },
  'bill-pace': (d): WidgetStatus | null => {
    const b = d.bill;
    if (b.status === 'empty') return { text: '还没有数据', tone: 'muted' };
    if (b.budget > 0) {
      const leftDays = Math.max(0, b.totalDays - b.elapsedDays);
      const left = b.budget - b.monthExpense;
      if (left < 0) return { text: `已超支 ${money(-left)}`, tone: 'warn' };
      return { text: leftDays > 0 ? `剩 ${leftDays} 天 · 每天可花 ${money(left / leftDays)}` : `还剩 ${money(left)}`, tone: 'muted' };
    }
    const avg = b.elapsedDays > 0 ? b.monthExpense / b.elapsedDays : 0;
    return { text: `预计月底 ${money(avg * b.totalDays)}`, tone: 'muted' };
  },

  /* ---------------- 同步 ---------------- */
  'sync-overview': (d): WidgetStatus | null => {
    const s = d.sync;
    if (s.status === 'missing') return { text: 'bz sync 未启用', tone: 'muted' };
    if (s.status === 'error') return { text: '读取失败', tone: 'warn' };
    if (s.status === 'empty') return { text: '还没同步', tone: 'muted' };
    const run = syncRunState(s);
    return { text: run.text, tone: run.tone };
  },
  'sync-conflicts': (d): WidgetStatus | null => {
    const n = d.sync.conflicts.count;
    if (d.sync.status === 'ok') {
      return n > 0 ? { text: `${n} 个冲突`, tone: 'warn' } : { text: '无冲突 ✓', tone: 'ok' };
    }
    return null;
  },
  'sync-devices': (d): WidgetStatus | null => {
    const v = d.sync.devices;
    if (d.sync.status !== 'ok') return null;
    return { text: `${v.online}/${v.total} 台在线`, tone: v.online > 0 ? 'ok' : 'muted' };
  },
  'sync-records': (d): WidgetStatus | null => {
    const n = d.sync.recent.length;
    return n ? { text: `最近 ${n} 条`, tone: 'muted' } : { text: '还没有记录', tone: 'muted' };
  },
  'sync-storage': (d): WidgetStatus | null => {
    if (d.sync.status !== 'ok') return null;
    return { text: '已占空间', tone: 'muted' };
  },

  /* ---------------- 首页 ---------------- */
  'home-pomodoro': (d): WidgetStatus | null => {
    const p = d.home.pomodoro;
    if (p.running && p.phase && p.phase !== 'idle') {
      if (p.phase === 'focus') return { text: t('专注中 · 剩 {n} 分钟', { n: Math.ceil(p.left / 60) }), tone: 'ok' };
      return { text: t('休息中'), tone: 'muted' };
    }
    const n = p.todayCount ?? p.done;
    return n > 0 ? { text: t('今日 {n} 个番茄', { n }), tone: 'muted' } : { text: t('还没开始专注'), tone: 'muted' };
  },
  'home-todo': (d): WidgetStatus | null => {
    const list = d.home.todos.filter((x) => !x.done);
    const overdue = list.filter((x) => x.overdue).length;
    if (!list.length) return { text: d.home.todos.length ? t('全部做完了 ✓') : t('还没有待办'), tone: 'ok' };
    if (overdue > 0) return { text: t('{n} 条待办 · 逾期 {o}', { n: list.length, o: overdue }), tone: 'warn' };
    return { text: t('{n} 条待办', { n: list.length }), tone: 'muted' };
  },
  'home-note': (): WidgetStatus => ({ text: t('Ctrl+Enter 记下'), tone: 'muted' }),
  'home-overview': (d): WidgetStatus | null => {
    const total = d.review.due + d.review.overdue + d.review.todayNew;
    if (total > 0) return { text: `待复习 ${total} 张`, tone: 'muted' };
    return { text: '今天节奏不错', tone: 'ok' };
  },
  'home-countdown': (d): WidgetStatus | null => {
    const c = d.home.countdown;
    if (!c?.date) return { text: t('还没设目标'), tone: 'muted' };
    if (c.overdue || c.days < 0) return { text: t('已过 {n} 天', { n: Math.abs(c.days) }), tone: 'muted' };
    return { text: t('还有 {n} 天', { n: c.days }), tone: c.days <= 7 ? 'warn' : 'muted' };
  },
  'home-today': (d): WidgetStatus | null => {
    const n = d.home.today.length;
    return n ? { text: `今天 ${n} 条动静`, tone: 'muted' } : { text: '今天还很安静', tone: 'muted' };
  },

  /* ---------------- BZ 工具 ---------------- */
  'bz-memo': (d): WidgetStatus | null => {
    const m = d.bz.memo;
    if (m.open <= 0) return { text: '没有待办', tone: 'ok' };
    if (m.overdue > 0) return { text: `${m.open} 条待办 · 逾期 ${m.overdue}`, tone: 'warn' };
    return { text: `${m.open} 条待办`, tone: 'muted' };
  },
  'bz-diary': (d): WidgetStatus | null => {
    const x = d.bz.diary;
    if (x.written) return { text: `今天已写 ${x.words} 字 ✓`, tone: 'ok' };
    return { text: '今天还没写', tone: 'muted' };
  },
  'bz-favorites': (d): WidgetStatus | null => {
    const n = d.bz.favorites.total;
    return n ? { text: `共 ${n} 个收藏`, tone: 'muted' } : { text: '还没有收藏', tone: 'muted' };
  },
  'bz-clipbook': (d): WidgetStatus | null => {
    const x = d.bz.clipbook;
    return x.readThisWeek > 0 ? { text: `本周读 ${x.readThisWeek} 篇`, tone: 'muted' } : { text: '本周还没读', tone: 'muted' };
  },
  'bz-belongings': (d): WidgetStatus | null => {
    const x = d.bz.belongings;
    return x.total > 0 ? { text: `${x.total} 件 · ${money(x.value)}`, tone: 'muted' } : { text: '还没有物品', tone: 'muted' };
  },
  'bz-cinema': (d): WidgetStatus | null => {
    const x = d.bz.cinema;
    if (x.doing > 0) return { text: `${x.doing} 部在看`, tone: 'ok' };
    return x.want > 0 ? { text: `想看 ${x.want} 部`, tone: 'muted' } : { text: '片单是空的', tone: 'muted' };
  },
  'bz-knowledge': (d): WidgetStatus | null => {
    const x = d.bz.knowledge;
    if (x.pending > 0) return { text: `待整理 ${x.pending} 条`, tone: 'warn' };
    return x.total > 0 ? { text: '全部整理完 ✓', tone: 'ok' } : { text: '知识盒是空的', tone: 'muted' };
  },
};

export const WIDGET_STATUS: Readonly<Record<string, WidgetStatusFn>> = MAP;

/** 组件状态摘要归一化：字符串 / 对象 / null 统一成 { text, tone } 或 null（空文本视为无摘要） */
export function widgetStatusOf(
  def: { id: string; status?: WidgetStatusFn },
  data: WorkbenchData,
  settings?: Record<string, string | number | boolean>,
): WidgetStatus | null {
  const fn = def.status ?? MAP[def.id];
  if (!fn) return null;
  let res: WidgetStatus | string | null | undefined;
  try { res = fn(data, settings); } catch { return null; }
  if (!res) return null;
  const st = typeof res === 'string' ? { text: res } : res;
  const text = (st.text || '').trim();
  if (!text) return null;
  return { text, tone: st.tone };
}