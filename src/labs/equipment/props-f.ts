import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { between, glow, rod } from "../props-kit";
import type { GonResult, MichResult, OptResult } from "../sim/optbench";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ banc d'optique : rail, lentille sur cavalier, écran */
interface OptS { r: OptResult }
export function optBenchProp(ctx: BuildCtx, g: THREE.Group): Prop<OptS> {
  base(ctx, g);
  const L = 3.4; // longueur du rail pour 200 cm
  const X = (cm: number) => -L / 2 + (cm / 200) * L;
  const alu = ctx.metal(0xc4ccd1, 0.28);
  g.add(at(block(ctx, L + 0.2, 0.1, 0.22, alu), 0, 0.2, 0));
  const dark = ctx.plastic(0x2a3138, 0.5);
  // objet (lampe + lettre) au zéro
  g.add(at(block(ctx, 0.3, 0.5, 0.3, dark), X(0) - 0.15, 0.5, 0), at(block(ctx, 0.04, 0.3, 0.3, ctx.mat(0xffe9a8, { emissive: 0xffd27a })), X(0), 0.5, 0));
  // lentille sur cavalier
  const lens = new THREE.Group();
  lens.add(at(block(ctx, 0.12, 0.12, 0.3, dark), 0, 0.3, 0), at(block(ctx, 0.03, 0.4, 0.03, alu), 0, 0.55, 0));
  const glass = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 28)), ctx.glass(0.4, 0xcfe3ee));
  glass.rotation.z = Math.PI / 2;
  glass.position.y = 0.85;
  const mirror = at(block(ctx, 0.02, 0.6, 0.6, ctx.metal(0xdfe4e8, 0.1)), 0.06, 0.85, 0);
  lens.add(glass, mirror);
  g.add(lens);
  // écran
  const screen = new THREE.Group();
  screen.add(at(block(ctx, 0.12, 0.12, 0.3, dark), 0, 0.3, 0), at(block(ctx, 0.03, 0.4, 0.03, alu), 0, 0.55, 0), at(block(ctx, 0.04, 0.7, 0.7, ctx.plastic(0xf4f4ee, 0.9)), 0, 1.0, 0));
  g.add(screen);
  const spot = at(block(ctx, 0.01, 0.25, 0.25, glow(ctx, 0xffd27a)), -0.03, 1.0, 0);
  screen.add(spot);
  return {
    update(s, v) {
      lens.position.x = X(v.xl);
      screen.position.x = X(v.xe);
      screen.visible = v.mode === 0;
      mirror.visible = v.mode === 1;
      const sz = s.r.real ? Math.min(0.6, 0.12 + s.r.blur * 0.8) : 0.6;
      spot.scale.set(1, sz / 0.25, sz / 0.25);
      (spot.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + s.r.sharp * 0.8;
    },
  };
}

/* ------------------------------------------------------------------ goniomètre : plateau, collimateur, lunette mobile */
interface GonS { r: GonResult }
export function gonioProp(ctx: BuildCtx, g: THREE.Group): Prop<GonS> {
  base(ctx, g);
  g.add(at(cyl(ctx, 1.1, 1.1, 0.15, ctx.plastic(0x2f3a42, 0.5), 40), 0, 0.17, 0));
  g.add(at(cyl(ctx, 0.35, 0.35, 0.1, ctx.metal(0xc4ccd1, 0.3), 24), 0, 0.3, 0));
  const grating = at(block(ctx, 0.04, 0.5, 0.45, ctx.glass(0.5, 0xbfe0f0)), 0, 0.6, 0);
  g.add(grating);
  const tube = (len: number) => {
    const t = cyl(ctx, 0.12, 0.12, len, ctx.plastic(0x1d252b, 0.45), 16);
    t.rotation.z = Math.PI / 2;
    return t;
  };
  // collimateur fixe à gauche
  const col = new THREE.Group();
  col.add(at(tube(1.0), -0.5, 0, 0));
  col.position.set(-1.0, 0.6, 0);
  g.add(col);
  g.add(at(block(ctx, 0.3, 0.3, 0.3, glow(ctx, 0xffe9a8)), -2.1, 0.6, 0));
  // lunette mobile
  const arm = new THREE.Group();
  arm.add(at(tube(1.3), 0.95, 0, 0), at(block(ctx, 0.12, 0.2, 0.2, ctx.plastic(0x111111, 0.4)), 1.65, 0, 0));
  arm.position.set(0, 0.6, 0);
  g.add(arm);
  return {
    update(s) {
      // lunette visant l'ordre +1 : on lit l'angle par rapport au faisceau direct (vers la droite)
      arm.rotation.y = -THREE.MathUtils.degToRad(s.r.exists ? s.r.devPlus : 0);
      grating.rotation.y = 0;
    },
  };
}

