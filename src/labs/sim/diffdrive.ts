/** Robot mobile à deux roues motrices indépendantes. */
export interface Pose { x: number; y: number; th: number }
export function step(p: Pose, vl: number, vr: number, track: number, dt: number): Pose {
  const v = (vl + vr) / 2;
  const w = (vr - vl) / track;
  if (Math.abs(w) < 1e-9) return { x: p.x + v * Math.cos(p.th) * dt, y: p.y + v * Math.sin(p.th) * dt, th: p.th };
  const R = v / w;
  const th2 = p.th + w * dt;
  return { x: p.x + R * (Math.sin(th2) - Math.sin(p.th)), y: p.y - R * (Math.cos(th2) - Math.cos(p.th)), th: th2 };
}
export interface Disc { x: number; y: number; r: number }
/** Distance mesurée par un capteur à ultrasons (portée maxi) depuis la pose, vers l'avant, sur des obstacles circulaires et les murs d'une arène carrée de demi-côté `half`. */
export function ultrasound(p: Pose, discs: readonly Disc[], half: number, range: number): number {
  let best = range;
  const dx = Math.cos(p.th);
  const dy = Math.sin(p.th);
  for (const d of discs) {
    const ox = p.x - d.x;
    const oy = p.y - d.y;
    const b = ox * dx + oy * dy;
    const c = ox * ox + oy * oy - d.r * d.r;
    const disc = b * b - c;
    if (disc >= 0) {
      const t = -b - Math.sqrt(disc);
      if (t > 0) best = Math.min(best, t);
    }
  }
  for (const [o, dd, lim] of [[p.x, dx, half], [p.x, dx, -half], [p.y, dy, half], [p.y, dy, -half]] as const) {
    if (Math.abs(dd) > 1e-9) {
      const t = (lim - o) / dd;
      if (t > 0) best = Math.min(best, t);
    }
  }
  return best;
}
