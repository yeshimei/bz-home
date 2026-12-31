/* ============================================================
 * bz home · 独立「支持作者」弹窗
 *
 * 与其余五插件同一套 DOM / 版式 / 动线：桌面居中、手机底部抽屉；
 * 抬头说明、微信赞赏码、赞助人 / Star 两个出口、支持者名单、页脚。
 * 与设置页里的支持子页共用同一份名单数据与样式变量。
 * ============================================================ */
import { supportModalHTML, type PageLinks } from './pages';
import { currentPatrons, onPatronsChange, patronsStatus, refreshPatrons } from './data/patrons';
import { setHtml } from './ui/dom';
import { t } from './i18n';

export interface SupportModalOptions {
  links: PageLinks;
}

const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

let active: SupportModal | null = null;

export function closeSupportModal(): void {
  active?.close();
}

export function isSupportOpen(): boolean {
  return !!active && !!active.layer?.isConnected;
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
      const html = listHtml(list);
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

function listHtml(list: readonly { name: string; amount: number | 'patron'; date: string; message?: string }[]): string {
  if (!list.length) {
    const status = patronsStatus();
    if (status === 'loading') return `<div class="bzhm-sup-empty">${t('名单正在加载…')}</div>`;
    if (status === 'failed') return `<div class="bzhm-sup-empty"><span>${t('名单还没拉到，稍后再试。')}</span><button class="bzhm-sup-retry" type="button" data-role="supretry">${t('重试')}</button></div>`;
    return `<div class="bzhm-sup-empty">${t('还没有人留名。')}</div>`;
  }
  const total = list.length;
  const items = list.map((p, i) => {
    const no = String(total - i).padStart(2, '0');
    const amt = p.amount === 'patron' ? t('赞助人') : (Number.isFinite(Number(p.amount)) ? `¥${p.amount}` : String(p.amount ?? ''));
    return `<li class="bzhm-sup-item">
      <span class="bzhm-sup-no">${no}</span>
      <div class="bzhm-sup-who-col">
        <div class="bzhm-sup-who-row">
          <b class="bzhm-sup-who">${escHtml(p.name)}</b>
          <span class="bzhm-sup-meta">
            <span class="bzhm-sup-amt">${escHtml(amt)}</span>
            <time class="bzhm-sup-when">${escHtml(String(p.date).replace(/-/g, '.'))}</time>
          </span>
        </div>
        ${p.message ? `<p class="bzhm-sup-msg">${escHtml(p.message)}</p>` : ''}
      </div>
    </li>`;
  }).join('');
  return `<ol class="bzhm-sup-names">${items}</ol>`;
}

function escHtml(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function openSupportModal(opts: SupportModalOptions): void {
  active?.close();
  const modal = new SupportModal(opts);
  active = modal;
  modal.open();
}
