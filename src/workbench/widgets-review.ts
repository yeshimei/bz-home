/* ============================================================
 * bz home · 工作台 · bz Review（复习）域小组件
 *
 * 数据只读 ctx.data.review；缺失 / 错误 / 空数据一律诚实空态，不编题。
 * 交互统一走 ctx.svc.act('review', action, payload)，返回值做内联提示。
 * ============================================================ */
import type { ReviewSnap, WidgetContext, WorkbenchWidgetDef } from './types';
import { setHtml } from '../ui/dom';

/* ---------------- 本地状态（按卡片元素隔离，卸载即回收） ---------------- */

interface FlashState {
  idx: number;
  revealed: boolean;
}

interface ClozeState {
  idx: number;
  answered: boolean;
  ok: boolean;
  ans: string;
}

interface QuizState {
  idx: number;
  answered: boolean;
  picked: number | null;
  score: number;
}

const flashStates = new WeakMap<HTMLElement, FlashState>();
const clozeStates = new WeakMap<HTMLElement, ClozeState>();
const quizStates = new WeakMap<HTMLElement, QuizState>();

/* ---------------- 共用渲染件 ---------------- */

/** 缺 / 错 / 空态；返回 true 表示已落降级态，组件不再画正文 */
function renderState(ctx: WidgetContext, snap: ReviewSnap): boolean {
  if (snap.status === 'ok') return false;
  const box = createDiv({ cls: 'bzhm-wb-state' });
  const t = createDiv({ cls: 'bzhm-wb-state-t' });
  t.textContent = snap.status === 'missing'
    ? 'bz Review 未启用'
    : snap.status === 'error'
      ? '读取失败'
      : '还没有卡片';
  const s = createDiv({ cls: 'bzhm-wb-state-s' });
  s.textContent = snap.message ?? '';
  box.append(t, s);
  ctx.el.replaceChildren(box);
  return true;
}

/** 域正常但某类题目为空（闪卡 / 挖空 / 做题 / 牌组） */
function renderEmpty(ctx: WidgetContext, text: string): void {
  const box = createDiv({ cls: 'bzhm-wb-review-empty' });
  const t = createDiv({ cls: 'bzhm-wb-empty-t' });
  t.textContent = text;
  box.append(t);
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

/* ---------------- 1. 今日到期 ---------------- */

const reviewDue: WorkbenchWidgetDef = {
  id: 'review-due',
  domain: 'review',
  name: '今日到期',
  desc: '本轮到期与逾期一览',
  w: 3,
  h: 2,
  minW: 3,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-due">
        <div class="bzhm-wb-review-due-num">${ctx.esc(r.due)}</div>
        <div class="bzhm-wb-review-due-sub">逾期 ${ctx.esc(r.overdue)} · 新卡 ${ctx.esc(r.todayNew)}</div>
        <button class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="start">开始本轮</button>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'start') return;
      void ctx.svc.act('review', 'start-session', {}).then((res) => {
        if (!res.ok) hint(ctx, res.message);
      });
    });
  },
};

/* ---------------- 2. 复习计划 ---------------- */

