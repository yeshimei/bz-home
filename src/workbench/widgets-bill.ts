/* ============================================================
 * bz home · 工作台 · bz Bill（记账本）域小组件
 * 12 张卡：本月支出 / 记一笔 / 分类占比 / 近 6 月 / 预算 / 待审核 /
 * 最近流水 / 今日花费 / 花给谁 / 账单信箱 / 收支结余 / 消费节奏
 * 交互一律走 ctx.svc.act('bill', action, payload)，不直接写快照。
 * ============================================================
 */
import type {
  BillSnap,
  WidgetContext,
  WidgetSettingDef,
  WorkbenchWidgetDef,
} from './types';
import { setHtml } from '../ui/dom';

/* ---------------- 小工具 ---------------- */

function money(n: number): string {
  const v = Number(n) || 0;
  const neg = v < 0;
  const parts = Math.abs(v).toFixed(2).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + '¥' + parts[0] + '.' + parts[1];
}

function moneyInt(n: number): string {
  const v = Math.round(Number(n) || 0);
  const neg = v < 0;
  return (neg ? '-' : '') + '¥' + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 读数字设置项：脏值回落 default，夹到 [min, max] */
function settingNum(ctx: WidgetContext, key: string, fallback: number, min: number, max: number): number {
  const v = Number(ctx.settings?.[key]);
  const n = Number.isFinite(v) ? v : fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function mountState(ctx: WidgetContext, snap: BillSnap): void {
  const title = snap.status === 'missing' ? 'bz Bill 未启用'
    : snap.status === 'error' ? '读取失败'
      : '还没有账本';
  const sub = snap.message ?? (
    snap.status === 'missing' ? '安装并启用 bz-bill 后显示记账概览'
      : snap.status === 'error' ? '账本数据解析出错'
        : '记一笔或导入账单后出现在这里'
  );
  ctx.el.empty();
  const box = ctx.el.createDiv('bzhm-wb-state');
  box.createDiv('bzhm-wb-state-t').setText(title);
  box.createDiv('bzhm-wb-state-s').setText(sub);
}

function act(ctx: WidgetContext, action: string, payload?: Record<string, unknown>): void {
  const call = payload === undefined
    ? ctx.svc.act('bill', action)
    : ctx.svc.act('bill', action, payload);
  void call.then((res) => {
    ctx.svc.toast(res.message ?? (res.ok ? '已完成' : '操作失败'));
  });
}

const DEFAULT_CHIPS = ['餐饮', '交通', '购物', '居住'];

/** 只取支出前四类：四枚胶囊在 4 列卡宽（正文约 216px）里一行排满，不出现半截滚动条 */
function chipNames(snap: BillSnap): string[] {
  const names = snap.categories.map((c) => c.name).filter(Boolean);
  for (const d of DEFAULT_CHIPS) {
    if (names.length >= 4) break;
    if (!names.includes(d)) names.push(d);
  }
  return names.slice(0, 4);
}

/* ---------------- 1. 本月支出 ---------------- */

function mountMonth(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const expense = b.monthExpense;
  const income = b.monthIncome;
  const last = b.lastMonthExpense;
  const net = income - expense;
  const daily = expense / 30;
  const diff = last > 0 ? ((expense - last) / last) * 100 : 0;
  const down = diff <= 0;

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-month">
      <div class="bzhm-wb-bill-main">
        <div class="bzhm-wb-bill-big">${money(expense)}</div>
        <span class="bzhm-wb-bill-diff ${down ? 'is-down' : 'is-up'}">${down ? '↓' : '↑'}${Math.abs(diff).toFixed(1)}%</span>
      </div>
      <div class="bzhm-wb-bill-stats">
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">收入</span><span class="bzhm-wb-bill-stat-v">${money(income)}</span></div>
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">结余</span><span class="bzhm-wb-bill-stat-v">${money(net)}</span></div>
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">日均</span><span class="bzhm-wb-bill-stat-v">${money(daily)}</span></div>
      </div>
    </div>`);
}

/* ---------------- 1b. 收支结余 ---------------- */

function mountCashflow(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const income = b.monthIncome;
  const expense = b.monthExpense;
  const net = income - expense;
  const pos = net >= 0;
  const max = Math.max(income, expense, 1);
  const incW = (income / max) * 100;
  const expW = (expense / max) * 100;

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-cf">
      <div class="bzhm-wb-bill-cf-main">
        <div class="bzhm-wb-bill-big ${pos ? 'bzhm-wb-bill-is-in' : 'bzhm-wb-bill-is-out'}">${money(net)}</div>
        <span class="bzhm-wb-bill-label">本月结余</span>
      </div>
      <div class="bzhm-wb-bill-cf-bars">
        <div class="bzhm-wb-bill-cf-row">
          <span class="bzhm-wb-bill-cf-k">收入</span>
          <div class="bzhm-wb-bill-cf-track"><div class="bzhm-wb-bill-cf-fill is-in" style="width:${incW}%"></div></div>
          <span class="bzhm-wb-bill-cf-v">${money(income)}</span>
        </div>
        <div class="bzhm-wb-bill-cf-row">
          <span class="bzhm-wb-bill-cf-k">支出</span>
          <div class="bzhm-wb-bill-cf-track"><div class="bzhm-wb-bill-cf-fill" style="width:${expW}%"></div></div>
          <span class="bzhm-wb-bill-cf-v">${money(expense)}</span>
        </div>
      </div>
    </div>`);
}

/* ---------------- 2. 记一笔 ---------------- */

function mountQuickAdd(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  if (b.status === 'missing' || b.status === 'error') {
    mountState(ctx, b);
    return;
  }
  /* 空账本也要能记第一笔：填完金额交给 bz-bill 的 importManualEntry 建账 */
  const chips = chipNames(b);
  let selCat = chips[0] ?? '';

  const render = (): void => {
    setHtml(ctx.el, `
      <div class="bzhm-wb-bill-root">
        <div class="bzhm-wb-bill-field">
          <input class="bzhm-wb-bill-input bzhm-wb-bill-amount" type="number" inputmode="decimal" placeholder="金额" min="0" step="0.01">
        </div>
        <div class="bzhm-wb-bill-chips">${chips.map((cat) => `
          <button type="button" class="bzhm-wb-bill-chip ${cat === selCat ? 'is-on' : ''}" data-cat="${ctx.esc(cat)}">
            <span class="bzhm-wb-bill-dot"></span>${ctx.esc(cat)}
          </button>`).join('')}
        </div>
        <div class="bzhm-wb-bill-field">
          <input class="bzhm-wb-bill-input bzhm-wb-bill-merchant" type="text" placeholder="商户" maxlength="24">
        </div>
        <div class="bzhm-wb-bill-actions">
          <button type="button" class="bzhm-wb-bill-btn" data-action="save">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
            记一笔
          </button>
        </div>
      </div>`);
  };
  render();

  const amountInput = ctx.el.querySelector<HTMLInputElement>('.bzhm-wb-bill-amount');
  const merchantInput = ctx.el.querySelector<HTMLInputElement>('.bzhm-wb-bill-merchant');
  amountInput?.addEventListener('focus', () => amountInput.select());

  ctx.el.addEventListener('click', (e: Event) => {
    const chip = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
    if (chip) {
      selCat = chip.dataset.cat ?? '';
      render();
      return;
    }
    if (!(e.target as HTMLElement).closest('[data-action="save"]')) return;

    const amt = Number(amountInput?.value);
    if (!Number.isFinite(amt) || amt <= 0) {
      ctx.svc.toast('填一下金额');
      return;
    }
    const merchant = merchantInput?.value.trim() || selCat;
    void ctx.svc.act('bill', 'add-txn', {
      amount: amt,
      merchant,
      flow: 'expense',
      description: selCat,
    }).then((res) => {
      ctx.svc.toast(res.message ?? (res.ok ? '已记一笔' : '操作失败'));
      if (res.ok) {
        ctx.svc.log('bill', `记了一笔 · ${selCat} · ${money(amt)}`);
      }
    });
  });
}

/* ---------------- 3. 分类占比 ---------------- */

function mountDonut(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const topN = settingNum(ctx, 'topN', 6, 2, 8);
  const top = b.categories.slice(0, topN);
  const restValue = b.categories.slice(topN).reduce((s, c) => s + Math.max(c.value, 0), 0);
  const cats = restValue > 0
    ? [...top, { name: '其他', value: restValue, color: 'var(--wb-dim)' }]
    : [...top];
  const R = 50;
  const C = 2 * Math.PI * R;
  const total = cats.reduce((s, c) => s + Math.max(c.value, 0), 0);

  const render = (active: number): void => {
    let acc = 0;
    const segs = cats.map((c) => {
      const v = Math.max(c.value, 0);
      const frac = total > 0 ? v / total : 0;
      const len = Math.max(frac * C - 3, 0);
      const seg = {
        name: c.name,
        color: c.color ?? 'var(--wb-dim)',
        value: v,
        dash: `${len} ${C - len}`,
        offset: C - acc,
        frac,
      };
      acc += frac * C;
      return seg;
    });

    setHtml(ctx.el, `
      <div class="bzhm-wb-bill-donut-wrap">
        <div class="bzhm-wb-bill-donut-svgbox">
          <svg class="bzhm-wb-bill-donut-svg" viewBox="0 0 120 120">
            ${segs.map((s, i) => `
              <circle data-i="${i}" cx="60" cy="60" r="${R}" fill="none" stroke="${s.color}"
                stroke-width="${active === i ? 14 : 10}" stroke-dasharray="${s.dash}"
                stroke-dashoffset="${s.offset}" transform="rotate(-90 60 60)"
                style="opacity:${active === -1 || active === i ? 1 : 0.3}"></circle>`).join('')}
          </svg>
          <div class="bzhm-wb-bill-donut-center">
            <div class="bzhm-wb-bill-donut-cname">${active === -1 ? '本月支出' : ctx.esc(segs[active]?.name ?? '')}</div>
            <div class="bzhm-wb-bill-donut-cval">${active === -1 ? money(b.monthExpense) : money(segs[active]?.value ?? 0)}</div>
          </div>
        </div>
        <div class="bzhm-wb-bill-donut-legend">
          ${segs.map((s, i) => {
            const pct = total > 0 ? Math.round(s.frac * 100) : 0;
            return `<div class="bzhm-wb-bill-lg-row" data-i="${i}">
              <span class="bzhm-wb-bill-dot" style="background:${s.color}"></span>
              <span class="bzhm-wb-bill-lg-name">${ctx.esc(s.name)}</span>
              <span class="bzhm-wb-bill-lg-val">${moneyInt(s.value)} · ${pct}%</span>
            </div>`;
          }).join('')}
        </div>
      </div>`);
  };

  render(-1);

  ctx.el.addEventListener('mouseover', (e: Event) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (node) render(Number(node.dataset.i));
  });
  ctx.el.addEventListener('mouseout', (e: Event) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (node) render(-1);
  });
}

