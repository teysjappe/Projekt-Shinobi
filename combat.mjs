import { impact, impulse } from './impact.mjs';
// Fixed 60 Hz simulation. Timing and balance are independent of render rate.
export const HZ = 60;
export const moves = {};
function move(
  id,
  label,
  limb,
  start,
  active,
  recovery,
  damage,
  range,
  arc,
  drive,
  pressure,
  cost,
  chain,
  cancel,
  links,
  launch = 0,
) {
  moves[id] = {
    id,
    label,
    limb,
    start,
    active,
    recovery,
    damage,
    range,
    arc,
    drive,
    pressure,
    cost,
    chain,
    cancel,
    links,
    launch,
    total: start + active + recovery,
  };
}
move('jab', 'Jab', 'hand_l', 6, 4, 12, 12, 1.14, 54, 0.09, 14, 5, 11, 15, ['cross', 'round']);
move('cross', 'Kryds', 'hand_r', 8, 4, 14, 14, 1.18, 56, 0.12, 18, 7, 13, 18, ['hook', 'round']);
move('hook', 'Krog', 'hand_l', 10, 5, 18, 17, 1.12, 82, 0.1, 23, 9, 18, 24, []);
move('heavy', 'Opadslag', 'hand_r', 18, 5, 22, 22, 1.18, 58, 0.17, 42, 18, 24, 35, ['air', 'airKick'], 5.6);
move('kick', 'Frontspark', 'foot_r', 11, 5, 16, 18, 1.43, 54, 0.09, 22, 9, 17, 24, ['cross', 'round']);
move('round', 'Drejespark', 'foot_l', 13, 6, 18, 20, 1.46, 95, 0.12, 27, 11, 20, 28, ['hook', 'finish']);
move('finish', 'Hælspark', 'foot_r', 17, 5, 22, 24, 1.48, 78, 0.15, 35, 15, 24, 33, []);
move('rush', 'Sprintslag', 'hand_r', 10, 5, 20, 17, 1.22, 48, 0.31, 24, 13, 17, 26, ['hook', 'round']);
move('rushKick', 'Flyvespark', 'foot_l', 14, 6, 22, 21, 1.52, 52, 0.35, 30, 16, 22, 31, ['cross', 'finish']);
move('air', 'Luftslag', 'hand_l', 6, 5, 12, 11, 1.18, 62, 0.07, 12, 6, 12, 17, ['airCross', 'airKick']);
move('airCross', 'Luftkryds', 'hand_r', 7, 5, 13, 12, 1.2, 62, 0.07, 14, 7, 13, 18, ['airKick']);
move('airKick', 'Luftspark', 'foot_r', 9, 6, 17, 17, 1.46, 70, 0.1, 24, 10, 16, 23, ['air']);
move('counter', 'Kontra', 'hand_r', 4, 5, 15, 16, 1.2, 62, 0.15, 25, 7, 11, 17, ['hook', 'round']);
export function fighter(id, x, z, yaw, style = 'player') {
  return {
    id,
    x,
    z,
    yaw,
    y: 0,
    style,
    hp: 100,
    posture: 0,
    stamina: 100,
    attack: null,
    queue: null,
    guard: false,
    parry: -1,
    ready: 0,
    open: 0,
    stun: 0,
    down: 0,
    quiet: 0,
    dodge: 0,
    combo: 0,
    until: 0,
    last: {},
    hits: 0,
    kx: 0,
    kz: 0,
    mass: 75,
    strength: 1,
    weaponKg: 0,
    chakraBoost: 0,
    grip: 1,
    airHits: 0,
    recovered: false,
    history: [],
    damage: 0,
  };
}
export function phase(a) {
  if (!a) return 'Klar';
  return a.age < a.move.start ? 'Opstart' : a.age < a.move.start + a.move.active ? 'Aktiv' : 'Retur';
}
export const facing = (f, d) => Math.cos(Math.atan2(d.x - f.x, d.z - f.z) - f.yaw);
const punch = (id) => moves[id].limb.startsWith('hand');
export function tick(f, input, t) {
  for (const k of ['stun', 'down', 'quiet', 'dodge']) f[k] = Math.max(0, f[k] - 1);
  if (t >= f.until) f.combo = 0;
  if (f.attack && ++f.attack.age >= f.attack.move.total) f.attack = null;
  const edge = (k) => input[k] && !f.last[k];
  const strike = edge('heavy') ? 'heavy' : edge('punch') ? 'punch' : edge('kick') ? 'kick' : null;
  const dodge = edge('evade');
  const block = edge('block');
  f.last = { ...input };
  if (f.hp <= 0) {
    f.attack = null;
    f.guard = false;
    return;
  }
  if (!f.quiet && !f.down) f.posture = Math.max(0, f.posture - (f.guard ? 0.14 : 0.43));
  if (!f.attack && !f.dodge) f.stamina = Math.min(100, f.stamina + (f.guard ? 0.18 : 0.4));
  if (!f.air && !f.launch) {
    f.recovered = false;
    f.airHits = 0;
  }
  if (strike || dodge || block || input.jump) {
    const key = strike || (dodge ? 'evade' : block ? 'block' : 'jump');
    if (key !== 'jump' || !f.wasJump) f.history = [...f.history.slice(-6), { key, t }];
  }
  f.wasJump = input.jump;
  if (strike || dodge) f.queue = { key: dodge ? 'evade' : strike, expires: t + 9 };
  if (f.queue?.expires < t) f.queue = null;
  const q = f.queue?.key;
  if (f.air && f.stun && q === 'evade' && !f.recovered && f.stamina >= 18 && !f.down) {
    f.recovered = true;
    f.stun = 0;
    f.stamina -= 18;
    f.recover = true;
    f.queue = null;
    f.dodge = 7;
  }
  f.guard = false;
  if (f.stun || f.down || f.dodge || f.m?.roll) return;
  const a = f.attack;
  if (f.air && !a) {
    if (block && t >= f.ready && f.stamina >= 14) {
      f.stamina -= 14;
      f.ready = t + 39;
      f.parry = t + 5;
    }
    if (input.block && t <= f.parry) {
      f.guard = true;
      return;
    }
  }
  if ((q === 'evade' || input.block) && (!a || a.age >= a.move.cancel)) {
    if (q === 'evade' && !f.air && !f.m?.cool && f.stamina >= 12) {
      f.attack = null;
      f.dodge = 15;
      f.stamina -= 12;
      f.queue = null;
      return;
    }
    if (input.block && !f.air) {
      f.attack = null;
      f.guard = true;
      if (block) {
        f.parry = t >= f.ready ? t + Math.floor(0.18 * HZ) : -1;
        f.ready = Math.max(f.ready, t + 39);
      }
      return;
    }
  }
  if (!q || q === 'evade') return;
  let id;
  if (a) {
    if (a.age < a.move.chain) return;
    id = a.move.links.find((k) => punch(k) === (q !== 'kick') && k.startsWith('air') === !!f.air);
    if (!id || q === 'heavy') return;
  } else if (f.air) id = q === 'kick' ? 'airKick' : 'air';
  else if (q === 'heavy') id = 'heavy';
  else if (q === 'punch' && f.open > t) id = 'counter';
  else if (input.sprint && f.speed > 2) id = q === 'kick' ? 'rushKick' : 'rush';
  else id = q === 'kick' ? 'kick' : 'jab';
  const move = moves[id];
  if (f.stamina < move.cost) return;
  f.stamina -= move.cost;
  f.queue = null;
  f.attack = { move, age: 0, hit: new Set(), yaw: f.yaw };
  if (id === 'counter') f.open = 0;
}
// Closest approach in relative space, including motion of the defender.
export function swept(a, b, c, d, r) {
  const x = a.x - c.x,
    y = a.y - c.y,
    z = a.z - c.z;
  const u = b.x - d.x - x,
    v = b.y - d.y - y,
    w = b.z - d.z - z;
  const t = Math.max(0, Math.min(1, -(x * u + y * v + z * w) / (u * u + v * v + w * w || 1)));
  return (x + t * u) ** 2 + (y + t * v) ** 2 + (z + t * w) ** 2 <= r * r;
}
export function contact(f, d) {
  const a = f.attack;
  if (
    !a ||
    phase(a) !== 'Aktiv' ||
    a.hit.has(d.id) ||
    !d.hp ||
    d.dodge > 5 ||
    d.down ||
    (d.air && d.airHits >= 3)
  )
    return;
  const m = a.move;
  if (Math.hypot(f.x - d.x, f.z - d.z) > m.range || facing(f, d) < Math.cos((m.arc * Math.PI) / 360)) return;
  for (const s of f.shapes)
    if (s.limb === m.limb) {
      for (const b of d.shapes)
        if ((b.body || (d.guard && b.guard)) && swept(s.prev, s.now, b.prev, b.now, b.r + s.r)) {
          a.hit.add(d.id);
          return {
            f,
            d,
            m,
            point: s.now.clone().lerp(b.now, s.r / (s.r + b.r)),
            speed: s.prev.distanceTo(s.now) * HZ,
          };
        }
    }
}
function interrupt(f, frames) {
  f.attack = null;
  f.guard = false;
  f.stun = Math.max(f.stun, frames);
  f.combo = 0;
  f.queue = null;
}
export function resolve(hit, t) {
  const { f, d, m } = hit;
  const front = facing(d, f),
    guarding = d.guard && front > 0.25;
  const { angle, intensity, offset, height } = impact(hit, front);
  const scale = d.air ? [1, 0.82, 0.55, 0][Math.min(3, d.airHits)] : 1;
  const force = Math.min(4.6, m.damage * 0.044 * intensity * scale * (guarding ? 0.29 : 1));
  if (guarding && t <= d.parry) {
    interrupt(f, 19);
    impulse(f, angle + Math.PI, 0.38, -offset);
    d.open = t + 26;
    d.parry = -1;
    d.posture = Math.max(0, d.posture - 14);
    f.posture = Math.min(99, f.posture + 22);
    f.quiet = 50;
    return { type: 'Parering', force: 0.38, damage: 0, pressure: 22 };
  }
  const pressure =
    m.pressure * scale * (guarding ? 0.8 + 0.2 * intensity : intensity) * (1 + (100 - d.stamina) * 0.004);
  const before = d.posture;
  d.posture = Math.min(100, d.posture + pressure);
  d.quiet = 55;
  const broken = d.posture >= 100;
  if (guarding) d.stamina = Math.max(0, d.stamina - m.cost * 0.6);
  const damage = guarding ? 0 : Math.min(d.hp, Math.round(m.damage * scale));
  d.hp -= damage;
  f.damage += damage;
  let type = guarding ? 'Blok' : 'Træffer';
  if (damage) {
    f.hits++;
    f.combo++;
    f.until = t + 53;
    interrupt(d, Math.round((m.launch ? 23 : 10) * scale * (0.55 + 0.45 * intensity)));
    if (d.air || m.launch) {
      d.airHits++;
      d.launch =
        d.airHits >= 3 ? -2.8 : d.air ? 2.4 * scale : Math.min(6.7, m.launch * (0.9 + 0.1 * intensity));
    }
  }
  const topple = !guarding && !m.launch && !d.air && m.damage >= 20 && force > 1.83;
  if (broken || !d.hp || topple) {
    interrupt(d, broken ? 34 : 60);
    d.posture = 35;
    d.quiet = 75;
    if (!guarding || !d.hp) {
      d.down = 52;
      d.launch = 0;
      type = 'Fald';
    } else type = 'Guard break';
  }
  const applied = d.down ? Math.min(4.6, force * 1.9) : force;
  impulse(d, angle, applied, offset * (height - 0.6));
  return { type, damage, force: applied, pressure: Math.round(Math.min(100 - before, pressure)) };
}
export function advanceClock(clock, elapsed, step) {
  clock.acc += Math.max(0, Math.min(0.25, elapsed));
  while (clock.acc + 1e-9 >= 1 / HZ) {
    step();
    clock.acc -= 1 / HZ;
  }
}
