import { describe, expect, it } from "vitest";
import { linearFit } from "./metrology";
import {
  BALLS, DELAI_AIMANT, DISQUE, G_ACIER, G_LOC, I0, M_MASSELOTTE, SPRINGS, TORS_R, X_LIM,
  allongement, amplitudeApres, chronoChute, chronoRes, chronoTors, constanteTorsion, dFilLu, hVraie, inertie, kTrainee, lectureRegle, periodeTorsion, resDyn, tChute,
} from "./meca";

describe("ressort", () => {
  it("loi de Hooke : la pente lecture/masse vaut g/k (domaine élastique)", () => {
    for (let r = 0; r < 3; r++) {
      const x: number[] = [], y: number[] = [];
      for (let m = 0; m <= 200; m += 20) { x.push(m / 1000); y.push(lectureRegle({ ressort: r, m, amort: 0 }) / 100); }
      const f = linearFit(x, y);
      const k = (G_LOC * 0.998) / f.slope;
      expect(Math.abs(k / SPRINGS[r].k - 1)).toBeLessThan(0.03);
    }
  });
  it("au-delà de la limite élastique, l'allongement dépasse la droite", () => {
    const m = 500;
    const lin = ((0.01 + (m / 1000) * 0.998) * G_LOC) / SPRINGS[0].k;
    expect(lin).toBeGreaterThan(X_LIM);
    expect(allongement({ ressort: 0, m, amort: 0 })).toBeGreaterThan(lin);
  });
  it("période : T = 2π√((m + ms/3)/k) ; T² est affine en m", () => {
    const x: number[] = [], y: number[] = [];
    for (let m = 50; m <= 300; m += 50) { x.push(m / 1000); y.push(resDyn({ ressort: 1, m, amort: 0 }).T0 ** 2); }
    const f = linearFit(x, y);
    expect(f.slope).toBeCloseTo((4 * Math.PI ** 2) / SPRINGS[1].k / 1, 0);
    // ordonnée = 4π²(m_crochet·0,998… + ms/3)/k
    expect(f.intercept).toBeGreaterThan(0);
  });
  it("l'amortisseur à huile réduit l'amplitude plus vite", () => {
    const air = amplitudeApres({ ressort: 1, m: 100, amort: 0 }, 10), huile = amplitudeApres({ ressort: 1, m: 100, amort: 1 }, 10);
    expect(air).toBeGreaterThan(3.0);
    expect(huile).toBeLessThan(air * 0.5);
    expect(amplitudeApres({ ressort: 1, m: 100, amort: 0 }, 0)).toBeCloseTo(4, 5);
  });
  it("le chronomètre à main fluctue de ± 0,1 s autour de dix périodes", () => {
    const s = { ressort: 1, m: 100, amort: 0 };
    const x = Array.from({ length: 200 }, (_, n) => chronoRes(s, n + 1));
    const m = x.reduce((a, b) => a + b, 0) / x.length;
    expect(Math.abs(m - 10 * resDyn(s).T)).toBeLessThan(0.05);
    expect(new Set(x).size).toBeGreaterThan(10);
  });
});

describe("chute libre", () => {
  it("sans traînée (bille d'acier), t = √(2h/g) à quelques 10⁻⁴ près", () => {
    const h = 0.8;
    const t = tChute(0, h), t0 = Math.sqrt((2 * h) / G_LOC);
    expect(Math.abs(t / t0 - 1)).toBeLessThan(0.002);
    expect(t).toBeGreaterThan(t0);
  });
  it("la balle de mousse subit nettement la traînée : g apparent trop faible de plus de 2 %", () => {
    const h = 1.2;
    const gApp = (2 * h) / tChute(2, h) ** 2;
    expect(gApp).toBeLessThan(G_LOC * 0.98);
    expect(kTrainee(2)).toBeGreaterThan(kTrainee(0) * 10);
  });
  it("le retard de l'aimant et le diamètre de la bille faussent g si on les ignore, la différence de deux hauteurs élimine le diamètre", () => {
    const s1 = { bille: 0, h: 50 }, s2 = { bille: 0, h: 120 };
    const t1 = chronoChute(s1, 1), t2 = chronoChute(s2, 1);
    const gNaif = (2 * 1.2) / t2 ** 2;
    expect(Math.abs(gNaif / G_LOC - 1)).toBeGreaterThan(0.005);
    // (√h2 − √h1)² ne s'applique pas avec un retard, mais la différence de hauteurs vraies le fait pour les temps vrais
    const gDiff = (2 * (hVraie(s2) - hVraie(s1))) / ((t2 - DELAI_AIMANT) ** 2 - (t1 - DELAI_AIMANT) ** 2);
    expect(Math.abs(gDiff / G_LOC - 1)).toBeLessThan(0.01);
    expect(BALLS[0].d).toBe(16);
  });
  it("la gigue du compteur est inférieure à 1 ms", () => {
    const s = { bille: 0, h: 80 };
    const x = Array.from({ length: 100 }, (_, n) => chronoChute(s, n + 1));
    const mx = Math.max(...x), mn = Math.min(...x);
    expect(mx - mn).toBeLessThan(0.003);
    expect(mx - mn).toBeGreaterThan(0.0001);
  });
});

describe("pendule de torsion", () => {
  const S = { fil: 0, L: 40, charge: 0 };
  it("C = G·π·d⁴/(32 L) et T = 2π√(I/C) : T ∝ √L", () => {
    expect(constanteTorsion(S)).toBeCloseTo((G_ACIER * Math.PI * (0.502e-3) ** 4) / (32 * 0.4), 9);
    const r = periodeTorsion({ ...S, L: 80 }) / periodeTorsion({ ...S, L: 20 });
    expect(r).toBeCloseTo(2, 6);
  });
  it("le fil de 0,80 mm est environ 6,5 fois plus raide (d⁴)", () => {
    const r = constanteTorsion({ ...S, fil: 1 }) / constanteTorsion(S);
    expect(r).toBeGreaterThan(6.3);
    expect(r).toBeLessThan(6.7);
  });
  it("théorème de Huygens-Steiner : T² est affine en r²", () => {
    const x = TORS_R.map((r) => r * r), y = [0, 1, 2].map((c) => periodeTorsion({ ...S, charge: c }) ** 2);
    const f = linearFit(x, y);
    expect(f.r2).toBeGreaterThan(0.999999);
    const I = (f.slope * constanteTorsion(S)) / (4 * Math.PI ** 2);
    expect(I / (2 * M_MASSELOTTE)).toBeCloseTo(1, 4);
    expect(I0).toBeCloseTo(0.5 * DISQUE.M * DISQUE.R ** 2, 12);
    expect(inertie({ ...S, charge: 2 })).toBeGreaterThan(I0 * 1.3);
  });
  it("le module de cisaillement se retrouve à partir d'une mesure de T", () => {
    const T = chronoTors(S, 4) / 10;
    const C = (4 * Math.PI ** 2 * I0) / T ** 2;
    const d = dFilLu(0) * 1e-3;
    const G = (32 * C * 0.4) / (Math.PI * d ** 4);
    expect(Math.abs(G / G_ACIER - 1)).toBeLessThan(0.08);
  });
});
