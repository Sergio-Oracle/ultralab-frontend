import { describe, expect, it } from "vitest";
import { linearFit } from "./metrology";
import {
  CCM_ECH, C_CE, E_CE, E_ECS, E_FE, K_INV, K_REDOX, NERNST, RAPPORT_INV, REDOX_PRISE, REDOX_SOLS,
  front, plaque, potentiel, potentielLu, resolution, rfVrai, rotationLue, rotationVraie, veqVrai,
} from "./chimie";

describe("dosage redox Fe²⁺ / Ce⁴⁺", () => {
  const S = { sol: 0, V: 0, prise: 1, agit: 1 };
  it("le volume équivalent est c₀V₀(1−0,2 %)/c_Ce", () => {
    expect(veqVrai(0, 1)).toBeCloseTo((0.0412 * 20 * 0.998) / C_CE, 9);
  });
  it("à la demi-équivalence le potentiel est le potentiel formel Fe³⁺/Fe²⁺ (± 5 mV)", () => {
    const V = veqVrai(0, 1) / 2;
    expect(Math.abs(potentiel({ ...S, V }) - E_FE)).toBeLessThan(0.005);
  });
  it("à l'équivalence le potentiel est la moyenne des potentiels formels", () => {
    const V = veqVrai(0, 1);
    expect(Math.abs(potentiel({ ...S, V }) - (E_FE + E_CE) / 2)).toBeLessThan(0.002);
  });
  it("à la double équivalence le potentiel est le potentiel formel Ce⁴⁺/Ce³⁺ (± 5 mV)", () => {
    expect(Math.abs(potentiel({ ...S, V: 2 * veqVrai(0, 1) }) - E_CE)).toBeLessThan(0.005);
  });
  it("saut de potentiel de plus de 400 mV autour de l'équivalence (± 0,2 mL)", () => {
    const veq = veqVrai(1, 1);
    expect(potentiel({ ...S, sol: 1, V: veq + 0.2 }) - potentiel({ ...S, sol: 1, V: veq - 0.2 })).toBeGreaterThan(0.4);
  });
  it("le potentiel est monotone croissant et la dérivée est maximale à l'équivalence", () => {
    const veq = veqVrai(2, 0);
    let best = 0, bv = -1, prev = -Infinity;
    for (let V = 0; V <= 2 * veq; V += 0.02) {
      const e = potentiel({ sol: 2, V, prise: 0, agit: 1 });
      expect(e).toBeGreaterThanOrEqual(prev - 1e-9);
      const d = (potentiel({ sol: 2, V: V + 0.02, prise: 0, agit: 1 }) - e) / 0.02;
      if (d > bv) { bv = d; best = V + 0.01; }
      prev = e;
    }
    expect(Math.abs(best - veq)).toBeLessThan(0.05);
  });
  it("la lecture est relative à l'ECS ; sans agitation elle fluctue plus", () => {
    const e = potentielLu({ ...S, V: 5 });
    expect(Math.abs(e - (potentiel({ ...S, V: 5 }) - E_ECS))).toBeLessThan(0.02);
    const sd = (agit: number) => {
      const x = Array.from({ length: 80 }, (_, i) => potentielLu({ ...S, agit, V: 5 + i * 0.05 }) - potentiel({ ...S, agit, V: 5 + i * 0.05 }));
      const m = x.reduce((a, b) => a + b, 0) / x.length;
      return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length);
    };
    expect(sd(0)).toBeGreaterThan(sd(1) * 2);
    expect(K_REDOX).toBeGreaterThan(1e12);
    expect(NERNST).toBeCloseTo(0.05916, 5);
    expect(REDOX_PRISE.length + REDOX_SOLS.length).toBe(5);
  });
});

