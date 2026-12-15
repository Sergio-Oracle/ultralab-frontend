import * as THREE from "three";
import type { BuildCtx, HandleSpec, Values } from "../kit";
import { P } from "../bench";
import { at, block, cyl, display, roundedBox } from "../parts";
import { between, beaker, gauge, glow, mix, rod } from "../props-kit";
import { conc, daniell } from "../sim/chem";
import { criticalT, idealP, vdwP } from "../sim/gas";
import { fringe, intensity, wavelengthRgb } from "../sim/young";
import { kOf } from "../sim/models";
import { velocity, type Inhibition } from "../sim/chem";
import type { PidRun } from "../sim/pid";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void; handles?: HandleSpec[] };

/* ------------------------------------------------------------------ moteur + volant + frein */
export function motorProp(ctx: BuildCtx, g: THREE.Group): Prop<{ run: PidRun; reveal: number }> {
  const blue = ctx.plastic(0x2f5f8a, 0.45);
  const steel = ctx.metal(0xb4bcc2, 0.3);
  const dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(block(ctx, 3.8, 0.12, 1.6, dark), 0, 0.06, 0));
  // moteur : corps, ailettes, plaque
  const body = at(cyl(ctx, 0.5, 0.5, 1.5, blue, 32), -1.0, 0.75, 0);
  body.rotation.z = Math.PI / 2;
  g.add(body, at(block(ctx, 1.2, 0.25, 0.9, dark), -1.0, 0.2, 0));
  for (let i = 0; i < 6; i++) {
    const fin = at(cyl(ctx, 0.53, 0.53, 0.05, steel, 32), -1.55 + i * 0.22, 0.75, 0);
    fin.rotation.z = Math.PI / 2;
    g.add(fin);
  }
  const shaft = at(cyl(ctx, 0.08, 0.08, 1.8, steel, 16), 0.35, 0.75, 0);
  shaft.rotation.z = Math.PI / 2;
  g.add(shaft, at(block(ctx, 0.12, 0.7, 0.7, steel), -0.1, 0.55, 0));
  // volant d'inertie avec repères
  const wheel = new THREE.Group();
  wheel.position.set(1.0, 0.75, 0);
  const disc = cyl(ctx, 0.7, 0.7, 0.14, ctx.metal(0x9aa6ad, 0.35), 40);
  disc.rotation.z = Math.PI / 2;
  wheel.add(disc);
  for (let i = 0; i < 6; i++) {
    const stripe = block(ctx, 0.16, 0.5, 0.1, i % 2 ? ctx.plastic(0xe8741a, 0.4) : dark);
    stripe.position.set(0, Math.cos((i / 6) * Math.PI * 2) * 0.38, Math.sin((i / 6) * Math.PI * 2) * 0.38);
    stripe.rotation.x = (i / 6) * Math.PI * 2;
    wheel.add(stripe);
  }
  g.add(wheel);
  g.add(at(block(ctx, 0.14, 0.75, 0.14, steel), 1.0, 0.45, -0.55));
  // frein à mâchoire qui vient serrer le volant (charge)
  const brake = new THREE.Group();
  const pad = at(block(ctx, 0.3, 0.12, 0.4, ctx.plastic(0xc4572e, 0.5)), 0, 0, 0);
  const arm = at(block(ctx, 0.14, 0.9, 0.14, steel), 0, 0.5, 0);
  brake.add(pad, arm);
  brake.position.set(1.0, 1.9, 0);
  g.add(brake, at(block(ctx, 0.5, 0.14, 0.5, dark), 1.0, 2.5, 0));
  // tachymètre
  const gd = gauge(ctx, 0.5, ["0", "150"], "tr/min");
  gd.group.position.set(-1.0, 1.75, 0.15);
  g.add(gd.group, at(cyl(ctx, 0.07, 0.07, 0.6, steel, 12), -1.0, 1.3, 0.1));
  let ang = 0;
  let speed = 0;
  let braking = false;
  return {
    tick(dt, s, v) {
      const n = Math.min(s.run.y.length - 1, Math.floor(s.run.y.length * s.reveal));
      speed = s.run.y[n];
      braking = s.run.t[n] >= 2 && v.load > 0;
      ang += speed * 0.1 * dt * 6;
      wheel.rotation.x = ang;
      brake.position.y = braking ? 1.38 : 1.62 + Math.min(0.3, v.load / 200);
      (pad.material as THREE.MeshStandardMaterial).emissive.setHex(braking ? 0x802010 : 0);
      gd.set(speed / 150);
    },
  };
}

