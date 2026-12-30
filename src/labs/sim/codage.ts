/**
 * Codage de canal (vague E9) : transmission BPSK sur un canal à bruit blanc gaussien, décision dure, avec et sans code correcteur.
 * Codes : sans codage, répétition ×3 et ×5 (vote majoritaire), Hamming (7,4) (correction d'une erreur par le syndrome).
 * Hypothèse classique : à Eb/N0 donné (énergie par bit D'INFORMATION), un code de rendement R = k/n transmet des symboles
 * qui ont chacun l'énergie R·Eb ; la probabilité d'erreur d'un bit du canal est p = Q(√(2·R·Eb/N0)).
 * Le taux d'erreur après décodage est calculé EXACTEMENT (somme binomiale, énumération des 128 motifs d'erreur de Hamming)
 * et mesuré par une simulation (mot nul émis : le code est linéaire et le canal symétrique, c'est la pratique usuelle).
 */
import { rng } from "./metrology";

export interface Code { id: string; name: string; n: number; k: number }
export const CODES: readonly Code[] = [
  { id: "aucun", name: "Sans codage", n: 1, k: 1 },
  { id: "rep3", name: "Répétition ×3", n: 3, k: 1 },
  { id: "rep5", name: "Répétition ×5", n: 5, k: 1 },
  { id: "ham74", name: "Hamming (7,4)", n: 7, k: 4 },
];
export const VOLUMES = [1000, 10000, 100000, 1000000] as const;

/** Fonction d'erreur complémentaire (précision relative meilleure que 1,2·10⁻⁷). */
export function erfc(x: number): number {
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}
export const Q = (x: number) => 0.5 * erfc(x / Math.SQRT2);
/** Probabilité d'erreur d'un bit du canal, pour Eb/N0 en dB. */
export const pCanal = (c: Code, ebn0dB: number) => Q(Math.sqrt(2 * (c.k / c.n) * 10 ** (ebn0dB / 10)));

const binom = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const pop = (x: number) => { let c = 0; for (; x; x &= x - 1) c++; return c; };

/** Hamming (7,4) : positions 1 à 7, bits de parité en 1, 2 et 4, bits d'information en 3, 5, 6, 7. Le mot est un entier à 7 bits : bit (i−1) = position i. */
export const POS_INFO = [3, 5, 6, 7] as const;
export const POS_PARITE = [1, 2, 4] as const;
export const bit = (w: number, pos: number) => (w >> (pos - 1)) & 1;
/** Syndrome : somme (xor) des positions où le mot reçu vaut 1 ; 0 si le mot est un mot de code, sinon la position de l'erreur unique. */
export const syndrome = (w: number) => { let s = 0; for (let p = 1; p <= 7; p++) if (bit(w, p)) s ^= p; return s; };
/** Mot de code pour un quartet d'information (0 à 15), bits d'information d3, d5, d6, d7 = bits 3, 2, 1, 0 du quartet. */
export function coderHamming(quartet: number): number {
  let w = 0;
  POS_INFO.forEach((p, i) => { if ((quartet >> (3 - i)) & 1) w |= 1 << (p - 1); });
  const s = syndrome(w);
  for (const p of POS_PARITE) if (s & p) w |= 1 << (p - 1);
  return w;
}
export const decoderHamming = (w: number) => {
  const s = syndrome(w);
  const c = s ? w ^ (1 << (s - 1)) : w;
  return { corrige: c, syndrome: s, quartet: POS_INFO.reduce((q, p, i) => q | (bit(c, p) << (3 - i)), 0) };
};

/** Taux d'erreur exact sur les bits d'information après décodage, pour une probabilité d'erreur p du canal. */
export function berExact(c: Code, p: number): number {
  if (c.id === "aucun") return p;
  if (c.id === "ham74") {
    let ber = 0;
    for (let e = 0; e < 128; e++) {
      const w = pop(e);
      const prob = p ** w * (1 - p) ** (7 - w);
      const { corrige } = decoderHamming(e); // motif d'erreur résiduel (mot nul émis)
      ber += (prob * POS_INFO.filter((pp) => bit(corrige, pp)).length) / 4;
    }
    return ber;
  }
  let s = 0;
  for (let j = (c.n + 1) / 2; j <= c.n; j++) s += binom(c.n, j) * p ** j * (1 - p) ** (c.n - j);
  return s;
}
export const berTheorique = (c: Code, ebn0dB: number) => berExact(c, pCanal(c, ebn0dB));

export interface ResultatSim {
  bitsInfo: number;
  erreursInfo: number;
  bitsCanal: number;
  erreursCanal: number;
  blocs: number;
  blocsFaux: number;
}
/** Simulation de Monte-Carlo : `volume` bits d'information (arrondis à un nombre entier de blocs). */
export function simuler(c: Code, ebn0dB: number, volume: number, graine: number): ResultatSim {
  const rand = rng(77 + graine * 104729 + c.n);
  const p = pCanal(c, ebn0dB);
  const blocs = Math.max(1, Math.floor(volume / c.k));
  let erreursInfo = 0, erreursCanal = 0, blocsFaux = 0;
  for (let b = 0; b < blocs; b++) {
    let e = 0, w = 0;
    for (let i = 0; i < c.n; i++) if (rand() < p) { e |= 1 << i; w++; }
    erreursCanal += w;
    let faux = 0;
    if (c.id === "aucun") faux = w;
    else if (c.id === "ham74") faux = POS_INFO.filter((pp) => bit(decoderHamming(e).corrige, pp)).length;
    else faux = w > c.n / 2 ? 1 : 0;
    erreursInfo += faux;
    if (faux) blocsFaux++;
  }
  return { bitsInfo: blocs * c.k, erreursInfo, bitsCanal: blocs * c.n, erreursCanal, blocs, blocsFaux };
}

/** Démonstration à la main de Hamming (7,4) : un quartet, une injection d'erreurs (0 : aucune ; 1 à 7 : une erreur ; 8 : deux erreurs en 2 et 6). */
export const ERREURS_DEMO = ["Aucune erreur", "Erreur en position 1", "Erreur en position 2", "Erreur en position 3", "Erreur en position 4", "Erreur en position 5", "Erreur en position 6", "Erreur en position 7", "Deux erreurs (positions 2 et 6)"] as const;
export function demo(quartet: number, err: number) {
  const emis = coderHamming(quartet);
  const motif = err === 0 ? 0 : err === 8 ? (1 << 1) | (1 << 5) : 1 << (err - 1);
  const recu = emis ^ motif;
  const d = decoderHamming(recu);
  return { emis, recu, syndrome: d.syndrome, corrige: d.corrige, decode: d.quartet, juste: d.quartet === quartet };
}
export const binaire = (w: number, n: number) => Array.from({ length: n }, (_, i) => (w >> i) & 1).join("");
