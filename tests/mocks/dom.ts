/**
 * Obsidian 的 DOM 扩展（createEl / createDiv / empty / addClass …）。
 *
 * Obsidian 启动时会给 HTMLElement.prototype 打这套补丁，插件源码处处依赖；
 * 单元测试里必须自己补一遍，否则所有界面模块一调用就报错。
 * 只实现源码真正用到的那部分语义。
 */

export type DomChild = Node | string | null | undefined;

export interface DomElementInfo {
  cls?: string | string[];
  text?: string | number;
  attr?: Record<string, string | number | boolean | null>;
  type?: string;
  href?: string;
  title?: string;
  placeholder?: string;
  value?: string;
  prepend?: boolean;
}

export type DomOpts = string | DomElementInfo | undefined;

function splitTag(tag: string): { name: string; classes: string[] } {
  const parts = tag.split('.');
  const name = parts.shift() || 'div';
  return { name, classes: parts.filter(Boolean) };
}

function applyInfo(el: HTMLElement, info: DomOpts, extraClasses: string[]): void {
  const classes = [...extraClasses];
  if (typeof info === 'string') {
    classes.push(...info.split(/\s+/).filter(Boolean));
  } else if (info) {
    if (typeof info.cls === 'string') classes.push(...info.cls.split(/\s+/).filter(Boolean));
    else if (Array.isArray(info.cls)) classes.push(...info.cls);
    if (info.text !== undefined) el.textContent = String(info.text);
    if (info.type !== undefined) (el as HTMLInputElement).type = info.type;
    if (info.href !== undefined) el.setAttribute('href', info.href);
    if (info.title !== undefined) el.setAttribute('title', info.title);
    if (info.placeholder !== undefined) el.setAttribute('placeholder', info.placeholder);
    if (info.value !== undefined) (el as HTMLInputElement).value = String(info.value);
    if (info.attr) {
      for (const [k, v] of Object.entries(info.attr)) {
        if (v === null || v === false) continue;
        el.setAttribute(k, v === true ? '' : String(v));
      }
    }
  }
  if (classes.length) el.classList.add(...classes);
}

export function makeEl(tag: string, info?: DomOpts): HTMLElement {
  const { name, classes } = splitTag(tag);
  const el = document.createElement(name);
  applyInfo(el, info, classes);
  return el;
}

let installed = false;

export function installDomHelpers(): void {
  if (installed) return;
  installed = true;
  const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>;

  proto.createEl = function (
    this: HTMLElement,
    tag: string,
    info?: DomOpts,
    cb?: (el: HTMLElement) => void,
  ): HTMLElement {
    const el = makeEl(tag, info);
    const prepend = typeof info === 'object' && info?.prepend;
    if (prepend) this.insertBefore(el, this.firstChild);
    else this.appendChild(el);
    cb?.(el);
    return el;
  };

  proto.createDiv = function (this: HTMLElement, info?: DomOpts, cb?: (el: HTMLElement) => void) {
    return (this as HTMLElement).createEl('div', info, cb);
  };

  proto.createSpan = function (this: HTMLElement, info?: DomOpts, cb?: (el: HTMLElement) => void) {
    return (this as HTMLElement).createEl('span', info, cb);
  };

  proto.empty = function (this: HTMLElement): void {
    this.replaceChildren();
  };

  proto.detach = function (this: HTMLElement): void {
    this.remove();
  };

  proto.addClass = function (this: HTMLElement, ...cls: string[]): void {
    for (const c of cls) if (c) this.classList.add(...c.split(/\s+/).filter(Boolean));
  };

  proto.removeClass = function (this: HTMLElement, ...cls: string[]): void {
    for (const c of cls) if (c) this.classList.remove(...c.split(/\s+/).filter(Boolean));
  };

  proto.toggleClass = function (this: HTMLElement, cls: string, value?: boolean): void {
    for (const c of cls.split(/\s+/).filter(Boolean)) this.classList.toggle(c, value);
  };

  proto.hasClass = function (this: HTMLElement, cls: string): boolean {
    return this.classList.contains(cls);
  };

  proto.setText = function (this: HTMLElement, text: string | number): void {
    this.textContent = String(text);
  };

  proto.appendText = function (this: HTMLElement, text: string): void {
    this.appendChild(document.createTextNode(text));
  };

  proto.setAttr = function (this: HTMLElement, key: string, value: string | number | boolean | null): void {
    if (value === null || value === false) this.removeAttribute(key);
    else this.setAttribute(key, value === true ? '' : String(value));
  };

  proto.getAttr = function (this: HTMLElement, key: string): string | null {
    return this.getAttribute(key);
  };

  proto.setAttrs = function (this: HTMLElement, attrs: Record<string, string | number | boolean | null>): void {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === false) this.removeAttribute(k);
      else this.setAttribute(k, v === true ? '' : String(v));
    }
  };

  proto.setCssStyles = function (this: HTMLElement, styles: Record<string, string>): void {
    for (const [k, v] of Object.entries(styles)) this.style.setProperty(k, v);
  };

  proto.setCssProps = function (this: HTMLElement, props: Record<string, string>): void {
    for (const [k, v] of Object.entries(props)) this.style.setProperty(k.startsWith('--') ? k : `--${k}`, v);
  };

  const g = globalThis as Record<string, unknown>;
  g.createEl = (tag: string, info?: DomOpts, cb?: (el: HTMLElement) => void): HTMLElement => {
    const el = makeEl(tag, info);
    cb?.(el);
    return el;
  };
  g.createDiv = (info?: DomOpts, cb?: (el: HTMLElement) => void): HTMLElement => makeEl('div', info);
  g.createSpan = (info?: DomOpts, cb?: (el: HTMLElement) => void): HTMLElement => makeEl('span', info);
  g.createFragment = (cb?: (frag: DocumentFragment) => void): DocumentFragment => {
    const frag = document.createDocumentFragment();
    cb?.(frag);
    return frag;
  };
}