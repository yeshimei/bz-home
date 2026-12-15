import { describe, expect, it } from 'vitest';
import { appendHtml, replaceHtml, setHtml, setSvg } from '../src/ui/dom';

function host(): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}

describe('setHtml', () => {
  it('整段替换子节点', () => {
    const el = host();
    el.appendChild(document.createElement('i'));
    setHtml(el, '<p class="a">一</p><p>二</p>');
    expect(el.children).toHaveLength(2);
    expect(el.querySelector('.a')?.textContent).toBe('一');
    expect(el.querySelector('i')).toBeNull();
  });

  it('script 不执行（DOMParser 惰性文档）', () => {
    const el = host();
    let ran = false;
    (window as unknown as { __probe: () => void }).__probe = () => {
      ran = true;
    };
    setHtml(el, '<script>window.__probe()</script><b>ok</b>');
    expect(ran).toBe(false);
    expect(el.textContent).toBe('ok');
  });

  it('空串清空节点', () => {
    const el = host();
    setHtml(el, '<b>x</b>');
    setHtml(el, '');
    expect(el.childNodes).toHaveLength(0);
  });

  it('实体与属性原样保留', () => {
    const el = host();
    setHtml(el, '<span data-k="a&amp;b">a &lt; b</span>');
    expect(el.querySelector('span')?.getAttribute('data-k')).toBe('a&b');
    expect(el.textContent).toBe('a < b');
  });
});

describe('appendHtml', () => {
  it('追加到末尾，不动已有节点', () => {
    const el = host();
    el.appendChild(document.createTextNode('头'));
    appendHtml(el, '<b>尾</b>');
    expect(el.textContent).toBe('头尾');
    expect(el.lastElementChild?.tagName).toBe('B');
  });

  it('多节点按顺序追加', () => {
    const el = host();
    appendHtml(el, '<i>1</i><i>2</i>');
    expect([...el.children].map((c) => c.textContent)).toEqual(['1', '2']);
  });
});

describe('replaceHtml', () => {
  it('替换节点本身，位置不变', () => {
    const wrap = host();
    const a = document.createElement('span');
    a.id = 'a';
    const b = document.createElement('span');
    b.id = 'b';
    wrap.append(a, b);

    replaceHtml(a, '<em id="c">c</em>');

    expect(wrap.querySelector('#a')).toBeNull();
    expect([...wrap.children].map((el) => el.id)).toEqual(['c', 'b']);
  });
});

describe('setSvg', () => {
  it('把 path 装进 svg 命名空间', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    setSvg(svg, '<path d="M0 0h1"/><circle r="1"/>');
    expect(svg.children).toHaveLength(2);
    expect(svg.firstElementChild?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe('M0 0h1');
  });

  it('重复调用是追加（与 innerHTML= 不同），调用方自己先清空', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    setSvg(svg, '<path d="M0 0h1"/>');
    setSvg(svg, '<path d="M1 1h1"/>');
    expect(svg.children).toHaveLength(2);
  });
});