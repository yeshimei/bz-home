/* ============================================================
 * bz home · 工作台 · bz Review（复习）域小组件
 *
 * 数据只读 ctx.data.review；缺失 / 错误 / 空数据一律诚实空态，不编题。
 * 交互统一走 ctx.svc.act('review', action, payload)，返回值做内联提示；
 * 纯界面动作（翻面 / 下一题 / 选选项）只在本地状态完成，不碰插件数据。
 * ============================================================ */
import type { ReviewSnap, WidgetContext, WorkbenchWidgetDef } from './types';
import { setHtml } from '../ui/dom';
import { locale, t as tr } from '../i18n';

/* ---------------- 本地状态（按卡片元素隔离，卸载即回收） ---------------- */

interface FlashState {
  idx: number;
  revealed: boolean;
  msg: string;
}

interface ClozeState {
  idx: number;
  answered: boolean;
  ok: boolean;
  ans: string;
}

const flashStates = new WeakMap<HTMLElement, FlashState>();
const clozeStates = new WeakMap<HTMLElement, ClozeState>();

/* ---------------- 共用渲染件 ---------------- */

/** 缺 / 错 / 空态；返回 true 表示已落降级态，组件不再画正文 */
function renderState(ctx: WidgetContext, snap: ReviewSnap): boolean {
  if (snap.status === 'ok') return false;
  const box = createDiv({ cls: 'bzhm-wb-state' });
  const t = createDiv({ cls: 'bzhm-wb-state-t' });
  t.textContent = snap.status === 'missing'
    ? tr('bz Review 未启用')
    : snap.status === 'error'
      ? tr('读取失败')
      : tr('还没有卡片');
  const s = createDiv({ cls: 'bzhm-wb-state-s' });
  s.textContent = snap.message ?? '';
  box.append(t, s);
  if (snap.status === 'empty') {
    const btn = box.createEl('button', { cls: 'bzhm-wb-review-btn bzhm-wb-review-btn--primary', text: tr('去制卡') });
    btn.dataset.act = 'flow';
    btn.addEventListener('click', () => {
      void ctx.svc.act('review', 'open-flow', {}).then((res) => { if (!res.ok) hint(ctx, res.message); });
    });
  }
  ctx.el.replaceChildren(box);
  return true;
}

/** 域正常但某类题目为空（闪卡 / 挖空 / 做题 / 牌组）：一句说明 + 一个主按钮出路 */
function renderEmpty(ctx: WidgetContext, text: string, cta?: { label: string; action: string; payload?: Record<string, unknown> }): void {
  const box = createDiv({ cls: 'bzhm-wb-review-empty' });
  const t = createDiv({ cls: 'bzhm-wb-empty-t' });
  t.textContent = tr(text);
  box.append(t);
  if (cta) {
    const btn = box.createEl('button', { cls: 'bzhm-wb-review-btn bzhm-wb-review-btn--primary', text: tr(cta.label) });
    btn.addEventListener('click', () => {
      void ctx.svc.act('review', cta.action, cta.payload ?? {}).then((res) => {
        if (res.ok && res.message) ctx.svc.toast(res.message);
        else if (!res.ok) hint(ctx, res.message);
      });
    });
  }
  ctx.el.replaceChildren(box);
}

function hint(ctx: WidgetContext, text?: string): void {
  let h = ctx.el.querySelector<HTMLElement>('.bzhm-wb-review-hint');
  if (!h) {
    h = createDiv({ cls: 'bzhm-wb-review-hint' });
    ctx.el.append(h);
  }
  h.textContent = text ?? '';
}

/** 卡片级点击委托；监听器随卸载清理 */
function bind(ctx: WidgetContext, handler: (target: HTMLElement) => void): void {
  const onClick = (e: MouseEvent): void => {
    const t = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-act]');
    if (t) handler(t);
  };
  ctx.el.addEventListener('click', onClick);
  ctx.onCleanup(() => ctx.el.removeEventListener('click', onClick));
}

/** 闪卡滚动区有溢出时挂底部渐隐（沿用工作台 .bzhm-wb-fade），滚到底撤掉 */
function syncFlashFade(root: HTMLElement): void {
  const sc = root.querySelector<HTMLElement>('.bzhm-wb-review-flash-scroll');
  if (!sc) return;
  const sync = (): void => {
    const canScroll = sc.scrollHeight > sc.clientHeight + 1;
    sc.classList.toggle('bzhm-wb-fade', canScroll);
    sc.toggleAttribute('data-wb-at-end', canScroll && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2);
  };
  sync();
  if (sc.dataset.wbFadeBound !== '1') {
    sc.dataset.wbFadeBound = '1';
    sc.addEventListener('scroll', sync, { passive: true });
  }
}

