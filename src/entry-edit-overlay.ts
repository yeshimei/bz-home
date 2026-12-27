/**
 * 自定义入口的右键菜单、编辑弹层、删除确认。
 * 只认 owner=user 的手动入口；BZ 内置 / 第三方入口不提供改名与删除。
 */
import { setIcon } from 'obsidian';
import type BzHomePlugin from './main';
import type { BzHomeEntry } from './registry';
import { TARGET_COLOR, TARGET_ICON } from './targets';
import { t } from './i18n';
import { iconHtml } from './panel';
import { setHtml } from './ui/dom';
import { allIconIds, hydrateIconSlots, iconSlotHtml } from './icon-catalog';
import { debounce } from './vault-index';
import { bindMaskDismiss } from './mask-dismiss';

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

/* ==================== 行右键菜单 ==================== */

export class EntryRowMenu {
  private el: HTMLElement | null = null;
  private onEdit: () => void = () => {};
  private onDelete: () => void = () => {};

  showAt(x: number, y: number, onEdit: () => void, onDelete: () => void): void {
    this.close();
    this.onEdit = onEdit;
    this.onDelete = onDelete;

    const el = createDiv({ cls: 'bzhm-menu bzhm-menu--entry' });
    el.setAttribute('role', 'menu');
    el.tabIndex = -1;
    setHtml(el, `<button type="button" class="bzhm-menu-item" role="menuitem" data-entry-menu="edit">
        ${iconHtml('pen', 15)}<span class="bzhm-menu-t">${t('编辑入口')}</span></button>
      <button type="button" class="bzhm-menu-item bzhm-menu-item--danger" role="menuitem" data-entry-menu="delete">
        ${iconHtml('trash', 15)}<span class="bzhm-menu-t">${t('删掉入口')}</span></button>`);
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
    window.addEventListener('resize', this.onResize);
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
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onDismiss);
    this.el.remove();
    this.el = null;
  }

  private onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    const item = target?.closest<HTMLElement>('[data-entry-menu]');
    if (!item) return;
    evt.preventDefault();
    const action = item.dataset.entryMenu;
    this.close();
    if (action === 'edit') this.onEdit();
    else if (action === 'delete') this.onDelete();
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

  private onResize = (): void => this.close();
}

/* ==================== 删除确认 ==================== */

export class EntryDeleteDialog {
  private layer: HTMLElement | null = null;
  private onConfirm: (() => void) | null = null;
  private unbindMask: (() => void) | null = null;

  open(name: string, onConfirm: () => void): void {
    this.close();
    this.onConfirm = onConfirm;
    const layer = createDiv({ cls: 'bzhm-mdl-layer' });
    layer.setAttribute('data-bzhm-mdl', 'entry-delete');
    setHtml(layer, `<div class="bzhm-mdl-card bzhm-mdl-card--entry-confirm" role="dialog" aria-modal="true" aria-label="${t('删掉入口')}">
      <h3 class="bzhm-ee-confirm-title">${t('删掉「{name}」？', { name: esc(name) })}</h3>
      <div class="bzhm-ee-confirm-actions">
        <button type="button" class="bzhm-mdl-btn" data-ee-confirm-cancel>${t('取消')}</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--danger" data-ee-confirm-ok>${t('删除')}</button>
      </div>
    </div>`);
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener('click', this.onClick);
    this.unbindMask = bindMaskDismiss(layer, () => this.close());
    document.addEventListener('keydown', this.onKey, true);
    layer.querySelector<HTMLElement>('[data-ee-confirm-cancel]')?.focus();
  }

  close(): void {
    if (!this.layer) return;
    this.layer.removeEventListener('click', this.onClick);
    this.unbindMask?.();
    this.unbindMask = null;
    document.removeEventListener('keydown', this.onKey, true);
    this.layer.remove();
    this.layer = null;
    this.onConfirm = null;
  }

  private onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-ee-confirm-cancel]')) {
      this.close();
      return;
    }
    if (target.closest('[data-ee-confirm-ok]')) {
      const run = this.onConfirm;
      this.close();
      run?.();
    }
  };

  private onKey = (evt: KeyboardEvent): void => {
    if (evt.key === 'Escape') {
      evt.preventDefault();
      evt.stopPropagation();
      this.close();
      return;
    }
    if (evt.key !== 'Tab' || !this.layer) return;
    const items = Array.from(this.layer.querySelectorAll<HTMLElement>('[data-ee-confirm-cancel], [data-ee-confirm-ok]'));
    if (!items.length) return;
    evt.preventDefault();
    const idx = items.indexOf(document.activeElement as HTMLElement);
    const step = evt.shiftKey ? -1 : 1;
    items[(idx + step + items.length) % items.length]?.focus();
  };
}

