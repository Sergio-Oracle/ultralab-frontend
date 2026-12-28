import { describe, expect, it } from "vitest";
import {
  FAULTS, INSTRUMENTS, calibrate, combine, compatible, decimalsFor, exemplar, format, gauss, instrumentU, linearFit, mean, measure, monteCarlo,
  normalizedError, propagate, resolutionU, rng, series, stdev, student95, typeA, uniform, withFaults,
} from "./metrology";

describe("aléa reproductible", () => {
  it("une graine donne toujours la même série", () => {
    const a = rng(7), b = rng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("le tirage gaussien est centré réduit", () => {
    const r = rng(3);
    const x = Array.from({ length: 20000 }, () => gauss(r));
    expect(Math.abs(mean(x))).toBeLessThan(0.03);
    expect(stdev(x)).toBeCloseTo(1, 1);
  });
});

describe("incertitudes (GUM)", () => {
  it("type A : s/√n", () => {
    expect(typeA([10, 12, 14, 12])).toBeCloseTo(stdev([10, 12, 14, 12]) / 2, 12);
  });
  it("type B : résolution/√12 et loi uniforme a/√3", () => {
    expect(resolutionU(0.1)).toBeCloseTo(0.1 / Math.sqrt(12), 12);
    expect(uniform(0.3)).toBeCloseTo(0.3 / Math.sqrt(3), 12);
  });
  it("composition quadratique", () => expect(combine(3, 4)).toBe(5));
  it("Student 95 % : 12,706 pour ν = 1, → 1,96 à l'infini", () => {
    expect(student95(1)).toBeCloseTo(12.706, 3);
    expect(student95(9)).toBeCloseTo(2.262, 3);
    expect(student95(500)).toBeCloseTo(1.96, 2);
  });
  it("propagation d'un produit : (u/y)² = (ua/a)² + (ub/b)²", () => {
    const r = propagate((a, b) => a * b, [2, 5], [0.1, 0.2]);
    expect(r.y).toBe(10);
    expect(r.u / r.y).toBeCloseTo(Math.hypot(0.1 / 2, 0.2 / 5), 6);
  });
  it("propagation d'une puissance : u(x²) = 2x·u", () => {
    expect(propagate((x) => x * x, [3], [0.1]).u).toBeCloseTo(0.6, 6);
  });
  it("Monte-Carlo ≈ propagation analytique pour un cas linéaire", () => {
    const mc = monteCarlo((a, b) => a + 2 * b, [1, 1], [0.1, 0.05], 30000, 5);
    expect(mc.u).toBeCloseTo(Math.hypot(0.1, 0.1), 2);
    expect(mc.mean).toBeCloseTo(3, 2);
    expect(mc.hi - mc.lo).toBeCloseTo(4 * Math.hypot(0.1, 0.1) * 0.98, 1);
  });
});

describe("écriture du résultat", () => {
  it("décimales : 2 chiffres si l'incertitude commence par 1 ou 2, 1 sinon", () => {
    expect(decimalsFor(0.12)).toBe(2);
    expect(decimalsFor(0.35)).toBe(2 - 1);
    expect(decimalsFor(0.0042)).toBe(3);
    expect(decimalsFor(130)).toBe(0);
  });
  it("le résultat est arrondi à la décimale de l'incertitude, qui est arrondie par excès", () => {
    expect(format(12.3456, 0.0432, "mL")).toBe("12,35 ± 0,05 mL");
    expect(format(12.3456, 0.0112, "mL")).toBe("12,346 ± 0,012 mL");
  });
  it("écart normalisé et compatibilité", () => {
    expect(normalizedError(10, 0.3, 10.4, 0.4)).toBeCloseTo(0.8, 6);
    expect(compatible(10, 0.3, 10.4, 0.4)).toBe(true);
    expect(compatible(10, 0.1, 10.5, 0.1)).toBe(false);
  });
});

describe("régression linéaire", () => {
  it("retrouve une droite exacte", () => {
    const f = linearFit([0, 1, 2, 3], [1, 3, 5, 7]);
    expect(f.slope).toBeCloseTo(2, 12);
    expect(f.intercept).toBeCloseTo(1, 12);
    expect(f.r2).toBeCloseTo(1, 12);
    expect(f.uSlope).toBeCloseTo(0, 9);
  });
  it("l'incertitude de la pente diminue avec le nombre de points", () => {
    const r = rng(11);
    const gen = (n: number) => {
      const x = Array.from({ length: n }, (_, i) => i);
      return linearFit(x, x.map((v) => 2 * v + 1 + 0.5 * gauss(r)));
    };
    expect(gen(40).uSlope).toBeLessThan(gen(6).uSlope);
  });
});

describe("appareils", () => {
  it("la lecture est quantifiée à la résolution", () => {
    const m = measure(5.0123, { ...INSTRUMENTS.multimetre, noise: 0 }, { offset: 0, gain: 0 }, rng(1));
    // 5,01 V dépasse le calibre 4 V → saturation
    expect(m.saturated).toBe(true);
    expect(m.text).toBe("hors calibre");
    const ok = measure(3.1234, { ...INSTRUMENTS.multimetre, noise: 0 }, { offset: 0, gain: 0 }, rng(1));
    expect(ok.value).toBeCloseTo(3.123, 9);
    expect(ok.U).toBeCloseTo(2 * instrumentU(INSTRUMENTS.multimetre, 3.123), 9);
  });
  it("exactitude du multimètre : ± (0,5 % + 2 digits) sur 3,000 V → ±0,017 V", () => {
    const a = 0.005 * 3 + 2 * 0.001;
    expect(a).toBeCloseTo(0.017, 9);
    expect(instrumentU(INSTRUMENTS.multimetre, 3)).toBeCloseTo(combine(0.001 / Math.sqrt(12), a / Math.sqrt(3)), 9);
  });
  it("répéter la mesure réduit l'incertitude de répétabilité", () => {
    const b = { offset: 0, gain: 0 };
    const few = series(10, INSTRUMENTS.chrono, b, 3, rng(2));
    const many = series(10, INSTRUMENTS.chrono, b, 60, rng(2));
    expect(many.U).toBeLessThan(few.U);
    expect(Math.abs(many.mean - 10)).toBeLessThan(0.15);
  });
  it("l'étalonnage deux points ramène l'erreur de gain et de zéro sous la résolution", () => {
    const inst = { ...INSTRUMENTS.phmetre, noise: 0 };
    const bad = { offset: 0.3, gain: 0.05 };
    const good = calibrate(bad, inst, [4, 7], rng(1));
    const err = (b: typeof bad, t: number) => Math.abs(measure(t, inst, b, rng(1)).value - t);
    expect(err(bad, 10)).toBeGreaterThan(0.5);
    expect(err(good, 10)).toBeLessThan(0.1);
    expect(err(good, 4)).toBeLessThan(0.02);
  });
  it("un exemplaire reste dans la tolérance du constructeur", () => {
    for (let s = 1; s < 50; s++) {
      const b = exemplar(INSTRUMENTS.multimetre, s);
      expect(Math.abs(b.gain)).toBeLessThanOrEqual(0.004);
      expect(Math.abs(b.offset)).toBeLessThanOrEqual(0.0016 + 1e-12);
    }
  });
});

describe("erreurs de manipulation", () => {
  it("bulle dans la burette : le volume lu est trop grand, donc la concentration calculée trop forte", () => {
    const vTrue = 20;
    const read = withFaults(vTrue, [FAULTS.bubble(0.4)]);
    expect(read - vTrue).toBeCloseTo(0.4, 12);
    const c = (v: number) => (0.1 * 25) / v; // ca = cb·Vb/Va avec Va fixé
    expect(Math.abs(c(read) - c(vTrue))).toBeGreaterThan(0);
  });
  it("sonde ×10 non déclarée divise l'amplitude par 10 ; charge 50 Ω la double", () => {
    expect(withFaults(5, [FAULTS.probe10()])).toBeCloseTo(0.5, 12);
    expect(withFaults(2, [FAULTS.load50()])).toBe(4);
  });
  it("les erreurs se composent dans l'ordre", () => {
    expect(withFaults(10, [FAULTS.zero(0.5), FAULTS.parallax(0.1)])).toBeCloseTo(11.55, 9);
  });
  it("chaque erreur indique son symptôme et sa parade", () => {
    for (const f of [FAULTS.bubble(), FAULTS.unrinsedPipette(), FAULTS.zero(1), FAULTS.parallax(), FAULTS.probe10(), FAULTS.load50()]) {
      expect(f.symptom.length).toBeGreaterThan(10);
      expect(f.remedy.length).toBeGreaterThan(10);
    }
  });
});
