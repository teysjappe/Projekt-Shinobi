import assert from 'node:assert/strict';
import { fighter, moves, resolve, tick, contact } from '../combat.mjs';
import { impulse, boundaries } from '../impact.mjs';
function trial(
  mass = 75,
  vz = 0,
  strength = 1,
  yaw = Math.PI,
  defense = 0,
  speed = 6,
  weaponKg = 0,
  chakraBoost = 0,
  grip = 1,
  x = 0,
) {
  const f = Object.assign(fighter(0, 0, 0, 0), { strength, weaponKg, chakraBoost });
  const d = Object.assign(fighter(1, 0, 1, yaw), {
    mass,
    m: { vz },
    speed: Math.abs(vz),
    sprinting: !!vz,
    guard: !!defense,
    parry: defense === 2 ? 10 : -1,
    grip,
  });
  const event = resolve({ f, d, m: moves.round, speed, point: { x, y: 1.3, z: 0.9 } }, 4);
  return { ...event, d };
}
let count = 0;
for (const mass of [45, 75, 140])
  for (const speed of [2, 8, 16])
    for (const strength of [0.65, 1, 1.5])
      for (const vz of [-7, 0, 7])
        for (const yaw of [0, Math.PI / 2, Math.PI])
          for (const defense of [0, 1, 2]) {
            const { d, damage, force } = trial(mass, vz, strength, yaw, defense, speed);
            assert.ok(force > 0 && force <= 4.6 && d.stun <= 60 && d.posture <= 100);
            assert.equal(damage, defense && yaw === Math.PI ? 0 : 20);
            count++;
          }
const base = trial().force;
assert.ok(trial(75, -7).force > base && trial(75, 7).force < base);
assert.ok(trial(45).force > base && trial(140).force < base);
assert.ok(trial(75, 0, 1, Math.PI, 1).force < base);
assert.ok(trial(75, 0, 1, Math.PI, 0, 6, 2).force > base);
assert.ok(trial(75, 0, 1, Math.PI, 0, 6, 0, 1).force > base);
assert.ok(trial(75, 0, 1, Math.PI, 0, 6, 0, 0, 0.7, 0.25).d.kx < 0);
const d = fighter(1, 0, 1, Math.PI),
  f = fighter(0, 0, 0, 0);
d.air = true;
const hit = { f, d, m: moves.air, point: { x: 0, y: 1, z: 1 } };
const damages = [1, 2, 3].map((t) => resolve(hit, t).damage);
assert.deepEqual(damages, [11, 9, 6]);
assert.ok(d.launch < 0);
f.attack = { move: moves.air, age: 6, hit: new Set() };
assert.equal(contact(f, d), undefined);
d.stamina = 10;
tick(d, { evade: true }, 4);
assert.ok(!d.recovered);
for (let i = 0; i < 1000; i++) {
  impulse(d, Math.PI, 4);
  d.z += d.kz / 60;
  boundaries(d);
  assert.ok(Math.hypot(d.kx, d.kz) <= 5.001 && d.z >= -5.1);
}
assert.equal(d.impactEvent.type, 'Vægtræf');
console.log(
  count,
  'cases; kick m/s stationary, closing, retreating',
  base,
  trial(75, -7).force,
  trial(75, 7).force,
);
for (const stamina of [8, 50]) {
  const defender = fighter(1, 0, 1, Math.PI);
  defender.air = true;
  defender.stamina = stamina;
  for (let t = 0; t <= 6; t++) {
    tick(defender, { block: true }, t);
    assert.equal(defender.guard, stamina > 14 && t < 6);
  }
}
