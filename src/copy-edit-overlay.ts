/**
 * 副本行「⋯」菜单与副本设置弹层。
 *
 * 只改这份副本自己的外观 / 形态 / 尺寸 / 分栏；语言、主题、激活这些全局项
 * 仍走设置页，不在这里重复。
 */
import { App, setIcon } from 'obsidian';
import type BzHomePlugin from './main';
import { t } from './i18n';
import { iconHtml, shapesForUi } from './panel';
import { allIconIds, hydrateIconSlots, iconSlotHtml } from './icon-catalog';
import { setHtml } from './ui/dom';
import { kindLabel, type HostKind } from './host/host';
import { bindMaskDismiss } from './mask-dismiss';
import { timelineLeadsEntries } from './workbench/model';

const HEX = /^#[0-9a-f]{6}$/i;
const PALETTE = ['#E67341', '#C9A46B', '#7C5CD6', '#5F7F57', '#3F6FA8', '#B4553F', '#8A7A5E', '#6E56CF'];

function esc(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeColor(value: string | undefined, fallback: string): string {
  return value && HEX.test(value) ? value : fallback;
}

/* ==================== 行尾「⋯」菜单 ==================== */

export interface CopyMenuActions {
  isMain: boolean;
  onRename: () => void;
  onDuplicate: () => void;
  onSettings: () => void;
  onReset: () => void;
  onExport: () => void;
  onDelete: () => void;
}

export class CopyRowMenu {
  private el: HTMLElement | null = null;
  private actions: CopyMenuActions | null = null;

  showAt(x: number, y: number, actions: CopyMenuActions): void {
    this.close();
    this.actions = actions;
    const el = createDiv({ cls: 'bzhm-menu bzhm-menu--entry bzhm-menu--copy' });
    el.setAttribute('role', 'menu');
    el.tabIndex = -1;
    setHtml(el, `
      <button type="button" class="bzhm-menu-item" role="menuitem" data-copy-menu="rename">${iconHtml('pen', 15)}<span class="bzhm-menu-t">${t('重命名')}</span></button>
      <button type="button" class="bzhm-menu-item" role="menuitem" data-copy-menu="duplicate">${iconHtml('copy', 15)}<span class="bzhm-menu-t">${t('复制副本')}</span></button>
      <button type="button" class="bzhm-menu-item" role="menuitem" data-copy-menu="settings">${iconHtml('gear', 15)}<span class="bzhm-menu-t">${t('副本设置')}</span></button>
      <button type="button" class="bzhm-menu-item" role="menuitem" data-copy-menu="reset">${iconHtml('repeat', 15)}<span class="bzhm-menu-t">${t('复位浮窗')}</span></button>
      <button type="button" class="bzhm-menu-item" role="menuitem" data-copy-menu="export">${iconHtml('download', 15)}<span class="bzhm-menu-t">${t('导出这份')}</span></button>
      ${actions.isMain ? '' : `<div class="bzhm-menu-sep" role="separator"></div>
      <button type="button" class="bzhm-menu-item bzhm-menu-item--danger" role="menuitem" data-copy-menu="delete">${iconHtml('trash', 15)}<span class="bzhm-menu-t">${t('删除')}</span></button>`}`);
    document.body.appendChild(el);
    this.el = el;

    const rect = el.getBoundingClientRect();
    const left = Math.min(Math.max(8, x), Math.max(8, window.innerWidth - rect.width - 8));
    const top = y + rect.height + 10 > window.innerHeight ? Math.max(8, y - rect.height - 10) : y;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;

    el.addEventListener('click', this.onClick);
    el.addEventListener('keydown', this.onKey);
    document.addEventListener('pointerdown', this.onDown, true);
    document.addEventListener('keydown', this.onEsc, true);
    document.addEventListener('scroll', this.onDismiss, true);
    window.addEventListener('resize', this.onDismiss);
    window.addEventListener('blur', this.onDismiss);
    el.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.el) return;
    this.el.removeEventListener('click', this.onClick);
    this.el.removeEventListener('keydown', this.onKey);
    document.removeEventListener('pointerdown', this.onDown, true);
    document.removeEventListener('keydown', this.onEsc, true);
    document.removeEventListener('scroll', this.onDismiss, true);
    window.removeEventListener('resize', this.onDismiss);
    window.removeEventListener('blur', this.onDismiss);
    this.el.remove();
    this.el = null;
    this.actions = null;
  }

  private onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    const item = target?.closest<HTMLElement>('[data-copy-menu]');
    if (!item) return;
    evt.preventDefault();
    const action = item.dataset.copyMenu;
    const actions = this.actions;
    this.close();
    if (!actions) return;
    if (action === 'rename') actions.onRename();
    else if (action === 'duplicate') actions.onDuplicate();
    else if (action === 'settings') actions.onSettings();
    else if (action === 'reset') actions.onReset();
    else if (action === 'export') actions.onExport();
    else if (action === 'delete') actions.onDelete();
  };

  private onKey = (evt: KeyboardEvent): void => {
    if (evt.key !== 'ArrowDown' && evt.key !== 'ArrowUp' && evt.key !== 'Tab') return;
    const items = Array.from(this.el?.querySelectorAll<HTMLElement>('.bzhm-menu-item') ?? []);
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = evt.key === 'ArrowUp' ? -1 : 1;
    evt.preventDefault();
    items[(at + step + items.length) % items.length]?.focus();
  };

  private onEsc = (evt: KeyboardEvent): void => {
    if (evt.key !== 'Escape') return;
    evt.preventDefault();
    evt.stopPropagation();
    this.close();
  };

  private onDown = (evt: PointerEvent): void => {
    if (this.el?.contains(evt.target as Node)) return;
    this.close();
  };

  private onDismiss = (): void => this.close();
}

