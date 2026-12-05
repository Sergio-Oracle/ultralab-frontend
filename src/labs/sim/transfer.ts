/** Transfert de Hohmann entre deux orbites circulaires autour de la Terre, et équation de Tsiolkovsky. Unités : km, s, kg. */
export const MU = 398600.4418; // km³/s², paramètre gravitationnel de la Terre
export const R_EARTH = 6378.137; // km
export const G0 = 9.80665; // m/s²

export interface Hohmann {
  dv1: number; // km/s, au départ (met sur l'ellipse)
  dv2: number; // km/s, à l'arrivée (circularise)
  total: number;
  /** Durée du transfert (s) : demi-période de l'ellipse. */
  time: number;
  a: number; // demi-grand axe de l'ellipse (km)
  v1: number; // vitesse circulaire initiale (km/s)
  v2: number;
}

/** r1, r2 : rayons des orbites (km, du centre de la Terre). Valable aussi pour r2 < r1 (descente) : les Δv sont alors en valeur absolue. */
export function hohmann(r1: number, r2: number): Hohmann {
  const a = (r1 + r2) / 2;
  const v1 = Math.sqrt(MU / r1);
  const v2 = Math.sqrt(MU / r2);
  const dv1 = Math.abs(Math.sqrt(MU * (2 / r1 - 1 / a)) - v1);
  const dv2 = Math.abs(v2 - Math.sqrt(MU * (2 / r2 - 1 / a)));
  return { dv1, dv2, total: dv1 + dv2, time: Math.PI * Math.sqrt((a * a * a) / MU), a, v1, v2 };
}

/** Rapport de masses m0/mf nécessaire pour un Δv (km/s) avec une impulsion spécifique isp (s). */
export const massRatio = (dv: number, isp: number) => Math.exp((dv * 1000) / (isp * G0));

/** Masse d'ergols (kg) pour emporter une masse finale mf (kg, charge utile + structure). */
export const propellant = (dv: number, isp: number, mf: number) => mf * (massRatio(dv, isp) - 1);

export const orbitalPeriod = (r: number) => 2 * Math.PI * Math.sqrt((r * r * r) / MU);