/* ------------------------------------------------------------------ cylindre à piston */
const V_MAX = 3;
export function pistonProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const steel = ctx.metal(0xb0b8bd, 0.3);
  const dark = ctx.plastic(0x2a3138, 0.5);
  const CX = -0.7;
  const H = 2.4;
  g.add(at(roundedBox(ctx, 1.6, 0.2, 1.4, 0.06, ctx.metal(0x8a959c, 0.4)), CX, 0.6, 0));
  // plaque chauffante
  const plate = at(block(ctx, 1.5, 0.22, 1.3, dark), CX, 0.11, 0);
  const heater = glow(ctx, 0xe8741a);
  const hot = at(block(ctx, 1.4, 0.03, 1.2, heater), CX, 0.24, 0);
  g.add(plate, hot);
  const shell = at(cyl(ctx, 0.62, 0.62, H, ctx.glass(0.2, 0xcfe3ee), 36), CX, 0.7 + H / 2, 0);
  g.add(shell);
  const gasMat = ctx.liquid(0xffb74d, 0.3);
  const gas = cyl(ctx, 0.59, 0.59, 1, gasMat, 32);
  g.add(gas);
  const piston = new THREE.Group();
  piston.add(cyl(ctx, 0.6, 0.6, 0.16, steel, 32), at(cyl(ctx, 0.07, 0.07, 1.2, steel, 12), 0, 0.7, 0), at(block(ctx, 0.5, 0.12, 0.2, dark), 0, 1.3, 0));
  g.add(piston);
  // molécules
  const geo = ctx.track(new THREE.SphereGeometry(0.06, 10, 8));
  const mm = ctx.mat(0xe8741a, { emissive: 0x8a3a08 });
  const mols = Array.from({ length: 30 }, (_, i) => {
    const m = new THREE.Mesh(geo, mm);
    m.userData = { vx: Math.cos(i * 2.4), vy: Math.sin(i * 1.7), vz: Math.cos(i * 0.9 + 1) };
    m.position.set(CX + Math.cos(i) * 0.4, 0.9 + (i % 7) * 0.2, Math.sin(i) * 0.4);
    g.add(m);
    return m;
  });
  // manomètre sur un tuyau
  const pipe = rod(ctx, steel, 10);
  between(pipe, new THREE.Vector3(CX + 0.6, 1.4, 0), new THREE.Vector3(1.25, 1.4, 0), 0.05);
  g.add(pipe);
  const gd = gauge(ctx, 0.55, ["0", "200"], "bar");
  gd.group.position.set(1.35, 1.5, 0.15);
  g.add(gd.group, at(cyl(ctx, 0.1, 0.1, 0.9, steel, 12), 1.35, 0.95, 0));
  // thermomètre
  g.add(at(cyl(ctx, 0.05, 0.05, 1.6, ctx.glass(0.3, 0xdfe9ef), 10), 0.05, 1.05, 0.55));
  const col = cyl(ctx, 0.03, 0.03, 1, ctx.mat(0xc4572e, { emissive: 0x802010 }), 8);
  g.add(col);
  let bounds = { top: 1.5 };
  let V = 1, T = 280, n = 1, model = 1;
  const handle: HandleSpec = {
    id: "piston",
    label: "Piston : glisse la tige pour comprimer ou détendre le gaz",
    parts: [piston],
    param: "V",
    track: () => [P(CX, 0.8 + 0.16), P(CX, 0.8 + H)],
    reach: 1.2,
  };
  return {
    handles: [handle],
    update(_s, v: Values) {
      V = v.V;
      T = v.T;
      n = v.n;
      model = v.model;
      const h = H * (V / V_MAX);
      bounds = { top: 0.8 + h };
      gas.scale.y = Math.max(0.02, h);
      gas.position.set(CX, 0.8 + h / 2, 0);
      piston.position.set(CX, 0.8 + h + 0.08, 0);
      const t = Math.min(1, Math.max(0, (T - 200) / 300));
      heater.emissive.copy(mix(0x3a2a22, 0xff6a1a, t));
      const pr = (model === 1 ? vdwP(n, V / 1000, T) : idealP(n, V / 1000, T)) / 1e5;
      gd.set(Number.isFinite(pr) ? pr / 200 : 1);
      col.scale.y = 0.2 + 1.2 * t;
      col.position.set(0.05, 0.3 + (0.2 + 1.2 * t) / 2, 0.55);
      gasMat.color.copy(mix(0xffd9a0, 0xff9a40, V < 0.4 ? 1 : 0.2));
      gasMat.opacity = Math.min(0.6, 0.2 + 0.14 * (3 / Math.max(V, 0.1)) * 0.25 + (n - 0.5) * 0.04);
      mols.forEach((m, i) => (m.visible = i < Math.round(n * 10)));
    },
    tick(dt) {
      const sp = Math.sqrt(T / 300) * 1.6;
      const lo = 0.9, hi = bounds.top - 0.1;
      for (const m of mols) {
        if (!m.visible) continue;
        const u = m.userData as { vx: number; vy: number; vz: number };
        m.position.x += u.vx * sp * dt * 0.5;
        m.position.y += u.vy * sp * dt * 0.8;
        m.position.z += u.vz * sp * dt * 0.5;
        if (Math.hypot(m.position.x - CX, m.position.z) > 0.5) {
          u.vx *= -1;
          u.vz *= -1;
          m.position.x = CX + (m.position.x - CX) * 0.9;
          m.position.z *= 0.9;
        }
        if (m.position.y > hi) { m.position.y = hi; u.vy = -Math.abs(u.vy); }
        if (m.position.y < lo) { m.position.y = lo; u.vy = Math.abs(u.vy); }
      }
      void criticalT;
    },
  };
}

