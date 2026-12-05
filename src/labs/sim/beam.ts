/** Poutre rectangulaire en flexion (Euler-Bernoulli, petites déformations, poids propre négligé). */
export const MATERIALS = [
  { name: "Acier S235", E: 210e9, fy: 235e6, rho: 7850 },
  { name: "Acier S355", E: 210e9, fy: 355e6, rho: 7850 },
  { name: "Aluminium 6061-T6", E: 69e9, fy: 240e6, rho: 2700 },
  { name: "Bois (chêne)", E: 12e9, fy: 40e6, rho: 700 },
] as const;

export const SUPPORTS = ["Sur deux appuis", "Console (encastrée)"] as const;
export const LOADS = ["Force au milieu (au bout pour la console)", "Charge répartie"] as const;

export interface BeamIn {
  /** Portée (m). */
  L: number;
  /** Largeur et hauteur de la section (m). */
  b: number;
  h: number;
  material: number;
  support: number;
  load: number;
  /** Force (N) ou charge répartie (N/m) selon `load`. */
  q: number;
}

export const inertia = (b: number, h: number) => (b * h ** 3) / 12;

export function analyse(p: BeamIn) {
  const mat = MATERIALS[p.material];
  const I = inertia(p.b, p.h);
  const EI = mat.E * I;
  const { L, q } = p;
  const cant = p.support === 1;
  const uniform = p.load === 1;
  const w = q;
  const moment = cant ? (uniform ? (w * L * L) / 2 : q * L) : uniform ? (w * L * L) / 8 : (q * L) / 4;
  const deflection = cant ? (uniform ? (w * L ** 4) / (8 * EI) : (q * L ** 3) / (3 * EI)) : uniform ? (5 * w * L ** 4) / (384 * EI) : (q * L ** 3) / (48 * EI);
  const stress = (moment * (p.h / 2)) / I;
  const reaction = cant ? (uniform ? w * L : q) : uniform ? (w * L) / 2 : q / 2;
  return { I, moment, deflection, stress, reaction, safety: mat.fy / stress, limit: L / (cant ? 125 : 250), yields: stress >= mat.fy };
}

/** Flèche (m, vers le bas) à l'abscisse x ∈ [0, L]. */
export function deflectionAt(p: BeamIn, x: number): number {
  const EI = MATERIALS[p.material].E * inertia(p.b, p.h);
  const { L, q } = p;
  const cant = p.support === 1;
  const uniform = p.load === 1;
  if (cant) return uniform ? (q * x * x * (6 * L * L - 4 * L * x + x * x)) / (24 * EI) : (q * x * x * (3 * L - x)) / (6 * EI);
  if (uniform) return (q * x * (L ** 3 - 2 * L * x * x + x ** 3)) / (24 * EI);
  const u = x <= L / 2 ? x : L - x; // symétrie
  return (q * u * (3 * L * L - 4 * u * u)) / (48 * EI);
}

/** Moment fléchissant (N·m) à l'abscisse x ∈ [0, L]. */
export function momentAt(p: BeamIn, x: number): number {
  const { L, q } = p;
  const cant = p.support === 1;
  const uniform = p.load === 1;
  if (cant) return uniform ? (q * (L - x) ** 2) / 2 : q * (L - x);
  if (uniform) return (q * x * (L - x)) / 2;
  return (q * (x <= L / 2 ? x : L - x)) / 2;
}
