/**
 * 内容首页的原生视图（侧边栏 / 标签页宿主的载体）。
 * 视图本身不渲染内容：内容根（.bz-home-host）由宿主管理器搬进来，视图只提供容器。
 */
import { ItemView, WorkspaceLeaf } from 'obsidian';
import type { HostManager } from './host';

export const HOME_VIEW_TYPE = 'bz-home-view';

export class HomeView extends ItemView {
  private manager: HostManager;

  constructor(leaf: WorkspaceLeaf, manager: HostManager) {
    super(leaf);
    this.manager = manager;
  }

  getViewType(): string {
    return HOME_VIEW_TYPE;
  }

  getDisplayText(): string {
    return '内容首页';
  }

  getIcon(): string {
    return 'layout-grid';
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('bz-home-view-content');
    this.manager.attachToView(this);
  }

  async onClose(): Promise<void> {
    this.manager.detachFromView(this);
  }
}
