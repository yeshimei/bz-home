/* ============================================================
 * 纸感弹层键盘处理（更新日志 / 支持作者共用）
 *
 * 叠层里只有最上面那层响应 Esc 与 Tab 循环；Obsidian 原生弹窗打开时
 * 一律让路，避免一次 Esc 关两层、或 Tab 焦点跳出纸感层。
 * ============================================================ */

const LAYER_FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function isTopLayer(layer: HTMLElement): boolean {
  const layers = Array.from(document.querySelectorAll<HTMLElement>('.bzhm-mdl-layer'));
  if (layers.length && layers[layers.length - 1] !== layer) return false;
  if (document.querySelector('.modal-container.is-visible, .modal-container.mod-dim')) return false;
  return true;
}

/** 处理 Esc（关闭）与 Tab（焦点循环）；返回 true 表示已消费该按键 */
export function handleLayerKey(e: KeyboardEvent, layer: HTMLElement, onClose: () => void): boolean {
  if (!isTopLayer(layer)) return false;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    onClose();
    return true;
  }
  if (e.key !== 'Tab') return false;
  const items = Array.from(layer.querySelectorAll<HTMLElement>(LAYER_FOCUSABLE))
    .filter((el) => el === document.activeElement || el.offsetParent !== null);
  if (!items.length) {
    e.preventDefault();
    return true;
  }
  const activeEl = document.activeElement as HTMLElement | null;
  const inside = !!activeEl && layer.contains(activeEl);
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
  return true;
}

