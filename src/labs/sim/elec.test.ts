import { describe, expect, it } from "vitest";
import { linearFit } from "./metrology";
import {
  B_H, HALL_GAIN, HALL_OFFSET, HELM, M_ANNONCE, M_REEL, MU0, TRANSFO, WHEAT_RX,
  champAxe, champTheorique, helm, r3, transfo, wheat,
} from "./elec";

describe("pont de Wheatstone", () => {
  const S = { rx: 1, ratio: 1, a: 0, f: 0, E: 2, cal: 0, perm: 0 };
  it("à l'équilibre le galvanomètre est à zéro et R₃ = Rx·R₂/R₁", () => {
    const w0 = wheat(S);
    const R3 = w0.R3eq;
    expect(Math.abs(R3 / (WHEAT_RX[1].R / 0.9985) - 1)).toBeLessThan(1e-3);
    const a = Math.floor(R3 / 10), f = Math.round((R3 - 10 * a) / 0.1);
    const w = wheat({ ...S, a, f });
    expect(Math.abs(w.Ig)).toBeLessThan(2e-6);
  });
  it("le courant change de signe de part et d'autre de l'équilibre", () => {
    const eq = wheat(S).R3eq;
    const a = Math.floor(eq / 10);
    expect(wheat({ ...S, a: a - 5 }).Ig * wheat({ ...S, a: a + 5 }).Ig).toBeLessThan(0);
  });
  it("une tension plus forte rend le pont plus sensible", () => {
    const eq = wheat(S).R3eq;
    const a = Math.floor(eq / 10), f = Math.round((eq - 10 * a) / 0.1) + 3;
    const g = (E: number) => Math.abs(wheat({ ...S, a, f, E }).Ig);
    expect(g(8)).toBeGreaterThan(g(2) * 3);
  });
  it("la résistance de cuivre s'échauffe sous forte tension : l'équilibre se déplace", () => {
    const A = { ...S, rx: 0, ratio: 1 };
    const e2 = wheat({ ...A, E: 2 }), e12 = wheat({ ...A, E: 12 });
    const near = (E: number) => wheat({ ...A, a: 4, f: 73, E });
    expect(near(12).dT).toBeGreaterThan(near(2).dT * 30);
    expect(near(12).R3eq / near(2).R3eq).toBeGreaterThan(1.005);
    expect(e2.dT).toBeGreaterThan(0);
    expect(e12.dT).toBeGreaterThan(0);
    expect(wheat({ ...S, rx: 1, a: 33, E: 12 }).dT).toBeLessThan(6);
  });
  it("la permutation de R₁ et R₂ élimine le rapport des bras : Rx² = R₃·R₃'", () => {
    const n = wheat(S).R3eq, p = wheat({ ...S, perm: 1 }).R3eq;
    const Rx = wheat(S).Rx;
    expect(Math.abs(Math.sqrt(n * p) / Rx - 1)).toBeLessThan(1e-9);
    expect(r3({ ...S, a: 3, f: 5 })).toBeCloseTo(30.5, 9);
  });
});