/* ---------------- 4. 近 6 月 ---------------- */

function mountTrend(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const months = settingNum(ctx, 'months', 6, 3, 12);
  const data = b.trend.slice(-months);
  const n = data.length;
  const maxV = Math.max(0, ...data.map((t) => t.v));
  const W = 340;
  const H = 140;
  const top = 18;
  const bottom = 20;
  const baseY = H - bottom;
  const plotH = baseY - top;
  const slot = n > 0 ? W / n : W;
  const barW = Math.min(26, slot * 0.46);

  const bars = data.map((t, i) => {
    const h = maxV > 0 ? (t.v / maxV) * plotH : 0;
    const x = i * slot + (slot - barW) / 2;
    const y = baseY - h;
    const isCur = i === n - 1;
    return `<rect data-i="${i}" x="${x}" y="${y}" width="${barW}" height="${h}" rx="5"
      fill="${isCur ? 'var(--wb-c-bill)' : 'color-mix(in srgb, var(--wb-c-bill) 22%, transparent)'}"></rect>
      <text x="${x + barW / 2}" y="${baseY + 16}" text-anchor="middle" font-family="var(--wb-sans)" font-size="11.5" fill="var(--wb-dim)">${ctx.esc(t.m)}</text>`;
  }).join('');

  const maxIdx = data.findIndex((t) => t.v === maxV);
  const maxBarX = maxIdx >= 0 ? maxIdx * slot + barW / 2 : 0;
  const maxBarY = baseY - plotH - 6;

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-trend-root">
      <svg class="bzhm-wb-bill-trend-svg" viewBox="0 0 ${W} ${H}">
        ${bars}
        <text x="${maxBarX}" y="${maxBarY}" text-anchor="middle" font-family="var(--wb-mono)" font-size="12" fill="var(--wb-dim)">${moneyInt(maxV)}</text>
        <text class="bzhm-wb-bill-trend-tip" visibility="hidden" text-anchor="middle" font-family="var(--wb-mono)" font-size="11" fill="var(--wb-card)"></text>
      </svg>
    </div>`);

  const svg = ctx.el.querySelector<SVGElement>('.bzhm-wb-bill-trend-svg');
  const tip = svg?.querySelector<SVGTextElement>('.bzhm-wb-bill-trend-tip');
  ctx.el.addEventListener('mouseover', (e: Event) => {
    const rect = (e.target as HTMLElement).closest<SVGRectElement>('rect[data-i]');
    if (!rect || !tip) return;
    const i = Number(rect.dataset.i);
    const t = data[i];
    if (!t) return;
    const x = Number(rect.getAttribute('x'));
    const y = Number(rect.getAttribute('y'));
    tip.setAttribute('x', String(x + barW / 2));
    tip.setAttribute('y', String(y - 6));
    tip.textContent = `${t.m} · ${money(t.v)}`;
    tip.setAttribute('visibility', 'visible');
  });
  ctx.el.addEventListener('mouseout', (e: Event) => {
    const rect = (e.target as HTMLElement).closest<SVGRectElement>('rect[data-i]');
    if (!rect || !tip) return;
    tip.setAttribute('visibility', 'hidden');
  });
}

/* ---------------- 5. 预算 ---------------- */

function mountBudget(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const budget = b.budget;
  const expense = b.monthExpense;
  const pct = budget > 0 ? (expense / budget) * 100 : 0;
  const left = budget - expense;
  const cls = pct > 100 ? 'is-over' : pct > 90 ? 'is-warn' : '';

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-budget">
      <div class="bzhm-wb-bill-budget-row">
        <span class="bzhm-wb-bill-budget-left ${cls}">${left >= 0 ? `剩余 ${money(left)}` : `超支 ${money(-left)}`}</span>
        <span class="bzhm-wb-bill-budget-pct">${Math.round(pct)}%</span>
      </div>
      <div class="bzhm-wb-bill-budget-bar">
        <div class="bzhm-wb-bill-budget-fill ${cls}" style="width:${Math.min(pct, 100)}%"></div>
      </div>
    </div>`);
}

