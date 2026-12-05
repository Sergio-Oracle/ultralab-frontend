/** Mécanique orbitale autour du Soleil : unités UA, années, km/s. */
export const V_EARTH = 29.78; // km/s, vitesse circulaire à 1 UA

/** Troisième loi de Kepler : T² = a³ (T en années, a en UA). */
export const period = (a: number) => Math.pow(a, 1.5);

/** Résout l'équation de Kepler E − e·sin E = M (M en radians) par la méthode de Newton. */
export function solveKepler(M: number, e: number): number {
  const m = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let E = e < 0.8 ? m : Math.PI;
  for (let i = 0; i < 40; i++) {
    const d = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

export interface OrbitPoint {
  x: number; // UA, dans le plan de l'orbite, Soleil au foyer
  y: number;
  r: number; // distance au Soleil
  v: number; // km/s
}

/** Position et vitesse à l'instant t (années depuis le passage au périhélie). */
export function orbitAt(a: number, e: number, t: number): OrbitPoint {
  const E = solveKepler((2 * Math.PI * t) / period(a), e);
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const r = a * (1 - e * Math.cos(E));
  return { x, y, r, v: V_EARTH * Math.sqrt(2 / r - 1 / a) }; // équation de la vis-viva
}

export const perihelion = (a: number, e: number) => a * (1 - e);
export const aphelion = (a: number, e: number) => a * (1 + e);
