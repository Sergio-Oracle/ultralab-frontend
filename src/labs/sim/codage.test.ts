import { describe, expect, it } from "vitest";
import { CODES, Q, berExact, berTheorique, coderHamming, decoderHamming, demo, erfc, pCanal, simuler, syndrome } from "./codage";

const code = (id: string) => CODES.find((c) => c.id === id)!;

describe("fonctions de base", () => {
  it("Q(0) = 1/2, Q(1) = 0,158655, Q(3) = 0,0013499, Q(4,753) ≈ 1e-6", () => {
    expect(Q(0)).toBeCloseTo(0.5, 7);
    expect(Q(1)).toBeCloseTo(0.158655, 5);
    expect(Q(3)).toBeCloseTo(0.0013499, 6);
    expect(Q(4.7534)).toBeCloseTo(1e-6, 8);
    expect(erfc(-1) + erfc(1)).toBeCloseTo(2, 12);
  });
  it("BPSK non codée à 9,6 dB : BER ≈ 1e-5 (valeur classique)", () => {
    const b = berTheorique(code("aucun"), 9.6);
    expect(b).toBeGreaterThan(0.8e-5);
    expect(b).toBeLessThan(1.3e-5);
  });
});
describe("Hamming (7,4)", () => {
  it("les 16 mots de code ont un syndrome nul et leurs poids sont 0, 3, 4 ou 7", () => {
    const poids = new Set<number>();
    for (let q = 0; q < 16; q++) {
      const w = coderHamming(q);
      expect(syndrome(w)).toBe(0);
      poids.add(w.toString(2).replace(/0/g, "").length);
      expect(decoderHamming(w).quartet).toBe(q);
    }
    expect([...poids].sort()).toEqual([0, 3, 4, 7]);
  });
  it("toute erreur simple est corrigée, pour les 16 quartets et les 7 positions", () => {
    for (let q = 0; q < 16; q++) for (let pos = 1; pos <= 7; pos++) {
      const d = demo(q, pos);
      expect(d.syndrome).toBe(pos);
      expect(d.decode).toBe(q);
    }
  });
  it("deux erreurs ne sont jamais corrigées : le décodeur se trompe", () => {
    for (let q = 0; q < 16; q++) expect(demo(q, 8).juste).toBe(false);
  });
  it("sans erreur : syndrome nul, quartet intact", () => {
    const d = demo(11, 0);
    expect([d.syndrome, d.decode, d.recu === d.emis]).toEqual([0, 11, true]);
  });
  it("exemple à la main : quartet 1011 → mot 0110011 ? vérifié bit à bit sur la définition", () => {
    // d3=1, d5=0, d6=1, d7=1 ; p1 = d3^d5^d7 = 0 ; p2 = d3^d6^d7 = 1 ; p4 = d5^d6^d7 = 0
    const w = coderHamming(0b1011);
    const b = (p: number) => (w >> (p - 1)) & 1;
    expect([b(1), b(2), b(3), b(4), b(5), b(6), b(7)]).toEqual([0, 1, 1, 0, 0, 1, 1]);
  });
});
describe("taux d'erreur après décodage", () => {
  it("répétition ×3 : 3p²(1−p) + p³ ; ×5 : formule du vote majoritaire", () => {
    const p = 0.05;
    expect(berExact(code("rep3"), p)).toBeCloseTo(3 * p * p * (1 - p) + p ** 3, 12);
    expect(berExact(code("rep5"), p)).toBeCloseTo(10 * p ** 3 * (1 - p) ** 2 + 5 * p ** 4 * (1 - p) + p ** 5, 12);
  });
  it("Hamming : pour p petit, BER ≈ 9p² (trois mots de poids 3 fautifs sur quatre bits… valeur asymptotique connue)", () => {
    const p = 1e-3;
    const r = berExact(code("ham74"), p) / (p * p);
    expect(r).toBeGreaterThan(8);
    expect(r).toBeLessThan(10);
  });
  it("à énergie par bit d'information égale, la répétition (décision dure) ne gagne jamais sur le sans-codage, de 0 à 10 dB", () => {
    for (const id of ["rep3", "rep5"]) for (let e = 0; e <= 10; e++) expect(berTheorique(code(id), e), `${id} ${e} dB`).toBeGreaterThan(berTheorique(code("aucun"), e));
  });
  it("Hamming (7,4) perd en dessous de 6 dB et gagne au-dessus (croisement vers 6 dB)", () => {
    const h = code("ham74"), u = code("aucun");
    for (const e of [0, 2, 4]) expect(berTheorique(h, e), `${e} dB`).toBeGreaterThan(berTheorique(u, e));
    for (const e of [7, 8, 9, 10]) expect(berTheorique(h, e), `${e} dB`).toBeLessThan(berTheorique(u, e));
    expect(berTheorique(h, 10) / berTheorique(u, 10)).toBeLessThan(0.35);
  });
  it("pCanal : plus le code est long, plus le canal est mauvais à Eb/N0 donné", () => {
    expect(pCanal(code("rep5"), 5)).toBeGreaterThan(pCanal(code("rep3"), 5));
    expect(pCanal(code("rep3"), 5)).toBeGreaterThan(pCanal(code("aucun"), 5));
  });
});
describe("simulation de Monte-Carlo", () => {
  it("le taux mesuré suit la théorie (1e6 bits, erreurs ≥ 100) pour chaque code", () => {
    for (const c of CODES) {
      const eb = c.id === "aucun" ? 4 : 6;
      const r = simuler(c, eb, 1000000, 1);
      const th = berTheorique(c, eb);
      expect(r.erreursInfo, c.id).toBeGreaterThan(60);
      expect(Math.abs(r.erreursInfo / r.bitsInfo - th) / th, c.id).toBeLessThan(0.12);
    }
  });
  it("la probabilité d'erreur du canal mesurée est celle de la formule", () => {
    const c = code("rep3"), r = simuler(c, 3, 100000, 2);
    expect(Math.abs(r.erreursCanal / r.bitsCanal - pCanal(c, 3)) / pCanal(c, 3)).toBeLessThan(0.03);
  });
  it("graine : résultats reproductibles", () => {
    expect(simuler(code("ham74"), 4, 10000, 5)).toEqual(simuler(code("ham74"), 4, 10000, 5));
    expect(simuler(code("ham74"), 4, 10000, 5).erreursCanal).not.toBe(simuler(code("ham74"), 4, 10000, 6).erreursCanal);
  });
  it("volume : nombre entier de blocs, bits d'information = blocs × k", () => {
    const r = simuler(code("ham74"), 4, 1000, 1);
    expect(r.bitsInfo).toBe(r.blocs * 4);
    expect(r.bitsCanal).toBe(r.blocs * 7);
  });
  it("forte énergie, peu de bits : zéro erreur est possible et le calcul reste fini", () => {
    const r = simuler(code("rep5"), 10, 1000, 1);
    expect(r.erreursInfo).toBe(0);
  });
  it("1,75 million de bits de canal : moins de une seconde", () => {
    const t0 = performance.now();
    simuler(code("ham74"), 3, 1000000, 1);
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});
