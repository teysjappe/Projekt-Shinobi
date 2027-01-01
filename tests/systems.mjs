import assert from 'node:assert/strict';
import { stick, connectedPad } from '../controller.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Recognizer } = require('../gestures.js');
const { batch } = require('../duel.js');
const weapons = require('../weapons.js');
const physics = require('../physics.js');

assert.deepEqual(stick([0.06, 0.08], 0), [0, 0]);
assert.deepEqual(stick([NaN, 1], 0), [0, 0]);
assert.equal(
  connectedPad({ getGamepads: () => [null, { connected: false }, { connected: true, id: 2 }] }).id,
  2,
);
for (let radius of [0.13, 0.4, 0.7, 1, 1.1]) {
  for (let angle = 0; angle < 360; angle++) {
    const a = (angle * Math.PI) / 180;
    const [x, y] = stick([Math.cos(a) * radius, Math.sin(a) * radius], 0);
    assert(Math.abs(Math.hypot(x, y) - ((Math.min(radius, 1) - 0.12) / 0.88) ** 1.25) < 1e-10);
    assert(Math.abs(x * Math.sin(a) - y * Math.cos(a)) < 1e-10);
  }
}
const gesture = new Recognizer();
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4,
    x = Math.sin(a),
    y = -Math.cos(a);
  assert.equal(gesture.sample(x, y, 0), i);
  assert.equal(gesture.release(x, y), null);
}
for (const [i] of weapons.profiles.entries()) {
  for (const heavy of [false, true])
    assert(weapons.timing(i, heavy).every((t) => Number.isFinite(t) && t > 0));
}
const f = physics.init({ x: 1, z: 0 });
physics.impact(f, 0, 0, 4);
physics.step(f, 0.016);
assert(f.x > 1 && f.stability < 100);
const eyes = ['Ingen', 'Sharingan', 'Byakugan', 'Rinnegan'];
for (const a of eyes)
  for (const b of eyes) {
    const result = batch(a, b, 64, 42);
    assert.equal(
      result.wins.reduce((x, y) => x + y),
      64,
    );
    assert(Number.isFinite(result.mean) && result.mean > 0);
  }
console.log('1800 stick inputs, 8 gestures, weapon timings, impulse and 1024 duels OK');
