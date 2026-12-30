import { describe, expect, it } from "vitest";
import { REACTIONS, constante, equilibre, quotient, type Conditions } from "./equilibre";

const base: Conditions = { tC: 25, V: 10, n0: 1, exces: 0, produit: 0 };
const [EST, NO2, NH3] = REACTIONS;

describe("équilibre chimique", () => {
  it("estérification, mélange stœchiométrique : K = 4 donne un rendement de 2/3", () => {
    const e = equilibre(EST, base);
    expect(e.tau).toBeCloseTo(2 / 3, 8);
    expect(e.n[2]).toBeCloseTo(2 / 3, 8);
    expect(e.n[0]).toBeCloseTo(1 / 3, 8);
  });
  it("à l'équilibre, Q = K pour les trois réactions et plusieurs conditions", () => {
    for (const r of REACTIONS) for (const tC of [0, 25, 100, 300, 500]) for (const V of [1, 10, 20]) {
      const e = equilibre(r, { tC, V, n0: 2, exces: 0.5, produit: 0.5 });
      const q = quotient(r, e.n, tC, V)!;
      expect(Math.abs(Math.log(q) - Math.log(e.K)), `${r.nom} ${tC} °C ${V} L`).toBeLessThan(1e-6);
    }
  });
  it("la matière est conservée (bilan des éléments pour l'ammoniac)", () => {
    const e = equilibre(NH3, { ...base, tC: 400 });
    // atomes N : 2 N2 + NH3 ; atomes H : 2 H2 + 3 NH3
    expect(2 * e.n[0] + e.n[2]).toBeCloseTo(2 * e.n0[0] + e.n0[2], 9);
    expect(2 * e.n[1] + 3 * e.n[2]).toBeCloseTo(2 * e.n0[1] + 3 * e.n0[2], 9);
  });
  it("un excès de réactif augmente la conversion de l'autre", () => {
    const a = equilibre(EST, base), b = equilibre(EST, { ...base, exces: 2 });
    expect(b.n[1]).toBeLessThan(a.n[1]);
    expect(b.n[2]).toBeGreaterThan(a.n[2]);
  });
  it("estérification : le volume ne change rien (Δν = 0) et la température très peu", () => {
    const a = equilibre(EST, { ...base, V: 2 }), b = equilibre(EST, { ...base, V: 20 });
    expect(a.tau).toBeCloseTo(b.tau, 9);
    expect(Math.abs(equilibre(EST, { ...base, tC: 100 }).tau - equilibre(EST, base).tau)).toBeLessThan(0.01);
  });
  it("N2O4 ⇌ 2 NO2 (endothermique) : plus chaud = plus de NO2 ; plus de volume = plus de NO2", () => {
    const f = equilibre(NO2, { ...base, tC: 0 }), c = equilibre(NO2, { ...base, tC: 100 });
    expect(c.tau).toBeGreaterThan(f.tau);
    expect(equilibre(NO2, { ...base, V: 20 }).tau).toBeGreaterThan(equilibre(NO2, { ...base, V: 2 }).tau);
  });
  it("NH3 (exothermique, Δν < 0) : plus chaud = moins d'ammoniac ; plus comprimé = plus d'ammoniac", () => {
    const t = (tC: number, V: number) => equilibre(NH3, { ...base, tC, V }).tau;
    expect(t(200, 10)).toBeGreaterThan(t(400, 10));
    expect(t(400, 2)).toBeGreaterThan(t(400, 20));
  });
  it("K à 25 °C = valeur tabulée, et K varie dans le bon sens", () => {
    expect(constante(NO2, 298.15)).toBeCloseTo(0.143, 10);
    expect(constante(NO2, 373.15)).toBeGreaterThan(constante(NO2, 298.15));
    expect(constante(NH3, 673.15)).toBeLessThan(constante(NH3, 298.15));
  });
  it("sens d'évolution : sans produit, direct ; avec trop de produit, inverse", () => {
    expect(equilibre(EST, base).sens).toBe("direct");
    const e = equilibre(EST, { ...base, produit: 3 });
    expect(e.sens).toBe("inverse");
    expect(e.xi).toBeLessThan(0);
    // départ exactement à l'équilibre : (2 × 2) / (1 × 1) = 4 = K, rien ne bouge
    const z = equilibre(EST, { ...base, produit: 2 });
    expect(z.sens).toBe("aucun");
    expect(z.xi).toBeCloseTo(0, 8);
    expect(equilibre(NH3, { ...base, tC: 400, produit: 2 }).sens).toBe("inverse");
  });
  it("la pression totale du gaz suit la loi des gaz parfaits", () => {
    const e = equilibre(NO2, base);
    const ntot = e.n[0] + e.n[1];
    expect(e.pTot).toBeCloseTo((ntot * 8.314462618 * 298.15) / (0.01 * 1e5), 6);
    expect(equilibre(EST, base).pTot).toBe(0);
  });
});
