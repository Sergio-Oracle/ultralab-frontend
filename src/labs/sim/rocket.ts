/** Fusée à plusieurs étages en montée verticale : poussée, pesanteur, traînée de l'air. */
export interface Stage {
  dry: number; // masse à vide (kg)
  fuel: number; // ergols (kg)
  isp: number; // impulsion spécifique (s)
  thrust: number; // poussée (N)
}
export const G0 = 9.80665;
export interface Flight {
  t: number[];
  alt: number[];
  vel: number[];
  maxAlt: number;
  maxVel: number;
  maxQ: number; // pression dynamique maximale (Pa)
  burnout: number[]; // instants de fin de combustion de chaque étage
}
/** Tsiolkovsky : Δv de la fusée dans le vide, sans pesanteur. */
export function deltaV(stages: Stage[], payload: number): number {
  let dv = 0;
  for (let i = 0; i < stages.length; i++) {
    const above = stages.slice(i + 1).reduce((s, x) => s + x.dry + x.fuel, 0) + payload;
    const m0 = stages[i].dry + stages[i].fuel + above;
    dv += stages[i].isp * G0 * Math.log(m0 / (m0 - stages[i].fuel));
  }
  return dv;
}
export function fly(stages: Stage[], payload: number, opts: { drag?: boolean; gravity?: boolean; cdA?: number; T?: number; dt?: number } = {}): Flight {
  const { drag = true, gravity = true, cdA = 1.0, T = 600, dt = 0.05 } = opts;
  const t: number[] = [];
  const alt: number[] = [];
  const vel: number[] = [];
  const burnout: number[] = [];
  let h = 0, v = 0, time = 0, idx = 0, fuelLeft = stages[0]?.fuel ?? 0, maxQ = 0;
  const massNow = () => stages.slice(idx).reduce((s, x, k) => s + x.dry + (k === 0 ? fuelLeft : x.fuel), 0) + payload;
  while (time < T) {
    let thrust = 0;
    let mdot = 0;
    if (idx < stages.length && fuelLeft > 0) {
      thrust = stages[idx].thrust;
      mdot = thrust / (stages[idx].isp * G0);
    }
    const m = massNow();
    const g = gravity ? G0 * (6371e3 / (6371e3 + h)) ** 2 : 0;
    const rho = drag ? 1.225 * Math.exp(-h / 8500) : 0;
    const q = 0.5 * rho * v * v;
    maxQ = Math.max(maxQ, q);
    const a = (thrust - Math.sign(v) * q * cdA) / m - g;
    v += a * dt;
    h += v * dt;
    if (h < 0) { h = 0; v = Math.max(0, v); if (time > 1 && thrust === 0) break; }
    fuelLeft -= mdot * dt;
    if (idx < stages.length && fuelLeft <= 0) {
      burnout.push(time);
      idx++; // largage de l'étage vide
      fuelLeft = stages[idx]?.fuel ?? 0;
    }
    time += dt;
    if (Math.round(time / dt) % 10 === 0) { t.push(time); alt.push(h); vel.push(v); }
    if (v < 0 && thrust === 0 && h <= 0) break;
    if (idx >= stages.length && v < -1 && h < 1) break;
  }
  return { t, alt, vel, maxAlt: Math.max(0, ...alt), maxVel: Math.max(0, ...vel), maxQ, burnout };
}
