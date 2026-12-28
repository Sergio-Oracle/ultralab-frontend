import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { between, glow, mix, rod } from "../props-kit";
import type { LcrReading, MmResult, PsuState } from "../sim/benchtop";
import { COUPLINGS } from "../sim/benchtop";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };

/** Résistance à fils : corps beige et quatre bagues. */
function resistor(ctx: BuildCtx, len = 0.8, bands: number[] = [0x8a4b21, 0x111111, 0xc43c1b, 0xd4af37]): THREE.Group {
  const g = new THREE.Group();
  const body = cyl(ctx, 0.11, 0.11, len * 0.6, ctx.plastic(0xe3cfa6, 0.6), 16);
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const lead = ctx.metal(0xb7bec3, 0.35);
  for (const s of [-1, 1]) {
    const l = cyl(ctx, 0.018, 0.018, len * 0.4, lead, 8);
    l.rotation.z = Math.PI / 2;
    l.position.x = s * len * 0.4;
    g.add(l);
  }
  bands.forEach((c, i) => {
    const b = cyl(ctx, 0.115, 0.115, 0.035, ctx.plastic(c, 0.5), 16);
    b.rotation.z = Math.PI / 2;
    b.position.x = -len * 0.2 + i * len * 0.12;
    g.add(b);
  });
  return g;
}

/** Plaque d'essais blanche avec rails. */
function breadboard(ctx: BuildCtx, w: number, d: number): THREE.Group {
  const g = new THREE.Group();
  g.add(at(roundedBox(ctx, w, 0.12, d, 0.04, ctx.plastic(0xeef1f3, 0.6)), 0, 0.06, 0));
  const rail = ctx.plastic(0xc9d2d8, 0.6);
  g.add(at(block(ctx, w * 0.94, 0.02, 0.06, rail), 0, 0.13, d * 0.38), at(block(ctx, w * 0.94, 0.02, 0.06, rail), 0, 0.13, -d * 0.38));
  const hole = ctx.plastic(0x55616a, 0.7);
  for (let i = 0; i < 14; i++) for (const z of [-0.18, 0.18]) g.add(at(block(ctx, 0.05, 0.02, 0.05, hole), -w * 0.4 + (i * w * 0.8) / 13, 0.13, z));
  return g;
}

const wire = (ctx: BuildCtx, a: THREE.Vector3, b: THREE.Vector3, color: number, t = 0.03) => {
  const w = rod(ctx, ctx.plastic(color, 0.5), 8);
  between(w, a, b, t);
  return w;
};

function bnc(ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  const c = cyl(ctx, 0.1, 0.1, 0.25, ctx.metal(0xc4ccd1, 0.3), 16);
  c.rotation.z = Math.PI / 2;
  g.add(c);
  return g;
}

/* ------------------------------------------------------------------ oscilloscope : plaque d'essais RC et sonde */
interface ScopeS { m: { vpp: number | null }[] }
export function scopeProp(ctx: BuildCtx, g: THREE.Group): Prop<ScopeS> {
  g.add(at(breadboard(ctx, 3.6, 1.8), 0, 0, 0));
  const R = at(resistor(ctx), -0.55, 0.22, -0.18);
  const C = new THREE.Group();
  const capBody = cyl(ctx, 0.17, 0.17, 0.28, ctx.plastic(0x2f6f9a, 0.5), 20);
  C.add(capBody);
  C.position.set(0.55, 0.28, 0.18);
  g.add(R, C);
  // fils vers le générateur (à gauche) et la masse
  g.add(wire(ctx, new THREE.Vector3(-0.95, 0.2, -0.18), new THREE.Vector3(-1.6, 0.2, -0.5), 0xd9534f), wire(ctx, new THREE.Vector3(0.55, 0.15, 0.3), new THREE.Vector3(1.0, 0.15, 0.55), 0x2f343a));
  g.add(wire(ctx, new THREE.Vector3(-0.15, 0.2, -0.18), new THREE.Vector3(0.45, 0.2, 0.0), 0xe7b416));
  // sonde : pointe, corps et câble
  const probe = new THREE.Group();
  const tip = cyl(ctx, 0.015, 0.015, 0.45, ctx.metal(0xdde3e6, 0.25), 8);
  tip.position.y = -0.2;
  const body = cyl(ctx, 0.07, 0.07, 0.7, ctx.plastic(0x2a3138, 0.5), 14);
  body.position.y = 0.3;
  const atten = cyl(ctx, 0.1, 0.1, 0.3, ctx.plastic(0xc4572e, 0.5), 14);
  atten.position.y = 0.55;
  probe.add(tip, body, atten);
  probe.position.set(0.15, 0.62, -0.1);
  probe.rotation.z = -0.35;
  g.add(probe);
  const cable = rod(ctx, ctx.plastic(0x2a3138, 0.5), 8);
  between(cable, new THREE.Vector3(0.3, 1.45, -0.1), new THREE.Vector3(1.6, 0.9, -0.7), 0.045);
  g.add(cable, at(bnc(ctx), 1.7, 0.9, -0.72));
  const led = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.07, 12, 8)), glow(ctx, 0x2a3138));
  led.position.set(0.0, 0.3, 0.55);
  g.add(led);
  let t = 0;
  let gain = 1;
  let f = 1000;
  return {
    update(s, v) {
      atten.visible = v.probe !== 0;
      f = [100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5][v.f];
      const a = s.m[0]?.vpp, b = s.m[1]?.vpp;
      gain = a && b ? Math.min(1, b / a) : 1;
      (led.material as THREE.MeshStandardMaterial).color.set(v.cpl === COUPLINGS.length - 1 ? 0x2a3138 : 0xffd54f);
    },
    tick(dt) {
      t += dt;
      const k = (Math.sin(t * (2 + Math.log10(f))) + 1) / 2;
      (led.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + k * gain * 1.4;
    },
  };
}

