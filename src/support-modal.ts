/* ============================================================
 * bz home · 独立「支持作者」弹窗
 *
 * 与其余五插件同一套 DOM / 版式 / 动线：桌面居中、手机底部抽屉；
 * 抬头说明、微信赞赏码、赞助人 / Star 两个出口、支持者名单、页脚。
 * 与设置页里的支持子页共用同一份名单数据与样式变量。
 * ============================================================ */
import { patronListHtml, supportModalHTML, type PageLinks } from './pages';
import { currentPatrons, onPatronsChange, refreshPatrons } from './data/patrons';
import { setHtml } from './ui/dom';
import { handleLayerKey } from './ui/paper-layer';

export interface SupportModalOptions {
  links: PageLinks;
}

let active: SupportModal | null = null;

export function closeSupportModal(): void {
  active?.close();
}

class SupportModal {
  layer: HTMLElement | null = null;
  private opts: SupportModalOptions;
  private previousFocus: HTMLElement | null = null;
  private off: () => void = () => undefined;
  private onKey = (e: KeyboardEvent): void => this.handleKey(e);

  constructor(opts: SupportModalOptions) {
    this.opts = opts;
  }

  open(): void {
    const layer = createDiv();
    layer.className = 'bzhm-mdl-layer bzhm-sup-layer';
    layer.setAttribute('data-bzhm-mdl', 'support');
    layer.setAttribute('tabindex', '-1');
    this.layer = layer;
    setHtml(layer, supportModalHTML());
    const activeEl = document.activeElement as HTMLElement | null;
    this.previousFocus = activeEl && activeEl !== document.body ? activeEl : null;
    document.body.appendChild(layer);
    layer.addEventListener('click', (e) => this.handleClick(e));
    document.addEventListener('keydown', this.onKey, true);
    /* 打开就把键盘焦点收进弹窗，键盘与读屏用户不必先按 Tab 才进来 */
    const closeBtn = layer.querySelector<HTMLElement>('[data-role="supclose"]');
    (closeBtn ?? layer).focus({ preventScroll: true });
    this.off = onPatronsChange((list) => this.refreshList(list));
    this.refreshList(currentPatrons());
    void refreshPatrons({ force: true });
  }

  private refreshList(list = currentPatrons()): void {
    if (!this.layer) return;
    const body = this.layer.querySelector<HTMLElement>('[data-role="suplistbody"]');
    const count = this.layer.querySelector<HTMLElement>('[data-role="supcount"]');
    if (body) {
      const html = patronListHtml(list);
      setHtml(body, html);
    }
    if (count) count.textContent = String(list.length);
  }

  private handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target === this.layer || target.closest('[data-role="supclose"]') || target.closest('[data-role="supdone"]')) {
      e.preventDefault();
      this.close();
      return;
    }
    const sponsor = target.closest('[data-role="supsponsor"]');
    const star = target.closest('[data-role="supstar"]');
    if (sponsor || star) {
      e.preventDefault();
      const url = sponsor ? this.opts.links.sponsor : this.opts.links.repo;
      if (url) window.open(url, '_blank', 'noopener');
      return;
    }
    const retry = target.closest('[data-role="supretry"]');
    if (retry) {
      e.preventDefault();
      void refreshPatrons({ force: true });
    }
  }

  private handleKey(e: KeyboardEvent): void {
    if (!this.layer) return;
    handleLayerKey(e, this.layer, () => this.close());
  }

  close(): void {
    document.removeEventListener('keydown', this.onKey, true);
    this.off();
    this.off = () => undefined;
    this.layer?.remove();
    this.layer = null;
    if (active === this) active = null;
    const prev = this.previousFocus;
    this.previousFocus = null;
    if (prev && prev.isConnected) prev.focus();
  }
}

export function openSupportModal(opts: SupportModalOptions): void {
  active?.close();
  const modal = new SupportModal(opts);
  active = modal;
  modal.open();
}
