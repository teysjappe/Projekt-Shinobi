import { course, hill } from './mobility.mjs';
export function buildCourse(T, scene, mesh, wood, stone, obstacles) {
  const terrain = new T.RingGeometry(0, 1, 64, 32);
  terrain.rotateX(-Math.PI / 2);
  terrain.scale(3, 1, 2.8);
  const v = terrain.attributes.position;
  for (let i = 0; i < v.count; i++) v.setY(i, hill(v.getX(i) - 5, v.getZ(i) + 4));
  terrain.computeVertexNormals();
  mesh(terrain, new T.MeshStandardMaterial({ color: 0x68884f }), scene, -5, 0.008, 4);
  for (const o of course) {
    const thickness = o.type === 'wall' ? o.h : 0.19;
    mesh(
      new T.BoxGeometry(o.w, thickness, o.d),
      o.type === 'wall' ? stone : wood,
      scene,
      o.x,
      o.h - thickness / 2,
      o.z,
    );
    if (o.type === 'wall') {
      const trim = new T.MeshStandardMaterial({ color: 0x833e2e, roughness: 0.82 });
      for (const side of [-1, 1]) {
        for (const y of [0.13, o.h - 0.11])
          mesh(new T.BoxGeometry(o.w + 0.04, 0.2, 0.08), wood, scene, o.x, y, o.z + (side * o.d) / 2);
        for (let i = -2; i <= 2; i++)
          mesh(
            new T.BoxGeometry(0.12, o.h, 0.1),
            trim,
            scene,
            o.x + i * 1.21,
            o.h / 2,
            o.z + (side * o.d) / 2,
          );
        for (const y of [0.88, 1.67])
          mesh(new T.BoxGeometry(o.w, 0.04, 0.04), wood, scene, o.x, y, o.z + (side * o.d) / 2);
      }
    } else if (o.type === 'rail') {
      for (const s of [-1, 1])
        mesh(new T.BoxGeometry(0.14, o.h, 0.14), wood, scene, o.x + s * (o.w / 2 - 0.09), o.h / 2, o.z);
    } else {
      const support = mesh(new T.CylinderGeometry(0.13, 0.21, o.h, 9), wood, scene, o.x, o.h / 2, o.z);
      support.rotation.z = 0.14;
      obstacles.push({ x: o.x, z: o.z, r: 0.17, h: o.h - 0.2, branch: true });
    }
  }
  // Low branches lead from the practice wall to a climbable trunk.
  const trunk = { x: 8.6, z: -6, r: 0.4, h: 6 };
  obstacles.push(trunk);
  mesh(new T.CylinderGeometry(0.28, 0.4, 6, 12), wood, scene, trunk.x, 3, trunk.z);
  const crown = new T.MeshStandardMaterial({ color: 0x41633b });
  mesh(new T.IcosahedronGeometry(1.65, 2), crown, scene, trunk.x, 6, trunk.z);
  return crown;
}
// Sweep a padded point along the actual, smoothed shoulder ray.
export function clipCamera(eye, aim, obstacles) {
  const length = eye.distanceTo(aim);
  for (let d = 0.12; d < length; d += 0.08) {
    const t = d / length,
      x = aim.x + (eye.x - aim.x) * t,
      y = aim.y + (eye.y - aim.y) * t,
      z = aim.z + (eye.z - aim.z) * t;
    if (
      y < hill(x, z) + 0.16 ||
      obstacles.some((o) => y < (o.h ?? 6) + 0.18 && Math.hypot(x - o.x, z - o.z) < o.r + 0.2) ||
      course.some(
        (o) => y < o.h + 0.16 && Math.abs(o.x - x) < o.w / 2 + 0.18 && Math.abs(o.z - z) < o.d / 2 + 0.18,
      )
    ) {
      if (d < 1.6) {
        // Slide to a free shoulder rather than pushing through the avatar.
        const dx = eye.x - aim.x,
          dz = eye.z - aim.z;
        for (const angle of [1.05, -1.05, 1.8, -1.8, Math.PI]) {
          const ex = dx * Math.cos(angle) + dz * Math.sin(angle),
            ez = dz * Math.cos(angle) - dx * Math.sin(angle);
          let clear = true;
          for (let u = 0.04; u <= 1; u += 0.04) {
            const a = aim.x + ex * u,
              b = aim.z + ez * u;
            if (
              obstacles.some((o) => Math.hypot(a - o.x, b - o.z) < o.r + 0.13) ||
              course.some(
                (o) =>
                  aim.y < o.h + 0.1 && Math.abs(o.x - a) < o.w / 2 + 0.1 && Math.abs(o.z - b) < o.d / 2 + 0.1,
              )
            ) {
              clear = false;
              break;
            }
          }
          if (clear) {
            eye.x = aim.x + ex;
            eye.z = aim.z + ez;
            return;
          }
        }
      }
      eye.lerp(aim, 1 - Math.max(0.09, d - 0.1) / length);
      break;
    }
  }
}
export function measure(T, model) {
  const bones = ['foot_l', 'foot_r', 'ball_l', 'ball_r', 'calf_l', 'calf_r', 'thigh_l', 'thigh_r'].map((n) =>
    model.getObjectByName(n),
  );
  let segment = -1,
    lastSpeed = 0,
    lastAction = '',
    previous = [null, null],
    angles = [null, null];
  const stats = { samples: 0, slip: 0, peakAcceleration: 0, knee: 0, step: 0, changes: 0 };
  return (m, dt, stage) => {
    if (!dt || bones.some((b) => !b)) return stats;
    if (segment !== stage) {
      segment = stage;
      previous = [null, null];
      angles = [null, null];
      lastSpeed = m.speed;
    }
    const action =
      m.action ||
      (m.climb
        ? 'climb'
        : m.air
          ? 'air'
          : m.speed < 0.1
            ? 'idle'
            : m.speed < 2
              ? 'walk'
              : m.speed < 5
                ? 'jog'
                : 'run');
    if (action !== lastAction) stats.changes++;
    lastAction = action;
    stats.peakAcceleration = Math.max(stats.peakAcceleration, Math.abs(m.speed - lastSpeed) / dt);
    lastSpeed = m.speed;
    for (let i = 0; i < 2; i++) {
      const pos = (j) => bones[i + j].getWorldPosition(new T.Vector3());
      const ball = pos(2),
        knee = pos(4);
      const angle = 180 - (pos(0).sub(knee).angleTo(pos(6).sub(knee)) * 180) / Math.PI;
      stats.knee = Math.max(stats.knee, angle);
      if (angles[i] != null) stats.step = Math.max(stats.step, Math.abs(angle - angles[i]) / dt);
      angles[i] = angle;
      const t = (m.phase / (2 * Math.PI) + 0.035 + i * 0.5) % 1;
      if (!m.air && !m.action && !m.climb && m.speed > 0.5 && t > 0.05 && t < (m.speed > 2 ? 0.17 : 0.4)) {
        if (previous[i]) {
          stats.slip += Math.hypot(ball.x - previous[i].x, ball.z - previous[i].z);
          stats.samples++;
        }
        previous[i] = ball;
      } else previous[i] = null;
    }
    return stats;
  };
}

// Trim only foliage between lens and player. Shared uniforms work with
// instanced crowns, without splitting the forest batches every frame.
export function clearSight(T, materials) {
  const focus = { value: new T.Vector3() };
  for (const material of materials)
    material.onBeforeCompile = (shader) => {
      shader.uniforms.avatarView = focus;
      shader.fragmentShader =
        'uniform vec3 avatarView;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
  #include <clipping_planes_fragment>
  vec3 ray = normalize(avatarView);
  float depthOnRay=dot(-vViewPosition,ray);
  if(depthOnRay < length(avatarView)+.3 &&
    length(-vViewPosition-depthOnRay*ray) < 1.18) discard;
  `,
        );
    };
  return (camera, player) => {
    camera.updateMatrixWorld();
    focus.value.copy(player.position);
    focus.value.y += 0.95;
    focus.value.applyMatrix4(camera.matrixWorldInverse);
  };
}
