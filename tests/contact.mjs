import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFile } from 'node:fs/promises';
import { loadCharacter } from '../character-engine.js';
import { makeAnimator } from '../character-motion.js';

const bytes = await readFile(new URL('../human-base-rigged.glb', import.meta.url));
const loader = { loadAsync: () => new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '') };
for (const speed of [1.55, 7]) {
  const c = await loadCharacter(T, loader, '');
  const animate = makeAnimator(T, c),
    player = new T.Group();
  player.add(c.root);
  const point = (name) => c.model.getObjectByName(name).getWorldPosition(new T.Vector3());
  let slip = 0,
    n = 0,
    maxSlip = 0,
    peak = 0,
    prev;
  const calf = c.model.getObjectByName('calf_l');
  const q = calf.quaternion.clone();
  for (let i = 0; i < 360; i++) {
    const phase = (i / 60) * speed * (speed === 7 ? 1.65 : 4.1);
    player.position.z += speed / 60;
    animate(1 / 60, phase, 1, speed === 7, false, speed);
    const t = (phase / (2 * Math.PI) + 0.035) % 1;
    const ball = point(t < 0.5 ? 'ball_l' : 'ball_r');
    if (i >= 60) {
      peak = Math.max(peak, (q.angleTo(calf.quaternion) * 180) / Math.PI);
      if (t % 0.5 > 0.05 && t % 0.5 < (speed === 7 ? 0.17 : 0.4)) {
        const d = Math.hypot(ball.x - prev.x, ball.z - prev.z);
        slip += d;
        maxSlip = Math.max(maxSlip, d);
        n++;
      }
    }
    prev = ball;
    q.copy(calf.quaternion);
  }
  assert(slip / n < (speed === 7 ? 0.006 : 0.0012));
  assert(maxSlip < (speed === 7 ? 0.02 : 0.003));
  assert(peak < (speed === 7 ? 18 : 8));
  console.log({ speed, meanSlipMm: (1000 * slip) / n, maxSlipMm: 1000 * maxSlip, peakKneeStep: peak });
}

// Turn from rest. World anchors from the previous heading must release.
for (const fps of [30, 60, 120]) {
  const c = await loadCharacter(T, loader, '');
  const animate = makeAnimator(T, c),
    player = new T.Group();
  player.add(c.root);
  const foot = (s) =>
    player.worldToLocal(c.model.getObjectByName('foot_' + s).getWorldPosition(new T.Vector3()));
  let phase = 0,
    minWidth = 1;
  for (let i = -fps; i < fps; i++) {
    const t = Math.max(0, i / fps),
      speed = 1.55 * (1 - Math.exp(-10 * t));
    player.rotation.y = Math.PI * (1 - Math.exp(-15 * t));
    player.position.z -= speed / fps;
    phase += (speed * 4.1) / fps;
    animate(1 / fps, phase, speed / 1.55, false, false, speed);
    if (i >= 0) minWidth = Math.min(minWidth, foot('l').x - foot('r').x);
  }
  console.log({ fps, minWidth });
  assert(minWidth > 0.06, 'feet too close during turn');
}
