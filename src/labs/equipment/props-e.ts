import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { beaker, between, mix, rod } from "../props-kit";
import type { BalReading, CondReading, MicroReading, PhReading, PiedReading } from "../sim/basics";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
const steel = (ctx: BuildCtx) => ctx.metal(0xc4ccd1, 0.28);

/** Pièce à mesurer, posée sur l'axe x entre deux mâchoires : `size` = dimension mesurée en unités de la scène. */
function piece(ctx: BuildCtx, kind: number, size: number): THREE.Object3D {
  const gr = new THREE.Group();
  const m = ctx.metal(0x9aa4ab, 0.35);
  if (kind === 0) {
    const s = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.5, 24, 16)), m);
    s.scale.setScalar(size);
    gr.add(s);
  } else if (kind === 1) {
    const c = cyl(ctx, 0.5, 0.5, 1.2, ctx.metal(0x8b949b, 0.5), 20);
    c.scale.set(size, 1, size);
    gr.add(c);
  } else if (kind === 2) {
    const c = cyl(ctx, 0.5, 0.5, 1, ctx.metal(0xb3bcc2, 0.35), 28);
    c.scale.set(0.55, size, 0.55); // rondelle plate : son épaisseur est la dimension mesurée
    c.rotation.z = Math.PI / 2;
    gr.add(c);
  } else {
    const c = cyl(ctx, 0.5, 0.5, 0.9, ctx.metal(0xc9a24a, 0.35), 32);
    c.scale.set(size, 1, size);
    gr.add(c);
  }
  return gr;
}

/* ------------------------------------------------------------------ pied à coulisse */
interface PiedS { r: PiedReading }
export function piedProp(ctx: BuildCtx, g: THREE.Group): Prop<PiedS> {
  base(ctx, g);
  const U = 0.1; // unités de scène par millimètre
  const x0 = -1.6;
  const bar = ctx.metal(0xdfe4e8, 0.25);
  g.add(at(block(ctx, 3.5, 0.12, 0.35, bar), x0 + 1.75, 0.5, 0));
  g.add(at(block(ctx, 0.16, 0.9, 0.35, bar), x0, 0.9, 0));
  const slider = new THREE.Group();
  slider.add(at(block(ctx, 0.16, 0.9, 0.35, bar), 0, 0.4, 0), at(block(ctx, 0.9, 0.3, 0.4, ctx.plastic(0x2a3138, 0.5)), 0.5, 0.35, 0));
  g.add(slider);
  const holder = new THREE.Group();
  g.add(holder);
  let kind = -1;
  let size = 0;
  return {
    update(s, v) {
      const mm = s.r.shown;
      slider.position.set(x0 + 0.08 + mm * U + 0.08, 0.55, 0);
      if (v.piece !== kind || Math.abs(s.r.truth - size) > 1e-9) {
        holder.clear();
        kind = v.piece;
        size = s.r.truth;
        const p = piece(ctx, kind, s.r.truth * U);
        p.position.set(x0 + 0.16 + (s.r.truth * U) / 2, 0.95, 0);
        holder.add(p);
      }
    },
  };
}

/* ------------------------------------------------------------------ micromètre */
interface MicroS { r: MicroReading }
export function microProp(ctx: BuildCtx, g: THREE.Group): Prop<MicroS> {
  base(ctx, g);
  const U = 0.2;
  const x0 = -0.9;
  const frame = ctx.plastic(0x2f6f9f, 0.4);
  g.add(at(block(ctx, 0.5, 1.5, 0.35, frame), x0 - 0.4, 0.95, 0), at(block(ctx, 2.6, 0.3, 0.35, frame), x0 + 0.85, 1.55, 0));
  const anvil = at(cyl(ctx, 0.12, 0.12, 0.3, steel(ctx)), x0 - 0.05, 0.95, 0);
  anvil.rotation.z = Math.PI / 2;
  g.add(anvil);
  const spindle = new THREE.Group();
  const sp = cyl(ctx, 0.1, 0.1, 1.2, steel(ctx));
  sp.rotation.z = Math.PI / 2;
  sp.position.x = 0.6;
  const thimble = cyl(ctx, 0.28, 0.28, 0.9, ctx.plastic(0x1d252b, 0.45));
  thimble.rotation.z = Math.PI / 2;
  thimble.position.x = 1.5;
  spindle.add(sp, thimble);
  g.add(spindle);
  const holder = new THREE.Group();
  g.add(holder);
  let kind = -1;
  return {
    update(s, v) {
      const gap = s.r.shown * U;
      spindle.position.set(x0 + 0.05 + gap, 0.95, 0);
      if (v.piece !== kind) {
        holder.clear();
        kind = v.piece;
        const p = piece(ctx, [1, 2, 0, 2][kind], s.r.truth * U);
        p.position.set(x0 + 0.05 + (s.r.truth * U) / 2, 0.95, 0);
        holder.add(p);
      }
    },
  };
}

