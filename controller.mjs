// Preserve the stick's angle and apply the response curve to its radius.
export function stick(axes, start) {
  const x = axes?.[start],
    y = axes?.[start + 1];
  if (!Number.isFinite(x) || !Number.isFinite(y)) return [0, 0];
  const radius = Math.hypot(x, y);
  if (radius <= 0.12) return [0, 0];
  const scale = ((Math.min(1, radius) - 0.12) / 0.88) ** 1.25 / radius;
  return [x * scale, y * scale];
}

export function connectedPad(source) {
  try {
    return Array.from(source.getGamepads?.() ?? []).find((pad) => pad?.connected);
  } catch {
    // Embedded browsers may deny Gamepad API access. Keep keyboard and touch active.
    return undefined;
  }
}