/* ------------------------------------------------------------------ banc d'optique : fentes d'Young */
export function youngProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const root = new THREE.Group();
  root.rotation.y = 0.55;
  g.add(root);
  const steel = ctx.metal(0xb4bcc2, 0.3);
  const dark = ctx.plastic(0x2a3138, 0.5);
  root.add(at(block(ctx, 4.2, 0.12, 0.5, ctx.metal(0x8a959c, 0.4)), 0, 0.5, 0), at(block(ctx, 4.2, 0.4, 0.4, dark), 0, 0.2, 0));
  // laser
  const laser = at(cyl(ctx, 0.2, 0.2, 0.9, ctx.plastic(0x3a444c, 0.5), 20), -1.8, 0.95, 0);
  laser.rotation.z = Math.PI / 2;
  const tipMat = ctx.mat(0xff3b30, { emissive: 0xff3b30 });
  const tip = at(cyl(ctx, 0.1, 0.1, 0.06, tipMat, 16), -1.34, 0.95, 0);
  tip.rotation.z = Math.PI / 2;
  root.add(laser, tip, at(block(ctx, 0.5, 0.35, 0.4, steel), -1.8, 0.7, 0));
  // plaque à deux fentes
  const slitX = -0.9;
  const plateMat = ctx.plastic(0x1c242a, 0.6);
  const bars = [0, 1, 2].map(() => {
    const b = block(ctx, 0.05, 1.2, 1, plateMat);
    root.add(b);
    return b;
  });
  root.add(at(block(ctx, 0.3, 0.35, 0.4, steel), slitX, 0.7, 0));
  // écran avec figure
  const scr = display(ctx, 1.5, 1.1, 480, "#000");
  scr.mesh.rotation.y = -Math.PI / 2;
  root.add(scr.mesh);
  const scrFrame = block(ctx, 0.05, 1.2, 1.6, ctx.plastic(0xdfe5e9, 0.6));
  root.add(scrFrame);
  // rayons
  const beamMat = ctx.mat(0xff3b30, { emissive: 0xff3b30, opacity: 0.55 });
  const beam0 = rod(ctx, beamMat, 6);
  const beamA = rod(ctx, beamMat, 6);
  const beamB = rod(ctx, beamMat, 6);
  root.add(beam0, beamA, beamB);
  return {
    update(_s, v) {
      const lam = v.lam * 1e-9, d = v.d * 1e-3, a = v.a * 1e-6, D = v.D;
      const [r, gg, b] = wavelengthRgb(v.lam);
      const col = new THREE.Color(r, gg, b).multiplyScalar(0.9);
      beamMat.color.copy(col);
      beamMat.emissive.copy(col);
      tipMat.color.copy(col);
      tipMat.emissive.copy(col);
      const sep = 0.1 + v.d * 0.6; // fentes écartées de façon exagérée
      const w = 0.03 + (v.a / 200) * 0.12;
      bars.forEach((bb, i) => {
        const size = i === 1 ? Math.max(0.02, sep - w) : 0.9;
        bb.scale.z = size;
        bb.position.set(slitX, 0.95, i === 1 ? 0 : (i === 0 ? -1 : 1) * (sep / 2 + w / 2 + size / 2));
      });
      const xs = slitX + 0.3 + D * 0.5;
      scr.mesh.position.set(xs - 0.04, 0.95, 0);
      scrFrame.position.set(xs, 0.95, 0);
      between(beam0, new THREE.Vector3(-1.3, 0.95, 0), new THREE.Vector3(slitX, 0.95, 0), 0.035);
      between(beamA, new THREE.Vector3(slitX, 0.95, -sep / 2), new THREE.Vector3(xs, 0.95, 0.0), 0.02);
      between(beamB, new THREE.Vector3(slitX, 0.95, sep / 2), new THREE.Vector3(xs, 0.95, 0.0), 0.02);
      const span = 0.012;
      scr.draw((c, W, H) => {
        for (let i = 0; i < 300; i++) {
          const y = -span + (2 * span * i) / 299;
          const I = intensity(y, lam, a, d, D);
          c.fillStyle = `rgb(${Math.round(255 * r * I)},${Math.round(255 * gg * I)},${Math.round(255 * b * I)})`;
          c.fillRect((W * i) / 300, 0, W / 300 + 1, H);
        }
      });
      void fringe;
    },
  };
}