/* ==================== 副本设置弹层 ==================== */

export class CopyEditOverlay {
  private app: App;
  private plugin: BzHomePlugin;
  private copyId: string;
  private onDone: () => void;
  private layer: HTMLElement | null = null;
  private unbindMask: (() => void) | null = null;
  private name = '';
  private icon = '';
  private color = '#E67341';
  private colorTouched = false;
  private kind = 'float';
  private width = 840;
  private height = 600;
  private split = 46;
  private iconPickerOpen = false;
  private iconQuery = '';
  private iconRendered = 72;
  private error = '';

  constructor(app: App, plugin: BzHomePlugin, copyId: string, onDone: () => void) {
    this.app = app;
    this.plugin = plugin;
    this.copyId = copyId;
    this.onDone = onDone;
  }

  /** 两栏比例文案跟着浮窗编排走：时间线排到入口前面时左栏是时间线 */
  private splitText(v: number): string {
    const order = this.plugin.workbenchConfig?.(this.copyId)?.pages?.float;
    return order && timelineLeadsEntries(order)
      ? t('时间线 {a}% · 入口 {b}%', { a: v, b: 100 - v })
      : t('入口 {a}% · 时间线 {b}%', { a: v, b: 100 - v });
  }

  open(focusName = false): void {
    const data = this.plugin.getCopyData(this.copyId);
    this.name = data.name;
    this.icon = data.icon || '';
    this.color = safeColor(data.color, '#E67341');
    this.colorTouched = !!data.color && HEX.test(data.color);
    this.kind = data.kind || 'float';
    const preset = this.plugin.sizePreset === '720' ? { w: 720, h: 520 } : { w: 840, h: 600 };
    this.width = data.floatSize?.w || preset.w;
    this.height = data.floatSize?.h || preset.h;
    this.split = Math.round(this.plugin.copySplit(this.copyId) * 100);
    this.error = '';
    this.iconPickerOpen = false;
    this.iconQuery = '';
    this.iconRendered = 72;

    const layer = createDiv({ cls: 'bzhm-mdl-layer' });
    layer.setAttribute('data-bzhm-mdl', 'copy-edit');
    setHtml(layer, this.html());
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener('click', this.onClick);
    layer.addEventListener('input', this.onInput);
    this.unbindMask = bindMaskDismiss(layer, () => {
      this.close();
      this.onDone();
    });
    document.addEventListener('keydown', this.onKey, true);
    hydrateIconSlots(layer);
    this.updatePreview();
    const focusEl = focusName
      ? layer.querySelector<HTMLInputElement>('[data-copy-edit-name]')
      : layer.querySelector<HTMLElement>('[data-copy-edit-save]');
    window.setTimeout(() => {
      focusEl?.focus({ preventScroll: true });
      if (focusName && focusEl?.tagName === 'INPUT') (focusEl as HTMLInputElement).select();
    }, 0);
  }

