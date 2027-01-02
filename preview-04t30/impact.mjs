// Gameplay impulses in m/s. Bound each contribution before combining them.
const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
export function impact({ f, d, m, point, speed = 6 }, front) {
  const bearing = Math.atan2(d.x - f.x, d.z - f.z);
  const x = Math.sin(bearing),
    z = Math.cos(bearing);
  const closing = ((f.m?.vx || 0) - (d.m?.vx || 0)) * x + ((f.m?.vz || 0) - (d.m?.vz || 0)) * z;
  const offset = clamp(((point.x - d.x) * z - (point.z - d.z) * x) * 3, -1, 1);
  const height = clamp(point.y - d.y, 0.2, 1.8);
  const angle = bearing - offset * 0.23;
  const intensity = clamp(
    (clamp(f.strength, 0.65, 1.5) *
      (1 + 0.065 * clamp(f.weaponKg, 0, 6) + 0.22 * clamp(f.chakraBoost, 0, 1)) *
      Math.sqrt(75 / clamp(d.mass, 45, 140)) *
      clamp(1 + 0.045 * closing + 0.015 * (speed - 6), 0.68, 1.4) *
      (1 + 0.12 * (height - 1.2) + 0.12 * Math.abs(offset) + 0.12 * (1 - front)) *
      (d.air ? 1.06 : d.sprinting && d.speed > 2 ? 1.14 : 1)) /
      Math.sqrt(clamp(d.grip, 0.55, 1.4)),
    0.48,
    2.1,
  );
  return { intensity, angle, offset, height };
}
export function impulse(d, angle, force, twist = 0) {
  d.kx += Math.sin(angle) * force;
  d.kz += Math.cos(angle) * force;
  const limit = Math.max(1, Math.hypot(d.kx, d.kz) / 5);
  d.kx /= limit;
  d.kz /= limit;
  d.reaction = { angle, twist, amount: Math.min(1, force * 0.49) };
}
export function boundaries(f) {
  const radius = Math.max(1, Math.hypot(f.x, f.z) / 5.35);
  f.x /= radius;
  f.z /= radius;
  // Padded back wall at -5.55. Reflect only the incoming component.
  if (f.z < -5.1) {
    f.z = -5.1;
    const speed = -f.kz;
    f.kz = Math.max(0, speed * 0.18);
    if (speed > 1.3) {
      f.reaction = { angle: 0, amount: Math.min(1, speed * 0.3), twist: 0 };
      f.stun = Math.max(f.stun, Math.round(speed * 5));
      f.impactEvent = { type: 'Vægtræf', force: speed, point: { x: f.x, y: f.y + 1, z: -5.48 } };
    }
  }
}