/* ---------------- 5b. 消费节奏 ---------------- */

function mountPace(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const elapsed = b.elapsedDays > 0 ? b.elapsedDays : 1;
  const total = b.totalDays > 0 ? b.totalDays : elapsed;
  const spent = b.monthExpense;
  const daily = spent / elapsed;
  const projected = daily * total;
  const hasBudget = b.budget > 0;
  const pct = hasBudget ? (spent / b.budget) * 100 : 0;
  const left = b.budget - spent;
  const cls = !hasBudget ? '' : pct > 100 ? 'is-over' : pct > 90 ? 'is-warn' : '';
  const forecast = projected - b.budget;
  const forecastText = !hasBudget ? '' : forecast <= 0
    ? `预计结余 ${money(-forecast)}`
    : `预计超支 ${money(forecast)}`;
  const lastText = b.lastMonthExpense > 0 ? `上月全月 ${money(b.lastMonthExpense)}` : '';
  const foot = [forecastText, lastText].filter(Boolean).join(' · ') || '未设预算';

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-pace">
      <div class="bzhm-wb-bill-pace-head">
        <span class="bzhm-wb-bill-label">${hasBudget ? '预算进度' : '支出节奏'}</span>
        <span class="bzhm-wb-bill-pace-pct ${cls}">${hasBudget ? `${Math.round(pct)}%` : `${elapsed}/${total} 天`}</span>
      </div>
      ${hasBudget ? `<div class="bzhm-wb-bill-budget-bar"><div class="bzhm-wb-bill-budget-fill ${cls}" style="width:${Math.min(pct, 100)}%"></div></div>` : ''}
      <div class="bzhm-wb-bill-pace-stats">
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">已花</span><span class="bzhm-wb-bill-stat-v">${money(spent)}</span></div>
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">日均</span><span class="bzhm-wb-bill-stat-v">${money(daily)}</span></div>
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">预计月底</span><span class="bzhm-wb-bill-stat-v">${money(projected)}</span></div>
        ${hasBudget ? `<div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">${left >= 0 ? '剩余' : '超支'}</span><span class="bzhm-wb-bill-stat-v ${cls}">${money(Math.abs(left))}</span></div>` : ''}
      </div>
      <div class="bzhm-wb-bill-pace-foot">${ctx.esc(foot)}</div>
    </div>`);
}

/* ---------------- 6. 待审核 ---------------- */

function mountPending(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const list = b.pending.slice(0, 3);

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root">
      <div class="bzhm-wb-bill-pend-stats">
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">待审核</span><span class="bzhm-wb-bill-pend-num">${b.pendingReview}</span></div>
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">需要判断</span><span class="bzhm-wb-bill-pend-num">${b.needJudge}</span></div>
      </div>
      <div class="bzhm-wb-bill-pend-list bzhm-wb-bill-pend-rows">
        ${list.length === 0 ? '<div class="bzhm-wb-bill-empty">全部处理完了</div>' : list.map((p) => `
          <div class="bzhm-wb-bill-row" data-id="${ctx.esc(p.id)}">
            <div class="bzhm-wb-bill-row-main">
              <span class="bzhm-wb-bill-row-name">${ctx.esc(p.merchant)}</span>
              <span class="bzhm-wb-bill-row-sub">${ctx.esc(p.guess)}</span>
            </div>
            <span class="bzhm-wb-bill-row-amt is-out">${money(p.amount)}</span>
          </div>`).join('')}
      </div>
      <div class="bzhm-wb-bill-pend-foot">
        <button type="button" class="bzhm-wb-bill-mini-btn" data-action="review">去审核</button>
      </div>
    </div>`);

  ctx.el.addEventListener('click', (e: Event) => {
    const target = e.target as HTMLElement;
    if (!target.closest('[data-action="review"]')) return;
    act(ctx, 'open-review');
  });
}

