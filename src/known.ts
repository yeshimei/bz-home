/**
 * bz 内容首页的「域外观表」：命令 id → 名字 / 品牌色 / 图标 / 排位。
 *
 * 这是**只读的视觉对齐表**，不是业务数据：
 * 通用入口本身不承载任何域的知识，但既然要求「浮窗和 bz 首页长得一样」，
 * 域名、域色、图标、行序就必须与 bz 首页（src/home/shared.ts 的 DOMAINS / DOMAIN_DOT、
 * src/core/domain-icons.ts 的 DOMAIN_ICONS）同源，
 * 否则同一份版式下会是一片黑图标、拼音序、和带插件前缀的行名。
 *
 * 表里的 16 条是 bz 本体的全部内容首页主入口：bz home 启动时无条件全部注册，
 * 没装 bz 也占位显示「未安装」。表外的 BZ 命令不收入口，避免账单审核 / 视图 /
 * 分析 / AI 对话这类子命令混进入口列表。第三方插件不按命令名自动发现，只在
 * 主动注册或用户手动添加时进入口列表。
 */

export interface KnownEntry {
  /** 显示名（bz 首页口径：去掉命令名里的「bz · 」前缀与「计划/面板」这类后缀） */
  name: string;
  /** 品牌色（bz 首页 DOMAIN_DOT 同值） */
  color: string;
  /** lucide 图标名（bz 首页 DOMAIN_ICONS 同值） */
  icon: string;
  /** 排位（bz 首页 DOMAINS 数组顺序 ×10） */
  order: number;
}

/** 内置配套插件的 id → 排位（与 bz 首页把读书/复习/记账本夹在域中间的位置一致；同步排在记账之后） */
export const COMPANION_ORDER: Record<string, number> = {
  'bz-reader': 40,
  'bz-review': 50,
  'bz-bill': 80,
  'bz-sync': 85,
};

export const KNOWN_ENTRIES: Record<string, KnownEntry> = {
  'bz-diary-open': { name: '日记本', color: '#e67341', icon: 'notebook-pen', order: 10 },
  'bz-memo-open': { name: '备忘录', color: '#e8590c', icon: 'check-square', order: 20 },
  'bz-cinema-open': { name: '影院', color: '#e6951d', icon: 'clapperboard', order: 30 },
  'bz-pomodoro-open': { name: '番茄钟', color: '#e5534b', icon: 'timer', order: 60 },
  'bz-favorites-open': { name: '收藏本', color: '#f0b429', icon: 'star', order: 70 },
  'bz-clipbook-open': { name: '剪藏本', color: '#2f9e5f', icon: 'scissors', order: 90 },
  'bz-people-open': { name: '脸谱', color: '#8a8f99', icon: 'drama', order: 100 },
  'bz-knowledge-open': { name: '知识盒', color: '#c2559d', icon: 'list-video', order: 110 },
  'bz-bookshelf-open': { name: '书库', color: '#3d7bd6', icon: 'book-open', order: 120 },
  'bz-gameshelf-open': { name: '游戏库', color: '#8a8f99', icon: 'gamepad-2', order: 130 },
  'bz-secondbrain-panel': { name: '第二大脑', color: '#a33d2a', icon: 'brain', order: 140 },
  'bz-belongings-open': { name: '归物本', color: '#45a35c', icon: 'package', order: 150 },
  'bz-encrypt-open': { name: '保险库', color: '#8a8f99', icon: 'lock', order: 160 },
  'bz-password-vault-open': { name: '密码本', color: '#c9a227', icon: 'key', order: 170 },
  'bz-dock-open': { name: '工具坞', color: '#5c7c9a', icon: 'container', order: 180 },
  'bz-settings-panel-open': { name: '设置', color: '#8a8f99', icon: 'settings-2', order: 190 },
};

/**
 * 与内置入口同义的 bz 命令：发现阶段跳过，避免出现两行同名入口
 * （内置的「复习」与外部的「复习计划」是同一件事）。
 */
export const SKIP_COMMANDS: ReadonlySet<string> = new Set(['bz-review-open']);

/** 未指定排位的外部注册入口：都排在内置与已知域之后 */
export const FALLBACK_ORDER = 900;

export function knownOf(id: string): KnownEntry | undefined {
  return KNOWN_ENTRIES[id];
}
