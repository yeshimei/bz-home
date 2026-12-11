/* ============================================================
 * Scene Gallery · 第三方 provider，专门用来把 SceneKit 的 18 个
 * layout 逐个推上 bz home 的灵动岛。
 *
 * 它不 import bz-home 源码，只通过 BSP v1 的 window['bz-home:surface']
 * 握手、推卡、收动作。任何第三方都可以照这个文件接入同一套场景。
 * ============================================================ */
const { Plugin, SuggestModal } = require('obsidian');

const PROVIDER = {
  id: 'scene-gallery',
  name: 'Scene Gallery',
  version: '1.0.0',
  scopes: ['demo', 'scenes'],
  icon: 'layout-grid',
  accent: '#5B8CFF',
};

const SCENES = [
  'reader', 'focus', 'split', 'metric', 'brief', 'list', 'form', 'rail', 'pulse',
  'capture', 'voice', 'agenda', 'review', 'agent', 'publish', 'alert', 'queue', 'minimal',
];

const now = () => Date.now();
const ago = (seconds) => now() - seconds * 1000;

class ScenePicker extends SuggestModal {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
    this.setPlaceholder('选一个场景推上灵动岛');
  }

  getSuggestions(query) {
    const q = String(query || '').toLowerCase();
    return SCENES.filter((id) => !q || id.includes(q));
  }

  renderSuggestion(id, el) {
    el.createEl('div', { text: id });
  }

  onChooseSuggestion(id) {
    this.plugin.show(id);
  }
}

