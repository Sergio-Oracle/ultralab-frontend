import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";
import { gauge, glow, mix, rod, between } from "../props-kit";
import { drift } from "../sim/genetics";
import { punnettCells } from "../sim/models";
import { ageUncertainty } from "../sim/carbon";
import { measure } from "../sim/models";
import type { Flight } from "../sim/rocket";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };

/* ------------------------------------------------------------------ pois de Mendel sur un plateau */
export function mendelProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const wood = ctx.plastic(0xcaa77a, 0.75);
  g.add(at(roundedBox(ctx, 3.8, 0.18, 3.0, 0.05, wood), 0, 0.09, 0));
  // 16 cases creusées, un pois par case
  const slotM = ctx.plastic(0x8a6a44, 0.8);
  const yellow = ctx.plastic(0xf0c230, 0.35);
  const green = ctx.plastic(0x4aa35c, 0.35);
  const geo = ctx.track(new THREE.SphereGeometry(1, 18, 14));
  const cells = Array.from({ length: 16 }, () => {
    const slot = cyl(ctx, 0.2, 0.2, 0.04, slotM, 20);
    const pea = new THREE.Mesh(geo, yellow);
    g.add(slot, pea);
    return { slot, pea };
  });
  // deux gousses parentes au-dessus (de la couleur du phénotype supposé)
  const podM = ctx.plastic(0x5fa84a, 0.5);
  for (const x of [-1.2, 1.2]) {
    const pod = at(cyl(ctx, 0.14, 0.14, 1.2, podM, 14), x, 0.35, -1.2);
    pod.rotation.z = Math.PI / 2;
    g.add(pod);
  }
  return {
    update(_s, v: Values) {
      const { n, two, cells: cs } = punnettCells(v);
      const pitch = n === 2 ? 1.1 : 0.62;
      const x0 = -(n - 1) * pitch * 0.5;
      cells.forEach((c, i) => {
        const on = i < cs.length;
        c.slot.visible = c.pea.visible = on;
        if (!on) return;
        const col = i % n, row = Math.floor(i / n);
        const x = x0 + col * pitch, z = -0.1 + (row - (n - 1) / 2) * pitch;
        c.slot.position.set(x, 0.2, z);
        const r = n === 2 ? 0.27 : 0.2;
        c.pea.position.set(x, 0.2 + r * 0.7, z);
        c.pea.material = cs[i].a ? yellow : green;
        // pois ridé (gène B récessif) : aplati
        const wr = two && !cs[i].b;
        c.pea.scale.set(r * (wr ? 1.15 : 1), r * (wr ? 0.7 : 1), r * (wr ? 1.1 : 1));
      });
    },
  };
}

/* ------------------------------------------------------------------ dix bocaux de billes */
export function driftProp(ctx: BuildCtx, g: THREE.Group): Prop<{ seed: number }> {
  g.add(at(roundedBox(ctx, 4.0, 0.2, 2.8, 0.06, ctx.plastic(0xd9dee2, 0.5)), 0, 0.1, 0));
  const BEADS = 36;
  const jarGeo = ctx.track(new THREE.CylinderGeometry(0.34, 0.34, 1.1, 24));
  const glass = ctx.glass(0.2, 0xcfe3ee);
  const jars: THREE.Mesh[] = [];
  for (let k = 0; k < 10; k++) {
    const j = new THREE.Mesh(jarGeo, glass);
    j.position.set(-1.6 + (k % 5) * 0.8, 0.8, k < 5 ? -0.55 : 0.6);
    g.add(j);
    jars.push(j);
  }
  const beads = new THREE.InstancedMesh(ctx.track(new THREE.SphereGeometry(0.075, 10, 8)), ctx.track(new THREE.MeshStandardMaterial({ roughness: 0.35 })), 10 * BEADS);
  const m = new THREE.Matrix4();
  for (let k = 0; k < 10; k++) for (let i = 0; i < BEADS; i++) {
    const ring = i % 6, layer = Math.floor(i / 6);
    const a = (ring / 6) * Math.PI * 2 + layer * 0.5;
    const rad = ring === 0 ? 0 : 0.16;
    m.setPosition(jars[k].position.x + Math.cos(a) * rad, 0.33 + layer * 0.14, jars[k].position.z + Math.sin(a) * rad);
    beads.setMatrixAt(k * BEADS + i, m);
  }
  g.add(beads);
  const cA = new THREE.Color(0xe8741a), ca = new THREE.Color(0x2f9aa6);
  let paths: number[][] = [];
  let gen = 0, clock = 0, pause = 0;
  const paint = (gi: number) => {
    paths.forEach((tr, k) => {
      const nA = Math.round(tr[Math.min(gi, tr.length - 1)] * BEADS);
      for (let i = 0; i < BEADS; i++) beads.setColorAt(k * BEADS + i, i < nA ? cA : ca);
    });
    if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
  };
  return {
    update(s, v: Values) {
      paths = Array.from({ length: 10 }, (_, k) => drift(v.p0, v.N, 60, s.seed * 100 + k, v.s));
      gen = 0;
      paint(0);
    },
    tick(dt) {
      clock += dt;
      if (pause > 0) { pause -= dt; if (pause <= 0) gen = 0; return; }
      if (clock > 0.12) {
        clock = 0;
        gen++;
        paint(gen);
        if (gen >= 60) pause = 3;
      }
    },
  };
}