/* ==================== 失效入口修复 ==================== */

/** 自定义入口指向的笔记被删 / 改名：点击入口时弹窗，选「重新指定」或「删掉入口」 */
export class EntryRepairDialog {
  private layer: HTMLElement | null = null;
  private onRetarget: (() => void) | null = null;
  private onDelete: (() => void) | null = null;
  private unbindMask: (() => void) | null = null;

  open(name: string, opts: { onRetarget: () => void; onDelete: () => void }): void {
    this.close();
    this.onRetarget = opts.onRetarget;
    this.onDelete = opts.onDelete;
    const layer = createDiv({ cls: 'bzhm-mdl-layer' });
    layer.setAttribute('data-bzhm-mdl', 'entry-repair');
    setHtml(layer, `<div class="bzhm-mdl-card bzhm-mdl-card--entry-repair" role="dialog" aria-modal="true" aria-label="${t('这个入口打不开了')}">
      <h3 class="bzhm-ee-repair-title">${t('这个入口打不开了')}</h3>
      <p class="bzhm-ee-repair-desc">${t('「{name}」指向的笔记已经被删除或改名。可以重新指定一个目标，或者删掉它。', { name: esc(name) })}</p>
      <div class="bzhm-ee-confirm-actions">
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--danger bzhm-ee-repair-del" data-ee-repair-del>${t('删掉入口')}</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-ee-repair-retarget>${t('重新指定')}</button>
      </div>
    </div>`);
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener('click', this.onClick);
    this.unbindMask = bindMaskDismiss(layer, () => this.close());
    document.addEventListener('keydown', this.onKey, true);
    layer.querySelector<HTMLElement>('[data-ee-repair-retarget]')?.focus();
  }

  close(): void {
    if (!this.layer) return;
    this.layer.removeEventListener('click', this.onClick);
    this.unbindMask?.();
    this.unbindMask = null;
    document.removeEventListener('keydown', this.onKey, true);
    this.layer.remove();
    this.layer = null;
    this.onRetarget = null;
    this.onDelete = null;
  }

  private onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-ee-repair-retarget]')) {
      const run = this.onRetarget;
      this.close();
      run?.();
      return;
    }
    if (target.closest('[data-ee-repair-del]')) {
      const run = this.onDelete;
      this.close();
      run?.();
    }
  };

  private onKey = (evt: KeyboardEvent): void => {
    if (evt.key === 'Escape') {
      evt.preventDefault();
      evt.stopPropagation();
      this.close();
      return;
    }
    if (evt.key !== 'Tab' || !this.layer) return;
    const items = Array.from(this.layer.querySelectorAll<HTMLElement>('[data-ee-repair-del], [data-ee-repair-retarget]'));
    if (!items.length) return;
    evt.preventDefault();
    const idx = items.indexOf(document.activeElement as HTMLElement);
    const step = evt.shiftKey ? -1 : 1;
    items[(idx + step + items.length) % items.length]?.focus();
  };
}

/* ==================== 编辑入口 ==================== */

export class EntryEditOverlay {
  private plugin: BzHomePlugin;
  private entry: BzHomeEntry;
  private onDone?: (saved: boolean) => void;

  private layer: HTMLElement | null = null;
  private unbindMask: (() => void) | null = null;
  private nameValue = '';
  private descValue = '';
  private iconValue = '';
  private colorValue = '#6E56CF';
  private descTouched = false;
  private hideDescWas = false;
  private iconQuery = '';
  private iconRendered = 72;
  private iconPickerOpen = false;
  private iconSearchLater = debounce(() => this.refreshIcons(), 120);

  constructor(plugin: BzHomePlugin, entry: BzHomeEntry, onDone?: (saved: boolean) => void) {
    this.plugin = plugin;
    this.entry = entry;
    this.onDone = onDone;
    this.nameValue = entry.name;
    this.descValue = entry.hideDesc ? '' : (entry.desc || '');
    this.iconValue = entry.icon || '';
    this.hideDescWas = !!entry.hideDesc;
    this.colorValue = safeColor(entry.color, (entry.target?.kind ? TARGET_COLOR[entry.target.kind] : '') || '#6E56CF');
  }

