/** Calcul d'une grandeur dérivée avec ses incertitudes : propagation GUM, simulation de Monte-Carlo, part de chaque entrée. */
import { compile } from "./formula";
import { format, monteCarlo, mean, propagate, stdev, student95 } from "../labs/sim/metrology";

export interface Input { name: string; value: number; u: number }
export type Calcul =
  | { ok: false; error: string }
  | {
      ok: true;
      y: number;
      /** Incertitude-type (GUM) et élargie (k = 2). */
      u: number;
      U: number;
      mc: { mean: number; u: number; lo: number; hi: number };
      /** Part de chaque entrée dans la variance, en % (somme 100). */
      shares: { name: string; pct: number }[];
      /** Les deux méthodes s'accordent à 5 % près sur l'incertitude ? */
      agree: boolean;
      text: string;
    };

/** Moyenne et incertitude de type A (s/√n) d'une série de relevés ; une seule valeur donne u = 0. */
export function serie(values: readonly number[]): { n: number; value: number; s: number; u: number; k: number } {
  const n = values.length;
  return { n, value: mean(values), s: stdev(values), u: n < 2 ? 0 : stdev(values) / Math.sqrt(n), k: student95(n - 1) };
}

export function calcul(formula: string, inputs: readonly Input[], unit = ""): Calcul {
  const c = compile(formula);
  if (!c.ok) return c;
  const missing = c.vars.filter((v) => !inputs.some((i) => i.name === v));
  if (missing.length) return { ok: false, error: `Il manque la valeur de : ${missing.join(", ")}.` };
  const x = c.vars.map((v) => inputs.find((i) => i.name === v)!.value), u = c.vars.map((v) => inputs.find((i) => i.name === v)!.u);
  if (u.some((a) => a < 0 || !Number.isFinite(a)) || x.some((a) => !Number.isFinite(a))) return { ok: false, error: "Les valeurs et les incertitudes doivent être des nombres (incertitudes positives)." };
  const g = propagate(c.fn, x, u);
  if (!Number.isFinite(g.y)) return { ok: false, error: "Le résultat n'est pas un nombre (division par zéro, racine ou logarithme d'un nombre négatif ?)." };
  const mc = monteCarlo(c.fn, x, u, 20000, 1);
  const tot = g.parts.reduce((a, p) => a + p * p, 0);
  const shares = c.vars.map((name, i) => ({ name, pct: tot > 0 ? (g.parts[i] ** 2 / tot) * 100 : 0 }));
  const agree = g.u === 0 ? mc.u < 1e-12 : Math.abs(mc.u / g.u - 1) < 0.05;
  return { ok: true, y: g.y, u: g.u, U: 2 * g.u, mc, shares, agree, text: g.u > 0 ? `${format(g.y, 2 * g.u, unit)} (k = 2)` : `${String(Number(g.y.toPrecision(6))).replace(".", ",")}${unit ? ` ${unit}` : ""}` };
}