describe("bobines de Helmholtz", () => {
  it("champ au centre d'une bobine : μ₀NI/(2R)", () => {
    expect(champAxe(0, 1, 0)).toBeCloseTo((MU0 * HELM.N) / (2 * HELM.Rreel), 12);
  });
  it("Helmholtz : B(0) = (4/5)^1,5 μ₀NI/R et plateau uniforme à moins de 1 % sur ± 0,15·R", () => {
    const B0 = champAxe(1, 1, 0);
    expect(B0).toBeCloseTo(0.7155 * ((MU0 * HELM.N) / HELM.Rreel), 5);
    for (const x of [-0.02, -0.01, 0.01, 0.02]) expect(Math.abs(champAxe(1, 1, x) / B0 - 1)).toBeLessThan(0.01);
    expect(Math.abs(champAxe(0, 1, 0.05) / champAxe(0, 1, 0) - 1)).toBeGreaterThan(0.05);
  });
  it("les données annoncées donnent un champ trop fort de 2,6 % (le rayon réel est plus grand : champ plus faible)", () => {
    const r = champAxe(1, 1, 0) / champTheorique(1, 1, 0);
    expect(r).toBeLessThan(0.99);
    expect(r).toBeGreaterThan(0.97);
  });
  it("le teslamètre lit B·gain + défaut de zéro, le zéro fait supprime le défaut", () => {
    const a = helm({ mode: 0, geo: 1, I: 0, x: 0, zero: 0 }).lu!, b = helm({ mode: 0, geo: 1, I: 0, x: 0, zero: 1 }).lu!;
    expect(Math.abs(a - HALL_OFFSET)).toBeLessThan(1.2e-5);
    expect(Math.abs(b)).toBeLessThan(1.2e-5);
    const c = helm({ mode: 0, geo: 1, I: 2, x: 0, zero: 1 }).lu!;
    expect(Math.abs(c / (champAxe(1, 2, 0) * HALL_GAIN) - 1)).toBeLessThan(0.02);
  });
  it("boussole : tanα = B/B_H, saturation près de 90°", () => {
    const h = helm({ mode: 1, geo: 1, I: 0.04, x: 0, zero: 1 });
    expect(Math.abs(Math.tan((h.angle! * Math.PI) / 180) / (champAxe(1, 0.04, 0) / B_H) - 1)).toBeLessThan(0.08);
    expect(helm({ mode: 1, geo: 1, I: 2, x: 0, zero: 1 }).angle!).toBeGreaterThan(87);
    const x: number[] = [], y: number[] = [];
    for (const I of [0.01, 0.02, 0.03, 0.04, 0.05]) { x.push(I); y.push(Math.tan((helm({ mode: 1, geo: 1, I, x: 0, zero: 1 }).angle! * Math.PI) / 180)); }
    const f = linearFit(x, y);
    const Bh = champAxe(1, 1, 0) / f.slope;
    expect(Math.abs(Bh / B_H - 1)).toBeLessThan(0.1);
  });
});

describe("transformateur", () => {
  it("à vide, U₂/U₁ = rapport réel de spires (le rapport annoncé est faux de 3 %)", () => {
    const t = transfo({ U1: 100, charge: 0 }).true;
    expect(Math.abs(t.U2 / 100 / M_REEL - 1)).toBeLessThan(0.01);
    expect(Math.abs(M_ANNONCE / M_REEL - 1)).toBeGreaterThan(0.02);
  });
  it("à vide, la puissance absorbée est la puissance fer, proportionnelle à U₁² dans le domaine linéaire", () => {
    const p1 = transfo({ U1: 60, charge: 0 }).true.P1, p2 = transfo({ U1: 120, charge: 0 }).true.P1;
    expect(p2 / p1).toBeGreaterThan(3.8);
    expect(p2 / p1).toBeLessThan(4.2);
    const t = transfo({ U1: 230, charge: 0 }).true;
    expect(t.P1).toBeGreaterThan(2);
    expect(t.P1).toBeLessThan(5);
    expect(t.I1).toBeLessThan(0.15);
  });
  it("le noyau sature au-dessus de la tension nominale : le courant à vide explose", () => {
    const i230 = transfo({ U1: 230, charge: 0 }).true.I1, i250 = transfo({ U1: 250, charge: 0 }).true.I1;
    expect(i250 / i230).toBeGreaterThan(1.4);
  });
  it("court-circuit : impédance ramenée ≈ 62 Ω et P₁ = pertes cuivre", () => {
    const t = transfo({ U1: 10, charge: 1 }).true;
    expect(Math.abs(10 / t.I1 - 62)).toBeLessThan(5);
    expect(t.U2).toBeLessThan(0.05);
    expect(Math.abs(t.P1 / (t.I1 ** 2 * (TRANSFO.R1 + TRANSFO.R2 / M_REEL ** 2)) - 1)).toBeLessThan(0.1);
  });
  it("rendement : conservation de l'énergie et maximum quand pertes fer = pertes cuivre", () => {
    let best = 0, bestC = -1;
    for (let c = 2; c <= 7; c++) {
      const t = transfo({ U1: 230, charge: c }).true;
      expect(t.P2).toBeLessThan(t.P1);
      expect(Math.abs(t.P1 - t.P2 - t.Pfer - t.Pcu) / t.P1).toBeLessThan(0.02);
      if (t.P2 / t.P1 > best) { best = t.P2 / t.P1; bestC = c; }
    }
    expect(best).toBeGreaterThan(0.8);
    expect(bestC).toBeGreaterThan(2);
  });
  it("la surcharge est signalée", () => {
    expect(transfo({ U1: 230, charge: 7 }).warn).toMatch(/surcharge/);
    expect(transfo({ U1: 230, charge: 4 }).warn).toBeNull();
  });
});
