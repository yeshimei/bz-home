import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __notices, __setIconIds } from 'obsidian';
import { IconLinkMenu, IconLinkOverlay, type IconMenuState } from '../src/icon-link';
import { t } from '../src/i18n';

__setIconIds([
  'lucide-pen', 'lucide-star', 'lucide-book', 'lucide-link', 'lucide-box',
  ...Array.from({ length: 200 }, (_, i) => `lucide-icon-${String(i).padStart(3, '0')}`),
]);

function menuState(over: Partial<IconMenuState> = {}): IconMenuState {
  return {
    name: '',
    icon: '',
    bz: [
      { id: 'entry:read', name: '读书', icon: 'book', color: '#C9A46B' },
      { id: 'entry:review', name: '复习', icon: 'repeat', color: '#7C5CD6' },
    ],
    pinned: false,
    ...over,
  };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
  __notices.length = 0;
});

describe('图标右键菜单', () => {
  it('默认高亮「链接至首页浮窗」，固定项带勾', () => {
    const menu = new IconLinkMenu(menuState(), vi.fn());
    menu.showAt(100, 100);
    const items = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-menu-item'));
    expect(items).toHaveLength(4);
    const panel = document.querySelector('[data-choice="panel"]') as HTMLElement;
    expect(panel.classList.contains('bzhm-is-on')).toBe(true);
    expect(panel.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelector('[data-choice="pin"]')?.getAttribute('aria-checked')).toBe('false');
    expect(document.querySelector('[data-choice="other"]')?.textContent).toContain(t('链接至其他'));
  });

  it('已固定 / 已链接 / 已选 bz 功能时显示对应状态', () => {
    const menu = new IconLinkMenu(
      menuState({
        link: { target: { kind: 'link', url: 'https://a.b' }, name: '我的链接', icon: 'star' },
        name: '我的链接',
        icon: 'star',
        entryId: 'entry:read',
        pinned: true,
      }),
      vi.fn(),
    );
    menu.showAt(10, 10);
    const pin = document.querySelector('[data-choice="pin"]') as HTMLElement;
    expect(pin.getAttribute('aria-checked')).toBe('true');
    expect(pin.textContent).toContain(t('已固定'));
    expect(document.querySelector('[data-choice="other"]')?.textContent).toContain('我的链接');
    const bz = document.querySelector('[data-sub="bz"]') as HTMLElement;
    expect(bz.textContent).toContain('读书');
    expect(bz.querySelector('.bzhm-menu-caret')).not.toBeNull();
    expect(bz.classList.contains('bzhm-is-on')).toBe(true);
  });

  it('四项点选分别回调', () => {
    const onChoose = vi.fn();
    const menu = new IconLinkMenu(menuState(), onChoose);
    menu.showAt(10, 10);
    (document.querySelector('[data-choice="pin"]') as HTMLElement).click();
    expect(onChoose).toHaveBeenLastCalledWith('pin');
    expect(document.querySelector('.bzhm-menu')).toBeNull();

    menu.showAt(10, 10);
    (document.querySelector('[data-choice="other"]') as HTMLElement).click();
    expect(onChoose).toHaveBeenLastCalledWith('other');
  });

  it('点「链接至 bz 功能」展开二级，点条目带 id 回调', () => {
    const onChoose = vi.fn();
    const menu = new IconLinkMenu(menuState(), onChoose);
    menu.showAt(10, 10);
    const bz = document.querySelector('[data-sub="bz"]') as HTMLElement;
    bz.click();
    const flyout = document.querySelector('[data-bz-flyout]') as HTMLElement;
    expect(flyout.hidden).toBe(false);
    expect(bz.getAttribute('aria-expanded')).toBe('true');
    expect(flyout.querySelectorAll('[data-bz-pick]')).toHaveLength(2);
    (flyout.querySelector('[data-bz-pick="entry:review"]') as HTMLElement).click();
    expect(onChoose).toHaveBeenCalledWith('bz', 'entry:review');
    expect(document.querySelector('.bzhm-menu')).toBeNull();
  });

  it('悬停展开、移到别的项收起', () => {
    const menu = new IconLinkMenu(menuState(), vi.fn());
    menu.showAt(10, 10);
    const flyout = document.querySelector('[data-bz-flyout]') as HTMLElement;
    const bz = document.querySelector('[data-sub="bz"]') as HTMLElement;
    bz.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(flyout.hidden).toBe(false);
    (document.querySelector('[data-choice="panel"]') as HTMLElement).dispatchEvent(
      new MouseEvent('mouseover', { bubbles: true }),
    );
    expect(flyout.hidden).toBe(true);
  });

  it('没有 bz 功能时二级给空态', () => {
    const menu = new IconLinkMenu(menuState({ bz: [] }), vi.fn());
    menu.showAt(10, 10);
    (document.querySelector('[data-sub="bz"]') as HTMLElement).click();
    expect(document.querySelector('.bzhm-bz-empty')?.textContent).toBe(t('还没有 bz 功能'));
  });

  it('右方向键进二级，左方向键退回一级，Esc 先收二级再关菜单', () => {
    const menu = new IconLinkMenu(menuState(), vi.fn());
    menu.showAt(10, 10);
    const el = document.querySelector('.bzhm-menu') as HTMLElement;
    const bz = document.querySelector('[data-sub="bz"]') as HTMLElement;
    const flyout = document.querySelector('[data-bz-flyout]') as HTMLElement;
    bz.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(flyout.hidden).toBe(false);
    const first = flyout.querySelector<HTMLElement>('[data-bz-pick]') as HTMLElement;
    expect(document.activeElement).toBe(first);

    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(flyout.hidden).toBe(true);
    expect(document.activeElement).toBe(bz);

    bz.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(flyout.hidden).toBe(true);
    expect(document.querySelector('.bzhm-menu')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('.bzhm-menu')).toBeNull();
  });

  it('外部按下关闭，内部按下保留；滚动与失焦关闭', () => {
    const menu = new IconLinkMenu(menuState(), vi.fn());
    menu.showAt(10, 10);
    (document.querySelector('[data-choice="pin"]') as HTMLElement).dispatchEvent(
      new Event('pointerdown', { bubbles: true }),
    );
    expect(document.querySelector('.bzhm-menu')).not.toBeNull();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(document.querySelector('.bzhm-menu')).toBeNull();

    menu.showAt(10, 10);
    document.dispatchEvent(new Event('scroll'));
    expect(document.querySelector('.bzhm-menu')).toBeNull();

    menu.showAt(10, 10);
    window.dispatchEvent(new Event('blur'));
    expect(document.querySelector('.bzhm-menu')).toBeNull();
  });

  it('同尺寸重排不关，尺寸变了才关', () => {
    const menu = new IconLinkMenu(menuState(), vi.fn());
    menu.showAt(10, 10);
    window.dispatchEvent(new Event('resize'));
    expect(document.querySelector('.bzhm-menu')).not.toBeNull();
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { value: width - 10, configurable: true });
    window.dispatchEvent(new Event('resize'));
    expect(document.querySelector('.bzhm-menu')).toBeNull();
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  });

  it('靠近右下角时翻到左侧与上方', () => {
    const menu = new IconLinkMenu(menuState(), vi.fn());
    menu.showAt(window.innerWidth - 1, window.innerHeight - 1);
    const el = document.querySelector('.bzhm-menu') as HTMLElement;
    expect(el.style.left).toBe(`${window.innerWidth - 8}px`);
    expect(el.style.top).toBe(`${window.innerHeight - 11}px`);
  });
});