const reviewPlan: WorkbenchWidgetDef = {
  id: 'review-plan',
  domain: 'review',
  name: '复习计划',
  desc: '逾期 / 到期 / 未来三栏',
  w: 4,
  h: 3,
  minW: 4,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const chips = r.decks
      .slice(0, 2)
      .map((d) => `<span class="bzhm-wb-review-chip">${ctx.esc(d.name)}</span>`)
      .join('');
    const cols = [
      { key: 'overdue', label: '已逾期', val: r.overdue },
      { key: 'due', label: '今天到期', val: r.due },
      { key: 'future', label: '未来', val: r.future },
    ];
    setHtml(ctx.el, `<div class="bzhm-wb-review-plan">
        <div class="bzhm-wb-review-plan-cols">${cols.map((c) => `
          <button class="bzhm-wb-review-plan-col" data-act="plan" data-key="${c.key}" data-label="${ctx.esc(c.label)}">
            <span class="bzhm-wb-review-plan-label">${ctx.esc(c.label)}</span>
            <span class="bzhm-wb-review-plan-num">${ctx.esc(c.val)}</span>
          </button>`).join('')}</div>
        ${chips ? `<div class="bzhm-wb-review-plan-decks">${chips}</div>` : ''}
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'plan') return;
      const vals: Record<string, number> = { overdue: r.overdue, due: r.due, future: r.future };
      void ctx.svc.act('review', 'plan', { key: btn.dataset.key }).then(() => {
        ctx.svc.toast(`${btn.dataset.label} ${vals[btn.dataset.key ?? ''] ?? 0} 张`);
      });
    });
  },
};

/* ---------------- 3. 牌组 ---------------- */

const reviewDecks: WorkbenchWidgetDef = {
  id: 'review-decks',
  domain: 'review',
  name: '牌组',
  desc: '按牌组查看到期与留存',
  w: 4,
  h: 3,
  minW: 4,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    if (!r.decks.length) {
      renderEmpty(ctx, '还没有牌组');
      return;
    }
    setHtml(ctx.el, `<div class="bzhm-wb-review-decks">${r.decks.map((d) => {
      const pct = Math.round((d.retention ?? 0) * 100);
      return `<div class="bzhm-wb-review-deck" data-act="deck" data-id="${ctx.esc(d.id)}" data-name="${ctx.esc(d.name)}">
        <span class="bzhm-wb-review-dot"></span>
        <span class="bzhm-wb-review-deck-name">${ctx.esc(d.name)}</span>
        <span class="bzhm-wb-review-deck-due">${ctx.esc(d.due)} 张</span>
        <span class="bzhm-wb-review-minibar"><i style="width:${pct}%"></i></span>
      </div>`;
    }).join('')}</div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'deck') return;
      void ctx.svc.act('review', 'open', { key: btn.dataset.id }).then((res) => {
        if (res.ok) ctx.svc.toast(`打开牌组 · ${btn.dataset.name}`);
        else hint(ctx, res.message);
      });
    });
  },
};

/* ---------------- 4. 闪卡快测 ---------------- */

const reviewFlash: WorkbenchWidgetDef = {
  id: 'review-flash',
  domain: 'review',
  name: '闪卡快测',
  desc: '四档评级即时排期',
  w: 6,
  h: 3,
  minW: 4,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const flash = r.flash;
    if (!flash.length) {
      renderEmpty(ctx, '暂无卡片');
      return;
    }
    const st: FlashState = flashStates.get(ctx.el) ?? { idx: 0, revealed: false };
    flashStates.set(ctx.el, st);
    st.idx = Math.min(st.idx, flash.length - 1);

    const render = (): void => {
      const card = flash[st.idx];
      const rates = [
        { key: 'again', label: '忘了' },
        { key: 'hard', label: '困难' },
        { key: 'good', label: '一般' },
        { key: 'easy', label: '简单' },
      ];
      setHtml(ctx.el, `
        <div class="bzhm-wb-review-flash">
          <div class="bzhm-wb-review-flash-meta">
            <span>${st.idx + 1} / ${flash.length}</span>
            <span>今日已评 ${ctx.esc(r.reviewedToday)}</span>
          </div>
          <div class="bzhm-wb-review-flash-card">
            <div class="bzhm-wb-review-flash-deck">${ctx.esc(card.deck || '')}</div>
            <div class="bzhm-wb-review-flash-q">${ctx.esc(card.q)}</div>
            ${st.revealed ? `
              <div class="bzhm-wb-review-flash-a">${ctx.esc(card.a)}</div>
              <div class="bzhm-wb-review-rate">
                ${rates.map((x) => `<button data-act="rate" data-key="${x.key}" data-label="${ctx.esc(x.label)}">${x.label}</button>`).join('')}
              </div>`
            : `<div class="bzhm-wb-review-center"><button class="bzhm-wb-review-btn bzhm-wb-review-btn-ghost" data-act="reveal">显示答案</button></div>`}
          </div>
        </div>`);
    };

    bind(ctx, (btn) => {
      const act = btn.dataset.act;
      if (act === 'reveal') {
        void ctx.svc.act('review', 'reveal', {}).then(() => {
          st.revealed = true;
          render();
        });
        return;
      }
      if (act === 'rate') {
        const card = flash[st.idx];
        void ctx.svc.act('review', 'rate', { id: card.id, rating: btn.dataset.key }).then((res) => {
          if (!res.ok) {
            hint(ctx, res.message);
            return;
          }
          st.idx = (st.idx + 1) % flash.length;
          st.revealed = false;
          render();
        });
      }
    });
    render();
  },
};

