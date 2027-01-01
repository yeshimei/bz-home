/* ============================================================
 * bz home · 工作台 · bz Bill（记账本）域小组件
 * 12 张卡：本月支出 / 记一笔 / 分类占比 / 近 6 月 / 预算 / 待审核 /
 * 最近流水 / 今日花费 / 花给谁 / 账单信箱 / 收支结余 / 消费节奏
 * 交互一律走 ctx.svc.act('bill', action, payload)，不直接写快照。
 * ============================================================
 */
import type {
  BillCatOption,
  BillSnap,
  WidgetContext,
  WorkbenchWidgetDef,
} from './types';
import { setHtml } from '../ui/dom';
import { createWidgetDef, listenCard as listen, runWidgetAction } from './widget-def';
import { locale, t as tr } from '../i18n';
import { billCurrencySymbol } from './currency';

/* ---------------- 小工具 ---------------- */

function money(n: number): string {
  const v = Number(n) || 0;
  const neg = v < 0;
  const parts = Math.abs(v).toFixed(2).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + billCurrencySymbol() + parts[0] + '.' + parts[1];
}

function moneyInt(n: number): string {
  const v = Math.round(Number(n) || 0);
  const neg = v < 0;
  return (neg ? '-' : '') + billCurrencySymbol() + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 读数字设置项：脏值回落 default，夹到 [min, max] */
function settingNum(ctx: WidgetContext, key: string, fallback: number, min: number, max: number): number {
  const v = Number(ctx.settings?.[key]);
  const n = Number.isFinite(v) ? v : fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function mountState(ctx: WidgetContext, snap: BillSnap): void {
  const title = snap.status === 'missing' ? tr('bz Bill 未启用')
    : snap.status === 'error' ? tr('读取失败')
      : tr('还没有账本');
  const sub = snap.message ?? (
    snap.status === 'missing' ? '安装并启用 bz-bill 后显示记账概览'
      : snap.status === 'error' ? '账本数据解析出错'
        : '记一笔或导入账单后出现在这里'
  );
  ctx.el.empty();
  const box = ctx.el.createDiv('bzhm-wb-state');
  box.createDiv('bzhm-wb-state-t').setText(title);
  box.createDiv('bzhm-wb-state-s').setText(sub);
  if (snap.status === 'empty') {
    const btn = box.createEl('button', { cls: 'bzhm-wb-bill-mini-btn bzhm-wb-state-cta', text: tr('记第一笔') });
    btn.addEventListener('click', () => act(ctx, 'open-entry'));
  }
}

function act(ctx: WidgetContext, action: string, payload?: Record<string, unknown>): void {
  runWidgetAction(ctx, 'bill', action, payload);
}

/* ---------------- 1. 本月支出 ---------------- */

function mountMonth(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const expense = b.monthExpense;
  const income = b.monthIncome;
  const net = income - expense;
  const elapsed = b.elapsedDays > 0 ? b.elapsedDays : 1;
  const daily = expense / elapsed;
  /* 环比拿「上月 1 日到今天同号」比，不再拿整月上月比月中本月 */
  const lastSame = b.lastMonthSamePeriod ?? b.lastMonthExpense;
  const hasSame = lastSame > 0;
  const diff = hasSame ? ((expense - lastSame) / lastSame) * 100 : 0;
  const down = diff <= 0;
  const inc = (b.incomeCats ?? []).slice(0, 2);
  const incTotal = income > 0 ? income : 1;
  const incText = inc.length
    ? inc.map((c) => `${c.name} ${Math.round((c.value / incTotal) * 100)}%`).join(' · ')
    : '';
  const hasBudget = b.budget > 0;
  const left = b.budget - expense;

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-month bzhm-wb-bill-click" data-action="bills" title="点击打开账单">
      <div class="bzhm-wb-bill-month-top">
        <div class="bzhm-wb-bill-month-main">
          <div class="bzhm-wb-bill-big">${money(expense)}</div>
          <span class="bzhm-wb-bill-diff ${down ? 'is-down' : 'is-up'}">${hasSame ? `${down ? '↓' : '↑'}${Math.abs(diff).toFixed(1)}% 较上月同期` : '本月支出'}</span>
        </div>
        <div class="bzhm-wb-bill-month-side">
          <span>截至今天日均 <b>${money(daily)}</b></span>
          <span>收入 ${moneyInt(income)} · 结余 <b class="${net < 0 ? 'bzhm-wb-bill-is-out' : 'bzhm-wb-bill-is-in'}">${moneyInt(net)}</b></span>
        </div>
      </div>
      <div class="bzhm-wb-bill-month-foot">
        ${hasBudget
          ? `<span class="bzhm-wb-bill-month-chip ${left < 0 ? 'is-over' : ''}">${left < 0 ? `预算超支 ${moneyInt(-left)}` : `预算还剩 ${moneyInt(left)}`}</span>`
          : ''}
        ${incText ? `<span class="bzhm-wb-bill-month-chip">收入构成 ${ctx.esc(incText)}</span>` : ''}
        <span class="bzhm-wb-bill-month-go">账单 <i>→</i></span>
      </div>
    </div>`);
  listen(ctx, 'click', (e: Event) => {
    if ((e.target as HTMLElement).closest('[data-action="bills"]')) act(ctx, 'open-bills');
  });
}

/* ---------------- 2. 记一笔 ---------------- */

type QaFlow = 'expense' | 'income' | 'refund' | 'transfer';

const QA_FLOWS: Array<{ id: QaFlow; label: string }> = [
  { id: 'expense', label: '支出' },
  { id: 'income', label: '收入' },
  { id: 'refund', label: '退款' },
  { id: 'transfer', label: '转账' },
];

interface QaDone {
  amount: number;
  label: string;
}

interface QaState {
  amount: string;
  merchant: string;
  flow: QaFlow;
  /** 选中的末级分类 id（二级分类优先）；空 = 让 bz-bill 自动归类 */
  catId: string;
  moreOpen: boolean;
  date: string;
  time: string;
  payMethod: string;
  payTouched: boolean;
  note: string;
  busy: boolean;
  error: string;
  done: QaDone | null;
  listId: string;
}

/* 卡片本地状态按 ctx.el 存：数据刷新导致整个工作台重挂时，正在填的内容不丢 */
const QA_STATE = new WeakMap<HTMLElement, QaState>();
let qaListSeq = 0;

function flowLabel(f: QaFlow): string {
  return tr(QA_FLOWS.find((x) => x.id === f)?.label ?? '支出');
}

function kindOfFlow(f: QaFlow): string {
  return f === 'refund' ? 'expense' : f;
}

function catOptsOf(b: BillSnap): BillCatOption[] {
  return Array.isArray(b.catOptions) ? b.catOptions : [];
}

/** 常用胶囊：本月花过的同类一级分类排在前面，取前 4 个；已选的不在常用里也补进去保证选中态可见 */
function qaChipList(b: BillSnap, flow: QaFlow, catId: string): BillCatOption[] {
  const kind = kindOfFlow(flow);
  const all = catOptsOf(b);
  const roots = all.filter((o) => o.kind === kind && !o.parentId);
  const sorted = [...roots].sort((a, c) => (c.monthValue ?? 0) - (a.monthValue ?? 0));
  const top = sorted.slice(0, 4);
  if (catId && !top.some((o) => o.id === catId)) {
    const sel = all.find((o) => o.id === catId);
    if (sel && sel.kind === kind) top.push(sel);
  }
  return top;
}

function qaChipsHtml(ctx: WidgetContext, b: BillSnap, st: QaState): string {
  const list = qaChipList(b, st.flow, st.catId);
  const chips = list.map((o) => `
    <button type="button" class="bzhm-wb-bill-chip${o.id === st.catId ? ' is-on' : ''}" data-chip="${ctx.esc(o.id)}">
      <span class="bzhm-wb-bill-dot"></span>${ctx.esc(o.name)}
    </button>`).join('');
  const hasMore = catOptsOf(b).some((o) => o.kind === kindOfFlow(st.flow));
  const moreBtn = hasMore
    ? `<button type="button" class="bzhm-wb-bill-chip bzhm-wb-bill-qa-morechip${st.moreOpen ? ' is-on' : ''}" data-more>${st.moreOpen ? tr('收起') : tr('更多…')}</button>`
    : '';
  return chips + moreBtn;
}

function qaCatSelectHtml(ctx: WidgetContext, b: BillSnap, flow: QaFlow): string {
  const kind = kindOfFlow(flow);
  const opts = catOptsOf(b).filter((o) => o.kind === kind);
  const roots = opts.filter((o) => !o.parentId);
  const rootIds = new Set(roots.map((r) => r.id));
  const opt = (o: BillCatOption): string => `<option value="${ctx.esc(o.id)}">${ctx.esc(o.name)}</option>`;
  let html = `<option value="">${tr('自动归类')}</option>`;
  for (const r of roots) {
    const kids = opts.filter((o) => o.parentId === r.id);
    if (kids.length === 0) html += opt(r);
    else html += `<optgroup label="${ctx.esc(r.name)}">${opt(r)}${kids.map(opt).join('')}</optgroup>`;
  }
  for (const o of opts) {
    if (o.parentId && !rootIds.has(o.parentId)) html += opt(o);
  }
  return html;
}

function qaPaySelectHtml(ctx: WidgetContext, b: BillSnap): string {
  const list = Array.isArray(b.payMethods) ? b.payMethods : [];
  const opts = list.filter(Boolean).map((m) => `<option value="${ctx.esc(m)}">${ctx.esc(m)}</option>`).join('');
  return `<option value="">${tr('不指定')}</option>${opts}`;
}

function focusQa(ctx: WidgetContext, sel: string): void {
  const inp = ctx.el.querySelector<HTMLInputElement>(sel);
  if (!inp) return;
  inp.focus();
  if (inp.type !== 'date' && inp.type !== 'time') inp.select?.();
}

function renderQa(ctx: WidgetContext, st: QaState): void {
  const el = ctx.el;
  const b = ctx.data.bill;
  const q = <T extends HTMLElement>(sel: string): T | null => el.querySelector<T>(sel);
  const formPane = q('[data-pane="form"]');
  const donePane = q('[data-pane="done"]');
  if (!formPane || !donePane) return;

  const isDone = st.done !== null;
  formPane.toggleAttribute('hidden', isDone);
  donePane.toggleAttribute('hidden', !isDone);

  el.querySelectorAll<HTMLElement>('[data-flow]').forEach((btn) => {
    btn.classList.toggle('is-on', btn.dataset.flow === st.flow);
  });

  const chipsBox = q('.bzhm-wb-bill-qa-chips');
  if (chipsBox) setHtml(chipsBox, qaChipsHtml(ctx, b, st));

  const more = q('.bzhm-wb-bill-qa-more');
  if (more) more.toggleAttribute('hidden', !st.moreOpen || isDone);
  const root = q('.bzhm-wb-bill-qa');
  if (root) root.classList.toggle('is-more', st.moreOpen && !isDone);

  const catSel = q<HTMLSelectElement>('.bzhm-wb-bill-qa-cat');
  if (catSel) {
    setHtml(catSel, qaCatSelectHtml(ctx, b, st.flow));
    catSel.value = st.catId;
  }

  const paySel = q<HTMLSelectElement>('.bzhm-wb-bill-qa-pay');
  if (paySel) {
    setHtml(paySel, qaPaySelectHtml(ctx, b));
    paySel.value = st.payMethod;
  }

  const mlist = q<HTMLDataListElement>('.bzhm-wb-bill-qa-mlist');
  if (mlist) {
    const names = Array.isArray(b.recentMerchants) ? b.recentMerchants.filter(Boolean) : [];
    setHtml(mlist, names.map((n) => `<option value="${ctx.esc(n)}"></option>`).join(''));
  }

  const syncVal = (sel: string, val: string): void => {
    const node = q<HTMLInputElement>(sel);
    if (node && node.value !== val) node.value = val;
  };
  syncVal('.bzhm-wb-bill-qa-amount', st.amount);
  syncVal('.bzhm-wb-bill-qa-merchant', st.merchant);
  syncVal('.bzhm-wb-bill-qa-date', st.date);
  syncVal('.bzhm-wb-bill-qa-time', st.time);
  syncVal('.bzhm-wb-bill-qa-note', st.note);
  if (paySel && paySel.value !== st.payMethod) paySel.value = st.payMethod;
  if (catSel && catSel.value !== st.catId) catSel.value = st.catId;

  el.querySelectorAll<HTMLElement>('.bzhm-wb-bill-qa-err').forEach((node) => {
    node.textContent = st.error;
    node.toggleAttribute('hidden', !st.error);
  });
  el.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((saveBtn) => {
    saveBtn.disabled = st.busy;
    saveBtn.textContent = st.busy ? tr('记着…') : tr('记一笔');
  });

  if (st.done) {
    const t = q('.bzhm-wb-bill-qa-done-t');
    const s = q('.bzhm-wb-bill-qa-done-s');
    if (t) t.textContent = tr('已记一笔 · {amount}', { amount: money(st.done.amount) });
    if (s) s.textContent = st.done.label;
  }
}

function qaSubmit(ctx: WidgetContext, st: QaState): void {
  if (st.busy) return;
  const raw = st.amount.trim();
  const amt = Number(raw);
  if (!raw) {
    st.error = tr('先填金额');
    renderQa(ctx, st);
    focusQa(ctx, '.bzhm-wb-bill-qa-amount');
    return;
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    st.error = tr('金额要大于 0');
    renderQa(ctx, st);
    focusQa(ctx, '.bzhm-wb-bill-qa-amount');
    return;
  }
  const b = ctx.data.bill;
  const sel = catOptsOf(b).find((o) => o.id === st.catId);
  const catName = sel?.name ?? '';
  const merchant = st.merchant.trim() || catName || flowLabel(st.flow);
  const payload: Record<string, unknown> = { amount: amt, merchant, flow: st.flow };
  if (sel) {
    /* bz-bill 手录口径：二级分类时 categoryId 存一级、subCategoryId 存二级；只有一级时只传 categoryId */
    if (sel.parentId) {
      payload.categoryId = sel.parentId;
      payload.subCategoryId = sel.id;
    } else {
      payload.categoryId = sel.id;
    }
  }
  if (st.date) payload.date = st.date;
  if (st.time) payload.time = st.time;
  if (st.payMethod) payload.payMethod = st.payMethod;
  if (st.note.trim()) payload.note = st.note.trim();

  st.busy = true;
  st.error = '';
  renderQa(ctx, st);
  void ctx.svc.act('bill', 'add-txn', payload).then((res) => {
    st.busy = false;
    if (res.ok) {
      st.done = { amount: amt, label: `${flowLabel(st.flow)} · ${catName || tr('未分类')}` };
      st.moreOpen = false;
      st.amount = '';
      st.merchant = '';
      st.note = '';
      st.date = '';
      st.time = '';
      ctx.svc.log('bill', `记了一笔 · ${catName || flowLabel(st.flow)} · ${money(amt)}`);
    } else {
      st.error = res.message || tr('没记上，再试一次');
    }
    renderQa(ctx, st);
  }).catch((err: unknown) => {
    st.busy = false;
    st.error = err instanceof Error ? err.message : tr('没记上，再试一次');
    renderQa(ctx, st);
  });
}

function mountQuickAdd(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  if (b.status === 'missing' || b.status === 'error') {
    mountState(ctx, b);
    return;
  }
  const el = ctx.el;
  let st = QA_STATE.get(el);
  /* 卡片被其它状态覆写过（锁定 / 报错 / 缺插件）会清掉已建 DOM：状态还在但壳子没了就重建，不拿旧状态硬套 */
  if (st && !el.querySelector('.bzhm-wb-bill-qa')) {
    QA_STATE.delete(el);
    st = undefined;
  }
  if (!st) {
    st = {
      amount: '',
      merchant: '',
      flow: 'expense',
      catId: '',
      moreOpen: false,
      date: '',
      time: '',
      payMethod: '',
      payTouched: false,
      note: '',
      busy: false,
      error: '',
      done: null,
      listId: `bzhm-wb-qa-list-${(qaListSeq += 1)}`,
    };
    QA_STATE.set(el, st);
    /* 一次性建好整张卡的 DOM，之后只改状态：不再在点分类时整卡重绘把已填金额/商户冲掉 */
    setHtml(el, `
      <div class="bzhm-wb-bill-root bzhm-wb-bill-qa${locale() === 'en' ? ' is-en' : ''}">
        <div class="bzhm-wb-bill-qa-pane" data-pane="form">
          <div class="bzhm-wb-bill-qa-flows">
            ${QA_FLOWS.map((f) => `<button type="button" class="bzhm-wb-bill-qa-flow" data-flow="${f.id}">${tr(f.label)}</button>`).join('')}
          </div>
          <div class="bzhm-wb-bill-qa-main">
            <label class="bzhm-wb-bill-qa-amt">
              <span class="bzhm-wb-bill-qa-cny">${billCurrencySymbol()}</span>
              <input class="bzhm-wb-bill-qa-amount" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0.00">
            </label>
            <input class="bzhm-wb-bill-qa-merchant bzhm-wb-bill-input" type="text" placeholder="${ctx.esc(tr('商户（可不填）'))}" maxlength="24" autocomplete="off" list="${st.listId}">
            <datalist class="bzhm-wb-bill-qa-mlist" id="${st.listId}"></datalist>
          </div>
          <div class="bzhm-wb-bill-qa-chipsrow"><div class="bzhm-wb-bill-qa-chips bzhm-wb-bill-chips"></div></div>
          <div class="bzhm-wb-bill-qa-foot">
            <span class="bzhm-wb-bill-qa-err" hidden></span>
            <button type="button" class="bzhm-wb-bill-mini-btn bzhm-wb-bill-qa-open" data-open-entry>${ctx.esc(tr('完整记账'))}</button>
            <button type="button" class="bzhm-wb-bill-btn" data-save>${ctx.esc(tr('记一笔'))}</button>
          </div>
        </div>
        <div class="bzhm-wb-bill-qa-more" hidden>
          <div class="bzhm-wb-bill-qa-more-head">
            <span>${ctx.esc(tr('更多记账信息'))}</span>
            <span class="bzhm-wb-bill-qa-err" hidden></span>
            <button type="button" class="bzhm-wb-bill-mini-btn" data-more>${ctx.esc(tr('收起'))}</button>
            <button type="button" class="bzhm-wb-bill-btn" data-save>${ctx.esc(tr('记一笔'))}</button>
          </div>
          <div class="bzhm-wb-bill-qa-row">
            <label class="bzhm-wb-bill-qa-cell"><span>${ctx.esc(tr('分类'))}</span><select class="bzhm-wb-bill-qa-cat"></select></label>
            <label class="bzhm-wb-bill-qa-cell"><span>${ctx.esc(tr('付款方式'))}</span><select class="bzhm-wb-bill-qa-pay"></select></label>
          </div>
          <div class="bzhm-wb-bill-qa-row">
            <label class="bzhm-wb-bill-qa-cell"><span>${ctx.esc(tr('日期'))}</span><input class="bzhm-wb-bill-qa-date" type="date" title="${ctx.esc(tr('不填 = 今天'))}"></label>
            <label class="bzhm-wb-bill-qa-cell"><span>${ctx.esc(tr('时间'))}</span><input class="bzhm-wb-bill-qa-time" type="time" title="${ctx.esc(tr('不填 = 现在'))}"></label>
            <label class="bzhm-wb-bill-qa-cell is-grow"><span>${ctx.esc(tr('备注'))}</span><input class="bzhm-wb-bill-qa-note" type="text" maxlength="40" placeholder="${ctx.esc(tr('可不填'))}"></label>
          </div>
        </div>
        <div class="bzhm-wb-bill-qa-pane bzhm-wb-bill-qa-done" data-pane="done" hidden>
          <div class="bzhm-wb-bill-qa-tick" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
          </div>
          <div class="bzhm-wb-bill-qa-done-main">
            <div class="bzhm-wb-bill-qa-done-t"></div>
            <div class="bzhm-wb-bill-qa-done-s"></div>
          </div>
          <div class="bzhm-wb-bill-qa-done-acts">
            <button type="button" class="bzhm-wb-bill-btn" data-again>${ctx.esc(tr('再记一笔'))}</button>
            <button type="button" class="bzhm-wb-bill-mini-btn" data-open-entry>${ctx.esc(tr('完整记账'))}</button>
          </div>
        </div>
      </div>`);
  }
  const S = st;
  if (!S.payTouched && !S.payMethod) S.payMethod = b.defaultPayMethod ?? '';
  renderQa(ctx, S);

  const clearErr = (): void => {
    if (!S.error) return;
    S.error = '';
    el.querySelectorAll<HTMLElement>('.bzhm-wb-bill-qa-err').forEach((errEl) => {
      errEl.textContent = '';
      errEl.toggleAttribute('hidden', true);
    });
  };

  const onValue = (e: Event): void => {
    const t = e.target as HTMLElement | null;
    if (!t || !t.classList) return;
    const inp = t as HTMLInputElement;
    if (t.classList.contains('bzhm-wb-bill-qa-amount')) {
      /* 只留数字与一个小数点，小数最多两位；非法字符直接过滤，不把整串截断 */
      const cleaned = inp.value.replace(/[^\d.]/g, '');
      const dot = cleaned.indexOf('.');
      let v = cleaned;
      if (dot >= 0) {
        const intPart = cleaned.slice(0, dot).replace(/\./g, '');
        const decPart = cleaned.slice(dot + 1).replace(/\./g, '').slice(0, 2);
        v = `${intPart}.${decPart}`;
      }
      if (v !== inp.value) inp.value = v;
      S.amount = v;
      clearErr();
    } else if (t.classList.contains('bzhm-wb-bill-qa-merchant')) {
      S.merchant = inp.value;
      clearErr();
    } else if (t.classList.contains('bzhm-wb-bill-qa-note')) {
      S.note = inp.value;
    } else if (t.classList.contains('bzhm-wb-bill-qa-date')) {
      S.date = inp.value;
    } else if (t.classList.contains('bzhm-wb-bill-qa-time')) {
      S.time = inp.value;
    } else if (t.classList.contains('bzhm-wb-bill-qa-cat')) {
      S.catId = inp.value;
      clearErr();
      renderQa(ctx, S);
    } else if (t.classList.contains('bzhm-wb-bill-qa-pay')) {
      S.payMethod = inp.value;
      S.payTouched = true;
    }
  };

  const onClick = (e: Event): void => {
    const target = e.target as HTMLElement | null;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('.bzhm-wb-bill-qa-amt')) {
      focusQa(ctx, '.bzhm-wb-bill-qa-amount');
      return;
    }
    const flowBtn = target.closest<HTMLElement>('[data-flow]');
    if (flowBtn) {
      const f = flowBtn.dataset.flow as QaFlow;
      if (!QA_FLOWS.some((x) => x.id === f) || f === S.flow) return;
      S.flow = f;
      const sel = catOptsOf(ctx.data.bill).find((o) => o.id === S.catId);
      if (sel && sel.kind !== kindOfFlow(f)) S.catId = '';
      clearErr();
      renderQa(ctx, S);
      return;
    }
    const chip = target.closest<HTMLElement>('[data-chip]');
    if (chip) {
      const id = chip.dataset.chip ?? '';
      S.catId = S.catId === id ? '' : id;
      clearErr();
      renderQa(ctx, S);
      return;
    }
    if (target.closest('[data-more]')) {
      S.moreOpen = !S.moreOpen;
      const r = el.querySelector<HTMLElement>('.bzhm-wb-bill-qa');
      if (r && S.moreOpen) r.scrollTop = 0;
      renderQa(ctx, S);
      return;
    }
    if (target.closest('[data-save]')) {
      qaSubmit(ctx, S);
      return;
    }
    if (target.closest('[data-again]')) {
      S.done = null;
      clearErr();
      renderQa(ctx, S);
      focusQa(ctx, '.bzhm-wb-bill-qa-amount');
      return;
    }
    if (target.closest('[data-open-entry]')) {
      void ctx.svc.act('bill', 'open-entry').then((res) => {
        if (!res.ok) ctx.svc.toast(res.message ?? '打开记账弹窗失败');
      });
    }
  };

  const onKey = (e: Event): void => {
    const ke = e as KeyboardEvent;
    if (ke.key !== 'Enter' || ke.isComposing) return;
    const t = e.target as HTMLElement | null;
    if (t?.tagName === 'INPUT' && !(t as HTMLInputElement).classList.contains('bzhm-wb-bill-qa-date')) {
      ke.preventDefault();
      qaSubmit(ctx, S);
    }
  };

  el.addEventListener('input', onValue);
  el.addEventListener('change', onValue);
  el.addEventListener('click', onClick);
  el.addEventListener('keydown', onKey);
  ctx.onCleanup(() => {
    el.removeEventListener('input', onValue);
    el.removeEventListener('change', onValue);
    el.removeEventListener('click', onClick);
    el.removeEventListener('keydown', onKey);
  });
}

/* ---------------- 3. 分类占比 ---------------- */

function mountDonut(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const topN = settingNum(ctx, 'topN', 6, 2, 8);
  const top = b.categories.slice(0, topN);
  const restValue = b.categories.slice(topN).reduce((s, c) => s + Math.max(c.value, 0), 0);
  const cats = restValue > 0
    ? [...top, { name: '其他', value: restValue, color: 'var(--wb-dim)', id: '' }]
    : [...top];
  const R = 50;
  const C = 2 * Math.PI * R;
  const total = cats.reduce((s, c) => s + Math.max(c.value, 0), 0);
  let acc = 0;
  const segs = cats.map((c) => {
    const v = Math.max(c.value, 0);
    const frac = total > 0 ? v / total : 0;
    const len = Math.max(frac * C - 3, 0);
    const seg = {
      id: c.id ?? '',
      name: c.name,
      color: c.color ?? 'var(--wb-dim)',
      value: v,
      dash: `${len} ${C - len}`,
      offset: C - acc,
      frac,
      pct: Math.round(frac * 100),
    };
    acc += frac * C;
    return seg;
  });

  /* DOM 只建一次：hover / 选中只改属性，不重绘整卡（旧版每次 mouseover 都 setHtml 会闪） */
  const isEn = locale() === 'en';
  const legendName = (name: string): string => {
    if (!isEn) return name;
    if (name === 'Food & drink') return 'Food';
    if (name === 'Entertainment') return 'Leisure';
    return name;
  };
  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-donut-wrap${isEn ? ' is-en' : ''}">
      <div class="bzhm-wb-bill-donut-svgbox">
        <svg class="bzhm-wb-bill-donut-svg" viewBox="0 0 120 120">
          ${segs.map((s, i) => `
            <circle data-i="${i}" cx="60" cy="60" r="${R}" fill="none" stroke="${s.color}"
              stroke-width="10" stroke-dasharray="${s.dash}" stroke-dashoffset="${s.offset}"
              transform="rotate(-90 60 60)"></circle>`).join('')}
        </svg>
        <div class="bzhm-wb-bill-donut-center">
          <div class="bzhm-wb-bill-donut-cname" data-cname>${ctx.esc(tr('本月支出'))}</div>
          <div class="bzhm-wb-bill-donut-cval" data-cval>${money(b.monthExpense)}</div>
          <div class="bzhm-wb-bill-donut-cpct" data-cpct></div>
        </div>
      </div>
      <div class="bzhm-wb-bill-donut-legend">
        ${segs.map((s, i) => `
          <div class="bzhm-wb-bill-lg-row" data-i="${i}" role="button" tabindex="0">
            <span class="bzhm-wb-bill-dot" style="background:${s.color}"></span>
            <span class="bzhm-wb-bill-lg-name">${ctx.esc(legendName(s.name))}</span>
            <span class="bzhm-wb-bill-lg-val">${moneyInt(s.value)}${isEn ? '·' : ' · '}${s.pct}%</span>
          </div>`).join('')}
      </div>
    </div>`);

  let pinned = -1;
  let hovered = -1;
  const circles = Array.from(ctx.el.querySelectorAll<SVGCircleElement>('.bzhm-wb-bill-donut-svg [data-i]'));
  const rows = Array.from(ctx.el.querySelectorAll<HTMLElement>('.bzhm-wb-bill-lg-row'));
  const cname = ctx.el.querySelector<HTMLElement>('[data-cname]');
  const cval = ctx.el.querySelector<HTMLElement>('[data-cval]');
  const cpct = ctx.el.querySelector<HTMLElement>('[data-cpct]');
  const paint = (): void => {
    const active = hovered >= 0 ? hovered : pinned;
    circles.forEach((el, i) => {
      el.setAttribute('stroke-width', active === i ? '14' : '10');
      el.style.opacity = active === -1 || active === i ? '1' : '0.34';
    });
    rows.forEach((el, i) => {
      el.classList.toggle('is-active', active === i);
      el.classList.toggle('is-pinned', pinned === i);
    });
    if (cname && cval && cpct) {
      if (active === -1) {
        cname.textContent = tr('本月支出');
        cval.textContent = money(b.monthExpense);
        cpct.textContent = tr('{n} 类支出', { n: b.categories.length });
      } else {
        const s = segs[active];
        cname.textContent = s.name;
        cval.textContent = money(s.value);
        cpct.textContent = tr('占 {pct}% · 再点看流水', { pct: s.pct });
      }
    }
  };
  paint();

  const idxOf = (e: Event): number => {
    const node = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    return node ? Number(node.dataset.i) : -1;
  };
  listen(ctx, 'mouseover', (e: Event) => {
    const i = idxOf(e);
    if (i >= 0 && i !== hovered) { hovered = i; paint(); }
  });
  listen(ctx, 'mouseout', (e: Event) => {
    const i = idxOf(e);
    if (i >= 0) { hovered = -1; paint(); }
  });
  listen(ctx, 'click', (e: Event) => {
    const i = idxOf(e);
    if (i < 0) return;
    if (pinned === i) {
      /* 再点已选中的分类 → 下钻到账单流水 */
      act(ctx, 'open-bills', segs[i].id ? { categoryId: segs[i].id } : undefined);
      return;
    }
    pinned = i;
    paint();
  });
}

/* ---------------- 4. 近 6 月 ---------------- */

function mountTrend(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const months = settingNum(ctx, 'months', 6, 3, 12);
  const data = b.trend.slice(-months);
  const n = data.length;
  const elapsed = b.elapsedDays > 0 ? b.elapsedDays : 1;
  const monthAvg30 = (b.monthExpense / elapsed) * 30;
  const rawMax = Math.max(0, ...data.map((t) => t.v));
  const maxV = Math.max(rawMax, monthAvg30, 1);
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
    return `<rect data-i="${i}" class="bzhm-wb-bill-trend-bar${isCur ? ' is-cur' : ''}" x="${x}" y="${y}" width="${barW}" height="${Math.max(h, 1)}" rx="5"
      fill="${isCur ? 'var(--wb-c-bill)' : 'color-mix(in srgb, var(--wb-c-bill) 22%, transparent)'}"></rect>
      <text x="${x + barW / 2}" y="${baseY + 16}" text-anchor="middle" font-family="var(--wb-sans)" font-size="11.5" fill="var(--wb-dim)">${ctx.esc(t.m)}</text>`;
  }).join('');

  const maxIdx = data.findIndex((t) => t.v === rawMax);
  const maxBarX = maxIdx >= 0 ? maxIdx * slot + barW / 2 : 0;
  const maxBarY = Math.max(12, baseY - plotH - 6);
  const refY = baseY - (monthAvg30 / maxV) * plotH;
  const refLine = monthAvg30 > 0
    ? `<line class="bzhm-wb-bill-trend-ref" x1="0" x2="${W}" y1="${refY}" y2="${refY}"></line>`
    : '';
  const peakLabel = rawMax > 0
    ? `<text x="${maxBarX}" y="${maxBarY}" text-anchor="middle" font-family="var(--wb-mono)" font-size="11" fill="var(--wb-dim)">${moneyInt(rawMax)}</text>`
    : '';

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-trend-root">
      <div class="bzhm-wb-bill-trend-box">
        <svg class="bzhm-wb-bill-trend-svg" viewBox="0 0 ${W} ${H}">
          ${bars}
          ${refLine}
          ${peakLabel}
        </svg>
        <div class="bzhm-wb-bill-trend-tip" hidden></div>
      </div>
      <div class="bzhm-wb-bill-trend-foot">
        ${monthAvg30 > 0 ? `<span>${ctx.esc(tr('本月日均×30'))} <b>${moneyInt(monthAvg30)}</b></span>` : ''}
        <span class="bzhm-wb-bill-trend-detail" data-detail>${rawMax > 0 ? tr('峰值 {m} {v}', { m: ctx.esc(data[maxIdx]?.m ?? ''), v: moneyInt(rawMax) }) : ctx.esc(tr('点柱子看当月金额与笔数'))}</span>
      </div>
    </div>`);

  const box = ctx.el.querySelector<HTMLElement>('.bzhm-wb-bill-trend-box');
  const tip = ctx.el.querySelector<HTMLElement>('.bzhm-wb-bill-trend-tip');
  const detail = ctx.el.querySelector<HTMLElement>('[data-detail]');
  let pinned = -1;
  const show = (i: number): void => {
    const t = data[i];
    if (!t || !tip || !box) return;
    const rect = ctx.el.querySelector<SVGRectElement>(`rect[data-i="${i}"]`);
    if (!rect) return;
    tip.textContent = tr('{m} · {money} · {n} 笔', { m: t.m, money: money(t.v), n: t.count ?? 0 });
    tip.hidden = false;
    const bw = box.clientWidth || W;
    const bh = box.clientHeight || H;
    const cx = Number(rect.getAttribute('x')) + Number(rect.getAttribute('width')) / 2;
    const cy = Number(rect.getAttribute('y'));
    const px = Math.min(Math.max((cx / W) * bw, 56), bw - 56);
    const py = Math.max(14, (cy / H) * bh - 8);
    tip.style.left = `${px}px`;
    tip.style.top = `${py}px`;
    if (detail) detail.textContent = tr('{m} · {money} · {n} 笔', { m: t.m, money: money(t.v), n: t.count ?? 0 });
  };
  const hide = (): void => {
    if (tip) tip.hidden = true;
    if (detail) {
      detail.textContent = pinned >= 0
        ? tr('{m} · {money} · {n} 笔', { m: data[pinned]?.m ?? '', money: money(data[pinned]?.v ?? 0), n: data[pinned]?.count ?? 0 })
        : (rawMax > 0 ? tr('峰值 {m} {v}', { m: ctx.esc(data[maxIdx]?.m ?? ''), v: moneyInt(rawMax) }) : tr('点柱子看当月金额与笔数'));
    }
  };
  listen(ctx, 'mouseover', (e: Event) => {
    const rect = (e.target as HTMLElement).closest<SVGRectElement>('rect[data-i]');
    if (rect) show(Number(rect.dataset.i));
  });
  listen(ctx, 'mouseout', (e: Event) => {
    const rect = (e.target as HTMLElement).closest<SVGRectElement>('rect[data-i]');
    if (rect) hide();
  });
  listen(ctx, 'click', (e: Event) => {
    const rect = (e.target as HTMLElement).closest<SVGRectElement>('rect[data-i]');
    if (!rect) return;
    const i = Number(rect.dataset.i);
    pinned = i;
    ctx.el.querySelectorAll<SVGRectElement>('rect[data-i]').forEach((el) => el.classList.toggle('is-picked', Number(el.dataset.i) === i));
    show(i);
  });
}

/* ---------------- 5. 预算 ---------------- */

/** bz-bill 的预算按「分类 + 月份」存（month 空 = 每月通用）；
 *  有总预算（categoryId 为空的旧记录）先展示总预算，没有就展示各分类预算，都没有给诚实空态 */
function mountBudget(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const expense = b.monthExpense;

  if (b.budget > 0) {
    const pct = (expense / b.budget) * 100;
    const left = b.budget - expense;
    const cls = pct > 100 ? 'is-over' : pct > 90 ? 'is-warn' : '';
    setHtml(ctx.el, `
      <div class="bzhm-wb-bill-root bzhm-wb-bill-budget">
        <div class="bzhm-wb-bill-budget-row">
          <span class="bzhm-wb-bill-budget-left ${cls}">${left >= 0 ? ctx.esc(tr('剩余 {v}', { v: money(left) })) : ctx.esc(tr('超支 {v}', { v: money(-left) }))}</span>
          <span class="bzhm-wb-bill-budget-pct">${Math.round(pct)}%</span>
        </div>
        <div class="bzhm-wb-bill-budget-bar">
          <div class="bzhm-wb-bill-budget-fill ${cls}" style="width:${Math.min(Math.max(pct, 0), 100)}%"></div>
        </div>
        <div class="bzhm-wb-bill-budget-foot">${ctx.esc(tr('已花 {a} / 预算 {b}', { a: money(expense), b: money(b.budget) }))}</div>
      </div>`);
    return;
  }

  const list = Array.isArray(b.budgets) ? b.budgets : [];
  if (list.length === 0) {
    setHtml(ctx.el, `
      <div class="bzhm-wb-bill-root bzhm-wb-bill-budget">
        <div class="bzhm-wb-bill-empty">还没有设置分类预算</div>
        <div class="bzhm-wb-bill-budget-foot">在 bz-bill 里给分类设月预算后这里会逐项显示进度</div>
        <button type="button" class="bzhm-wb-bill-mini-btn bzhm-wb-bill-cbuds-cta" data-action="budget-open">去设置预算</button>
      </div>`);
    return;
  }

  const rows = list.slice(0, 6).map((it) => {
    const limit = it.limit > 0 ? it.limit : 0;
    const pctRaw = limit > 0 ? (it.spent / limit) * 100 : 0;
    const pct = Math.max(0, pctRaw);
    const cls = pct > 100 ? 'is-over' : pct > 90 ? 'is-warn' : '';
    const left = limit - it.spent;
    const tail = left >= 0 ? `剩 ${moneyInt(left)}` : `超 ${moneyInt(-left)}`;
    return `<div class="bzhm-wb-bill-cbud">
      <div class="bzhm-wb-bill-cbud-head">
        <span class="bzhm-wb-bill-cbud-name">${ctx.esc(it.name || '未分类')}</span>
        <span class="bzhm-wb-bill-cbud-val ${cls}">${moneyInt(it.spent)} / ${moneyInt(limit)}</span>
      </div>
      <div class="bzhm-wb-bill-budget-bar">
        <div class="bzhm-wb-bill-budget-fill ${cls}" style="width:${Math.min(pct, 100)}%"></div>
      </div>
      <div class="bzhm-wb-bill-cbud-tail">
        <span class="${cls}">${tail}</span>
        <span>${Math.round(pct)}%</span>
      </div>
    </div>`;
  }).join('');

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-budget bzhm-wb-bill-cbuds">
      <div class="bzhm-wb-bill-cbuds-head"><span>分类预算</span><span>已花 / 上限</span></div>
      ${rows}
    </div>`);
  ctx.el.querySelector<HTMLElement>('[data-action="budget-open"]')?.addEventListener('click', () => act(ctx, 'open-bills'));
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
  const leftDays = Math.max(0, total - elapsed);
  const perDay = leftDays > 0 ? left / leftDays : left;
  const cls = !hasBudget ? '' : pct > 100 ? 'is-over' : pct > 90 ? 'is-warn' : '';
  const forecast = projected - b.budget;
  const forecastText = !hasBudget ? '' : forecast <= 0
    ? `预计月底 ${money(projected)} · 结余 ${money(-forecast)}`
    : `预计月底 ${money(projected)} · 超支 ${money(forecast)}`;
  const lastText = b.lastMonthExpense > 0 ? `上月全月 ${money(b.lastMonthExpense)}` : '';

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-pace">
      <div class="bzhm-wb-bill-pace-head">
        <span class="bzhm-wb-bill-label">${hasBudget ? '预算进度' : '支出节奏'}</span>
        <span class="bzhm-wb-bill-pace-pct ${cls}">${hasBudget ? `${Math.round(pct)}%` : `已过 ${elapsed}/${total} 天`}</span>
      </div>
      ${hasBudget
        ? `<div class="bzhm-wb-bill-pace-lead ${cls}">${left >= 0
          ? (leftDays > 0 ? `剩余 ${leftDays} 天 · 每天可花 ${money(perDay)}` : `本月还剩 ${money(left)} 可花`)
          : `已超支 ${money(-left)}`}</div>
        <div class="bzhm-wb-bill-budget-bar"><div class="bzhm-wb-bill-budget-fill ${cls}" style="width:${Math.min(Math.max(pct, 0), 100)}%"></div></div>`
        : ''}
      <div class="bzhm-wb-bill-pace-stats">
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">已花</span><span class="bzhm-wb-bill-stat-v">${money(spent)}</span></div>
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">日均</span><span class="bzhm-wb-bill-stat-v">${money(daily)}</span></div>
        <div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">预计月底</span><span class="bzhm-wb-bill-stat-v">${money(projected)}</span></div>
        ${hasBudget ? `<div class="bzhm-wb-bill-stat"><span class="bzhm-wb-bill-stat-k">${left >= 0 ? '预算剩余' : '预算超支'}</span><span class="bzhm-wb-bill-stat-v ${cls}">${money(Math.abs(left))}</span></div>` : ''}
      </div>
      <div class="bzhm-wb-bill-pace-foot">${ctx.esc(hasBudget ? ([forecastText, lastText].filter(Boolean).join(' · ')) : (lastText || '日均按已过天数计算'))}</div>
    </div>`);
}

/* ---------------- 6. 待审核 ---------------- */

function mountPending(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const list = b.pending.slice(0, 3);
  const rest = Math.max(0, b.pendingReview - list.length);

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root">
      <div class="bzhm-wb-bill-pend-head">
        <span class="bzhm-wb-bill-pend-count">${b.pendingReview > 0 ? `还有 ${b.pendingReview} 笔待处理` : '全部处理完了'}</span>
        <span class="bzhm-wb-bill-pend-need">需判断 ${b.needJudge}</span>
      </div>
      <div class="bzhm-wb-bill-pend-list bzhm-wb-bill-pend-rows">
        ${list.length === 0
          ? `<div class="bzhm-wb-bill-empty">没有待审核流水，今天的账很干净</div>`
          : list.map((p) => `
          <div class="bzhm-wb-bill-row bzhm-wb-bill-pend-row" data-id="${ctx.esc(p.id)}">
            <div class="bzhm-wb-bill-row-main">
              <span class="bzhm-wb-bill-row-name">${ctx.esc(p.merchant)}</span>
              <span class="bzhm-wb-bill-row-sub">猜：${ctx.esc(p.guess)}</span>
            </div>
            <span class="bzhm-wb-bill-row-amt is-out">${money(p.amount)}</span>
            <span class="bzhm-wb-bill-pend-btns">
              <button type="button" class="bzhm-wb-bill-pend-btn is-ok" data-pend="ok" data-id="${ctx.esc(p.id)}" title="确认这笔" aria-label="确认">✓</button>
              <button type="button" class="bzhm-wb-bill-pend-btn is-no" data-pend="no" data-id="${ctx.esc(p.id)}" title="忽略这笔" aria-label="忽略">✕</button>
            </span>
          </div>`).join('')}
      </div>
      <div class="bzhm-wb-bill-pend-foot">
        ${rest > 0 ? `<span class="bzhm-wb-bill-pend-more">另有 ${rest} 笔</span>` : ''}
        <button type="button" class="bzhm-wb-bill-mini-btn" data-action="review">${b.pendingReview > 1 ? `去审核全部 ${b.pendingReview} 笔` : '去审核'}</button>
      </div>
    </div>`);

  listen(ctx, 'click', (e: Event) => {
    const target = e.target as HTMLElement;
    const pbtn = target.closest<HTMLElement>('[data-pend]');
    if (pbtn) {
      e.stopPropagation();
      const id = pbtn.dataset.id ?? '';
      const action = pbtn.dataset.pend === 'ok' ? 'confirm-pending' : 'ignore-pending';
      const call = ctx.svc.act('bill', action, { id });
      void call.then((res) => { if (res.message) ctx.svc.toast(res.message); });
      return;
    }
    if (target.closest('[data-action="review"]')) { act(ctx, 'open-review'); return; }
    const row = target.closest<HTMLElement>('.bzhm-wb-bill-pend-row');
    if (row) act(ctx, 'open-review', { id: row.dataset.id ?? '' });
  });
}

