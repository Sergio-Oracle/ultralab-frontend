/** PCR (réaction en chaîne par polymérase) : amplification d'un fragment d'ADN par cycles thermiques. */
export const PRIMER = "ATGCGTACGTTAGCCTAGGA"; // amorce de 20 nucléotides (fictive)

/** Température de fusion de l'amorce, règle de Wallace : 2·(A+T) + 4·(G+C). */
export function primerTm(seq: string): number {
  let tm = 0;
  for (const c of seq.toUpperCase()) tm += c === "G" || c === "C" ? 4 : 2;
  return tm;
}

/** Réactifs limitants : au-delà, la réaction sature (plateau). */
export const PLATEAU = 1e13;

export interface PcrIn {
  /** log10 du nombre initial de copies. */
  logN0: number;
  cycles: number;
  /** Efficacité par cycle (0–1) : fraction des copies dupliquée à chaque cycle. */
  efficiency: number;
  /** Longueur du fragment (paires de bases). */
  length: number;
  /** Température d'hybridation (°C). */
  anneal: number;
}

/** Efficacité réelle : nulle si l'hybridation est trop chaude (les amorces ne se fixent pas). */
export const effectiveEfficiency = (p: PcrIn) => (p.anneal > primerTm(PRIMER) ? 0 : p.efficiency);

/** Nombre de copies après chaque cycle (indice 0 = départ), avec saturation logistique. */
export function copies(p: PcrIn): number[] {
  const e = effectiveEfficiency(p);
  const out = [Math.pow(10, p.logN0)];
  for (let n = 1; n <= p.cycles; n++) {
    const N = out[n - 1];
    out.push(N + e * N * Math.max(0, 1 - N / PLATEAU));
  }
  return out;
}

/** Durée d'un cycle (s) : 30 s dénaturation (95 °C) + 30 s hybridation + élongation à 72 °C (1 min par kb, au moins 15 s). */
export const cycleSeconds = (p: PcrIn) => 30 + 30 + Math.max(15, (p.length / 1000) * 60);

/** Premier cycle où le nombre de copies dépasse le seuil de détection (Ct) ; null si jamais. */
export function threshold(c: number[], level = 1e9): number | null {
  const i = c.findIndex((x) => x >= level);
  return i < 0 ? null : i;
}

/** Cycle (fractionnaire, interpolé en log) où le seuil est franchi : c'est le « Ct » mesuré en PCR quantitative. */
export function ctFraction(c: number[], level = 1e9): number | null {
  const i = c.findIndex((x) => x >= level);
  if (i < 0) return null;
  if (i === 0) return 0;
  const a = Math.log(c[i - 1]);
  const b = Math.log(c[i]);
  return i - 1 + (Math.log(level) - a) / (b - a);
}