/* ------------------------------------------------------------------ réacteur thermostaté */
export function reactorProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const dark = ctx.plastic(0x2a3138, 0.5);
  const steel = ctx.metal(0xb4bcc2, 0.3);
  g.add(at(roundedBox(ctx, 2.8, 0.45, 2.0, 0.08, dark), 0, 0.22, 0));
  const plateMat = glow(ctx, 0xe8741a);
  g.add(at(block(ctx, 2.4, 0.03, 1.6, plateMat), 0, 0.46, 0));
  // bain-marie
  const bath = beaker(ctx, 1.0, 1.2, 0x7fb6dd, 0.5);
  bath.group.position.set(0, 0.5, 0);
  g.add(bath.group);
  // ballon : corps + col
  const flask = new THREE.Group();
  flask.position.set(0, 0.62, 0);
  flask.add(at(cyl(ctx, 0.42, 0.42, 0.9, ctx.glass(0.25, 0xcfe3ee), 32), 0, 0.45, 0), at(cyl(ctx, 0.14, 0.14, 0.9, ctx.glass(0.25, 0xcfe3ee), 20), 0, 1.35, 0));
  const solMat = ctx.liquid(0xe8741a, 0.85);
  const sol = cyl(ctx, 0.38, 0.38, 0.7, solMat, 28);
  sol.position.y = 0.38;
  flask.add(sol);
  const bar = at(block(ctx, 0.3, 0.06, 0.06, ctx.plastic(0xf2f5f6, 0.5)), 0, 0.08, 0);
  flask.add(bar);
  g.add(flask);
  // pince et potence
  g.add(at(cyl(ctx, 0.04, 0.04, 2.8, steel, 8), 1.2, 1.6, -0.6), at(block(ctx, 1.3, 0.06, 0.06, steel), 0.55, 2.2, -0.6));
  // thermomètre
  g.add(at(cyl(ctx, 0.04, 0.04, 1.9, ctx.glass(0.3, 0xdfe9ef), 10), 0.55, 1.5, 0.3));
  const col = cyl(ctx, 0.022, 0.022, 1, ctx.mat(0xc4572e, { emissive: 0x802010 }), 8);
  g.add(col);
  let clock = 0, Tv = 300, c0 = 1, order = 1, Ea = 50;
  void Ea;
  return {
    update(_s, v: Values) {
      Tv = v.T;
      c0 = v.c0;
      order = v.order + 1;
      Ea = v.Ea;
      const t = (Tv - 280) / 80;
      plateMat.emissive.copy(mix(0x3a2a22, 0xff5a10, t));
      const h = 0.4 + 1.2 * t;
      col.scale.y = h;
      col.position.set(0.55, 0.62 + h / 2, 0.3);
    },
    tick(dt, _s, v) {
      clock += dt;
      const k = kOf(v);
      const tt = ((clock % 12) / 12) * 120; // 120 s de réaction montrées en 12 s
      const f = conc(c0, k, tt, order as 1 | 2) / c0;
      solMat.color.copy(mix(0xf3e6cf, 0xd2641a, f));
      solMat.opacity = 0.45 + 0.4 * f;
      bar.rotation.y += dt * (3 + (Tv - 280) * 0.25);
    },
  };
}

