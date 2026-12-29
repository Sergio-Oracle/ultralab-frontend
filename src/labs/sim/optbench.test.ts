import { describe, expect, it } from "vitest";
import {
  F_DIV, GRATINGS, LENSES, MICH_SOURCES, NOMINAL_N, Z_DIRECT, brouillageDoublet, ecranNet, goniometre, lambdaFromAngle, lambdaMichelson, michelson, optics, periodeContraste, traitsFromAngle,
} from "./optbench";

describe("banc d'optique", () => {
  it("l'écran placé à la position de l'image donne une image nette et inversée, de grandissement −p'/p", () => {
    const s = { lens: 1, xl: 35, xe: 0, diaph: 0, mode: 0 };
    const xe = ecranNet(s)!;
    const r = optics({ ...s, xe });
    expect(r.net).toBe(true);
    expect(r.blur).toBeLessThan(1e-9);
    expect(r.gamma).toBeCloseTo(r.pImg / r.p, 9);
    expect(1 / r.p + 1 / r.pImg).toBeCloseTo(1 / LENSES[1].f, 9);
  });
  it("hors de la zone de netteté l'image est floue, et la zone est plus large diaphragme fermé", () => {
    const s = { lens: 1, xl: 35, xe: 0, diaph: 0, mode: 0 };
    const xe = ecranNet(s)!;
    expect(optics({ ...s, xe: xe + 2 }).net).toBe(false);
    const open = optics({ ...s, xe }).zone, closed = optics({ ...s, xe, diaph: 1 }).zone;
    expect(closed).toBeCloseTo(3 * open, 9);
    expect(optics({ ...s, xe: xe + 0.5, diaph: 1 }).net).toBe(true);
  });
  it("objet à l'intérieur de la focale : pas d'image réelle", () => {
    expect(optics({ lens: 2, xl: 15, xe: 60, diaph: 0, mode: 0 }).real).toBe(false);
  });
  it("autocollimation : l'image revient sur l'objet quand la lentille est à une focale", () => {
    for (let l = 0; l < 4; l++) {
      const f = LENSES[l].f;
      expect(optics({ lens: l, xl: f, xe: 0, diaph: 0, mode: 1 }).blur).toBeLessThan(1e-9);
      expect(optics({ lens: l, xl: f + 1, xe: 0, diaph: 0, mode: 1 }).net).toBe(false);
    }
  });
  it("Bessel : à distance D ≥ 4f fixée, deux positions de lentille donnent une image nette et f = (D² − d²)/4D", () => {
    const f = LENSES[1].f, D = 90;
    const disc = Math.sqrt(D * D - 4 * D * f);
    const l1 = (D - disc) / 2, l2 = (D + disc) / 2;
    for (const xl of [l1, l2]) expect(optics({ lens: 1, xl, xe: D, diaph: 0, mode: 0 }).net).toBe(true);
    const d = l2 - l1;
    expect((D * D - d * d) / (4 * D)).toBeCloseTo(f, 9);
  });
  it("doublet accolé : focale équivalente 1/f = 1/f1 + 1/f2", () => {
    expect(1 / LENSES[3].f).toBeCloseTo(1 / LENSES[0].f + 1 / F_DIV, 9);
    expect(LENSES[3].f).toBeGreaterThan(LENSES[0].f);
  });
});

