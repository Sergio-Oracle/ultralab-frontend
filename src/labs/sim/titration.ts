/** Dosage acide-base à 25 °C : un acide (fort ou faible) dosé par la soude. pH exact par bilan de charges, sans approximation. */
export const KW = 1e-14;

export const ACIDS = [
  { name: "HCl (acide fort)", pKa: null },
  { name: "Acide formique (pKa 3,75)", pKa: 3.75 },
  { name: "Acide éthanoïque (pKa 4,76)", pKa: 4.76 },
  { name: "Acide cyanhydrique (pKa 9,21)", pKa: 9.21 },
] as const;

export const INDICATORS = [
  { name: "Hélianthine", lo: 3.1, hi: 4.4 },
  { name: "Bleu de bromothymol", lo: 6.0, hi: 7.6 },
  { name: "Phénolphtaléine", lo: 8.2, hi: 10.0 },
] as const;

export interface Titration {
  acid: number;
  /** Concentration de l'acide (mol/L) et volume prélevé (mL). */
  ca: number;
  va: number;
  /** Concentration de la soude (mol/L). */
  cb: number;
}

/** pH après ajout de vb mL de soude. Équation : [H⁺] + [Na⁺] = [OH⁻] + [A⁻]. */
export function pH(t: Titration, vb: number): number {
  const tot = t.va + vb;
  const A = (t.ca * t.va) / tot;
  const Na = (t.cb * vb) / tot;
  const pKa = ACIDS[t.acid].pKa;
  const ka = pKa === null ? Infinity : Math.pow(10, -pKa);
  const anion = (h: number) => (ka === Infinity ? A : (A * ka) / (ka + h));
  const f = (ph: number) => {
    const h = Math.pow(10, -ph);
    return h + Na - KW / h - anion(h); // décroît quand le pH augmente
  };
  let lo = -2, hi = 16;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Volume équivalent théorique (mL) : n(acide) = n(base). */
export const equivalence = (t: Titration) => (t.ca * t.va) / t.cb;

/** Volume de soude (mL) auquel le pH atteint `target` (le pH croît avec le volume) ; null s'il n'est pas atteint avant `max`. */
export function volumeAt(t: Titration, target: number, max: number): number | null {
  if (pH(t, max) < target) return null;
  if (pH(t, 0) >= target) return 0;
  let lo = 0, hi = max;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (pH(t, mid) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Couleur (0xRRGGBB) de l'indicateur au pH donné : fondu entre sa teinte acide et sa teinte basique sur la zone de virage. */
export function indicatorColor(i: number, ph: number): number {
  const ind = INDICATORS[i];
  const s = Math.min(1, Math.max(0, (ph - ind.lo) / (ind.hi - ind.lo)));
  const acid = [[0xe8, 0x4a, 0x3a], [0xe6, 0xc8, 0x3a], [0xe6, 0xf1, 0xf8]][i];
  const base = [[0xe6, 0xc8, 0x3a], [0x4d, 0x7a, 0xff], [0xe0, 0x3a, 0x9a]][i];
  const c = acid.map((a, k) => Math.round(a + (base[k] - a) * s));
  return (c[0] << 16) | (c[1] << 8) | c[2];
}