const pad2 = (n: number): string => String(n).padStart(2, '0');
const dayKeyOf = (d: Date): string => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const MON_INDEX = (d: Date): number => (d.getDay() + 6) % 7; /* 周一 = 0 */
const WEEK_CN = ['一', '二', '三', '四', '五', '六', '日'];
const WEEK_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
function weekLabels(): string[] { return locale() === 'en' ? WEEK_EN : WEEK_CN; }

/* ---------------- 1. 复习计划（逾期 / 今天 / 未来，点了直接按范围开始） ---------------- */

const reviewPlan: WorkbenchWidgetDef = {
  id: 'review-plan',
  domain: 'review',
  name: '复习计划',
  desc: '逾期 / 今天 / 未来三栏，点哪栏就按哪段开始',
  w: 4,
  h: 3,
  minW: 4,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const total = r.due + r.overdue + r.todayNew;
    const cols = [
      { key: 'overdue', label: tr('已逾期'), val: r.overdue },
      { key: 'today', label: tr('今天'), val: r.due + r.todayNew },
      { key: 'future', label: tr('未来'), val: r.future },
    ];
    const chips = r.decks
      .slice(0, 3)
      .map((d) => `<button type="button" class="bzhm-wb-review-chip" data-act="plan" data-scope="deck" data-deck="${ctx.esc(d.name)}" title="${ctx.esc(tr('开始复习「{name}」', { name: d.name }))}">${ctx.esc(d.name)} · ${d.due}</button>`)
      .join('');
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-plan">
        <div class="bzhm-wb-review-plan-cols">${cols.map((c) => `
          <button type="button" class="bzhm-wb-review-plan-col${c.val > 0 ? ' has' : ''}" data-act="plan" data-scope="${c.key}" data-label="${ctx.esc(c.label)}">
            <span class="bzhm-wb-review-plan-label">${ctx.esc(c.label)}</span>
            <span class="bzhm-wb-review-plan-num">${ctx.esc(c.val)}</span>
          </button>`).join('')}</div>
        <div class="bzhm-wb-review-plan-foot">
          ${chips ? `<div class="bzhm-wb-review-plan-decks">${chips}</div>` : `<span class="bzhm-wb-review-plan-tip">${total > 0 ? ctx.esc(tr('共 {n} 张待复习', { n: total })) : ctx.esc(tr('今天没有要复习的卡片'))}</span>`}
        </div>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'plan') return;
      const scope = btn.dataset.scope ?? 'today';
      const payload: Record<string, unknown> = { scope };
      if (btn.dataset.deck) payload.deck = btn.dataset.deck;
      void ctx.svc.act('review', 'start-session', payload).then((res) => {
        if (!res.ok) hint(ctx, res.message);
        else if (res.message) ctx.svc.toast(res.message);
      });
    });
  },
};

/* ---------------- 2. 牌组（每行到期 + 留存，点了直接开始这个牌组） ---------------- */

