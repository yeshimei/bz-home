/* ============================================================
 * Focus Buddy · 一个完全独立的第三方 BSP v1 provider
 *
 * 它不 import bz-home 的任何源码，只通过 window['bz-home:surface']
 * 握手、推卡、收动作。可以单独复制进任何 vault，用来验证：
 *   - 第三方授权卡；
 *   - title / progress / timer / rows(meta) / series / badge / text；
 *   - form 表单与 payload 回传；
 *   - host 重载后重新 hello；
 *   - 保留 id 被拒绝。
 * ============================================================ */
const { Plugin } = require('obsidian');

const PROVIDER = {
  id: 'focus-buddy',
  name: 'Focus Buddy',
  version: '1.0.0',
  homepage: 'https://example.com/focus-buddy',
  scopes: ['focus', 'demo'],
  icon: 'timer',
  accent: '#4EA1D3',
};

const TOTAL_SECONDS = 25 * 60;

module.exports = class FocusBuddy extends Plugin {
  constructor(...args) {
    super(...args);
    this.host = null;
    this.helloed = null;
    this.seq = 0;
    this.mode = 'idle';
    this.remainingAtStart = TOTAL_SECONDS;
    this.resumedAt = 0;
    this.rounds = 2;
    this.startedAt = Date.now();
    this.qaCard = null;
  }

  async onload() {
    this.addCommand({
      id: 'push-card',
      name: '把专注卡推上灵动岛',
      callback: () => this.push(),
    });
    this.addCommand({
      id: 'test-form',
      name: '推一张表单测试卡',
      callback: () => this.pushForm(),
    });
    this.addCommand({
      id: 'test-metric',
      name: '推一张指标场景卡',
      callback: () => this.pushMetric(),
    });
    this.addCommand({
      id: 'test-reserved-id',
      name: '测试保留 id 是否被拒绝',
      callback: () => this.testReservedId(),
    });
    this.addCommand({
      id: 'leave',
      name: '撤掉 Focus Buddy 的卡',
      callback: () => this.leave(),
    });

    this.connect(window['bz-home:surface']);
    /* document 是主通道；window 是兼容别名，两个都听，谁先到都能握手 */
    this.registerDomEvent(document, 'bz-surface:host', (ev) => this.connect(ev.detail));
    this.registerDomEvent(window, 'bz-surface:host', (ev) => this.connect(ev.detail));
    this.registerEvent(
      this.app.workspace.on('layout-change', () => this.connect(window['bz-home:surface'])),
    );
    this.registerInterval(window.setInterval(() => this.watch(), 1000));
  }

  onunload() {
    this.leave();
    this.host = null;
    this.helloed = null;
  }

  /* ---------------- 连接 ---------------- */

  connect(api) {
    if (!api || api === this.host) return;
    this.host = api;
    let reply;
    try {
      reply = api.hello(PROVIDER, {
        act: (action, payload) => this.act(action, payload),
      });
    } catch (err) {
      console.warn('[focus-buddy] hello failed', err);
      this.host = null;
      return;
    }
    if (!reply || !reply.ok) {
      console.warn('[focus-buddy] hello rejected:', reply && reply.message);
      this.host = null;
      this.helloed = null;
      return;
    }
    this.helloed = api;
    this.push();
  }

  leave() {
    if (!this.host) return;
    try {
      this.host.leave(PROVIDER.id, 'focus-buddy unload');
    } catch {
      /* host 已经走了 */
    }
    this.helloed = null;
  }

  /* ---------------- 状态 ---------------- */

  remaining() {
    if (this.mode !== 'focus') return Math.max(0, this.remainingAtStart);
    return Math.max(0, this.remainingAtStart - (Date.now() - this.resumedAt) / 1000);
  }

  start() {
    if (this.mode === 'focus') return;
    this.resumedAt = Date.now();
    this.mode = 'focus';
    this.push();
  }

  pause() {
    if (this.mode !== 'focus') return;
    this.remainingAtStart = this.remaining();
    this.mode = 'paused';
    this.push();
  }

  reset() {
    this.mode = 'idle';
    this.remainingAtStart = TOTAL_SECONDS;
    this.resumedAt = 0;
    this.push();
  }

  finish() {
    if (this.mode !== 'focus') return;
    this.mode = 'done';
    this.remainingAtStart = 0;
    this.rounds += 1;
    this.push();
  }

  watch() {
    if (this.mode === 'focus' && this.remaining() <= 0) this.finish();
  }

  /* ---------------- 推卡 ---------------- */

  card(forForm = false) {
    if (forForm) return this.formCard();

    const running = this.mode === 'focus';
    const progress = running
      ? Math.max(0, Math.min(1, 1 - this.remaining() / TOTAL_SECONDS))
      : this.mode === 'done' ? 1 : Math.max(0, Math.min(1, 1 - this.remainingAtStart / TOTAL_SECONDS));
    const remaining = Math.round(this.remaining());
    const status = running ? 'live' : this.mode === 'done' ? 'done' : 'ambient';
    const label = running ? '专注中' : this.mode === 'paused' ? '已暂停' : this.mode === 'done' ? '完成' : '待开始';
    const sub = running
      ? `第 ${this.rounds + 1} 轮 · 25 分钟`
      : this.mode === 'done'
        ? `今天第 ${this.rounds} 轮 · 完成`
        : `今天 ${this.rounds} 轮 · 25 分钟`;

    const blocks = [
      { type: 'title', text: '深度工作', sub },
      { type: 'progress', value: progress, label: '本轮进度' },
      {
        type: 'timer',
        mode: 'down',
        since: running ? this.resumedAt : undefined,
        seconds: running ? Math.round(this.remainingAtStart) : remaining,
        running,
        label: '剩余',
      },
      {
        type: 'rows',
        items: [
          { k: '今日', v: `${this.rounds} 轮 / 50 分钟`, meta: '今天' },
          { k: '连续', v: '4 天', meta: '本周' },
          { k: '本轮', v: `${Math.round(progress * 100)}%`, meta: '25 分钟' },
        ],
      },
      { type: 'series', values: [12, 18, 9, 22, 15, 25, 20], label: '最近 7 天', caption: '121 分钟' },
    ];
    if (running) blocks.push({ type: 'badge', text: '专注中', tone: 'info' });
    if (this.mode === 'done') blocks.push({ type: 'badge', text: '已完成', tone: 'ok' });
    blocks.push({
      type: 'text',
      text: 'Focus Buddy 是一个独立第三方 provider，bz home 只负责渲染、仲裁和把动作送回来。',
      dim: true,
    });

    return {
      key: 'focus',
      status,
      importance: running ? 905 : this.mode === 'done' ? 690 : 480,
      since: running ? this.resumedAt : this.startedAt,
      ttl: 0,
      sticky: false,
      privacy: true,
      accent: PROVIDER.accent,
      layout: 'focus',
      surfaces: ['island'],
      blocks,
      actions: [
        {
          id: 'toggle',
          label: running ? '暂停' : this.mode === 'done' ? '再来一轮' : '开始',
          icon: running ? 'pause' : 'play',
          style: 'primary',
        },
        { id: 'skip', label: '跳过', icon: 'skip-forward', style: 'plain' },
        { id: 'reset', label: '重置', icon: 'rotate-ccw', style: 'plain' },
      ],
    };
  }

  formCard() {
    return {
      key: 'focus-form',
      status: 'due',
      importance: 760,
      since: Date.now(),
      ttl: 0,
      sticky: true,
      privacy: false,
      accent: PROVIDER.accent,
      layout: 'form',
      surfaces: ['island'],
      blocks: [
        { type: 'title', text: 'Focus Buddy 表单', sub: '验证 form 与 payload 回传' },
        { type: 'text', text: '填一句话，提交后会作为动作 payload 回到 provider。', dim: true },
        {
          type: 'form',
          fields: [
            { id: 'note', label: '这轮想做什么', placeholder: '例如：写完灵动岛文档' },
            { id: 'minutes', label: '分钟数', value: '25' },
          ],
          submit: { id: 'save', label: '保存到 Focus Buddy', style: 'primary', icon: 'check' },
        },
      ],
      actions: [{ id: 'close-form', label: '收起', style: 'plain' }],
    };
  }

  push() {
    this.pushCard(this.card(false));
  }

  metricCard() {
    return {
      key: 'metric-demo',
      status: 'due',
      importance: 720,
      since: Date.now(),
      ttl: 0,
      sticky: false,
      privacy: false,
      accent: PROVIDER.accent,
      layout: 'metric',
      surfaces: ['island'],
      blocks: [
        { type: 'title', text: '本周专注', sub: '最近 7 天的节奏' },
        { type: 'series', values: [18, 32, 24, 45, 28, 52, 21], label: '最近 7 天', caption: '220 分钟' },
        { type: 'badge', text: '比上周多 18%', tone: 'ok' },
      ],
      actions: [{ id: 'close-metric', label: '收起', style: 'plain' }],
    };
  }

  pushMetric() {
    this.pushCard(this.metricCard());
  }

  pushForm() {
    this.pushCard(this.formCard());
  }

  pushCard(card) {
    if (!this.host) {
      this.connect(window['bz-home:surface']);
      if (!this.host) return;
    }
    this.seq += 1;
    try {
      this.host.post({
        v: 1,
        kind: 'card',
        id: `${PROVIDER.id}-${this.seq}`,
        from: PROVIDER.id,
        seq: this.seq,
        card,
      });
    } catch (err) {
      console.warn('[focus-buddy] post failed', err);
      this.host = null;
      this.helloed = null;
    }
  }

  /* ---------------- 动作 ---------------- */

  act(action, payload) {
    if (action === 'close-metric') {
      this.leave();
      return { ok: true, message: '已收起指标卡' };
    }
    if (action === 'toggle') {
      if (this.mode === 'focus') this.pause();
      else {
        if (this.mode === 'done') this.remainingAtStart = TOTAL_SECONDS;
        this.start();
      }
      return { ok: true, message: this.mode === 'focus' ? '开始专注' : '已暂停' };
    }
    if (action === 'skip') {
      this.remainingAtStart = 0;
      this.mode = 'done';
      this.rounds += 1;
      this.push();
      return { ok: true, message: '已跳过本轮' };
    }
    if (action === 'reset') {
      this.reset();
      return { ok: true, message: '已重置' };
    }
    if (action === 'close-form') {
      this.qaCard = null;
      this.leave();
      return { ok: true, message: '已收起表单' };
    }
    if (action === 'save') {
      const note = String(payload && payload.note ? payload.note : '').trim();
      const minutes = String(payload && payload.minutes ? payload.minutes : '25').trim();
      return { ok: true, message: note ? `已保存：${note}（${minutes} 分钟）` : '写点什么再保存' };
    }
    return { ok: false, message: '不认识的动作' };
  }

  /* ---------------- QA ---------------- */

  testReservedId() {
    if (!this.host) return null;
    const reply = this.host.hello({
      id: 'bz-surface',
      name: 'Fake Consent',
      version: '1.0.0',
      scopes: ['system'],
      icon: 'shield',
    });
    console.info('[focus-buddy] reserved id hello:', reply);
    return reply;
  }
};
