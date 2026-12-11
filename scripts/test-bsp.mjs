/**
 * BSP v1 一致性测试：不启动 Obsidian，直接在 Node 里打协议纯函数 + 注册表。
 *
 *   npm run test:bsp
 *
 * esbuild 把 protocol / arbiter / registry 打成一个内存 ESM，再用 data: URL 导入。
 * 这样测试跑的就是 TypeScript 源码，不是 main.js 里的压缩片段。
 */
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const result = await build({
  stdin: {
    contents: `
      export * as proto from './src/surface/protocol';
      export * as arb from './src/surface/arbiter';
      export * as reg from './src/surface/registry';
      export * as kit from './src/surface/scene-kit';
    `,
    resolveDir: root,
    sourcefile: 'bsp-test-entry.ts',
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  target: 'node18',
  logLevel: 'silent',
});

const code = result.outputFiles?.[0]?.text;
assert.ok(code, 'esbuild 没有产出测试包');
const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const { proto, arb, reg, kit } = mod;

let passed = 0;
const test = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    console.error(`  ✗ ${name}`);
    throw error;
  }
};

const provider = (id = 'demo-provider', extra = {}) => ({
  id,
  name: 'Demo Provider',
  version: '1.0.0',
  scopes: ['demo'],
  icon: 'sparkles',
  accent: '#6E56CF',
  ...extra,
});

const now = 1_800_000_000_000;
const entry = (id, card) => ({ key: `${id}:${card.key}`, rawKey: card.key, provider: provider(id), card, updatedAt: now });

console.log('\nBSP v1 · protocol');
test('信封版本与 caps 冻结', () => {
  assert.equal(proto.BSP_VERSION, 1);
  assert.equal(proto.SURFACE_HOST_KEY, 'bz-home:surface');
  assert.equal(proto.SURFACE_HOST_EVENT, 'bz-surface:host');
  assert.equal(proto.SURFACE_PROVIDER_EVENT, 'bz-surface:provider');
  assert.equal(proto.HOST_CAPS.maxCards, 3);
  assert.equal(proto.HOST_CAPS.maxCardBytes, 16 * 1024);
  assert.equal(proto.HOST_CAPS.ratePerSecond, 2);
  assert.equal(proto.HOST_CAPS.leaseMs, 60_000);
  assert.deepEqual(proto.HOST_CAPS.effects, ['command', 'collapse', 'expand', 'refresh']);
  assert.deepEqual(proto.HOST_CAPS.layouts, [
    'auto', 'reader', 'focus', 'metric', 'brief', 'list', 'form',
    'split', 'rail', 'pulse', 'capture', 'voice', 'agenda', 'review',
    'agent', 'publish', 'alert', 'queue', 'minimal',
  ]);
});

test('provider id 规则与保留域', () => {
  assert.equal(proto.isProviderId('my-plugin'), true);
  assert.equal(proto.isProviderId('bz-reader'), true);
  assert.equal(proto.isProviderId('Bz-Reader'), false);
  assert.equal(proto.isProviderId('-bad'), false);
  assert.equal(proto.isProviderId('a'), false);
  assert.equal(proto.isThirdParty('bz-reader'), false);
  assert.equal(proto.isThirdParty('my-plugin'), true);
});

test('UTF-8 字节按中文 3 字节算', () => {
  assert.equal(proto.utf8Bytes('abc'), 3);
  assert.equal(proto.utf8Bytes('中文'), 6);
  assert.equal(proto.utf8Bytes('🙂'), 4);
});

test('未知 block 降级成 text', () => {
  const block = proto.normalizeBlock({ type: 'future-chart', text: '未来块' });
  assert.deepEqual(block, { type: 'text', text: '未来块', dim: true });
});

test('文本压平、截断、数字夹紧', () => {
  assert.equal(proto.normalizeBlock({ type: 'text', text: 'a\n\n b   c' }).text, 'a b c');
  assert.equal(proto.normalizeBlock({ type: 'progress', value: 9 }).value, 1);
  assert.equal(proto.normalizeBlock({ type: 'progress', value: -1 }).value, 0);
  assert.equal(proto.normalizeBlock({ type: 'timer', mode: 'down', seconds: -3 }).seconds, 0);
});

test('timer 的 running:false 不被吞掉（暂停后不能继续走秒）', () => {
  const timer = proto.normalizeBlock({ type: 'timer', mode: 'down', seconds: 1490, running: false });
  assert.equal(timer.running, false);
  const timer2 = proto.normalizeBlock({ type: 'timer', mode: 'down', seconds: 10, running: true });
  assert.equal(timer2.running, true);
});