  open(): void {
    this.close();
    const layer = createDiv({ cls: 'bzhm-mdl-layer' });
    layer.setAttribute('data-bzhm-mdl', 'entry-edit');
    setHtml(layer, this.html());
    document.body.appendChild(layer);
    this.layer = layer;
    layer.addEventListener('click', this.onClick);
    layer.addEventListener('input', this.onInput);
    layer.addEventListener('scroll', this.onScroll, true);
    this.unbindMask = bindMaskDismiss(layer, () => {
      this.close();
      this.onDone?.(false);
    });
    document.addEventListener('keydown', this.onKey, true);
    hydrateIconSlots(layer);
    this.refreshIcons();
    this.updatePreview();
    window.setTimeout(() => layer.querySelector<HTMLInputElement>('[data-ee-name]')?.focus(), 0);
  }

  close(): void {
    this.iconSearchLater.cancel();
    this.unbindMask?.();
    this.unbindMask = null;
    if (this.layer) {
      this.layer.removeEventListener('click', this.onClick);
      this.layer.removeEventListener('input', this.onInput);
      this.layer.removeEventListener('scroll', this.onScroll, true);
      this.layer.remove();
      this.layer = null;
    }
    document.removeEventListener('keydown', this.onKey, true);
  }

  /* ---------------- 渲染 ---------------- */

  private html(): string {
    const color = esc(this.colorValue);
    return `<div class="bzhm-mdl-card bzhm-mdl-card--entry-edit" role="dialog" aria-modal="true" aria-label="${t('编辑入口')}">
      <div class="bzhm-mdl-head">
        <div class="bzhm-mdl-title"><h3>${t('编辑入口')}</h3>
          <button type="button" class="bzhm-mdl-x" data-ee-cancel aria-label="${t('关闭')}">${iconHtml('x', 16)}</button></div>
      </div>
      <div class="bzhm-ee-body">
        <div class="bzhm-ee-preview">
          <span class="bzhm-ee-preview-ic" data-ee-preview-ic style="--c:${color}">${iconSlotHtml(this.resolvedIcon(), 17)}</span>
          <div class="bzhm-ee-preview-main"><b data-ee-preview-name>${esc(this.nameValue)}</b><span data-ee-preview-desc>${esc(this.descValue)}</span></div>
        </div>
        <label class="bzhm-il-field"><span>${t('名称')}</span>
          <input class="bzhm-il-input" data-ee-name value="${esc(this.nameValue)}" autocomplete="off"></label>
        <label class="bzhm-il-field"><span>${t('副标题')}</span>
          <input class="bzhm-il-input" data-ee-desc value="${esc(this.descValue)}" autocomplete="off"></label>
        <div class="bzhm-il-field"><span>${t('颜色')}</span>
          <div class="bzhm-ee-colors" data-ee-colors>
            ${PALETTE.map((c) => `<button type="button" class="bzhm-ee-color${c.toLowerCase() === this.colorValue.toLowerCase() ? ' bzhm-is-on' : ''}" data-ee-color="${c}" style="--c:${c}" aria-label="${c}" aria-pressed="${c.toLowerCase() === this.colorValue.toLowerCase()}"></button>`).join('')}
            <label class="bzhm-ee-color bzhm-ee-color--custom" title="${t('自定义')}" style="--c:${color}">
              <input type="color" data-ee-color-input value="${color}" aria-label="${t('自定义')}">
            </label>
          </div>
        </div>
        <div class="bzhm-il-field"><span>${t('图标')}</span>
          <div class="bzhm-il-iconrow">
            <span class="bzhm-ee-icpreview" data-ee-icon-preview style="--c:${color}">${iconSlotHtml(this.resolvedIcon(), 16)}</span>
            <input class="bzhm-il-input" data-ee-icon value="${esc(this.iconValue)}" autocomplete="off" aria-label="${t('图标')}">
            <button type="button" class="bzhm-mdl-btn" data-ee-icon-toggle aria-expanded="${this.iconPickerOpen}">${t('搜索图标')}</button>
          </div>
          <div class="bzhm-il-iconpick" data-ee-iconpick${this.iconPickerOpen ? '' : ' hidden'}>
            <div class="bzhm-mdl-search">${iconHtml('search', 13)}<input data-ee-icon-q type="search" value="${esc(this.iconQuery)}" aria-label="${t('搜索图标')}" autocomplete="off"></div>
            <div class="bzhm-il-icons bzhm-noscroll" data-ee-icons></div>
          </div>
        </div>
      </div>
      <div class="bzhm-mdl-foot bzhm-mdl-foot--end">
        <button type="button" class="bzhm-mdl-btn" data-ee-cancel>${t('取消')}</button>
        <button type="button" class="bzhm-mdl-btn bzhm-mdl-btn--primary" data-ee-save${this.nameValue.trim() ? '' : ' disabled'}>${t('保存')}</button>
      </div>
    </div>`;
  }