/* ------------------------------------------------------------------ générateur : câble BNC et charge */
interface GbfS { mismatch: boolean; ratio: number }
export function gbfProp(ctx: BuildCtx, g: THREE.Group): Prop<GbfS> {
  g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
  const cable = rod(ctx, ctx.plastic(0x1f2428, 0.5), 10);
  between(cable, new THREE.Vector3(-1.7, 0.5, 0.5), new THREE.Vector3(0.5, 0.18, -0.1), 0.07);
  g.add(cable, at(bnc(ctx), -1.8, 0.5, 0.5));
  // boîte de charge
  g.add(at(roundedBox(ctx, 1.1, 0.5, 0.8, 0.06, ctx.plastic(0x4a6b82, 0.5)), 0.95, 0.35, -0.1), at(bnc(ctx), 0.35, 0.35, -0.1));
  const led = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.08, 12, 8)), glow(ctx, 0x2fb36a));
  led.position.set(1.2, 0.64, 0.12);
  g.add(led);
  // terminaison 50 Ω (bouchon cylindrique) ou résistance de 1 kΩ, ou rien (sortie à vide)
  const term = at(cyl(ctx, 0.13, 0.13, 0.4, ctx.metal(0x9aa6ad, 0.3), 16), 0.95, 0.8, -0.1);
  const r1k = at(resistor(ctx, 0.9, [0x8a4b21, 0x111111, 0xc43c1b, 0xd4af37]), 0.95, 0.72, -0.1);
  g.add(term, r1k);
  let t = 0;
  let mis = false;
  return {
    update(s, v) {
      term.visible = v.load === 0;
      r1k.visible = v.load === 1;
      mis = s.mismatch;
      (led.material as THREE.MeshStandardMaterial).color.set(mis ? 0xff8a3d : 0x2fb36a);
      (led.material as THREE.MeshStandardMaterial).emissive.set(mis ? 0xff8a3d : 0x2fb36a);
    },
    tick(dt) {
      t += dt;
      (led.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 5);
    },
  };
}

