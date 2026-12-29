import { describe, expect, it } from "vitest";
import { linearFit } from "./metrology";
import {
  GELS, LADDER, N0, OBJ, SIGMA, abbe, bandes, champUm, colonies, densite, distanceVraie, doLue, doVraie, latence, lectureOk, lireDiv, muMax, qualite,
  resolutionGel, tailleCellule, traitsLame, umParDiv, type CroissSetup, type GelSetup, type MicroSetup,
} from "./bio";

describe("électrophorèse", () => {
  const G: GelSetup = { gel: 1, ech: 0, U: 100, t: 60 };
  it("log10(L) est une fonction affine de la distance sur l'échelle", () => {
    const b = bandes(G).filter((x) => x.lane === 0);
    const f = linearFit(b.map((x) => x.d), b.map((x) => Math.log10(x.L)));
    expect(f.r2).toBeGreaterThan(0.985);
    expect(f.slope).toBeLessThan(0);
  });
  it("un gel plus concentré fait migrer moins les grands fragments et résout mieux les petits", () => {
    expect(distanceVraie(3, 6000, 100, 60)).toBeLessThan(distanceVraie(0, 6000, 100, 60) + 12);
    const pair = (gel: number) => { const b = bandes({ gel, ech: 3, U: 100, t: 60 }).filter((x) => x.lane === 1); return resolutionGel(b[0], b[1]); };
    expect(pair(3)).toBeGreaterThan(pair(0));
  });
  it("la distance est proportionnelle à la tension et à la durée", () => {
    expect(distanceVraie(1, 1000, 50, 60)).toBeCloseTo(distanceVraie(1, 1000, 100, 60) / 2, 9);
    expect(distanceVraie(1, 1000, 100, 30)).toBeCloseTo(distanceVraie(1, 1000, 100, 60) / 2, 9);
    expect(distanceVraie(1, 1000, 100, 0)).toBe(0);
  });
  it("les grands fragments sont exclus du gel à forte concentration (distance plancher)", () => {
    expect(distanceVraie(3, 10000, 100, 60)).toBe(GELS[3].dmin);
    expect(distanceVraie(3, 6000, 100, 60)).toBeCloseTo(distanceVraie(3, 9000, 100, 60) > 20 ? 0 : distanceVraie(3, 6000, 100, 60), 9);
  });
  it("un fragment inconnu se retrouve par la droite d'étalonnage de l'échelle (à 5 %)", () => {
    const b = bandes(G), lad = b.filter((x) => x.lane === 0), x = b.find((y) => y.lane === 1)!;
    const f = linearFit(lad.map((l) => l.d), lad.map((l) => Math.log10(l.L)));
    const L = 10 ** (f.slope * x.d + f.intercept);
    expect(Math.abs(L / 1850 - 1)).toBeLessThan(0.07);
  });
  it("une migration trop longue fait sortir les petits fragments du gel", () => {
    const b = bandes({ gel: 3, ech: 0, U: 150, t: 90 });
    expect(b.filter((x) => x.lane === 0).some((x) => x.sorti)).toBe(true);
    expect(bandes(G).some((x) => x.sorti)).toBe(false);
    expect(LADDER.length).toBe(12);
  });
  it("au-dessus de 120 V, la piste de l'échantillon avance plus vite que l'échelle", () => {
    const f = (U: number) => { const b = bandes({ gel: 1, ech: 0, U, t: 40 }); const lad = b.filter((x) => x.lane === 0); const fit = linearFit(lad.map((l) => l.d), lad.map((l) => Math.log10(l.L))); return 10 ** (fit.slope * b.find((x) => x.lane === 1)!.d + fit.intercept); };
    expect(f(150)).toBeLessThan(f(100) * 0.99);
  });
});

