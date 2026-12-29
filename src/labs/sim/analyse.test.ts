import { describe, expect, it } from "vitest";
import { linearFit } from "./metrology";
import {
  CALO_SAMPLES, CALO_SPEED, D_TUBE, GLACE_SOLIDE, L_FUSION, MU, T_AMB, TAU_LOSS, VISC_BILLES, VISC_FLUIDS,
  balayage, caloAt, caloEq, caloRead, chrono, chute, concReelle, eps, etaStokes, etaVraie, lambdaMax, parois, spectro,
} from "./analyse";

describe("spectrophotomètre", () => {
  it("les maxima d'absorption sont ceux des solutions", () => {
    expect(Math.abs(lambdaMax(0) - 525)).toBeLessThan(6);
    expect(Math.abs(lambdaMax(1) - 664)).toBeLessThan(4);
    expect(lambdaMax(2)).toBeGreaterThan(780);
    expect(eps(0, lambdaMax(0))).toBeCloseTo(2400, 0);
    expect(eps(0, 525)).toBeGreaterThan(2300);
  });
  it("loi de Beer-Lambert : l'absorbance est proportionnelle à la concentration (blanc fait, A < 1,5)", () => {
    const x: number[] = [], y: number[] = [];
    for (let d = 0; d <= 4; d++) { x.push(concReelle(0, d)); y.push(spectro({ sol: 0, dil: d, lambda: 525, cuve: 0, zero: 1 }).A); }
    const f = linearFit(x, y);
    expect(f.slope / eps(0, 525)).toBeGreaterThan(0.98);
    expect(f.slope / eps(0, 525)).toBeLessThan(1.02);
    expect(f.r2).toBeGreaterThan(0.9998);
  });
  it("la lumière parasite écrase les absorbances élevées : la solution mère de bleu de méthylène sature", () => {
    const r = spectro({ sol: 1, dil: 0, lambda: 664, cuve: 0, zero: 1 });
    expect(r.Atrue).toBeGreaterThan(2);
    expect(r.A).toBeLessThan(r.Atrue - 0.05);
    expect(r.warn).toMatch(/au-dessus de 2/);
    const d = spectro({ sol: 1, dil: 2, lambda: 664, cuve: 0, zero: 1 });
    expect(Math.abs(d.A - d.Atrue)).toBeLessThan(0.01);
  });
  it("le blanc supprime la ligne de base ; les traces de doigts s'ajoutent quand même", () => {
    const sans = spectro({ sol: 0, dil: 5, lambda: 450, cuve: 0, zero: 0 }).A;
    const avec = spectro({ sol: 0, dil: 5, lambda: 450, cuve: 0, zero: 1 }).A;
    expect(sans - avec).toBeGreaterThan(0.03);
    const doigts = spectro({ sol: 0, dil: 5, lambda: 450, cuve: 1, zero: 1 }).A;
    expect(doigts - avec).toBeGreaterThan(0.015);
  });
  it("la cuve de 0,5 cm divise l'absorbance par deux", () => {
    const a = spectro({ sol: 0, dil: 1, lambda: 525, cuve: 0, zero: 1 }).A, b = spectro({ sol: 0, dil: 1, lambda: 525, cuve: 2, zero: 1 }).A;
    expect(b / a).toBeGreaterThan(0.48);
    expect(b / a).toBeLessThan(0.52);
  });
  it("le balayage retrouve le maximum et reste fini", () => {
    const b = balayage({ sol: 1, dil: 3, cuve: 0, zero: 1 });
    const i = b.A.indexOf(Math.max(...b.A));
    expect(Math.abs(b.l[i] - 664)).toBeLessThan(6);
    for (const v of b.A) expect(Number.isFinite(v)).toBe(true);
  });
  it("la concentration de la solution inconnue se retrouve par un étalonnage sur les solutions connues", () => {
    const x: number[] = [], y: number[] = [];
    for (let d = 0; d <= 4; d++) { x.push(0.0006 / 2 ** d); y.push(spectro({ sol: 0, dil: d, lambda: 525, cuve: 0, zero: 1 }).A); }
    const f = linearFit(x, y);
    const A = spectro({ sol: 3, dil: 1, lambda: 525, cuve: 0, zero: 1 }).A;
    const c = (A - f.intercept) / f.slope;
    expect(c / (3.7e-4 / 2)).toBeGreaterThan(0.97);
    expect(c / (3.7e-4 / 2)).toBeLessThan(1.03);
  });
});