/* ------------------------------------------------------------------ multimètre : diviseur et fils de touche */
interface MmS { res: MmResult }
export function multimeterProp(ctx: BuildCtx, g: THREE.Group): Prop<MmS> {
  g.add(at(breadboard(ctx, 3.8, 1.9), 0, 0, 0));
  const pile = at(cyl(ctx, 0.2, 0.2, 0.5, ctx.plastic(0x2a3138, 0.5), 20), -1.45, 0.38, -0.2);
  const cap = at(cyl(ctx, 0.08, 0.08, 0.1, ctx.metal(0xc4ccd1, 0.3), 12), -1.45, 0.68, -0.2);
  const R1 = at(resistor(ctx, 1.0), -0.5, 0.25, -0.2);
  const R2 = at(resistor(ctx, 1.0, [0x8a4b21, 0x111111, 0x1b6bc4, 0xd4af37]), 0.85, 0.25, -0.2);
  g.add(pile, cap, R1, R2);
  g.add(wire(ctx, new THREE.Vector3(-1.45, 0.65, -0.2), new THREE.Vector3(-1.0, 0.25, -0.2), 0xd9534f), wire(ctx, new THREE.Vector3(1.4, 0.25, -0.2), new THREE.Vector3(1.5, 0.15, 0.4), 0x2f343a), wire(ctx, new THREE.Vector3(-1.45, 0.15, -0.2), new THREE.Vector3(-1.5, 0.15, 0.4), 0x2f343a), wire(ctx, new THREE.Vector3(-1.5, 0.15, 0.4), new THREE.Vector3(1.5, 0.15, 0.4), 0x2f343a, 0.02));
  g.add(wire(ctx, new THREE.Vector3(0.0, 0.25, -0.2), new THREE.Vector3(0.2, 0.25, -0.2), 0xe7b416, 0.03));
  // pointes de touche
  const redTip = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.06, 10, 8)), glow(ctx, 0xd9534f));
  const blkTip = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.06, 10, 8)), glow(ctx, 0x2a3138));
  g.add(redTip, blkTip);
  const redLead = rod(ctx, ctx.plastic(0xd9534f, 0.5), 8);
  const blkLead = rod(ctx, ctx.plastic(0x2a3138, 0.5), 8);
  g.add(redLead, blkLead);
  // fusible
  const fuse = at(cyl(ctx, 0.06, 0.06, 0.5, ctx.glass(0.4), 12), 1.55, 0.35, -0.65);
  fuse.rotation.z = Math.PI / 2;
  const filament = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.01, 0.01, 0.46, 6)), glow(ctx, 0xb0b8bd));
  filament.rotation.z = Math.PI / 2;
  filament.position.set(1.55, 0.35, -0.65);
  g.add(fuse, filament);
  const place = (wiring: number) => {
    // en parallèle : les deux pointes encadrent R2 ; en série : le circuit est coupé et les pointes comblent la coupure
    const a = wiring === 0 ? new THREE.Vector3(0.35, 0.3, -0.2) : new THREE.Vector3(0.0, 0.3, -0.2);
    const b = wiring === 0 ? new THREE.Vector3(1.35, 0.3, -0.2) : new THREE.Vector3(0.2, 0.3, -0.2);
    redTip.position.copy(a);
    blkTip.position.copy(b);
    between(redLead, a, new THREE.Vector3(a.x, 1.1, 0.8), 0.03);
    between(blkLead, b, new THREE.Vector3(b.x + 0.4, 1.1, 0.8), 0.03);
  };
  place(0);
  return {
    update(s, v) {
      place(v.wiring);
      const blown = !!s.res.fault && /Fusible/.test(s.res.fault);
      (filament.material as THREE.MeshStandardMaterial).color.set(blown ? 0x2a3138 : 0xb0b8bd);
      (filament.material as THREE.MeshStandardMaterial).emissive.set(blown ? 0xff5a2a : 0x000000);
      filament.visible = !blown;
      (fuse.material as THREE.MeshPhysicalMaterial).color.set(blown ? 0x6b4b3a : 0xffffff);
    },
  };
}

/* ------------------------------------------------------------------ alimentation : charge qui chauffe */
interface PsuS { st: PsuState }
export function psuProp(ctx: BuildCtx, g: THREE.Group): Prop<PsuS> {
  g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
  // résistance de puissance (bloc en céramique) et lampe
  const resMat = ctx.mat(0xd8d2c4, { rough: 0.7 });
  const power = at(block(ctx, 1.1, 0.4, 0.5, resMat), -0.55, 0.3, 0);
  const lamp = new THREE.Group();
  const bulb = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.42, 20, 14)), ctx.glass(0.35, 0xfff6dc));
  bulb.position.y = 0.55;
  const base = cyl(ctx, 0.2, 0.2, 0.3, ctx.metal(0xb7bec3, 0.35), 16);
  base.position.y = 0.15;
  const fil = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.1, 0.012, 6, 16)), glow(ctx, 0x6b5a3a));
  fil.position.y = 0.55;
  lamp.add(bulb, base, fil);
  lamp.position.set(0.9, 0.1, 0);
  g.add(power, lamp);
  // bornes d'alimentation (banane rouge et noire) et fils
  g.add(at(cyl(ctx, 0.09, 0.09, 0.2, ctx.plastic(0xd9534f, 0.4), 12), -1.6, 0.2, 0.5), at(cyl(ctx, 0.09, 0.09, 0.2, ctx.plastic(0x2a3138, 0.4), 12), -1.6, 0.2, -0.5));
  g.add(wire(ctx, new THREE.Vector3(-1.6, 0.25, 0.5), new THREE.Vector3(-1.05, 0.38, 0.1), 0xd9534f, 0.04), wire(ctx, new THREE.Vector3(-1.6, 0.25, -0.5), new THREE.Vector3(-1.05, 0.28, -0.1), 0x2a3138, 0.04));
  g.add(wire(ctx, new THREE.Vector3(-0.0, 0.3, 0.0), new THREE.Vector3(0.9, 0.2, 0.0), 0xe7b416, 0.03));
  let heat = 0;
  let t = 0;
  let isLamp = false;
  return {
    update(s, v) {
      isLamp = v.load === 5;
      power.visible = !isLamp;
      lamp.visible = isLamp;
      heat = Math.min(1, s.st.p / (isLamp ? 5 : 30));
      resMat.color.copy(mix(0xd8d2c4, 0xd4562a, heat));
      resMat.emissive.copy(mix(0x000000, 0xff3a10, heat * heat));
      (fil.material as THREE.MeshStandardMaterial).emissive.copy(mix(0x000000, 0xffd27a, heat));
      (fil.material as THREE.MeshStandardMaterial).color.copy(mix(0x6b5a3a, 0xffe9a8, heat));
    },
    tick(dt) {
      t += dt;
      (fil.material as THREE.MeshStandardMaterial).emissiveIntensity = heat * (0.9 + 0.1 * Math.sin(t * 40));
    },
  };
}