/* ------------------------------------------------------------------ pile Daniell */
export function daniellProp(ctx: BuildCtx, g: THREE.Group): Prop<{ zn: number; cu: number; on: boolean }> {
  const steel = ctx.metal(0xb4bcc2, 0.3);
  const dark = ctx.plastic(0x2a3138, 0.5);
  const zb = beaker(ctx, 0.62, 1.3, 0xdbe8f0, 0.35);
  zb.group.position.set(-0.85, 0.15, 0);
  const cb = beaker(ctx, 0.62, 1.3, 0x2f7fe0, 0.6);
  cb.group.position.set(0.85, 0.15, 0);
  g.add(zb.group, cb.group);
  const znPlate = at(block(ctx, 0.5, 1.7, 0.08, ctx.metal(0xaeb6bb, 0.5)), -0.85, 0.95, 0);
  const cuPlate = at(block(ctx, 0.5, 1.7, 0.08, ctx.metal(0xc77b4b, 0.35)), 0.85, 0.95, 0);
  g.add(znPlate, cuPlate);
  // pont salin en U
  const glass = ctx.glass(0.3, 0xdfe9ef);
  const u1 = at(cyl(ctx, 0.07, 0.07, 1.0, glass, 12), -0.45, 1.1, 0.2);
  const u2 = at(cyl(ctx, 0.07, 0.07, 1.0, glass, 12), 0.45, 1.1, 0.2);
  const u3 = at(cyl(ctx, 0.07, 0.07, 0.95, glass, 12), 0, 1.6, 0.2);
  u3.rotation.z = Math.PI / 2;
  g.add(u1, u2, u3);
  // voltmètre
  g.add(at(roundedBox(ctx, 1.3, 0.9, 0.4, 0.06, ctx.plastic(0xd9dee2, 0.45)), 0, 2.55, -0.1));
  const gd = gauge(ctx, 0.4, ["0", "1,5 V"], "V");
  gd.group.position.set(0, 2.55, 0.12);
  g.add(gd.group);
  // fils et lampe
  const wireM = ctx.plastic(0xc4572e, 0.5);
  const w1 = rod(ctx, wireM, 6), w2 = rod(ctx, wireM, 6);
  between(w1, new THREE.Vector3(-0.85, 1.8, 0), new THREE.Vector3(-0.35, 2.3, -0.05), 0.025);
  between(w2, new THREE.Vector3(0.85, 1.8, 0), new THREE.Vector3(0.35, 2.3, -0.05), 0.025);
  g.add(w1, w2);
  const bulbM = ctx.mat(0x6b757b, { emissive: 0x000000 });
  const bulb = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.2, 16, 12)), bulbM);
  bulb.position.set(0, 0.45, 1.0);
  g.add(bulb, at(cyl(ctx, 0.1, 0.12, 0.2, steel, 12), 0, 0.2, 1.0), at(block(ctx, 0.5, 0.06, 0.4, dark), 0, 0.03, 1.0));
  return {
    tick(_dt, s, v) {
      const E = Math.max(0, daniell(s.zn, s.cu, v.T));
      gd.set(E / 1.5);
      cb.mat.color.copy(mix(0xcfe7fb, 0x2f7fe0, s.cu / 2));
      cb.mat.opacity = 0.25 + 0.4 * Math.min(1, s.cu / 1.5);
      zb.mat.opacity = 0.25 + 0.2 * Math.min(1, s.zn / 1.5);
      cuPlate.scale.z = 1 + (s.on ? 0.6 : 0) * Math.min(1, Math.max(0, 1 - s.cu / Math.max(0.01, v.cu)));
      const lit = s.on && E > 0.2 ? Math.min(1, E / 1.1) : 0;
      bulbM.emissive.copy(mix(0x000000, 0xffd24a, lit));
      bulbM.color.copy(mix(0x6b757b, 0xfff1a8, lit));
    },
  };
}

