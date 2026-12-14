/** Pont radio point à point (classe airFiber) : zone de Fresnel, courbure terrestre, pluie, absorption de l'oxygène, débit. */
import { dishGain, fspl } from "./telecom";

export interface BridgeBand {
  name: string;
  fGHz: number;
  txDbm: number;
  bwMHz: number;
  maxMbps: number;
  /** Coefficients de pluie (ordre de grandeur UIT-R P.838) et absorption de l'oxygène (dB/km). */
  k: number;
  alpha: number;
  o2: number;
}
export const BRIDGE_BANDS: readonly BridgeBand[] = [
  { name: "5 GHz (sans licence)", fGHz: 5.5, txDbm: 27, bwMHz: 80, maxMbps: 1000, k: 0.0035, alpha: 1.3, o2: 0.01 },
  { name: "24 GHz", fGHz: 24, txDbm: 20, bwMHz: 100, maxMbps: 1400, k: 0.17, alpha: 1.07, o2: 0.1 },
  { name: "60 GHz", fGHz: 60, txDbm: 10, bwMHz: 2160, maxMbps: 3800, k: 0.8, alpha: 0.78, o2: 15 },
];

/** Rayon de la première zone de Fresnel (m) au milieu du trajet : d en km, f en GHz. */
export const fresnel1 = (dKm: number, fGHz: number): number => 8.66 * Math.sqrt(dKm / fGHz);

/** Bombement terrestre au milieu du trajet (m), rayon effectif 4/3. */
export const bulge = (dKm: number): number => (dKm * dKm) / 67.95;

/** Dégagement (m) au-dessus de l'obstacle du milieu : hauteur du mât − bombement − obstacle. */
export const clearance = (dKm: number, mastM: number, obstacleM: number): number => mastM - bulge(dKm) - obstacleM;

/** Perte par diffraction (dB) d'un obstacle en lame de couteau pour un dégagement h (m, positif = au-dessus de la ligne). */
export function diffraction(h: number, r1: number): number {
  const v = (-Math.SQRT2 * h) / r1;
  if (v <= -0.78) return 0;
  return Math.max(0, 6.9 + 20 * Math.log10(Math.sqrt((v - 0.1) ** 2 + 1) + v - 0.1));
}

export interface Bridge {
  gain: number;
  fspl: number;
  r1: number;
  clear: number;
  obstacle: number;
  rain: number;
  o2: number;
  rx: number;
  snr: number;
  mbps: number;
  fade: number; // marge d'évanouissement par rapport au seuil de la plus basse modulation
}

/** Débit : capacité de Shannon avec 4 dB d'écart d'implantation, plafonnée au débit du matériel ; coupée sous 5 dB de SNR. */
export function throughput(snrDb: number, bwMHz: number, maxMbps: number): number {
  if (snrDb < 5) return 0;
  return Math.min(maxMbps, bwMHz * Math.log2(1 + Math.pow(10, (snrDb - 4) / 10)));
}

export function bridge(b: BridgeBand, dKm: number, dM: number, mastM: number, obstacleM: number, rainMmh: number): Bridge {
  const gain = dishGain(dM, b.fGHz * 1000, 0.6);
  const loss = fspl(dKm, b.fGHz * 1000);
  const r1 = fresnel1(dKm, b.fGHz);
  const clear = clearance(dKm, mastM, obstacleM);
  const obstacle = diffraction(clear, r1);
  const d0 = 35 * Math.exp(-0.015 * Math.min(100, rainMmh));
  const rain = b.k * Math.pow(Math.max(0, rainMmh), b.alpha) * (dKm / (1 + dKm / d0));
  const o2 = b.o2 * dKm;
  const rx = b.txDbm + 2 * gain - loss - obstacle - rain - o2;
  const noise = -174 + 10 * Math.log10(b.bwMHz * 1e6) + 7; // facteur de bruit 7 dB
  const snr = rx - noise;
  return { gain, fspl: loss, r1, clear, obstacle, rain, o2, rx, snr, mbps: throughput(snr, b.bwMHz, b.maxMbps), fade: snr - 5 };
}
