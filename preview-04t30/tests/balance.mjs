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
  const point = (name) =>
    player.worldToLocal(c.model.getObjectByName(name).getWorldPosition(new T.Vector3()));
  const samples = [[], []];
  let peak = 0;
  for (let i = 0; i < 600; i++) {
    const phase = (i / 120) * speed * (speed === 7 ? 1.65 : 4.1);
    player.position.z += speed / 120;
    animate(1 / 120, phase, 1, speed === 7, false, speed);
    if (i < 120) continue;
    const t = (phase / (2 * Math.PI) + 0.035) % 1;
    const foot = point(t < 0.5 ? 'foot_l' : 'foot_r');
    const pelvis = point('pelvis'),
      head = point('head'),
      chest = point('spine_03');
    peak = Math.max(peak, Math.abs(head.x));
    // Mid-stance windows in the two phase-aligned clips. This torso
    // reference approximates lateral alignment, not whole-body COM.
    const half = t % 0.5;
    const mid = speed === 7 ? 0.1 : 0.25;
    if (Math.abs(half - mid) < 0.05) {
      const side = t < 0.5 ? 0 : 1;
      assert(foot.x * (side ? -1 : 1) > 0, 'feet crossed');
      samples[side].push(Math.abs(foot.x - (pelvis.x * 0.6 + chest.x * 0.4)));
    }
  }
  const means = samples.map((b) => b.reduce((a, v) => a + v, 0) / b.length);
  console.log({ speed, means, peak });
  assert(
    means.every((m) => m < (speed === 7 ? 0.08 : 0.06)),
    'excess lateral stance offset',
  );
  assert(Math.abs(means[0] - means[1]) < 0.015, 'asymmetric loading');
  assert(peak < 0.045, 'excess lateral head travel');
}
