import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(resolve(process.cwd(), 'src', rel), 'utf8').replace(/\r\n/g, '\n');

/** 从 startMarker 起找到第一条规则的 {...} 块（够用的朴素实现，不引 CSS 解析器） */
function blockAfter(css: string, startMarker: string): string {
  const i = css.indexOf(startMarker);
  if (i < 0) return '';
  const open = css.indexOf('{', i);
  const close = css.indexOf('}', open);
  return css.slice(open, close);
}

describe('主题令牌跟随 Obsidian', () => {
  const styles = read('styles.css');
  const host = read('host.css');
  const workbench = read('workbench/workbench.css');

  it('面板浅色令牌用 Obsidian 底色变量，不再写死米黄', () => {
    const block = blockAfter(styles, '.bzhm-panel,\n.bzhm-fmenu');
    expect(block).toContain('--surface: var(--background-primary)');
    expect(block).toContain('--card: var(--background-primary-alt)');
    expect(block).not.toContain('#FBFAF6');
    expect(block).not.toContain('#FCFAF3');
  });

  it('宿主令牌同样跟随 Obsidian 底色', () => {
    const block = blockAfter(host, '.bzhm-host-float-layer,');
    expect(block).toContain('--surface: var(--background-primary)');
    expect(block).toContain('--card: var(--background-primary-alt)');
    expect(block).not.toContain('#FBFAF6');
  });

  it('工作台令牌跟随 Obsidian 底色', () => {
    const block = blockAfter(workbench, '.bzhm-wb,\n.bzhm-wb-set,');
    expect(block).toContain('--wb-surface: var(--background-primary)');
    expect(block).toContain('--wb-card: var(--background-primary-alt)');
    expect(block).not.toContain('#FCFAF3');
    expect(block).not.toContain('#FBFAF6');
  });

  it('各作用域都把输入框悬停底色钉回卡片色，不再被原生规则刷成白底', () => {
    const panel = blockAfter(styles, '.bzhm-panel,\n.bzhm-fmenu');
    const hostBlock = blockAfter(host, '.bzhm-host-float-layer,');
    const wb = blockAfter(workbench, '.bzhm-wb,\n.bzhm-wb-set,');
    expect(panel).toContain('--background-modifier-form-field-hover: var(--card)');
    expect(hostBlock).toContain('--background-modifier-form-field-hover: var(--card)');
    expect(wb).toContain('--background-modifier-form-field-hover: var(--wb-card)');
  });

  it('移动端面板高度让出键盘高度', () => {
    expect(host).toMatch(/calc\(var\(--bz-vvh, 100vh\) - var\(--keyboard-height, 0px\)\)/);
  });

  it('移动端卡片正文内容超高时可滚动（不被 overflow:hidden 裁掉）', () => {
    expect(workbench).toMatch(/body\.is-mobile\s+\.bzhm-wb-bd\s*\{[^}]*overflow-y:\s*auto/);
  });

  it('移动端卡片缩小时小组件根节点不被压扁（保持内容原高、最少铺满卡片）', () => {
    const block = blockAfter(workbench, 'body.is-mobile .bzhm-wb-bd > *');
    expect(block).toContain('flex: 0 0 auto');
    expect(block).toContain('height: auto');
    expect(block).toContain('min-height: 100%');
  });

  it('组件库弹窗的尺寸规则限定在 pick-layer 内，不再裸挂 .bzhm-wb-pick 误伤同名元素', () => {
    expect(workbench).toMatch(/\.bzhm-wb-pick-layer\s*>\s*\.bzhm-wb-pick\s*\{[^}]*width:\s*min\(1200px/);
    expect(workbench).not.toMatch(/(?:^|\n)\.bzhm-wb-pick\s*\{/);
    expect(workbench).not.toMatch(/(?:^|\n)\s{2}\.bzhm-wb-pick\s*\{\s*width:/);
  });

  it('形态行选中态以更高优先级压过设置弹层的通用分段按钮规则，显示紫色底白字', () => {
    expect(workbench).toMatch(
      /\.bzhm-mdl-layer\s+\.bzhm-mdl-card--set\s+\.bzhm-wb-seg\s+\.bzhm-wb-seg-pick\.is-on\s*\{[^}]*background:\s*var\(--accent\)[^}]*color:\s*#FFF/,
    );
  });

  it('移动端弹层底部让出键盘高度', () => {
    expect(workbench).toMatch(
      /body\.is-mobile\s+\.bzhm-wb-pick-layer,\s*body\.is-mobile\s+\.bzhm-wb-expand-layer,\s*body\.is-mobile\s+\.bzhm-wb-wset-layer\s*\{[^}]*bottom:\s*var\(--keyboard-height, 0px\)/,
    );
  });

  it('移动端面板弹窗（编辑入口/图标链接等）也让出键盘高度', () => {
    expect(styles).toMatch(/body\.is-mobile\s+\.bzhm-mdl-layer\s*\{[^}]*bottom:\s*var\(--keyboard-height, 0px\)/);
    expect(styles).toMatch(/body\.is-mobile\s+\.bzhm-mdl-card\s*\{[^}]*--bzhm-mdl-h:[^}]*var\(--keyboard-height, 0px\)/);
  });
});