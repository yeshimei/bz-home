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

export interface AnnouncementOptions {
  app: App;
  data: BzrAnnouncement;
  onClose: () => void;
}

function esc(s: unknown): string {
  return String(s ?? '')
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

function blocksHTML(blocks: BzrAnnouncement['blocks']): string {
  return blocks.map((b) => {
    if (b.type === 'text') return `<p class="bzhm-ann-p">${esc(textOf(b.text))}</p>`;
    if (b.type === 'image') {
      const src = safeHref(b.src);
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
  const layer = document.createElement('div');
  layer.className = 'bzhm-mdl-layer bzhm-ann-layer';
  const title = textOf(opts.data.title) || t('公告');
  const summary = textOf(opts.data.summary);
  layer.innerHTML = `<div class="bzhm-mdl-card bzhm-ann-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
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
  </div>`;
  document.body.appendChild(layer);
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    layer.remove();
    opts.onClose();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  layer.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (el.closest('[data-ann-close]') || el === layer) close();
  });
  window.addEventListener('keydown', onKey, true);
  window.setTimeout(() => layer.querySelector<HTMLElement>('[data-ann-close]')?.focus(), 30);
}