  close(): void {
    if (!this.layer) return;
    this.unbindMask?.();
    this.unbindMask = null;
    this.layer.removeEventListener('click', this.onClick);
    this.layer.removeEventListener('input', this.onInput);
    document.removeEventListener('keydown', this.onKey, true);
    this.layer.remove();
    this.layer = null;
  }

  /* ---------------- 渲染 ---------------- */

  private html(): string {
    const shapes = shapesForUi();
    if (!shapes.some(([kind]) => kind === this.kind)) shapes.push([this.kind, kindLabel(this.kind as HostKind)]);
    return `<div class="bzhm-mdl-card bzhm-mdl-card--entry-edit bzhm-copy-edit" role="dialog" aria-modal="true" aria-label="${t('副本设置')}">
      <div class="bzhm-mdl-head">
        <div class="bzhm-mdl-title"><h3>${t('副本设置')}</h3>
          <button type="button" class="bzhm-mdl-x" data-copy-edit-cancel aria-label="${t('关闭')}">${iconHtml('x', 16)}</button></div>
      </div>
      <div class="bzhm-ee-body">
        <div class="bzhm-ee-preview">
          <span class="bzhm-ee-preview-ic" data-copy-preview-ic style="--c:${this.color}">${iconSlotHtml(this.icon || 'layout', 18)}</span>
          <div class="bzhm-ee-preview-main"><b data-copy-preview-name>${esc(this.name)}</b><span data-copy-preview-sub>${esc(kindLabel(this.kind as HostKind))}</span></div>
        </div>
        <label class="bzhm-il-field"><span>${t('名称')}</span>
          <input class="bzhm-il-input" data-copy-edit-name value="${esc(this.name)}" maxlength="20" autocomplete="off"></label>
        <div class="bzhm-copy-edit-err" data-copy-edit-err${this.error ? '' : ' hidden'}>${esc(this.error)}</div>
        <div class="bzhm-il-field"><span>${t('形态')}</span>
          <select class="bzhm-il-input" data-copy-edit-kind>${shapes.map(([kind, label]) => `<option value="${esc(kind)}"${kind === this.kind ? ' selected' : ''}>${esc(t(label))}</option>`).join('')}</select>
        </div>
        <div class="bzhm-il-field"><span>${t('图标')}</span>
          <div class="bzhm-il-iconrow">
            <span class="bzhm-ee-icpreview" data-copy-icon-preview style="--c:${this.color}">${iconSlotHtml(this.icon || 'layout', 16)}</span>
            <input class="bzhm-il-input" data-copy-edit-icon value="${esc(this.icon)}" autocomplete="off" placeholder="${t('跟随形态')}">
            <button type="button" class="bzhm-mdl-btn" data-copy-icon-toggle aria-expanded="false">${t('搜索图标')}</button>
          </div>
          <div class="bzhm-il-iconpick" data-copy-iconpick hidden>
            <div class="bzhm-mdl-search">${iconHtml('search', 13)}<input data-copy-icon-q type="search" value="" aria-label="${t('搜索图标')}" autocomplete="off"></div>
            <div class="bzhm-il-icons bzhm-noscroll" data-copy-icons></div>
          </div>
        </div>
        <div class="bzhm-il-field"><span>${t('颜色')}</span>
          <div class="bzhm-ee-colors">
            ${PALETTE.map((c) => `<button type="button" class="bzhm-ee-color${c.toLowerCase() === this.color.toLowerCase() && this.colorTouched ? ' bzhm-is-on' : ''}" data-copy-color="${c}" style="--c:${c}" aria-label="${c}" aria-pressed="${this.colorTouched && c.toLowerCase() === this.color.toLowerCase()}"></button>`).join('')}
            <label class="bzhm-ee-color bzhm-ee-color--custom${this.colorTouched && !PALETTE.some((c) => c.toLowerCase() === this.color.toLowerCase()) ? ' bzhm-is-on' : ''}" title="${t('自定义')}" style="--c:${this.color}">
              <input type="color" data-copy-color-input value="${this.color}" aria-label="${t('自定义')}">
            </label>
            <button type="button" class="bzhm-mdl-link bzhm-copy-color-auto" data-copy-color-auto>${t('跟随形态')}</button>
          </div>
        </div>
        <div class="bzhm-il-field" data-copy-size-field${this.kind === 'float' ? '' : ' hidden'}><span>${t('尺寸')}</span>
          <div class="bzhm-copy-size">
            <label>${t('宽')}<input class="bzhm-il-input" type="number" min="300" max="4000" data-copy-edit-w value="${this.width}"></label>
            <label>${t('高')}<input class="bzhm-il-input" type="number" min="260" max="3000" data-copy-edit-h value="${this.height}"></label>
          </div>
        </div>
        <div class="bzhm-il-field"><span>${t('两栏比例')}</span>
          <div class="bzhm-copy-split">
            <input type="range" min="20" max="80" step="1" data-copy-edit-split value="${this.split}" aria-label="${t('两栏比例')}">
            <output data-copy-split-out>${this.splitText(this.split)}</output>
          </div>
        </div>
      </div>
      <div class="bzhm-mdl-foot bzhm-mdl-foot--end">
        <button type="button" class="bzhm-mdl-btn" data-copy-edit-cancel>${t('取消')}</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-copy-edit-save>${t('保存')}</button>
      </div>
    </div>`;
  }

