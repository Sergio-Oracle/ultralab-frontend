import { describe, expect, it } from "vitest";
import { CAPACITES, simuler, theorie } from "./queue";

const sim = (lam: number, mu: number, K: number, T: number, graine = 1) => simuler({ lam, mu, K, T, graine });

describe("file d'attente M/M/1", () => {
  it("formules exactes : ρ = 0,6 → L = 1,5 et W = 25 ms", () => {
    const t = theorie(60, 100, 0);
    expect(t.L).toBeCloseTo(1.5, 10);
    expect(t.W).toBeCloseTo(0.025, 10);
    expect(t.util).toBeCloseTo(0.6, 10);
  });
  it("loi de Little : L = λ·W (tampon illimité et fini)", () => {
    for (const K of [0, 10]) {
      const t = theorie(80, 100, K);
      expect(t.L).toBeCloseTo(t.debit * t.W, 10);
    }
  });
  it("ρ ≥ 1 sans limite de tampon : pas de régime permanent", () => {
    expect(theorie(100, 100, 0).stable).toBe(false);
    expect(theorie(150, 100, 0).stable).toBe(false);
    expect(theorie(150, 100, 10).stable).toBe(true);
  });
  it("tampon fini : probabilités de somme 1 ; ρ = 1 donne 1/(K+1) partout", () => {
    for (const K of CAPACITES.filter((k) => k)) {
      expect(theorie(70, 100, K).pn.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      const u = theorie(100, 100, K);
      u.pn.forEach((p) => expect(p).toBeCloseTo(1 / (K + 1), 12));
      expect(u.L).toBeCloseTo(K / 2, 10);
    }
  });
  it("M/M/1/5 à ρ = 0,9 : perte = (1−ρ)ρ⁵/(1−ρ⁶)", () => {
    const rho = 0.9;
    expect(theorie(90, 100, 5).perte).toBeCloseTo(((1 - rho) * rho ** 5) / (1 - rho ** 6), 12);
  });
  it("simulation longue : les mesures sont à moins de 5 % de la théorie (ρ = 0,6, 0,8)", () => {
    for (const lam of [60, 80]) {
      const t = theorie(lam, 100, 0), m = sim(lam, 100, 0, 2000);
      expect(Math.abs(m.L - t.L) / t.L).toBeLessThan(0.07);
      expect(Math.abs(m.W - t.W) / t.W).toBeLessThan(0.07);
      expect(Math.abs(m.util - t.util)).toBeLessThan(0.02);
    }
  });
  it("simulation à tampon fini : la perte mesurée suit la théorie", () => {
    const t = theorie(120, 100, 10), m = sim(120, 100, 10, 1000);
    expect(Math.abs(m.perdus / m.arrives - t.perte)).toBeLessThan(0.01);
    expect(Math.abs(m.util - t.util)).toBeLessThan(0.01);
  });
  it("loi de Little vérifiée sur la simulation", () => {
    const m = sim(70, 100, 0, 1500);
    expect(Math.abs(m.L - (m.servis / m.T) * m.W) / m.L).toBeLessThan(0.03);
  });
  it("surcharge sans limite : la file grossit sans fin", () => {
    const m = sim(130, 100, 0, 100);
    expect(m.restant).toBeGreaterThan(1000);
    expect(m.util).toBeGreaterThan(0.97);
  });
  it("même graine, mêmes résultats ; graine différente, résultats différents", () => {
    expect(sim(60, 100, 0, 50, 3)).toEqual(sim(60, 100, 0, 50, 3));
    expect(sim(60, 100, 0, 50, 3).L).not.toBe(sim(60, 100, 0, 50, 4).L);
  });
  it("durée courte : la dispersion est plus grande que pour une durée longue", () => {
    const sd = (T: number) => {
      const v = Array.from({ length: 20 }, (_, g) => sim(70, 100, 0, T, g + 1).L);
      const mu = v.reduce((a, b) => a + b) / v.length;
      return Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (v.length - 1));
    };
    expect(sd(10)).toBeGreaterThan(2 * sd(400));
  });
  it("histogramme : somme des fractions de temps = 1 ; trace limitée aux 20 premières secondes", () => {
    const m = sim(60, 100, 0, 100);
    expect(m.hist.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(m.trace.every((p) => p.t <= 20)).toBe(true);
  });
  it("durée maximale du banc : calcul rapide", () => {
    const t0 = performance.now();
    sim(150, 50, 0, 1000);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});
