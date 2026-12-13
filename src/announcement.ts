/**
 * 公告：bz 主仓 bzr-data.json 里的一条 announcement。
 *
 * 用途是「新插件发布 / 重要变更」在入口面板里说一次，不占常驻位置：
 *   · 按 id 只弹一次（调用方记账）；
 *   · `until` 当天过后不再弹（bzr-data 的 currentAnnouncement 已过滤）；
 *   · 只展示文字、图片、链接、视频四类块，链接只放行 http(s)。
 */
import type { App } from 'obsidian';
import { brandHtml, iconHtml } from './panel';
import type { BzrAnnouncement, BzrL10n } from './data/bzr-data';
import { locale, t } from './i18n';
import { setHtml } from './ui/dom';
import { bindMaskDismiss } from './mask-dismiss';

export interface AnnouncementOptions {
  app: App;
  data: BzrAnnouncement;
  onClose: () => void;
}

function esc(s: unknown): string {
  return (typeof s === 'string' || typeof s === 'number' || typeof s === 'bigint'
    || typeof s === 'boolean' ? String(s) : '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function textOf(v: BzrL10n | undefined): string {
  if (!v) return '';
  return locale() === 'en' ? v.en : v.zh;
}

function safeHref(raw: string | undefined): string | null {
  const url = String(raw || '').trim();
  return /^https?:\/\//i.test(url) ? url : null;
}

/** 图片跟采集层同口径：只收 https，别让公告往页面上塞明文 http 图 */
function safeImageSrc(raw: string | undefined): string | null {
  const url = String(raw || '').trim();
  return /^https:\/\//i.test(url) ? url : null;
}

function blocksHTML(blocks: BzrAnnouncement['blocks']): string {
  return blocks.map((b) => {
    if (b.type === 'text') return `<p class="bzhm-ann-p">${esc(textOf(b.text))}</p>`;
    if (b.type === 'image') {
      const src = safeImageSrc(b.src);
      return src ? `<img class="bzhm-ann-img" src="${esc(src)}" alt="" draggable="false">` : '';
    }
    if (b.type === 'link') {
      const href = safeHref(b.href);
      const label = esc(textOf(b.text));
      return href
        ? `<a class="bzhm-ann-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
        : `<p class="bzhm-ann-p">${label}</p>`;
    }
    const href = safeHref(b.href);
    return href
      ? `<a class="bzhm-ann-video" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${iconHtml('film', 15)}${t('看视频')} ↗</a>`
      : '';
  }).join('');
}

export function showAnnouncement(opts: AnnouncementOptions): void {
  const previous = document.activeElement as HTMLElement | null;
  const layer = createDiv();
  layer.className = 'bzhm-mdl-layer bzhm-ann-layer';
  const title = textOf(opts.data.title) || t('公告');
  const summary = textOf(opts.data.summary);
  setHtml(layer, `<div class="bzhm-mdl-card bzhm-ann-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <button type="button" class="bzhm-mdl-x" data-ann-close aria-label="${t('关闭')}">${iconHtml('x', 15)}</button>
    <div class="bzhm-ann-hd">
      <span class="bzhm-ann-logo">${brandHtml(22)}</span>
      <div class="bzhm-ann-hd-t">
        <div class="bzhm-ann-kicker">BZ HOME</div>
        <h3>${esc(title)}</h3>
      </div>
    </div>
    ${summary ? `<p class="bzhm-ann-summary">${esc(summary)}</p>` : ''}
    <div class="bzhm-ann-body bzhm-noscroll">${blocksHTML(opts.data.blocks || [])}</div>
    <div class="bzhm-mdl-foot">
      <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-ann-close>${t('知道了')}</button>
    </div>
  </div>`);
  document.body.appendChild(layer);
  for (const img of Array.from(layer.querySelectorAll<HTMLImageElement>('img'))) {
    img.addEventListener('error', () => img.classList.add('bzhm-ann-img--broken'), { once: true });
  }
  let closed = false;
  let unbindMask: (() => void) | null = null;
  const close = (): void => {
    if (closed) return;
    closed = true;
    unbindMask?.();
    unbindMask = null;
    window.removeEventListener('keydown', onKey, true);
    layer.remove();
    if (previous?.isConnected) previous.focus();
    opts.onClose();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    // 公告是模态框：Tab 在公告内部循环，不能跑到背后的面板或设置层
    const items = Array.from(layer.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )).filter((el) => el.offsetParent !== null);
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    const idx = active ? items.indexOf(active) : -1;
    e.preventDefault();
    if (e.shiftKey) items[idx <= 0 ? items.length - 1 : idx - 1].focus();
    else items[idx === items.length - 1 ? 0 : idx + 1].focus();
  };
  layer.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (el.closest('[data-ann-close]')) close();
  });
  unbindMask = bindMaskDismiss(layer, close);
  window.addEventListener('keydown', onKey, true);
  window.setTimeout(() => layer.querySelector<HTMLElement>('[data-ann-close]')?.focus(), 30);
}