/* ------------------------------------------------------------------ interféromètre de Michelson */
interface MichS { r: MichResult }
export function michProp(ctx: BuildCtx, g: THREE.Group): Prop<MichS> {
  base(ctx, g);
  g.add(at(block(ctx, 0.7, 0.5, 0.5, ctx.plastic(0x2a3138, 0.5)), -1.4, 0.4, 0));
  const beam = ctx.mat(0xff5a4a, { emissive: 0xff3322 });
  const split = at(block(ctx, 0.4, 0.4, 0.4, ctx.glass(0.45, 0xcfe3ee)), 0, 0.4, 0);
  g.add(split);
  const bar = (a: THREE.Vector3, b: THREE.Vector3) => {
    const r = rod(ctx, beam, 6);
    between(r, a, b, 0.012);
    g.add(r);
    return r;
  };
  const beams = [bar(new THREE.Vector3(-1.0, 0.4, 0), new THREE.Vector3(0, 0.4, 0)), bar(new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(1.2, 0.4, 0)), bar(new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(0, 0.4, -1.0)), bar(new THREE.Vector3(0, 0.4, 0), new THREE.Vector3(0, 0.4, 0.9))];
  // miroir fixe (au fond) et miroir mobile (à droite) sur la vis micrométrique
  g.add(at(block(ctx, 0.5, 0.5, 0.05, ctx.metal(0xdfe4e8, 0.1)), 0, 0.4, -1.05));
  const mobile = new THREE.Group();
  mobile.add(at(block(ctx, 0.05, 0.5, 0.5, ctx.metal(0xdfe4e8, 0.1)), 0, 0.4, 0));
  const screw = cyl(ctx, 0.06, 0.06, 0.8, ctx.metal(0xc4ccd1, 0.3), 12);
  screw.rotation.z = Math.PI / 2;
  screw.position.set(0.45, 0.4, 0);
  mobile.add(screw, at(cyl(ctx, 0.16, 0.16, 0.35, ctx.plastic(0x1d252b, 0.45), 20), 0.95, 0.4, 0));
  (mobile.children[mobile.children.length - 1] as THREE.Object3D).rotation.z = Math.PI / 2;
  g.add(mobile);
  const screen = at(block(ctx, 0.05, 0.7, 0.7, ctx.plastic(0xf4f4ee, 0.9)), 0, 0.5, 1.15);
  g.add(screen);
  const rings = new THREE.Mesh(ctx.track(new THREE.RingGeometry(0.05, 0.2, 28)), glow(ctx, 0xff5a4a));
  rings.position.set(0, 0.5, 1.12);
  g.add(rings);
  return {
    update(s, v) {
      mobile.position.x = 1.0 + (s.r.e / 440) * 0.4; // déplacement exagéré : 400 µm représentent 0,4 unité
      const c = v.src === 0 ? 0xff5a4a : v.src === 1 ? 0x4fe36a : 0xffc93a;
      (beam as THREE.MeshStandardMaterial).color.set(c);
      (beam as THREE.MeshStandardMaterial).emissive.set(c);
      (rings.material as THREE.MeshStandardMaterial).color.set(c);
      (rings.material as THREE.MeshStandardMaterial).emissive.set(c);
      beams.forEach((b) => (b.visible = true));
      rings.visible = v.reglage === 0;
    },
  };
}
