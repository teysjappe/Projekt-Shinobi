import { advance, createMotion, hill, floor } from '../mobility.mjs';
import assert from 'node:assert/strict';
import { clipCamera } from '../forest-motion.mjs';
import { Vector3 } from 'three';
for (const fps of [30, 60, 120]) {
  function sim(x = 0, z = 0, y = 0, objects = []) {
    const m = createMotion(),
      p = { x, y, z, yaw: Math.PI };
    function step(t, opts = {}) {
      for (let i = 0; i < Math.round(t * fps); i++)
        advance(m, p, { x: 0, z: 0, heading: Math.PI, ...opts }, objects, 1 / fps);
      assert([p.x, p.y, p.z, m.speed, m.vy, m.energy].every(Number.isFinite));
    }
    return { m, p, step };
  }
  const run = { z: -1, sprint: true },
    climb = { ...run, chakra: true };
  let s = sim(-4, 0);
  s.step(1.2, run);
  assert(s.p.z < -4 && !s.m.air, 'vault');
  s = sim(5, -2);
  s.step(0.72, climb);
  assert(s.p.y > 1.5 && s.m.climb === 1);
  s.step(0.15, { ...climb, jump: true });
  assert(s.m.vz > 0 && s.m.vy > 0, 'kick');
  s = sim(5, -3.3);
  s.step(0.5, { ...climb, x: 1, z: 0 });
  assert(s.p.x > 6 && s.p.y > 0.7, 'wall run');
  s = sim(5, -3.3);
  s.step(0.6, { chakra: true, z: -1 });
  assert(s.p.y > 0.8 && s.p.y < 1, 'climb');
  s = sim(7, -6, 2.2);
  s.step(0.8, { x: -0.95, z: -0.31, jog: true, jump: true });
  assert(s.p.y === 2.6 && !s.m.air, 'branch');
  s = sim(0, 0, 0, [{ x: 0, z: -2, r: 0.45, h: 6 }]);
  s.step(0.9, climb);
  assert(s.p.y > 2, 'tree');
  s = sim(12, 4);
  s.step(0.3, climb);
  assert(s.m.water && s.m.energy < 100 && s.p.y === 0.05, 'water');
  s = sim();
  s.step(0.4, { jump: true });
  s.step(0.05);
  s.step(0.4, { jump: true, x: 1 });
  assert(s.p.y > 1.7 && s.p.x > 0.2 && !s.m.extra, 'double');
  s.step(0.1);
  s.step(0.3, { jump: true });
  assert(s.m.vy < 0, 'no triple');
  s.step(1);
  assert(!s.m.air && s.m.extra);
  const low = sim(0, 0, 0.4),
    high = sim(0, 0, 4);
  low.step(1);
  high.step(1);
  assert(high.m.impact > low.m.impact, 'impact');
  s = sim();
  s.step(0.1, { dash: true, z: -1 });
  assert(s.m.energy === 80 && s.m.speed > 10);
  s.step(0.8, { dash: true });
  assert(s.m.energy > 80, 'edge trigger');
  s = sim();
  s.step(0.23, { ...run, evade: true });
  assert(s.m.roll > 0.3);
  s = sim();
  s.step(0.12, { evade: true });
  assert(s.m.action === 'dodge');
  const tired=sim(),fresh=sim();
  tired.m.fatigue=1;
  tired.step(.2,run);fresh.step(.2,run);
  assert(tired.m.speed<fresh.m.speed);
  tired.step(1);assert(tired.m.fatigue<1);
  const light = sim(),
    heavy = sim();
  light.step(0.2, run);
  heavy.step(0.2, { ...run, mass: 1.4 });
  assert(light.m.speed > heavy.m.speed);
  s = sim();
  s.step(2, { x: 1, focus: true, jog: true });
  assert(s.m.side < -0.99 && Math.abs(s.m.speed - 3.5) < 0.001);
  s.step(1, { z: 1, focus: true });
  assert(s.m.forward < -0.99);
  s.step(0.1, { heading: 1, focus: true });
  assert(s.m.turn !== 0);
  s = sim(-7, 4, hill(-7, 4));
  s.step(0.6, { x: 1 });
  assert(s.p.y > hill(-7, 4) && s.m.speed < 1.55);
  console.log(fps, 'fps mobility OK');
}
const eye = new Vector3(0, 2, 4);
clipCamera(eye, new Vector3(0, 1, 0), [{ x: 0, z: 3, r: 0.4 }]);
assert(eye.z < 2.4);
