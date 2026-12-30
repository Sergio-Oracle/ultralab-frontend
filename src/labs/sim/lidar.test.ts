import { describe, expect, it } from "vitest";
import { CARTES, balayer, cibleMinimale, deuxBalayages, droitesEtMur, extraire, icp, lancer, rayonsParCercle, rayonsSurObjet, resumeBruit } from "./lidar";

describe("lidar 2D", () => {
  it("lancer de rayon : distances aux quatre murs de la salle", () => {
    const c = CARTES[0];
    expect(lancer(c, 2, 3, Math.PI)).toBeCloseTo(2, 9);
    expect(lancer(c, 2, 3, Math.PI / 2)).toBeCloseTo(3, 9);
    expect(lancer(c, 2, 3, -Math.PI / 2)).toBeCloseTo(3, 9);
    expect(lancer(c, 2, 3, 0)).toBeCloseTo(6, 9);
    expect(lancer(c, 2, 1.6, 0)).toBeCloseTo(2.5, 9); // face ouest de la table (x = 4,5)
  });
  it("lancer de rayon sur un cercle", () => {
    const c = { ...CARTES[2], murs: [], cercles: [{ x: 5, y: 0, r: 1 }] };
    expect(lancer(c, 0, 0, 0)).toBeCloseTo(4, 9);
    expect(lancer(c, 0, 0, Math.PI)).toBe(Infinity);
  });
  it("sans bruit, les distances mesurées sont les distances vraies", () => {
    const A = balayer(CARTES[0], CARTES[0].depart, { res: 1, portee: 10, sigma: 0, seed: 1 });
    expect(A.length).toBe(360);
    for (const p of A) expect(p.d).toBeCloseTo(p.vrai, 12);
  });
  it("au-delà de la portée : pas d'écho", () => {
    const A = balayer(CARTES[0], CARTES[0].depart, { res: 1, portee: 3, sigma: 0, seed: 1 });
    expect(A.some((p) => p.d === null)).toBe(true);
    expect(A.filter((p) => p.d !== null).length).toBeLessThan(360);
  });
  it("l'écart-type du bruit retrouve la consigne", () => {
    const A = balayer(CARTES[0], CARTES[0].depart, { res: 0.5, portee: 10, sigma: 3, seed: 7 });
    const { sd } = resumeBruit(A);
    expect(Math.abs(sd * 100 - 3)).toBeLessThan(0.4);
  });
  it("même graine, même balayage", () => {
    const r = { res: 1, portee: 10, sigma: 2, seed: 5 };
    expect(balayer(CARTES[0], CARTES[0].depart, r)).toEqual(balayer(CARTES[0], CARTES[0].depart, r));
  });
  it("nombre de rayons sur un poteau et formule", () => {
    expect(rayonsSurObjet(0.1, 2, 1)).toBeCloseTo(2.865, 2);
    expect(cibleMinimale(10, 1)).toBeCloseTo(0.1745, 3);
    const n = rayonsParCercle(CARTES[2], CARTES[2].depart, 0.5, 10);
    expect(n[0]).toBeGreaterThan(n[3]);
    expect(rayonsParCercle(CARTES[2], CARTES[2].depart, 0.5, 3)[1]).toBe(0);
  });
  it("extraction de droites : les murs de face sont retrouvés", () => {
    const A = balayer(CARTES[2], CARTES[2].depart, { res: 0.5, portee: 20, sigma: 0, seed: 1 });
    const d = extraire(A, 0.03);
    const nord = d.find((x) => Math.abs(x.dist - 3) < 0.01 && Math.abs(x.normale - Math.PI / 2) < 0.05);
    expect(nord).toBeDefined();
    expect(nord!.longueur).toBeGreaterThan(8);
  });
  it("mur de face : écart quadratique de l'ordre du bruit", () => {
    const { A } = deuxBalayages({ carte: 0, res: 1, portee: 10, sigma: 2, dep: 0.5, tirage: 1 });
    const { face } = droitesEtMur(A, 2);
    expect(face).toBeDefined();
    expect(face!.rms * 100).toBeLessThan(3);
    expect(face!.rms * 100).toBeGreaterThan(0.5);
  });
  it("ICP dans la salle : déplacement retrouvé à 2 cm près", () => {
    for (const dep of [0.3, 0.6, 1]) {
      const { A, B } = deuxBalayages({ carte: 0, res: 1, portee: 10, sigma: 2, dep, tirage: 1 });
      const r = icp(A, B);
      expect(Math.abs(r.tx - dep)).toBeLessThan(0.02);
      expect(Math.abs(r.ty)).toBeLessThan(0.02);
      expect(Math.abs(r.th)).toBeLessThan(0.01);
    }
  });
  it("ICP dans le couloir : le déplacement le long de l'axe n'est pas vu", () => {
    const { A, B } = deuxBalayages({ carte: 1, res: 1, portee: 10, sigma: 2, dep: 1, tirage: 1 });
    const r = icp(A, B);
    expect(Math.abs(r.tx)).toBeLessThan(0.1);
  });
});
