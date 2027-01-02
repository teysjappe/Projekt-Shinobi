import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFile } from 'node:fs/promises';
import { loadCharacter } from '../character-engine.js';
import { makeAnimator } from '../character-motion.js';

const bytes = await readFile(new URL('../human-base-rigged.glb', import.meta.url));
const loader = { loadAsync: () => new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '') };
for (const mode of ['jog', 'back', 'side', 'right', 'shinobi']) {
  const c = await loadCharacter(T, loader, '');
  const animate = makeAnimator(T, c),
    player = new T.Group();
  player.add(c.root);
  const speed = mode === 'jog' ? 3.5 : mode === 'shinobi' ? 7 : 1.55;
  const motion = {
    jog: mode === 'jog',
    side: mode === 'side' ? 1 : mode === 'right' ? -1 : 0,
    forward: ['side', 'right'].includes(mode) ? 0 : mode === 'back' ? -1 : 1,
    shinobi: mode === 'shinobi',
  };
  let sum = 0,
    count = 0,
    peak = 0,
    prev;
  for (let i = 0; i < 360; i++) {
    const phase = (i / 60) * speed * (motion.jog ? 2.45 : motion.shinobi ? 1.65 : motion.side ? 6.8 : 4.1);
    player.position.z += (motion.forward * speed) / 60;
    player.position.x += (motion.side * speed) / 60;
    animate(1 / 60, phase, 1, motion.shinobi, false, speed, 0, 0, motion);
    const t = (phase / (2 * Math.PI) + 0.035) % 1;
    const ball = c.model.getObjectByName(t < 0.5 ? 'ball_l' : 'ball_r').getWorldPosition(new T.Vector3());
    if (i >= 60 && t % 0.5 > 0.05 && t % 0.5 < (speed > 2 ? 0.17 : 0.4)) {
      const d = Math.hypot(ball.x - prev.x, ball.z - prev.z);
      sum += d;
      count++;
      peak = Math.max(peak, d);
    }
    prev = ball;
  }
  assert(sum / count < (speed > 4 ? 0.006 : 0.003) && peak < 0.015, mode + ' slip');
  console.log(mode, (1000 * sum) / count, 1000 * peak);
}
