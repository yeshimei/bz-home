/* ============================================================
 * bz home · 独立更新日志弹窗
 *
 * 不再嵌在设置面板里：桌面端与移动端都挂在 body 上的独立纸感弹层，
 * 左版本栏、右正文；窄屏由 CSS 收成底部整页弹层。
 * ============================================================ */
import { Notice } from 'obsidian';
import { changelogModalHTML, type PageLinks } from './pages';
import { setHtml } from './ui/dom';
import { t } from './i18n';

export interface ChangelogModalOptions {
  version: string;
  links: PageLinks;
  logIndex?: number;
  onSupport?: () => void;
}

const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

let active: ChangelogModal | null = null;

export function closeChangelogModal(): void {
  active?.close();
}

export function isChangelogOpen(): boolean {
  return !!active && !!active.layer?.isConnected;
}

class ChangelogModal {
  layer: HTMLElement | null = null;
  private opts: ChangelogModalOptions;
  private index: number;
  private previousFocus: HTMLElement | null = null;
  private onKey = (e: KeyboardEvent): void => this.handleKey(e);

  constructor(opts: ChangelogModalOptions) {
    this.opts = opts;
    this.index = opts.logIndex ?? 0;
  }

  open(): void {
    const layer = createDiv();
    layer.className = 'bzhm-mdl-layer bzhm-chgn-layer';
    layer.setAttribute('data-bzhm-mdl', 'changelog');
    this.layer = layer;
    this.paint();
    document.body.appendChild(layer);
    layer.addEventListener('click', (e) => this.handleClick(e));
    document.addEventListener('keydown', this.onKey, true);
    const activeEl = document.activeElement as HTMLElement | null;
    this.previousFocus = activeEl && activeEl !== document.body ? activeEl : null;
    window.setTimeout(() => {
      this.layer?.querySelector<HTMLElement>('[data-chgn-close]')?.focus();
    }, 0);
  }

  private paint(focusIndex = false): void {
    if (!this.layer) return;
    setHtml(this.layer, changelogModalHTML({
      version: this.opts.version,
      logIndex: this.index,
    }, this.opts.links));
    if (focusIndex) {
      this.layer.querySelector<HTMLElement>(`[data-chgn-index="${this.index}"]`)?.focus({ preventScroll: true });
    }
  }

  private handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target === this.layer || target.closest('[data-chgn-close]')) {
      e.preventDefault();
      this.close();
      return;
    }
    const ver = target.closest<HTMLElement>('[data-chgn-index]');
    if (ver) {
      this.index = Number(ver.dataset.chgnIndex || 0) || 0;
      this.paint(true);
      return;
    }
    const ext = target.closest<HTMLElement>('[data-ext]');
    if (ext) {
      const key = ext.dataset.ext || '';
      if (key === 'qq') {
        const group = this.opts.links.qqGroup;
        if (!group) return;
        void Promise.resolve(navigator.clipboard?.writeText(group)).then(
          () => new Notice(t('已复制 QQ 群号 {group}', { group })),
          () => new Notice(t('复制失败')),
        );
        return;
      }
      const url = key === 'github' ? this.opts.links.repo
        : key === 'video' ? this.opts.links.video
          : key === 'sponsor' ? this.opts.links.sponsor
            : key === 'releases' ? this.opts.links.releases
              : '';
      if (url) window.open(url, '_blank', 'noopener');
      return;
    }
    if (target.closest('[data-stat]')) {
      const cb = this.opts.onSupport;
      this.close();
      cb?.();
      return;
    }
    if (target.closest('[data-chgn-support]')) {
      const cb = this.opts.onSupport;
      this.close();
      cb?.();
    }
  }

  private handleKey(e: KeyboardEvent): void {
    if (!this.layer) return;
    const layers = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-mdl-layer'));
    if (layers.length && layers[layers.length - 1] !== this.layer) return;
    if (document.querySelector('.modal-container.is-visible, .modal-container.mod-dim')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = Array.from(this.layer.querySelectorAll<HTMLElement>(FOCUSABLE))
      .filter((el) => el === document.activeElement || el.offsetParent !== null);
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const activeEl = document.activeElement as HTMLElement | null;
    const inside = !!activeEl && this.layer.contains(activeEl);
    const first = items[0];
    const last = items[items.length - 1];
    const idx = activeEl ? items.indexOf(activeEl) : -1;
    e.preventDefault();
    if (e.shiftKey) {
      if (!inside || idx <= 0) last.focus();
      else items[idx - 1].focus();
    } else if (!inside || idx === items.length - 1) {
      first.focus();
    } else if (idx < 0) {
      first.focus();
    } else {
      items[idx + 1].focus();
    }
  }

  close(): void {
    document.removeEventListener('keydown', this.onKey, true);
    this.layer?.remove();
    this.layer = null;
    if (active === this) active = null;
    const prev = this.previousFocus;
    this.previousFocus = null;
    if (prev && prev.isConnected) prev.focus();
  }
}

export function openChangelogModal(opts: ChangelogModalOptions): void {
  active?.close();
  const modal = new ChangelogModal(opts);
  active = modal;
  modal.open();
}