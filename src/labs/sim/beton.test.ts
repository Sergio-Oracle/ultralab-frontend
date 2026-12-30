import { describe, expect, it } from "vitest";
import { CLASSES, DIAMETRES, FYD, XI_LIM, poutre, type PoutreSetup } from "./beton";

const S = (o: Partial<PoutreSetup> = {}): PoutreSetup => ({ classe: 1, b: 250, h: 500, nb: 3, diam: 16, L: 5, q: 0, ...o });

describe("béton armé", () => {
  it("constantes : fyd = 434,8 MPa, ξ_lim = 0,617", () => {
    expect(FYD).toBeCloseTo(434.78, 2);
    expect(XI_LIM).toBeCloseTo(0.617, 3);
  });
  it("exemple à la main : C25, b = 250, h = 500, 3 Ø16 : d = 454, As = 603 mm², x = 78,7 mm, MRd = 110,8 kN·m", () => {
    const r = poutre(S());
    expect(r.d).toBe(454);
    expect(r.As).toBeCloseTo(603.19, 1);
    expect(r.fcd).toBeCloseTo(16.667, 3);
    expect(r.x).toBeCloseTo((603.19 * 434.78) / (0.8 * 250 * 16.667), 1);
    expect(r.x).toBeCloseTo(78.67, 1);
    expect(r.MRd).toBeCloseTo((603.19 * 434.78 * (454 - 0.4 * 78.67)) / 1e6, 1);
    expect(r.ductile).toBe(true);
  });
  it("poids propre : 25 kN/m³ × 0,25 × 0,5 = 3,125 kN/m", () => {
    expect(poutre(S()).g).toBeCloseTo(3.125, 6);
  });
  it("à la charge de rupture annoncée le taux vaut 1 ; un peu en dessous 'fissurée', un peu au-dessus 'rupture'", () => {
    const qr = poutre(S()).qRupture;
    expect(poutre(S({ q: qr })).taux).toBeCloseTo(1, 9);
    expect(poutre(S({ q: qr - 1 })).etat).toBe("fissurée");
    expect(poutre(S({ q: qr + 1 })).etat).toBe("rupture");
  });
  it("sans charge : seul le poids propre, section non fissurée pour cette poutre", () => {
    const r = poutre(S());
    expect(r.etat).toBe("non fissurée");
    expect(r.MEd).toBeCloseTo(1.35 * 3.125 * 25 / 8, 6);
  });
  it("le moment résistant croît avec la section d'acier et sature quand la section est sur-armée", () => {
    const M = (nb: number) => poutre(S({ nb, diam: 25 })).MRd;
    for (let n = 3; n <= 8; n++) expect(M(n)).toBeGreaterThan(M(n - 1) - 1e-9);
    expect(poutre(S({ nb: 2, diam: 25 })).ductile).toBe(true);
    const sur = poutre(S({ nb: 8, diam: 25 }));
    expect(sur.ductile).toBe(false);
    expect(sur.sigmaS).toBeLessThan(FYD);
    expect(sur.xi).toBeGreaterThan(XI_LIM - 1e-9);
  });
  it("continuité au passage sous-armé / sur-armé : pas de saut de moment résistant", () => {
    // balayage de la section d'acier : variation de MRd entre deux nombres de barres consécutifs raisonnable
    const v = [2, 3, 4, 5, 6, 7, 8].map((nb) => poutre(S({ nb, diam: 20 })).MRd);
    for (let i = 1; i < v.length; i++) expect(v[i] - v[i - 1]).toBeLessThan(0.5 * v[i - 1]);
    // et la formule de rupture fragile reste inférieure ou égale à ce qu'aurait donné un acier plastifié
    const r = poutre(S({ nb: 8, diam: 25 }));
    const plast = (r.As * FYD * (r.d - 0.4 * ((r.As * FYD) / (0.8 * 250 * r.fcd)))) / 1e6;
    expect(r.MRd).toBeLessThan(plast);
  });
  it("équilibre des forces dans le cas sur-armé : 0,8·b·x·fcd = As·σs", () => {
    const r = poutre(S({ nb: 8, diam: 25 }));
    expect(0.8 * 250 * r.x * r.fcd).toBeCloseTo(r.As * r.sigmaS, 3);
  });
  it("la hauteur agit plus que la classe de béton sur le moment résistant", () => {
    const base = poutre(S()).MRd;
    expect(poutre(S({ h: 600 })).MRd / base).toBeGreaterThan(1.15);
    expect(poutre(S({ classe: 4 })).MRd / base).toBeLessThan(1.05);
  });
  it("fissuration : Mcr = fctm·b·h²/6", () => {
    expect(poutre(S()).Mcr).toBeCloseTo((2.6 * 250 * 500 * 500) / 6 / 1e6, 6);
  });
  it("sections d'acier minimale et maximale", () => {
    const r = poutre(S());
    expect(r.AsMin).toBeCloseTo((0.26 * 2.6 * 250 * 454) / 500, 4);
    expect(r.AsMax).toBeCloseTo(0.04 * 250 * 500, 4);
    const p = poutre(S({ nb: 2, diam: 10, h: 700 }));
    expect(p.As).toBeLessThan(p.AsMin);
  });
  it("toutes les combinaisons : valeurs finies et positives", () => {
    for (let c = 0; c < CLASSES.length; c++) for (const diam of DIAMETRES) for (const nb of [2, 8]) for (const h of [300, 700]) {
      const r = poutre(S({ classe: c, diam, nb, h, b: 200, q: 100 }));
      expect(r.MRd).toBeGreaterThan(0);
      expect([r.x, r.xi, r.taux, r.qRupture].every(Number.isFinite)).toBe(true);
    }
  });
});
