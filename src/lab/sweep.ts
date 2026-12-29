/** Balayage automatique : fait varier un réglage numérique de l'instrument actif et relève le cahier à chaque valeur. */
import type { ParamSpec } from "@/labs/kit";
import type { Source } from "./notebook";

export interface SweepTarget extends Source {
  params: readonly ParamSpec[];
  setParam(id: string, v: number): number;
}
export const MAX_SWEEP = 60;

/** Valeurs régulièrement espacées de `from` à `to`, ramenées au pas du réglage, sans doublon, dans l'intervalle du réglage. */
export function sweepValues(p: Pick<ParamSpec, "min" | "max" | "step">, from: number, to: number, n: number): number[] {
  const count = Math.max(2, Math.min(MAX_SWEEP, Math.floor(n)));
  const a = Math.min(p.max, Math.max(p.min, from)), b = Math.min(p.max, Math.max(p.min, to));
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const raw = a + ((b - a) * i) / (count - 1);
    const v = Math.min(p.max, Math.max(p.min, p.min + Math.round((raw - p.min) / p.step) * p.step));
    const r = Number(v.toFixed(10));
    if (!out.includes(r)) out.push(r);
  }
  return out;
}

/** Réglages que l'on peut balayer : tous, sauf les actions (« go… »). */
export const sweepable = (params: readonly ParamSpec[]) => params.filter((p) => !p.id.startsWith("go"));

/** Lance le balayage : règle, relève, puis remet le réglage comme il était. Renvoie le nombre de relevés. */
export function runSweep(eq: SweepTarget, id: string, values: readonly number[], record: (src: Source) => unknown): number {
  const before = eq.getParam(id);
  try {
    for (const v of values) {
      eq.setParam(id, v);
      record(eq);
    }
  } finally {
    eq.setParam(id, before);
  }
  return values.length;
}
