import type { Rapier } from "./physics";
import { G, STEP } from "./physics";

export type Shape = "bloc" | "cylindre" | "bille";
export const SHAPES: readonly Shape[] = ["bloc", "cylindre", "bille"];
export const RAMP_LENGTH = 4;
const START = 0.35; // distance du départ au sommet, le long de la pente
const SIZE = 0.16; // demi-côté / rayon

export interface RampOpts {
  angleDeg: number;
  mu: number;
  shape: Shape;
  massKg: number;
}

/** Accélération théorique le long de la pente (m/s²) : bloc qui glisse, cylindre ou bille qui roule sans glisser tant que le frottement suffit. */
export function theoryAccel(o: RampOpts): number {
  const th = (o.angleDeg * Math.PI) / 180;
  const slide = Math.max(0, G * (Math.sin(th) - o.mu * Math.cos(th)));
  if (o.shape === "bloc") return slide;
  const k = o.shape === "bille" ? 2 / 5 : 1 / 2; // moment d'inertie = k·m·r²
  const rollA = (G * Math.sin(th)) / (1 + k);
  const need = (k / (1 + k)) * Math.tan(th); // frottement minimal pour rouler sans glisser
  return o.mu >= need ? rollA : slide;
}

export class Ramp {
  readonly world;
  readonly body;
  private readonly d: [number, number];
  private readonly n: [number, number];
  private readonly top: [number, number];
  private acc = 0;
  time = 0;
  released = false;

  constructor(
    R: Rapier,
    readonly o: RampOpts,
  ) {
    const th = (o.angleDeg * Math.PI) / 180;
    this.world = new R.World({ x: 0, y: -G, z: 0 });
    this.world.timestep = STEP;
    this.d = [Math.cos(th), -Math.sin(th)];
    this.n = [Math.sin(th), Math.cos(th)];
    this.top = [-RAMP_LENGTH * Math.cos(th), RAMP_LENGTH * Math.sin(th)];
    // pente : plaque fixe dont la face supérieure passe par le sommet et par l'origine
    const sc = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(this.top[0] / 2 - this.n[0] * 0.05, this.top[1] / 2 - this.n[1] * 0.05, 0).setRotation({ x: 0, y: 0, z: Math.sin(-th / 2), w: Math.cos(-th / 2) }));
    this.world.createCollider(R.ColliderDesc.cuboid(RAMP_LENGTH / 2 + 0.2, 0.05, 0.5).setFriction(o.mu), sc);
    // sol horizontal prolongeant la pente
    const fl = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(2, -0.05, 0));
    this.world.createCollider(R.ColliderDesc.cuboid(4, 0.05, 0.5).setFriction(0.4), fl);
    // butoir au bout du sol
    const wl = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(4.5, 0.4, 0));
    this.world.createCollider(R.ColliderDesc.cuboid(0.05, 0.4, 0.5).setFriction(0.2), wl);
    const s0: [number, number] = [this.top[0] + this.d[0] * START, this.top[1] + this.d[1] * START];
    const cy = SIZE + 0.002;
    const desc = R.RigidBodyDesc.dynamic()
      .setTranslation(s0[0] + this.n[0] * cy, s0[1] + this.n[1] * cy, 0)
      .setRotation({ x: 0, y: 0, z: Math.sin(-th / 2), w: Math.cos(-th / 2) })
      .enabledTranslations(true, true, false)
      .enabledRotations(false, false, true)
      .setCanSleep(false);
    this.body = this.world.createRigidBody(desc);
    const vol = o.shape === "bloc" ? 8 * SIZE ** 3 * 1.2 : o.shape === "bille" ? (4 / 3) * Math.PI * SIZE ** 3 : Math.PI * SIZE ** 2 * 2 * SIZE;
    const base =
      o.shape === "bloc"
        ? R.ColliderDesc.cuboid(SIZE * 1.1, SIZE, SIZE)
        : o.shape === "bille"
          ? R.ColliderDesc.ball(SIZE)
          : R.ColliderDesc.cylinder(SIZE, SIZE).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }); // axe du cylindre le long de z
    this.world.createCollider(base.setFriction(o.mu).setDensity(o.massKg / vol).setRestitution(0), this.body);
    this.body.sleep();
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
  }

  release(): void {
    this.released = true;
    this.body.wakeUp();
  }

  /** Avance de `dt` secondes (pas fixe de 1/120 s). */
  advance(dt: number): void {
    if (!this.released) return;
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= STEP) {
      this.world.step();
      this.acc -= STEP;
      this.time += STEP;
    }
  }

  /** Distance parcourue le long de la pente depuis le départ (m). */
  get travelled(): number {
    const p = this.body.translation();
    return (p.x - (this.top[0] + this.d[0] * START + this.n[0] * (SIZE + 0.002))) * this.d[0] + (p.y - (this.top[1] + this.d[1] * START + this.n[1] * (SIZE + 0.002))) * this.d[1];
  }
  /** Vitesse le long de la pente (m/s). */
  get speed(): number {
    const v = this.body.linvel();
    return v.x * this.d[0] + v.y * this.d[1];
  }
  /** Accélération estimée à partir de la vitesse atteinte (v = a·t), tant que l'objet est sur la pente. */
  get measuredAccel(): number | null {
    if (this.time < 0.25 || this.travelled > RAMP_LENGTH - START - 0.1) return null;
    return this.speed / this.time;
  }
  get onRamp(): boolean {
    return this.travelled < RAMP_LENGTH - START - 0.1;
  }
}
