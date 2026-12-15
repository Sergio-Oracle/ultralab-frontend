import type { Rapier } from "./physics";
import { G, STEP } from "./physics";
import { ARM, deg, forwardKinematics } from "./robot";

export const CUBE_HALF = 0.05;
export const FINGER = { hx: 0.015, hy: 0.1, hz: 0.05 };
/** Décalage vertical entre la pince (bout du bras) et le centre des doigts. */
const FINGER_DROP = 0.12;
/** Hauteur minimale du bout du bras : butée logicielle qui protège le sol. */
export const MIN_TIP = FINGER_DROP + FINGER.hy + 0.005;
export const OPEN = 0.2;
const MAX_SPEED = { joint: 1.2, gap: 0.35 }; // rad/s et m/s

/** Position polaire (rayon, lacet en radians) → repère de la scène. */
export const polar = (r: number, yaw: number) => ({ x: r * Math.cos(yaw), z: -r * Math.sin(yaw) });
export const CUBES_AT = [
  { r: 1.25, yaw: deg(-25) },
  { r: 1.35, yaw: deg(5) },
  { r: 1.1, yaw: deg(32) },
];
export const BIN = { r: 1.3, yaw: deg(-70), radius: 0.27 };
/** Emplacements de dépose dans le bac (décalages en m par rapport à son centre) pour que les cubes ne s'empilent pas. */
export const SLOTS = [{ dx: -0.1, dz: -0.09 }, { dx: 0.1, dz: -0.09 }, { dx: 0, dz: 0.11 }];

/** Angles d'épaule et de coude pour que le bout du bras soit à la distance r de l'axe et à la hauteur h (coude vers le haut). */
export function ik(r: number, h: number): { shoulder: number; elbow: number } | null {
  const dx = r;
  const dz = h - ARM.base;
  const D = Math.hypot(dx, dz);
  const c = (D * D - ARM.upper ** 2 - ARM.fore ** 2) / (2 * ARM.upper * ARM.fore);
  if (c < -1 || c > 1) return null;
  const elbow = -Math.acos(c);
  const shoulder = Math.atan2(dz, dx) - Math.atan2(ARM.fore * Math.sin(elbow), ARM.upper + ARM.fore * Math.cos(elbow));
  return { shoulder, elbow };
}
/** Masse maximale (kg) qu'une pince retient par frottement : 2·μ·F / g, avec les deux doigts. */
export const holdLimit = (forceN: number, mu: number) => (2 * mu * forceN) / G;

export interface Pose { yaw: number; shoulder: number; elbow: number; gap: number }

export class Gripper {
  readonly world;
  readonly cubes: { body: ReturnType<InstanceType<Rapier["World"]>["createRigidBody"]>; collider: ReturnType<InstanceType<Rapier["World"]>["createCollider"]> }[] = [];
  readonly fingers;
  private readonly hand;
  private readonly joints;
  /** Consigne et pose réelle (la pose suit la consigne à vitesse limitée comme les moteurs d'un vrai bras). */
  target: Pose = { yaw: 0, shoulder: deg(40), elbow: deg(-60), gap: OPEN };
  pose: Pose = { ...this.target };
  private acc = 0;
  floorWarn = false;

