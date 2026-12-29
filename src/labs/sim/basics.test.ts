import { describe, expect, it } from "vitest";
import {
  ALPHA_TRUE, COND_SOLS, K_CELL, PH_SOLS, THERMO, T_AMB, bainLocal, balance, capteurA, conductivite, electrodeE, kappaKcl, lectureVraie, micrometre, nernst, ph, phCalibration, pied, thermoRead, zeroMicro, zeroPied,
} from "./basics";

describe("pied à coulisse", () => {
  it("la lecture est un multiple de 0,05 mm, décomposée en corps + traits de vernier", () => {
    for (let p = 0; p < 4; p++) for (let seed = 1; seed <= 8; seed++) {
      const r = pied({ piece: p, serrage: 1, oeil: 0, zero: 0, seed });
      expect(Math.abs(r.shown - (r.main + r.vernier * 0.05))).toBeLessThan(1e-9);
      expect(r.vernier).toBeGreaterThanOrEqual(0);
      expect(r.vernier).toBeLessThanOrEqual(19);
      expect(Math.abs(r.shown / 0.05 - Math.round(r.shown / 0.05))).toBeLessThan(1e-6);
    }
  });
  it("le défaut de zéro est lu à vide et sa correction retrouve la dimension à une graduation près", () => {
    for (let seed = 1; seed <= 20; seed++) for (let p = 0; p < 4; p++) {
      const r = pied({ piece: p, serrage: 1, oeil: 0, zero: 1, seed });
      expect(Math.abs(r.shown - r.truth)).toBeLessThanOrEqual(0.05 + 1e-9);
      expect(pied({ piece: p, serrage: 1, oeil: 0, zero: 0, seed }).closed).toBeCloseTo(zeroPied(seed), 9);
    }
  });
  it("serrage et parallaxe ont un effet physique de signe attendu", () => {
    const n = pied({ piece: 1, serrage: 1, oeil: 0, zero: 1, seed: 1 }).shown;
    expect(pied({ piece: 1, serrage: 0, oeil: 0, zero: 1, seed: 1 }).shown).toBeGreaterThanOrEqual(n);
    expect(pied({ piece: 1, serrage: 2, oeil: 0, zero: 1, seed: 1 }).shown).toBeLessThan(n);
    expect(pied({ piece: 1, serrage: 1, oeil: 1, zero: 1, seed: 1 }).shown).toBeGreaterThan(n);
  });
  it("l'incertitude élargie vaut environ 0,065 mm (résolution 0,05 mm, exactitude 0,05 mm)", () => {
    expect(pied({ piece: 0, serrage: 1, oeil: 0, zero: 0, seed: 1 }).U).toBeCloseTo(0.0645, 3);
  });
});

describe("micromètre", () => {
  it("lecture = fût (demi-millimètre) + tambour (centièmes)", () => {
    for (let p = 0; p < 4; p++) {
      const r = micrometre({ piece: p, cliquet: 1, zero: 0, seed: 2 });
      expect(Math.abs(r.shown - (r.sleeve + r.thimble * 0.01))).toBeLessThan(1e-9);
      expect(r.thimble).toBeLessThanOrEqual(49);
      expect(r.sleeve % 0.5).toBeCloseTo(0, 9);
    }
  });
  it("sur la cale étalon, le zéro corrigé et le cliquet donnent 5,00 mm, et le zéro non corrigé donne l'écart de zéro", () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(micrometre({ piece: 3, cliquet: 1, zero: 1, seed }).shown).toBeCloseTo(5, 2);
      const brut = micrometre({ piece: 3, cliquet: 1, zero: 0, seed }).shown;
      expect(Math.abs(brut - 5 - zeroMicro(seed))).toBeLessThanOrEqual(0.011);
    }
  });
  it("un objet mou est davantage écrasé à la main qu'au cliquet", () => {
    const main = micrometre({ piece: 0, cliquet: 0, zero: 1, seed: 1 }).shown;
    const cliq = micrometre({ piece: 0, cliquet: 1, zero: 1, seed: 1 }).shown;
    expect(cliq - main).toBeGreaterThan(0.015);
  });
});

describe("balance", () => {
  it("la balance non étalonnée dérive de 0,04 % ; l'étalonnage avec la cale la ramène à moins de 0,02 g", () => {
    const a = balance({ obj: 0, portes: 1, tare: 0, etal: 0 }).shown;
    const b = balance({ obj: 0, portes: 1, tare: 0, etal: 1 }).shown;
    expect(a - 100).toBeGreaterThan(0.025);
    expect(Math.abs(b - 100)).toBeLessThanOrEqual(0.02);
  });
  it("les courants d'air élargissent la série de pesées", () => {
    const o = balance({ obj: 1, portes: 0, tare: 0, etal: 1 }).series.s;
    const f = balance({ obj: 1, portes: 1, tare: 0, etal: 1 }).series.s;
    expect(o).toBeGreaterThan(f);
  });
  it("la tare avec la fiole vide donne la masse d'eau, soit une masse volumique de 0,997 g/mL pour 25,00 mL", () => {
    const m = balance({ obj: 3, portes: 1, tare: 1, etal: 1 }).shown;
    expect(Math.abs(m / 25 - 0.997)).toBeLessThan(0.002);
  });
});