  private iconsHTML(): string {
    const all = allIconIds();
    const q = this.iconQuery.trim().toLowerCase();
    const hits = q ? all.filter((id) => id.toLowerCase().includes(q)) : all;
    const slice = hits.slice(0, this.iconRendered);
    if (!slice.length) return `<div class="bzhm-add-empty">${t('没有找到')}</div>`;
    return slice.map((id) => `<button type="button" class="bzhm-il-icon${id === this.icon ? ' bzhm-is-on' : ''}" data-copy-icon-pick="${esc(id)}" title="${esc(id)}" aria-label="${esc(id)}">${iconSlotHtml(id, 16)}</button>`).join('');
  }

  private refreshIcons(): void {
    const grid = this.layer?.querySelector<HTMLElement>('[data-copy-icons]');
    if (!grid) return;
    const top = grid.scrollTop;
    setHtml(grid, this.iconsHTML());
    hydrateIconSlots(grid);
    grid.scrollTop = top;
  }

  private updatePreview(): void {
    if (!this.layer) return;
    const nameEl = this.layer.querySelector<HTMLElement>('[data-copy-preview-name]');
    if (nameEl) nameEl.textContent = this.name.trim() || t('面板');
    const subEl = this.layer.querySelector<HTMLElement>('[data-copy-preview-sub]');
    if (subEl) {
      const kind = kindLabel(this.kind as HostKind);
      subEl.textContent = this.kind === 'float' ? `${kind} · ${this.width}×${this.height}` : kind;
    }
    for (const box of Array.from(this.layer.querySelectorAll<HTMLElement>('[data-copy-preview-ic], [data-copy-icon-preview]'))) {
      box.style.setProperty('--c', this.colorTouched ? this.color : 'var(--dim)');
      const slot = box.querySelector<HTMLElement>('.bzhm-il-slot') || box;
      const glyph = this.icon.trim() || 'layout';
      slot.dataset.ilGlyph = glyph;
      setIcon(slot, glyph);
    }
  }

  private updateColors(): void {
    if (!this.layer) return;
    for (const dot of Array.from(this.layer.querySelectorAll<HTMLElement>('[data-copy-color]'))) {
      const on = this.colorTouched && (dot.dataset.copyColor || '').toLowerCase() === this.color.toLowerCase();
      dot.classList.toggle('bzhm-is-on', on);
      dot.setAttribute('aria-pressed', String(on));
    }
    const custom = this.layer.querySelector<HTMLElement>('.bzhm-ee-color--custom');
    if (custom) {
      custom.style.setProperty('--c', this.color);
      custom.classList.toggle('bzhm-is-on', this.colorTouched && !PALETTE.some((c) => c.toLowerCase() === this.color.toLowerCase()));
    }
    this.updatePreview();
  }

  private toggleIconPicker(force?: boolean): void {
    this.iconPickerOpen = force ?? !this.iconPickerOpen;
    const pick = this.layer?.querySelector<HTMLElement>('[data-copy-iconpick]');
    if (pick) pick.hidden = !this.iconPickerOpen;
    const btn = this.layer?.querySelector<HTMLElement>('[data-copy-icon-toggle]');
    if (btn) btn.setAttribute('aria-expanded', String(this.iconPickerOpen));
    if (this.iconPickerOpen) {
      this.iconRendered = 72;
      this.refreshIcons();
      window.setTimeout(() => this.layer?.querySelector<HTMLInputElement>('[data-copy-icon-q]')?.focus(), 0);
    }
  }

  /* ---------------- 交互 ---------------- */