describe("polarimètre", () => {
  it("loi de Biot : α = [α]·l·c, proportionnelle à c (zéro fait)", () => {
    const x: number[] = [], y: number[] = [];
    for (const c of [5, 10, 15, 20, 25]) { x.push(c); y.push(rotationLue({ sol: 0, c, tube: 1, zero: 1, mode: 0 }, 0)); }
    const f = linearFit(x, y);
    expect(Math.abs((f.slope / (1.9972 / 100)) / 66.5 - 1)).toBeLessThan(0.005);
    expect(Math.abs(f.intercept)).toBeLessThan(0.1);
  });
  it("le défaut de zéro décale la lecture de 0,14°", () => {
    const a = rotationLue({ sol: 0, c: 0, tube: 1, zero: 0, mode: 0 }, 0), b = rotationLue({ sol: 0, c: 0, tube: 1, zero: 1, mode: 0 }, 0);
    expect(a - b).toBeGreaterThan(0.08);
    expect(a - b).toBeLessThan(0.2);
  });
  it("le fructose tourne à gauche, le glucose à droite", () => {
    expect(rotationVraie({ sol: 2, c: 10, tube: 1, zero: 1, mode: 0 }, 0)).toBeLessThan(-15);
    expect(rotationVraie({ sol: 1, c: 10, tube: 1, zero: 1, mode: 0 }, 0)).toBeGreaterThan(9);
  });
  it("inversion : décroissance exponentielle de α − α∞ avec la constante k, changement de signe", () => {
    const s = { sol: 0, c: 20, tube: 1, zero: 1, mode: 1 };
    const a0 = rotationVraie(s, 0), ainf = RAPPORT_INV * a0;
    expect(a0).toBeGreaterThan(20);
    expect(rotationVraie(s, 1000)).toBeCloseTo(ainf, 2);
    const ts = [0, 20, 40, 60, 80], y = ts.map((t) => Math.log(rotationVraie(s, t) - ainf));
    expect(-linearFit(ts, y).slope).toBeCloseTo(K_INV, 6);
    expect(rotationVraie(s, 120)).toBeLessThan(0);
  });
  it("la solution inconnue se déduit de la mesure : c = α/([α]·l)", () => {
    const a = rotationLue({ sol: 3, c: 0, tube: 1, zero: 1, mode: 0 }, 0);
    const c = (a * 100) / (66.5 * 1.9972 / 1 * 1);
    expect(Math.abs(c / 12.4 - 1)).toBeLessThan(0.02);
  });
});

describe("chromatographie sur couche mince", () => {
  it("le front avance en racine du temps : 8 cm à 30 min, 4 cm à 7,5 min", () => {
    expect(front(30)).toBeCloseTo(8, 9);
    expect(front(7.5)).toBeCloseTo(4, 9);
  });
  it("Rf = d/front : les taches ont le Rf vrai (au mm près)", () => {
    for (const t of plaque({ eluant: 1, ech: 3, t: 30, vol: 0 })) expect(Math.abs(t.d / front(30) - rfVrai(t.pig, 1))).toBeLessThan(0.01);
  });
  it("un éluant plus polaire augmente tous les Rf, sans changer l'ordre", () => {
    for (let p = 0; p < 5; p++) expect(rfVrai(p, 2)).toBeGreaterThan(rfVrai(p, 1));
    for (let p = 0; p < 5; p++) expect(rfVrai(p, 0)).toBeLessThan(rfVrai(p, 1));
    const ordre = (e: number) => plaque({ eluant: e, ech: 3, t: 30, vol: 0 }).map((t) => t.pig).join("");
    expect(ordre(0)).toBe(ordre(1));
  });
  it("un dépôt trop gros fait chevaucher les taches voisines", () => {
    const r = (vol: number) => {
      const p = plaque({ eluant: 1, ech: 0, t: 30, vol });
      const a = p.find((x) => x.pig === 2)!, b = p.find((x) => x.pig === 3)!;
      return resolution(a, b);
    };
    expect(r(0)).toBeGreaterThan(1.5);
    expect(r(2)).toBeLessThan(r(0));
    expect(CCM_ECH.length).toBe(4);
  });
});
