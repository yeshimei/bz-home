/**
 * Lucide 图标目录与槽位：图标链接弹层、入口编辑弹层共用。
 * Obsidian 的 getIconIds() 带 lucide- 前缀，这里统一剥掉，存进 data.json 的就是干净名字。
 */
import { getIconIds, setIcon } from 'obsidian';

let cached: string[] | null = null;

export function allIconIds(): string[] {
  if (cached) return cached;
  try {
    const seen = new Set<string>();
    for (const raw of getIconIds()) {
      const id = raw.startsWith('lucide-') ? raw.slice(7) : raw;
      if (id) seen.add(id);
    }
    cached = [...seen].sort((a, b) => a.localeCompare(b));
  } catch {
    cached = [];
  }
  return cached;
}

/** 先放槽位、装完 HTML 再统一 setIcon：自定义 / 第三方图标也能画出来 */
export function iconSlotHtml(name: string, size: number, cls = ''): string {
  const glyph = name || 'box';
  return `<span class="bzhm-il-slot${cls ? ` ${cls}` : ''}" data-il-glyph="${escapeHtml(glyph)}" style="--il-size:${size}px" aria-hidden="true"></span>`;
}

export function hydrateIconSlots(root: HTMLElement): void {
  for (const slot of Array.from(root.querySelectorAll<HTMLElement>('[data-il-glyph]'))) {
    setIcon(slot, slot.dataset.ilGlyph || 'box');
  }
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