/* ------------------------------------------------------------------ spectrophotomètre */
export function spectroProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const grey = ctx.plastic(0xd9dee2, 0.45);
  const dark = ctx.plastic(0x2a3138, 0.5);
  g.add(roundedBox(ctx, 3.8, 1.1, 1.6, 0.1, grey));
  g.children[g.children.length - 1].position.set(0, 0.55, 0);
  // lampe et détecteur
  const lampM = glow(ctx, 0xfff1a8);
  g.add(at(cyl(ctx, 0.18, 0.18, 0.2, lampM, 16), -1.4, 1.2, 0));
  (g.children[g.children.length - 1] as THREE.Mesh).rotation.z = Math.PI / 2;
  g.add(at(block(ctx, 0.3, 0.3, 0.3, dark), 1.5, 1.2, 0));
  // cuve transparente sur un porte-cuve
  g.add(at(block(ctx, 0.7, 0.12, 0.7, dark), 0, 1.16, 0));
  const cuv = at(block(ctx, 0.4, 0.9, 0.4, ctx.glass(0.25, 0xcfe3ee)), 0, 1.7, 0);
  g.add(cuv);
  const liqM = ctx.liquid(0xf4e6a8, 0.8);
  const liq = block(ctx, 0.34, 0.6, 0.34, liqM);
  liq.position.set(0, 1.55, 0);
  g.add(liq);
  // faisceau
  const beamM = ctx.mat(0xfff1a8, { emissive: 0xfff1a8, opacity: 0.6 });
  const b1 = rod(ctx, beamM, 6), b2 = rod(ctx, beamM, 6);
  between(b1, new THREE.Vector3(-1.3, 1.2, 0), new THREE.Vector3(-0.2, 1.2, 0), 0.04);
  between(b2, new THREE.Vector3(0.2, 1.2, 0), new THREE.Vector3(1.35, 1.2, 0), 0.04);
  g.add(b1, b2);
  // écran d'absorbance sur la façade
  const scr = display(ctx, 1.4, 0.5, 400, "#b9c7a4");
  scr.mesh.position.set(-0.9, 0.55, 0.82);
  g.add(scr.mesh);
  // portoir de trois tubes
  g.add(at(block(ctx, 1.4, 0.1, 0.5, ctx.plastic(0xc9d1d6, 0.6)), 1.0, 0.05, 1.3));
  const tubes = [0xf4e6a8, 0xe8d08a, 0xdbe8f0].map((c, i) => {
    const t = new THREE.Group();
    t.position.set(0.55 + i * 0.45, 0.1, 1.3);
    const m = ctx.liquid(c, 0.8);
    const l = cyl(ctx, 0.1, 0.1, 0.5, m, 14);
    l.position.y = 0.3;
    t.add(at(cyl(ctx, 0.12, 0.12, 0.9, ctx.glass(0.25, 0xcfe3ee), 14), 0, 0.45, 0), l);
    g.add(t);
    return { m, l };
  });
  return {
    update(_s, v: Values) {
      const kind = (["aucun", "compétitif", "non compétitif"] as Inhibition[])[v.inh];
      const vel = velocity(v.s, 100, v.km, v.i, 2, kind);
      const prod = vel / 100;
      liqM.color.copy(mix(0xf9f3dc, 0xd6a21c, prod));
      beamM.opacity = 0.15 + 0.55 * (1 - 0.7 * prod);
      b2.scale.x = 0.04 * (1 - 0.6 * prod);
      const A = prod * 1.2;
      scr.draw((c, W, H) => {
        c.fillStyle = "#1e2a1a";
        c.font = `700 ${Math.round(H * 0.5)}px ui-monospace, Menlo, monospace`;
        c.textAlign = "right";
        c.fillText(`A ${A.toFixed(3)}`, W - 12, H * 0.7);
      });
      tubes[2].m.color.copy(kind === "aucun" ? mix(0xe8f0f4, 0xe8f0f4, 0) : mix(0xe8f0f4, 0xc4572e, Math.min(1, v.i / 10)));
      tubes[2].l.scale.y = 0.2 + (kind === "aucun" ? 0.2 : 0.8 * Math.min(1, v.i / 10 + 0.2));
      tubes[0].l.scale.y = 0.3 + 0.7 * Math.min(1, v.s / 50);
      tubes[1].l.scale.y = 0.6;
    },
  };
}
