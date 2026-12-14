/** Terminal VSAT : pointage vers un satellite géostationnaire et bilan de liaison descendante. */
import { dishGain, beamwidth } from "./telecom";

const RE = 6378.137; // km
const RGEO = 42164; // rayon de l'orbite géostationnaire (km)
const K_DBW = -228.6; // constante de Boltzmann en dBW/K/Hz
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export interface Pointing {
  az: number; // degrés depuis le nord, vers l'est
  el: number;
  range: number; // km
}

/** Azimut, élévation et distance d'un satellite géostationnaire vu d'un point de latitude `lat` ; `dLon` = longitude du satellite − longitude du point. */
export function pointing(lat: number, dLon: number): Pointing {
  const φ = rad(lat);
  const Δ = rad(dLon);
  const s = [RE * Math.cos(φ), 0, RE * Math.sin(φ)]; // station (longitude 0)
  const p = [RGEO * Math.cos(Δ), RGEO * Math.sin(Δ), 0]; // satellite
  const r = [p[0] - s[0], p[1] - s[1], p[2] - s[2]];
  const E = r[1];
  const N = -Math.sin(φ) * r[0] + Math.cos(φ) * r[2];
  const U = Math.cos(φ) * r[0] + Math.sin(φ) * r[2];
  return { az: (deg(Math.atan2(E, N)) + 360) % 360, el: deg(Math.atan2(U, Math.hypot(E, N))), range: Math.hypot(r[0], r[1], r[2]) };
}

/** Angle (degrés) entre deux directions (azimut, élévation). */
export function sepAngle(az1: number, el1: number, az2: number, el2: number): number {
  const v = (az: number, el: number) => [Math.sin(rad(az)) * Math.cos(rad(el)), Math.cos(rad(az)) * Math.cos(rad(el)), Math.sin(rad(el))];
  const a = v(az1, el1);
  const b = v(az2, el2);
  return deg(Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))));
}

export interface Band {
  name: string;
  fGHz: number; // liaison descendante
  eirp: number; // dBW du satellite
  k: number; // coefficient de pluie (UIT-R P.838, ordre de grandeur)
  alpha: number;
}
export const BANDS: readonly Band[] = [
  { name: "Bande C (4 GHz)", fGHz: 3.95, eirp: 38, k: 0.0001, alpha: 1.6 },
  { name: "Bande Ku (11,7 GHz)", fGHz: 11.7, eirp: 51, k: 0.0239, alpha: 1.18 },
  { name: "Bande Ka (19,7 GHz)", fGHz: 19.7, eirp: 56, k: 0.09, alpha: 1.06 },
];

/** Modulations et codages DVB-S2 : Es/N0 requis (dB, canal gaussien idéal, valeurs de la norme EN 302 307) et bits utiles par symbole. */
export const MODCODS = [
  { name: "QPSK 1/2", esn0: 1.0, bps: 1.0 },
  { name: "QPSK 3/4", esn0: 4.03, bps: 1.5 },
  { name: "8PSK 2/3", esn0: 6.62, bps: 2.0 },
  { name: "8PSK 5/6", esn0: 9.35, bps: 2.5 },
  { name: "16APSK 3/4", esn0: 10.21, bps: 3.0 },
  { name: "16APSK 8/9", esn0: 12.89, bps: 3.56 },
] as const;

/** Affaiblissement par la pluie (dB) sur le trajet oblique : γ = k·R^α sur une hauteur de pluie de 4 km, simplifié. */
export function rainLoss(b: Band, rainMmh: number, elDeg: number): number {
  if (rainMmh <= 0 || elDeg <= 0) return 0;
  const gamma = b.k * Math.pow(rainMmh, b.alpha);
  return gamma * (4 / Math.sin(rad(Math.max(5, elDeg)))) * 0.8; // facteur de réduction 0,8
}

export interface Downlink {
  fspl: number;
  gain: number;
  gt: number;
  rain: number;
  miss: number; // perte de dépointage
  cn: number; // dB (bande = débit symbole)
  modcod: string | null;
  mbps: number;
  beam: number;
}

/** Liaison descendante : parabole de `dM` mètres, débit symbole `rsMbd`, dépointage en degrés. */
export function downlink(b: Band, rangeKm: number, elDeg: number, dM: number, rainMmh: number, missDeg: number, rsMbd = 27.5): Downlink {
  const fspl = 92.45 + 20 * Math.log10(b.fGHz) + 20 * Math.log10(rangeKm);
  const gain = dishGain(dM, b.fGHz * 1000, 0.6);
  const beam = beamwidth(dM, b.fGHz * 1000);
  const miss = Math.min(40, 12 * Math.pow(missDeg / beam, 2));
  const rain = rainLoss(b, rainMmh, elDeg);
  // température de bruit : ciel clair 100 K + LNB 60 K ; la pluie ajoute son propre bruit
  const att = Math.pow(10, rain / 10);
  const ts = 160 / att + 275 * (1 - 1 / att);
  const gt = gain - miss - 10 * Math.log10(ts);
  const cn0 = b.eirp - fspl - rain + gt - K_DBW;
  const cn = cn0 - 10 * Math.log10(rsMbd * 1e6);
  let best: (typeof MODCODS)[number] | null = null;
  for (const m of MODCODS) if (cn >= m.esn0 + 1) best = m; // 1 dB de marge d'implantation
  return { fspl, gain, gt, rain, miss, cn, modcod: best ? best.name : null, mbps: best ? best.bps * rsMbd : 0, beam };
}