  constructor(R: Rapier, o: { cubeMass: number; force: number }) {
    this.world = new R.World({ x: 0, y: -G, z: 0 });
    this.world.timestep = STEP;
    const floor = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.05, 0));
    this.world.createCollider(R.ColliderDesc.cuboid(4, 0.05, 4).setFriction(0.8), floor);
    for (const c of CUBES_AT) {
      const p = polar(c.r, c.yaw);
      const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, CUBE_HALF + 0.001, p.z).setRotation(this.yawQuat(c.yaw)).setCcdEnabled(true));
      const collider = this.world.createCollider(R.ColliderDesc.cuboid(CUBE_HALF, CUBE_HALF, CUBE_HALF).setFriction(1).setRestitution(0).setMass(o.cubeMass), body);
      this.cubes.push({ body, collider });
    }
    this.hand = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0));
    this.fingers = [-1, 1].map(() => {
      const b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, 1 - FINGER_DROP, 0).setCanSleep(false));
      this.world.createCollider(R.ColliderDesc.cuboid(FINGER.hx, FINGER.hy, FINGER.hz).setFriction(1).setRestitution(0).setMass(0.15), b);
      return b;
    });
    this.joints = this.fingers.map((f, i) => {
      const j = this.world.createImpulseJoint(R.JointData.prismatic({ x: 0, y: -FINGER_DROP, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), this.hand, f, true) as InstanceType<Rapier["PrismaticImpulseJoint"]>;
      j.setLimits(-0.14, 0.14);
      void i;
      return j;
    });
    this.setForce(o.force);
    this.place();
    this.drive(OPEN);
    // laisse les doigts se mettre en place
    for (let i = 0; i < 30; i++) this.world.step();
  }

  private yawQuat(yaw: number) {
    return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
  }
  setForce(n: number) {
    for (const j of this.joints) j.setMotorMaxForce(n);
  }
  setMass(m: number) {
    for (const c of this.cubes) c.collider.setMass(m);
  }
  /** Position du bout du bras (m) pour la pose réelle. */
  tip() {
    return forwardKinematics({ yaw: this.pose.yaw, shoulder: this.pose.shoulder, elbow: this.pose.elbow });
  }
  private handCentre() {
    const t = this.tip().tip;
    const y = Math.max(t.y, MIN_TIP);
    this.floorWarn = t.y < MIN_TIP - 1e-6;
    return { x: t.x, y, z: t.z };
  }
  private place() {
    const h = this.handCentre();
    // axe local x de la main = tangente au cercle de lacet
    const th = this.pose.yaw - Math.PI / 2;
    this.hand.setNextKinematicTranslation(h);
    this.hand.setNextKinematicRotation({ x: 0, y: Math.sin(th / 2), z: 0, w: Math.cos(th / 2) });
  }
  private drive(gap: number) {
    // le moteur de chaque doigt vise la position « ouverture/2 » de son côté ; il pousse au plus avec la force réglée
    this.joints[0].configureMotorPosition(-gap / 2, 3000, 80);
    this.joints[1].configureMotorPosition(gap / 2, 3000, 80);
  }
  /** Avance la simulation de dt secondes. */
  advance(dt: number) {
    this.acc += dt;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      const m = (cur: number, tgt: number, v: number) => cur + Math.max(-v * STEP, Math.min(v * STEP, tgt - cur));
      this.pose = {
        yaw: m(this.pose.yaw, this.target.yaw, MAX_SPEED.joint),
        shoulder: m(this.pose.shoulder, this.target.shoulder, MAX_SPEED.joint),
        elbow: m(this.pose.elbow, this.target.elbow, MAX_SPEED.joint),
        gap: m(this.pose.gap, this.target.gap, MAX_SPEED.gap),
      };
      this.place();
      this.drive(this.pose.gap - 0.0);
      this.world.step();
    }
  }
  /** Les moteurs ont atteint la consigne. */
  settled(tol = 0.004): boolean {
    const a = this.pose, b = this.target;
    return Math.abs(a.yaw - b.yaw) < tol && Math.abs(a.shoulder - b.shoulder) < tol && Math.abs(a.elbow - b.elbow) < tol && Math.abs(a.gap - b.gap) < 0.002;
  }
  cubePos(i: number) {
    return this.cubes[i].body.translation();
  }
  /** Cubes déposés dans le bac. */
  delivered(): number {
    const b = polar(BIN.r, BIN.yaw);
    return this.cubes.filter((c) => {
      const t = c.body.translation();
      return Math.hypot(t.x - b.x, t.z - b.z) < BIN.radius && t.y < CUBE_HALF + 0.03;
    }).length;
  }
  /** Cubes soulevés du sol et près de la main. */
  held(): number {
    const h = this.handCentre();
    return this.cubes.filter((c) => {
      const t = c.body.translation();
      return t.y > CUBE_HALF + 0.03 && Math.hypot(t.x - h.x, t.z - h.z) < 0.12;
    }).length;
  }
  fingerPos(i: number) {
    return { p: this.fingers[i].translation(), q: this.fingers[i].rotation() };
  }
  handPos() {
    return this.handCentre();
  }
  dispose() {
    this.world.free();
  }
}

