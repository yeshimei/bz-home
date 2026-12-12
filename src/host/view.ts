/**
 * 首页的原生视图（侧栏页 / 标签页宿主的载体）。
 * 视图本身不渲染内容：内容根（.bzhm-host-host）由宿主管理器搬进来，视图只提供容器。
 *
 * 每个面板副本一个独立的 view type，这样多份面板可以同时停在侧栏/标签页里，
 * detach 时也只动自己那一份。
 */
import { ItemView, WorkspaceLeaf } from 'obsidian';
import type { HostManager } from './host';

export const HOME_VIEW_PREFIX = 'bz-home-view';
/** 主副本沿用旧 view type，升级后侧栏里原有的入口页不会变成空视图 */
export const HOME_VIEW_TYPE = HOME_VIEW_PREFIX;

export function homeViewType(copyId: string): string {
  return copyId === 'main' ? HOME_VIEW_TYPE : `${HOME_VIEW_PREFIX}-${copyId}`;
}

export class HomeView extends ItemView {
  private manager: HostManager;
  private viewType: string;
  private titleOf: () => string;

  constructor(leaf: WorkspaceLeaf, manager: HostManager, viewType: string, titleOf: () => string) {
    super(leaf);
    this.manager = manager;
    this.viewType = viewType;
    this.titleOf = titleOf;
  }

  getViewType(): string {
    return this.viewType;
  }

  getDisplayText(): string {
    return this.titleOf();
  }

  getIcon(): string {
    return 'layout-grid';
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('bz-home-view-content');
    // Obsidian 只给内置视图挂 data-type；自己补上，样式与外部脚本才认得出这是首页
    this.contentEl.closest('.workspace-leaf-content')?.setAttribute('data-type', this.viewType);
    this.manager.attachToView(this);
  }

  async onClose(): Promise<void> {
    this.manager.detachFromView(this);
  }
}
