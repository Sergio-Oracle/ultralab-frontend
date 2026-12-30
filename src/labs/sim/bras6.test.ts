import { describe, expect, it } from "vitest";
import { BRAS, BUTEES, PORTEE, det6, directe, inverse, jacobienne, mul, norm, orientation, singularites, tr, type Q6 } from "./bras6";

const rad = (d: number) => (d * Math.PI) / 180;
const proche = (a: readonly number[], b: readonly number[], e = 1e-9) => a.forEach((x, i) => expect(Math.abs(x - b[i])).toBeLessThan(e));

describe("bras à six axes : cinématique directe", () => {
  it("bras tendu à la verticale : l'outil est au-dessus de la base", () => {
    const f = directe([0, 0, 0, 0, 0, 0]);
    proche(f.p, [0, 0, BRAS.d1 + BRAS.a2 + BRAS.a3 + BRAS.d6]);
  });
  it("épaule à 90° : le bras est horizontal", () => {
    const f = directe([0, rad(90), 0, 0, 0, 0]);
    proche(f.pw, [BRAS.a2 + BRAS.a3, 0, BRAS.d1]);
  });
  it("la rotation de la base fait tourner tout autour de la verticale", () => {
    const a = directe([0, rad(60), rad(-30), 0, 0, 0]), b = directe([rad(90), rad(60), rad(-30), 0, 0, 0]);
    proche(b.p, [-a.p[1], a.p[0], a.p[2]]);
  });
  it("la matrice d'orientation est une rotation", () => {
    const f = directe([0.3, -0.7, 1.1, 0.5, -0.9, 2]);
    const I = mul(f.R, tr(f.R));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(Math.abs(I[i][j] - (i === j ? 1 : 0))).toBeLessThan(1e-12);
  });
  it("la distance du centre du poignet à l'épaule suit la loi des cosinus", () => {
    const q3 = rad(70), f = directe([0.4, rad(20), q3, 0, 0, 0]);
    const d = Math.hypot(f.pw[0], f.pw[1], f.pw[2] - BRAS.d1);
    expect(d).toBeCloseTo(Math.sqrt(BRAS.a2 ** 2 + BRAS.a3 ** 2 + 2 * BRAS.a2 * BRAS.a3 * Math.cos(q3)), 12);
  });
  it("les angles q4 et q6 n'agissent pas sur le centre du poignet", () => {
    const a = directe([0.2, 0.5, 0.6, 0, 0.7, 0]), b = directe([0.2, 0.5, 0.6, 1.3, 0.7, -2]);
    proche(a.pw, b.pw);
  });
});