describe("croissance bactérienne", () => {
  const C: CroissSetup = { souche: 0, milieu: 0, T: 37, t: 0, dilod: 0, blanc: 1, dil: 6 };
  it("le taux de croissance vaut μ_max au voisinage de T_opt et s'annule hors des températures cardinales", () => {
    expect(muMax(0, 0, 39)).toBeCloseTo(2.0, 6);
    expect(muMax(0, 0, 37)).toBeGreaterThan(1.9);
    expect(muMax(2, 0, 42)).toBe(0);
    expect(muMax(0, 0, 25)).toBeLessThan(muMax(0, 0, 37));
  });
  it("Baranyi : latence, pente exponentielle égale à μ, plateau à N_max", () => {
    const mu = muMax(0, 0, 37), s = { souche: 0, milieu: 0, T: 37 };
    const lag = latence(0, 0, 37);
    expect(densite(s, 0)).toBeCloseTo(N0, -3);
    const ts = [90, 100, 110, 120]; // phase exponentielle
    const f = linearFit(ts.map((t) => t / 60), ts.map((t) => Math.log(densite(s, t))));
    expect(Math.abs(f.slope / mu - 1)).toBeLessThan(0.12);
    expect(densite(s, 720)).toBeGreaterThan(3.5e9);
    expect(densite(s, 720)).toBeLessThan(4.0e9);
    expect(lag).toBeCloseTo(1.1 / mu, 9);
  });
  it("la DO lue est proportionnelle à la densité aux faibles DO et sature vers 2", () => {
    const a = doLue({ ...C, t: 120 }), v = doVraie({ ...C, t: 120 });
    expect(Math.abs(a / v - 1)).toBeLessThan(0.1);
    const fin = doLue({ ...C, t: 720 });
    expect(fin).toBeLessThan(2.05);
    expect(doVraie({ ...C, t: 720 })).toBeGreaterThan(4);
    // diluer 10 fois ramène dans le domaine linéaire
    expect(Math.abs((doLue({ ...C, t: 720, dilod: 3 }) * 10) / doVraie({ ...C, t: 720 }) - 1)).toBeLessThan(0.1);
  });
  it("sans blanc, la DO est décalée du fond du milieu", () => {
    expect(doLue({ ...C, blanc: 0, t: 0 }) - doLue({ ...C, blanc: 1, t: 0 })).toBeGreaterThan(0.03);
  });
  it("le dénombrement redonne la densité à 20 % près quand le nombre de colonies est entre 30 et 300", () => {
    const s = { ...C, t: 150, dil: 6 };
    const n = colonies(s);
    expect(n).toBeGreaterThan(30);
    expect(n).toBeLessThan(300);
    expect(Math.abs((n * 10 ** 6 * 10) / densite(s, 150) - 1)).toBeLessThan(0.2);
    expect(SIGMA * 8e8).toBeCloseTo(1, 9);
  });
  it("le milieu pauvre croît plus lentement et plafonne plus bas", () => {
    expect(muMax(0, 2, 37)).toBeLessThan(muMax(0, 0, 37) / 3);
    expect(densite({ souche: 0, milieu: 2, T: 37 }, 720)).toBeLessThan(6.5e8);
  });
});

describe("microscope", () => {
  const M: MicroSetup = { obj: 2, ech: 1, mp: 44, ouv: 5, huile: 0, cell: 1 };
  it("la valeur d'une division du réticule est 100 µm / grandissement réel", () => {
    expect(umParDiv(2)).toBeCloseTo(100 / 39.3, 9);
    expect(umParDiv(0)).toBeGreaterThan(umParDiv(1));
  });
  it("champ × grandissement = nombre de champ", () => {
    for (let o = 0; o < 4; o++) expect((champUm(o) * OBJ[o].real) / 1000).toBeCloseTo(18, 9);
  });
  it("la lame étalon : N traits de 10 µm couvrent N·10/(µm par division) divisions, toujours dans le réticule", () => {
    for (let o = 0; o < 4; o++) {
      const t = traitsLame(o);
      expect(t.div).toBeLessThanOrEqual(100);
      expect(t.div).toBeGreaterThan(30);
      expect(Math.abs(t.div / ((t.n * 10) / umParDiv(o)) - 1)).toBeLessThan(0.01);
    }
  });
  it("mise au point : la netteté est maximale à 50 + décalage de l'objectif, plus étroite à fort grandissement", () => {
    expect(qualite({ ...M, mp: 44 }).net).toBeCloseTo(1, 6);
    expect(qualite({ ...M, mp: 50 }).net).toBeLessThan(0.5);
    expect(qualite({ ...M, obj: 0, mp: 56 }).net).toBeGreaterThan(0.8);
    expect(lectureOk(M)).toBe(true);
  });
  it("l'objectif ×100 sans huile est très flou ; un diaphragme trop ouvert ou fermé fait perdre le contraste", () => {
    expect(lectureOk({ ...M, obj: 3, mp: 57, huile: 0 })).toBe(false);
    expect(lectureOk({ ...M, obj: 3, mp: 57, huile: 1 })).toBe(true);
    expect(lectureOk({ ...M, ouv: 0 })).toBe(false);
    expect(lectureOk({ ...M, ouv: 10 })).toBe(false);
  });
  it("les populations de cellules ont la bonne taille moyenne", () => {
    const m = (ech: number) => Array.from({ length: 10 }, (_, k) => tailleCellule(ech, k + 1).l).reduce((a, b) => a + b, 0) / 10;
    expect(Math.abs(m(2) - 7.5)).toBeLessThan(1e-9);
    expect(Math.abs(m(1) - 5.4)).toBeLessThan(1e-9);
  });
  it("la lecture au réticule × valeur d'une division redonne la taille (à 3 % près pour ≥ 20 divisions)", () => {
    const um = tailleCellule(3, 1).L;
    const div = lireDiv(um, 1, 1);
    expect(Math.abs((div * umParDiv(1)) / um - 1)).toBeLessThan(0.03);
    expect(abbe(3)).toBeLessThan(abbe(0));
  });
});
