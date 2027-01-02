import { boundaries } from './impact.mjs';
import { makeAnimator } from './character-motion.js?v=04t.33&rev=3';
import { advance, createMotion } from './mobility.mjs';
import { fighter, tick, contact, resolve, HZ } from './combat.mjs';

export function rig(T, c, id, x, z, yaw, style, forest = false) {
  const f = fighter(id, x, z, yaw, style),
    root = new T.Group(),
    m = createMotion(),
    animate = makeAnimator(T, c);
  root.add(c.root);
  m.combat = true;
  const b = {};
  c.model.traverse((o) => {
    if (o.isBone) b[o.name] = o;
  });
  const V = (...a) => new T.Vector3(...a),
    Q = () => new T.Quaternion();
  const world = (o) => o.getWorldPosition(V());
  const local = (o) => root.worldToLocal(world(o));
  const shapes = [];
  function sphere(name, r, role, limb) {
    shapes.push({ bone: b[name], r, [role]: true, limb, prev: V(), now: V() });
  }
  for (const [name, r] of [
    ['head', 0.14],
    ['spine_03', 0.19],
    ['spine_02', 0.18],
    ['pelvis', 0.19],
  ])
    sphere(name, r, 'body');
  for (const s of ['l', 'r']) {
    sphere('calf_' + s, 0.105, 'body');
    sphere('lowerarm_' + s, 0.086, 'guard');
    sphere('middle_01_' + s, 0.082, 'guard', 'hand_' + s);
    sphere('ball_' + s, 0.101, 'strike', 'foot_' + s);
    sphere('foot_' + s, 0.095, 'strike', 'foot_' + s);
  }
  // Rotate in player space. Restore the underlying mocap pose before the next tick.
  const saved = new Map();
  function rotate(o, rotation) {
    if (!saved.has(o)) saved.set(o, o.quaternion.clone());
    const parent = o.parent.getWorldQuaternion(Q()).invert().multiply(root.getWorldQuaternion(Q()));
    o.quaternion.premultiply(parent.clone().multiply(rotation).multiply(parent.invert()));
  }
  function aim(o, child, target) {
    const a = local(o);
    rotate(o, Q().setFromUnitVectors(local(child).sub(a).normalize(), target.clone().sub(a).normalize()));
  }
  function reach(names, target, pole) {
    const [a, k, e] = names.map((n) => b[n]);
    const start = local(a),
      mid = local(k),
      end = local(e);
    const l = start.distanceTo(mid),
      r = mid.distanceTo(end);
    const dir = target.clone().sub(start),
      d = T.MathUtils.clamp(dir.length(), Math.abs(l - r) + 0.01, l + r - 0.002);
    dir.normalize();
    const along = (l * l - r * r + d * d) / (2 * d);
    const bend = pole
      .addScaledVector(dir, -pole.dot(dir))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, l * l - along * along)));
    aim(a, k, start.clone().addScaledVector(dir, along).add(bend));
    aim(k, e, start.addScaledVector(dir, d));
  }
  // Gravity-driven distal joints, constrained to bone lengths by aim().
  const loose = new Map();
  function limp(weight) {
    if (!weight) {
      loose.clear();
      return;
    }
    for (const side of ['l', 'r'])
      for (const [base, tip] of [
        ['upperarm', 'lowerarm'],
        ['lowerarm', 'hand'],
        ['thigh', 'calf'],
        ['calf', 'foot'],
      ]) {
        const joint = b[base + '_' + side],
          end = b[tip + '_' + side],
          target = local(end);
        const state = loose.get(end) || { p: target.clone(), v: V() };
        state.v.multiplyScalar(0.84).addScaledVector(target.clone().sub(state.p), 0.024);
        state.v.y -= 9.81 / (HZ * HZ);
        state.p.add(state.v);
        if (state.p.y < 0.09 - f.y) {
          state.p.y = 0.09 - f.y;
          state.v.y = 0;
        }
        const q = joint.quaternion.clone();
        aim(joint, end, state.p);
        joint.quaternion.slerp(q, 1 - weight * 0.83);
        state.p.copy(local(end));
        loose.set(end, state);
      }
  }
  let first = true;
  function pose() {
    for (const [o, q] of saved) o.quaternion.copy(q);
    saved.clear();
    root.position.set(f.x, f.y, f.z);
    root.rotation.y = f.yaw;
    animate(1 / HZ, f.m.phase, f.m.gait, f.sprinting, f.m.air, f.m.speed, f.m.vy, f.m.landing, f.m);
    const a = f.attack,
      u = a?.move,
      t = a?.age ?? 0;
    const smooth = T.MathUtils.smoothstep;
    const ext = a
      ? smooth(t, u.start * 0.32, u.start + 1) * (1 - smooth(t, u.start + u.active - 1, u.total - 2))
      : 0;
    const load = a ? Math.sin(Math.PI * Math.min(1, t / u.start)) : 0;
    const reaction = f.reaction;
    const direction = (reaction?.angle ?? f.yaw) - f.yaw;
    const recoil = reaction?.amount || 0;
    if (reaction) reaction.amount *= 0.86;

    const fall = Math.min(1, f.hp ? f.down / 15 : 1, (52 - f.down) / 10);
    const kick = u?.limb.startsWith('foot');
    const side = u?.limb.endsWith('l') ? 1 : -1;
    const twist = side * (load * 0.22 - ext * (kick ? 0.52 : 0.47));
    if (!f.m.roll && (!forest || f.attack || f.guard || f.stun || f.down)) {
      rotate(
        b.spine_01,
        Q().setFromEuler(
          new T.Euler(
            0.11 + 0.18 * ext + 0.38 * recoil * Math.cos(direction) - (kick ? 0.4 * ext : 0),
            twist + (reaction?.twist || 0) * recoil * 0.35,
            0.06 * side * ext - 0.35 * recoil * Math.sin(direction),
          ),
        ),
      );
      rotate(b.head, Q().setFromAxisAngle(V(0, 1, 0), -twist * 0.7));
      for (const s of ['l', 'r']) {
        const sign = s === 'l' ? 1 : -1;
        const fist = V(
          sign * (f.guard ? 0.11 : 0.19),
          f.guard ? 1.54 : 1.33 + sign * 0.055,
          f.guard ? 0.31 : 0.29 + sign * 0.04,
        );
        if (a && !kick && sign === side) {
          const arc = u.id === 'hook' ? 0.31 * Math.sin(Math.PI * ext) : 0;
          fist.y -= load * (u.launch ? 0.35 : 0.08);
          fist.z -= 0.18 * load;
          fist.lerp(
            V(sign * 0.032, u.launch ? 1.13 + 0.45 * smooth(t, u.start - 1, u.start + 4) : 1.34, 0.99),
            ext,
          );
          fist.x += sign * arc;
        }
        fist.y -= recoil * 0.35;
        reach(['upperarm_' + s, 'lowerarm_' + s, 'hand_' + s], fist, V(sign * 0.32, -1, -0.28));
        if (a && kick && sign === side) {
          const ankle = local(b['foot_' + s]);
          const round = u.id === 'round' || u.id === 'finish';
          ankle.lerp(V(sign * 0.19, 0.65, 0.25), load);
          ankle.lerp(V(sign * (round ? 0.58 * (1 - ext) : 0.045), round ? 1.35 : 1.07, 1.08), ext);
          reach(['thigh_' + s, 'calf_' + s, 'foot_' + s], ankle, V(sign * (round ? 0.8 : 0.1), 1, 0.8));
          aim(b['foot_' + s], b['ball_' + s], local(b['foot_' + s]).add(V(0, -0.35, 1)));
        }
      }
    }
    if (fall) {
      const angle = -1.52 * fall;
      c.root.rotation.x = angle;
      c.root.position.y = 0.9 * (1 - Math.cos(angle)) - 0.73 * fall;
      c.root.position.z = -0.9 * Math.sin(angle);
    }
    limp(fall);
    root.updateMatrixWorld(true);
    // After limb integration constrain the actual skinned surface, including heels and fingers.
    if (fall && !forest) {
      const v = V();
      let low = 0.021,
        back = -5.53;
      for (const mesh of c.info.meshes) {
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
          low = Math.min(low, v.y);
          back = Math.min(back, v.z);
        }
      }
      c.root.position.y += 0.021 - low;
      const shift = -5.53 - back;
      c.root.position.x -= Math.sin(f.yaw) * shift;
      c.root.position.z += Math.cos(f.yaw) * shift;
      root.updateMatrixWorld(true);
    }
    for (const s of shapes) {
      s.prev.copy(s.now);
      s.bone.getWorldPosition(s.now);
      if (first) s.prev.copy(s.now);
    }
    first = false;
  }
  Object.assign(f, { root, m, pose, shapes });
  pose();
  return f;
}
export function brain(f, d, t) {
  const dist = Math.hypot(f.x - d.x, f.z - d.z);
  const yaw = Math.atan2(d.x - f.x, d.z - f.z);
  const style = f.style;
  const input = { heading: yaw, x: 0, z: 0 };
  if (style === 'target') return input;
  if (style === 'moving') {
    input.x = Math.sin(t * 0.047) * 0.8;
    return input;
  }
  if (style === 'guard') {
    input.block = true;
    return input;
  }
  if (style === 'parry') {
    input.block =
      !!d.attack && d.attack.age >= d.attack.move.start - 4 && d.attack.age <= d.attack.move.start + 4;
    return input;
  }
  const foot = style === 'kicker',
    def = style === 'defensive';
  if (f.air && f.stun) input.evade = true;
  if (def && d.attack && f.open <= t) {
    input.block = true;
    return input;
  }
  if (dist > (foot ? 1.09 : 0.78)) {
    input.x = Math.sin(yaw);
    input.z = Math.cos(yaw);
    input.sprint = dist > 3;
  } else if (!f.attack && ((t + f.id * 11) % (def ? 58 : 36) === 0 || f.open > t)) {
    if (f.open > t) input.punch = true;
    else if (foot) input.kick = true;
    else if (Math.floor(t / 36) % 3 === 2) input.heavy = true;
    else input.punch = true;
  } else if (f.attack?.age === f.attack?.move.chain - 1) input[foot ? 'kick' : 'punch'] = true;
  return input;
}

