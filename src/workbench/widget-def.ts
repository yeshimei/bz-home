/* ============================================================
 * bz home · 工作台 · 组件定义工厂
 *
 * 各域共用同一份 WorkbenchWidgetDef 构造逻辑；guard 返回 true 表示
 * 该卡片当前处于空态 / 不可用，已由 mountState 之类接管，不再挂正文。
 * ============================================================ */
import { t } from '../i18n';
import type { Domain, WidgetContext, WidgetSettingDef, WorkbenchWidgetDef } from './types';

export function createWidgetDef(
  domain: Domain,
  guard?: (ctx: WidgetContext, id: string) => boolean,
) {
  return function def(
    id: string,
    name: string,
    desc: string,
    w: number,
    h: number,
    minW: number,
    minH: number,
    inner: (ctx: WidgetContext) => void,
    settings?: WidgetSettingDef[],
  ): WorkbenchWidgetDef {
    return {
      id,
      domain,
      name,
      desc,
      w,
      h,
      minW,
      minH,
      settings,
      mount: (ctx: WidgetContext) => {
        if (guard?.(ctx, id)) return;
        inner(ctx);
      },
    };
  };
}

/** 卡片动作统一入口：走域动作总线，结果用 toast 反馈 */
export function runWidgetAction(
  ctx: WidgetContext,
  domain: Domain,
  action: string,
  payload?: Record<string, unknown>,
): void {
  const call = payload === undefined
    ? ctx.svc.act(domain, action)
    : ctx.svc.act(domain, action, payload);
  void call.then((res) => {
    ctx.svc.toast(res.message ?? (res.ok ? t('已完成') : t('操作失败')));
  });
}

/** 卡片级监听：随卡片卸载成对释放，避免同一节点重复挂载后回调累积 */
export function listenCard(
  ctx: WidgetContext,
  type: string,
  handler: EventListener,
  opts?: AddEventListenerOptions | boolean,
): void {
  ctx.el.addEventListener(type, handler, opts);
  ctx.onCleanup(() => ctx.el.removeEventListener(type, handler, opts));
}
