import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFile } from 'node:fs/promises';
import { loadCharacter } from '../character-engine.js';

const bytes = await readFile(new URL('../human-base-rigged.glb', import.meta.url));
const loader = { loadAsync: () => new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '') };
import { rig, simulate, brain } from '../combat-rig.mjs';
import { moves, swept, advanceClock } from '../combat.mjs';
async function pair(distance = 0.8, style = 'target') {
  return Promise.all(
    [0, 1].map(async (id) =>
      rig(T, await loadCharacter(T, loader, ''), id, 0, id * distance, id * Math.PI, id ? style : 'player'),
    ),
  );
}
for (const [id, move] of Object.entries(moves)) {
  const team = await pair(move.limb.startsWith('hand') ? 0.83 : 1.04);
  const a = team[0];
  for (let i = 0; i < 20; i++) simulate(team, [{}, {}], i);
  a.attack = { move, age: -1, yaw: 0, hit: new Set() };
  const log = [];
  for (let i = 0; i < move.total; i++) {
    const hits = simulate(team, [{}, {}], i + 20);
    if (hits.length) log.push(i);
  }
  assert.deepEqual(log, [move.start], id);
}
async function play(make, frames = 80, dist = 0.88) {
  const team = await pair(dist),
    events = [];
  for (let i = 0; i < frames; i++)
    for (const e of simulate(team, make(i, team), i)) events.push([i, e.type, e.m.id, e.damage]);
  return events.map((e) => e[1] + '/' + e[2]);
}
assert.deepEqual(await play((i) => [{ punch: [0, 9, 21].includes(i) }, {}]), [
  'Træffer/jab',
  'Træffer/cross',
  'Træffer/hook',
]);
assert.deepEqual(await play((i) => [{ kick: [0, 15, 34].includes(i) }, {}]), [
  'Træffer/kick',
  'Træffer/round',
  'Træffer/finish',
]);
assert.deepEqual(await play((i) => [{ heavy: i === 0, jump: i === 24, punch: i === 26 || i === 37 }, {}]), [
  'Træffer/heavy',
  'Træffer/air',
  'Træffer/airCross',
]);
assert.deepEqual(await play((i) => [{ punch: i === 0, kick: i === 8 }, {}]), [
  'Træffer/jab',
  'Træffer/round',
]);
assert.deepEqual(await play((i) => [{ punch: i === 0 }, { block: i >= 4 && i <= 6, punch: i === 8 }]), [
  'Parering/jab',
  'Træffer/counter',
]);
assert.deepEqual(await play((i) => [{ heavy: [0, 46, 92].includes(i) }, { block: true }], 130), [
  'Blok/heavy',
  'Blok/heavy',
  'Guard break/heavy',
]);
for (const start of [4, 5])
  assert.deepEqual(await play((i) => [{ punch: i === start }, { block: true }], 20), [
    start === 4 ? 'Parering/jab' : 'Blok/jab',
  ]);
assert.deepEqual(await play((i) => [{ punch: true }, {}], 22, 1.6), []);
assert.deepEqual(await play((i) => [{ punch: true }, { evade: i === 3 }], 22), []);
assert.deepEqual(
  await play((i, [a, d]) => {
    d.yaw = 0;
    return [{ punch: true }, { block: true }];
  }, 22),
  ['Træffer/jab'],
);
const v = (x, y = 0) => new T.Vector3(x, y, 0);
for (const y of [0, 0.5]) assert.equal(swept(v(-1), v(1), v(1, y), v(-1, y), 0.2), !y);
const duo = await pair(),
  p = duo[0];
p.m.air = true;
p.y = 1;
p.stun = 12;
simulate(duo, [{ evade: true }, {}], 0);
assert.ok(p.recovered && !p.stun && p.m.vy > 0);
async function run(fps) {
  const team = await pair(0.88, 'aggressive');
  team.push(rig(T, await loadCharacter(T, loader, ''), 2, 1.2, 0.3, -Math.PI / 2, 'kicker'));
  let t = 0;
  const log = [],
    clock = { acc: 0 };
  for (let i = 0; i < fps * 3; i++)
    advanceClock(clock, 1 / fps, () => {
      const commands = team.map((f, i) => brain(f, team[i ? 0 : 1], t));
      for (const e of simulate(team, commands, t)) log.push([t, e.f.id, e.d.id, e.damage]);
      t++;
    });
  assert.equal(t, 180);
  assert.ok(log.length);
  return log;
}
const ref = await run(60);
for (const fps of [30, 120]) assert.deepEqual(await run(fps), ref);
console.log('Combat OK', ref);
const cooldown = await pair();
for (let i = 0; i < 30; i++) simulate(cooldown, [{ evade: i === 0 || i === 20 }, {}], i);
assert.equal(cooldown[0].dodge, 0);
const cancel = await pair(2);
for (let i = 0; i <= 15; i++) {
  simulate(cancel, [{ punch: i === 0, block: i >= 8 }, {}], i);
  assert.equal(cancel[0].guard, i === 15);
}
const running = await pair(2.5);
for (let i = 0; i < 15; i++) simulate(running, [{ z: 1, sprint: true, punch: i === 14 }, {}], i);
assert.equal(running[0].attack.move.id, 'rush');
const fallTeam = await pair(),
  victim = fallTeam[1];
victim.down = 52;
let low = 1;
for (let i = 0; i < 60; i++) {
  simulate(fallTeam, [{}, {}], i);
  for (const s of victim.shapes) {
    assert.ok(s.now.toArray().every(Number.isFinite));
    low = Math.min(low, s.now.y);
  }
}
console.log('minimum joint height', low);
assert.ok(low >= 0);
victim.y = 1.5;
victim.m.air = true;
victim.airHits = 2;
victim.m.vy = -4;
for (let i = 0; i < 35; i++) simulate(fallTeam, [{}, {}], i);
assert.equal(victim.impactEvent.type, 'Jordtræf');
victim.down = 52;
victim.yaw = 0;
victim.z = -5.1;
const probe = new T.Vector3();
for (let i = 0; i < 52; i++) {
  simulate(fallTeam, [{}, {}], i);
  victim.root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    for (let j = 0; j < mesh.geometry.attributes.position.count; j += 7) {
      mesh.getVertexPosition(j, probe).applyMatrix4(mesh.matrixWorld);
      assert.ok(probe.y >= -0.001 && probe.z >= -5.55);
    }
  });
}