/* ---------------- 5. 挖空填空 ---------------- */

const reviewCloze: WorkbenchWidgetDef = {
  id: 'review-cloze',
  domain: 'review',
  name: '挖空填空',
  desc: '上下文补全即时判分',
  w: 4,
  h: 3,
  minW: 4,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const items = r.cloze;
    if (!items.length) {
      renderEmpty(ctx, '暂无题目');
      return;
    }
    const st: ClozeState = clozeStates.get(ctx.el) ?? { idx: 0, answered: false, ok: false, ans: '' };
    clozeStates.set(ctx.el, st);
    st.idx = Math.min(st.idx, items.length - 1);

    const norm = (s: string): string => String(s || '').replace(/\s+/g, '').toLowerCase();

    const render = (): void => {
      const c = items[st.idx];
      const cls = st.answered ? (st.ok ? 'is-ok' : 'is-no') : '';
      setHtml(ctx.el, `
        <div class="bzhm-wb-review-cloze">
          <div class="bzhm-wb-review-cloze-text">
            <span>${ctx.esc(c.before)}</span><input type="text" class="${cls}" value="${ctx.esc(st.ans)}" ${st.answered ? 'disabled' : ''} placeholder="填空" autocomplete="off"/>
            <span>${ctx.esc(c.after)}</span>
          </div>
          <div class="bzhm-wb-review-cloze-ans">${st.answered ? (st.ok ? '回答正确 · ' : '回答错误 · ') + '答案：' + ctx.esc(c.answer) : ctx.esc(c.hint || '')}</div>
          <div class="bzhm-wb-review-row">
            ${st.answered
              ? `<button class="bzhm-wb-review-btn bzhm-wb-review-btn-ghost" data-act="next">下一题</button>`
              : `<button class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="submit">提交</button>`}
          </div>
        </div>`);
      const inp = ctx.el.querySelector<HTMLInputElement>('input');
      if (inp) inp.addEventListener('input', () => { st.ans = inp.value; });
    };

    bind(ctx, (btn) => {
      const c = items[st.idx];
      if (btn.dataset.act === 'submit') {
        const ok = norm(st.ans) === norm(c.answer);
        void ctx.svc.act('review', 'submit-cloze', { id: c.id, ok }).then(() => {
          st.answered = true;
          st.ok = ok;
          render();
        });
      } else if (btn.dataset.act === 'next') {
        void ctx.svc.act('review', 'next-cloze', {}).then(() => {
          st.idx = (st.idx + 1) % items.length;
          st.answered = false;
          st.ok = false;
          st.ans = '';
          render();
        });
      }
    });
    render();
  },
};

/* ---------------- 6. AI 做题 ---------------- */