  private iconsHTML(): string {
    const all = allIconIds();
    const q = this.iconQuery.trim().toLowerCase();
    const hits = q ? all.filter((id) => id.toLowerCase().includes(q)) : all;
    const slice = hits.slice(0, this.iconRendered);
    if (!slice.length) return `<div class="bzhm-add-empty">${t('没有找到')}</div>`;
    const current = this.resolvedIcon();
    return slice.map((id) => `<button type="button" class="bzhm-il-icon${id === current ? ' bzhm-is-on' : ''}" data-ee-icon-pick="${esc(id)}" title="${esc(id)}" aria-label="${esc(id)}">${iconSlotHtml(id, 16)}</button>`).join('');
  }

  private refreshIcons(): void {
    const grid = this.layer?.querySelector<HTMLElement>('[data-ee-icons]');
    if (!grid) return;
    const top = grid.scrollTop;
    setHtml(grid, this.iconsHTML());
    hydrateIconSlots(grid);
    grid.scrollTop = top;
  }

  private resolvedIcon(): string {
    return this.iconValue.trim() || this.autoIcon();
  }

  private autoIcon(): string {
    const kind = this.entry.target?.kind;
    return (kind ? TARGET_ICON[kind] : '') || 'box';
  }

  private updatePreview(): void {
    if (!this.layer) return;
    const name = this.nameValue.trim();
    const desc = this.descValue.trim();
    const ic = this.resolvedIcon();
    const nameEl = this.layer.querySelector<HTMLElement>('[data-ee-preview-name]');
    if (nameEl) nameEl.textContent = name;
    const descEl = this.layer.querySelector<HTMLElement>('[data-ee-preview-desc]');
    if (descEl) descEl.textContent = desc;
    for (const box of Array.from(this.layer.querySelectorAll<HTMLElement>('[data-ee-preview-ic], [data-ee-icon-preview]'))) {
      box.style.setProperty('--c', this.colorValue);
      const slot = box.querySelector<HTMLElement>('.bzhm-il-slot') || box;
      slot.dataset.ilGlyph = ic;
      setIcon(slot, ic);
    }
    const save = this.layer.querySelector<HTMLButtonElement>('[data-ee-save]');
    if (save) save.disabled = !name;
  }

  private updateColors(): void {
    if (!this.layer) return;
    for (const dot of Array.from(this.layer.querySelectorAll<HTMLElement>('[data-ee-color]'))) {
      const on = (dot.dataset.eeColor || '').toLowerCase() === this.colorValue.toLowerCase();
      dot.classList.toggle('bzhm-is-on', on);
      dot.setAttribute('aria-pressed', String(on));
    }
    const custom = this.layer.querySelector<HTMLElement>('.bzhm-ee-color--custom');
    if (custom) {
      custom.style.setProperty('--c', this.colorValue);
      custom.classList.toggle('bzhm-is-on', !PALETTE.some((c) => c.toLowerCase() === this.colorValue.toLowerCase()));
    }
    const native = this.layer.querySelector<HTMLInputElement>('[data-ee-color-input]');
    if (native) native.value = this.colorValue;
    this.updatePreview();
  }

  private toggleIconPicker(force?: boolean): void {
    this.iconPickerOpen = force ?? !this.iconPickerOpen;
    const pick = this.layer?.querySelector<HTMLElement>('[data-ee-iconpick]');
    if (pick) pick.hidden = !this.iconPickerOpen;
    const btn = this.layer?.querySelector<HTMLElement>('[data-ee-icon-toggle]');
    if (btn) btn.setAttribute('aria-expanded', String(this.iconPickerOpen));
    if (this.iconPickerOpen) {
      this.iconRendered = 72;
      this.refreshIcons();
      window.setTimeout(() => this.layer?.querySelector<HTMLInputElement>('[data-ee-icon-q]')?.focus(), 0);
    }
  }

