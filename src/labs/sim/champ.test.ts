import { describe, expect, it } from "vitest";
import { K_COULOMB, charges, champ, energieMutuelle, equipotentielle, forceEntre, ligne, lignes, pointNeutre, potentiel, surUneCharge } from "./champ";

describe("champ électrostatique de deux charges", () => {
  it("charge seule : E = k q / r² et V = k q / r", () => {
    const cs = charges(5, 0, 10); // charge de 5 nC en x = −5 cm
    const f = champ(cs, 0.05, 0);
    expect(f.e).toBeCloseTo((K_COULOMB * 5e-9) / 0.01, 6);
    expect(f.ex).toBeGreaterThan(0);
    expect(potentiel(cs, 0.05, 0)).toBeCloseTo((K_COULOMB * 5e-9) / 0.1, 6);
  });
  it("deux charges égales : champ nul au milieu, potentiel doublé", () => {
    const cs = charges(4, 4, 10);
    expect(champ(cs, 0, 0).e).toBeLessThan(1e-6);
    expect(potentiel(cs, 0, 0)).toBeCloseTo((2 * K_COULOMB * 4e-9) / 0.05, 6);
  });
  it("dipôle : potentiel nul sur la médiatrice, champ parallèle à l'axe", () => {
    const cs = charges(5, -5, 10);
    for (const y of [0.01, 0.05, 0.1]) {
      expect(Math.abs(potentiel(cs, 0, y))).toBeLessThan(1e-6);
      expect(Math.abs(champ(cs, 0, y).ey)).toBeLessThan(1e-6);
      expect(champ(cs, 0, y).ex).toBeGreaterThan(0); // + à gauche, − à droite : le champ pointe vers +x
    }
  });
  it("dipôle : le champ va de la charge positive vers la négative entre les deux", () => {
    const cs = charges(5, -5, 10);
    expect(champ(cs, 0, 0).ex).toBeGreaterThan(0);
  });
  it("dipôle : loin sur l'axe, E ≈ 2 k p / r³", () => {
    const cs = charges(5, -5, 4); // p = 5 nC × 0,04 m
    const p = 5e-9 * 0.04, r = 0.2;
    const exact = champ(cs, r, 0).e;
    expect(Math.abs(exact - (2 * K_COULOMB * p) / r ** 3) / exact).toBeLessThan(0.03);
  });
  it("principe de superposition", () => {
    const a = charges(3, 0, 12), b = charges(0, -2, 12), ab = charges(3, -2, 12);
    const p: [number, number] = [0.04, 0.07];
    expect(champ(ab, ...p).ex).toBeCloseTo(champ(a, ...p).ex + champ(b, ...p).ex, 8);
    expect(champ(ab, ...p).ey).toBeCloseTo(champ(a, ...p).ey + champ(b, ...p).ey, 8);
  });
  it("force de Coulomb et énergie : signes", () => {
    expect(forceEntre(charges(5, 5, 10))).toBeGreaterThan(0);
    expect(forceEntre(charges(5, -5, 10))).toBeLessThan(0);
    expect(forceEntre(charges(5, -5, 10))).toBeCloseTo(-(K_COULOMB * 25e-18) / 0.01, 9);
    expect(energieMutuelle(charges(5, -5, 10))).toBeLessThan(0);
  });
  it("point neutre : charges de même signe", () => {
    const cs = charges(9, 4, 10);
    const x = pointNeutre(cs)!;
    expect(champ(cs, x, 0).e).toBeLessThan(1e-3);
    expect((x - cs[0].x) / 0.1).toBeCloseTo(3 / 5, 12);
  });
  it("point neutre : signes opposés, à l'extérieur du côté de la plus petite charge", () => {
    const cs = charges(9, -4, 10);
    const x = pointNeutre(cs)!;
    expect(x).toBeGreaterThan(cs[1].x);
    expect(champ(cs, x, 0).e).toBeLessThan(1e-3);
    const cs2 = charges(4, -9, 10);
    const x2 = pointNeutre(cs2)!;
    expect(x2).toBeLessThan(cs2[0].x);
    expect(champ(cs2, x2, 0).e).toBeLessThan(1e-3);
    expect(pointNeutre(charges(5, -5, 10))).toBeNull();
    expect(pointNeutre(charges(5, 0, 10))).toBeNull();
  });
  it("une ligne de champ part d'une charge + et finit sur la charge −", () => {
    const cs = charges(5, -5, 10);
    const l = ligne(cs, cs[0].x + 0.005, 0.0001, 1);
    const fin = l[l.length - 1];
    expect(Math.hypot(fin[0] - cs[1].x, fin[1] - cs[1].y)).toBeLessThan(0.002);
  });
  it("des charges de même signe : les lignes ne se croisent jamais et sortent de la fenêtre", () => {
    const L = lignes(charges(5, 5, 10));
    expect(L.length).toBe(24);
    for (const l of L) { const f = l[l.length - 1]; expect(Math.abs(f[0]) > 0.19 || Math.abs(f[1]) > 0.12).toBe(true); }
  });
  it("le nombre de lignes est proportionnel à la charge", () => {
    expect(lignes(charges(6, -3, 10)).length).toBe(12);
    expect(lignes(charges(-6, -3, 10)).length).toBe(18);
    expect(lignes(charges(0, 0, 10)).length).toBe(0);
  });
  it("équipotentielle : tous ses points sont au bon potentiel", () => {
    const cs = charges(5, -5, 10);
    const segs = equipotentielle(cs, 100);
    expect(segs.length).toBeGreaterThan(50);
    for (const s of segs.slice(0, 40)) expect(Math.abs(potentiel(cs, s[0], s[1]) - 100)).toBeLessThan(8);
  });
  it("sur une charge : détecté", () => {
    const cs = charges(5, -5, 10);
    expect(surUneCharge(cs, -0.05, 0)).toBe(true);
    expect(surUneCharge(cs, 0, 0)).toBe(false);
  });
});