/* ---------------- 链接至其他 ---------------- */

interface OverlayOpts {
  preset?: { target: Record<string, unknown>; name?: string; icon?: string } | null;
  files?: Array<{ path: string; mtime: number }>;
  byPath?: Record<string, Record<string, unknown> | null>;
  search?: Array<{ entry: Record<string, unknown> }>;
  commands?: Record<string, { name: string; icon?: string }>;
  entries?: Record<string, { name: string; icon: string }>;
}

function overlayEnv(opts: OverlayOpts = {}) {
  const files = (opts.files || []).map((f) => ({ path: f.path, stat: { mtime: f.mtime } }));
  const app = {
    vault: { getFiles: () => files.slice() },
    commands: {
      commands: opts.commands || {},
      listCommands: () => Object.entries(opts.commands || {}).map(([id, m]) => ({ id, ...m })),
    },
  };
  const plugin = {
    manifest: { id: 'bz-home' },
    getIconLink: vi.fn(() => opts.preset || null),
    setIconLink: vi.fn(),
    getEntry: (id: string) => opts.entries?.[id],
    vaultIndex: {
      search: vi.fn(() => opts.search || []),
      byPath: vi.fn((p: string) => (opts.byPath || {})[p] || null),
    },
  };
  const onSaved = vi.fn();
  return { app, plugin, onSaved };
}

