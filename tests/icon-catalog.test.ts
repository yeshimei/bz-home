import { beforeEach, describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  const ob = await import('obsidian');
  const cat = await import('../src/icon-catalog');
  return { ob, cat };
}

beforeEach(() => {
  vi.resetModules();
});

describe('allIconIds', () => {
  it('剥掉 lucide- 前缀、去重、排序', async () => {
    const { ob, cat } = await load();
    ob.__setIconIds(['lucide-star', 'lucide-box', 'star', 'lucide-arrow-up', 'lucide-box']);
    expect(cat.allIconIds()).toEqual(['arrow-up', 'box', 'star']);
  });

  it('空 id 被过滤', async () => {
    const { ob, cat } = await load();
    ob.__setIconIds(['lucide-', '', 'lucide-box']);
    expect(cat.allIconIds()).toEqual(['box']);
  });

  it('第一次调用后走缓存，再换目录也不变', async () => {
    const { ob, cat } = await load();
    ob.__setIconIds(['lucide-a']);
    expect(cat.allIconIds()).toEqual(['a']);
    ob.__setIconIds(['lucide-b']);
    expect(cat.allIconIds()).toEqual(['a']);
  });

  it('getIconIds 抛错时退回空数组且不抛', async () => {
    const { ob, cat } = await load();
    ob.__setIconIds(null as unknown as string[]);
    expect(cat.allIconIds()).toEqual([]);
  });
});

describe('iconSlotHtml', () => {
  it('带尺寸变量与槽位属性', async () => {
    const { cat } = await load();
    const html = cat.iconSlotHtml('star', 18, 'is-lg');
    const el = document.createElement('div');
    el.innerHTML = html;
    const slot = el.querySelector<HTMLElement>('.bzhm-il-slot')!;
    expect(slot.dataset.ilGlyph).toBe('star');
    expect(slot.className).toContain('is-lg');
    expect(slot.style.getPropertyValue('--il-size')).toBe('18px');
    expect(slot.getAttribute('aria-hidden')).toBe('true');
  });

  it('空名字用 box，且转义引号', async () => {
    const { cat } = await load();
    const el = document.createElement('div');
    el.innerHTML = cat.iconSlotHtml('', 12);
    expect(el.querySelector<HTMLElement>('[data-il-glyph]')?.dataset.ilGlyph).toBe('box');

    el.innerHTML = cat.iconSlotHtml('a"b', 12);
    expect(el.querySelector<HTMLElement>('[data-il-glyph]')?.getAttribute('data-il-glyph')).toBe('a"b');
  });
});

describe('hydrateIconSlots', () => {
  it('把每个槽位交给 setIcon', async () => {
    const { cat } = await load();
    const root = document.createElement('div');
    root.innerHTML = `${cat.iconSlotHtml('star', 16)}${cat.iconSlotHtml('', 16)}`;
    cat.hydrateIconSlots(root);
    const slots = [...root.querySelectorAll<HTMLElement>('[data-il-glyph]')];
    expect(slots.map((s) => s.dataset.icon)).toEqual(['star', 'box']);
  });

  it('没有槽位时什么也不做', async () => {
    const { cat } = await load();
    const root = document.createElement('div');
    expect(() => cat.hydrateIconSlots(root)).not.toThrow();
  });
});