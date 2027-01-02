import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFile } from 'node:fs/promises';
import { loadCharacter } from '../character-engine.js';
import { makeAnimator } from '../character-motion.js';

const bytes = await readFile(new URL('../human-base-rigged.glb', import.meta.url));
const loader = { loadAsync: () => new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '') };
import { advance, createMotion } from '../mobility.mjs';
for (const fps of [30, 60, 120]) {
  const c = await loadCharacter(T, loader, '');
  const animate = makeAnimator(T, c),
    player = new T.Group();
  player.add(c.root);
  const m = createMotion(),
    p = { x: 0, y: 0, z: 0, yaw: 0 };
  for (let i = -fps; i < fps; i++) {
    advance(m, p, { x: 0, z: i < 0 ? 0 : 1, sprint: i >= 0, evade: i === 0 }, [], 1 / fps);
    player.position.set(p.x, p.y, p.z);
    animate(1 / fps, m.phase, m.gait, i >= 0, m.air, m.speed, m.vy, m.landing, m);
    if (i >= 0)
      assert(c.model.getObjectByName('head').getWorldPosition(new T.Vector3()).y > 0.17, 'head clearance');
  }
}
