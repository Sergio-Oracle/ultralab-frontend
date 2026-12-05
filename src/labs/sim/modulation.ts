/** Modulation numérique (MDP-2/4, QAM-16/64) sur canal à bruit blanc gaussien : taux d'erreur théorique et simulation. */
export const SCHEMES = [
  { name: "BPSK", M: 2 },
  { name: "QPSK", M: 4 },
  { name: "16-QAM", M: 16 },
  { name: "64-QAM", M: 64 },
] as const;

/** Fonction d'erreur complémentaire (précision relative ≈ 1,2·10⁻⁷, Numerical Recipes). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}

/** Q(x) = P(N(0,1) > x). */
export const qfunc = (x: number) => 0.5 * erfc(x / Math.SQRT2);

export const dbToLin = (db: number) => Math.pow(10, db / 10);

/** Taux d'erreur par bit (codage de Gray), γ = Eb/N0 (rapport linéaire). Exact pour BPSK/QPSK, très bonne approximation pour les QAM. */
export function ber(M: number, ebn0: number): number {
  if (M === 2) return qfunc(Math.sqrt(2 * ebn0));
  const k = Math.log2(M);
  return ((4 / k) * (1 - 1 / Math.sqrt(M))) * qfunc(Math.sqrt(((3 * k) / (M - 1)) * ebn0));
}

/** Taux d'erreur par symbole (carré de QAM, ou BPSK). */
export function ser(M: number, ebn0: number): number {
  if (M === 2) return qfunc(Math.sqrt(2 * ebn0));
  const k = Math.log2(M);
  const p = 2 * (1 - 1 / Math.sqrt(M)) * qfunc(Math.sqrt(((3 * k) / (M - 1)) * ebn0));
  return 1 - (1 - p) ** 2;
}

export interface Pt {
  x: number;
  y: number;
}

/** Constellation normalisée à une énergie moyenne par symbole de 1. */
export function constellation(M: number): Pt[] {
  if (M === 2) return [{ x: -1, y: 0 }, { x: 1, y: 0 }];
  const side = Math.sqrt(M);
  const scale = Math.sqrt(3 / (2 * (M - 1)));
  const out: Pt[] = [];
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) out.push({ x: (2 * i - side + 1) * scale, y: (2 * j - side + 1) * scale });
  return out;
}

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Received {
  sent: Pt;
  got: Pt;
  wrong: boolean;
}

/** Envoie n symboles au hasard à travers un canal bruité (σ² = N0/2 par dimension, Es = 1) et décide au plus proche voisin. */
export function simulate(M: number, ebn0: number, n: number, seed: number): Received[] {
  const pts = constellation(M);
  const next = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  const esn0 = ebn0 * Math.log2(M);
  const sigma = Math.sqrt(1 / (2 * esn0)); // N0 = Es/(Es/N0) avec Es = 1 ; σ² = N0/2
  const dim = M === 2 ? 1 : 2; // BPSK : bruit utile sur l'axe réel seulement
  const out: Received[] = [];
  for (let i = 0; i < n; i++) {
    const sent = pts[Math.floor(next() * pts.length)];
    const got = { x: sent.x + sigma * gauss(), y: sent.y + (dim === 2 ? sigma * gauss() : 0) };
    let best = pts[0];
    let bd = Infinity;
    for (const p of pts) {
      const d = (p.x - got.x) ** 2 + (p.y - got.y) ** 2;
      if (d < bd) [bd, best] = [d, p];
    }
    out.push({ sent, got, wrong: best !== sent });
  }
  return out;
}

/** Limite de Shannon : Eb/N0 minimal (dB) pour transmettre η bit/s/Hz sans erreur, (2^η − 1)/η. */
export const shannonLimitDb = (eta: number) => 10 * Math.log10((Math.pow(2, eta) - 1) / eta);
