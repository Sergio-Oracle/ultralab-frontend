import { describe, expect, it } from "vitest";
import { VILLES, dateDuJour, declinaison, instant, jour, leverCoucher, mois, position, type SolSetup } from "./soleil";

const S = (o: Partial<SolSetup> = {}): SolSetup => ({ ville: 0, jour: 172, heure: 12, orient: 2, debord: 0, ...o });
const DAKAR = 0, PARIS = 3, QUITO = 4, JOBURG = 5;

describe("soleil", () => {
  it("déclinaison : solstices ±23,45°, équinoxes proches de 0", () => {
    expect(declinaison(172)).toBeCloseTo(23.45, 1);
    expect(declinaison(355)).toBeCloseTo(-23.45, 1);
    expect(Math.abs(declinaison(80))).toBeLessThan(0.7);
    expect(Math.abs(declinaison(264))).toBeLessThan(0.7);
  });
  it("hauteur à midi = 90° − latitude + déclinaison (Paris, solstices)", () => {
    expect(position(48.9, 172, 12).hauteur).toBeCloseTo(90 - 48.9 + declinaison(172), 6);
    expect(position(48.9, 355, 12).hauteur).toBeCloseTo(90 - 48.9 + declinaison(355), 6);
    expect(position(48.9, 172, 12).hauteur).toBeCloseTo(64.55, 1);
    expect(position(48.9, 355, 12).hauteur).toBeCloseTo(17.65, 1);
  });
  it("à midi le soleil est au sud (azimut 0), ou au nord (180) quand la déclinaison dépasse la latitude", () => {
    expect(position(48.9, 172, 12).azimut).toBeCloseTo(0, 6);
    expect(Math.abs(position(14.7, 172, 12).azimut)).toBeCloseTo(180, 6);
    expect(position(14.7, 355, 12).azimut).toBeCloseTo(0, 6);
  });
  it("le matin le soleil est à l'est (azimut négatif), l'après-midi à l'ouest", () => {
    expect(position(14.7, 80, 9).azimut).toBeLessThan(-30);
    expect(position(14.7, 80, 15).azimut).toBeGreaterThan(30);
    expect(position(14.7, 80, 9).azimut).toBeCloseTo(-position(14.7, 80, 15).azimut, 6);
  });
  it("durée du jour : 12 h à l'équateur toute l'année, Paris ≈ 16 h 05 en juin et ≈ 8 h 15 en décembre", () => {
    for (const n of [1, 80, 172, 266, 355]) expect(leverCoucher(-0.2, n).duree).toBeGreaterThan(11.9);
    expect(leverCoucher(48.9, 172).duree).toBeCloseTo(16.1, 0);
    expect(leverCoucher(48.9, 355).duree).toBeCloseTo(7.9, 0);
  });
  it("soleil de minuit et nuit polaire", () => {
    expect(leverCoucher(80, 172).duree).toBe(24);
    expect(leverCoucher(80, 355).duree).toBe(0);
    expect(leverCoucher(80, 355).lever).toBeNull();
  });
  it("Dakar : le soleil est presque au zénith deux fois par an (déclinaison = latitude)", () => {
    const hauts = Array.from({ length: 365 }, (_, i) => ({ n: i + 1, h: position(14.7, i + 1, 12).hauteur })).filter((x) => x.h > 89.5);
    expect(hauts.length).toBeGreaterThan(1);
    const pics = hauts.filter((x, i, a) => i === 0 || x.n - a[i - 1].n > 30);
    expect(pics.length).toBe(2);
    expect(pics[0].n).toBeGreaterThan(110);
    expect(pics[0].n).toBeLessThan(130);
    expect(pics[1].n).toBeGreaterThan(210);
    expect(pics[1].n).toBeLessThan(230);
  });
  it("nuit : aucun éclairement", () => {
    const i = instant(S({ heure: 2 }));
    expect([i.direct, i.diffus, i.total, i.Gdn]).toEqual([0, 0, 0, 0]);
  });
  it("Paris, façade sud, 21 décembre à midi : direct ≈ A·exp(−B/sinβ)·cosβ", () => {
    const i = instant(S({ ville: PARIS, jour: 355, orient: 2 }));
    const b = i.hauteur * (Math.PI / 180);
    expect(i.direct).toBeCloseTo(i.Gdn * Math.cos(b), 6);
    expect(i.Gdn).toBeGreaterThan(600);
    expect(i.Gdn).toBeLessThan(1100);
  });
  it("façade tournée vers le soleil au soleil bas : éclairement direct élevé, façade opposée : seulement le diffus", () => {
    const est = instant(S({ jour: 80, heure: 8, orient: 1 })), ouest = instant(S({ jour: 80, heure: 8, orient: 3 }));
    expect(est.direct).toBeGreaterThan(400);
    expect(ouest.direct).toBe(0);
    expect(ouest.total).toBeGreaterThan(0);
    expect(est.diffus).toBeCloseTo(ouest.diffus, 9);
  });
  it("débord : exemple de manuel à Paris, 0,67 m ombre toute la fenêtre sud au solstice d'été et à peine celle d'hiver", () => {
    const ete = instant(S({ ville: PARIS, jour: 172, orient: 2, debord: 0.7 })), hiver = instant(S({ ville: PARIS, jour: 355, orient: 2, debord: 0.7 }));
    expect(ete.ombre).toBe(1);
    expect(hiver.ombre).toBeLessThan(0.05);
    expect(instant(S({ ville: PARIS, jour: 172, debord: 0 })).ombre).toBe(0);
  });
  it("l'ombre croît avec la profondeur du débord", () => {
    let prev = -1;
    for (const d of [0, 0.2, 0.4, 0.6, 1, 1.5]) {
      const o = instant(S({ ville: PARIS, jour: 100, debord: d })).ombre;
      expect(o).toBeGreaterThanOrEqual(prev);
      prev = o;
    }
  });
  it("énergie journalière : le débord ne la fait que diminuer ; sans débord elle est identique", () => {
    const j0 = jour(S({ ville: PARIS, jour: 172, debord: 0 })), j1 = jour(S({ ville: PARIS, jour: 172, debord: 0.7 }));
    expect(j0.energieAvecDebord).toBeCloseTo(j0.energie, 9);
    expect(j1.energieAvecDebord).toBeLessThan(j0.energie);
    expect(j0.energie).toBeGreaterThan(0.5);
    expect(j0.energie).toBeLessThan(8);
  });
  it("Dakar en juin : la façade nord reçoit plus que la façade sud (le soleil est au nord de midi) ; en décembre c'est l'inverse", () => {
    const e = (n: number, o: number) => jour(S({ jour: n, orient: o })).energie;
    expect(e(172, 0)).toBeGreaterThan(e(172, 2));
    expect(e(355, 2)).toBeGreaterThan(e(355, 0));
  });
  it("hémisphère sud : les saisons sont inversées", () => {
    expect(position(-26.2, 355, 12).hauteur).toBeGreaterThan(position(-26.2, 172, 12).hauteur + 30);
    expect(Math.abs(position(-26.2, 355, 12).azimut)).toBeCloseTo(180, 6);
  });
  it("mois et dates", () => {
    expect([mois(1), mois(31), mois(32), mois(365)]).toEqual([0, 0, 1, 11]);
    expect(dateDuJour(172)).toBe("21 juin");
    expect(dateDuJour(1)).toBe("1er janvier");
    expect(VILLES.length).toBe(6);
    expect(QUITO).toBe(4);
    expect(JOBURG).toBe(5);
    expect(DAKAR).toBe(0);
  });
  it("toutes les orientations, jours et heures : valeurs finies", () => {
    for (let o = 0; o < 4; o++) for (let v = 0; v < 6; v++) for (const n of [1, 100, 200, 300, 365]) for (const h of [5, 9, 12, 15, 19]) {
      const i = instant({ ville: v, jour: n, heure: h, orient: o, debord: 2 });
      expect([i.hauteur, i.azimut, i.total, i.ombre].every(Number.isFinite)).toBe(true);
      expect(i.ombre).toBeGreaterThanOrEqual(0);
      expect(i.ombre).toBeLessThanOrEqual(1);
    }
  });
});
