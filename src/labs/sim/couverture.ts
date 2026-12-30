/**
 * Couverture d'un satellite (vague E12) : orbite képlérienne (deux corps, sans J2, sans traînée) autour d'une Terre sphérique de rayon 6371 km qui tourne
 * à 7,292 115·10⁻⁵ rad/s ; trace au sol, empreinte, élévation vue d'une ville, passages. Les orbites sont des orbites types : la précession du nœud due à
 * l'aplatissement de la Terre n'est pas modélisée (une orbite « héliosynchrone » n'est donc ici qu'une orbite polaire rétrograde de même altitude).
 */
import { solveKepler } from "./orbit";
export const R_T = 6371;
export const MU = 398600.4418;
export const OMEGA_T = 7.2921159e-5;
export interface Orbite { nom: string; a: number; e: number; i: number; omega: number; /** nœud ascendant (degrés), choisi pour placer le géostationnaire à 0° de longitude au départ */ raan: number }
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;
const T_SID = 86164.0905;
export const ORBITES: readonly Orbite[] = [
  { nom: "Basse orbite de 550 km, 53°", a: R_T + 550, e: 0, i: 53, omega: 0, raan: 0 },
  { nom: "Polaire de 800 km, 98,6°", a: R_T + 800, e: 0, i: 98.6, omega: 0, raan: 0 },
  { nom: "Orbite moyenne GPS de 20 200 km, 55°", a: R_T + 20200, e: 0, i: 55, omega: 0, raan: 0 },
  { nom: "Géostationnaire de 35 786 km", a: Math.cbrt((MU * T_SID * T_SID) / (4 * Math.PI * Math.PI)), e: 0, i: 0, omega: 0, raan: 0 },
  { nom: "Molniya, 12 h, 63,4°, e = 0,74", a: Math.cbrt((MU * (T_SID / 2) * (T_SID / 2)) / (4 * Math.PI * Math.PI)), e: 0.74, i: 63.4, omega: 270, raan: 0 },
];
export const VILLES = [
  { nom: "Dakar", lat: 14.7, lon: -17.4 },
  { nom: "Paris", lat: 48.9, lon: 2.4 },
  { nom: "Quito", lat: -0.2, lon: -78.5 },
  { nom: "Tromsø", lat: 69.7, lon: 18.9 },
  { nom: "Johannesburg", lat: -26.2, lon: 28.0 },
] as const;
export const periode = (o: Orbite) => 2 * Math.PI * Math.sqrt((o.a * o.a * o.a) / MU);
/** Demi-angle au centre (degrés) de l'empreinte d'un satellite d'altitude h pour une élévation minimale ε : λ = arccos(R cos ε / (R + h)) − ε. */
export const lambdaEmpreinte = (h: number, eps: number) => deg(Math.acos((R_T * Math.cos(rad(eps))) / (R_T + h)) - rad(eps));
/** Part de la surface de la Terre vue d'un seul satellite : (1 − cos λ) / 2. */
export const fractionSurface = (h: number, eps: number) => (1 - Math.cos(rad(lambdaEmpreinte(h, eps)))) / 2;
export interface Etat { lat: number; lon: number; alt: number; v: number; r: [number, number, number]; /** repère terrestre, km */ ecef: [number, number, number] }
/** Position à l'instant t (s depuis l'origine) : latitude, longitude (degrés), altitude (km), vitesse (km/s). */
export function etat(o: Orbite, t: number): Etat {
  const n = Math.sqrt(MU / (o.a * o.a * o.a)), E = solveKepler(n * t, o.e);
  const xp = o.a * (Math.cos(E) - o.e), yp = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E), r = o.a * (1 - o.e * Math.cos(E));
  const w = rad(o.omega), O = rad(o.raan), i = rad(o.i);
  const cx = xp * Math.cos(w) - yp * Math.sin(w), cy = xp * Math.sin(w) + yp * Math.cos(w);
  const X = cx * Math.cos(O) - cy * Math.cos(i) * Math.sin(O), Y = cx * Math.sin(O) + cy * Math.cos(i) * Math.cos(O), Z = cy * Math.sin(i);
  const th = OMEGA_T * t, ex = X * Math.cos(th) + Y * Math.sin(th), ey = -X * Math.sin(th) + Y * Math.cos(th);
  return { lat: deg(Math.asin(Z / r)), lon: deg(Math.atan2(ey, ex)), alt: r - R_T, v: Math.sqrt(MU * (2 / r - 1 / o.a)), r: [X, Y, Z], ecef: [ex, ey, Z] };
}
/** Élévation (degrés) du satellite vue d'un point de la surface. */
export function elevation(ecef: readonly [number, number, number], lat: number, lon: number): number {
  const la = rad(lat), lo = rad(lon), ox = Math.cos(la) * Math.cos(lo), oy = Math.cos(la) * Math.sin(lo), oz = Math.sin(la);
  const dx = ecef[0] - R_T * ox, dy = ecef[1] - R_T * oy, dz = ecef[2] - R_T * oz, d = Math.hypot(dx, dy, dz);
  return deg(Math.asin((dx * ox + dy * oy + dz * oz) / d));
}
export interface Passage { debut: number; fin: number; maxEl: number }
export interface Analyse {
  passages: Passage[];
  /** Fraction du temps pendant laquelle le satellite est visible (0 à 1). */
  visible: number;
  /** Plus longue durée sans satellite (s). */
  trou: number;
  plusLong: number;
  elMaxi: number;
}
/** Passages au-dessus d'une ville pendant `duree` heures, au pas de 30 s. */
export function analyser(o: Orbite, ville: number, eps: number, duree: number): Analyse {
  const v = VILLES[ville], dt = 30, N = Math.round((duree * 3600) / dt);
  const passages: Passage[] = [];
  let cur: Passage | null = null, vis = 0, elMaxi = -90;
  for (let k = 0; k <= N; k++) {
    const t = k * dt, el = elevation(etat(o, t).ecef, v.lat, v.lon);
    if (el > elMaxi) elMaxi = el;
    if (el >= eps) { vis++; if (!cur) cur = { debut: t, fin: t, maxEl: el }; else { cur.fin = t; cur.maxEl = Math.max(cur.maxEl, el); } }
    else if (cur) { passages.push(cur); cur = null; }
  }
  if (cur) passages.push(cur);
  let trou = 0, prev = 0;
  for (const p of passages) { trou = Math.max(trou, p.debut - prev); prev = p.fin; }
  trou = Math.max(trou, N * dt - prev);
  if (!passages.length) trou = N * dt;
  return { passages, visible: vis / (N + 1), trou, plusLong: Math.max(0, ...passages.map((p) => p.fin - p.debut)), elMaxi };
}
/** Points (latitude, longitude) du cercle d'empreinte autour d'un point sous-satellite, à `n` azimuts. */
export function cercle(lat: number, lon: number, lam: number, n = 72): [number, number][] {
  const la = rad(lat), lo = rad(lon), d = rad(lam), pts: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const az = (2 * Math.PI * k) / n, p = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(az));
    const l = lo + Math.atan2(Math.sin(az) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(p));
    pts.push([deg(p), ((deg(l) + 540) % 360) - 180]);
  }
  return pts;
}