/** Cycle automatique : prendre le cube le plus proche encore hors du bac, le porter dans le bac, l'ouvrir. */
type Step = { r: number; yaw: number; h: number; gap: number; wait: number; label: string };
export class PickPlace {
  private queue: Step[] = [];
  private waiting = 0;
  current = "à l'arrêt";
  running = false;
  cycles = 0;
  constructor(private readonly g: Gripper) {}
  start() {
    this.running = true;
    this.queue = [];
    this.waiting = 0;
  }
  stop() {
    this.running = false;
    this.queue = [];
    this.current = "à l'arrêt";
  }
  private plan() {
    const b = polar(BIN.r, BIN.yaw);
    let best = -1, bd = Infinity;
    this.g.cubes.forEach((c, i) => {
      const t = c.body.translation();
      if (Math.hypot(t.x - b.x, t.z - b.z) < BIN.radius) return;
      const h = this.g.handPos();
      const d = Math.hypot(t.x - h.x, t.z - h.z);
      if (d < bd) (bd = d), (best = i);
    });
    if (best < 0) {
      this.stop();
      this.current = "terminé : tous les cubes sont dans le bac";
      return;
    }
    const t = this.g.cubePos(best);
    const r = Math.hypot(t.x, t.z);
    const yaw = Math.atan2(-t.z, t.x);
    const hover = 0.62;
    const grab = MIN_TIP + 0.012;
    const slot = SLOTS[this.g.delivered() % SLOTS.length];
    const bc = polar(BIN.r, BIN.yaw);
    const dx = bc.x + slot.dx;
    const dz = bc.z + slot.dz;
    const br = Math.hypot(dx, dz);
    const byaw = Math.atan2(-dz, dx);
    this.queue = [
      { r, yaw, h: hover, gap: OPEN, wait: 0, label: "se place au-dessus du cube" },
      { r, yaw, h: grab, gap: OPEN, wait: 0.2, label: "descend" },
      { r, yaw, h: grab, gap: 0, wait: 0.8, label: "ferme la pince" },
      { r, yaw, h: hover, gap: 0, wait: 0.2, label: "soulève le cube" },
      { r: br, yaw: byaw, h: hover, gap: 0, wait: 0.1, label: "porte le cube au bac" },
      { r: br, yaw: byaw, h: grab + 0.08, gap: 0, wait: 0.1, label: "descend" },
      { r: br, yaw: byaw, h: grab + 0.08, gap: OPEN, wait: 0.7, label: "ouvre la pince" },
      { r: br, yaw: byaw, h: hover, gap: OPEN, wait: 0, label: "remonte" },
    ];
    this.cycles++;
  }
  update(dt: number) {
    if (!this.running) return;
    if (this.waiting > 0) {
      this.waiting -= dt;
      return;
    }
    if (this.queue.length && this.g.settled()) {
      const s = this.queue.shift()!;
      this.apply(s);
      return;
    }
    if (!this.queue.length && this.g.settled()) this.plan();
    if (this.queue.length && !this.g.settled()) return;
    if (this.queue.length) this.apply(this.queue.shift()!);
  }
  private apply(s: Step) {
    const k = ik(s.r, s.h);
    if (!k) return;
    this.g.target = { yaw: s.yaw, shoulder: k.shoulder, elbow: k.elbow, gap: s.gap };
    this.waiting = s.wait;
    this.current = s.label;
  }
}
