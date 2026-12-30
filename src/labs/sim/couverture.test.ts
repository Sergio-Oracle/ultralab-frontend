import { describe, expect, it } from "vitest";
import { ORBITES, R_T, analyser, cercle, elevation, etat, fractionSurface, lambdaEmpreinte, periode } from "./couverture";

const [LEO, POLAIRE, GPS, GEO, MOLNIYA] = ORBITES;
describe("couverture d'un satellite", () => {
  it("périodes : 550 km ≈ 95,5 min, GPS ≈ 12 h, GEO = jour sidéral, Molniya ≈ 12 h", () => {
    expect(periode(LEO) / 60).toBeCloseTo(95.5, 0);
    expect(periode(GPS) / 3600).toBeCloseTo(11.97, 1);
    expect(periode(GEO)).toBeCloseTo(86164, -1);
    expect(periode(MOLNIYA) / 3600).toBeCloseTo(11.97, 1);
  });
  it("géostationnaire : altitude 35 786 km, immobile au-dessus de l'équateur (lat 0, lon constante)", () => {
    const a = etat(GEO, 0), b = etat(GEO, 40000);
    expect(Math.abs(a.alt - 35786)).toBeLessThan(10);
    expect(a.lat).toBeCloseTo(0, 6);
    expect(Math.abs(a.lon - b.lon)).toBeLessThan(0.01);
  });
  it("la latitude maximale est l'inclinaison (53° et 63,4°)", () => {
    for (const [o, i] of [[LEO, 53], [MOLNIYA, 63.4]] as const) {
      let m = 0;
      for (let t = 0; t < periode(o); t += 60) m = Math.max(m, etat(o, t).lat);
      expect(m).toBeCloseTo(i, 0);
    }
  });
  it("vitesse circulaire à 550 km : 7,6 km/s ; Molniya : très rapide au périgée, lente à l'apogée", () => {
    expect(etat(LEO, 0).v).toBeCloseTo(7.59, 1);
    const peri = etat(MOLNIYA, 0), apo = etat(MOLNIYA, periode(MOLNIYA) / 2);
    expect(peri.v).toBeGreaterThan(9);
    expect(apo.v).toBeLessThan(2);
    expect(apo.alt).toBeGreaterThan(39000);
    expect(peri.alt).toBeLessThan(700);
  });
  it("empreinte : géostationnaire à 0° d'élévation = 81,3° de demi-angle, 42,4 % de la surface", () => {
    expect(lambdaEmpreinte(35786, 0)).toBeCloseTo(81.3, 1);
    expect(fractionSurface(35786, 0)).toBeCloseTo(0.4244, 3);
    expect(lambdaEmpreinte(550, 10)).toBeLessThan(lambdaEmpreinte(550, 0));
  });
  it("élévation : zénith = 90°, horizon tangent = 0°", () => {
    expect(elevation([R_T + 500, 0, 0], 0, 0)).toBeCloseTo(90, 6);
    const lam = lambdaEmpreinte(500, 0) * (Math.PI / 180), r = R_T + 500;
    expect(elevation([r * Math.cos(lam), r * Math.sin(lam), 0], 0, 0)).toBeCloseTo(0, 4);
  });
  it("Dakar voit le géostationnaire placé à 0° en permanence, à environ 63° d'élévation", () => {
    const a = analyser(GEO, 0, 10, 6);
    expect(a.visible).toBe(1);
    expect(a.elMaxi).toBeGreaterThan(60);
    expect(a.elMaxi).toBeLessThan(67);
  });
  it("Tromsø ne voit pas le géostationnaire au-dessus de 15° d'élévation", () => {
    const a = analyser(GEO, 3, 15, 6);
    expect(a.visible).toBe(0);
    expect(a.passages.length).toBe(0);
    expect(a.trou).toBe(6 * 3600);
  });
  it("basse orbite : passages de quelques minutes, jamais en permanence", () => {
    const a = analyser(LEO, 0, 10, 24);
    expect(a.passages.length).toBeGreaterThan(2);
    expect(a.plusLong).toBeLessThan(15 * 60);
    expect(a.visible).toBeLessThan(0.1);
    expect(a.trou).toBeGreaterThan(3600);
  });
  it("Molniya : visible plus longtemps de Tromsø (qui voit les deux apogées) que de Paris, et jamais en permanence", () => {
    const t = analyser(MOLNIYA, 3, 10, 24), p = analyser(MOLNIYA, 1, 10, 24);
    expect(t.visible).toBeGreaterThan(0.7);
    expect(p.visible).toBeGreaterThan(0.4);
    expect(p.visible).toBeLessThan(0.8);
    expect(p.plusLong).toBeGreaterThan(8 * 3600);
    expect(t.visible).toBeGreaterThan(p.visible);
  });
  it("cercle d'empreinte : tous les points sont à λ du centre, y compris au pôle", () => {
    for (const [la, lo] of [[0, 0], [60, 20], [89, 0]]) {
      const lam = 20;
      for (const [p, l] of cercle(la, lo, lam)) {
        const c = Math.sin(la * Math.PI / 180) * Math.sin(p * Math.PI / 180) + Math.cos(la * Math.PI / 180) * Math.cos(p * Math.PI / 180) * Math.cos((l - lo) * Math.PI / 180);
        expect((Math.acos(Math.min(1, c)) * 180) / Math.PI).toBeCloseTo(lam, 4);
      }
    }
  });
  it("orbite polaire : atteint les pôles", () => {
    let m = 0;
    for (let t = 0; t < periode(POLAIRE); t += 30) m = Math.max(m, Math.abs(etat(POLAIRE, t).lat));
    expect(m).toBeGreaterThan(80);
  });
});
