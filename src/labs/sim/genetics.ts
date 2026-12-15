/** Génétique : croisement de Mendel, loi de Hardy-Weinberg, dérive génétique. */
export type Gamete = string;
export const gametes = (g: string): Gamete[] => {
  // génotype de deux gènes, ex. "AaBb" → AB, Ab, aB, ab ; un gène : "Aa" → A, a
  const genes = g.match(/../g) ?? [];
  let out: string[] = [""];
  for (const gene of genes) out = out.flatMap((p) => [p + gene[0], p + gene[1]]);
  return out;
};
/** Fréquences des génotypes de la descendance de deux parents (échiquier de Punnett). */
export function cross(p1: string, p2: string): Map<string, number> {
  const g1 = gametes(p1);
  const g2 = gametes(p2);
  const m = new Map<string, number>();
  for (const a of g1) for (const b of g2) {
    let child = "";
    for (let i = 0; i < a.length; i++) child += [a[i], b[i]].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)).join("");
    m.set(child, (m.get(child) ?? 0) + 1 / (g1.length * g2.length));
  }
  return m;
}
/** Fréquences phénotypiques avec dominance complète : une lettre majuscule présente = phénotype dominant. */
export function phenotypes(c: Map<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [g, f] of c) {
    let ph = "";
    for (let i = 0; i < g.length; i += 2) {
      const pair = g.slice(i, i + 2);
      ph += /[A-Z]/.test(pair) ? pair.toUpperCase()[0] : pair[0];
    }
    out.set(ph, (out.get(ph) ?? 0) + f);
  }
  return out;
}
export const hardyWeinberg = (p: number) => ({ AA: p * p, Aa: 2 * p * (1 - p), aa: (1 - p) * (1 - p) });

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Dérive génétique de Wright-Fisher : fréquence de l'allèle A sur `gens` générations dans une population de N individus diploïdes. */
export function drift(p0: number, N: number, gens: number, seed: number, s = 0): number[] {
  const r = rng(seed);
  const out = [p0];
  let p = p0;
  for (let g = 0; g < gens; g++) {
    const w = p * (1 + s);
    const pe = w / (w + (1 - p));
    let k = 0;
    for (let i = 0; i < 2 * N; i++) if (r() < pe) k++;
    p = k / (2 * N);
    out.push(p);
  }
  return out;
}