/* ------------------------------------------------------------------ balance */
interface BalS { r: BalReading }
export function balanceProp(ctx: BuildCtx, g: THREE.Group): Prop<BalS> {
  base(ctx, g);
  g.add(at(roundedBox(ctx, 2.8, 0.45, 1.8, 0.08, ctx.plastic(0xe6eaed, 0.45)), 0, 0.32, 0));
  g.add(at(cyl(ctx, 0.75, 0.75, 0.05, steel(ctx), 36), 0, 0.6, 0));
  const glass = ctx.glass(0.18, 0xcfe3ee);
  const walls = new THREE.Group();
  for (const [x, z, w, d] of [[-1.35, 0, 0.04, 1.7], [1.35, 0, 0.04, 1.7], [0, -0.85, 2.7, 0.04]] as const) walls.add(at(block(ctx, w, 1.3, d, glass), x, 1.3, z));
  walls.add(at(block(ctx, 2.7, 0.04, 1.7, glass), 0, 1.95, 0));
  const door = at(block(ctx, 2.7, 1.3, 0.04, glass), 0, 1.3, 0.85);
  g.add(walls, door);
  const holder = new THREE.Group();
  g.add(holder);
  let obj = -1;
  const build = (k: number): THREE.Object3D => {
    const o = new THREE.Group();
    if (k === 0 || k === 1) {
      const c = cyl(ctx, k === 0 ? 0.32 : 0.2, k === 0 ? 0.32 : 0.2, k === 0 ? 0.42 : 0.07, ctx.metal(k === 0 ? 0xb3bcc2 : 0xd1a94a, 0.3), 28);
      c.position.y = k === 0 ? 0.21 : 0.04;
      o.add(c);
    } else {
      const f = cyl(ctx, 0.3, 0.3, 0.62, ctx.glass(0.3, 0xcfe3ee), 28);
      f.position.y = 0.31;
      o.add(f);
      if (k === 3) {
        const w = cyl(ctx, 0.27, 0.27, 0.34, ctx.liquid(0x4f9bd6, 0.7), 24);
        w.position.y = 0.19;
        o.add(w);
      }
    }
    return o;
  };
  return {
    update(_s, v) {
      if (v.obj !== obj) {
        holder.clear();
        obj = v.obj;
        const o = build(obj);
        o.position.set(0, 0.63, 0);
        holder.add(o);
      }
      door.position.x = v.portes === 1 ? 0 : 1.2; // porte coulissée : ouverte = décalée sur le côté
    },
  };
}