/* ------------------------------------------------------------------ fusée sur sa rampe */
export function rocketProp(ctx: BuildCtx, g: THREE.Group): Prop<{ flight: Flight }> {
  const steel = ctx.metal(0xb4bcc2, 0.3);
  const white = ctx.plastic(0xf2f5f6, 0.4);
  const orange = ctx.plastic(0xe8741a, 0.4);
  const dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(roundedBox(ctx, 2.6, 0.2, 2.0, 0.06, dark), 0, 0.1, 0));
  // tour de lancement
  g.add(at(block(ctx, 0.2, 3.6, 0.2, steel), -0.8, 2.0, 0));
  for (let i = 0; i < 4; i++) g.add(at(block(ctx, 0.5, 0.06, 0.06, steel), -0.55, 0.9 + i * 0.8, 0));
  // fusée : deux étages, ogive, ailerons, flamme
  const rocket = new THREE.Group();
  const s1 = new THREE.Group();
  s1.add(at(cyl(ctx, 0.26, 0.26, 1.2, white, 28), 0, 0.6, 0), at(cyl(ctx, 0.27, 0.27, 0.2, orange, 28), 0, 0.35, 0));
  for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    const fin = block(ctx, 0.3, 0.5, 0.04, orange);
    fin.position.set(Math.cos(a) * 0.36, 0.25, Math.sin(a) * 0.36);
    fin.rotation.y = -a;
    s1.add(fin);
  }
  const s2 = new THREE.Group();
  s2.add(at(cyl(ctx, 0.22, 0.22, 0.8, white, 28), 0, 0.4, 0), at(cyl(ctx, 0, 0.22, 0.5, orange, 28), 0, 1.05, 0));
  s2.position.y = 1.2;
  rocket.add(s1, s2);
  const flameM = glow(ctx, 0xffa030);
  const flame = new THREE.Mesh(ctx.track(new THREE.ConeGeometry(0.2, 1, 16)), flameM);
  flame.rotation.x = Math.PI;
  rocket.add(flame);
  rocket.position.set(0.2, 0.2, 0);
  g.add(rocket);
  // étage 1 largué : copie qui tombe
  const spent = s1.clone();
  spent.visible = false;
  g.add(spent);
  const gd = gauge(ctx, 0.4, ["0", "max"], "alt.");
  gd.group.position.set(1.1, 2.9, 0.2);
  g.add(gd.group, at(block(ctx, 0.08, 1.2, 0.08, steel), 1.1, 2.2, 0));
  let f: Flight | null = null;
  let two = true;
  let clock = 0;
  void rod; void between; void mix;
  return {
    update(s, v: Values) {
      f = s.flight;
      two = v.stages === 1;
      s2.visible = two;
      clock = 0;
    },
    tick(dt) {
      if (!f || f.t.length < 2) return;
      clock += dt;
      const dur = f.t[f.t.length - 1];
      const cyc = 14;
      const tv = ((clock % cyc) / (cyc - 2)) * dur; // 2 s de pause au sommet
      const t = Math.min(dur, tv);
      let i = f.t.findIndex((x) => x >= t);
      if (i < 0) i = f.t.length - 1;
      const alt = f.alt[i];
      const k = f.maxAlt > 1 ? Math.pow(alt / f.maxAlt, 0.5) : 0;
      rocket.position.y = 0.2 + k * 2.7;
      const burning = f.burnout.length ? t < f.burnout[f.burnout.length - 1] : false;
      const b0 = f.burnout[0] ?? 0;
      s1.visible = !(two && t > b0);
      spent.visible = two && t > b0;
      if (spent.visible) {
        const fall = t - b0;
        const aFalling = Math.pow(Math.max(0, f.alt[Math.max(0, f.t.findIndex((x) => x >= b0))] / f.maxAlt), 0.5);
        spent.position.set(0.2 + Math.min(0.9, fall * 0.02), Math.max(0.2, 0.2 + aFalling * 2.7 - fall * 0.5), 0);
        spent.rotation.z = Math.min(1.2, fall * 0.03);
      }
      flame.visible = burning && f.vel[i] >= 0;
      flame.scale.set(1, 0.6 + Math.random() * 0.5, 1);
      flame.position.y = -0.45 - (flame.scale.y - 1) * 0.1;
      if (!s1.visible) flame.position.y = 1.2 - 0.45;
      gd.set(f.maxAlt > 0 ? alt / f.maxAlt : 0);
    },
  };
}