  /* ---------------- 交互 ---------------- */

  private onClick = (evt: MouseEvent): void => {
    const target = evt.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-ee-cancel]')) {
      evt.preventDefault();
      this.close();
      this.onDone?.(false);
      return;
    }
    if (target.closest('[data-ee-save]')) {
      evt.preventDefault();
      this.save();
      return;
    }
    if (target.closest('[data-ee-icon-toggle]')) {
      evt.preventDefault();
      this.toggleIconPicker();
      return;
    }
    const icon = target.closest<HTMLElement>('[data-ee-icon-pick]');
    if (icon?.dataset.eeIconPick) {
      evt.preventDefault();
      this.iconValue = icon.dataset.eeIconPick;
      const input = this.layer?.querySelector<HTMLInputElement>('[data-ee-icon]');
      if (input) input.value = this.iconValue;
      this.updatePreview();
      this.toggleIconPicker(false);
      return;
    }
    const dot = target.closest<HTMLElement>('[data-ee-color]');
    if (dot?.dataset.eeColor) {
      evt.preventDefault();
      this.colorValue = dot.dataset.eeColor;
      this.updateColors();
    }
  };

  private onInput = (evt: Event): void => {
    const el = evt.target as HTMLInputElement | null;
    if (!el) return;
    if (el.matches('[data-ee-name]')) {
      this.nameValue = el.value;
      this.updatePreview();
      return;
    }
    if (el.matches('[data-ee-desc]')) {
      this.descValue = el.value;
      this.descTouched = true;
      this.updatePreview();
      return;
    }
    if (el.matches('[data-ee-icon]')) {
      this.iconValue = el.value.trim();
      this.updatePreview();
      return;
    }
    if (el.matches('[data-ee-icon-q]')) {
      this.iconQuery = el.value;
      this.iconRendered = 72;
      this.iconSearchLater();
      return;
    }
    if (el.matches('[data-ee-color-input]')) {
      const next = el.value;
      if (HEX.test(next)) {
        this.colorValue = next;
        this.updateColors();
      }
    }
  };

  private onScroll = (evt: Event): void => {
    const box = evt.target as HTMLElement | null;
    if (!box || !box.matches('[data-ee-icons]')) return;
    const all = allIconIds();
    const q = this.iconQuery.trim().toLowerCase();
    const total = q ? all.filter((id) => id.toLowerCase().includes(q)).length : all.length;
    if (box.scrollTop + box.clientHeight < box.scrollHeight - 24) return;
    if (this.iconRendered >= total) return;
    this.iconRendered = Math.min(total, this.iconRendered + 72);
    this.refreshIcons();
  };

  private onKey = (evt: KeyboardEvent): void => {
    if (!this.layer) return;
    if (evt.key === 'Escape') {
      evt.preventDefault();
      evt.stopPropagation();
      if (this.iconPickerOpen) {
        this.toggleIconPicker(false);
        return;
      }
      this.close();
      this.onDone?.(false);
      return;
    }
    if (evt.key === 'Tab') {
      const items = this.focusables();
      if (!items.length) {
        evt.preventDefault();
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const idx = active ? items.indexOf(active) : -1;
      evt.preventDefault();
      if (evt.shiftKey) {
        if (idx <= 0) items[items.length - 1]?.focus();
        else items[idx - 1]?.focus();
      } else if (idx < 0 || idx === items.length - 1) {
        items[0]?.focus();
      } else {
        items[idx + 1]?.focus();
      }
      return;
    }
    if (evt.key === 'Enter' && !evt.isComposing) {
      const el = evt.target as HTMLElement | null;
      if (el?.matches('[data-ee-name], [data-ee-desc]')) {
        evt.preventDefault();
        this.save();
      }
    }
  };

  private focusables(): HTMLElement[] {
    if (!this.layer) return [];
    return Array.from(this.layer.querySelectorAll<HTMLElement>('button, input, [tabindex]:not([tabindex="-1"])'))
      .filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
  }

  private save(): void {
    const name = this.nameValue.trim();
    if (!name) return;
    const desc = this.descValue.trim();
    const hideDesc = desc ? false : (this.descTouched || this.hideDescWas);
    const ok = this.plugin.updateCustomEntry(this.entry.id, {
      name,
      desc,
      hideDesc,
      icon: this.iconValue.trim(),
      color: this.colorValue,
    });
    if (!ok) return;
    this.close();
    this.onDone?.(true);
  }
}