  private onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-copy-edit-cancel]')) {
      evt.preventDefault();
      this.close();
      this.onDone();
      return;
    }
    if (target.closest('[data-copy-edit-save]')) {
      evt.preventDefault();
      this.save();
      return;
    }
    if (target.closest('[data-copy-icon-toggle]')) {
      evt.preventDefault();
      this.toggleIconPicker();
      return;
    }
    const icon = target.closest<HTMLElement>('[data-copy-icon-pick]');
    if (icon?.dataset.copyIconPick) {
      evt.preventDefault();
      this.icon = icon.dataset.copyIconPick;
      const input = this.layer?.querySelector<HTMLInputElement>('[data-copy-edit-icon]');
      if (input) input.value = this.icon;
      this.updatePreview();
      this.toggleIconPicker(false);
      return;
    }
    const dot = target.closest<HTMLElement>('[data-copy-color]');
    if (dot?.dataset.copyColor) {
      evt.preventDefault();
      this.color = dot.dataset.copyColor;
      this.colorTouched = true;
      this.updateColors();
      return;
    }
    if (target.closest('[data-copy-color-auto]')) {
      evt.preventDefault();
      this.colorTouched = false;
      this.updateColors();
    }
  };

  private onInput = (evt: Event): void => {
    const el = evt.target as HTMLInputElement | null;
    if (!el) return;
    if (el.matches('[data-copy-edit-name]')) {
      this.name = el.value;
      this.error = '';
      const err = this.layer?.querySelector<HTMLElement>('[data-copy-edit-err]');
      if (err) {
        err.textContent = '';
        err.hidden = true;
      }
      this.updatePreview();
      return;
    }
    if (el.matches('[data-copy-edit-icon]')) {
      this.icon = el.value.trim();
      this.updatePreview();
      return;
    }
    if (el.matches('[data-copy-icon-q]')) {
      this.iconQuery = el.value;
      this.iconRendered = 72;
      this.refreshIcons();
      return;
    }
    if (el.matches('[data-copy-edit-kind]')) {
      this.kind = el.value;
      const size = this.layer?.querySelector<HTMLElement>('[data-copy-size-field]');
      if (size) size.hidden = this.kind !== 'float';
      this.updatePreview();
      return;
    }
    if (el.matches('[data-copy-edit-w]')) {
      this.width = Math.max(300, Math.min(4000, Number(el.value) || 840));
      this.updatePreview();
      return;
    }
    if (el.matches('[data-copy-edit-h]')) {
      this.height = Math.max(260, Math.min(3000, Number(el.value) || 600));
      this.updatePreview();
      return;
    }
    if (el.matches('[data-copy-edit-split]')) {
      this.split = Math.max(20, Math.min(80, Number(el.value) || 46));
      const out = this.layer?.querySelector<HTMLElement>('[data-copy-split-out]');
      if (out) out.textContent = this.splitText(this.split);
      return;
    }
    if (el.matches('[data-copy-color-input]')) {
      this.color = safeColor(el.value, this.color);
      this.colorTouched = true;
      this.updateColors();
    }
  };

  private onKey = (evt: KeyboardEvent): void => {
    if (evt.key === 'Escape') {
      evt.preventDefault();
      evt.stopPropagation();
      this.close();
      this.onDone();
      return;
    }
    if (evt.key !== 'Enter' || !(evt.target as HTMLElement | null)?.matches('[data-copy-edit-name]')) return;
    evt.preventDefault();
    this.save();
  };

  private save(): void {
    const name = this.name.replace(/\s+/g, ' ').trim();
    const error = this.plugin.renameCopy(this.copyId, name);
    if (error) {
      this.error = error;
      const box = this.layer?.querySelector<HTMLElement>('[data-copy-edit-err]');
      if (box) {
        box.textContent = error;
        box.hidden = false;
      }
      this.layer?.querySelector<HTMLInputElement>('[data-copy-edit-name]')?.focus();
      return;
    }
    this.plugin.setCopyIcon(this.copyId, this.icon.trim() || undefined);
    this.plugin.setCopyColor(this.copyId, this.colorTouched ? this.color : undefined);
    this.plugin.setCopyKind(this.copyId, this.kind as HostKind);
    if (this.kind === 'float') this.plugin.setCopyFloatSize(this.copyId, { w: this.width, h: this.height });
    this.plugin.setCopySplit(this.copyId, this.split / 100);
    this.close();
    this.onDone();
  }
}