describe("viscosimètre à chute de bille", () => {
  it("la viscosité décroît avec la température, ×2,8 de 20 à 10 °C pour la glycérine", () => {
    const r = etaVraie(0, 10) / etaVraie(0, 20);
    expect(r).toBeGreaterThan(2.5);
    expect(r).toBeLessThan(3.1);
    expect(etaVraie(0, 20)).toBeCloseTo(1.41, 6);
  });
  it("dans la glycérine (Re ≪ 1), la vitesse limite est celle de Stokes corrigée de la paroi", () => {
    const r = chute({ fluid: 0, bille: 1, T: 20 });
    expect(r.Re).toBeLessThan(0.5);
    const v = r.vStokes * parois(r.d);
    expect(Math.abs(r.v / v - 1)).toBeLessThan(0.05);
  });
  it("sans correction de paroi, la viscosité déduite d'une grosse bille est trop forte ; avec, elle est correcte à 15 % (Re non négligeable)", () => {
    const r = chute({ fluid: 0, bille: 2, T: 20 });
    const sans = etaStokes(2, 0, r.t), avec = etaStokes(2, 0, r.t, true);
    expect(sans).toBeGreaterThan(r.eta * 1.5);
    expect(Math.abs(avec / r.eta - 1)).toBeLessThan(0.15);
  });
  it("la correction de paroi est plus forte pour une bille plus grosse", () => {
    expect(parois(0.002)).toBeGreaterThan(parois(0.004));
    expect(parois(0.004)).toBeGreaterThan(parois(0.006));
    expect(D_TUBE).toBeGreaterThan(0.006);
  });
  it("dans l'huile avec une bille de 4 mm, le nombre de Reynolds dépasse 10 : Stokes ne s'applique plus", () => {
    const r = chute({ fluid: 1, bille: 1, T: 20 });
    expect(r.Re).toBeGreaterThan(10);
    expect(r.v).toBeLessThan(r.vStokes * 0.4);
  });
  it("le chronomètre à main fluctue de quelques centièmes à quelques dixièmes de seconde, sans biais", () => {
    const s = { fluid: 0, bille: 1, T: 20 };
    const vrai = chute(s).t;
    const x = Array.from({ length: 200 }, (_, n) => chrono(s, n + 1));
    const m = x.reduce((a, b) => a + b, 0) / x.length;
    expect(Math.abs(m - vrai)).toBeLessThan(0.03);
    expect(new Set(x).size).toBeGreaterThan(5);
  });
  it("une bille de verre tombe plus lentement qu'une bille d'acier de même diamètre", () => {
    expect(chute({ fluid: 0, bille: 3, T: 20 }).t).toBeGreaterThan(chute({ fluid: 0, bille: 1, T: 20 }).t * 2);
    expect(VISC_BILLES.length + VISC_FLUIDS.length).toBe(7);
  });
});

describe("calorimètre", () => {
  const S = { ech: 0, me: 200, Tech: 70, agit: 1 };
  it("bilan énergétique : l'eau chaude de 100 g à 70 °C dans 200 g d'eau + valeur en eau", () => {
    const Teq = caloEq(S);
    const Cw = (200 + MU) * 4.186, Cs = 100 * 4.186;
    const attendu = (Cw * T_AMB + Cs * (70 - 0.5)) / (Cw + Cs);
    expect(Teq).toBeCloseTo(attendu, 9);
    expect(Teq).toBeGreaterThan(T_AMB);
    expect(Teq).toBeLessThan(70);
  });
  it("la température monte vers l'équilibre puis décroît lentement par les pertes", () => {
    const Teq = caloEq(S);
    const t60 = caloAt(S, 60), t600 = caloAt(S, 600), t3000 = caloAt(S, 3000);
    expect(t60).toBeGreaterThan(Teq - 0.6);
    expect(t60).toBeLessThan(Teq + 1e-9);
    expect(t600).toBeLessThan(t60);
    expect(t3000).toBeLessThan(t600);
    expect(t3000).toBeGreaterThan(T_AMB);
  });
  it("sans agitation, la mise en équilibre est beaucoup plus lente", () => {
    expect(caloAt({ ...S, agit: 0 }, 60)).toBeLessThan(caloAt(S, 60) - 1);
  });
  it("la pente des pertes est celle de la loi de Newton : (Teq − T_amb)/τ", () => {
    const t1 = caloAt(S, 1000), t2 = caloAt(S, 1100);
    const pente = (t2 - t1) / 100, T = (t1 + t2) / 2;
    expect(Math.abs(pente / (-(T - T_AMB) / TAU_LOSS) - 1)).toBeLessThan(0.02);
  });
  it("la glace fond et refroidit l'eau sous la température ambiante ; la glace pesée contient de l'eau liquide", () => {
    const g = { ech: 5, me: 200, Tech: 70, agit: 1 };
    const Teq = caloEq(g);
    expect(Teq).toBeLessThan(T_AMB - 5);
    expect(Teq).toBeGreaterThan(0);
    // L apparente déduite par un étudiant qui ignore l'eau de surface est GLACE_SOLIDE · L (5 % trop faible)
    const Cw = (g.me + MU) * 4.186;
    const L = (Cw * (T_AMB - Teq) - 30 * 4.186 * Teq) / 30;
    expect(L).toBeCloseTo(GLACE_SOLIDE * L_FUSION, 6);
  });
  it("la capacité massique du cuivre se retrouve à partir de la température d'équilibre (avec la valeur en eau)", () => {
    const c = { ech: 1, me: 200, Tech: 90, agit: 1 };
    const Teq = caloEq(c);
    const Cw = (c.me + MU) * 4.186;
    const cc = (Cw * (Teq - T_AMB)) / (150 * (c.Tech - TRANSF - Teq));
    expect(cc).toBeCloseTo(0.385, 3);
  });
  it("constantes cohérentes", () => {
    expect(CALO_SPEED).toBeGreaterThan(1);
    expect(CALO_SAMPLES.length).toBe(6);
  });
  it("lecture au 1/10 de degré, finie", () => {
    const r = caloRead(S, 31.234, 30);
    expect(Math.abs(r * 10 - Math.round(r * 10))).toBeLessThan(1e-6);
    expect(Math.abs(r - 31.234)).toBeLessThan(0.1);
  });
});
const TRANSF = 0.5;