module.exports = class SceneGallery extends Plugin {
  constructor(...args) {
    super(...args);
    this.host = null;
    this.seq = 0;
    this.scene = 'reader';
    this.startedAt = now();
  }

  async onload() {
    this.addCommand({ id: 'next-scene', name: '下一个场景', callback: () => this.next(1) });
    this.addCommand({ id: 'prev-scene', name: '上一个场景', callback: () => this.next(-1) });
    this.addCommand({
      id: 'pick-scene',
      name: '选择场景…',
      callback: () => new ScenePicker(this).open(),
    });
    this.addCommand({ id: 'leave', name: '收起场景画廊', callback: () => this.leave() });

    this.connect(window['bz-home:surface']);
    this.registerDomEvent(document, 'bz-surface:host', (ev) => this.connect(ev.detail));
    this.registerDomEvent(window, 'bz-surface:host', (ev) => this.connect(ev.detail));
    this.registerEvent(this.app.workspace.on('layout-change', () => this.connect(window['bz-home:surface'])));
  }

  onunload() {
    this.leave();
    this.host = null;
  }

  connect(api) {
    if (!api || api === this.host) return;
    let reply;
    try {
      reply = api.hello(PROVIDER, { act: (action, payload) => this.act(action, payload) });
    } catch (err) {
      console.warn('[scene-gallery] hello failed', err);
      return;
    }
    if (!reply || !reply.ok) {
      console.warn('[scene-gallery] hello rejected:', reply && reply.message);
      return;
    }
    this.host = api;
    /* 连接只握手，不自动抢岛；用命令或测试显式 show(scene)。 */
  }

  leave() {
    if (!this.host) return;
    try {
      this.host.leave(PROVIDER.id, 'scene-gallery leave');
    } catch {
      /* host 已经走了 */
    }
  }

  next(delta) {
    const index = SCENES.indexOf(this.scene);
    const next = (index + delta + SCENES.length) % SCENES.length;
    this.show(SCENES[next]);
  }

  show(id) {
    if (!SCENES.includes(id)) return;
    this.scene = id;
    if (!this.host) this.connect(window['bz-home:surface']);
    if (!this.host) return;
    this.leave();
    this.seq = 0;
    if (id === 'queue') {
      this.push(this.queueCard());
      this.push(this.queueFocusCard());
      this.push(this.queueRailCard());
      this.push(this.card('review'));
      return;
    }
    this.push(this.card(id));
  }

  push(card) {
    if (!this.host) return;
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
      console.warn('[scene-gallery] post failed', err);
    }
  }

  base(key, status, layout, blocks, actions, extra = {}) {
    return {
      key,
      status,
      since: now(),
      ttl: 0,
      sticky: false,
      privacy: false,
      accent: PROVIDER.accent,
      layout,
      surfaces: ['island'],
      blocks,
      actions,
      ...extra,
    };
  }

  card(id) {
    const title = (text, sub) => ({ type: 'title', text, sub });
    const progress = (value, label) => ({ type: 'progress', value, label });
    const timer = (mode, seconds, label, since) => ({
      type: 'timer', mode, seconds, running: true, label,
      ...(since ? { since } : {}),
    });
    const rows = (items) => ({ type: 'rows', items });
    const text = (value, dim = true) => ({ type: 'text', text: value, dim });
    const badge = (value, tone = 'info') => ({ type: 'badge', text: value, tone });
    const series = (values, label, caption) => ({ type: 'series', values, label, caption });

    switch (id) {
      case 'reader':
        return this.base('reader', 'live', 'reader', [
          title('长夜将尽', '第四章 · 还剩 12 分钟'),
          progress(0.62, '本章进度'),
          timer('up', 0, '本次已读', ago(12 * 60)),
          rows([
            { k: '今日', v: '42 分钟', meta: '+12' },
            { k: '本章', v: '18 / 29 页', meta: '62%' },
            { k: '预计', v: '12 分钟', meta: '读完' },
          ]),
          text('你上次停在这里：雨水打在旧车站的铁皮顶上。', false),
        ], [
          { id: 'pause', label: '暂停', icon: 'pause', style: 'primary' },
          { id: 'bookmark', label: '书签', icon: 'bookmark', style: 'plain' },
          { id: 'focus', label: '专注', icon: 'timer', style: 'plain' },
          { id: 'next', label: '下一张', icon: 'chevrons-right', style: 'plain' },
        ], { privacy: true });

      case 'focus':
        return this.base('focus', 'live', 'focus', [
          title('深度工作', '第 2 轮 · 25 分钟'),
          progress(0.38, '本轮进度'),
          timer('down', 1518, '剩余', ago(0)),
          badge('专注中', 'info'),
        ], [
          { id: 'toggle', label: '暂停', icon: 'pause', style: 'primary' },
          { id: 'skip', label: '跳过', icon: 'skip-forward', style: 'plain' },
          { id: 'reset', label: '重置', icon: 'rotate-ccw', style: 'plain' },
        ]);

      case 'split':
        return this.base('split', 'live', 'split', [
          title('写完灵动岛文档', '专注 25 分钟'),
          text('把 16 套场景落进插件，先补协议再补样式。'),
          timer('down', 1458, '剩余'),
          rows([
            { k: '任务', v: '2 / 3', meta: '进行中' },
            { k: '今日', v: '2 轮', meta: '50 分钟' },
          ]),
        ], [
          { id: 'toggle', label: '暂停', icon: 'pause', style: 'primary' },
          { id: 'done', label: '完成', icon: 'check', style: 'plain' },
          { id: 'next', label: '下一张', icon: 'chevrons-right', style: 'plain' },
        ]);

      case 'metric':
        return this.base('metric', 'ambient', 'metric', [
          title('本周专注', '最近 7 天的节奏'),
          series([18, 32, 24, 45, 28, 52, 21], '最近 7 天', '220 分钟'),
          badge('比上周多 18%', 'ok'),
        ], [{ id: 'refresh', label: '刷新', icon: 'refresh-cw', style: 'plain' },
          { id: 'details', label: '查看报告', icon: 'list', style: 'plain' },
          { id: 'close', label: '收起', icon: 'chevrons-down', style: 'ghost' }]);

      case 'brief':
        return this.base('brief', 'ambient', 'brief', [
          title('长文速览', '上次读到 46%'),
          progress(0.46, '上次读到 46%'),
          text('你上次停在这里：雨水打在旧车站的铁皮顶上。', false),
        ], [
          { id: 'resume', label: '继续读', icon: 'book-open', style: 'primary' },
          { id: 'later', label: '稍后', icon: 'clock', style: 'plain' },
        ], { importance: 520 });

      case 'list':
        return this.base('list', 'due', 'list', [
          title('今日任务', '3 件待处理'),
          progress(0.34, '今日完成'),
          rows([
            { k: '写 BSP 文档', v: '30 分钟', meta: 'NOW', state: 'active' },
            { k: '补齐场景样式', v: '45 分钟', meta: 'NEXT', state: 'idle' },
            { k: '跑真机截图', v: '20 分钟', meta: 'DONE', state: 'done' },
          ]),
        ], [
          { id: 'add', label: '加一项', icon: 'plus', style: 'primary' },
          { id: 'next', label: '下一张', icon: 'chevrons-right', style: 'plain' },
        ]);

      case 'form':
        return this.base('form', 'due', 'form', [
          title('快速记录', '写一句就收进今日笔记'),
          text('表单提交后会把 payload 原样交回 provider。'),
          {
            type: 'form',
            fields: [
              { id: 'note', label: '记一笔', placeholder: '例如：把 rail 的节点改成 5 个' },
              { id: 'minutes', label: '分钟数', value: '25' },
            ],
            submit: { id: 'save', label: '保存', style: 'primary', icon: 'check' },
          },
        ], [{ id: 'close', label: '收起', style: 'plain' }]);

      case 'rail':
        return this.base('rail', 'live', 'rail', [
          title('同步到云端', '127 / 240 个文件'),
          progress(0.53, '同步进度'),
          rows([
            { k: '扫描', v: '240 个文件', meta: 'DONE', state: 'done' },
            { k: '上传', v: '127 / 240', meta: 'NOW', state: 'active' },
            { k: '校验', v: '等待中', meta: 'NEXT', state: 'idle' },
          ]),
          text('剩余约 2 分钟，完成后会自动关闭这张卡。'),
        ], [
          { id: 'toggle', label: '暂停', icon: 'pause', style: 'primary' },
          { id: 'cancel', label: '取消', icon: 'x', style: 'plain' },
        ]);

      case 'pulse':
        return this.base('pulse', 'live', 'pulse', [
          title('索引库', '扫描 · 嵌入 · 链接'),
          progress(0.68, '索引进度'),
          series([12, 26, 18, 42, 22, 36, 16, 52, 28, 20, 44, 30], '最近 12 次', '68%'),
          rows([
            { k: '扫描', v: '1,284 个文件', meta: 'DONE', state: 'done' },
            { k: '嵌入', v: '874 / 1,284', meta: 'NOW', state: 'active' },
            { k: '链接', v: '等待中', meta: 'NEXT', state: 'idle' },
          ]),
        ], [{ id: 'pause', label: '暂停', icon: 'pause', style: 'plain' },
          { id: 'details', label: '查看日志', icon: 'list', style: 'plain' },
          { id: 'close', label: '收起', icon: 'chevrons-down', style: 'ghost' }]);

      case 'capture':
        return this.base('capture', 'due', 'capture', [
          title('记一笔', '收件箱'),
          rows([
            { k: '收件箱', v: '', state: 'active' },
            { k: '工作', v: '', state: 'idle' },
            { k: '想法', v: '', state: 'idle' },
            { k: '阅读', v: '', state: 'idle' },
          ]),
          {
            type: 'form',
            fields: [{ id: 'note', label: '内容', placeholder: '随手写，回车保存', multiline: true }],
            submit: { id: 'save', label: '收进收件箱', style: 'primary', icon: 'inbox' },
          },
        ], [{ id: 'close', label: '收起', style: 'plain' }]);

      case 'voice':
        return this.base('voice', 'live', 'voice', [
          title('语音速记', '正在听写'),
          timer('up', 0, '已录制', ago(42)),
          series([12, 24, 38, 18, 46, 30, 54, 22, 40, 16, 32, 50, 26, 44, 20, 36], '波形', '00:42'),
          text('把刚才那个协议扩展的想法记下来：场景是骨架，内容是状态卡。', true),
        ], [
          { id: 'stop', label: '停止', icon: 'square', style: 'primary' },
          { id: 'save', label: '保存', icon: 'check', style: 'plain' },
        ], { privacy: true });

      case 'agenda':
        return this.base('agenda', 'ambient', 'agenda', [
          title('下一件事', '今天还有 3 个日程'),
          timer('down', 2520, '还有'),
          rows([
            { k: '产品评审', v: '会议室 A', meta: '15:30', state: 'active' },
            { k: '写作时间', v: '书桌', meta: '17:00', state: 'idle' },
            { k: '晚饭', v: '家里', meta: '19:00', state: 'idle' },
          ]),
        ], [
          { id: 'join', label: '加入', icon: 'video', style: 'primary' },
          { id: 'later', label: '稍后', icon: 'clock', style: 'plain' },
          { id: 'close', label: '收起', icon: 'chevrons-down', style: 'ghost' },
        ]);

      case 'review':
        return this.base('review', 'due', 'review', [
          title('今日复习', '间隔重复 · 3 张新卡'),
          badge('12', 'info'),
          rows([{ k: '什么是 BSP 的「加，不删；降级，不崩」？', v: '协议演进底线', meta: '第 3 张' }]),
        ], [
          { id: 'again', label: '重来', style: 'plain' },
          { id: 'hard', label: '困难', style: 'plain' },
          { id: 'good', label: '良好', style: 'primary' },
          { id: 'easy', label: '简单', style: 'plain' },
        ]);

      case 'agent':
        return this.base('agent', 'live', 'agent', [
          title('BZ Agent', '正在整理资料'),
          progress(0.6, '任务进度'),
          rows([
            { k: '读取需求', v: '完成', meta: 'DONE', state: 'done' },
            { k: '拉取社区资料', v: '完成', meta: 'DONE', state: 'done' },
            { k: '生成 16 套原型', v: '完成', meta: 'DONE', state: 'done' },
            { k: '落进插件', v: '正在写 SceneKit', meta: 'NOW', state: 'active' },
            { k: '真机截图', v: '等待中', meta: 'NEXT', state: 'idle' },
          ]),
        ], [
          { id: 'stop', label: '停止', icon: 'square', style: 'danger' },
          { id: 'details', label: '查看步骤', icon: 'list', style: 'plain' },
          { id: 'close', label: '收起', icon: 'chevrons-down', style: 'ghost' },
        ]);

      case 'publish':
        return this.base('publish', 'live', 'publish', [
          title('发布到博客', 'main → blog'),
          progress(0.72, '发布进度'),
          rows([
            { k: 'protocol.ts', v: '+38 / -2', meta: 'DONE', state: 'done' },
            { k: 'island.css', v: '+216 / -0', meta: 'NOW', state: 'active' },
            { k: 'docs/bsp-v1.md', v: '+46 / -12', meta: 'NEXT', state: 'idle' },
          ]),
        ], [
          { id: 'publish', label: '发布', icon: 'upload', style: 'primary' },
          { id: 'cancel', label: '取消', icon: 'x', style: 'plain' },
          { id: 'close', label: '收起', icon: 'chevrons-down', style: 'ghost' },
        ]);

      case 'alert':
        return this.base('alert', 'due', 'alert', [
          title('同步冲突', '本地与远端都改过'),
          text('2 个文件可能丢改动；对比后再合并。'),
          rows([
            { k: 'src/surface/view.ts', v: '本地 3 处 / 远端 2 处', meta: '本地', state: 'warn' },
            { k: 'styles.css', v: '本地 1 处 / 远端 4 处', meta: '远端', state: 'warn' },
          ]),
        ], [
          { id: 'compare', label: '对比', icon: 'git-compare', style: 'primary' },
          { id: 'local', label: '保留本地', style: 'plain' },
          { id: 'remote', label: '保留远端', style: 'plain' },
        ], { importance: 940, sticky: true });

      case 'queue':
        return this.base('queue', 'live', 'queue', [
          title('任务群岛', '专注 · 同步 · 复习'),
          rows([
            { k: '专注 · 深度工作', v: '24:50', meta: '第 2 轮 · 25 分钟', state: 'active' },
            { k: '同步 · 同步到云端', v: '53%', meta: '127 / 240', state: 'active' },
            { k: '复习 · 今日复习', v: '6m', meta: '12 张到期', state: 'idle' },
          ]),
        ], [
          { id: 'next', label: '切换任务', icon: 'chevrons-right', style: 'primary' },
          { id: 'close', label: '全部收起', icon: 'chevrons-down', style: 'plain' },
          { id: 'settings', label: '设置', icon: 'settings', style: 'ghost' },
        ], { importance: 850 });

      case 'minimal':
        return this.base('minimal', 'ambient', 'minimal', [
          title('呼吸', '留一点空白'),
          text('这张卡不抢镜，只在岛边呼吸。'),
        ], [], { importance: 380 });

      default:
        return this.base('reader', 'ambient', 'reader', [title('Scene Gallery', id)], []);
    }
  }

  queueCard() {
    return this.card('queue');
  }

  queueFocusCard() {
    return this.base('queue-focus', 'live', 'focus', [
      { type: 'title', text: '深度工作', sub: '第 2 轮 · 25 分钟' },
      { type: 'progress', value: 0.38, label: '本轮进度' },
      { type: 'timer', mode: 'down', seconds: 1518, running: true, label: '剩余' },
    ], [{ id: 'toggle', label: '暂停', icon: 'pause', style: 'plain' }], { importance: 780 });
  }

  queueRailCard() {
    return this.base('queue-rail', 'live', 'rail', [
      { type: 'title', text: '同步到云端', sub: '127 / 240' },
      { type: 'progress', value: 0.53, label: '同步进度' },
      { type: 'rows', items: [{ k: '上传', v: '127 / 240', meta: 'NOW', state: 'active' }] },
    ], [{ id: 'pause', label: '暂停', icon: 'pause', style: 'plain' }], { importance: 760 });
  }

  act(action, payload) {
    if (action === 'next') {
      this.next(1);
      return { ok: true, message: '下一个场景' };
    }
    if (action === 'close' || action === 'cancel') {
      this.leave();
      return { ok: true, message: '已收起场景画廊' };
    }
    if (action === 'save') {
      const note = String(payload && payload.note ? payload.note : '').trim();
      return { ok: true, message: note ? `已收下：${note}` : '写点什么再保存' };
    }
    if (action === 'again' || action === 'hard' || action === 'good' || action === 'easy') {
      return { ok: true, message: `评分：${action}` };
    }
    if (action === 'stop') {
      this.leave();
      return { ok: true, message: '已停止' };
    }
    return { ok: true, message: `收到：${action}` };
  }
};
