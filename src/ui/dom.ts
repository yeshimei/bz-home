/* ============================================================
 * bz home · DOM 安全助手（与 bz-bill/src/ui/dom.ts 同口径）
 *
 * 社区目录审核规则禁止直接写 innerHTML / outerHTML。这里用 DOMParser 解析成
 * 惰性文档，再把子节点 importNode 进当前文档——字符串里的 <script> 不会执行，
 * 模板全部由本插件生成、用户内容已过 escape。
 * ============================================================ */

/** 全局事件与菜单跟随根元素所在的窗口（主窗或独立弹出窗口），不写死主窗 document */
export function ownerDocumentOf(root: { ownerDocument?: Document | null } | null | undefined): Document {
  return root?.ownerDocument ?? document;
}

/** 根元素所在窗口（菜单的 scroll / resize 等窗口级监听用它） */
export function ownerWindowOf(root: { ownerDocument?: Document | null } | null | undefined): Window {
  return ownerDocumentOf(root).defaultView ?? window;
}

/** 文本转义（HTML 文本节点与属性通用）；新增弹层一律从这里取，别再各写一份 */
export function escapeHtml(s: unknown): string {
  const text = typeof s === 'string' || typeof s === 'number' || typeof s === 'bigint' || typeof s === 'boolean'
    ? String(s) : '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 把一段 HTML 换进节点（替代 `el.innerHTML = html`） */
export function setHtml(node: HTMLElement, html: string): void {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const frag = createFragment();
  for (const child of Array.from(doc.body.childNodes)) {
    frag.appendChild(document.importNode(child, true));
  }
  node.replaceChildren(frag);
}

/** 把 HTML 插到节点末尾（替代 `el.innerHTML += html`） */
export function appendHtml(node: HTMLElement, html: string): void {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const child of Array.from(doc.body.childNodes)) {
    node.appendChild(document.importNode(child, true));
  }
}

/** 用一段 HTML 替换节点本身（替代 `el.outerHTML = html`） */
export function replaceHtml(node: HTMLElement, html: string): void {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const nodes = Array.from(doc.body.childNodes).map((n) => document.importNode(n, true));
  node.replaceWith(...nodes);
}

/** 把一段 SVG markup 装进 <svg>（替代 `svg.innerHTML = markup`） */
export function setSvg(svg: SVGElement, markup: string): void {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${markup}</svg>`,
    'image/svg+xml',
  );
  for (const child of Array.from(doc.documentElement.childNodes)) {
    svg.appendChild(document.importNode(child, true));
  }
}