function move(f, input, t) {
  const m = f.m;
  f.air = m.air;
  f.speed = m.speed;
  f.sprinting = !!input.sprint;
  tick(f, input, t);
  if (f.launch) {
    m.air = true;
    m.vy = f.launch;
    f.launch = 0;
  }
  if (f.recover) {
    m.vy = Math.max(1, m.vy * 0.35);
    f.recover = false;
  }
  const a = f.attack;
  const disabled = f.stun || f.down || !f.hp;
  const scale = disabled ? 0 : a ? 0.32 : f.guard ? 0.48 : 1;
  const heading = a ? a.yaw : input.heading;
  const p = { x: f.x + 20, y: f.y, z: f.z, yaw: f.yaw };
  const jump =
    !disabled && !f.dodge && !f.guard && (!a || (a.move.launch && a.age >= a.move.chain)) && input.jump;
  const falling = -m.vy;
  advance(
    m,
    p,
    {
      x: (input.x || 0) * scale,
      z: (input.z || 0) * scale,
      heading,
      focus: heading != null,
      sprint: !!input.sprint && !a && !f.guard,
      jump,
      evade: f.dodge === 15 && !m.air,
    },
    [],
    1 / HZ,
  );
  if (a && a.age < a.move.start) {
    const step = a.move.drive / a.move.start;
    p.x += Math.sin(a.yaw) * step;
    p.z += Math.cos(a.yaw) * step;
  }
  f.x = p.x - 20 + f.kx / HZ;
  f.z = p.z + f.kz / HZ;
  f.y = p.y;
  f.yaw = p.yaw;
  const drag = m.air ? 0.91 : Math.pow(0.87, f.grip);
  f.kx *= drag;
  f.kz *= drag;
  if (f.air && !m.air && f.airHits && falling > 3.5 && !f.recovered) {
    const force = Math.min(3, (falling * f.mass) / 300);
    f.stun = Math.max(f.stun, Math.round(7 * force));
    f.reaction = { angle: f.yaw, amount: force * 0.32, twist: 0 };
    f.impactEvent = { type: 'Jordtræf', point: { x: f.x, y: 0.06, z: f.z }, force };
  }
  f.air = m.air;
}
export function simulate(team, inputs, t) {
  for (let i = 0; i < team.length; i++) move(team[i], inputs[i], t);
  for (const a of team)
    for (const b of team)
      if (a.hp && b.hp && a.id < b.id && Math.abs(a.y - b.y) < 1.45) {
        const dx = b.x - a.x,
          dz = b.z - a.z,
          l = Math.hypot(dx, dz);
        if (l < 0.61) {
          const k = ((0.61 - l) * 0.5) / (l || 1);
          a.x -= dx * k;
          a.z -= dz * k;
          b.x += dx * k;
          b.z += dz * k;
        }
      }
  for (const f of team) {
    boundaries(f);
    f.pose();
  }
  const pending = [];
  for (const a of team)
    for (const b of team)
      if ((a.id === 0) !== (b.id === 0)) {
        const hit = contact(a, b);
        if (hit) pending.push(hit);
      }
  return pending.map((hit) => ({ ...hit, ...resolve(hit, t) }));
}
