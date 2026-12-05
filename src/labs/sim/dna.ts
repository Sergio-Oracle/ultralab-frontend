/** ADN double hélice (forme B). */
export const RISE_NM = 0.34; // montée par paire de bases
export const BP_PER_TURN = 10.5;
export const DIAMETER_NM = 2;
export const MASS_PER_BP = 650; // g/mol

export type Base = "A" | "T" | "G" | "C";
export const complement = (b: Base): Base => ({ A: "T", T: "A", G: "C", C: "G" })[b] as Base;

/** Générateur pseudo-aléatoire déterministe (mulberry32) : la même séquence à chaque ouverture. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Séquence de `n` paires avec exactement round(gc·n) paires G–C, placées de façon reproductible. */
export function sequence(n: number, gcPercent: number, seed = 42): Base[] {
  const gcCount = Math.round((n * Math.max(0, Math.min(100, gcPercent))) / 100);
  const rand = rng(seed);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const isGc = new Set(order.slice(0, gcCount));
  return Array.from({ length: n }, (_, i) => (isGc.has(i) ? (rand() < 0.5 ? "G" : "C") : rand() < 0.5 ? "A" : "T"));
}

export function stats(seq: readonly Base[]) {
  const gc = seq.filter((b) => b === "G" || b === "C").length;
  return {
    pairs: seq.length,
    lengthNm: seq.length * RISE_NM,
    turns: seq.length / BP_PER_TURN,
    gcPercent: seq.length ? (100 * gc) / seq.length : 0,
    massKDa: (seq.length * MASS_PER_BP) / 1000,
  };
}

/** Température de fusion approchée (°C) : règle de Wallace sous 14 paires, sinon formule empirique sur le taux de GC. */
export function meltingTemp(seq: readonly Base[]): number {
  const n = seq.length;
  const gc = seq.filter((b) => b === "G" || b === "C").length;
  if (n === 0) return 0;
  return n < 14 ? 2 * (n - gc) + 4 * gc : 64.9 + (41 * (gc - 16.4)) / n;
}
