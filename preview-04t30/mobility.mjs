const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const tau = 2 * Math.PI;
export const course = [
  { x: -4, z: -3, w: 3, d: 0.42, h: 0.74, type: 'rail' },
  { x: 5, z: -4, w: 5, d: 0.5, h: 2.6, type: 'wall' },
  { x: 7, z: -6, w: 2.6, d: 0.95, h: 2.2, type: 'branch' },
  { x: 4, z: -7, w: 2, d: 0.95, h: 2.6, type: 'branch' },
];
export function hill(x, z) {
  const r = Math.hypot((x + 5) / 3, (z - 4) / 2.8);
  return r < 1 ? 0.48 * (1 + Math.cos(Math.PI * r)) : 0;
}
const inside = (o, x, z, p = 0) => Math.abs(x - o.x) < o.w / 2 + p && Math.abs(z - o.z) < o.d / 2 + p;
export function floor(x, z, y, water) {
  let h = hill(x, z);
  if (water && Math.hypot(x - 12, z - 4) < 3.4) h = 0.05;
  for (const o of course) if (y >= o.h - 0.06 && inside(o, x, z, 0.08)) h = Math.max(h, o.h);
  return h;
}
export function createMotion() {
  return {
    vx: 0,
    vz: 0,
    vy: 0,
    phase: 0,
    air: false,
    extra: true,
    landing: 0,
    impact: 0,
    fatigue: 0,
    energy: 100,
    action: '',
    remaining: 0,
    cool: 0,
    detach: 0,
    previous: {},
    side: 0,
    forward: 1,
    turn: 0,
    roll: 0,
    climb: 0,
  };
}
// Input is a world-space vector of length <= 1. Actions change velocity,
// never teleport to a target. Split long frames to keep thin rails solid.
export function advance(m, p, input, obstacles, dt) {
  const pressed = (k) => input[k] && !m.previous[k];
  const { x, z, sprint, jog, focus, chakra } = input;
  const mag = Math.hypot(x, z),
    pace = sprint ? 7 : jog ? 3.5 : 1.55;
  const mass = clamp(input.mass ?? 1, 0.75, 1.5);
  const wall = course.find((o) => o.type === 'wall' && inside(o, p.x, p.z, 0.46) && p.y < o.h);
  const tree = obstacles.find(
    (o) => !o.branch && Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.53 && p.y < (o.h ?? 4),
  );
  const contact = wall || tree;
  m.wallSide = wall ? Math.sign((p.z - wall.z) * x) : 0;
  if (pressed('evade') && !m.air && !m.cool) {
    m.action = mag > 0.2 && sprint ? 'roll' : 'dodge';
    m.remaining = m.action === 'roll' ? 0.56 : 0.26;
    m.cool = 0.78;
  } else if (pressed('dash') && m.energy >= 20 && !m.cool) {
    m.energy -= 20;
    m.action = 'dash';
    m.remaining = 0.22;
    m.cool = 0.52;
  }
  if (pressed('jump') && (!m.roll || m.roll < 0.14 || m.roll > 0.86)) {
    if (m.air && contact && !m.detach) {
      const dx = wall ? 0 : p.x - tree.x,
        dz = p.z - contact.z,
        r = Math.hypot(dx, dz) || 1;
      m.vx = (dx / r) * 5;
      m.vz = (dz / r) * 5;
      m.vy = 5.6;
      m.detach = 0.3;
    } else if (!m.air || m.extra) {
      // Match the take-off velocity to the near edge of a higher branch.
      // The assist is a single impulse; steering remains live in the air.
      if (
        !m.air &&
        jog &&
        mag > 0.8 &&
        course.some((o) => o.type === 'branch' && inside(o, p.x, p.z, 0.08))
      ) {
        for (const o of course) {
          const dx = o.x - p.x,
            dz = o.z - p.z,
            d = Math.hypot(dx, dz),
            rise = o.h - p.y;
          if (o.type !== 'branch' || d < 1 || d > 4 || rise > 1 || (x * dx + z * dz) / d < 0.94) continue;
          const duration = (5 + Math.sqrt(25 - 24 * rise)) / 12;
          const impulse = clamp((d - 0.58) / duration, 0, pace);
          m.vx = (impulse * dx) / d;
          m.vz = (impulse * dz) / d;
          break;
        }
      }
      if (m.air) m.extra = false;
      m.vy = m.air ? 4.6 : 5;
      m.air = true;
      m.action = '';
      m.remaining = 0;
    }
  }
  m.previous = { ...input };
  const n = Math.max(1, Math.ceil(dt * 120)),
    h = dt / n;
  const forwardX = Math.sin(p.yaw),
    forwardZ = Math.cos(p.yaw);
  const startX = p.x,
    startZ = p.z;
  for (let i = 0; i < n; i++) {
    m.detach = Math.max(0, m.detach - h);
    m.cool = Math.max(0, m.cool - h);
    m.remaining = Math.max(0, m.remaining - h);
    if (!m.remaining) m.action = '';
    m.roll = m.action === 'roll' ? 1 - m.remaining / 0.56 : 0;
    if (m.energy < 0.15) m.depleted = true;
    if (m.energy >= 12) m.depleted = false;
    const water = chakra && !m.depleted && Math.hypot(p.x - 12, p.z - 4) < 3.4;
    m.water = water && !m.air;
    const slope = (hill(p.x + x * 0.1, p.z + z * 0.1) - hill(p.x, p.z)) * 10;
    m.slope = (hill(p.x + forwardX * 0.1, p.z + forwardZ * 0.1) - hill(p.x, p.z)) * 10;
    m.crossSlope = (hill(p.x + forwardZ * 0.1, p.z - forwardX * 0.1) - hill(p.x, p.z)) * 10;
    const intensity = sprint && mag > 0.5;
    m.fatigue = clamp(m.fatigue + h * (intensity ? 0.038 * mass : -0.085), 0, 1);
    const effort = (1 - m.fatigue * 0.2) / mass;
    const boost = m.action === 'dash' ? 12 : m.action === 'roll' ? 5.2 : m.action === 'dodge' ? 6 : 0;
    const speed = boost || pace * (1 - 0.18 * slope);
    const rate = boost ? 32 : m.air ? (m.detach ? 1 : 4.2) : mag > 0.05 ? (sprint ? 7 : 10) : 12;
    const blend = 1 - Math.exp(-h * rate * effort * (water ? 0.83 : 1));
    m.vx += ((boost && !mag ? forwardX : x) * speed - m.vx) * blend;
    m.vz += ((boost && !mag ? forwardZ : z) * speed - m.vz) * blend;
    let nx = clamp(p.x + m.vx * h, -45, 45),
      nz = clamp(p.z + m.vz * h, -45, 45);
    const rail = course[0];
    if (
      !m.air &&
      sprint &&
      inside(rail, nx, nz, 1.85) &&
      Math.abs(nx - rail.x) < rail.w / 2 + 0.1 &&
      z * (rail.z - p.z) > 0.1 &&
      p.y < rail.h - 0.06
    ) {
      m.air = true;
      m.vy = 4.8;
      m.action = 'vault';
      m.remaining = 0.5;
    }
    const solid = (a, b) =>
      obstacles.some((o) => (!o.branch || p.y < o.h) && Math.hypot(a - o.x, b - o.z) < o.r + 0.35) ||
      course.some((o) => o.type !== 'branch' && p.y < o.h - 0.06 && inside(o, a, b, 0.3));
    if (!solid(nx, p.z)) p.x = nx;
    else m.vx = 0;
    if (!solid(p.x, nz)) p.z = nz;
    else m.vz = 0;
    const climbing =
      contact &&
      !m.detach &&
      chakra &&
      !m.depleted &&
      mag > 0.1 &&
      (wall ? z * Math.sign(p.z - wall.z) < 0.1 : (tree.x - p.x) * x + (tree.z - p.z) * z > 0);
    m.along = !!(climbing && wall && Math.abs(x) > 0.75);
    m.climb = climbing ? (sprint ? 1 : 0.5) : 0;
    m.energy = clamp(m.energy + h * (climbing ? -14 : water ? -5 : boost ? 0 : 8), 0, 100);
    if (climbing) {
      m.vy = sprint ? 4.3 : 1.55;
      m.air = true;
      if (wall && Math.abs(x) > 0.75) m.vy = p.y < 0.85 ? 3 : 0;
    }
    const ground = floor(p.x, p.z, p.y, water);
    m.landing *= Math.exp(-h * 9);
    if (!m.air && p.y - ground > 0.09) m.air = true;
    if (m.air) {
      p.y += m.vy * h - 6 * h * h;
      m.vy -= 12 * h;
      if (p.y <= ground && m.vy <= 0) {
        m.impact = clamp((-m.vy * mass) / 5, 0.15, 2);
        m.landing = m.impact;
        m.air = false;
        m.extra = true;
        m.vy = 0;
      }
    }
    if (!m.air) p.y = ground;
  }
  const distance = Math.hypot(p.x - startX, p.z - startZ);
  m.speed = dt ? distance / dt : 0;
  const target = focus
    ? input.heading
    : m.climb && !m.along
      ? Math.atan2(x, z)
      : mag > 0.04 && m.speed > 0.05
        ? Math.atan2(m.vx, m.vz)
        : p.yaw;
  const angle = Math.atan2(Math.sin(target - p.yaw), Math.cos(target - p.yaw));
  const delta = angle * (1 - Math.exp(-dt * (focus ? 11 : 15)));
  p.yaw += delta;
  m.turn = focus && mag < 0.05 ? clamp(delta / Math.max(0.001, dt) / 4, -1, 1) : 0;
  const side = focus ? x * Math.cos(p.yaw) - z * Math.sin(p.yaw) : 0;
  const forward = focus ? x * Math.sin(p.yaw) + z * Math.cos(p.yaw) : 1;
  m.side += (side - m.side) * (1 - Math.exp(-dt * 13));
  m.forward += (forward - m.forward) * (1 - Math.exp(-dt * 13));
  const stride = clamp(input.height ?? 1, 0.8, 1.2);
  const cadence = (sprint ? 1.65 : jog ? 2.45 : 4.1) * (1 + 0.65854 * Math.abs(side));
  m.phase = (m.phase + (distance * cadence) / stride + Math.abs(m.turn) * dt * 8 + m.climb * dt * 9) % tau;
  m.gait = clamp(Math.max(m.speed / pace, Math.abs(m.turn) * 0.55, m.climb), 0, 1);
  m.jog = jog && !sprint;
  m.shinobi = sprint && chakra;
}