/* ------------------------------------------------------------------ compteur Geiger */
export function geigerProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const grey = ctx.plastic(0xd9dee2, 0.45);
  const dark = ctx.plastic(0x2a3138, 0.5);
  const steel = ctx.metal(0xb4bcc2, 0.3);
  g.add(at(block(ctx, 4.0, 0.1, 2.2, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
  // boîtier du compteur
  g.add(at(roundedBox(ctx, 1.9, 1.5, 0.9, 0.12, grey), -0.9, 0.85, 0));
  const gd = gauge(ctx, 0.62, ["0", "max"], "coups/s");
  gd.group.position.set(-0.9, 1.1, 0.47);
  g.add(gd.group);
  const led = glow(ctx, 0x2a3138);
  const ledMesh = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.09, 12, 8)), led);
  ledMesh.position.set(-0.4, 0.45, 0.48);
  g.add(ledMesh, at(block(ctx, 0.9, 0.2, 0.05, dark), -1.1, 0.45, 0.46));
  // sonde : câble et tube
  const probe = at(cyl(ctx, 0.14, 0.14, 1.3, steel, 20), 0.55, 0.9, 0.2);
  probe.rotation.z = Math.PI / 2;
  g.add(probe, at(cyl(ctx, 0.2, 0.2, 0.3, dark, 20), 1.35, 0.9, 0.2));
  (g.children[g.children.length - 1] as THREE.Mesh).rotation.z = Math.PI / 2;
  const cable = rod(ctx, dark, 8);
  between(cable, new THREE.Vector3(-0.0, 0.6, 0.3), new THREE.Vector3(-0.0, 0.9, 0.2), 0.04);
  g.add(cable);
  // échantillon : os dans une boîte de Petri sous un blindage
  g.add(at(cyl(ctx, 0.5, 0.5, 0.06, ctx.glass(0.3, 0xdfe9ef), 28), 1.55, 0.16, 0.2));
  const sample = new THREE.Group();
  const boneM = ctx.plastic(0xe9dfc8, 0.7);
  sample.add(at(cyl(ctx, 0.08, 0.08, 0.6, boneM, 10), 0, 0, 0), at(new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.13, 10, 8)), boneM), 0, 0.3, 0), at(new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.13, 10, 8)), boneM), 0, -0.3, 0));
  sample.rotation.z = Math.PI / 2;
  sample.position.set(1.55, 0.3, 0.2);
  g.add(sample);
  let meas = 1, cnt = 1000, rate = 1, flash = 0, jit = 0;
  void ageUncertainty;
  return {
    update(_s, v: Values) {
      const m = measure(v);
      meas = m.meas;
      cnt = v.counts;
      rate = Math.max(0.15, meas * 12);
      boneM.color.copy(mix(0xe9dfc8, 0x8a7a5a, 1 - meas));
    },
    tick(dt) {
      jit += dt;
      const noise = (Math.sin(jit * 37) + Math.sin(jit * 23.7)) * 0.5 * (1 / Math.sqrt(Math.max(100, cnt))) * 4;
      gd.set(Math.min(1, Math.max(0, meas + noise * 0.3)));
      if (flash > 0) flash -= dt;
      else if (Math.random() < rate * dt) flash = 0.07;
      led.emissive.setHex(flash > 0 ? 0xffb300 : 0x1a1a10);
      led.color.setHex(flash > 0 ? 0xffd34a : 0x2a3138);
    },
  };
}