test('rows 支持右列 meta，且按 24 字符收口', () => {
  const rows = proto.normalizeBlock({
    type: 'rows',
    items: [{ k: '今日', v: '6 / 18 分钟', meta: '今天' }, { k: '第', v: '四章', meta: 'x'.repeat(80) }],
  });
  assert.equal(rows.items[0].meta, '今天');
  assert.equal(rows.items[1].meta.length, 24);
});

test('rows 的 state 只收四个语义值，未知值丢掉', () => {
  const rows = proto.normalizeBlock({
    type: 'rows',
    items: [
      { k: '扫描', v: '完成', state: 'done' },
      { k: '嵌入', v: '进行中', state: 'active' },
      { k: '坏值', v: '未知', state: 'hologram' },
    ],
  });
  assert.equal(rows.items[0].state, 'done');
  assert.equal(rows.items[1].state, 'active');
  assert.equal(rows.items[2].state, undefined);
});

test('SceneKit 覆盖所有 layout，且 44px 呼吸点只有 minimal', () => {
  assert.deepEqual(kit.missingSceneLayouts(), []);
  assert.equal(kit.sceneSpec('minimal').compactWidth, 44);
  assert.equal(kit.sceneSpec('reader').compactWidth, 208);
  assert.equal(kit.sceneSpec('alert').wake, 'danger');
  assert.equal(kit.sceneSpec('queue').wake, 'never');
});

test('auto 推导保持旧链：form → focus → metric → list → brief → reader', () => {
  const card = (blocks) => proto.normalizeCard({ key: 'k', status: 'live', blocks }, provider());
  assert.equal(kit.sceneOfCard(card([{ type: 'form', fields: [{ id: 'x', label: 'X' }], submit: { id: 's', label: 'S' } }])), 'form');
  assert.equal(kit.sceneOfCard(card([{ type: 'timer', mode: 'up', seconds: 1 }])), 'focus');
  assert.equal(kit.sceneOfCard(card([{ type: 'series', values: [1, 2] }])), 'metric');
  assert.equal(kit.sceneOfCard(card([{ type: 'rows', items: [{ k: 'a', v: 'b' }] }])), 'list');
  assert.equal(kit.sceneOfCard(card([{ type: 'text', text: 'hi' }])), 'brief');
  assert.equal(kit.sceneOfCard(card([{ type: 'title', text: 'hi' }])), 'reader');
});

test('normalizeCard：默认值、上限、ttl=0', () => {
  const card = proto.normalizeCard(
    {
      key: 'k',
      status: 'live',
      since: now,
      ttl: 0,
      blocks: Array.from({ length: 20 }, (_, i) => ({ type: 'text', text: `b${i}` })),
      actions: Array.from({ length: 9 }, (_, i) => ({ id: `a${i}`, label: `A${i}` })),
    },
    provider(),
  );
  assert.ok(card);
  assert.equal(card.key, 'k');
  assert.equal(card.ttl, 0);
  assert.equal(card.blocks.length, proto.MAX_BLOCKS);
  assert.equal(card.actions.length, proto.MAX_ACTIONS);
  assert.equal(card.surfaces[0], 'island');
  assert.equal(card.importance, 900);
});

test('layout 白名单：认识的保留，未知/auto 丢弃', () => {
  const reader = proto.normalizeCard(
    { key: 'r', status: 'live', layout: 'reader', blocks: [] },
    provider(),
  );
  assert.equal(reader.layout, 'reader');
  const unknown = proto.normalizeCard(
    { key: 'u', status: 'live', layout: 'hologram', blocks: [] },
    provider(),
  );
  assert.equal(unknown.layout, undefined);
  const auto = proto.normalizeCard(
    { key: 'a', status: 'live', layout: 'auto', blocks: [] },
    provider(),
  );
  assert.equal(auto.layout, undefined);
});

test('未知 accent 被丢掉，保留色不主动给第三方', () => {
  const card = proto.normalizeCard(
    { key: 'k', status: 'ambient', since: now, accent: 'javascript:alert(1)', blocks: [] },
    provider('x', { accent: '#8a6a3a' }),
  );
  assert.ok(card);
  assert.equal(card.accent, '#8a6a3a'); // provider 自己声明的，协议不拦；展示层会处理保留色
  const bad = proto.normalizeCard(
    { key: 'k2', status: 'ambient', since: now, accent: 'red', blocks: [] },
    { ...provider('y'), accent: undefined },
  );
  assert.equal(bad.accent, undefined);
});