const reviewDecks: WorkbenchWidgetDef = {
  id: 'review-decks',
  domain: 'review',
  name: '牌组',
  desc: '按牌组看到期与留存，点一行直接开始',
  w: 4,
  h: 3,
  minW: 4,
  minH: 3,
  settings: [
    {
      key: 'max',
      label: '显示牌组',
      type: 'select',
      default: 'all',
      options: [
        { label: '全部', value: 'all' },
        { label: '5 个', value: '5' },
        { label: '8 个', value: '8' },
        { label: '12 个', value: '12' },
      ],
    },
  ],
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    if (!r.decks.length) {
      renderEmpty(ctx, '还没有牌组', { label: '去制卡', action: 'open-flow' });
      return;
    }
    const limit = ctx.settings.max === '5' ? 5 : ctx.settings.max === '8' ? 8 : ctx.settings.max === '12' ? 12 : 0;
    const decks = limit > 0 ? r.decks.slice(0, limit) : r.decks;
    setHtml(ctx.el, `<div class="bzhm-wb-review-decks">${decks.map((d) => {
      const pct = Math.round((d.retention ?? 0) * 100);
      const hasRet = typeof d.retention === 'number';
      return `<button type="button" class="bzhm-wb-review-deck" data-act="deck" data-id="${ctx.esc(d.id)}" data-name="${ctx.esc(d.name)}" title="${ctx.esc(tr('开始复习「{name}」', { name: d.name }))}">
        <span class="bzhm-wb-review-dot"></span>
        <span class="bzhm-wb-review-deck-name">${ctx.esc(d.name)}</span>
        <span class="bzhm-wb-review-deck-due${d.due > 0 ? ' has' : ''}">${ctx.esc(hasRet ? tr('到期 {n} · 留存 {pct}%', { n: d.due, pct }) : tr('到期 {n}', { n: d.due }))}</span>
        <span class="bzhm-wb-review-minibar" aria-hidden="true"><i style="width:${hasRet ? pct : 0}%"></i></span>
      </button>`;
    }).join('')}</div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'deck') return;
      void ctx.svc.act('review', 'start-session', { scope: 'deck', deck: btn.dataset.name ?? '' }).then((res) => {
        if (!res.ok) hint(ctx, res.message);
        else if (res.message) ctx.svc.toast(res.message);
      });
    });
  },
};

/* ---------------- 3. 闪卡快测（翻面本地完成，空格翻面 / 1–4 评分） ---------------- */

const reviewFlash: WorkbenchWidgetDef = {
  id: 'review-flash',
  domain: 'review',
  name: '闪卡快测',
  desc: '点开答案、四档评级，空格翻面 / 1–4 评分',
  w: 6,
  h: 3,
  minW: 4,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const flash = r.flash.filter((c) => c.due !== false);
    if (!flash.length) {
      renderEmpty(ctx, tr('今天没有到期的闪卡'), { label: tr('打开复习面板'), action: 'open' });
      return;
    }
    const st: FlashState = flashStates.get(ctx.el) ?? { idx: 0, revealed: false, msg: '' };
    flashStates.set(ctx.el, st);
    st.idx = Math.min(st.idx, flash.length - 1);
    const rates = [
      { key: 'again', label: tr('忘了'), k: '1' },
      { key: 'hard', label: tr('困难'), k: '2' },
      { key: 'good', label: tr('一般'), k: '3' },
      { key: 'easy', label: tr('简单'), k: '4' },
    ];

    const submitRate = (key: string): void => {
      if (!st.revealed) return;
      const card = flash[st.idx];
      void ctx.svc.act('review', 'rate', { id: card.id, rating: key }).then((res) => {
        if (!res.ok) {
          hint(ctx, res.message);
          return;
        }
        st.idx = (st.idx + 1) % flash.length;
        st.revealed = false;
        st.msg = res.message || tr('已评分 · 下次复习已排期');
        render();
      });
    };

    const render = (): void => {
      const card = flash[st.idx];
      setHtml(ctx.el, `
        <div class="bzhm-wb-review-flash${st.revealed ? ' is-revealed' : ''}" tabindex="0">
          <div class="bzhm-wb-review-flash-meta">
            <span>${st.idx + 1} / ${flash.length}</span>
            <span>${st.msg ? ctx.esc(st.msg) : ctx.esc(tr('今日已评 {n}', { n: r.reviewedToday }))}</span>
          </div>
          <div class="bzhm-wb-review-flash-card">
            <div class="bzhm-wb-review-flash-scroll">
              <div class="bzhm-wb-review-flash-deck">${ctx.esc(card.deck || '')}</div>
              <div class="bzhm-wb-review-flash-q">${ctx.esc(card.q)}</div>
              ${st.revealed ? `<div class="bzhm-wb-review-flash-a">${ctx.esc(card.a)}</div>` : ''}
            </div>
            ${st.revealed ? `
              <div class="bzhm-wb-review-rate">
                ${rates.map((x) => `<button type="button" data-act="rate" data-key="${x.key}" data-label="${ctx.esc(x.label)}"><kbd>${x.k}</kbd>${x.label}</button>`).join('')}
              </div>`
            : `<div class="bzhm-wb-review-center"><button type="button" class="bzhm-wb-review-btn bzhm-wb-review-btn-ghost" data-act="reveal">${ctx.esc(tr('显示答案'))} <kbd>${ctx.esc(tr('空格'))}</kbd></button></div>`}
          </div>
        </div>`);
      syncFlashFade(ctx.el);
    };

    bind(ctx, (btn) => {
      const act = btn.dataset.act;
      if (act === 'reveal') {
        st.revealed = true;
        st.msg = '';
        render();
        ctx.el.querySelector<HTMLElement>('.bzhm-wb-review-flash')?.focus({ preventScroll: true });
        return;
      }
      if (act === 'rate') submitRate(btn.dataset.key ?? '');
    });

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === ' ' || e.code === 'Space') {
        if (!st.revealed) {
          e.preventDefault();
          st.revealed = true;
          st.msg = '';
          render();
          ctx.el.querySelector<HTMLElement>('.bzhm-wb-review-flash')?.focus({ preventScroll: true });
        }
        return;
      }
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0 && st.revealed) {
        e.preventDefault();
        submitRate(rates[idx].key);
      }
    };
    ctx.el.addEventListener('keydown', onKey);
    ctx.onCleanup(() => ctx.el.removeEventListener('keydown', onKey));
    render();
  },
};

/* ---------------- 4. 挖空填空（宽容判分 + 接近提示 + Enter 提交 / 下一题） ---------------- */

function normCloze(s: string): string {
  return String(s || '')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/\u3000/g, ' ')
    .replace(/[\s\u00A0]+/g, '')
    .replace(/[.,!?;:'"`~\-_/\\()[\]{}<>，。、！？；：…—“”‘’（）【】《》〈〉·]/g, '')
    .toLowerCase();
}

