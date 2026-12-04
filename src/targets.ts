/**
 * 内容入口的类型外观：文件后缀 → 类型 / 图标 / 颜色 / 行尾灰字。
 * 这里只做纯函数，不碰 Obsidian API，方便面板和设置页共用。
 */
import type { BzHomeEntry, EntryTarget, EntryTargetKind } from './registry';

export const TARGET_LABEL: Record<EntryTargetKind, string> = {
  command: '命令',
  note: '笔记',
  file: '文件',
  image: '图片',
  video: '视频',
  audio: '音频',
  link: '链接',
  script: '脚本',
};

/** lucide 图标；Obsidian 内置图标集里都找得到 */
export const TARGET_ICON: Record<EntryTargetKind, string> = {
  command: 'terminal',
  note: 'file-text',
  file: 'file',
  image: 'image',
  video: 'video',
  audio: 'music',
  link: 'link',
  script: 'square-terminal',
};

/** 与 bz 首页域色同一套明度，内容类型用低饱和的区分色 */
export const TARGET_COLOR: Record<EntryTargetKind, string> = {
  command: '#7c6ee6',
  note: '#c08a3e',
  file: '#8a8f99',
  image: '#2f9e5f',
  video: '#c25555',
  audio: '#3d7bd6',
  link: '#3d7bd6',
  script: '#a33d2a',
};

const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg']);
const VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v']);
const AUDIO_EXT = new Set(['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac']);
const SCRIPT_EXT = new Set(['js']);

export function extOf(path: string): string {
  const base = path.split('/').pop() || '';
  const dot = base.lastIndexOf('.');
  return dot >= 0 ? base.slice(dot + 1).toLowerCase() : '';
}

export function inferTargetKind(path: string): EntryTargetKind {
  const ext = extOf(path);
  if (ext === 'md' || ext === 'markdown') return 'note';
  if (IMAGE_EXT.has(ext)) return 'image';
  if (VIDEO_EXT.has(ext)) return 'video';
  if (AUDIO_EXT.has(ext)) return 'audio';
  if (SCRIPT_EXT.has(ext)) return 'script';
  return 'file';
}

export function targetOf(entry: BzHomeEntry): EntryTarget | null {
  if (entry.target) return entry.target;
  if (entry.command) return { kind: 'command', command: entry.command };
  return null;
}

/** 行尾灰字：内容入口标类型；命令入口不标（命令名已经说明用途） */
export function badgeOfTarget(entry: BzHomeEntry): string {
  const target = entry.target;
  if (!target) return '';
  return TARGET_LABEL[target.kind];
}

/** 入口默认图标；用户没指定时按目标类型给 */
export function iconOfTarget(entry: BzHomeEntry): string {
  if (entry.icon && entry.icon !== 'box') return entry.icon;
  const target = entry.target;
  return target ? TARGET_ICON[target.kind] : 'box';
}

/** 入口默认颜色；用户没指定时按目标类型给 */
export function colorOfTarget(entry: BzHomeEntry): string | undefined {
  if (entry.color) return entry.color;
  const target = entry.target;
  return target ? TARGET_COLOR[target.kind] : undefined;
}

/** 从一条库内路径生成入口默认名：去扩展名，取文件名 */
export function nameFromPath(path: string): string {
  const base = path.split('/').pop() || path;
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}

/** 外部链接只放行 http(s) / obsidian / mailto，避免把 file:// 之类塞进面板 */
export function isSafeExternalUrl(url: string): boolean {
  return /^(https?:|obsidian:|mailto:)/i.test(url.trim());
}
