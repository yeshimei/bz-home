/* BSP v1 最小 provider：不打包、不依赖 bz-home 源码，直接放进 vault 就能跑。
 * 它只做三件事：握手、推一张卡、把动作回执写回岛内。 */
const { Plugin } = require('obsidian');

const PROVIDER = {
  id: 'bsp-example',
  name: 'BSP Example',
  version: '1.0.0',
  scopes: ['demo'],
  icon: 'sparkles',
  accent: '#6E56CF',
};

module.exports = class BspExampleProvider extends Plugin {
  constructor(...args) {
    super(...args);
    this.api = null;
    this.seq = 0;
    this.startedAt = Date.now();
    this.count = 0;
  }

  async onload() {
    this.addCommand({
      id: 'push-card',
      name: 'Push a demo card',
      callback: () => this.pushCard(),
    });
    this.addCommand({
      id: 'leave',
      name: 'Remove my card',
      callback: () => this.api && this.api.leave(PROVIDER.id, 'manual'),
    });

    this.connect(window['bz-home:surface']);
    /* document 是主通道；window 是兼容别名 */
    document.addEventListener('bz-surface:host', (ev) => this.connect(ev.detail));
    window.addEventListener('bz-surface:host', (ev) => this.connect(ev.detail));
    /* 宿主重启 / 插件热重载：重新握手，不重复挂监听 */
    this.registerEvent(
      this.app.workspace.on('layout-change', () => this.connect(window['bz-home:surface'])),
    );
  }

  onunload() {
    try {
      this.api && this.api.leave(PROVIDER.id, 'unload');
    } catch {
      /* 宿主已经走了 */
    }
  }

  connect(api) {
    if (!api || api === this.api) return;
    this.api = api;
    const reply = api.hello(PROVIDER, {
      act: async (action, payload) => {
        if (action === 'add') {
          this.count += 1;
          this.pushCard();
          return { ok: true, message: '已 +1' };
        }
        if (action === 'reset') {
          this.count = 0;
          this.pushCard();
          return { ok: true, message: '已清零' };
        }
        if (action === 'note') {
          const text = String(payload?.text || '').trim();
          /* 岛内动作只回内联提示，不弹 Obsidian 通知 */
          return { ok: true, message: text ? '收到：' + text : '写点什么再提交' };
        }
        return { ok: false, message: '不认识的动作' };
      },
    });
    if (!reply.ok) {
      console.warn('[bsp-example] hello rejected:', reply.message);
      this.api = null;
      return;
    }
    this.pushCard();
  }

  pushCard() {
    if (!this.api) return;
    this.seq += 1;
    this.api.post({
      v: 1,
      kind: 'card',
      id: `${PROVIDER.id}-${this.seq}`,
      from: PROVIDER.id,
      seq: this.seq,
      card: {
        key: 'demo',
        status: 'live',
        since: this.startedAt,
        /* 0 = 不过期，靠手动 leave 或插件卸载收走 */
        ttl: 0,
        sticky: false,
        privacy: false,
        layout: 'list',
        blocks: [
          { type: 'title', text: 'BSP Example', sub: '第三方最小示例' },
          { type: 'progress', value: Math.min(1, this.count / 5), label: `计数 ${this.count} / 5` },
          { type: 'timer', mode: 'up', since: this.startedAt, running: true, label: '已运行' },
          { type: 'rows', items: [{ k: '协议', v: 'BSP v1', meta: 'v1' }, { k: '来源', v: PROVIDER.id, meta: 'third' }] },
          { type: 'text', text: '这张卡完全由第三方插件推上来，bz home 只负责渲染与仲裁。', dim: true },
        ],
        actions: [
          { id: 'add', label: '+1', style: 'primary', icon: 'plus' },
          { id: 'reset', label: '清零', style: 'plain', icon: 'rotate-ccw' },
        ],
      },
    });
  }
};