const reviewCloze: WorkbenchWidgetDef = {
  id: 'review-cloze',
  domain: 'review',
  name: '挖空填空',
  desc: '上下文补全即时判分，Enter 提交 / 下一题',
  w: 4,
  h: 3,
  minW: 4,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const items = r.cloze.filter((c) => c.due !== false);
    if (!items.length) {
      renderEmpty(ctx, '今天没有到期的挖空卡', { label: '打开复习面板', action: 'open' });
      return;
    }
    const st: ClozeState = clozeStates.get(ctx.el) ?? { idx: 0, answered: false, ok: false, ans: '' };
    clozeStates.set(ctx.el, st);
    st.idx = Math.min(st.idx, items.length - 1);

    const nearHint = (c: { answer: string }, ans: string): string => {
      const a = normCloze(c.answer);
      const u = normCloze(ans);
      if (!u) return '先填空，再按 Enter 提交';
      if (u.length >= Math.max(2, a.length - 2) && (a.includes(u) || u.includes(a))) {
        return `就差一点：答案共 ${a.length} 个字，${u.length < a.length ? '你填的字更少' : '多/少了一个字'}`;
      }
      return `再想想：答案以「${c.answer.slice(0, 1)}」开头，共 ${a.length} 个字`;
    };

    const submit = (): void => {
      if (st.answered) return;
      const c = items[st.idx];
      const ok = normCloze(st.ans) === normCloze(c.answer);
      if (!st.ans.trim()) {
        hint(ctx, '先填空，再按 Enter 提交');
        return;
      }
      void ctx.svc.act('review', 'submit-cloze', { id: c.id, ok }).then((res) => {
        if (!res.ok) {
          hint(ctx, res.message);
          return;
        }
        st.answered = true;
        st.ok = ok;
        hint(ctx, ok ? '' : nearHint(c, st.ans));
        render();
      });
    };
    const next = (): void => {
      void ctx.svc.act('review', 'next-cloze', {}).then(() => {
        st.idx = (st.idx + 1) % items.length;
        st.answered = false;
        st.ok = false;
        st.ans = '';
        hint(ctx, '');
        render();
      });
    };

    const render = (): void => {
      const c = items[st.idx];
      const cls = st.answered ? (st.ok ? 'is-ok' : 'is-no') : '';
      setHtml(ctx.el, `
        <div class="bzhm-wb-review-cloze">
          <div class="bzhm-wb-review-cloze-text">
            <span>${ctx.esc(c.before)}</span><input type="text" class="${cls}" value="${ctx.esc(st.ans)}" ${st.answered ? 'disabled' : ''} placeholder="填空" autocomplete="off"/>
            <span>${ctx.esc(c.after)}</span>
          </div>
          <div class="bzhm-wb-review-cloze-ans">${st.answered ? `${st.ok ? '回答正确 · ' : '回答错误 · '}答案：${ctx.esc(c.answer)}` : ctx.esc(c.hint || '输入答案后按 Enter')}</div>
          <div class="bzhm-wb-review-row">
            ${st.answered
              ? '<button type="button" class="bzhm-wb-review-btn bzhm-wb-review-btn-ghost" data-act="next">下一题 <kbd>Enter</kbd></button>'
              : '<button type="button" class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="submit">提交 <kbd>Enter</kbd></button>'}
          </div>
        </div>`);
      const inp = ctx.el.querySelector<HTMLInputElement>('input');
      if (!inp) return;
      inp.addEventListener('input', () => { st.ans = inp.value; });
      inp.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (st.answered) next();
        else submit();
      });
      if (!st.answered) inp.focus({ preventScroll: true });
    };

    bind(ctx, (btn) => {
      if (btn.dataset.act === 'submit') submit();
      else if (btn.dataset.act === 'next') next();
    });
    render();
  },
};

/* ---------------- 5. AI 做题 ---------------- */

interface QuizState {
  idx: number;
  /** -1 = 本题还没作答；否则为所选选项下标 */
  picked: number;
  answered: number;
  correct: number;
}

