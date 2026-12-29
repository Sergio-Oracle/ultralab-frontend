import { describe, expect, it } from "vitest";
import { compile } from "./formula";
import { calcul, serie } from "./incertitude";

const ev = (s: string, ...x: number[]) => { const c = compile(s); if (!c.ok) throw new Error(c.error); return c.fn(...x); };

describe("formules", () => {
  it("priorités, puissance, moins unaire", () => {
    expect(ev("2+3*4")).toBe(14);
    expect(ev("(2+3)*4")).toBe(20);
    expect(ev("2^3^2")).toBe(512);
    expect(ev("-2^2")).toBe(-4);
    expect(ev("10/4/5")).toBeCloseTo(0.5, 12);
    expect(ev("8-3-2")).toBe(3);
  });
  it("virgule décimale, signes typographiques, exposants", () => {
    expect(ev("1,5×2")).toBe(3);
    expect(ev("6÷4")).toBe(1.5);
    expect(ev("5−2")).toBe(3);
    expect(ev("x²+1", 3)).toBe(10);
    expect(ev("2e3/4")).toBe(500);
  });
  it("variables dans l'ordre d'apparition, fonctions, pi", () => {
    const c = compile("4*pi^2*L/T^2");
    expect(c.ok && c.vars).toEqual(["L", "T"]);
    expect(ev("4*pi^2*L/T^2", 1, 2)).toBeCloseTo(Math.PI ** 2, 9);
    expect(ev("sqrt(x)+ln(1)+log10(100)", 16)).toBe(6);
    expect(ev("sin(π/2)")).toBeCloseTo(1, 12);
  });
  it("erreurs claires, pas d'exécution de code", () => {
    for (const bad of ["", "2+", "(1+2", "1+2)", "foo(3)", "2 $ 3", "alert(1)", "constructor", "1..2"]) {
      const c = compile(bad);
      if (bad === "constructor") expect(c.ok && c.vars).toEqual(["constructor"]);
      else expect(c.ok, bad).toBe(false);
    }
    const c = compile("process.exit()");
    expect(c.ok).toBe(false);
  });
});

describe("calcul avec incertitudes", () => {
  it("g = 4π²L/T² : GUM et Monte-Carlo s'accordent, les parts totalisent 100 %", () => {
    const r = calcul("4*pi^2*L/T^2", [{ name: "L", value: 1, u: 0.002 }, { name: "T", value: 2.007, u: 0.005 }], "m/s²");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.y).toBeCloseTo((4 * Math.PI ** 2) / 2.007 ** 2, 6);
    expect(r.u).toBeCloseTo(r.y * Math.hypot(0.002, (2 * 0.005) / 2.007), 2);
    expect(r.agree).toBe(true);
    expect(r.shares.reduce((a, s) => a + s.pct, 0)).toBeCloseTo(100, 6);
    expect(r.shares.find((s) => s.name === "T")!.pct).toBeGreaterThan(80);
    expect(r.text).toContain("k = 2");
  });
  it("entrée manquante, nombre invalide, résultat non fini : message clair", () => {
    expect(calcul("a+b", [{ name: "a", value: 1, u: 0 }])).toEqual({ ok: false, error: "Il manque la valeur de : b." });
    expect(calcul("1/a", [{ name: "a", value: 0, u: 0 }]).ok).toBe(false);
    expect(calcul("a", [{ name: "a", value: 1, u: -1 }]).ok).toBe(false);
  });
  it("sans incertitude, le résultat est exact", () => {
    const r = calcul("2*a", [{ name: "a", value: 3, u: 0 }]);
    expect(r.ok && r.u).toBe(0);
  });
  it("serie : moyenne, écart-type, incertitude de type A", () => {
    const s = serie([9.8, 9.9, 9.7, 9.8]);
    expect(s.value).toBeCloseTo(9.8, 9);
    expect(s.u).toBeCloseTo(s.s / 2, 9);
    expect(serie([5]).u).toBe(0);
  });
});
