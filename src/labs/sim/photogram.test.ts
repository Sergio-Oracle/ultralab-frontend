import { describe, expect, it } from "vitest";
import { CAPTEUR, PIXEL, plan, type PhotoSetup } from "./photogram";

const S = (o: Partial<PhotoSetup> = {}): PhotoSetup => ({ site: 1, H: 50, f: 9, ovL: 80, ovT: 60, sigma: 0.5, graine: 1, ...o });
describe("photogrammétrie", () => {
  it("taille du pixel : 13,2 mm / 5472 px", () => {
    expect(PIXEL).toBeCloseTo(0.0024123, 6);
  });
  it("GSD = H p / f : 50 m, 9 mm → 1,34 cm par pixel", () => {
    expect(plan(S()).gsd).toBeCloseTo(0.013402, 5);
  });
  it("le GSD est proportionnel à l'altitude et inversement à la focale", () => {
    expect(plan(S({ H: 100 })).gsd / plan(S()).gsd).toBeCloseTo(2, 9);
    expect(plan(S({ f: 18 })).gsd / plan(S()).gsd).toBeCloseTo(0.5, 9);
  });
  it("emprise : pixels × GSD", () => {
    const p = plan(S());
    expect(p.a).toBeCloseTo(p.gsd * CAPTEUR.ny, 9);
    expect(p.b).toBeCloseTo(p.gsd * CAPTEUR.nx, 9);
    expect(p.b / p.a).toBeCloseTo(1.5, 9);
  });
  it("base et espacement : emprise × (1 − recouvrement)", () => {
    const p = plan(S());
    expect(p.B).toBeCloseTo(p.a * 0.2, 9);
    expect(p.E).toBeCloseTo(p.b * 0.4, 9);
  });
  it("la zone est couverte : les photos couvrent la longueur et la largeur", () => {
    for (const site of [0, 1, 2]) for (const H of [30, 60, 120]) {
      const p = plan(S({ site, H }));
      const L = [40, 100, 300][site], l = [30, 60, 200][site];
      expect(p.a + (p.parLigne - 1) * p.B).toBeGreaterThanOrEqual(L - 1e-6);
      expect(p.b + (p.lignes - 1) * p.E).toBeGreaterThanOrEqual(l - 1e-6);
      expect(p.photos).toBe(p.lignes * p.parLigne);
    }
  });
  it("monter fait baisser le nombre de photos et dégrade la précision", () => {
    const bas = plan(S({ H: 30 })), haut = plan(S({ H: 90 }));
    expect(haut.photos).toBeLessThan(bas.photos);
    expect(haut.gsd).toBeGreaterThan(bas.gsd);
    expect(haut.sigmaZ).toBeGreaterThan(bas.sigmaZ);
  });
  it("σZ = (H/B)·GSD·σpx ; elle est proportionnelle à σpx", () => {
    const p = plan(S());
    expect(p.sigmaZ).toBeCloseTo((50 / p.B) * p.gsd * 0.5, 9);
    expect(plan(S({ sigma: 1 })).sigmaZ / p.sigmaZ).toBeCloseTo(2, 9);
  });
  it("plus de recouvrement longitudinal : base plus courte, précision en Z moins bonne, plus de photos", () => {
    const a = plan(S({ ovL: 60 })), b = plan(S({ ovL: 90 }));
    expect(b.B).toBeLessThan(a.B);
    expect(b.sigmaZ).toBeGreaterThan(a.sigmaZ);
    expect(b.photos).toBeGreaterThan(a.photos);
  });
  it("nombre d'images qui voient un point : 80 % / 60 % → 12,5", () => {
    expect(plan(S()).vues).toBeCloseTo(12.5, 9);
    expect(plan(S({ ovL: 60, ovT: 40 })).vues).toBeCloseTo(1 / (0.4 * 0.6), 9);
  });
  it("intervalle minimal entre photos : 80 % de recouvrement à 30 m est impossible à 5 m/s", () => {
    expect(plan(S({ H: 30 })).intervalleOk).toBe(false);
    expect(plan(S({ H: 80, ovL: 70 })).intervalleOk).toBe(true);
  });
  it("durée de vol = distance / 5 m/s ; la cité de 300 × 200 m à 20 m avec 80 % de recouvrement latéral dépasse l'autonomie", () => {
    const p = plan(S({ site: 2, H: 20, ovT: 80 }));
    expect(p.duree).toBeCloseTo(p.distance / 5, 9);
    expect(p.autonomieOk).toBe(false);
    expect(plan(S({ site: 0 })).autonomieOk).toBe(true);
  });
  it("points de contrôle simulés : l'erreur quadratique moyenne est de l'ordre de σZ, et change avec la graine", () => {
    const p = plan(S());
    expect(p.rmse / p.sigmaZ).toBeGreaterThan(0.7);
    expect(p.rmse / p.sigmaZ).toBeLessThan(1.3);
    expect(plan(S({ graine: 2 })).rmse).not.toBe(p.rmse);
    expect(plan(S()).rmse).toBe(p.rmse);
  });
  it("toutes les valeurs sont finies sur la grille de réglages", () => {
    for (const site of [0, 1, 2]) for (const H of [20, 60, 120]) for (const f of [8, 20, 35]) for (const ovL of [50, 90]) for (const ovT of [40, 80]) {
      const p = plan(S({ site, H, f, ovL, ovT }));
      for (const v of Object.values(p)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
    }
  });
});
