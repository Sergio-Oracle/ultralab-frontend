import type { Rapier } from "./physics";
import { STEP } from "./physics";

export interface CollisionOpts {
  m1: number;
  m2: number;
  v1: number;
  v2: number;
  e: number; // coefficient de restitution : 0 = choc mou, 1 = choc élastique
}
export const HALF = 0.25; // demi-longueur d'un chariot
export const START_X = 1.5;

/** Vitesses après le choc de deux corps sur un rail, par conservation de la quantité de mouvement et définition de e. */
export function theoryAfter(o: CollisionOpts): [number, number] {
  const M = o.m1 + o.m2;
  return [((o.m1 - o.e * o.m2) * o.v1 + (1 + o.e) * o.m2 * o.v2) / M, ((o.m2 - o.e * o.m1) * o.v2 + (1 + o.e) * o.m1 * o.v1) / M];
}

/** Deux chariots sur un rail à coussin d'air : pas de frottement, pas de pesanteur, mouvement le long de x seulement. */
export class Collision {
  readonly world;
  readonly b1;
  readonly b2;
  private acc = 0;
  time = 0;
  /** Vitesses juste après le premier choc, mesurées par le moteur. */
  after: [number, number] | null = null;
  private hitAt: number | null = null;
  released = false;

  constructor(
    R: Rapier,
    readonly o: CollisionOpts,
  ) {
    this.world = new R.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = STEP;
    for (const x of [-3.6, 3.6]) {
      const w = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, 0, 0));
      this.world.createCollider(R.ColliderDesc.cuboid(0.05, 0.3, 0.3).setFriction(0).setRestitution(1), w);
    }
    const mk = (x: number, v: number, m: number) => {
      const b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, 0, 0).setLinvel(0, 0, 0).enabledTranslations(true, false, false).enabledRotations(false, false, false).setCanSleep(false));
      const vol = 8 * HALF * 0.15 * 0.15;
      this.world.createCollider(R.ColliderDesc.cuboid(HALF, 0.15, 0.15).setDensity(m / vol).setFriction(0).setRestitution(o.e).setRestitutionCombineRule(R.CoefficientCombineRule.Max), b);
      b.userData = { v };
      return b;
    };
    this.b1 = mk(-START_X, o.v1, o.m1);
    this.b2 = mk(START_X, o.v2, o.m2);
  }

  release(): void {
    this.released = true;
    this.b1.setLinvel({ x: this.o.v1, y: 0, z: 0 }, true);
    this.b2.setLinvel({ x: this.o.v2, y: 0, z: 0 }, true);
  }

  advance(dt: number): void {
    if (!this.released) return;
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= STEP) {
      this.world.step();
      this.acc -= STEP;
      this.time += STEP;
      if (this.hitAt === null && Math.abs(this.b2.translation().x - this.b1.translation().x) <= 2 * HALF + 0.004) this.hitAt = this.time;
      if (this.hitAt !== null && !this.after && this.time - this.hitAt > 0.05) this.after = [this.b1.linvel().x, this.b2.linvel().x];
    }
  }

  get hit(): boolean {
    return this.hitAt !== null;
  }
}