describe("thermomètres", () => {
  const s = { capt: 0, Tb: 60, agit: 1, imm: 1 };
  it("réponse du 1er ordre : 63 % de l'écart à t = τ, 95 % à t = τ·ln 20", () => {
    for (let c = 0; c < 3; c++) {
      const k = THERMO[c];
      const tl = bainLocal({ ...s, capt: c });
      expect((capteurA({ ...s, capt: c }, k.tau) - T_AMB) / (tl - T_AMB)).toBeCloseTo(1 - Math.exp(-1), 6);
      expect((capteurA({ ...s, capt: c }, k.tau * Math.log(20)) - T_AMB) / (tl - T_AMB)).toBeCloseTo(0.95, 6);
    }
  });
  it("à l'équilibre, le Pt100 est compatible avec le bain, l'alcool à immersion partielle lit trop bas", () => {
    const pt = thermoRead({ ...s, capt: 2 }, capteurA({ ...s, capt: 2 }, 1000), 1000);
    expect(Math.abs(pt.value - 60)).toBeLessThan(pt.U);
    const a = { ...s, capt: 0, imm: 0 };
    expect(lectureVraie(a, 60)).toBeLessThan(lectureVraie({ ...a, imm: 1 }, 60) - 0.5);
  });
  it("sans agitation, la température locale du bain est plus basse", () => {
    expect(bainLocal({ ...s, agit: 0 })).toBeLessThan(bainLocal({ ...s, agit: 1 }) - 0.3);
  });
});

describe("pH-mètre", () => {
  it("la pente de Nernst vaut 59,16 mV/pH à 25 °C et 66,1 mV/pH à 60 °C", () => {
    expect(nernst(25)).toBeCloseTo(59.16, 1);
    expect(nernst(60)).toBeCloseTo(66.1, 1);
  });
  it("étalonné à deux points, un tampon dans l'intervalle est lu juste (à 0,02 près) ; sans étalonnage il est faux", () => {
    const base = { T: 25, atc: 1, rinc: 1 };
    expect(Math.abs(ph({ ...base, sol: 0, cal: 2 }).value - 4)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(ph({ ...base, sol: 2, cal: 3 }).value - 10)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(ph({ ...base, sol: 0, cal: 0 }).value - 4)).toBeGreaterThan(0.05);
  });
  it("un étalonnage qui encadre l'échantillon est plus juste que celui qui ne l'encadre pas", () => {
    const b = { T: 25, atc: 1, rinc: 1, sol: 5 };
    const e24 = Math.abs(ph({ ...b, cal: 2 }).value - PH_SOLS[5].pH);
    const e710 = Math.abs(ph({ ...b, cal: 3 }).value - PH_SOLS[5].pH);
    expect(e710).toBeLessThan(e24);
  });
  it("à 60 °C, la compensation ramène l'erreur sous 0,05 ; sans compensation elle dépasse 0,3 loin de pH 7", () => {
    const b = { sol: 0, cal: 2, T: 60, rinc: 1 };
    expect(Math.abs(ph({ ...b, atc: 1 }).value - 4)).toBeLessThan(0.05);
    expect(Math.abs(ph({ ...b, atc: 0 }).value - 4)).toBeGreaterThan(0.3);
  });
  it("la pente d'étalonnage est celle de l'électrode (97,2 % en milieu acide) et un point ne règle que le décalage", () => {
    expect(phCalibration(2).slope / nernst(25)).toBeCloseTo(0.972, 3);
    expect(phCalibration(1).slope).toBeCloseTo(nernst(25), 9);
    expect(phCalibration(1).offset).toBeCloseTo(electrodeE(7, 25), 9);
  });
});

describe("conductimètre", () => {
  it("KCl à 25 °C : 147, 1 413 et 12 896 µS/cm pour 0,001, 0,010 et 0,100 mol/L", () => {
    expect(kappaKcl(0.001)).toBeCloseTo(146.95, 1);
    expect(kappaKcl(0.01)).toBeCloseTo(1412.7, 0);
    expect(kappaKcl(0.1)).toBeCloseTo(12896, 0);
  });
  it("la conductivité molaire diminue quand la concentration augmente", () => {
    const l = [0.001, 0.005, 0.01, 0.02, 0.05, 0.1].map((c) => kappaKcl(c) / (c * 1000));
    for (let i = 1; i < l.length; i++) expect(l[i]).toBeLessThan(l[i - 1]);
  });
  it("cellule non étalonnée : erreur de 1/K ; étalonnée dans l'étalon : lecture juste", () => {
    const a = conductivite({ sol: 3, T: 25, comp: 0, cell: 0 }).value;
    const b = conductivite({ sol: 3, T: 25, comp: 0, cell: 1 }).value;
    expect(a / b).toBeCloseTo(1 / K_CELL, 2);
    expect(Math.abs(b - 1414.2)).toBeLessThan(10);
  });
  it("+1,96 %/°C sans compensation ; la compensation à 2 %/°C laisse un écart résiduel de l'ordre de 0,4 %", () => {
    const r25 = conductivite({ sol: 3, T: 25, comp: 0, cell: 1 }).value;
    const r35 = conductivite({ sol: 3, T: 35, comp: 0, cell: 1 }).value;
    expect(r35 / r25 - 1).toBeCloseTo(10 * ALPHA_TRUE, 2);
    const c35 = conductivite({ sol: 3, T: 35, comp: 1, cell: 1 }).value;
    expect(Math.abs(c35 / r25 - 1)).toBeLessThan(0.006);
    expect(Math.abs(c35 / r25 - 1)).toBeGreaterThan(0.001);
  });
  it("la solution inconnue se situe entre 0,010 et 0,050 mol/L", () => {
    const x = conductivite({ sol: 6, T: 25, comp: 1, cell: 1 }).value;
    expect(x).toBeGreaterThan(conductivite({ sol: 3, T: 25, comp: 1, cell: 1 }).value);
    expect(x).toBeLessThan(conductivite({ sol: 4, T: 25, comp: 1, cell: 1 }).value);
    expect(COND_SOLS[6].c).toBeGreaterThan(0.01);
  });
});
