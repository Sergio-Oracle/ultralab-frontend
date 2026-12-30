import { describe, expect, it } from "vitest";
import { ISOLANTS, MURS, RSE, RSI, couches, paroi, rosee, type ParoiSetup } from "./paroi";

const S = (o: Partial<ParoiSetup> = {}): ParoiSetup => ({ mur: 0, iso: 0, eIso: 0, pos: 0, Ti: 20, Te: 0, hr: 50, ...o });

describe("paroi", () => {
  it("béton plein sans isolant : R = 0,13 + 0,015/0,35 + 0,2/1,75 + 0,02/1 + 0,04", () => {
    const r = paroi(S());
    expect(r.Rtot).toBeCloseTo(RSI + 0.015 / 0.35 + 0.2 / 1.75 + 0.02 + RSE, 12);
    expect(r.U).toBeCloseTo(1 / r.Rtot, 12);
  });
  it("le flux est q = U·ΔT et se conserve : chaque chute de température = q·R de la couche", () => {
    const s = S({ mur: 1, iso: 1, eIso: 10, pos: 1, Ti: 22, Te: -3 });
    const r = paroi(s);
    expect(r.q).toBeCloseTo(r.U * 25, 10);
    expect(r.T[0]).toBeCloseTo(22 - r.q * RSI, 10);
    r.couches.forEach((c, i) => expect(r.T[i] - r.T[i + 1]).toBeCloseTo(r.q * c.R, 10));
    expect(r.Tse).toBeCloseTo(-3 + r.q * RSE, 10);
  });
  it("températures strictement décroissantes de l'intérieur vers l'extérieur quand Ti > Te", () => {
    const r = paroi(S({ iso: 3, eIso: 8, Ti: 20, Te: 5 }));
    for (let i = 1; i < r.T.length; i++) expect(r.T[i]).toBeLessThan(r.T[i - 1]);
  });
  it("climat chaud (Te > Ti) : le flux entre dans le bâtiment, signe négatif", () => {
    const r = paroi(S({ Ti: 26, Te: 38 }));
    expect(r.q).toBeLessThan(0);
    expect(r.T[0]).toBeGreaterThan(26);
  });
  it("l'isolant fait baisser U, avec des rendements décroissants", () => {
    const U = (e: number) => paroi(S({ iso: 1, eIso: e })).U;
    const gains = [0, 5, 10, 15, 20].map(U);
    for (let i = 1; i < gains.length; i++) expect(gains[i]).toBeLessThan(gains[i - 1]);
    expect(gains[0] - gains[1]).toBeGreaterThan(gains[1] - gains[2]);
    expect(gains[3] - gains[4]).toBeLessThan(gains[1] - gains[2]);
  });
  it("même épaisseur : le polyuréthane isole mieux que la laine de roche", () => {
    expect(paroi(S({ iso: 3, eIso: 10 })).U).toBeLessThan(paroi(S({ iso: 1, eIso: 10 })).U);
  });
  it("épaisseur ou type nul : aucun isolant ajouté ; la position n'a alors pas d'effet", () => {
    expect(couches(S({ iso: 1, eIso: 0 })).length).toBe(3);
    expect(couches(S({ iso: 0, eIso: 12 })).length).toBe(3);
    expect(paroi(S({ iso: 0, eIso: 12, pos: 1 })).U).toBeCloseTo(paroi(S()).U, 12);
  });
  it("U ne dépend pas de la position de l'isolant, les températures d'interface si", () => {
    const a = paroi(S({ iso: 1, eIso: 10, pos: 0 })), b = paroi(S({ iso: 1, eIso: 10, pos: 1 }));
    expect(a.U).toBeCloseTo(b.U, 12);
    expect(a.T[2]).not.toBeCloseTo(b.T[2], 2);
  });
  it("point de rosée de Magnus : 20 °C à 50 % → 9,3 °C ; 20 °C à 100 % → 20 °C", () => {
    expect(rosee(20, 50)).toBeCloseTo(9.3, 1);
    expect(rosee(20, 100)).toBeCloseTo(20, 6);
    expect(rosee(25, 60)).toBeCloseTo(16.7, 1);
  });
  it("isolation par l'intérieur : le mur porteur est plus froid qu'en isolation par l'extérieur", () => {
    const iti = paroi(S({ iso: 1, eIso: 10, pos: 0, Te: 0, hr: 70 })), ite = paroi(S({ iso: 1, eIso: 10, pos: 1, Te: 0, hr: 70 }));
    const mid = (r: ReturnType<typeof paroi>) => (r.T[2] + r.T[3]) / 2;
    expect(mid(iti)).toBeLessThan(mid(ite));
    expect(iti.froides.length).toBeGreaterThan(ite.froides.length);
    expect(iti.froides.length).toBeGreaterThan(0);
  });
  it("sans isolant à 20 °C intérieur et 0 °C dehors, la surface intérieure du béton plein reste sous 16 °C ; avec isolant elle s'en approche de 20", () => {
    expect(paroi(S()).Tsi).toBeLessThan(16);
    expect(paroi(S({ iso: 1, eIso: 12 })).Tsi).toBeGreaterThan(19);
  });
  it("toutes les combinaisons : valeurs finies", () => {
    for (let m = 0; m < MURS.length; m++) for (let i = 0; i < ISOLANTS.length; i++) for (const e of [0, 20]) for (const pos of [0, 1]) {
      const r = paroi(S({ mur: m, iso: i, eIso: e, pos, Te: -5, Ti: 28, hr: 90 }));
      expect(r.T.every(Number.isFinite) && Number.isFinite(r.U)).toBe(true);
    }
  });
});
