import { describe, expect, it } from "vitest";
import { G0, allenEggers, entree, type EntreeSetup } from "./rentree";

const S = (o: Partial<EntreeSetup> = {}): EntreeSetup => ({ v: 7.8, gamma: 30, beta: 300, rn: 1, ...o });
describe("rentrée atmosphérique", () => {
  it("Allen-Eggers : décélération maximale v² sinγ / (2 e H), indépendante de β", () => {
    const a = allenEggers(S()), b = allenEggers(S({ beta: 3000 }));
    expect(a.gMax).toBeCloseTo((7800 ** 2 * 0.5) / (2 * Math.E * 7200) / G0, 6);
    expect(a.gMax).toBeCloseTo(b.gMax, 9);
  });
  it("Allen-Eggers : la tuyère plus lourde (β grand) décélère plus bas", () => {
    expect(allenEggers(S({ beta: 3000 })).hG).toBeLessThan(allenEggers(S()).hG);
  });
  it("l'intégration numérique retrouve Allen-Eggers pour une entrée raide (γ = 40°, 7,8 km/s) à 10 % près", () => {
    const n = entree(S({ gamma: 40 })), a = allenEggers(S({ gamma: 40 }));
    expect(Math.abs(n.gMax / a.gMax - 1)).toBeLessThan(0.1);
    expect(Math.abs(n.hGMax - a.hG)).toBeLessThan(6000);
    expect(Math.abs(n.qMax / a.qMax - 1)).toBeLessThan(0.15);
  });
  it("la décélération maximale croît avec l'angle d'entrée", () => {
    const g = [3, 6, 15, 40].map((gm) => entree(S({ gamma: gm, beta: 300 })).gMax);
    for (let i = 0; i + 1 < g.length; i++) expect(g[i]).toBeLessThan(g[i + 1]);
  });
  it("une entrée orbitale balistique (γ = 3°, β = 300) fait une dizaine de g", () => {
    const n = entree(S({ gamma: 3 }));
    expect(n.fin).toBe("sol");
    expect(n.gMax).toBeGreaterThan(1);
    expect(n.gMax).toBeGreaterThan(5);
    expect(n.gMax).toBeLessThan(15);
  });
  it("retour lunaire (11 km/s) très rasant : la capsule rebondit hors de l'atmosphère", () => {
    expect(entree(S({ v: 11, gamma: 1, beta: 400 })).fin).toBe("rebond");
    expect(entree(S({ v: 11, gamma: 6, beta: 400 })).fin).toBe("sol");
  });
  it("le flux de chaleur croît comme v³ ; la charge thermique croît comme √β (un corps léger chauffe moins par m²)", () => {
    const a = entree(S({ v: 7, gamma: 30 })), b = entree(S({ v: 10, gamma: 30 }));
    expect(b.qMax / a.qMax).toBeGreaterThan((10 / 7) ** 3 * 0.8);
    const r = entree(S({ beta: 1000, gamma: 10 })).Q / entree(S({ beta: 100, gamma: 10 })).Q;
    expect(r).toBeGreaterThan(2.5);
    expect(r).toBeLessThan(4);
  });
  it("un nez plus rond chauffe moins : q ∝ 1/√Rn", () => {
    const a = entree(S({ rn: 0.25 })), b = entree(S({ rn: 1 }));
    expect(a.qMax / b.qMax).toBeCloseTo(2, 1);
    expect(b.gMax).toBeCloseTo(a.gMax, 6);
  });
  it("un corps lourd (β grand) arrive plus vite au sol et perd moins de vitesse", () => {
    expect(entree(S({ beta: 5000, gamma: 30 })).vFin).toBeGreaterThan(entree(S({ beta: 100, gamma: 30 })).vFin);
  });
  it("la vitesse finale d'un corps léger tend vers la vitesse limite √(2 β g / ρ0)", () => {
    const n = entree(S({ beta: 50, gamma: 60 }));
    expect(n.vFin).toBeGreaterThan(0.7 * Math.sqrt((2 * 50 * G0) / 1.225));
    expect(n.vFin).toBeLessThan(1.4 * Math.sqrt((2 * 50 * G0) / 1.225));
  });
  it("toutes les valeurs sont finies sur la grille", () => {
    for (const v of [7.8, 11.2]) for (const gamma of [2, 10, 60]) for (const beta of [100, 1000, 5000]) {
      const n = entree(S({ v, gamma, beta }));
      for (const x of [n.gMax, n.qMax, n.Q, n.vFin, n.tFin, n.distance]) expect(Number.isFinite(x)).toBe(true);
      for (const p of n.trace) expect(Number.isFinite(p.h + p.v + p.g + p.q)).toBe(true);
    }
  });
});