const reviewQuiz: WorkbenchWidgetDef = {
  id: 'review-quiz',
  domain: 'review',
  name: 'AI 做题',
  desc: '四选一即时判分与解析',
  w: 6,
  h: 4,
  minW: 4,
  minH: 4,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const items = r.quiz;
    if (!items.length) {
      renderEmpty(ctx, '暂无题目');
      return;
    }
    const st: QuizState = quizStates.get(ctx.el) ?? { idx: 0, answered: false, picked: null, score: 0 };
    quizStates.set(ctx.el, st);
    st.idx = Math.min(st.idx, items.length - 1);

    const render = (): void => {
      const q = items[st.idx];
      const done = st.answered;
      setHtml(ctx.el, `
        <div class="bzhm-wb-review-quiz">
          <div class="bzhm-wb-review-quiz-meta"><span>${st.idx + 1} / ${items.length}</span><span>得分 ${st.score} / ${items.length}</span></div>
          <div class="bzhm-wb-review-quiz-q">${ctx.esc(q.q)}</div>
          <div class="bzhm-wb-review-opts">
            ${q.options.map((op, i) => {
              let cls = 'bzhm-wb-review-opt';
              if (done) {
                if (i === q.answer) cls += ' is-ok';
                else if (i === st.picked) cls += ' is-no';
              }
              return `<button class="${cls}" data-act="opt" data-i="${i}" ${done ? 'disabled' : ''}><span class="bzhm-wb-review-opt-k">${'ABCD'[i] ?? ''}</span><span>${ctx.esc(op)}</span></button>`;
            }).join('')}
          </div>
          ${done ? `<div class="bzhm-wb-review-quiz-explain">${ctx.esc(q.explain)}</div>
          <div class="bzhm-wb-review-row"><button class="bzhm-wb-review-btn bzhm-wb-review-btn-ghost" data-act="next">下一题</button></div>` : ''}
        </div>`);
    };

    bind(ctx, (btn) => {
      const q = items[st.idx];
      if (btn.dataset.act === 'opt') {
        const i = Number(btn.dataset.i);
        const ok = i === q.answer;
        void ctx.svc.act('review', 'answer-quiz', { id: q.id, ok }).then(() => {
          st.answered = true;
          st.picked = i;
          if (ok) st.score += 1;
          render();
        });
      } else if (btn.dataset.act === 'next') {
        void ctx.svc.act('review', 'next-quiz', {}).then(() => {
          st.idx = (st.idx + 1) % items.length;
          st.answered = false;
          st.picked = null;
          render();
        });
      }
    });
    render();
  },
};

/* ---------------- 7. 连续打卡 ---------------- */

const reviewStreak: WorkbenchWidgetDef = {
  id: 'review-streak',
  domain: 'review',
  name: '连续打卡',
  desc: '打卡天数与留存率',
  w: 3,
  h: 2,
  minW: 3,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const week = r.week;
    const dots = week.map((v, i) => {
      const today = i === week.length - 1;
      const cls = 'bzhm-wb-review-dot7' + (v > 0 ? ' is-on' : '');
      return `<span class="${cls}" title="${today ? '今天 · ' : ''}${v} 张"></span>`;
    }).join('');
    const pct = Math.round((r.retention || 0) * 100);
    const C = 2 * Math.PI * 9;
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-streak" data-act="open">
        <div class="bzhm-wb-review-streak-top">
          <span class="bzhm-wb-review-streak-num">${ctx.esc(r.streak)}</span>
          <span class="bzhm-wb-review-streak-unit">天连续打卡</span>
        </div>
        <div class="bzhm-wb-review-week">${dots}</div>
        <div class="bzhm-wb-review-retention">
          <svg class="bzhm-wb-review-ring" viewBox="0 0 22 22" width="22" height="22">
            <circle cx="11" cy="11" r="9" fill="none" stroke="var(--wb-bg2)" stroke-width="3"/>
            <circle cx="11" cy="11" r="9" fill="none" stroke="var(--wb-c-review)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}" transform="rotate(-90 11 11)"/>
          </svg>
          <span class="bzhm-wb-review-retention-txt">留存率 ${pct}%</span>
        </div>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'open') return;
      void ctx.svc.act('review', 'open', {});
    });
  },
};

/* ---------------- 8. 复习热力 ---------------- */

const reviewHeat: WorkbenchWidgetDef = {
  id: 'review-heat',
  domain: 'review',
  name: '复习热力',
  desc: '近 28 天复习量分布',
  w: 4,
  h: 3,
  minW: 3,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    const heat = r.heat;
    const max = Math.max(...heat, 1);
    const lv = (v: number): string => {
      if (!v) return 'lv0';
      const t = v / max;
      if (t <= 0.25) return 'lv1';
      if (t <= 0.5) return 'lv2';
      if (t <= 0.75) return 'lv3';
      return 'lv4';
    };
    const cells = heat.map((v) => `<span class="bzhm-wb-review-heat-cell ${lv(v)}" title="${v} 张"></span>`).join('');
    const sum = heat.reduce((a, b) => a + b, 0);
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-heat">
        <div class="bzhm-wb-review-heat-grid">${cells}</div>
        <div class="bzhm-wb-review-heat-foot" data-act="open">近 28 天 · ${sum} 张</div>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'open') return;
      void ctx.svc.act('review', 'open', {});
    });
  },
};