describe("bras à six axes : cinématique inverse", () => {
  it("retrouve la configuration de départ parmi les solutions (aller-retour)", () => {
    const q: Q6 = [0.4, 0.5, 0.9, 0.3, 0.8, -0.6];
    const f = directe(q);
    const s = inverse(f.p, f.R);
    expect(s.length).toBe(8);
    expect(s.some((x) => x.q.every((v, i) => Math.abs(norm(v - q[i])) < 1e-6))).toBe(true);
  });
  it("toutes les solutions reproduisent la pose demandée", () => {
    for (const q of [[0.4, 0.5, 0.9, 0.3, 0.8, -0.6], [-1.2, -0.4, 1.5, -2, 1.1, 2.5], [2.4, 1.0, -0.8, 0.1, -0.4, 0.2]] as Q6[]) {
      const f = directe(q);
      for (const sol of inverse(f.p, f.R)) {
        const g = directe(sol.q);
        proche(g.p, f.p, 1e-9);
        for (let i = 0; i < 3; i++) proche(g.R[i], f.R[i], 1e-9);
      }
    }
  });
  it("huit solutions distinctes en position générale", () => {
    const f = directe([0.4, 0.5, 0.9, 0.3, 0.8, -0.6]);
    const s = inverse(f.p, f.R);
    const cles = new Set(s.map((x) => x.q.map((v) => v.toFixed(3)).join(",")));
    expect(cles.size).toBe(8);
  });
  it("hors d'atteinte : aucune solution", () => {
    expect(inverse([1.2, 0, 0.5], orientation(0, 0))).toEqual([]);
    expect(inverse([0.02, 0, 0.45], orientation(0, rad(90)))).toEqual([]);
  });
  it("les butées invalident certaines solutions", () => {
    const f = directe([0.4, 1.4, 0.9, 0.3, 0.8, -0.6]);
    const s = inverse(f.p, f.R);
    const v = s.filter((x) => x.valide);
    expect(v.length).toBeGreaterThan(0);
    expect(v.length).toBeLessThan(8);
    for (const x of v) x.q.forEach((a, i) => { expect(a).toBeGreaterThanOrEqual(BUTEES[i][0] - 1e-9); expect(a).toBeLessThanOrEqual(BUTEES[i][1] + 1e-9); });
  });
  it("poignet singulier (q5 = 0) : la solution reste exacte", () => {
    const f = directe([0.2, 0.6, 0.8, 0.5, 0, 0.4]);
    const s = inverse(f.p, f.R);
    expect(s.length).toBeGreaterThanOrEqual(4);
    for (const sol of s) { const g = directe(sol.q); proche(g.p, f.p, 1e-9); for (let i = 0; i < 3; i++) proche(g.R[i], f.R[i], 1e-8); }
  });
  it("poignet singulier à q5 = 180°", () => {
    const f = directe([0.2, 0.6, 0.8, 0.5, Math.PI, 0.4]);
    for (const sol of inverse(f.p, f.R)) { const g = directe(sol.q); proche(g.p, f.p, 1e-9); for (let i = 0; i < 3; i++) proche(g.R[i], f.R[i], 1e-8); }
  });
  it("l'orientation par cap et élévation place l'axe d'approche", () => {
    const R = orientation(rad(30), rad(-40));
    const a = [R[0][2], R[1][2], R[2][2]];
    proche(a, [Math.cos(rad(-40)) * Math.cos(rad(30)), Math.cos(rad(-40)) * Math.sin(rad(30)), Math.sin(rad(-40))]);
  });
});

describe("bras à six axes : singularités", () => {
  it("le déterminant de la jacobienne vaut a2·a3·sin q3·ρ·sin q5 (au signe près)", () => {
    for (const q of [[0.3, 0.5, 0.9, 0.2, 0.7, 0.1], [-1, 1.1, -0.7, 1, -1.2, 2], [2, 0.2, 1.4, -1, 0.4, 0]]) {
      const d = det6(jacobienne(q));
      const s = singularites(q);
      expect(Math.abs(d)).toBeCloseTo(s.det, 6);
    }
  });
  it("bras tendu : singularité de coude (déterminant nul)", () => {
    expect(singularites([0, 0.5, 0, 0, 0.8, 0]).det).toBe(0);
    expect(Math.abs(det6(jacobienne([0, 0.5, 0, 0, 0.8, 0])))).toBeLessThan(1e-6);
  });
  it("poignet à q5 = 0 : singularité de poignet", () => {
    expect(singularites([0.2, 0.5, 1, 0.3, 0, 0.9]).det).toBe(0);
  });
  it("poignet au-dessus de la base : singularité d'épaule", () => {
    const sg = singularites([0, 0, Math.PI, 0, 0.8, 0]);
    expect(sg.rho).toBeCloseTo(0, 12);
    expect(sg.det).toBeCloseTo(0, 12);
  });
  it("l'indice de manipulabilité reste entre 0 et 1", () => {
    for (let i = 0; i < 200; i++) {
      const q = [Math.sin(i), Math.cos(i * 1.3), Math.sin(i * 2.1), Math.cos(i), Math.sin(i * 0.7), 0];
      const w = singularites(q).w;
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThanOrEqual(1);
    }
  });
  it("portée : minimale et maximale du centre du poignet", () => {
    expect(PORTEE.max).toBeCloseTo(0.85, 12);
    expect(PORTEE.min).toBeCloseTo(0.05, 12);
    const f = directe([0, rad(90), 0, 0, 0, 0]);
    expect(Math.hypot(f.pw[0], f.pw[2] - BRAS.d1)).toBeCloseTo(PORTEE.max, 12);
  });
});