const quizStates = new WeakMap<HTMLElement, QuizState>();
const QUIZ_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const reviewQuiz: WorkbenchWidgetDef = {
  id: 'review-quiz',
  domain: 'review',
  name: 'AI 做题',
  desc: '在卡片里直接刷题，点选判对错、看解析',
  w: 6,
  h: 4,
  minW: 4,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const list = r.quiz;

    if (list.length === 0) {
      setHtml(ctx.el, `
        <div class="bzhm-wb-review-quiz">
          <div class="bzhm-wb-review-quiz-meta"><span>${ctx.esc(tr('做题练习'))}</span><span>${ctx.esc(tr('题库 {n} 题', { n: 0 }))}</span></div>
          <div class="bzhm-wb-review-quiz-q">${ctx.esc(tr('题库还是空的，去复习插件里生成题目'))}</div>
          <div class="bzhm-wb-review-row">
            <button type="button" class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="open-quiz">${ctx.esc(tr('去做题练习'))}</button>
          </div>
        </div>`);
      bind(ctx, (btn) => {
        if (btn.dataset.act !== 'open-quiz') return;
        void ctx.svc.act('review', 'open-quiz', {}).then((res) => {
          if (!res.ok) hint(ctx, res.message);
        });
      });
      return;
    }

    let st = quizStates.get(ctx.el);
    if (!st) {
      st = { idx: 0, picked: -1, answered: 0, correct: 0 };
      quizStates.set(ctx.el, st);
    }
    const S = st;
    const total = list.length;

    const render = (): void => {
      if (S.idx >= total) S.idx = 0;
      const q = list[S.idx];
      const picked = S.picked;
      const done = picked >= 0;
      const opts = q.options.map((o, i) => {
        let cls = '';
        if (done) {
          if (i === q.answer) cls = ' is-ok';
          else if (i === picked) cls = ' is-no';
        }
        return `<button type="button" class="bzhm-wb-review-opt${cls}" data-act="pick" data-i="${i}"${done ? ' disabled' : ''} title="${ctx.esc(o)}">
          <span class="bzhm-wb-review-opt-k">${QUIZ_LETTERS[i] ?? String(i + 1)}</span>
          <span class="bzhm-wb-review-opt-t">${ctx.esc(o)}</span>
        </button>`;
      }).join('');
      const right = done && picked === q.answer;
      const explainText = q.explain || (done ? (right ? '答对了' : `正确答案：${QUIZ_LETTERS[q.answer] ?? String(q.answer + 1)}`) : '');
      const last = S.idx === total - 1;
      const stat = S.answered > 0 ? `答对 ${S.correct}/${S.answered}` : '点选项看对错与解析';
      setHtml(ctx.el, `
        <div class="bzhm-wb-review-quiz">
          <div class="bzhm-wb-review-quiz-meta"><span>${ctx.esc(stat)}</span><span>${S.idx + 1}/${total}</span></div>
          <div class="bzhm-wb-review-quiz-q">${ctx.esc(q.q || '（题干为空）')}</div>
          <div class="bzhm-wb-review-opts">${opts}</div>
          ${done ? `<div class="bzhm-wb-review-quiz-explain">${ctx.esc(explainText)}</div>` : ''}
          <div class="bzhm-wb-review-row">
            ${done ? `<button type="button" class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="next">${last ? '从头再来' : '下一题'}</button>` : ''}
            <button type="button" class="bzhm-wb-review-btn" data-act="open-quiz">去复习面板</button>
          </div>
        </div>`);
    };

    const clearHint = (): void => {
      const h = ctx.el.querySelector<HTMLElement>('.bzhm-wb-review-hint');
      if (h) h.textContent = '';
    };

    bind(ctx, (btn) => {
      const act = btn.dataset.act ?? '';
      if (act === 'pick') {
        if (S.picked >= 0) return;
        const i = Number(btn.dataset.i);
        const q = list[S.idx];
        if (!q || !Number.isInteger(i) || i < 0 || i >= q.options.length) return;
        S.picked = i;
        S.answered += 1;
        if (i === q.answer) S.correct += 1;
        clearHint();
        render();
        return;
      }
      if (act === 'next') {
        if (S.picked < 0) return;
        if (S.idx >= total - 1) {
          S.idx = 0;
          S.picked = -1;
          S.answered = 0;
          S.correct = 0;
        } else {
          S.idx += 1;
          S.picked = -1;
        }
        render();
        return;
      }
      if (act === 'open-quiz') {
        void ctx.svc.act('review', 'open-quiz', {}).then((res) => {
          if (!res.ok) hint(ctx, res.message);
        });
      }
    });

    render();
  },
};

/* ---------------- 6. 连续打卡（一…日标签 + 今天标记，不再塞留存率） ---------------- */

