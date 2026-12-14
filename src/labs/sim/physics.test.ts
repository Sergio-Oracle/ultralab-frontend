import { beforeAll, describe, expect, it } from "vitest";
import { Collision, theoryAfter, type CollisionOpts } from "./collision";
import { loadRapier, type Rapier } from "./physics";
import { Ramp, theoryAccel, type RampOpts } from "./ramp";

let R: Rapier;
beforeAll(async () => {
  R = await loadRapier();
}, 30000);

function ramp(o: Partial<RampOpts>, seconds = 0.9) {
  const full: RampOpts = { angleDeg: 30, mu: 0.1, shape: "bloc", massKg: 1, ...o };
  const r = new Ramp(R, full);
  r.release();
  for (let t = 0; t < seconds; t += 1 / 60) r.advance(1 / 60);
  return { r, full };
}

describe("Rapier : plan incliné", () => {
  it("bloc sans frottement : a = g·sinθ (4,9 m/s² à 30°)", () => {
    const { r, full } = ramp({ mu: 0 });
    expect(theoryAccel(full)).toBeCloseTo(4.905, 2);
    expect(r.measuredAccel!).toBeGreaterThan(4.6);
    expect(r.measuredAccel!).toBeLessThan(5.2);
  });
  it("bloc avec frottement : a = g(sinθ − μ·cosθ)", () => {
    const { r, full } = ramp({ mu: 0.3 });
    // le solveur de contact de Rapier (frottement discrétisé) s'écarte de la loi de Coulomb de quelques pour cent
    expect(r.measuredAccel!).toBeGreaterThan(theoryAccel(full) * 0.9);
    expect(r.measuredAccel!).toBeLessThan(theoryAccel(full) * 1.2);
  });
  it("l'accélération ne dépend pas de la masse", () => {
    const light = ramp({ massKg: 0.5 }).r.measuredAccel!;
    const heavy = ramp({ massKg: 8 }).r.measuredAccel!;
    expect(Math.abs(light - heavy)).toBeLessThan(0.3);
  });
  it("frottement fort sur pente douce : le bloc ne bouge pas (tanθ < μ)", () => {
    const { r, full } = ramp({ angleDeg: 15, mu: 0.6 });
    expect(theoryAccel(full)).toBe(0);
    expect(Math.abs(r.travelled)).toBeLessThan(0.02);
  });
  it("la bille roule moins vite qu'un bloc sans frottement : a = 5/7·g·sinθ", () => {
    const { r, full } = ramp({ shape: "bille", mu: 0.6 });
    expect(theoryAccel(full)).toBeCloseTo((5 / 7) * 9.81 * 0.5, 2);
    expect(r.measuredAccel!).toBeGreaterThan(theoryAccel(full) * 0.85);
    expect(r.measuredAccel!).toBeLessThan(theoryAccel(full) * 1.15);
  });
  it("le cylindre roule plus lentement que la bille : 2/3·g·sinθ contre 5/7·g·sinθ", () => {
    const cyl = theoryAccel({ angleDeg: 30, mu: 0.6, shape: "cylindre", massKg: 1 });
    const bille = theoryAccel({ angleDeg: 30, mu: 0.6, shape: "bille", massKg: 1 });
    expect(cyl).toBeLessThan(bille);
    expect(cyl).toBeCloseTo((2 / 3) * 9.81 * 0.5, 2);
  });
  it("tant que l'objet est sur la pente la distance parcourue vaut ½·a·t²", () => {
    const { r, full } = ramp({ mu: 0.1 }, 0.8);
    expect(r.travelled).toBeGreaterThan(0.5 * theoryAccel(full) * 0.8 ** 2 * 0.9);
    expect(r.travelled).toBeLessThan(0.5 * theoryAccel(full) * 0.8 ** 2 * 1.1);
  });
});

function chocs(o: Partial<CollisionOpts>, seconds = 3) {
  const full: CollisionOpts = { m1: 1, m2: 1, v1: 1, v2: 0, e: 1, ...o };
  const c = new Collision(R, full);
  c.release();
  for (let t = 0; t < seconds; t += 1 / 60) c.advance(1 / 60);
  return { c, full };
}

describe("Rapier : chocs sur rail à coussin d'air", () => {
  it("choc élastique de masses égales : les vitesses s'échangent", () => {
    const { c } = chocs({});
    expect(c.after).not.toBeNull();
    expect(c.after![0]).toBeCloseTo(0, 1);
    expect(c.after![1]).toBeCloseTo(1, 1);
  });
  it("choc mou : les deux chariots repartent ensemble à p/(m1+m2)", () => {
    const { c } = chocs({ e: 0, m1: 1, m2: 3 });
    expect(c.after![0]).toBeCloseTo(0.25, 1);
    expect(c.after![1]).toBeCloseTo(0.25, 1);
  });
  it("la quantité de mouvement est conservée, pour des masses et des vitesses quelconques", () => {
    const { c, full } = chocs({ m1: 0.7, m2: 1.9, v1: 1.4, v2: -0.8, e: 0.6 });
    const p0 = full.m1 * full.v1 + full.m2 * full.v2;
    const p1 = full.m1 * c.after![0] + full.m2 * c.after![1];
    expect(p1).toBeCloseTo(p0, 1);
  });
  it("les vitesses mesurées suivent la formule avec le coefficient de restitution", () => {
    for (const e of [0, 0.5, 1]) {
      const { c, full } = chocs({ m1: 0.5, m2: 1.5, v1: 1.2, v2: -0.4, e });
      const [a, b] = theoryAfter(full);
      expect(Math.abs(c.after![0] - a), `e=${e} v1'`).toBeLessThan(0.12);
      expect(Math.abs(c.after![1] - b), `e=${e} v2'`).toBeLessThan(0.12);
    }
  });
  it("choc élastique : l'énergie cinétique est conservée à quelques pour cent", () => {
    const { c, full } = chocs({ m1: 0.5, m2: 1.5, v1: 1.2, v2: -0.4, e: 1 });
    const k0 = 0.5 * full.m1 * full.v1 ** 2 + 0.5 * full.m2 * full.v2 ** 2;
    const k1 = 0.5 * full.m1 * c.after![0] ** 2 + 0.5 * full.m2 * c.after![1] ** 2;
    expect(Math.abs(k1 - k0) / k0).toBeLessThan(0.05);
  });
  it("formule exacte : choc mou de masses égales, une seule vitesse finale", () => {
    const [a, b] = theoryAfter({ m1: 2, m2: 2, v1: 2, v2: 0, e: 0 });
    expect(a).toBeCloseTo(1, 9);
    expect(b).toBeCloseTo(1, 9);
  });
});