/* ---------------- 7. 最近流水 ---------------- */

/** 分类小图标：按一级分类 id 固定取，不做花哨插画 */
const CAT_ICON: Record<string, string> = {
  cat_food: '🍜', cat_transport: '🚇', cat_shopping: '🛍', cat_housing: '🏠', cat_telecom: '📱',
  cat_entertainment: '🎬', cat_medical: '💊', cat_education: '📚', cat_social: '🎁', cat_pet: '🐾',
  cat_travel: '✈️', cat_other: '📦',
};
function catIcon(id?: string): string {
  if (id && CAT_ICON[id]) return CAT_ICON[id];
  return '📦';
}

function relDay(date: string | undefined, nowMs: number): string {
  if (!date) return '';
  const today = new Date(nowMs);
  const tk = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (date === tk) return '今天';
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yk = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  if (date === yk) return '昨天';
  return date.slice(5);
}

function mountRecent(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  let flow = 'all';
  let catFilter = '';
  const cats = Array.from(new Set(b.recent.map((r) => r.cat).filter(Boolean))).slice(0, 8);

  const render = (): void => {
    const count = settingNum(ctx, 'count', 5, 3, 8);
    const rows = b.recent.filter((r) => {
      if (flow === 'income' && r.amount <= 0) return false;
      if (flow === 'expense' && r.amount >= 0) return false;
      if (catFilter && r.cat !== catFilter) return false;
      return true;
    }).slice(0, count);

    setHtml(ctx.el, `
      <div class="bzhm-wb-bill-root">
        <div class="bzhm-wb-bill-tabs">
          <button type="button" class="bzhm-wb-bill-tab ${flow === 'all' ? 'is-on' : ''}" data-f="all">全部</button>
          <button type="button" class="bzhm-wb-bill-tab ${flow === 'expense' ? 'is-on' : ''}" data-f="expense">支出</button>
          <button type="button" class="bzhm-wb-bill-tab ${flow === 'income' ? 'is-on' : ''}" data-f="income">收入</button>
          ${cats.length > 1 ? `<select class="bzhm-wb-bill-recent-cat" data-cat aria-label="按分类筛选">
            <option value="">全部分类</option>
            ${cats.map((c) => `<option value="${ctx.esc(c)}"${catFilter === c ? ' selected' : ''}>${ctx.esc(c)}</option>`).join('')}
          </select>` : ''}
        </div>
        <div class="bzhm-wb-bill-pend-list">
          ${rows.length === 0 ? '<div class="bzhm-wb-bill-empty">没有记录</div>' : rows.map((r) => {
            const inFlow = r.amount > 0;
            const day = relDay(r.date, ctx.data.loadedAt || Date.now());
            const when = [day, r.time].filter(Boolean).join(' ');
            return `<div class="bzhm-wb-bill-row bzhm-wb-bill-click" data-id="${ctx.esc(r.id)}" role="button" tabindex="0" title="在账单里查看这一笔">
              <span class="bzhm-wb-bill-txn-ic" aria-hidden="true">${catIcon(r.catId)}</span>
              <div class="bzhm-wb-bill-row-main">
                <span class="bzhm-wb-bill-row-name">${ctx.esc(r.merchant)}</span>
                <span class="bzhm-wb-bill-row-sub"><i class="bzhm-wb-bill-catdot"></i>${ctx.esc(r.cat)} · ${ctx.esc(when)}</span>
              </div>
              <span class="bzhm-wb-bill-row-amt ${inFlow ? 'is-in' : 'is-out'}">${inFlow ? '+' : ''}${money(r.amount)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`);
  };

  render();

  listen(ctx, 'click', (e: Event) => {
    const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-f]');
    if (tab) {
      flow = tab.dataset.f ?? 'all';
      render();
      return;
    }
    const row = (e.target as HTMLElement).closest<HTMLElement>('.bzhm-wb-bill-row[data-id]');
    if (row) act(ctx, 'open-bills', { id: row.dataset.id ?? '' });
  });
  listen(ctx, 'change', (e: Event) => {
    const sel = (e.target as HTMLElement).closest<HTMLSelectElement>('[data-cat]');
    if (sel) { catFilter = sel.value; render(); }
  });
}

/* ---------------- 8. 今日花费 ---------------- */

function mountToday(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const yesterday = b.yesterdaySpent ?? 0;
  const delta = b.todaySpent - yesterday;
  const hasY = yesterday > 0;
  const top = b.todayTop;

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-today bzhm-wb-bill-click" data-action="bills" role="button" tabindex="0" title="${ctx.esc(tr('点击查看今天的流水'))}">
      <div class="bzhm-wb-bill-today-top">
        <div class="bzhm-wb-bill-big">${money(b.todaySpent)}</div>
        <span class="bzhm-wb-bill-today-cnt">${ctx.esc(tr('{n} 笔', { n: b.todayCount ?? 0 }))}</span>
      </div>
      <div class="bzhm-wb-bill-today-sub">
        <span>${ctx.esc(hasY ? tr('较昨天 {sign}{v}', { sign: delta >= 0 ? '+' : '-', v: moneyInt(Math.abs(delta)) }) : tr('昨天没有支出'))}</span>
      </div>
      <div class="bzhm-wb-bill-today-top1">${top ? tr('最大一笔：{m} {v}', { m: ctx.esc(top.merchant), v: moneyInt(top.amount) }) : ctx.esc(tr('今天还没有支出'))}</div>
    </div>`);
  listen(ctx, 'click', (e: Event) => {
    if ((e.target as HTMLElement).closest('[data-action="bills"]')) act(ctx, 'open-bills');
  });
}

/* ---------------- 9. 花给谁 ---------------- */

function mountTop(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  const list = b.merchants.slice(0, 3);
  const total = b.monthExpense > 0 ? b.monthExpense : list.reduce((s, m) => s + m.v, 0);

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root">
      <div class="bzhm-wb-bill-top-list">
        ${list.length === 0 ? '<div class="bzhm-wb-bill-empty">本月还没有消费</div>' : list.map((m, i) => {
          const share = total > 0 ? m.v / total : (m.share ?? 0);
          return `<div class="bzhm-wb-bill-top-row bzhm-wb-bill-click" data-merchant="${ctx.esc(m.name)}" role="button" tabindex="0" title="在账单里按商户查看">
            <div class="bzhm-wb-bill-top-line">
              <span class="bzhm-wb-bill-top-rank">${i + 1}</span>
              <span class="bzhm-wb-bill-top-name">${ctx.esc(m.name)}</span>
              <span class="bzhm-wb-bill-top-amt">${moneyInt(m.v)}</span>
            </div>
            <div class="bzhm-wb-bill-top-meta"><span>${m.count ?? 0} 笔</span><span>${Math.round(share * 100)}%</span></div>
            <div class="bzhm-wb-bill-top-bar"><div class="bzhm-wb-bill-top-fill ${i === 0 ? 'is-first' : ''}" style="width:${Math.min(share * 100, 100)}%"></div></div>
          </div>`;
        }).join('')}
      </div>
    </div>`);
  listen(ctx, 'click', (e: Event) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-merchant]');
    if (row) act(ctx, 'open-bills', { merchant: row.dataset.merchant ?? '' });
  });
}

/* ---------------- 10. 账单信箱 ---------------- */

interface ImportUiState {
  phase: 'idle' | 'parsing' | 'done' | 'error';
  text: string;
}
const IMPORT_STATE = new WeakMap<HTMLElement, ImportUiState>();

function mountImport(ctx: WidgetContext): void {
  const b = ctx.data.bill;
  if (b.status === 'missing' || b.status === 'error') {
    mountState(ctx, b);
    return;
  }
  const st: ImportUiState = IMPORT_STATE.get(ctx.el) ?? { phase: 'idle', text: '' };
  IMPORT_STATE.set(ctx.el, st);

  const last = b.lastImport;
  const lastText = last && last.rows > 0
    ? `上次导入 ${last.rows} 条${last.batches > 1 ? `（${last.batches} 批）` : ''}`
    : '还没有导入记录';

  setHtml(ctx.el, `
    <div class="bzhm-wb-bill-root bzhm-wb-bill-import-root">
      <input class="bzhm-wb-bill-import-file" type="file" multiple>
      <div class="bzhm-wb-bill-import-zone${st.phase === 'parsing' ? ' is-busy' : ''}" data-action="zone" role="button" tabindex="0">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="color:var(--wb-dim)">
          <path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>
        </svg>
        <span class="bzhm-wb-bill-import-title" data-zt>${st.phase === 'parsing' ? '正在解析账单…' : st.phase === 'done' ? st.text : '拖入账单文件，或点此选择'}</span>
        ${st.phase === 'done' ? '<button type="button" class="bzhm-wb-bill-mini-btn" data-action="go-review">去审核</button>' : ''}
      </div>
      <div class="bzhm-wb-bill-import-foot">
        <span class="bzhm-wb-bill-import-count">信箱待导入 ${b.inboxCount} 份</span>
        <span class="bzhm-wb-bill-import-last">${ctx.esc(lastText)}</span>
      </div>
    </div>`);

  const fileInput = ctx.el.querySelector<HTMLInputElement>('.bzhm-wb-bill-import-file');
  const zone = ctx.el.querySelector<HTMLElement>('.bzhm-wb-bill-import-zone');
  const title = ctx.el.querySelector<HTMLElement>('[data-zt]');

  const importFiles = (files: ArrayLike<File> | null | undefined): void => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    st.phase = 'parsing';
    st.text = '';
    if (zone) zone.classList.add('is-busy');
    if (title) title.textContent = `正在解析 ${list.length} 个文件…`;
    void (async () => {
      try {
        const payload: Array<{ name: string; bytes: Uint8Array }> = [];
        for (const f of list) {
          payload.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
        }
        const res = await ctx.svc.act('bill', 'import-files', { files: payload });
        if (res.ok) {
          const m = /(\d+)/.exec(res.message ?? '');
          st.phase = 'done';
          st.text = m ? `已解析 ${m[1]} 条` : '已解析完成';
        } else {
          st.phase = 'error';
          st.text = res.message ?? '导入失败';
          ctx.svc.toast(st.text);
        }
      } catch (err) {
        st.phase = 'error';
        st.text = err instanceof Error ? err.message : '导入失败';
        ctx.svc.toast(st.text);
      }
      if (!ctx.el.isConnected) return;
      if (zone) zone.classList.remove('is-busy');
      if (title) title.textContent = st.phase === 'done' ? st.text : st.phase === 'error' ? st.text : '拖入账单文件，或点此选择';
      if (st.phase === 'done' && zone && !zone.querySelector('[data-action="go-review"]')) {
        const btn = zone.createEl('button', { cls: 'bzhm-wb-bill-mini-btn', type: 'button', text: '去审核' });
        btn.dataset.action = 'go-review';
        zone.appendChild(btn);
      }
    })();
  };

  zone?.addEventListener('click', (e: Event) => {
    if ((e.target as HTMLElement).closest('[data-action="go-review"]')) {
      act(ctx, 'open-review');
      return;
    }
    fileInput?.click();
  });
  fileInput?.addEventListener('change', () => importFiles(fileInput.files));
  listen(ctx, 'dragover', (e: Event) => e.preventDefault());
  listen(ctx, 'drop', (e: DragEvent) => {
    e.preventDefault();
    importFiles(e.dataTransfer?.files ?? null);
  });
}

/* ---------------- 注册表 ---------------- */

const def = createWidgetDef('bill', (ctx, id) => {
  /* 空账本仍允许「记一笔」「账单信箱」建账，其余统计卡显示诚实空态 */
  const allowEmpty = id === 'bill-quick-add' || id === 'bill-import';
  if (ctx.data.bill.status !== 'ok' && !(allowEmpty && ctx.data.bill.status === 'empty')) {
    mountState(ctx, ctx.data.bill);
    return true;
  }
  return false;
});

export const BILL_WIDGETS: WorkbenchWidgetDef[] = [
  def('bill-month', '本月支出', '本月支出、日均、较上月同期与预算剩余', 6, 2, 4, 2, mountMonth),
  def('bill-quick-add', '记一笔', '快速记一笔：金额、收支类型、常用分类、备注与付款方式', 4, 3, 4, 3, mountQuickAdd),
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
  def('bill-budget', '预算', '总预算或各分类预算进度', 3, 2, 3, 2, mountBudget),
  def('bill-pending', '待审核', '确认待审核流水', 4, 3, 4, 3, mountPending),
  def('bill-recent', '最近流水', '最新收支记录', 4, 3, 4, 3, mountRecent, [
    { key: 'count', label: '显示条数', type: 'number', default: 5, min: 3, max: 8, step: 1 },
  ]),
  def('bill-today', '今日花费', '今日支出与日均对比', 3, 2, 3, 2, mountToday),
  def('bill-top', '花给谁', '商户消费排行 Top 3', 3, 3, 3, 3, mountTop),
  def('bill-import', '账单信箱', '导入账单文件并自动归类', 4, 3, 4, 3, mountImport),
  def('bill-pace', '消费节奏', '预算进度与月底落点推算', 4, 3, 3, 3, mountPace),
];