function noteEntry(path: string, name: string, ext = 'md', kind = 'note') {
  return { path, name, ext, kind };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
  __notices.length = 0;
});

describe('链接至其他', () => {
  it('没预设时按最近修改列 12 条，无「恢复」按钮', () => {
    const files = Array.from({ length: 14 }, (_, i) => ({ path: `n${i}.md`, mtime: i }));
    const byPath: Record<string, unknown> = {};
    for (const f of files) byPath[f.path] = noteEntry(f.path, f.path, 'md', 'note');
    const { app, plugin, onSaved } = overlayEnv({ files, byPath });
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main', onSaved);
    overlay.open();
    expect(document.querySelectorAll('[data-il-pick]')).toHaveLength(12);
    expect(document.querySelector('[data-il-reset]')).toBeNull();
    expect(document.querySelector('[data-il-current] b')?.textContent).toBe(t('还没选目标'));
    overlay.close();
  });

  it('预设链接：带入名称与图标，出现「恢复为首页浮窗」', () => {
    const { app, plugin } = overlayEnv({
      preset: { target: { kind: 'link', url: 'https://x.y/z' }, name: '旧链接', icon: 'star' },
    });
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    expect((document.querySelector('[data-il-name]') as HTMLInputElement).value).toBe('旧链接');
    expect((document.querySelector('[data-il-icon]') as HTMLInputElement).value).toBe('star');
    expect(document.querySelector('[data-il-current] .bzhm-il-src')?.textContent).toBe('https://x.y/z');
    expect(document.querySelector('[data-il-reset]')).not.toBeNull();
    overlay.close();
  });

  it('输入链接 → 链接组置顶；输入命令名 → 命令组出现', () => {
    vi.useFakeTimers();
    const { app, plugin } = overlayEnv({
      commands: { 'abc:run': { name: 'Abc Run', icon: 'gear' } },
    });
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    const search = document.querySelector('[data-il-search]') as HTMLInputElement;

    search.value = 'https://example.com/a';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    const groups = Array.from(document.querySelectorAll<HTMLElement>('[data-il-group]'));
    expect(groups[0].dataset.ilGroup).toBe('link');
    expect(document.querySelector('[data-il-pick^="link:"]')).not.toBeNull();

    search.value = 'abc';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    const cmd = document.querySelector('[data-il-pick="command:abc:run"]') as HTMLElement;
    expect(cmd).not.toBeNull();
    expect(cmd.textContent).toContain('Abc Run');
    expect(cmd.textContent).toContain('abc:run');
    overlay.close();
  });

  it('搜不到给空态', () => {
    vi.useFakeTimers();
    const { app, plugin } = overlayEnv();
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    const search = document.querySelector('[data-il-search]') as HTMLInputElement;
    search.value = 'zzz';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    expect(document.querySelector('.bzhm-add-empty')?.textContent).toBe(t('没有找到'));
    overlay.close();
  });

  it('选目标后侧栏带出名称与来源，再换目标会跟着换', () => {
    vi.useFakeTimers();
    const files = [{ path: '甲笔记.md', mtime: 2 }, { path: '乙笔记.md', mtime: 1 }];
    const byPath = {
      '甲笔记.md': noteEntry('甲笔记.md', '甲笔记'),
      '乙笔记.md': noteEntry('乙笔记.md', '乙笔记'),
    };
    const { app, plugin } = overlayEnv({ files, byPath });
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    (document.querySelector('[data-il-pick="file:甲笔记.md"]') as HTMLElement).click();
    expect(document.querySelector('[data-il-current] b')?.textContent).toBe('甲笔记');
    expect(document.querySelector('[data-il-current] .bzhm-il-src')?.textContent).toBe('甲笔记.md');

    (document.querySelector('[data-il-pick="file:乙笔记.md"]') as HTMLElement).click();
    expect(document.querySelector('[data-il-current] b')?.textContent).toBe('乙笔记');
    overlay.close();
  });

  it('手改名称后换目标不再覆盖', () => {
    const files = [{ path: '甲笔记.md', mtime: 2 }, { path: '乙笔记.md', mtime: 1 }];
    const byPath = {
      '甲笔记.md': noteEntry('甲笔记.md', '甲笔记'),
      '乙笔记.md': noteEntry('乙笔记.md', '乙笔记'),
    };
    const { app, plugin } = overlayEnv({ files, byPath });
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    const name = document.querySelector('[data-il-name]') as HTMLInputElement;
    name.value = '自定义名';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    (document.querySelector('[data-il-pick="file:甲笔记.md"]') as HTMLElement).click();
    (document.querySelector('[data-il-pick="file:乙笔记.md"]') as HTMLElement).click();
    expect(document.querySelector('[data-il-current] b')?.textContent).toBe('自定义名');
    expect((document.querySelector('[data-il-name]') as HTMLInputElement).value).toBe('自定义名');
    overlay.close();
  });

  it('图标弹层：展开 96 个、搜索、点选后收起并更新预览', () => {
    vi.useFakeTimers();
    const { app, plugin } = overlayEnv();
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    (document.querySelector('[data-il-icon-toggle]') as HTMLElement).click();
    const pick = document.querySelector('[data-il-iconpick]') as HTMLElement;
    expect(pick.hidden).toBe(false);
    expect(pick.querySelectorAll('[data-il-icon-pick]')).toHaveLength(96);
    expect(pick.querySelector('.bzhm-il-iconmore')?.textContent).toContain('+');

    const q = document.querySelector('[data-il-icon-q]') as HTMLInputElement;
    q.value = 'pen';
    q.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    const hits = Array.from(document.querySelectorAll<HTMLElement>('[data-il-icon-pick]'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.dataset.ilIconPick!.includes('pen'))).toBe(true);

    (document.querySelector('[data-il-icon-pick="pen"]') as HTMLElement).click();
    expect((document.querySelector('[data-il-icon]') as HTMLInputElement).value).toBe('pen');
    expect((document.querySelector('[data-il-iconpick]') as HTMLElement).hidden).toBe(true);
    expect((document.querySelector('[data-il-preview]') as HTMLElement).dataset.ilGlyph).toBe('pen');
    overlay.close();
  });

  it('图标网格滚到底再加载 144 个', () => {
    const { app, plugin } = overlayEnv();
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    (document.querySelector('[data-il-icon-toggle]') as HTMLElement).click();
    const grid = document.querySelector('[data-il-icons]') as HTMLElement;
    expect(grid.querySelectorAll('[data-il-icon-pick]')).toHaveLength(96);
    Object.defineProperty(grid, 'scrollHeight', { value: 2000, configurable: true });
    Object.defineProperty(grid, 'clientHeight', { value: 400, configurable: true });
    grid.scrollTop = 1600;
    grid.dispatchEvent(new Event('scroll', { bubbles: true }));
    expect(grid.querySelectorAll('[data-il-icon-pick]')).toHaveLength(205);
    overlay.close();
  });

  it('没选目标就保存：只提示，不写配置', () => {
    const { app, plugin, onSaved } = overlayEnv();
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main', onSaved);
    overlay.open();
    (document.querySelector('[data-il-save]') as HTMLElement).click();
    expect(__notices.length).toBe(1);
    expect(__notices[0].message).toBe(t('先选一个目标'));
    expect(plugin.setIconLink).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    overlay.close();
  });

  it('选了目标保存：写入目标与手填名称，回调后关窗', () => {
    vi.useFakeTimers();
    const { app, plugin, onSaved } = overlayEnv();
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main', onSaved);
    overlay.open();
    const search = document.querySelector('[data-il-search]') as HTMLInputElement;
    search.value = 'https://example.com/a';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    (document.querySelector('[data-il-pick^="link:"]') as HTMLElement).click();
    const name = document.querySelector('[data-il-name]') as HTMLInputElement;
    name.value = '我的链接';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    (document.querySelector('[data-il-save]') as HTMLElement).click();
    expect(plugin.setIconLink).toHaveBeenCalledWith('main', {
      target: { kind: 'link', url: 'https://example.com/a' },
      name: '我的链接',
      icon: undefined,
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-bzhm-mdl="iconlink"]')).toBeNull();
  });

  it('恢复为首页浮窗：写 null 并关窗', () => {
    const { app, plugin, onSaved } = overlayEnv({
      preset: { target: { kind: 'link', url: 'https://x.y' }, name: '旧链接' },
    });
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main', onSaved);
    overlay.open();
    (document.querySelector('[data-il-reset]') as HTMLElement).click();
    expect(plugin.setIconLink).toHaveBeenCalledWith('main', null);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-bzhm-mdl="iconlink"]')).toBeNull();
  });

  it('取消、遮罩、Esc 都能关；Esc 先收图标弹层', () => {
    const { app, plugin } = overlayEnv();
    const a = new IconLinkOverlay(app as never, plugin as never, 'main');
    a.open();
    (document.querySelector('[data-mdl-close]') as HTMLElement).click();
    expect(document.querySelector('[data-bzhm-mdl="iconlink"]')).toBeNull();

    const b = new IconLinkOverlay(app as never, plugin as never, 'main');
    b.open();
    (document.querySelector('[data-bzhm-mdl="iconlink"]') as HTMLElement).click();
    expect(document.querySelector('[data-bzhm-mdl="iconlink"]')).toBeNull();

    const c = new IconLinkOverlay(app as never, plugin as never, 'main');
    c.open();
    (document.querySelector('[data-il-icon-toggle]') as HTMLElement).click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect((document.querySelector('[data-il-iconpick]') as HTMLElement).hidden).toBe(true);
    expect(document.querySelector('[data-bzhm-mdl="iconlink"]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-bzhm-mdl="iconlink"]')).toBeNull();
  });

  it('命令 / bz 入口目标的来源文案', () => {
    vi.useFakeTimers();
    const { app, plugin } = overlayEnv({
      commands: { 'abc:run': { name: 'Abc Run' } },
      entries: { 'entry:read': { name: '读书', icon: 'book' } },
    });
    const overlay = new IconLinkOverlay(app as never, plugin as never, 'main');
    overlay.open();
    const search = document.querySelector('[data-il-search]') as HTMLInputElement;
    search.value = 'abc';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(130);
    (document.querySelector('[data-il-pick="command:abc:run"]') as HTMLElement).click();
    expect(document.querySelector('[data-il-current] .bzhm-il-src')?.textContent).toBe('abc:run');
    overlay.close();
  });
});