describe("goniomètre à réseau", () => {
  it("(lecture droite − lecture gauche)/2 donne l'angle de diffraction, et la raie verte du mercure donne le pas du réseau", () => {
    const g = goniometre({ src: 0, raie: 2, ordre: 1, reseau: 1, incid: 0 });
    const th = Math.asin((546.1 * 601.8) / 1e6) * (180 / Math.PI);
    expect(Math.abs(g.demi - th)).toBeLessThan(0.02);
    expect(Math.abs(traitsFromAngle(g.demi, 546.1, 1) - 601.8)).toBeLessThan(3);
    expect(g.zero).toBeCloseTo(Z_DIRECT, 1);
  });
  it("à l'ordre 2 l'écart des deux lectures double environ la deviation ; l'ordre est absent quand mλ/a ≥ 1", () => {
    expect(goniometre({ src: 0, raie: 2, ordre: 3, reseau: 2, incid: 0 }).exists).toBe(false);
    expect(goniometre({ src: 0, raie: 2, ordre: 2, reseau: 1, incid: 0 }).exists).toBe(true);
  });
  it("un réseau mal réglé fausse le demi-écart de quelques minutes d'arc", () => {
    const ok = goniometre({ src: 0, raie: 0, ordre: 1, reseau: 1, incid: 0 }).demi;
    const bad = goniometre({ src: 0, raie: 0, ordre: 1, reseau: 1, incid: 1 }).demi;
    expect((bad - ok) * 60).toBeGreaterThan(2);
  });
  it("la longueur d'onde retrouvée pour la lampe inconnue est dans l'incertitude à partir du pas mesuré", () => {
    const N = 601.8;
    for (let r = 0; r < 4; r++) {
      const g = goniometre({ src: 1, raie: r, ordre: 1, reseau: 1, incid: 0 });
      expect(Math.abs(lambdaFromAngle(g.demi, N, 1) - g.nm)).toBeLessThan(1);
    }
  });
  it("le doublet jaune du mercure est séparé de plusieurs minutes d'arc à l'ordre 2 avec 600 traits/mm", () => {
    const g = goniometre({ src: 0, raie: 3, ordre: 2, reseau: 1, incid: 0 });
    expect(g.doublet!).toBeGreaterThan(5);
    expect(goniometre({ src: 0, raie: 3, ordre: 1, reseau: 1, incid: 0 }).doublet!).toBeLessThan(g.doublet!);
    expect(goniometre({ src: 0, raie: 3, ordre: 2, reseau: 2, incid: 0 }).exists).toBe(false);
  });
  it("les réseaux réels diffèrent légèrement des valeurs marquées", () => {
    GRATINGS.forEach((g, i) => { expect(g.N).not.toBe(NOMINAL_N[i]); expect(Math.abs(g.N / NOMINAL_N[i] - 1)).toBeLessThan(0.005); });
  });
});

describe("interféromètre de Michelson", () => {
  it("N anneaux défilent pour un déplacement Δd = Nλ/2 : le laser rouge donne 632,8 nm", () => {
    const m = michelson({ src: 0, x: 100, reglage: 0, ref: 0 });
    expect(lambdaMichelson(100, m.N)).toBeCloseTo(632.8, 0);
    expect(m.N).toBeCloseTo((2 * 100 * 1000) / 632.8, 0);
  });
  it("la vis lit 0,4 % de trop : la longueur d'onde déduite de la lecture est 0,4 % trop grande", () => {
    const m = michelson({ src: 0, x: 200, reglage: 0, ref: 0 });
    expect(lambdaMichelson(m.lecture, m.N) / 632.8 - 1).toBeGreaterThan(0.002);
    expect(lambdaMichelson(m.lecture, m.N) / 632.8 - 1).toBeLessThan(0.007);
  });
  it("sodium : brouillage à e ≈ 144,7 µm et période de 289,4 µm, d'où Δλ = λ²/(2Δe) ≈ 0,6 nm", () => {
    expect(brouillageDoublet()).toBeCloseTo(144.7, 0);
    expect(periodeContraste()).toBeCloseTo(289.4, 0);
    const lam = 589.3;
    expect((lam * lam) / (2 * periodeContraste() * 1000)).toBeCloseTo(0.6, 1);
    const xb = brouillageDoublet() - 40;
    expect(michelson({ src: 2, x: xb, reglage: 0, ref: 0 }).contraste).toBeLessThan(0.01);
    expect(michelson({ src: 2, x: xb + periodeContraste() / 2, reglage: 0, ref: 0 }).contraste).toBeGreaterThan(0.99);
    expect(MICH_SOURCES[0].lines.length).toBe(1);
  });
});
