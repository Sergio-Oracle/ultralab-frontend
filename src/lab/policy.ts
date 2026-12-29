/** Règles de la séance en cours, fixées par le devoir : en évaluation, l'étudiant relève ses mesures lui-même (pas de balayage automatique). */
import type { Mode } from "@/lib/classes";

let mode: Mode | null = null;
const subs = new Set<() => void>();
export const policy = {
  get: () => mode,
  set(m: Mode | null) {
    if (m === mode) return;
    mode = m;
    subs.forEach((f) => f());
  },
  subscribe(fn: () => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
  /** Le balayage automatique est permis sauf en évaluation. */
  autoSweep: () => mode !== "evaluation",
};
