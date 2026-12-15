import { beforeAll, describe, expect, it } from "vitest";
import { BIN, Gripper, holdLimit, ik, MIN_TIP, PickPlace, polar, CUBES_AT } from "./grasp";
import { loadRapier, type Rapier } from "./physics";
import { forwardKinematics } from "./robot";

let R: Rapier;
beforeAll(async () => {
  R = await loadRapier();
}, 30000);

describe("cinématique inverse", () => {
  it("retrouve la position demandée", () => {
    for (const [r, h] of [[1.25, 0.25], [1.3, 0.62], [0.9, 0.5], [1.6, 0.3]] as const) {
      const k = ik(r, h)!;
      const f = forwardKinematics({ yaw: 0, ...k });
      expect(f.reach).toBeCloseTo(r, 6);
      expect(f.tip.y).toBeCloseTo(h, 6);
    }
  });
  it("renvoie null hors de portée", () => {
    expect(ik(2.5, 0.5)).toBeNull();
  });
  it("limite de maintien par frottement : 2·μ·F / g", () => {
    expect(holdLimit(20, 1)).toBeCloseTo(40 / 9.81, 6);
  });
});

function run(g: Gripper, pp: PickPlace, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    pp.update(1 / 60);
    g.advance(1 / 60);
  }
}

describe("Rapier : pince et cubes", () => {
  it("les cubes restent posés au départ", () => {
    const g = new Gripper(R, { cubeMass: 0.5, force: 30 });
    g.advance(1);
    CUBES_AT.forEach((c, i) => {
      const p = polar(c.r, c.yaw);
      expect(g.cubePos(i).y).toBeCloseTo(0.05, 2);
      expect(g.cubePos(i).x).toBeCloseTo(p.x, 2);
    });
    expect(g.delivered()).toBe(0);
    g.dispose();
  });
  it("la pince saisit un cube, le soulève et le porte", () => {
    const g = new Gripper(R, { cubeMass: 0.5, force: 30 });
    const pp = new PickPlace(g);
    pp.start();
    let maxLift = 0;
    for (let t = 0; t < 14; t += 1 / 60) {
      pp.update(1 / 60);
      g.advance(1 / 60);
      for (let i = 0; i < 3; i++) maxLift = Math.max(maxLift, g.cubePos(i).y);
    }
    expect(maxLift).toBeGreaterThan(0.3); // un cube a été soulevé nettement
    g.dispose();
  });
  it("le cycle automatique met les trois cubes dans le bac", () => {
    const g = new Gripper(R, { cubeMass: 0.5, force: 30 });
    const pp = new PickPlace(g);
    pp.start();
    run(g, pp, 120);
    expect(g.delivered()).toBe(3);
    expect(pp.running).toBe(false);
    g.dispose();
  }, 60000);
  it("une pince trop faible laisse échapper un cube lourd", () => {
    const g = new Gripper(R, { cubeMass: 3, force: 4 }); // limite théorique : 0,8 kg
    expect(holdLimit(4, 1)).toBeLessThan(3);
    const pp = new PickPlace(g);
    pp.start();
    run(g, pp, 40);
    expect(g.delivered()).toBe(0);
    g.dispose();
  }, 60000);
  it("la butée logicielle empêche les doigts d'entrer dans le sol", () => {
    const g = new Gripper(R, { cubeMass: 0.5, force: 30 });
    g.target = { yaw: 0, shoulder: 0.2, elbow: -0.1, gap: 0.2 };
    g.advance(4);
    expect(g.handPos().y).toBeGreaterThanOrEqual(MIN_TIP - 1e-9);
    for (let i = 0; i < 2; i++) expect(g.fingerPos(i).p.y).toBeGreaterThan(0.05);
    g.dispose();
  });
  void BIN;
});
