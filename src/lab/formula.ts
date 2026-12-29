/**
 * Formules saisies par l'étudiant (« 4*pi^2*L/T^2 ») : analyse syntaxique à la main, sans eval ni Function.
 * Nombres à virgule ou à point, + − × ÷ ^, exposants ², ³, parenthèses, pi, et quelques fonctions usuelles.
 */
export type Compiled = { ok: true; vars: string[]; fn: (...x: number[]) => number } | { ok: false; error: string };

const FUNCS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt, racine: Math.sqrt, ln: Math.log, log: Math.log10, log10: Math.log10, exp: Math.exp, abs: Math.abs,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
};
const SUP: Record<string, number> = { "²": 2, "³": 3 };

type Node = (v: number[]) => number;
type Tok = { t: "num" | "id" | "op"; s: string; n?: number; at: number };

function tokenize(src: string): Tok[] | string {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = /^(\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?/.exec(src.slice(i));
    if (num) { out.push({ t: "num", s: num[0], n: parseFloat(num[0].replace(",", ".")), at: i }); i += num[0].length; continue; }
    const id = /^[A-Za-zÀ-ÖØ-öø-ÿα-ωΑ-Ω_][A-Za-zÀ-ÖØ-öø-ÿα-ωΑ-Ω_0-9]*/.exec(src.slice(i));
    if (id) { out.push({ t: "id", s: id[0], at: i }); i += id[0].length; continue; }
    if ("+-*/^()×·÷−²³π".includes(c)) { out.push({ t: "op", s: c === "−" ? "-" : c === "×" || c === "·" ? "*" : c === "÷" ? "/" : c, at: i }); i++; continue; }
    return `Caractère inattendu « ${c} » à la position ${i + 1}.`;
  }
  return out;
}

export function compile(src: string): Compiled {
  const toks = tokenize(src);
  if (typeof toks === "string") return { ok: false, error: toks };
  if (toks.length === 0) return { ok: false, error: "La formule est vide." };
  const vars: string[] = [];
  let p = 0;
  const fail = (m: string): never => { throw new Error(m); };
  const peek = () => toks[p];
  const eat = (s: string) => (peek()?.t === "op" && peek().s === s ? (p++, true) : false);
  const idx = (name: string) => { let k = vars.indexOf(name); if (k < 0) { vars.push(name); k = vars.length - 1; } return k; };

  const atom = (): Node => {
    const t = toks[p++];
    if (!t) return fail("La formule se termine trop tôt.");
    let n: Node;
    if (t.t === "num") { const v = t.n as number; n = () => v; }
    else if (t.t === "id") {
      if (t.s === "pi" || t.s === "π") n = () => Math.PI;
      else if (peek()?.t === "op" && peek().s === "(") {
        const f = FUNCS[t.s.toLowerCase()];
        if (!f) return fail(`Fonction inconnue : ${t.s}.`);
        p++;
        const a = expr();
        if (!eat(")")) return fail("Parenthèse fermante manquante.");
        n = (v) => f(a(v));
      } else { const k = idx(t.s); n = (v) => v[k]; }
    } else if (t.s === "π") n = () => Math.PI;
    else if (t.s === "(") {
      const a = expr();
      if (!eat(")")) return fail("Parenthèse fermante manquante.");
      n = a;
    } else return fail(`Symbole inattendu « ${t.s} » à la position ${t.at + 1}.`);
    while (peek()?.t === "op" && peek().s in SUP) { const e = SUP[toks[p++].s], b = n; n = (v) => b(v) ** e; }
    return n;
  };
  const power = (): Node => {
    const b = atom();
    if (eat("^")) { const e = unary(); return (v) => b(v) ** e(v); }
    return b;
  };
  const unary = (): Node => {
    if (eat("-")) { const a = unary(); return (v) => -a(v); }
    if (eat("+")) return unary();
    return power();
  };
  const term = (): Node => {
    let l = unary();
    for (;;) {
      if (eat("*")) { const a = l, r = unary(); l = (v) => a(v) * r(v); }
      else if (eat("/")) { const a = l, r = unary(); l = (v) => a(v) / r(v); }
      else return l;
    }
  };
  function expr(): Node {
    let l = term();
    for (;;) {
      if (eat("+")) { const a = l, r = term(); l = (v) => a(v) + r(v); }
      else if (eat("-")) { const a = l, r = term(); l = (v) => a(v) - r(v); }
      else return l;
    }
  }
  try {
    const root = expr();
    if (p < toks.length) return { ok: false, error: `Symbole inattendu « ${toks[p].s} » à la position ${toks[p].at + 1}.` };
    return { ok: true, vars, fn: (...x) => root(x) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