/* ------------------------------------------------------------------ RLC-mètre : support à pinces et composant */
interface LcrS { r: LcrReading }
export function lcrProp(ctx: BuildCtx, g: THREE.Group): Prop<LcrS> {
  g.add(at(roundedBox(ctx, 3.6, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
  // support : socle et deux pinces
  g.add(at(roundedBox(ctx, 2.2, 0.3, 1.0, 0.06, ctx.plastic(0x2a3138, 0.5)), 0, 0.25, 0));
  const jaw = ctx.metal(0xc4ccd1, 0.3);
  g.add(at(block(ctx, 0.14, 0.5, 0.3, jaw), -0.7, 0.65, 0), at(block(ctx, 0.14, 0.5, 0.3, jaw), 0.7, 0.65, 0));
  const parts: THREE.Group[] = [];
  const holder = (build: () => THREE.Object3D) => {
    const grp = new THREE.Group();
    grp.add(build());
    grp.position.set(0, 0.75, 0);
    parts.push(grp);
    g.add(grp);
  };
  holder(() => resistor(ctx, 1.4));
  holder(() => {
    const c = new THREE.Group();
    const wireM = ctx.metal(0xc47a38, 0.35);
    for (let i = 0; i < 8; i++) {
      const t = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.17, 0.035, 8, 18)), wireM);
      t.position.x = -0.35 + i * 0.1;
      t.rotation.y = Math.PI / 2;
      c.add(t);
    }
    for (const s of [-1, 1]) {
      const l = cyl(ctx, 0.02, 0.02, 0.25, ctx.metal(0xb7bec3, 0.35), 8);
      l.rotation.z = Math.PI / 2;
      l.position.x = s * 0.62;
      c.add(l);
    }
    return c;
  });
  holder(() => {
    const c = new THREE.Group();
    const d = cyl(ctx, 0.26, 0.26, 0.09, ctx.plastic(0xe8b84a, 0.5), 24);
    d.rotation.x = Math.PI / 2;
    c.add(d);
    for (const s of [-1, 1]) {
      const l = cyl(ctx, 0.02, 0.02, 0.6, ctx.metal(0xb7bec3, 0.35), 8);
      l.rotation.z = Math.PI / 2;
      l.position.x = s * 0.6;
      c.add(l);
    }
    return c;
  });
  holder(() => {
    const c = new THREE.Group();
    const can = cyl(ctx, 0.25, 0.25, 0.5, ctx.plastic(0x1f4f8a, 0.45), 24);
    can.rotation.z = Math.PI / 2;
    c.add(can);
    const top = cyl(ctx, 0.252, 0.252, 0.03, ctx.metal(0xc4ccd1, 0.3), 24);
    top.rotation.z = Math.PI / 2;
    top.position.x = 0.26;
    c.add(top);
    for (const s of [-1, 1]) {
      const l = cyl(ctx, 0.02, 0.02, 0.4, ctx.metal(0xb7bec3, 0.35), 8);
      l.rotation.z = Math.PI / 2;
      l.position.x = s * 0.5;
      c.add(l);
    }
    return c;
  });
  const led = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.07, 12, 8)), glow(ctx, 0x2fb36a));
  led.position.set(0.9, 0.42, 0.52);
  g.add(led);
  return {
    update(s, v) {
      parts.forEach((p, i) => (p.visible = i === v.part));
      const odd = (v.part === 0 && s.r.kind !== "R") || (v.part === 1 && s.r.kind !== "L") || (v.part >= 2 && s.r.kind !== "C");
      (led.material as THREE.MeshStandardMaterial).color.set(odd ? 0xff8a3d : 0x2fb36a);
      (led.material as THREE.MeshStandardMaterial).emissive.set(odd ? 0xff8a3d : 0x2fb36a);
    },
  };
}
