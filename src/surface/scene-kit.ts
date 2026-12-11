/* ============================================================
 * BSP SceneKit · 场景模板的通用规格层
 *
 * 这里不碰 DOM，也不认识任何具体 provider。它只回答四个问题：
 *   1. 这张卡该用哪个场景（显式 layout 优先，auto 才按 blocks 推导）；
 *   2. 这个场景最少多高、胶囊多宽；
 *   3. 新卡到达时能不能主动展开；
 *   4. 旧 host / 新 host 之间怎么降级。
 *
 * 新增一套场景 = 在这里加一条 spec，再在 view.ts 加 hero，在 island.css
 * 加 [data-scene="..."]。第三方只要写 layout，不需要知道这些实现。
 * ============================================================ */

import {
  CARD_LAYOUTS,
  type CardLayout,
  type SurfaceBlock,
  type SurfaceCard,
} from './protocol';

export type IslandScene = Exclude<CardLayout, 'auto'>;

export type SceneWake = 'status' | 'danger' | 'never';

export interface SceneSpec {
  /** 展开时的最小高度；内容多时 fitExpanded 会继续长高 */
  minHeight: number;
  /** 收起时胶囊宽度；minimal 是唯一一个 44px 的呼吸点 */
  compactWidth: number;
  /** 收起形态：card = 图标 + 两行字；orb = 只有呼吸点 */
  compact: 'card' | 'orb';
  /** 新卡到达时是否主动展开：status 沿用状态规则，danger 只在 importance ≥ 900 时弹，never 永不弹 */
  wake: SceneWake;
}

/**
 * 18 个 scene，对应 16 套原型 + brief / form 两个旧模板。
 * 顺序与 CARD_LAYOUTS 的后半段一致，测试会校验两边没有漏项。
 */
export const SCENE_SPECS: Record<IslandScene, SceneSpec> = {
  reader: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  focus: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  metric: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  brief: { minHeight: 176, compactWidth: 208, compact: 'card', wake: 'status' },
  list: { minHeight: 240, compactWidth: 208, compact: 'card', wake: 'status' },
  form: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  split: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  rail: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  pulse: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  capture: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  voice: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  agenda: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  review: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  agent: { minHeight: 300, compactWidth: 208, compact: 'card', wake: 'status' },
  publish: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'status' },
  alert: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'danger' },
  queue: { minHeight: 280, compactWidth: 208, compact: 'card', wake: 'never' },
  minimal: { minHeight: 176, compactWidth: 44, compact: 'orb', wake: 'never' },
};

export const SCENE_IDS = Object.keys(SCENE_SPECS) as IslandScene[];

export function sceneSpec(scene: IslandScene): SceneSpec {
  return SCENE_SPECS[scene] ?? SCENE_SPECS.reader;
}

/**
 * auto 的旧推导链保持原样：form → timer-only focus → series metric →
 * rows list → text/progress brief → reader。新场景必须由 provider 明确声明，
 * 避免旧卡因为宿主升级突然换了一张脸。
 */
export function inferScene(card: SurfaceCard): IslandScene {
  const has = (type: SurfaceBlock['type']): boolean => card.blocks.some((b) => b.type === type);
  if (has('form')) return 'form';
  if (has('timer') && !has('rows') && !has('series')) return 'focus';
  if (has('series')) return 'metric';
  if (has('rows')) return 'list';
  if (has('text') || has('progress')) return 'brief';
  return 'reader';
}

export function sceneOfCard(card: SurfaceCard): IslandScene {
  if (card.layout && card.layout !== 'auto') return card.layout;
  return inferScene(card);
}

/** 只用于测试与文档：确认 SceneKit 没有漏掉 CARD_LAYOUTS 里的任何新值 */
export function missingSceneLayouts(): string[] {
  const known = new Set<string>(SCENE_IDS);
  return CARD_LAYOUTS.filter((layout) => layout !== 'auto' && !known.has(layout));
}
