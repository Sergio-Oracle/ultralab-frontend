import { describe, expect, it } from "vitest";
import { mailles, puissances, resoudre, superposition, thevenin, type Montage } from "./kirchhoff";

const M: Montage = { E1: 12, E2: 6, R1: 100, R2: 220, R3: 330, mode: 0 };

describe("circuit de Kirchhoff", () => {
  it("la loi des nœuds est vérifiée : I1 + I2 = I3", () => {
    const s = resoudre(M);
    expect(s.i1 + s.i2).toBeCloseTo(s.i3, 12);
  });
  it("la loi des mailles est vérifiée sur les deux mailles", () => {
    const s = resoudre(M);
    expect(M.E1 - M.R1 * s.i1 - M.R3 * s.i3).toBeCloseTo(0, 10);
    expect(M.E2 - M.R2 * s.i2 - M.R3 * s.i3).toBeCloseTo(0, 10);
    expect(M.E1 - M.R1 * s.i1 - (M.E2 - M.R2 * s.i2)).toBeCloseTo(0, 10);
  });
  it("les courants de maille donnent la même solution que Millman", () => {
    const s = resoudre(M), k = mailles(M);
    expect(k.i1).toBeCloseTo(s.i1, 12);
    expect(k.i2).toBeCloseTo(s.i2, 12);
  });
  it("valeurs connues : E1 = 12 V, E2 = 6 V, 100 Ω, 220 Ω, 330 Ω", () => {
    const s = resoudre(M);
    // V_A = (12/100 + 6/220) / (1/100 + 1/220 + 1/330)
    expect(s.va).toBeCloseTo(((12 / 100 + 6 / 220) / (1 / 100 + 1 / 220 + 1 / 330)), 10);
    expect(s.va).toBeCloseTo(8.3793, 3);
  });
  it("superposition : la somme des deux cas à une source donne le cas complet", () => {
    const s = resoudre(M), sp = superposition(M);
    expect(sp.somme.i1).toBeCloseTo(s.i1, 12);
    expect(sp.somme.i2).toBeCloseTo(s.i2, 12);
    expect(sp.somme.i3).toBeCloseTo(s.i3, 12);
    expect(sp.somme.va).toBeCloseTo(s.va, 12);
  });
  it("source éteinte = fil : l'autre branche voit R3 en parallèle de la branche éteinte", () => {
    const s = resoudre({ ...M, mode: 1 });
    const r = M.R1 + (M.R2 * M.R3) / (M.R2 + M.R3);
    expect(s.i1).toBeCloseTo(M.E1 / r, 12);
    expect(s.e2).toBe(0);
  });
  it("bilan de puissance : puissance fournie = puissance dissipée", () => {
    for (const m of [M, { ...M, E2: -9 }, { ...M, mode: 2 }, { E1: 24, E2: -24, R1: 47, R2: 680, R3: 1000, mode: 0 }]) {
      const p = puissances(resoudre(m), m);
      expect(p.fournie).toBeCloseTo(p.dissipee, 10);
    }
  });
  it("une source de tension négative peut recevoir de l'énergie", () => {
    const m = { ...M, E2: -6 };
    const s = resoudre(m);
    expect(s.i2).toBeLessThan(0);
    expect(puissances(s, m).s2).toBeGreaterThan(0);
    const m2 = { ...M, E1: 3, E2: 12 };
    expect(puissances(resoudre(m2), m2).s1).toBeLessThan(0);
  });
  it("Thévenin : le dipôle équivalent redonne le courant dans R3", () => {
    const t = thevenin(M), s = resoudre(M);
    expect(t.i).toBeCloseTo(s.i3, 12);
    expect(t.u).toBeCloseTo(s.va, 10);
  });
  it("Thévenin : la puissance dans la charge est maximale quand R3 = Rth", () => {
    const t = thevenin(M);
    const p = (r: number) => { const s = resoudre({ ...M, R3: r }); return r * s.i3 * s.i3; };
    expect(p(t.rth)).toBeCloseTo(t.pmax, 9);
    expect(p(t.rth * 0.8)).toBeLessThan(t.pmax);
    expect(p(t.rth * 1.25)).toBeLessThan(t.pmax);
  });
});
