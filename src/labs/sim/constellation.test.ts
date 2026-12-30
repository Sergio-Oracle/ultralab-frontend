import { describe, expect, it } from "vitest";
import { couverture, positions, type ConstSetup } from "./constellation";

const S = (o: Partial<ConstSetup> = {}): ConstSetup => ({ P: 6, S: 6, F: 1, h: 1200, inc: 55, eps: 10, ...o });
describe("constellation de Walker", () => {
  it("nombre de satellites = P × S, tous à la même distance du centre", () => {
    const p = positions(S({ P: 4, S: 5 }), 123);
    expect(p.length).toBe(20);
    for (const v of p) expect(Math.hypot(...v)).toBeCloseTo(1, 9);
  });
  it("un seul satellite couvre exactement sa part (1 − cos λ) / 2 en moyenne sur la grille", () => {
    const c = couverture(S({ P: 1, S: 1, inc: 0, h: 20000, eps: 10 }));
    expect(c.c1).toBeGreaterThan(c.unSeul * 0.85);
    expect(c.c1).toBeLessThan(c.unSeul * 1.15);
    expect(c.total).toBe(1);
  });
  it("la couverture croît avec le nombre de satellites et ne dépasse jamais la borne sans recouvrement", () => {
    let prev = 0;
    for (const P of [1, 2, 4, 8]) { const c = couverture(S({ P, S: 6 })); expect(c.c1).toBeGreaterThanOrEqual(prev); expect(c.c1).toBeLessThanOrEqual(c.maxTheorique * 1.1 + 1e-9); prev = c.c1; }
  });
  it("la couverture croît avec l'altitude et décroît quand on exige un angle de visibilité plus grand", () => {
    expect(couverture(S({ h: 2000 })).c1).toBeGreaterThan(couverture(S({ h: 600 })).c1);
    expect(couverture(S({ eps: 30 })).c1).toBeLessThan(couverture(S({ eps: 5 })).c1);
  });
  it("une constellation inclinée à 55° couvre mal les pôles, une constellation polaire les couvre", () => {
    const a = couverture(S({ P: 8, S: 8, inc: 55, h: 1200, eps: 10 })), b = couverture(S({ P: 8, S: 8, inc: 90, h: 1200, eps: 10 }));
    const pole = (c: ReturnType<typeof couverture>) => c.parLat[c.parLat.length - 1].c1;
    expect(pole(a)).toBeLessThan(0.2);
    expect(pole(b)).toBeGreaterThan(0.8);
  });
  it("types de couvertures emboîtées : c4 ≤ c2 ≤ c1 ≤ 1 ; la moyenne vaut au moins c1", () => {
    const c = couverture(S({ P: 10, S: 10, h: 1500 }));
    expect(c.c4).toBeLessThanOrEqual(c.c2);
    expect(c.c2).toBeLessThanOrEqual(c.c1);
    expect(c.c1).toBeLessThanOrEqual(1);
    expect(c.moyenne).toBeGreaterThanOrEqual(c.c1);
  });
  it("une constellation de type Starlink réduite (24 plans de 22 à 550 km, 53°) couvre presque toute la bande ±50° avec des élévations ≥ 25°", () => {
    const c = couverture({ P: 24, S: 22, F: 1, h: 550, inc: 53, eps: 25 });
    const mid = c.parLat.filter((p) => Math.abs(p.lat) < 45);
    expect(mid.every((p) => p.c1 > 0.9)).toBe(true);
    expect(c.parLat[c.parLat.length - 1].c1).toBeLessThan(0.1);
  });
  it("le déphasage F change la couverture sans changer le nombre de satellites", () => {
    const a = couverture(S({ F: 0 })), b = couverture(S({ F: 3 }));
    expect(a.total).toBe(b.total);
    expect(a.c1).not.toBe(b.c1);
  });
  it("résultat déterministe", () => {
    expect(couverture(S()).c1).toBe(couverture(S()).c1);
  });
  it("valeurs finies sur la grille", () => {
    for (const P of [1, 12]) for (const Sx of [1, 12]) for (const inc of [30, 90]) for (const eps of [5, 40]) {
      const c = couverture(S({ P, S: Sx, inc, eps, F: 2 }));
      for (const v of [c.c1, c.c2, c.c4, c.moyenne, c.lambda]) expect(Number.isFinite(v)).toBe(true);
    }
  });
});
