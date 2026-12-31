/* ============================================================
 * 剪贴板复制（公告 / 更新日志共用）
 *
 * 优先走异步剪贴板；不可用（移动端 WebView / 非安全上下文）时回退到
 * textarea + execCommand，并如实把失败 reject 出去，调用方不再误报成功。
 * ============================================================ */

export function copyText(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve, reject) => {
    const ta = createEl('textarea');
    ta.value = text;
    ta.className = 'bzhm-copy-buffer';
    document.body.appendChild(ta);
    ta.select();
    try {
      const legacyDoc = document as unknown as { execCommand?: (command: string) => boolean };
      legacyDoc.execCommand?.('copy') ? resolve() : reject(new Error('copy failed'));
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
    } finally {
      ta.remove();
    }
  });
}