/* ------------------------------------------------------------------ bain thermostaté et capteurs */
interface ThS { Ts: number; Tb: number }
export function thermoProp(ctx: BuildCtx, g: THREE.Group): Prop<ThS> {
  base(ctx, g);
  g.add(at(roundedBox(ctx, 1.6, 0.25, 1.6, 0.06, ctx.plastic(0x2a3138, 0.5)), 0, 0.22, 0));
  const b = beaker(ctx, 0.62, 1.3, 0x7fb8e6, 0.55);
  b.group.position.set(0, 0.35, 0);
  g.add(b.group);
  const bar = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 10)), ctx.plastic(0xf2f2f2, 0.4));
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.5, 0);
  g.add(bar);
  const mk = (color: number, len: number, r: number, x: number) => {
    const m = cyl(ctx, r, r, len, ctx.plastic(color, 0.4), 12);
    m.position.set(x, 0.35 + 1.0 - len / 2 + 0.5, 0.1);
    return m;
  };
  const probes = [mk(0xd8d2c4, 1.9, 0.07, 0.25), mk(0x8a8f94, 1.6, 0.035, 0.25), mk(0xb7bec3, 1.7, 0.05, 0.25)];
  probes.forEach((p, i) => ((p.visible = i === 0), g.add(p)));
  const col = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.03, 0.03, 1, 8)), ctx.plastic(0xd8332f, 0.35));
  col.position.set(0.25, 1.0, 0.1);
  g.add(col);
  let spin = 0;
  let stir = false;
  return {
    update(s, v) {
      probes.forEach((p, i) => (p.visible = i === v.capt));
      col.visible = v.capt === 0;
      const h = Math.max(0.05, 0.5 + (s.Ts - 0) / 100);
      col.scale.y = h;
      col.position.y = 0.35 + 0.4 + h / 2;
      b.mat.color.copy(mix(0x7fb8e6, 0xf0a84a, (s.Tb - 20) / 70));
      stir = v.agit === 1;
    },
    tick(dt) {
      if (stir) spin += dt * 12;
      bar.rotation.y = spin;
    },
  };
}

/* ------------------------------------------------------------------ pH-mètre : bécher et électrode */
interface PhS { r: PhReading }
export function phProp(ctx: BuildCtx, g: THREE.Group): Prop<PhS> {
  base(ctx, g);
  const b = beaker(ctx, 0.6, 1.2, 0xcccccc, 0.6);
  b.group.position.set(-0.4, 0.1, 0);
  g.add(b.group);
  const stand = ctx.metal(0x8d979d, 0.4);
  g.add(at(cyl(ctx, 0.05, 0.05, 2.0, stand, 10), 1.3, 1.1, -0.4), at(block(ctx, 0.9, 0.06, 0.06, stand), 0.9, 2.0, -0.4));
  const el = cyl(ctx, 0.1, 0.1, 1.5, ctx.glass(0.4, 0xdfeaf0), 16);
  el.position.set(0.0, 1.2, -0.2);
  const bulb = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.1, 14, 10)), ctx.glass(0.55, 0xbfe0f0));
  bulb.position.set(0.0, 0.42, -0.2);
  g.add(el, bulb);
  const cable = rod(ctx, ctx.plastic(0x222a30, 0.5), 8);
  between(cable, new THREE.Vector3(0.0, 1.95, -0.2), new THREE.Vector3(0.9, 2.0, -0.4), 0.035);
  g.add(cable);
  const colors = [0xd9534f, 0xe8943a, 0xd9c83a, 0x6cc07a, 0x4fa3d6, 0x6a74d8];
  return {
    update(s) {
      const f = Math.min(1, Math.max(0, s.r.truth / 14)) * (colors.length - 1);
      const i = Math.floor(f);
      b.mat.color.copy(mix(colors[i], colors[Math.min(colors.length - 1, i + 1)], f - i));
    },
  };
}

/* ------------------------------------------------------------------ conductimètre : cellule à deux plaques */
interface CondS { r: CondReading }
export function condProp(ctx: BuildCtx, g: THREE.Group): Prop<CondS> {
  base(ctx, g);
  const b = beaker(ctx, 0.6, 1.2, 0xbcd9ea, 0.5);
  b.group.position.set(-0.3, 0.1, 0);
  g.add(b.group);
  const cell = new THREE.Group();
  cell.add(at(cyl(ctx, 0.16, 0.16, 1.5, ctx.plastic(0xe9edf0, 0.5), 16), 0, 0.95, 0));
  for (const s of [-1, 1]) cell.add(at(block(ctx, 0.02, 0.3, 0.2, ctx.metal(0xd9dde0, 0.2)), s * 0.1, 0.35, 0));
  cell.position.set(-0.3, 0.55, 0);
  g.add(cell);
  const cable = rod(ctx, ctx.plastic(0x222a30, 0.5), 8);
  between(cable, new THREE.Vector3(-0.3, 2.3, 0), new THREE.Vector3(1.3, 1.2, 0.3), 0.035);
  g.add(cable);
  return {
    update(s) {
      b.mat.color.copy(mix(0xbcd9ea, 0x8fc0dc, Math.min(1, s.r.truth25 / 13000)));
    },
  };
}
