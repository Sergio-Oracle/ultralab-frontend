import { describe, expect, it } from "vitest";
import { FORMES, capacite, diametre, fragment, hauteur, hd, reconstituer, type PoterieSetup } from "./poterie";

const S = (o: Partial<PoterieSetup> = {}): PoterieSetup => ({ forme: 2, D: 20, frac: 20, sigma: 1, n: 1, graine: 1, e: 0.8, ...o });
describe("tesson de bord et vase", () => {
  it("corde et flèche d'un arc de cercle : demi-cercle → corde D, flèche D/2", () => {
    const f = fragment(20, 50);
    expect(f.corde).toBeCloseTo(20, 9);
    expect(f.fleche).toBeCloseTo(10, 9);
  });
  it("D = c²/(4s) + s retrouve le diamètre exact pour tout arc", () => {
    for (const D of [8, 20, 37]) for (const fr of [5, 15, 30, 50]) { const f = fragment(D, fr); expect(diametre(f.corde, f.fleche)).toBeCloseTo(D, 9); }
  });
  it("mesure idéale (σ = 0) : le diamètre est exact", () => {
    const r = reconstituer(S({ sigma: 0 }));
    expect(r.Dest).toBeCloseTo(20, 9);
    expect(r.erreur).toBeCloseTo(0, 9);
    expect(r.capaciteEst).toBeCloseTo(r.capaciteVraie, 9);
    expect(r.uD).toBe(0);
  });
  it("la capacité d'un cylindre est π r² h (profil simple)", () => {
    // un bol de 20 cm sans paroi : on vérifie la méthode des troncs de cône sur une forme dont on connaît le volume en la comparant à une somme fine
    const f = 0;
    const fin = (() => { const p = FORMES[f].prof; let v = 0; for (let i = 0; i + 1 < p.length; i++) { const N = 2000; for (let k = 0; k < N; k++) { const t = (k + 0.5) / N, r = (p[i][0] + (p[i + 1][0] - p[i][0]) * t) * 20; v += Math.PI * r * r * ((p[i + 1][1] - p[i][1]) * 20 / N); } } return v / 1000; })();
    expect(capacite(f, 20, 0)).toBeCloseTo(fin, 1);
  });
  it("la capacité varie comme D³ (formes semblables), l'épaisseur la réduit", () => {
    expect(capacite(2, 40, 0) / capacite(2, 20, 0)).toBeCloseTo(8, 9);
    expect(capacite(2, 20, 1)).toBeLessThan(capacite(2, 20, 0));
    expect(capacite(2, 20, 0)).toBeGreaterThan(0);
  });
  it("hauteurs : H/D des formes type", () => {
    expect([0, 1, 2, 3].map(hd)).toEqual([0.45, 0.7, 1.1, 1.8]);
    expect(hauteur(3, 10)).toBeCloseTo(18, 9);
    for (const f of FORMES) expect(f.prof[f.prof.length - 1][0]).toBe(0.5);
  });
  it("une cruche est plus grande qu'une jarre qui est plus grande qu'un bol, à même ouverture", () => {
    const v = [0, 1, 2, 3].map((f) => capacite(f, 20, 0.8));
    expect(v[0]).toBeLessThan(v[1]);
    expect(v[1]).toBeLessThan(v[2]);
    expect(v[2]).toBeLessThan(v[3]);
  });
  it("plus l'arc conservé est petit, plus l'incertitude sur D est grande", () => {
    const u = [5, 10, 20, 40].map((frac) => reconstituer(S({ frac })).uD);
    for (let i = 0; i + 1 < u.length; i++) expect(u[i]).toBeGreaterThan(u[i + 1]);
  });
  it("répéter les mesures réduit l'incertitude en 1/√n", () => {
    const a = reconstituer(S({ n: 1 })).uD, b = reconstituer(S({ n: 16 })).uD;
    expect(a / b).toBeCloseTo(4, 6);
  });
  it("l'erreur observée est cohérente avec l'incertitude annoncée (60 graines, tesson de 20 %)", () => {
    let q = 0;
    for (let g = 1; g <= 60; g++) { const r = reconstituer(S({ graine: g })); q += (r.erreur / r.uD) ** 2; }
    expect(Math.sqrt(q / 60)).toBeGreaterThan(0.6);
    expect(Math.sqrt(q / 60)).toBeLessThan(1.5);
  });
  it("incertitude de capacité : trois fois l'incertitude relative sur D", () => {
    const r = reconstituer(S());
    expect(r.uV / r.capaciteVraie).toBeCloseTo(3 * (r.uD / 20), 1);
  });
  it("même graine, mêmes mesures ; graines voisines, mesures différentes", () => {
    expect(reconstituer(S()).Dest).toBe(reconstituer(S()).Dest);
    expect(reconstituer(S({ graine: 2 })).Dest).not.toBe(reconstituer(S()).Dest);
  });
  it("valeurs finies sur la grille", () => {
    for (const forme of [0, 1, 2, 3]) for (const D of [8, 20, 40]) for (const frac of [5, 25, 50]) for (const sigma of [0.5, 3]) {
      const r = reconstituer(S({ forme, D, frac, sigma }));
      for (const v of Object.values(r)) expect(Number.isFinite(v)).toBe(true);
    }
  });
});
