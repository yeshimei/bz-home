import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __setRequestUrlHandler } from 'obsidian';
import { PaperModal } from '../src/paper-modal';
import { ConfirmModal } from '../src/confirm-modal';
import { showAnnouncement } from '../src/announcement';
import type { ResolvedAnnouncement } from '../src/data/bzr-data';
import { CompanionInstallModal } from '../src/install-modal';
import { COMPANIONS } from '../src/companions';
import { t } from '../src/i18n';

class ProbeModal extends PaperModal {
  opened = 0;
  closed = 0;

  constructor(cardClass = '') {
    super({} as never, cardClass);
  }

  openNow(): void {
    this.open();
  }

  closeNow(): void {
    this.close();
  }

  get root(): HTMLElement {
    return this.contentEl;
  }

  protected onOpen(): void {
    this.opened += 1;
    this.contentEl.createEl('button', { text: '第一个' });
    const second = this.contentEl.createEl('button', { text: '第二个' });
    second.type = 'button';
  }

  protected onClose(): void {
    this.closed += 1;
  }
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('PaperModal 壳', () => {
  it('没 open 就读 contentEl 会报错', () => {
    const modal = new ProbeModal();
    expect(() => modal.root).toThrow('还没 open');
  });

  it('open 画出层与卡片、带 role/aria，并执行 onOpen', () => {
    const modal = new ProbeModal('bzhm-test-card');
    modal.openNow();
    const layer = document.querySelector('.bzhm-mdl-layer') as HTMLElement;
    const card = layer.querySelector('.bzhm-mdl-card') as HTMLElement;
    expect(card.classList.contains('bzhm-test-card')).toBe(true);
    expect(card.getAttribute('role')).toBe('dialog');
    expect(card.getAttribute('aria-modal')).toBe('true');
    expect(modal.opened).toBe(1);
  });

  it('重复 open 不会叠层', () => {
    const modal = new ProbeModal();
    modal.openNow();
    modal.openNow();
    expect(document.querySelectorAll('.bzhm-mdl-layer')).toHaveLength(1);
    expect(modal.opened).toBe(2);
    expect(modal.closed).toBe(0);
  });

  it('close 移除层并回调一次，再 close 不再回调', () => {
    const modal = new ProbeModal();
    modal.openNow();
    modal.closeNow();
    expect(document.querySelector('.bzhm-mdl-layer')).toBeNull();
    expect(modal.closed).toBe(1);
    modal.closeNow();
    expect(modal.closed).toBe(1);
  });

  it('Esc 只关最上面那层', () => {
    const first = new ProbeModal();
    const second = new ProbeModal();
    first.openNow();
    second.openNow();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(second.closed).toBe(1);
    expect(first.closed).toBe(0);
    expect(document.querySelectorAll('.bzhm-mdl-layer')).toHaveLength(1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(first.closed).toBe(1);
  });

  it('点遮罩关闭，点卡片内容不关', () => {
    const modal = new ProbeModal();
    modal.openNow();
    const layer = document.querySelector('.bzhm-mdl-layer') as HTMLElement;
    (layer.querySelector('button') as HTMLButtonElement).click();
    expect(modal.closed).toBe(0);
    layer.click();
    expect(modal.closed).toBe(1);
  });

  it('Tab 在弹层内循环，Shift+Tab 反向', () => {
    const modal = new ProbeModal();
    modal.openNow();
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.bzhm-mdl-card button'));
    buttons[0].focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(document.activeElement).toBe(buttons[1]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(document.activeElement).toBe(buttons[0]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
    expect(document.activeElement).toBe(buttons[1]);
  });

  it('没有可聚焦元素时 Tab 不报错', () => {
    class EmptyModal extends PaperModal {
      constructor() {
        super({} as never);
      }
    }
    const modal = new EmptyModal();
    modal.open();
    expect(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))).not.toThrow();
  });

  it('open 后自动聚焦第一个按钮', async () => {
    const modal = new ProbeModal();
    modal.openNow();
    await Promise.resolve();
    expect(document.activeElement?.textContent).toBe('第一个');
  });
});

describe('ConfirmModal', () => {
  it('渲染标题、正文与默认按钮；点取消回调并关闭', () => {
    const onCancel = vi.fn();
    const modal = new ConfirmModal({} as never, {
      title: '要执行脚本',
      body: '这段脚本会改文件',
      onConfirm: vi.fn(),
      onCancel,
    });
    modal.open();
    expect(document.querySelector('.bzhm-ee-confirm-title')?.textContent).toBe('要执行脚本');
    expect(document.querySelector('.bzhm-ee-confirm-body')?.textContent).toBe('这段脚本会改文件');
    const [cancel, ok] = Array.from(document.querySelectorAll<HTMLButtonElement>('.bzhm-ee-confirm-actions button'));
    expect(cancel.textContent).toBe(t('取消'));
    expect(ok.textContent).toBe(t('确定'));
    expect(ok.classList.contains('bzhm-mdl-btn--primary')).toBe(true);
    cancel.click();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.bzhm-mdl-layer')).toBeNull();
  });

  it('点确定先回调再关闭，关闭不再当取消', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const modal = new ConfirmModal({} as never, { title: 't', body: 'b', onConfirm, onCancel });
    modal.open();
    (document.querySelectorAll('.bzhm-ee-confirm-actions button')[1] as HTMLButtonElement).click();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Esc / 点遮罩算取消；danger 与自定义文案生效', () => {
    const onCancel = vi.fn();
    const modal = new ConfirmModal({} as never, {
      title: 't',
      body: 'b',
      cta: '删掉',
      cancel: '算了',
      danger: true,
      onConfirm: vi.fn(),
      onCancel,
    });
    modal.open();
    const [cancel, ok] = Array.from(document.querySelectorAll<HTMLButtonElement>('.bzhm-ee-confirm-actions button'));
    expect(cancel.textContent).toBe('算了');
    expect(ok.textContent).toBe('删掉');
    expect(ok.classList.contains('bzhm-mdl-btn--danger')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('重新 open 会重置结算标记', () => {
    const onCancel = vi.fn();
    const modal = new ConfirmModal({} as never, { title: 't', body: 'b', onConfirm: vi.fn(), onCancel });
    modal.open();
    (document.querySelectorAll('.bzhm-ee-confirm-actions button')[1] as HTMLButtonElement).click();
    modal.open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('公告', () => {
  const base: ResolvedAnnouncement = {
    id: 'a1',
    lang: 'zh',
    title: '新版本',
    summary: '一句摘要',
    blocks: [
      { type: 'text', text: '正文' },
      { type: 'image', src: 'https://example.com/a.png' },
      { type: 'link', text: '看这里', href: 'https://example.com/b' },
      { type: 'video', href: 'https://example.com/c.mp4' },
    ],
  };

  it('渲染标题、摘要与四类块，关闭回调一次', () => {
    const onClose = vi.fn();
    showAnnouncement({ app: {} as never, data: base, onClose });
    expect(document.querySelector('.bzhm-ann-card h3')?.textContent).toBe('新版本');
    expect(document.querySelector('.bzhm-ann-summary')?.textContent).toBe('一句摘要');
    expect(document.querySelectorAll('.bzhm-ann-p')).toHaveLength(1);
    expect(document.querySelector('.bzhm-ann-img')?.getAttribute('src')).toBe('https://example.com/a.png');
    expect(document.querySelector('.bzhm-ann-link')?.getAttribute('href')).toBe('https://example.com/b');
    expect(document.querySelector('video.bzhm-ann-video')?.getAttribute('src')).toBe('https://example.com/c.mp4');

    (document.querySelector('[data-ann-close]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-ann-layer')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('没标题用「公告」，没摘要不渲染摘要', () => {
    showAnnouncement({
      app: {} as never,
      data: { id: 'b', lang: 'zh', title: null, summary: null, blocks: [{ type: 'text', text: 'x' }] },
      onClose: vi.fn(),
    });
    expect(document.querySelector('.bzhm-ann-card h3')?.textContent).toBe(t('公告'));
    expect(document.querySelector('.bzhm-ann-summary')).toBeNull();
  });

  it('qq-group 块点一下复制群号；action 块触发站内动作并关闭公告', () => {
    const onCopyGroup = vi.fn();
    const onAction = vi.fn();
    const onClose = vi.fn();
    showAnnouncement({
      app: {} as never,
      data: {
        id: 'c',
        lang: 'zh',
        title: null,
        summary: null,
        blocks: [
          { type: 'link', text: 'QQ 群', href: 'qq-group:1130883117' },
          { type: 'action', action: 'settings', text: '去设置' },
        ],
      },
      onClose,
      onAction,
      onCopyGroup,
    });
    const qq = document.querySelector<HTMLElement>('[data-ann-qq]');
    expect(qq?.dataset.annQq).toBe('1130883117');
    qq?.click();
    expect(onCopyGroup).toHaveBeenCalledWith('1130883117');

    const action = document.querySelector<HTMLElement>('[data-ann-action="settings"]');
    action?.click();
    expect(onAction).toHaveBeenCalledWith('settings');
    expect(onClose).toHaveBeenCalled();
    expect(document.querySelector('.bzhm-ann-layer')).toBeNull();
  });

  it('Esc 关闭，底部按钮也能关', () => {
    const onClose = vi.fn();
    showAnnouncement({ app: {} as never, data: base, onClose });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.bzhm-ann-layer')).toBeNull();

    showAnnouncement({ app: {} as never, data: base, onClose });
    const buttons = document.querySelectorAll<HTMLElement>('[data-ann-close]');
    buttons[buttons.length - 1].click();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('点遮罩关闭，重复关闭只回调一次', () => {
    const onClose = vi.fn();
    showAnnouncement({ app: {} as never, data: base, onClose });
    const layer = document.querySelector('.bzhm-ann-layer') as HTMLElement;
    layer.click();
    layer.click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('文本做 HTML 转义，标题里的尖括号不会注入', () => {
    showAnnouncement({
      app: {} as never,
      data: {
        id: 'd',
        lang: 'zh',
        title: '<img src=x onerror=1>',
        summary: null,
        blocks: [{ type: 'text', text: '<b>粗</b>' }],
      },
      onClose: vi.fn(),
    });
    expect(document.querySelector('.bzhm-ann-card h3')?.textContent).toBe('<img src=x onerror=1>');
    expect(document.querySelectorAll('.bzhm-ann-p')[0].textContent).toBe('<b>粗</b>');
    expect(document.querySelector('.bzhm-ann-card img')).toBeNull();
  });
});

describe('安装弹窗', () => {
  const READER = COMPANIONS[0];
  const MANIFEST = JSON.stringify({ id: 'bz-reader', version: '1.2.3' });
  const MAIN = 'x'.repeat(1200);

  function fakeApp(patch: { enable?: boolean } = {}) {
    const files = new Map<string, string>();
    const adapter = {
      exists: async (p: string) => files.has(p),
      read: async (p: string) => {
        if (!files.has(p)) throw new Error('ENOENT');
        return files.get(p)!;
      },
      write: async (p: string, d: string) => {
        files.set(p, d);
      },
      mkdir: async () => {},
      rename: async (a: string, b: string) => {
        files.set(b, files.get(a)!);
        files.delete(a);
      },
      remove: async (p: string) => {
        files.delete(p);
      },
    };
    const plugins: Record<string, unknown> = {};
    return {
      vault: { configDir: '.obsidian', adapter },
      plugins: {
        manifests: {},
        enabledPlugins: new Set<string>(),
        plugins,
        enablePluginAndSave: patch.enable === false
          ? undefined
          : async (id: string) => {
            files.set(`.obsidian/plugins/${id}/manifest.json`, MANIFEST);
            plugins[id] = {};
          },
      },
    };
  }

  it('打开渲染名字、说明与按钮；稍后关闭', () => {
    const modal = new CompanionInstallModal({ app: fakeApp() as never, spec: READER, onInstalled: vi.fn() });
    modal.open();
    expect(document.querySelector('.bzhm-host-ext-title')?.textContent).toBe(t(READER.entryName));
    expect(document.querySelector('.bzhm-host-ext-sub')?.textContent).toContain(READER.name);
    expect(document.querySelector('.bzhm-host-ext-install')?.textContent).toBe(t('安装并打开'));
    expect(document.querySelector('.bzhm-host-ext-desc')?.textContent).toContain('Obsidian');
    (document.querySelector('.bzhm-host-ext-later') as HTMLButtonElement).click();
    expect(document.querySelector('.bzhm-mdl-layer')).toBeNull();
  });

  it('半装时文案与按钮改成重新安装', () => {
    const modal = new CompanionInstallModal({ app: fakeApp() as never, spec: READER, broken: true, onInstalled: vi.fn() });
    modal.open();
    expect(document.querySelector('.bzhm-host-ext-sub')?.textContent).toContain('安装不完整');
    expect(document.querySelector('.bzhm-host-ext-install')?.textContent).toBe(t('重新安装并打开'));
  });

  it('GitHub 按钮新开仓库页', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const modal = new CompanionInstallModal({ app: fakeApp() as never, spec: READER, onInstalled: vi.fn() });
    modal.open();
    (document.querySelector('.bzhm-host-ext-repo') as HTMLButtonElement).click();
    expect(open).toHaveBeenCalledWith(`https://github.com/${READER.repoSlug}`, '_blank');
  });

  it('安装成功：关窗并回调 onInstalled', async () => {
    __setRequestUrlHandler(async ({ url }) => {
      if (url.endsWith('manifest.json')) return { status: 200, text: MANIFEST };
      if (url.endsWith('main.js')) return { status: 200, text: MAIN };
      return { status: 200, text: 'body{}' };
    });
    const onInstalled = vi.fn(async () => {});
    const modal = new CompanionInstallModal({ app: fakeApp() as never, spec: READER, onInstalled });
    modal.open();
    (document.querySelector('.bzhm-host-ext-install') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(onInstalled).toHaveBeenCalled());
    expect(document.querySelector('.bzhm-mdl-layer')).toBeNull();
    __setRequestUrlHandler(null);
  });

  it('装好但没能自动启用：留在窗里提示去设置开启', async () => {
    __setRequestUrlHandler(async ({ url }) => {
      if (url.endsWith('manifest.json')) return { status: 200, text: MANIFEST };
      if (url.endsWith('main.js')) return { status: 200, text: MAIN };
      return { status: 200, text: 'body{}' };
    });
    const onInstalled = vi.fn();
    const modal = new CompanionInstallModal({
      app: fakeApp({ enable: false }) as never,
      spec: READER,
      onInstalled,
    });
    modal.open();
    (document.querySelector('.bzhm-host-ext-install') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(document.querySelector('.bzhm-host-ext-stage')?.textContent).toContain('没能自动启用'));
    expect(document.querySelector('.bzhm-host-ext-stage')?.classList.contains('is-warn')).toBe(true);
    expect(document.querySelector('.bzhm-host-ext-install')?.textContent).toBe(t('完成'));
    expect(onInstalled).not.toHaveBeenCalled();
    __setRequestUrlHandler(null);
  });

  it('安装失败：留在窗里显示原因，按钮变重试', async () => {
    __setRequestUrlHandler(async () => {
      throw new Error('断网');
    });
    const modal = new CompanionInstallModal({ app: fakeApp() as never, spec: READER, onInstalled: vi.fn() });
    modal.open();
    (document.querySelector('.bzhm-host-ext-install') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(document.querySelector('.bzhm-host-ext-stage')?.textContent).toContain('安装失败'));
    expect(document.querySelector('.bzhm-host-ext-stage')?.classList.contains('is-bad')).toBe(true);
    expect(document.querySelector('.bzhm-host-ext-install')?.textContent).toBe(t('重试'));
    expect((document.querySelector('.bzhm-host-ext-install') as HTMLButtonElement).disabled).toBe(false);
    __setRequestUrlHandler(null);
  });
});