/* ---------------- 7. 最近流水 ---------------- */

function mountRecent(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  let filter = 'all';

  const render = (): void => {
    const count = settingNum(ctx, 'count', 5, 3, 8);
    const rows = b.recent.filter((r) => {
      if (filter === 'income') return r.amount > 0;
      if (filter === 'expense') return r.amount < 0;
      return true;
    }).slice(0, count);

    setHtml(ctx.el, `
      <div class="bzhm-wb-bill-root">
        <div class="bzhm-wb-bill-tabs">
          <button type="button" class="bzhm-wb-bill-tab ${filter === 'all' ? 'is-on' : ''}" data-f="all">全部</button>
          <button type="button" class="bzhm-wb-bill-tab ${filter === 'expense' ? 'is-on' : ''}" data-f="expense">支出</button>
          <button type="button" class="bzhm-wb-bill-tab ${filter === 'income' ? 'is-on' : ''}" data-f="income">收入</button>
        </div>
        <div class="bzhm-wb-bill-pend-list">
          ${rows.length === 0 ? '<div class="bzhm-wb-bill-empty">没有记录</div>' : rows.map((r) => {
            const inFlow = r.amount > 0;
            return `<div class="bzhm-wb-bill-row">
              <div class="bzhm-wb-bill-row-main">
                <span class="bzhm-wb-bill-row-name">${ctx.esc(r.merchant)}</span>
                <span class="bzhm-wb-bill-row-sub">${ctx.esc(r.cat)} · ${ctx.esc(r.time)}</span>
              </div>
              <span class="bzhm-wb-bill-row-amt ${inFlow ? 'is-in' : 'is-out'}">${inFlow ? '+' : ''}${money(r.amount)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`);
  };

  render();

  ctx.el.addEventListener('click', (e: Event) => {
    const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-f]');
    if (!tab) return;
    filter = tab.dataset.f ?? 'all';
    render();
  });
}

/* ---------------- 8. 今日花费 ---------------- */

function mountToday(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const daily = b.monthExpense / 30;
  const ratio = daily > 0 ? b.todaySpent / daily : 0;
  const over = b.todaySpent > daily;
  const diff = Math.abs(b.todaySpent - daily);

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-today">
      <div class="bzhm-wb-bill-big">${money(b.todaySpent)}</div>
      <div class="bzhm-wb-bill-today-bar"><div class="bzhm-wb-bill-today-fill" style="width:${Math.min(ratio, 1) * 100}%"></div></div>
      <div class="bzhm-wb-bill-today-sub">
        <span>日均 ${money(daily)}</span>
        <span class="${over ? 'is-over' : ''}">${over ? '超出' : '低于'} ${money(diff)}</span>
      </div>
    </div>`);
}

/* ---------------- 9. 花给谁 ---------------- */

function mountTop(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const list = b.merchants.slice(0, 3);
  const sum = list.reduce((s, m) => s + m.v, 0);

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root">
      <div class="bzhm-wb-bill-top-list">
        ${list.map((m, i) => {
          const share = sum > 0 ? m.v / sum : 0;
          return `<div class="bzhm-wb-bill-top-row">
            <div class="bzhm-wb-bill-top-line">
              <span class="bzhm-wb-bill-top-rank">${i + 1}</span>
              <span class="bzhm-wb-bill-top-name">${ctx.esc(m.name)}</span>
              <span class="bzhm-wb-bill-top-amt">${money(m.v)}</span>
            </div>
            <div class="bzhm-wb-bill-top-bar"><div class="bzhm-wb-bill-top-fill ${i === 0 ? 'is-first' : ''}" style="width:${share * 100}%"></div></div>
          </div>`;
        }).join('')}
      </div>
    </div>`);
}

/* ---------------- 10. 账单信箱 ---------------- */

function mountImport(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  if (b.status === 'missing' || b.status === 'error') {
    mountState(ctx, b);
    return;
  }
  /* 空账本照样能选文件 / 拖入账单，导入后由 bz-bill 建账 */
  const timers: number[] = [];

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root">
      <input class="bzhm-wb-bill-import-file" type="file" multiple>
      <div class="bzhm-wb-bill-import-zone" data-action="zone">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="color:var(--wb-dim)">
          <path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>
        </svg>
        <span class="bzhm-wb-bill-import-title">拖入账单文件，或点此选择</span>
      </div>
      <span class="bzhm-wb-bill-import-count">信箱待导入 ${b.inboxCount} 份</span>
    </div>`);

  const fileInput = ctx.el.querySelector<HTMLInputElement>('.bzhm-wb-bill-import-file');
  const zone = ctx.el.querySelector('.bzhm-wb-bill-import-zone');

  const importFiles = (files: ArrayLike<File> | null | undefined): void => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    void (async () => {
      try {
        const payload: Array<{ name: string; bytes: Uint8Array }> = [];
        for (const f of list) {
          payload.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
        }
        const res = await ctx.svc.act('bill', 'import-files', { files: payload });
        if (!res.ok && res.message) ctx.svc.toast(res.message);
      } catch (err) {
        ctx.svc.toast(err instanceof Error ? err.message : '导入失败');
      }
    })();
  };

  zone?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => importFiles(fileInput.files));
  ctx.el.addEventListener('dragover', (e: Event) => e.preventDefault());
  ctx.el.addEventListener('drop', (e: DragEvent) => {
    e.preventDefault();
    importFiles(e.dataTransfer?.files ?? null);
  });

  ctx.onCleanup(() => {
    timers.forEach((t) => window.clearTimeout(t));
    timers.length = 0;
  });
}

