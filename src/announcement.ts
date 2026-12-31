/**
 * 公告：bz 主仓 bzr-data.json 里的一条 announcement（已 parse + resolve）。
 *
 * 用途是「新插件发布 / 重要变更」在入口面板里说一次，不占常驻位置：
 *   · 按 id 只弹一次（调用方记账，共享已读见 data/announcement-seen.ts）；
 *   · 只展示文字、图片、链接、视频、站内动作五类块；
 *   · qq-group:<群号> 点一下复制群号，不打开浏览器；
 *   · action 块（settings / changelog）点击后打开对应界面并关闭公告。
 */
import type { App } from 'obsidian';
import { Notice } from 'obsidian';
import { iconHtml } from './panel';
import type { AnnouncementAction, ResolvedAnnouncement } from './data/bzr-data';
import { t } from './i18n';
import { setHtml } from './ui/dom';
import { bindMaskDismiss } from './mask-dismiss';

export interface AnnouncementOptions {
  app: App;
  data: ResolvedAnnouncement;
  onClose: () => void;
  /** 站内动作：settings 打开本插件设置；changelog 打开本插件更新日志 */
  onAction?: (action: AnnouncementAction) => void;
  /** 点 qq-group 链接时复制群号（不传走内置剪贴板 + Notice 兜底） */
  onCopyGroup?: (group: string) => void;
}

/** 内嵌播放器支持的视频扩展名；其余走「打开视频」卡片 */
const EMBED_VIDEO_RE = /\.(mp4|webm|ogv|ogg|mov)(\?|#|$)/i;

function esc(s: unknown): string {
  return (typeof s === 'string' || typeof s === 'number' || typeof s === 'bigint'
    || typeof s === 'boolean' ? String(s) : '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 从 qq-group:<群号> 取出群号；不是该形状返回 null */
function groupOf(href: string): string | null {
  const m = /^qq-group:(\d{5,12})$/.exec(href.trim());
  return m ? m[1] : null;
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const ta = createEl('textarea');
    ta.value = text;
    ta.className = 'bzhm-copy-buffer';
    document.body.appendChild(ta);
    ta.select();
    try {
      const legacyDoc = document as unknown as { execCommand?: (command: string) => boolean };
      legacyDoc.execCommand?.('copy') ? resolve() : reject(new Error('copy failed'));
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
    } finally {
      ta.remove();
    }
  });
}

function blocksHTML(blocks: ResolvedAnnouncement['blocks']): string {
  return blocks.map((b) => {
    switch (b.type) {
      case 'text':
        return `<p class="bzhm-ann-p">${esc(b.text)}</p>`;
      case 'image':
        return `<figure class="bzhm-ann-fig"><img class="bzhm-ann-img" src="${esc(b.src)}" alt="" referrerpolicy="no-referrer" loading="lazy" draggable="false"></figure>`;
      case 'link': {
        const group = groupOf(b.href);
        if (group) {
          return `<button type="button" class="bzhm-ann-link bzhm-ann-link--qq" data-ann-qq="${esc(group)}"><span class="bzhm-ann-link-text">${esc(b.text)}</span></button>`;
        }
        return `<a class="bzhm-ann-link" href="${esc(b.href)}" target="_blank" rel="noopener noreferrer"><span class="bzhm-ann-link-text">${esc(b.text)}</span><span class="bzhm-ann-link-arrow">↗</span></a>`;
      }
      case 'video': {
        if (EMBED_VIDEO_RE.test(b.href)) {
          return `<video class="bzhm-ann-video" src="${esc(b.href)}" controls preload="metadata"></video>`;
        }
        return `<a class="bzhm-ann-video-card" href="${esc(b.href)}" target="_blank" rel="noopener noreferrer"><span class="bzhm-ann-play">${iconHtml('play', 18)}</span><span class="bzhm-ann-video-text">${t('看视频')}</span></a>`;
      }
      case 'action':
        return `<button type="button" class="bzhm-ann-link bzhm-ann-action" data-ann-action="${esc(b.action)}"><span class="bzhm-ann-link-text">${esc(b.text)}</span></button>`;
      default:
        return '';
    }
  }).join('');
}

export function showAnnouncement(opts: AnnouncementOptions): void {
  const previous = document.activeElement as HTMLElement | null;
  const layer = createDiv();
  layer.className = 'bzhm-mdl-layer bzhm-ann-layer';
  const title = opts.data.title || t('公告');
  const summary = opts.data.summary;
  setHtml(layer, `<div class="bzhm-mdl-card bzhm-ann-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="bzhm-ann">
      <div class="bzhm-ann-head">
        <div class="bzhm-ann-brand">
          <span class="bzhm-ann-seal">BZ</span>
          <span class="bzhm-ann-kicker">BZ HOME · ${t('公告')}</span>
        </div>
        <button type="button" class="bzhm-ann-x" data-ann-close aria-label="${t('关闭')}">×</button>
      </div>
      <div class="bzhm-ann-scroll">
        <h3 class="bzhm-ann-title">${esc(title)}</h3>
        ${summary ? `<p class="bzhm-ann-summary">${esc(summary)}</p>` : ''}
        <div class="bzhm-ann-body">${blocksHTML(opts.data.blocks)}</div>
      </div>
      <div class="bzhm-ann-foot">
        <button type="button" class="bzhm-ann-ok" data-ann-close>${t('知道了')}</button>
      </div>
    </div>
  </div>`);
  document.body.appendChild(layer);
  for (const img of Array.from(layer.querySelectorAll<HTMLImageElement>('.bzhm-ann-img'))) {
    img.addEventListener('error', () => img.closest('.bzhm-ann-fig')?.remove(), { once: true });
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
    if (el.closest('[data-ann-close]')) { close(); return; }
    const actionBtn = el.closest<HTMLElement>('[data-ann-action]');
    if (actionBtn) {
      const action = actionBtn.dataset.annAction as AnnouncementAction;
      close();
      opts.onAction?.(action);
      return;
    }
    const qqBtn = el.closest<HTMLElement>('[data-ann-qq]');
    if (qqBtn) {
      const group = qqBtn.dataset.annQq || '';
      if (opts.onCopyGroup) {
        opts.onCopyGroup(group);
      } else {
        void copyText(group).then(
          () => new Notice(t('已复制 QQ 群号 {group}', { group })),
          () => new Notice(t('复制失败')),
        );
      }
    }
  });
  unbindMask = bindMaskDismiss(layer, close);
  window.addEventListener('keydown', onKey, true);
  window.setTimeout(() => layer.querySelector<HTMLElement>('[data-ann-close]')?.focus(), 30);
}