const reviewStreak: WorkbenchWidgetDef = {
  id: 'review-streak',
  domain: 'review',
  name: '连续打卡',
  desc: '连续天数与本周每天复习量',
  w: 3,
  h: 2,
  minW: 3,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const now = new Date(ctx.data.loadedAt || Date.now());
    const week = r.week;
    const weekSum = week.reduce((a, b) => a + b, 0);
    const dots = week.map((v, i) => {
      const today = i === week.length - 1;
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (week.length - 1 - i));
      const wd = MON_INDEX(d);
      const cls = 'bzhm-wb-review-dot7' + (v > 0 ? ' is-on' : '') + (today ? ' is-today' : '');
      return `<span class="bzhm-wb-review-daycol" title="${weekLabels()[wd]} · ${dayKeyOf(d)} · ${ctx.esc(tr('{n} 张', { n: v }))}">
        <span class="${cls}"></span>
        <span class="bzhm-wb-review-wd${today ? ' is-today' : ''}">${weekLabels()[wd]}</span>
      </span>`;
    }).join('');
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-streak" data-act="open">
        <div class="bzhm-wb-review-streak-top">
          <span class="bzhm-wb-review-streak-num">${ctx.esc(r.streak)}</span>
          <span class="bzhm-wb-review-streak-unit">${ctx.esc(tr('天连续打卡'))}</span>
          <span class="bzhm-wb-review-streak-week">${ctx.esc(tr('本周 {n} 张', { n: weekSum }))}</span>
        </div>
        <div class="bzhm-wb-review-week">${dots}</div>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'open') return;
      void ctx.svc.act('review', 'open', {});
    });
  },
};

/* ---------------- 7. 复习热力（列=周，行=星期，今天描边，点格看当天） ---------------- */

const reviewHeat: WorkbenchWidgetDef = {
  id: 'review-heat',
  domain: 'review',
  name: '复习热力',
  desc: '近 28 天复习量：列是周、行是星期，点格看当天',
  w: 4,
  h: 3,
  minW: 3,
  minH: 3,
  settings: [
    {
      key: 'days',
      label: '天数',
      type: 'select',
      default: '28',
      options: [
        { label: '7 天', value: '7' },
        { label: '14 天', value: '14' },
        { label: '28 天', value: '28' },
      ],
    },
  ],
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const days = Number(ctx.settings.days) === 7 ? 7 : Number(ctx.settings.days) === 14 ? 14 : 28;
    const heat = r.heat.slice(-days);
    const max = Math.max(...heat, 1);
    const lv = (v: number): string => {
      if (!v) return 'lv0';
      const t = v / max;
      if (t <= 0.25) return 'lv1';
      if (t <= 0.5) return 'lv2';
      if (t <= 0.75) return 'lv3';
      return 'lv4';
    };
    const now = new Date(ctx.data.loadedAt || Date.now());
    const todayKey = dayKeyOf(now);
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
    const cells: Array<{ date: Date; v: number; today: boolean }> = [];
    for (let i = 0; i < days; i += 1) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      cells.push({ date: d, v: heat[i] ?? 0, today: dayKeyOf(d) === todayKey });
    }
    const offset = MON_INDEX(start);
    const totalSlots = offset + days;
    const cols = Math.ceil(totalSlots / 7);
    const sum = heat.reduce((a, b) => a + b, 0);
    /* 行 = 星期（一…日），列 = 周；用 grid-auto-flow: column 按列填 */
    const slots: string[] = [];
    for (let s = 0; s < cols * 7; s += 1) {
      const idx = s - offset;
      if (s < offset || idx >= days) {
        slots.push('<span class="bzhm-wb-review-heat-cell is-blank" aria-hidden="true"></span>');
        continue;
      }
      const c = cells[idx];
      const key = dayKeyOf(c.date);
      slots.push(`<button type="button" class="bzhm-wb-review-heat-cell ${lv(c.v)}${c.today ? ' is-today' : ''}" data-act="cell" data-i="${idx}" data-label="${c.date.getMonth() + 1}月${c.date.getDate()}日 · ${c.v} 张" title="${key} · ${c.v} 张" aria-label="${key} ${c.v} 张"></button>`);
    }
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-heat">
        <div class="bzhm-wb-review-heat-body">
          <div class="bzhm-wb-review-heat-wds"><span>一</span><span></span><span>三</span><span></span><span>五</span><span></span><span>日</span></div>
          <div class="bzhm-wb-review-heat-grid" style="grid-template-columns: repeat(${cols}, minmax(0, 1fr)); grid-template-rows: repeat(7, minmax(0, 1fr));">${slots.join('')}</div>
        </div>
        <div class="bzhm-wb-review-heat-foot" data-detail>近 ${days} 天 · ${sum} 张 · 点格子看当天</div>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act === 'cell') {
        const detail = ctx.el.querySelector<HTMLElement>('[data-detail]');
        if (detail) detail.textContent = btn.dataset.label ?? '';
        return;
      }
      if (btn.dataset.act === 'open') void ctx.svc.act('review', 'open', {});
    });
  },
};

/* ---------------- 8. 快速制卡（选牌组 / 多行 / Ctrl+Enter / 成功后继续） ---------------- */

let lastDeckName = '';