/* ---------------- 注册表 ---------------- */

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
    domain: 'bill',
    name,
    desc,
    w,
    h,
    minW,
    minH,
    settings,
    mount: (ctx: WidgetContext) => {
      /* 空账本仍允许「记一笔」「账单信箱」建账，其余统计卡显示诚实空态 */
      const allowEmpty = id === 'bill-quick-add' || id === 'bill-import';
      if (ctx.data.bill.status !== 'ok' && !(allowEmpty && ctx.data.bill.status === 'empty')) {
        mountState(ctx, ctx.data.bill);
        return;
      }
      inner(ctx);
    },
  };
}

export const BILL_WIDGETS: WorkbenchWidgetDef[] = [
  def('bill-month', '本月支出', '支出、收入、结余与日均一览', 6, 2, 4, 2, mountMonth),
  def('bill-quick-add', '记一笔', '快速录入一笔支出', 4, 3, 4, 3, mountQuickAdd),
  def('bill-donut', '分类占比', '环形图看各类支出结构', 4, 3, 4, 3, mountDonut, [
    { key: 'topN', label: '前 N 类', type: 'number', default: 6, min: 2, max: 8, step: 1 },
  ]),
  def('bill-trend', '支出走势', '支出柱状走势', 6, 3, 4, 3, mountTrend, [
    {
      key: 'months', label: '显示月数', type: 'select', default: '6',
      options: [
        { label: '3 个月', value: '3' },
        { label: '6 个月', value: '6' },
        { label: '12 个月', value: '12' },
      ],
    },
  ]),
  def('bill-budget', '预算', '本月预算执行进度', 3, 2, 3, 2, mountBudget),
  def('bill-pending', '待审核', '确认待审核流水', 4, 3, 4, 3, mountPending),
  def('bill-recent', '最近流水', '最新收支记录', 4, 3, 4, 3, mountRecent, [
    { key: 'count', label: '显示条数', type: 'number', default: 5, min: 3, max: 8, step: 1 },
  ]),
  def('bill-today', '今日花费', '今日支出与日均对比', 3, 2, 3, 2, mountToday),
  def('bill-top', '花给谁', '商户消费排行 Top 3', 3, 3, 3, 3, mountTop),
  def('bill-import', '账单信箱', '导入账单文件并自动归类', 4, 3, 4, 3, mountImport),
  def('bill-cashflow', '收支结余', '本月收入、支出与结余一览', 4, 2, 3, 2, mountCashflow),
  def('bill-pace', '消费节奏', '预算进度与月底落点推算', 4, 3, 3, 2, mountPace),
];