/* ---------------- 9. 快速制卡 ---------------- */

const reviewNewcard: WorkbenchWidgetDef = {
  id: 'review-newcard',
  domain: 'review',
  name: '快速制卡',
  desc: '问答两张直接入牌组',
  w: 4,
  h: 3,
  minW: 3,
  minH: 3,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-newcard">
        <div class="bzhm-wb-review-field"><label>问题</label><input type="text" placeholder="输入问题" autocomplete="off"/></div>
        <div class="bzhm-wb-review-field"><label>答案</label><input type="text" placeholder="输入答案" autocomplete="off"/></div>
        <button class="bzhm-wb-review-btn bzhm-wb-review-btn--primary" data-act="add" disabled>加入牌组</button>
      </div>`);
    const inputs = ctx.el.querySelectorAll<HTMLInputElement>('input');
    const qi = inputs[0];
    const ai = inputs[1];
    const btn = ctx.el.querySelector<HTMLButtonElement>('button');
    if (!btn) return;
    const sync = (): void => { btn.disabled = !(qi.value.trim() && ai.value.trim()); };
    qi.addEventListener('input', sync);
    ai.addEventListener('input', sync);
    ctx.onCleanup(() => {
      qi.removeEventListener('input', sync);
      ai.removeEventListener('input', sync);
    });

    bind(ctx, (b) => {
      if (b.dataset.act !== 'add') return;
      const q = qi.value.trim();
      const a = ai.value.trim();
      if (!q || !a) return;
      const deck = (r.decks[0] && r.decks[0].name) || '手动创建';
      void ctx.svc.act('review', 'add-card', { q, a, deck }).then((res) => {
        hint(ctx, res.message);
        if (res.ok) {
          qi.value = '';
          ai.value = '';
          sync();
        }
      });
    });
  },
};

/* ---------------- 10. 留存率 ---------------- */

const reviewRetention: WorkbenchWidgetDef = {
  id: 'review-retention',
  domain: 'review',
  name: '留存率',
  desc: '各牌组留存与弱项提示',
  w: 4,
  h: 3,
  minW: 3,
  minH: 2,
  mount(ctx) {
    const r = ctx.data.review;
    if (renderState(ctx, r)) return;
    if (!r.decks.length) {
      renderEmpty(ctx, '还没有牌组');
      return;
    }
    const pct = Math.round((r.retention || 0) * 100);
    const rows = r.decks.map((d) => {
      const p = Math.round((d.retention ?? 0) * 100);
      const weak = (d.retention ?? 0) < 0.8;
      return `<div class="bzhm-wb-review-ret-row${weak ? ' is-weak' : ''}" data-act="deck" data-id="${ctx.esc(d.id)}" data-name="${ctx.esc(d.name)}">
        <div class="bzhm-wb-review-ret-head">
          <span>${ctx.esc(d.name)}</span>
          <span class="bzhm-wb-review-ret-pct">${p}%${weak ? ' · 弱项' : ''}</span>
        </div>
        <div class="bzhm-wb-review-ret-bar"><i style="width:${p}%"></i></div>
      </div>`;
    }).join('');
    setHtml(ctx.el, `
      <div class="bzhm-wb-review-retention">
        <div class="bzhm-wb-review-ret-list">${rows}</div>
        <div class="bzhm-wb-review-ret-foot"><span>整体留存率</span><span class="bzhm-wb-review-ret-pct">${pct}%</span></div>
      </div>`);
    bind(ctx, (btn) => {
      if (btn.dataset.act !== 'deck') return;
      void ctx.svc.act('review', 'open', { key: btn.dataset.id });
    });
  },
};

export const REVIEW_WIDGETS: WorkbenchWidgetDef[] = [
  reviewDue,
  reviewPlan,
  reviewDecks,
  reviewFlash,
  reviewCloze,
  reviewQuiz,
  reviewStreak,
  reviewHeat,
  reviewNewcard,
  reviewRetention,
];