test('过期：ttl=0 / sticky 永不过期', () => {
  const base = { key: 'k', status: 'live', since: now, blocks: [], actions: [] };
  assert.equal(proto.isExpired({ ...base, ttl: 0 }, now + 10 * 60_000), false);
  assert.equal(proto.isExpired({ ...base, ttl: 1000, sticky: true }, now + 5000), false);
  assert.equal(proto.isExpired({ ...base, ttl: 1000 }, now + 5000), true);
});

test('排序：live 永远压过 done', () => {
  const live = proto.normalizeCard({ key: 'l', status: 'live', since: now, blocks: [] }, provider());
  const done = proto.normalizeCard({ key: 'd', status: 'done', since: now, blocks: [] }, provider());
  assert.ok(proto.cardScore(live, now) > proto.cardScore(done, now));
});

console.log('\nBSP v1 · arbiter');
test('live 抢过 due，并给出队列', () => {
  const live = entry('p1', proto.normalizeCard({ key: 'live', status: 'live', since: now, blocks: [] }, provider('p1')));
  const due = entry('p2', proto.normalizeCard({ key: 'due', status: 'due', since: now, blocks: [] }, provider('p2')));
  const out = arb.arbitrate([due, live], {
    now, focused: true, quietUntil: 0, privacy: false, canInterrupt: () => true,
  });
  assert.equal(out.active.key, live.key);
  assert.equal(out.queue.length, 1);
  assert.equal(out.count, 2);
});

test('安静期 due 不抢镜，live 仍可更新', () => {
  const live = entry('p1', proto.normalizeCard({ key: 'live', status: 'live', since: now, blocks: [] }, provider('p1')));
  const due = entry('p2', proto.normalizeCard({ key: 'due', status: 'due', since: now, blocks: [] }, provider('p2')));
  const out = arb.arbitrate([due, live], {
    now, focused: true, quietUntil: now + 10_000, privacy: false, canInterrupt: () => true,
  });
  assert.equal(out.active.key, live.key);
});

test('失焦 + privacy → masked', () => {
  const live = entry('p1', proto.normalizeCard({ key: 'live', status: 'live', since: now, blocks: [] }, provider('p1')));
  const out = arb.arbitrate([live], {
    now, focused: false, quietUntil: 0, privacy: true, canInterrupt: () => true,
  });
  assert.equal(out.masked, true);
});

test('卡级 privacy 只在失焦时打码，不要求全局隐私开关', () => {
  const privateCard = entry('p1', proto.normalizeCard({ key: 'live', status: 'live', since: now, privacy: true, blocks: [] }, provider('p1')));
  const publicCard = entry('p2', proto.normalizeCard({ key: 'due', status: 'due', since: now, blocks: [] }, provider('p2')));
  const out = arb.arbitrate([privateCard], {
    now, focused: false, quietUntil: 0, privacy: false, canInterrupt: () => true,
  });
  assert.equal(out.masked, true);
  const out2 = arb.arbitrate([publicCard], {
    now, focused: false, quietUntil: 0, privacy: false, canInterrupt: () => true,
  });
  assert.equal(out2.masked, false);
});

test('角标只在多 provider 时计数', () => {
  const a = entry('p1', proto.normalizeCard({ key: 'a', status: 'live', since: now, blocks: [] }, provider('p1')));
  const b = entry('p2', proto.normalizeCard({ key: 'b', status: 'due', since: now, blocks: [] }, provider('p2')));
  const out = arb.arbitrate([a, b], {
    now, focused: true, quietUntil: 0, privacy: false, canInterrupt: () => true,
  });
  assert.equal(arb.badgeCount(out), 1);
});

console.log('\nBSP v1 · registry');
test('握手、收卡、按 key 覆盖', () => {
  let clock = now;
  const registry = new reg.SurfaceRegistry({ now: () => clock, isAllowed: () => true });
  const reply = registry.hello(provider('p1'), null);
  assert.equal(reply.ok, true);
  assert.equal(reply.prefix, 'p1:');
  const card = { key: 'k', status: 'live', since: clock, ttl: 0, blocks: [{ type: 'text', text: 'v1' }] };
  assert.equal(registry.post('p1', { v: 1, kind: 'card', id: '1', from: 'p1', seq: 1, card }), true);
  assert.equal(registry.post('p1', { v: 1, kind: 'card', id: '2', from: 'p1', seq: 2, card: { ...card, blocks: [{ type: 'text', text: 'v2' }] } }), true);
  assert.equal(registry.entries().length, 1);
  assert.equal(registry.entries()[0].card.blocks[0].text, 'v2');
});

