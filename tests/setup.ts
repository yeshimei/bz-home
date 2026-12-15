import { afterEach } from 'vitest';
import { TextDecoder } from 'node:util';
import { installDomHelpers } from './mocks/dom';

/** 每个测试文件启动前补上 Obsidian 的 DOM 原型扩展（createEl / empty / addClass …） */
installDomHelpers();

/** jsdom 没有实现 scrollIntoView，弹层里推进视口用得到 */
if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.scrollIntoView) {
  HTMLElement.prototype.scrollIntoView = function scrollIntoView(): void {};
}
if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = function scrollTo(): void {};
}

/**
 * tweetnacl 在 jsdom 里按自身事例域（realm）的 Uint8Array 做 instanceof 校验，
 * 而 Node 的 TextEncoder 造出来的是 Node 域的数组，直接喂进去会抛
 * 「unexpected type, use Uint8Array」。这里用当前（jsdom）域重新分配一份。
 */
class RealmTextEncoder {
  readonly encoding = 'utf-8';

  encode(input: string = ''): Uint8Array {
    const buf = Buffer.from(String(input), 'utf8');
    const out = new Uint8Array(buf.byteLength);
    out.set(buf);
    return out;
  }
}

Object.defineProperty(globalThis, 'TextEncoder', { value: RealmTextEncoder, configurable: true, writable: true });
Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder, configurable: true, writable: true });

afterEach(() => {
  document.body.replaceChildren();
  window.localStorage.clear();
});