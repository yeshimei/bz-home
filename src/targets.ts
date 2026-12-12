/**
 * 内容入口的类型外观：文件后缀 → 类型 / 图标 / 颜色 / 行尾灰字。
 * 这里只做纯函数，不碰 Obsidian API，方便面板和设置页共用。
 */
import type { BzHomeEntry, EntryTarget, EntryTargetKind } from './registry';
import { t } from './i18n';

export const TARGET_LABEL: Record<EntryTargetKind, string> = {
  command: '命令',
  note: '笔记',
  file: '文件',
  image: '图片',
  video: '视频',
  audio: '音频',
  link: '链接',
  script: '脚本',
  entry: '功能',
};

/** 图标名要在 panel.ts 的 20×20 图标表里存在，否则添加结果会渲染成空白方块 */
export const TARGET_ICON: Record<EntryTargetKind, string> = {
  command: 'terminal',
  note: 'file-text',
  file: 'file',
  image: 'image',
  video: 'film',
  audio: 'music',
  link: 'link',
  script: 'square-terminal',
  entry: 'layout-grid',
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
  entry: '#7c6ee6',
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
  return t(TARGET_LABEL[target.kind]);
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

/** 文本本身是不是一条 URL（旧数据里自动写进去的副标题） */
export function isUrlText(value: string): boolean {
  return /^(https?:|obsidian:|mailto:)/i.test((value || '').trim());
}

/** obsidian:// 的 action 给中文短名；open / new / search 与原生协议一致 */
const LINK_ACTION_NAMES: Record<string, string> = {
  open: '打开笔记',
  new: '新建笔记',
  search: '搜索笔记',
  'advanced-uri': '命令',
  'adv-uri': '命令',
};

export interface LinkInfo {
  scheme: string;
  /** obsidian:// 的 action，或网页域名 */
  action: string;
  vault: string;
  /** file 参数（URLSearchParams 已解码，可能是库内目录路径） */
  file: string;
}

/** 把链接拆成可读信息；不认识的协议返回 null */
export function linkInfoOf(url: string): LinkInfo | null {
  const raw = (url || '').trim();
  const sep = raw.indexOf(':');
  if (sep <= 0) return null;
  const scheme = raw.slice(0, sep).toLowerCase();
  if (!/^(https?|obsidian|mailto)$/.test(scheme)) return null;
  if (scheme === 'mailto') return { scheme, action: raw.slice(sep + 1), vault: '', file: '' };
  try {
    const u = new URL(raw);
    return {
      scheme,
      action: u.hostname || '',
      vault: u.searchParams.get('vault') || '',
      file: u.searchParams.get('file') || '',
    };
  } catch {
    return { scheme, action: '', vault: '', file: '' };
  }
}

/** 链接入口默认名：obsidian:// 优先 file 的文件名；其余按动作 / 域名给短名 */
export function nameFromLink(url: string): string {
  const info = linkInfoOf(url);
  if (!info) return '';
  if (info.scheme === 'obsidian') {
    if (info.file) {
      const base = info.file.split('/').filter(Boolean).pop() || info.file;
      return nameFromPath(base).trim() || t('打开笔记');
    }
    return t(LINK_ACTION_NAMES[info.action.toLowerCase()] || 'Obsidian 链接');
  }
  if (info.scheme === 'mailto') return t('邮件链接');
  const host = info.action.replace(/^www\./i, '');
  return host || t('网页链接');
}

/** 链接入口副标题：一句话说明它指向哪，不再把整条 URL 塞进列表 */
export function descFromLink(url: string): string {
  const info = linkInfoOf(url);
  if (!info) return url;
  if (info.scheme === 'obsidian') {
    if (info.file) return t('库内笔记 · {path}', { path: info.file });
    if (info.vault) return `Obsidian · ${info.vault}`;
    return t(LINK_ACTION_NAMES[info.action.toLowerCase()] || 'Obsidian 链接');
  }
  if (info.scheme === 'mailto') return t('邮件链接');
  const host = info.action.replace(/^www\./i, '');
  return host ? t('网页 · {host}', { host }) : t('网页链接');
}

/** 入口列表副标题：用户写的说明优先；自动生成的整条 URL 换成可读描述 */
export function entrySubText(entry: BzHomeEntry): string {
  if (entry.hideDesc) return '';
  const target = targetOf(entry);
  const desc = (entry.desc || '').trim();
  if (desc && !isUrlText(desc)) return desc;
  if (target?.kind === 'link' && target.url) return descFromLink(target.url);
  if (target?.path) return target.path;
  if (target?.command) return target.command;
  if (target?.entryId) return target.entryId;
  return entry.id;
}

/** 旧数据迁移：name 是不是旧版拿 host / action 当名字留下的机器名 */
export function isMachineLinkName(name: string, url: string): boolean {
  const trimmed = (name || '').trim();
  if (!trimmed) return true;
  if (trimmed === (url || '').trim()) return true;
  const info = linkInfoOf(url);
  if (!info) return false;
  return trimmed.toLowerCase() === info.action.toLowerCase();
}
