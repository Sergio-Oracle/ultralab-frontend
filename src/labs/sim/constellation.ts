/**
 * Constellation de Walker (vague E12) : T = P·S satellites sur P plans circulaires de même inclinaison, S satellites par plan, déphasage F entre plans voisins
 * (la phase du satellite s du plan p est 2π(s/S + F·p/T)). Couverture à partir de l'empreinte d'un satellite (angle de visibilité minimal ε au sol) sur une grille de
 * 5° en latitude et 10° en longitude pondérée par l'aire, moyennée sur quatre instants répartis sur l'intervalle entre deux satellites d'un même plan.
 * Hors modèle : précession des plans, orbites excentriques, obstacles du relief, dimensionnement des liaisons.
 */
import { MU, OMEGA_T, R_T, lambdaEmpreinte } from "./couverture";
export interface ConstSetup { P: number; S: number; F: number; h: number; inc: number; eps: number }
export interface Couv {
  total: number;
  /** Part de la surface (pondérée par l'aire) vue par au moins 1, 2, 4 satellites. */
  c1: number;
  c2: number;
  c4: number;
  moyenne: number;
  /** Part de couverture ≥ 1 par bandes de latitude de 5° (de −87,5° à 87,5°). */
  parLat: { lat: number; c1: number }[];
  lambda: number;
  /** Part de la surface vue par un seul satellite. */
  unSeul: number;
  /** Couverture théorique maximale sans recouvrement : min(1, T × part d'un satellite). */
  maxTheorique: number;
  periode: number;
}
const rad = (d: number) => (d * Math.PI) / 180;
const LATS = Array.from({ length: 36 }, (_, i) => -87.5 + 5 * i);
const LONS = Array.from({ length: 36 }, (_, i) => 10 * i);
export function positions(s: ConstSetup, t: number): [number, number, number][] {
  const a = R_T + s.h, n = Math.sqrt(MU / (a * a * a)), i = rad(s.inc), T = s.P * s.S, out: [number, number, number][] = [];
  const th = OMEGA_T * t;
  for (let p = 0; p < s.P; p++) {
    const O = (2 * Math.PI * p) / s.P;
    for (let k = 0; k < s.S; k++) {
      const u = 2 * Math.PI * (k / s.S + ((s.F % Math.max(1, s.P)) * p) / T) + n * t;
      const X = Math.cos(O) * Math.cos(u) - Math.sin(O) * Math.cos(i) * Math.sin(u), Y = Math.sin(O) * Math.cos(u) + Math.cos(O) * Math.cos(i) * Math.sin(u), Z = Math.sin(i) * Math.sin(u);
      out.push([X * Math.cos(th) + Y * Math.sin(th), -X * Math.sin(th) + Y * Math.cos(th), Z]);
    }
  }
  return out;
}
export function couverture(s: ConstSetup): Couv {
  const lam = lambdaEmpreinte(s.h, s.eps), cl = Math.cos(rad(lam)), T = s.P * s.S;
  const per = 2 * Math.PI * Math.sqrt(((R_T + s.h) ** 3) / MU);
  const obs = LATS.flatMap((la) => LONS.map((lo) => ({ la, x: Math.cos(rad(la)) * Math.cos(rad(lo)), y: Math.cos(rad(la)) * Math.sin(rad(lo)), z: Math.sin(rad(la)) })));
  let W = 0, w1 = 0, w2 = 0, w4 = 0, wm = 0;
  const lat1 = new Map<number, [number, number]>();
  const N = 4;
  for (let k = 0; k < N; k++) {
    const sats = positions(s, (k * per) / (s.S * N));
    for (const o of obs) {
      let c = 0;
      for (const p of sats) if (o.x * p[0] + o.y * p[1] + o.z * p[2] >= cl) c++;
      const w = Math.cos(rad(o.la));
      W += w; wm += w * c;
      if (c >= 1) w1 += w;
      if (c >= 2) w2 += w;
      if (c >= 4) w4 += w;
      const e = lat1.get(o.la) ?? [0, 0];
      lat1.set(o.la, [e[0] + (c >= 1 ? 1 : 0), e[1] + 1]);
    }
  }
  const un = (1 - cl) / 2;
  return { total: T, c1: w1 / W, c2: w2 / W, c4: w4 / W, moyenne: wm / W, parLat: LATS.map((lat) => ({ lat, c1: lat1.get(lat)![0] / lat1.get(lat)![1] })), lambda: lam, unSeul: un, maxTheorique: Math.min(1, T * un), periode: per };
}
/** Photographie à l'instant 0 : nombre de satellites visibles pour chaque case de la grille et positions sous-satellite (latitude, longitude en degrés). */
export function instantane(s: ConstSetup) {
  const cl = Math.cos(rad(lambdaEmpreinte(s.h, s.eps))), sats = positions(s, 0);
  const n = LATS.map((la) => LONS.map((lo) => {
    const x = Math.cos(rad(la)) * Math.cos(rad(lo)), y = Math.cos(rad(la)) * Math.sin(rad(lo)), z = Math.sin(rad(la));
    let c = 0;
    for (const p of sats) if (x * p[0] + y * p[1] + z * p[2] >= cl) c++;
    return c;
  }));
  return { lats: LATS, lons: LONS, n, sats: sats.map((p): [number, number] => [(Math.asin(p[2]) * 180) / Math.PI, (Math.atan2(p[1], p[0]) * 180) / Math.PI]) };
}