test('系统保留 id 不能被第三方握手冒用', () => {
  const registry = new reg.SurfaceRegistry({ now: () => now, isAllowed: () => true });
  assert.equal(registry.hello(provider('bz-surface'), null).ok, false);
  assert.equal(registry.hello(provider('bz-home'), null).ok, false);
  assert.equal(registry.hello(provider('bz-reader', { name: 'bz Reader' }), null).ok, true);
});

test('未授权：扣卡 + 授权后放行', () => {
  let allowed = false;
  let consent = 0;
  const registry = new reg.SurfaceRegistry({
    now: () => now,
    isAllowed: () => allowed,
    onConsentNeeded: () => { consent += 1; },
  });
  registry.hello(provider('third'), null);
  const card = { key: 'k', status: 'live', since: now, ttl: 0, blocks: [{ type: 'text', text: 'x' }] };
  assert.equal(registry.post('third', { v: 1, kind: 'card', id: '1', from: 'third', seq: 1, card }), false);
  assert.equal(consent, 1);
  assert.deepEqual(registry.pendingProviders().map((p) => p.id), ['third']);
  allowed = true;
  registry.setAllowed('third', true);
  assert.equal(registry.entries().length, 1);
  assert.deepEqual(registry.pendingProviders(), []);
});

test('坏信封 / provider 发 action → 违规，三次熔断', () => {
  let clock = now;
  const registry = new reg.SurfaceRegistry({ now: () => clock, isAllowed: () => true });
  registry.hello(provider('bad'), null);
  assert.equal(registry.post('bad', { v: 1, kind: 'action', id: '1', from: 'bad', to: 'host', action: 'x' }), false);
  assert.equal(registry.post('bad', { v: 1, kind: 'action', id: '2', from: 'bad', to: 'host', action: 'x' }), false);
  assert.equal(registry.post('bad', { v: 1, kind: 'action', id: '3', from: 'bad', to: 'host', action: 'x' }), false);
  const state = registry.state().find((s) => s.provider.id === 'bad');
  assert.ok(state.mutedUntil > clock);
});

test('速率：突发 4 条之后第 5 条被拒', () => {
  let clock = now;
  const registry = new reg.SurfaceRegistry({ now: () => clock, isAllowed: () => true });
  registry.hello(provider('fast'), null);
  const card = { key: 'k', status: 'live', since: clock, ttl: 0, blocks: [{ type: 'text', text: 'x' }] };
  const send = (seq) => registry.post('fast', { v: 1, kind: 'card', id: String(seq), from: 'fast', seq, card });
  assert.equal(send(1), true);
  assert.equal(send(2), true);
  assert.equal(send(3), true);
  assert.equal(send(4), true);
  assert.equal(send(5), false);
  clock += 1000;
  assert.equal(send(6), true);
});

test('单卡超过 16KB 被拒', () => {
  const registry = new reg.SurfaceRegistry({ now: () => now, isAllowed: () => true });
  registry.hello(provider('big'), null);
  const huge = '中'.repeat(7000);
  const card = { key: 'k', status: 'live', since: now, ttl: 0, blocks: [{ type: 'text', text: 'x' }], extensions: { blob: huge } };
  assert.equal(registry.post('big', { v: 1, kind: 'card', id: '1', from: 'big', seq: 1, card }), false);
});

console.log('\nBSP v1 · action timeout');
{
  const registry = new reg.SurfaceRegistry({ now: () => now, isAllowed: () => true });
  registry.hello(provider('slow'), () => new Promise(() => {}));
  const card = { key: 'k', status: 'live', since: now, ttl: 0, blocks: [{ type: 'text', text: 'x' }] };
  registry.post('slow', { v: 1, kind: 'card', id: '1', from: 'slow', seq: 1, card });
  const started = Date.now();
  const result = await registry.act(registry.entries()[0], 'never');
  assert.equal(result.ok, false);
  assert.match(result.message || '', /超时/);
  assert.ok(Date.now() - started >= 5900, '动作应在 6 秒左右超时');
  const state = registry.state().find((s) => s.provider.id === 'slow');
  assert.ok(state.violations >= 1, '超时应计一次违规');
  passed += 1;
  console.log('  ✓ 6 秒动作超时 + 计违规');
}

console.log(`\nBSP consistency: ${passed} passed\n`);