const reviewNewcard: WorkbenchWidgetDef = {
  id: 'review-newcard',
  domain: 'review',
  name: '快速制卡',
  desc: '选牌组、多行输入，Ctrl+Enter 保存后可接着加',
  w: 4,
  h: 3,
  minW: 3,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const deckNames = r.decks.map((d) => d.name).filter(Boolean);
    if (!deckNames.includes('手动创建')) deckNames.push('手动创建');
    const chosen = deckNames.includes(lastDeckName) ? lastDeckName : deckNames[0];
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-newcard">
        <div class="bzhm-wb-review-newcard-top">
          <label class="bzhm-wb-review-field bzhm-wb-review-field--deck"><span>牌组</span>
            <select data-deck aria-label="牌组">
              ${deckNames.map((n) => `<option value="${ctx.esc(n)}"${n === chosen ? ' selected' : ''}>${ctx.esc(n)}</option>`).join('')}
            </select>
          </label>
          <span class="bzhm-wb-review-newcard-kbd">Ctrl+Enter 保存</span>
        </div>
        <div class="bzhm-wb-review-field"><label>问题</label><textarea rows="2" data-q placeholder="输入问题（可多行）"></textarea></div>
        <div class="bzhm-wb-review-field"><label>答案</label><textarea rows="2" data-a placeholder="输入答案（可多行）"></textarea></div>
        <button type="button" class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="add" disabled>加入牌组</button>
      </div>`);
    const sel = ctx.el.querySelector<HTMLSelectElement>('[data-deck]');
    const qi = ctx.el.querySelector<HTMLTextAreaElement>('[data-q]');
    const ai = ctx.el.querySelector<HTMLTextAreaElement>('[data-a]');
    const btn = ctx.el.querySelector<HTMLButtonElement>('button[data-act="add"]');
    if (!qi || !ai || !btn) return;
    const sync = (): void => { btn.disabled = !(qi.value.trim() && ai.value.trim()); };
    qi.addEventListener('input', sync);
    ai.addEventListener('input', sync);
    sel?.addEventListener('change', () => { lastDeckName = sel.value; });

    const save = (): void => {
      const q = qi.value.trim();
      const a = ai.value.trim();
      if (!q || !a) return;
      const deck = sel?.value || '手动创建';
      lastDeckName = deck;
      void ctx.svc.act('review', 'add-card', { q, a, deck }).then((res) => {
        hint(ctx, res.message);
        if (res.ok) {
          qi.value = '';
          ai.value = '';
          sync();
          qi.focus({ preventScroll: true });
        }
      });
    };

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        save();
      }
    };
    qi.addEventListener('keydown', onKey);
    ai.addEventListener('keydown', onKey);
    ctx.onCleanup(() => {
      qi.removeEventListener('input', sync);
      ai.removeEventListener('input', sync);
      qi.removeEventListener('keydown', onKey);
      ai.removeEventListener('keydown', onKey);
    });
    bind(ctx, (b) => { if (b.dataset.act === 'add') save(); });
  },
};

/* ---------------- 9. 到期预测（按快照时间算标签，点柱看当天张数） ---------------- */

const WEEK_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function forecastLabels(n: number, baseMs: number): string[] {
  const out: string[] = [];
  const now = new Date(baseMs);
  for (let i = 0; i < n; i += 1) {
    if (i === 0) out.push('今天');
    else if (i === 1) out.push('明天');
    else if (i === 2) out.push('后天');
    else {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      out.push(WEEK_LABELS[d.getDay()]);
    }
  }
  return out;
}

const reviewForecast: WorkbenchWidgetDef = {
  id: 'review-forecast',
  domain: 'review',
  name: '到期预测',
  desc: '未来几天到期量分布，点柱看当天张数',
  w: 4,
  h: 3,
  minW: 3,
  minH: 3,
  settings: [
    {
      key: 'days',
      label: '天数',
      type: 'select',
      default: '7',
      options: [
        { label: '7 天', value: '7' },
        { label: '14 天', value: '14' },
      ],
    },
  ],
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const days = Number(ctx.settings.days) === 14 ? 14 : 7;
    const data = r.forecast.slice(0, days);
    if (!data.length || data.every((v) => v === 0)) {
      renderEmpty(ctx, '近期没有到期卡片', { label: '打开复习面板', action: 'open' });
      return;
    }
    const maxV = Math.max(...data, 1);
    const peak = data.indexOf(maxV);
    const base = ctx.data.loadedAt || Date.now();
    const labels = forecastLabels(data.length, base);
    const cols = data.map((v, i) => {
      const h = v === 0 ? 8 : Math.max(18, Math.round((v / maxV) * 100));
      const cls = [
        'bzhm-wb-review-fc-bar',
        i === 0 ? ' is-today' : '',
        i === peak && v > 0 ? ' is-peak' : '',
      ].join('');
      return `<button type="button" class="bzhm-wb-review-fc-col" data-act="bar" data-i="${i}" data-label="${ctx.esc(labels[i])} · ${v} 张" title="${ctx.esc(labels[i])} ${v} 张">
        <span class="bzhm-wb-review-fc-val">${v > 0 ? ctx.esc(v) : ''}</span>
        <div class="bzhm-wb-review-fc-track"><i class="${cls}" style="height:${h}%"></i></div>
        <span class="bzhm-wb-review-fc-lab">${ctx.esc(labels[i])}</span>
      </button>`;
    }).join('');
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-fc">
        <div class="bzhm-wb-review-fc-bars">${cols}</div>
        <div class="bzhm-wb-review-fc-foot" data-detail>峰值 ${ctx.esc(labels[peak])} · ${data[peak]} 张 · 点柱子看当天</div>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'bar') return;
      const detail = ctx.el.querySelector<HTMLElement>('[data-detail]');
      if (detail) detail.textContent = btn.dataset.label ?? '';
    });
  },
};

/* ---------------- 10. 今日复习（主卡：大数字 = 逾期 + 今天到期 + 新卡） ---------------- */

const reviewToday: WorkbenchWidgetDef = {
  id: 'review-today',
  domain: 'review',
  name: '今日复习',
  desc: '今天要复习的总数、逾期、新卡与已复习，一键开始',
  w: 3,
  h: 2,
  minW: 3,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const total = r.due + r.overdue + r.todayNew;
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-today">
        <div class="bzhm-wb-review-today-main">
          <span class="bzhm-wb-review-today-big">${ctx.esc(total)}</span>
          <span class="bzhm-wb-review-today-unit">${ctx.esc(tr('张待复习'))}</span>
        </div>
        <div class="bzhm-wb-review-today-sub">
          <span class="${r.overdue > 0 ? 'is-warn' : ''}">${ctx.esc(tr('逾期 {n}', { n: r.overdue }))}</span>
          <span>${ctx.esc(tr('新卡 {n}', { n: r.todayNew }))}</span>
          <span>${ctx.esc(tr('已复习 {n}', { n: r.reviewedToday }))}</span>
        </div>
        <button type="button" class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="start">${ctx.esc(total > 0 ? tr('开始本轮') : tr('打开复习面板'))}</button>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'start') return;
      if (total <= 0) {
        void ctx.svc.act('review', 'open', {});
        return;
      }
      void ctx.svc.act('review', 'start-session', {}).then((res) => {
        if (!res.ok) hint(ctx, res.message);
        else if (res.message) ctx.svc.toast(res.message);
      });
    });
  },
};

/* ---------------- 11. 评分分布（标明历史累计口径） ---------------- */

const RATING_META = [
  { key: 'again', label: tr('忘了'), cls: 'is-again' },
  { key: 'hard', label: tr('困难'), cls: 'is-hard' },
  { key: 'good', label: tr('一般'), cls: 'is-good' },
  { key: 'easy', label: tr('简单'), cls: 'is-easy' },
] as const;

const reviewRatings: WorkbenchWidgetDef = {
  id: 'review-ratings',
  domain: 'review',
  name: '评分分布',
  desc: '四档评级历史累计占比',
  w: 4,
  h: 3,
  minW: 3,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const total = RATING_META.reduce((n, m) => n + r.rated[m.key], 0);
    if (total === 0) {
      renderEmpty(ctx, '还没有评分记录', { label: '打开复习面板', action: 'open' });
      return;
    }
    const rows = RATING_META.map((m) => {
      const v = r.rated[m.key];
      const pct = Math.round((v / total) * 100);
      return `<div class="bzhm-wb-review-rrow">
        <span class="bzhm-wb-review-rdot ${m.cls}"></span>
        <span class="bzhm-wb-review-rname">${m.label}</span>
        <span class="bzhm-wb-review-rbar"><i class="${m.cls}" style="width:${pct}%"></i></span>
        <span class="bzhm-wb-review-rnum">${ctx.esc(v)}</span>
      </div>`;
    }).join('');
    const kept = r.rated.good + r.rated.easy;
    const retention = Math.round((kept / total) * 100);
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-ratings">
        <div class="bzhm-wb-review-rrows">${rows}</div>
        <div class="bzhm-wb-review-ratings-foot">
          <span>历史累计 ${total} 次</span>
          <span class="bzhm-wb-review-ratings-pct">记住了 ${retention}%</span>
        </div>
      </div>`);
  },
};

export const REVIEW_WIDGETS: WorkbenchWidgetDef[] = [
  reviewPlan,
  reviewDecks,
  reviewFlash,
  reviewCloze,
  reviewQuiz,
  reviewStreak,
  reviewHeat,
  reviewNewcard,
  reviewForecast,
  reviewToday,
  reviewRatings,
];