/**
 * Analyse du cahier de mesures : extraire des colonnes numériques des relevés, choisir une transformation,
 * ajuster une droite avec incertitudes et résidus. Calcul pur, testé ; l'affichage est dans components/lab/Analysis.tsx.
 */
import { linearFit, stdev, type Fit } from "../labs/sim/metrology";
import type { Entry } from "./notebook";

export interface Parsed { value: number; unit: string }
const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+" };

/**
 * Premier nombre d'un texte affiché par un instrument, si le texte COMMENCE par ce nombre : « 12,5 mV (…) » → 12,5 mV.
 * Comprend la virgule décimale, le signe moins typographique, « 1,2 × 10⁻³ » et « 1e-3 ». Un texte qui commence par un mot
 * (« Agarose 1,0 % ») n'est pas une valeur numérique.
 */
export function parseNumber(text: string): Parsed | null {
  const t = text.trim().replace(/[−–]/g, "-");
  const m = /^([+-]?\d+(?:[.,]\d+)?)(?:\s*[×x*]\s*10\s*([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)|[eE]([+-]?\d+))?/.exec(t);
  if (!m) return null;
  let v = parseFloat(m[1].replace(",", "."));
  const exp = m[2] ? parseInt([...m[2]].map((c) => SUP[c]).join(""), 10) : m[3] ? parseInt(m[3], 10) : 0;
  v *= 10 ** exp;
  if (!Number.isFinite(v)) return null;
  const unit = /^\s*([^\s;,()±:0-9][^\s;,()±:]*)/.exec(t.slice(m[0].length))?.[1] ?? "";
  return { value: v, unit };
}

export interface Variable {
  key: string;
  label: string;
  kind: "réglage" | "mesure";
  unit: string;
  /** Une valeur par relevé de l'instrument, null si absente ou non numérique. */
  values: (number | null)[];
}

/** Instruments présents dans le cahier, dans l'ordre d'apparition. */
export const instruments = (list: readonly Entry[]): string[] => [...new Set(list.map((e) => e.equipment))];

/** Colonnes numériques (réglages et mesures) d'un instrument ; seules celles qui ont au moins trois valeurs sont gardées. */
export function variables(list: readonly Entry[], equipment: string): Variable[] {
  const rows = list.filter((e) => e.equipment === equipment);
  const out = new Map<string, Variable>();
  rows.forEach((e, i) => {
    const add = (kind: Variable["kind"], items: Entry["settings"]) => {
      for (const it of items) {
        const key = `${kind}|${it.label}`;
        let v = out.get(key);
        if (!v) out.set(key, (v = { key, label: it.label, kind, unit: "", values: rows.map(() => null) }));
        const p = parseNumber(it.value);
        if (p) {
          v.values[i] = p.value;
          if (!v.unit && p.unit) v.unit = p.unit;
        }
      }
    };
    add("réglage", e.settings);
    add("mesure", e.readings);
  });
  return [...out.values()].filter((v) => v.values.filter((x) => x !== null).length >= 3);
}

export type Transform = "id" | "ln" | "log10" | "inv" | "sq" | "sqrt";
export const TRANSFORMS: Record<Transform, { name: string; f: (x: number) => number; ok: (x: number) => boolean }> = {
  id: { name: "telle quelle", f: (x) => x, ok: () => true },
  ln: { name: "ln", f: Math.log, ok: (x) => x > 0 },
  log10: { name: "log₁₀", f: Math.log10, ok: (x) => x > 0 },
  inv: { name: "inverse 1/x", f: (x) => 1 / x, ok: (x) => x !== 0 },
  sq: { name: "carré x²", f: (x) => x * x, ok: () => true },
  sqrt: { name: "racine √x", f: Math.sqrt, ok: (x) => x >= 0 },
};

export interface Analysis {
  /** Points retenus : indices dans le cahier de l'instrument, valeurs avant et après transformation. */
  pts: { i: number; x: number; y: number; X: number; Y: number }[];
  /** Relevés écartés (valeur absente ou transformation impossible). */
  skipped: number;
  fit: Fit | null;
  residuals: number[];
  /** Écart-type des résidus (n − 2). */
  sRes: number;
  /** Indices (dans pts) des points à plus de 2,5 écarts-types de la droite. */
  outliers: number[];
}

export function analyse(x: Variable, y: Variable, tx: Transform, ty: Transform): Analysis {
  const pts: Analysis["pts"] = [];
  let skipped = 0;
  const n = Math.min(x.values.length, y.values.length);
  for (let i = 0; i < n; i++) {
    const a = x.values[i], b = y.values[i];
    if (a === null || b === null || !TRANSFORMS[tx].ok(a) || !TRANSFORMS[ty].ok(b)) { skipped++; continue; }
    const X = TRANSFORMS[tx].f(a), Y = TRANSFORMS[ty].f(b);
    if (Number.isFinite(X) && Number.isFinite(Y)) pts.push({ i, x: a, y: b, X, Y });
    else skipped++;
  }
  const xs = pts.map((p) => p.X);
  if (pts.length < 3 || stdev(xs) === 0) return { pts, skipped, fit: null, residuals: [], sRes: 0, outliers: [] };
  const fit = linearFit(xs, pts.map((p) => p.Y));
  const residuals = pts.map((p) => p.Y - (fit.slope * p.X + fit.intercept));
  const sRes = pts.length > 2 ? Math.sqrt(residuals.reduce((a, r) => a + r * r, 0) / (pts.length - 2)) : 0;
  const outliers = sRes > 0 ? residuals.flatMap((r, k) => (Math.abs(r) > 2.5 * sRes ? [k] : [])) : [];
  return { pts, skipped, fit, residuals, sRes, outliers };
}

const sig = (v: number, d = 4) => String(Number(v.toPrecision(d))).replace(".", ",");
/** Résultat de l'ajustement en une phrase, avec incertitudes-types, prête à coller dans un compte rendu. */
export function describe(a: Analysis, xl: string, yl: string, tx: Transform, ty: Transform): string {
  if (!a.fit) return "Il faut au moins trois relevés avec des valeurs différentes pour ajuster une droite.";
  const nx = tx === "id" ? xl : `${TRANSFORMS[tx].name}(${xl})`, ny = ty === "id" ? yl : `${TRANSFORMS[ty].name}(${yl})`;
  const f = a.fit;
  return `${ny} = a·${nx} + b avec a = ${sig(f.slope)} ± ${sig(f.uSlope, 2)} et b = ${sig(f.intercept)} ± ${sig(f.uIntercept, 2)} (n = ${f.n}, r² = ${sig(f.r2, 5)}, écart-type des résidus ${sig(a.sRes, 3)}).`;
}

const varying = (v: Variable) => new Set(v.values.filter((x) => x !== null)).size > 1;
/** Une mesure qui recopie le réglage (même valeur à chaque relevé) n'apprend rien : on ne la propose pas d'office. */
const copyOf = (x: Variable, y: Variable) => x.values.every((a, i) => a === null || y.values[i] === null || Math.abs((y.values[i] as number) - a) <= 1e-9 * Math.max(1, Math.abs(a)));
/** Couple de grandeurs proposé par défaut : le premier réglage qui varie, et la première mesure qui varie sans le recopier. */
export function defaultPair(vars: readonly Variable[]): { x: Variable; y: Variable } | null {
  const x = vars.find((v) => v.kind === "réglage" && varying(v)) ?? vars[0];
  if (!x) return null;
  const y = vars.find((v) => v !== x && v.kind === "mesure" && varying(v) && !copyOf(x, v)) ?? vars.find((v) => v !== x && !copyOf(x, v)) ?? vars.find((v) => v !== x);
  return y ? { x, y } : null;
}
