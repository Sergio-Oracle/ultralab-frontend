import * as THREE from "three";
import type { BuildCtx, HandleSpec, Values } from "../kit";
import { P } from "../bench";
import { at, block, cyl, display, roundedBox } from "../parts";
import { between, gauge, glow, mix, rod } from "../props-kit";
import { E_STEEL, FIXITIES, K_FACTOR, limitLoad } from "../sim/buckling";
import { ultrasound, type Pose } from "../sim/diffdrive";
import { simulateTcp } from "../sim/tcp";
import { HALF, hashes, judge, MESSAGES, OBST, PACKETS, runCache, truss } from "../sim/models";
import type { Op } from "../sim/sorting";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void; handles?: HandleSpec[] };
const tmp = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);

/* ------------------------------------------------------------------ barres à trier */
export function sortProp(ctx: BuildCtx, g: THREE.Group): Prop<{ arr: number[]; hot: [number, number] | null; done: boolean }> {
  g.add(at(roundedBox(ctx, 4.0, 0.2, 2.2, 0.06, ctx.plastic(0xcaa77a, 0.75)), 0, 0.1, 0));
  g.add(at(block(ctx, 3.9, 0.9, 0.08, ctx.plastic(0xd9dee2, 0.5)), 0, 0.65, -0.7));
  const bars = new THREE.InstancedMesh(ctx.track(new THREE.BoxGeometry(1, 1, 1)), ctx.track(new THREE.MeshStandardMaterial({ roughness: 0.45 })), 64);
  bars.frustumCulled = false;
  g.add(bars);
  const cBlue = new THREE.Color(0x4fc3f7), cHot = new THREE.Color(0xef5350), cDone = new THREE.Color(0x66bb6a);
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const sel = new THREE.Mesh(ctx.track(new THREE.ConeGeometry(0.12, 0.25, 12)), glow(ctx, 0xef5350));
  sel.rotation.x = Math.PI;
  g.add(sel);
  void ONE; void quat;
  return {
    tick(_dt, s) {
      const n = s.arr.length;
      const max = Math.max(...s.arr);
      const w = 3.6 / n;
      bars.count = n;
      for (let i = 0; i < n; i++) {
        const h = 0.1 + (2.7 * s.arr[i]) / max;
        pos.set(-1.8 + w * (i + 0.5), 0.2 + h / 2, 0);
        sc.set(w * 0.82, h, 0.5);
        tmp.compose(pos, quat.identity(), sc);
        bars.setMatrixAt(i, tmp);
        bars.setColorAt(i, s.done ? cDone : s.hot && (i === s.hot[0] || i === s.hot[1]) ? cHot : cBlue);
      }
      bars.instanceMatrix.needsUpdate = true;
      if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
      sel.visible = !!s.hot && !s.done;
      if (s.hot) sel.position.set(-1.8 + w * (s.hot[0] + 0.5), 0.2 + 0.1 + (2.7 * s.arr[s.hot[0]]) / max + 0.35, 0);
    },
  };
}
export type { Op };

/* ------------------------------------------------------------------ processeur, cache et mémoire vive */
export function cacheProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  g.add(at(block(ctx, 4.0, 0.12, 2.8, ctx.plastic(0x1f5a3c, 0.6)), 0, 0.06, 0));
  // processeur
  g.add(at(block(ctx, 1.7, 0.22, 1.7, ctx.plastic(0xc9d1d6, 0.4)), -1.0, 0.23, 0));
  const dieM = ctx.plastic(0x2a3138, 0.4);
  g.add(at(block(ctx, 1.25, 0.04, 1.25, dieM), -1.0, 0.36, 0));
  const cells = new THREE.InstancedMesh(ctx.track(new THREE.BoxGeometry(0.13, 0.05, 0.13)), ctx.track(new THREE.MeshStandardMaterial({ roughness: 0.4 })), 64);
  g.add(cells);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 64; i++) {
    m4.setPosition(-1.0 - 0.5 + (i % 8) * 0.143, 0.41, -0.5 + Math.floor(i / 8) * 0.143);
    cells.setMatrixAt(i, m4);
  }
  // barrettes de mémoire vive
  const ramM = ctx.plastic(0x3a5a4a, 0.5);
  const chipM = ctx.plastic(0x1c242a, 0.5);
  for (const z of [-0.5, 0.5]) {
    g.add(at(block(ctx, 0.14, 0.9, 1.1, ramM), 1.5, 0.55, z));
    for (let k = 0; k < 4; k++) g.add(at(block(ctx, 0.05, 0.25, 0.2, chipM), 1.59, 0.55, z - 0.36 + k * 0.24));
  }
  // bus entre cache et mémoire, avec des paquets qui circulent (un par échec)
  const busM = ctx.plastic(0xc4a24a, 0.4);
  const bus = rod(ctx, busM, 6);
  between(bus, new THREE.Vector3(-0.2, 0.2, 0), new THREE.Vector3(1.4, 0.2, 0), 0.07);
  g.add(bus);
  const dots = Array.from({ length: 10 }, () => {
    const d = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.08, 8, 6)), glow(ctx, 0xef5350));
    g.add(d);
    return d;
  });
  // rangée de voyants du taux de succès
  const leds = Array.from({ length: 10 }, (_, i) => {
    const m = glow(ctx, 0x2a3138);
    const l = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.2, 0.1, 0.1)), m);
    l.position.set(-1.8 + i * 0.25, 0.14, 1.15);
    g.add(l);
    return m;
  });
  const cOn = new THREE.Color(0x66bb6a), cOff = new THREE.Color(0x263845);
  let miss = 0.1, clock = 0;
  return {
    update(_s, v: Values) {
      const r = runCache(v);
      const occ = r.cache.occupancy(64);
      occ.forEach((o, i) => cells.setColorAt(i, cOff.clone().lerp(cOn, o)));
      if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
      miss = 1 - r.cache.hitRate;
      leds.forEach((m, i) => {
        const on = (i + 1) / 10 <= r.cache.hitRate + 0.05;
        m.emissive.setHex(on ? 0x66bb6a : 0x101820);
        m.color.setHex(on ? 0x66bb6a : 0x2a3138);
      });
    },
    tick(dt) {
      clock += dt;
      dots.forEach((d, i) => {
        d.visible = i < Math.max(1, Math.round(miss * 10));
        const u = (clock * 0.6 + i / 10) % 1;
        d.position.set(-0.2 + 1.5 * u, 0.28, 0);
      });
    },
  };
}

/* ------------------------------------------------------------------ lien, routeur et paquets (TCP) */
export function tcpProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const grey = ctx.plastic(0xd9dee2, 0.45);
  const dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(block(ctx, 4.0, 0.1, 2.0, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
  // émetteur (PC), routeur à file d'attente, récepteur
  g.add(at(roundedBox(ctx, 0.8, 0.9, 0.9, 0.08, grey), -1.7, 0.55, 0), at(block(ctx, 0.5, 0.35, 0.05, ctx.mat(0x4fc3f7, { emissive: 0x2a6a88 })), -1.7, 0.85, 0.46));
  g.add(at(roundedBox(ctx, 0.8, 0.9, 0.9, 0.08, grey), 1.7, 0.55, 0), at(block(ctx, 0.5, 0.35, 0.05, ctx.mat(0x81c784, { emissive: 0x2a6a3a })), 1.7, 0.85, 0.46));
  g.add(at(roundedBox(ctx, 0.9, 1.5, 1.0, 0.08, dark), 0, 0.85, 0));
  // file d'attente : dix cases qui se remplissent
  const slots = Array.from({ length: 10 }, (_, i) => {
    const m = glow(ctx, 0x2a3138);
    const b = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.55, 0.09, 0.06)), m);
    b.position.set(0, 0.35 + i * 0.12, 0.52);
    g.add(b);
    return m;
  });
  // tubes de liaison
  const tubeM = ctx.glass(0.25, 0xcfe3ee);
  for (const x of [-0.85, 0.85]) {
    const t = at(cyl(ctx, 0.16, 0.16, 0.8, tubeM, 16), x, 0.6, 0);
    t.rotation.z = Math.PI / 2;
    g.add(t);
  }
  const pk = new THREE.InstancedMesh(ctx.track(new THREE.BoxGeometry(0.1, 0.12, 0.12)), ctx.track(new THREE.MeshStandardMaterial({ color: 0xffb74d, emissive: 0x6a3a08 })), 48);
  pk.frustumCulled = false;
  g.add(pk);
  const alert = glow(ctx, 0x2a3138);
  const lamp = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.1, 12, 8)), alert);
  lamp.position.set(0, 1.7, 0);
  g.add(lamp);
  let run = simulateTcp({ bandwidthMbps: 10, rttMs: 50, bufferPackets: 20 }, 150);
  let buf = 20, clock = 0, round = 0;
  const pos = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  return {
    update(_s, v: Values) {
      run = simulateTcp({ bandwidthMbps: v.bw, rttMs: v.rtt, bufferPackets: v.buf }, 150);
      buf = v.buf;
      round = 0;
    },
    tick(dt) {
      clock += dt;
      if (clock > 0.22) {
        clock = 0;
        round = (round + 1) % 150;
      }
      const w = run.cwnd[round];
      const n = Math.min(48, Math.max(1, Math.round(w)));
      pk.count = n;
      const phase = clock / 0.22;
      for (let i = 0; i < n; i++) {
        const u = ((i + phase) / n) * 0.9;
        pos.set(-2.15 + u * 4.3, 0.6 + (u > 0.42 && u < 0.58 ? 0 : 0), 0);
        tmp.compose(pos, quat.identity(), sc);
        pk.setMatrixAt(i, tmp);
      }
      pk.instanceMatrix.needsUpdate = true;
      const fill = Math.min(1, Math.max(0, (w - run.bdp) / Math.max(1, buf)));
      slots.forEach((m, i) => {
        const on = (i + 1) / 10 <= fill + 0.01;
        m.emissive.setHex(on ? (fill > 0.9 ? 0xef5350 : 0xffb74d) : 0x101820);
        m.color.setHex(on ? 0xffb74d : 0x2a3138);
      });
      alert.emissive.setHex(run.loss[round] ? 0xef5350 : 0x101820);
      alert.color.setHex(run.loss[round] ? 0xef5350 : 0x2a3138);
    },
  };
}

/* ------------------------------------------------------------------ mur pare-feu et paquets */
export function firewallProp(ctx: BuildCtx, gg: THREE.Group): Prop<unknown> {
  const g = new THREE.Group();
  g.rotation.y = 0.65;
  gg.add(g);
  const brick = ctx.plastic(0xc4572e, 0.8);
  const steel = ctx.metal(0xb4bcc2, 0.3);
  g.add(at(block(ctx, 4.0, 0.1, 2.0, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));
  // mur en deux pans et porte coulissante
  g.add(at(block(ctx, 0.35, 2.2, 0.75, brick), 0, 1.15, -0.62), at(block(ctx, 0.35, 2.2, 0.75, brick), 0, 1.15, 0.62), at(block(ctx, 0.35, 0.5, 0.5, brick), 0, 2.15, 0));
  const door = at(block(ctx, 0.2, 1.7, 0.5, steel), 0, 0.95, 0);
  g.add(door);
  const scr = display(ctx, 2.8, 0.5, 700, "#0e1a24");
  scr.mesh.position.set(0, 3.0, 0.5);
  g.add(scr.mesh, at(block(ctx, 0.08, 0.8, 0.08, steel), 0, 2.55, 0.45));
  const pkM = ctx.plastic(0xffb74d, 0.4);
  const pk = at(block(ctx, 0.3, 0.3, 0.3, pkM), -1.8, 0.35, 0);
  g.add(pk);
  const flash = glow(ctx, 0x2a3138);
  const lamp = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(0.12, 12, 8)), flash);
  lamp.position.set(0, 2.45, 0);
  g.add(lamp);
  let res = judge({ policy: 0, state: 1, order: 0, icmp: 1 });
  let clock = 0, idx = -1;
  const draw = (i: number) => {
    scr.draw((c, _W, H) => {
      c.textAlign = "left";
      c.font = `600 ${Math.round(H * 0.34)}px system-ui, sans-serif`;
      c.fillStyle = "#e8f1f7";
      c.fillText(PACKETS[i].name.slice(0, 40), 14, H * 0.42);
      c.fillStyle = res[i].action === "ACCEPT" ? "#81c784" : "#ef9a9a";
      c.font = `700 ${Math.round(H * 0.3)}px system-ui, sans-serif`;
      c.fillText(`${res[i].action === "ACCEPT" ? "PASSE" : "BLOQUÉ"} : ${res[i].why.slice(0, 44)}`, 14, H * 0.82);
    });
  };
  return {
    update(_s, v: Values) {
      res = judge(v);
      idx = -1;
    },
    tick(dt) {
      clock += dt;
      const CYC = 3.2;
      const i = Math.floor(clock / CYC) % PACKETS.length;
      const t = (clock % CYC) / CYC;
      if (i !== idx) {
        idx = i;
        draw(i);
      }
      const pass = res[i].action === "ACCEPT";
      const kind = PACKETS[i].proto === "tcp" ? 0xffb74d : PACKETS[i].proto === "udp" ? 0x4fc3f7 : 0xf0f3f4;
      pkM.color.setHex(kind);
      let x: number;
      let doorUp = 0;
      if (t < 0.35) x = -1.8 + (t / 0.35) * 1.4;
      else if (pass) {
        doorUp = Math.min(1, (t - 0.35) / 0.1);
        x = t < 0.45 ? -0.4 : -0.4 + ((t - 0.45) / 0.45) * 2.4;
      } else x = t < 0.5 ? -0.4 : -0.4 - ((t - 0.5) / 0.5) * 1.4;
      pk.position.x = Math.min(2.0, x);
      door.position.y = 0.95 + (pass && t > 0.35 && t < 0.9 ? 1.2 * doorUp : 0);
      const bad = !pass && t > 0.35 && t < 0.6;
      flash.emissive.setHex(bad ? 0xef5350 : pass && t > 0.45 ? 0x66bb6a : 0x101820);
      flash.color.setHex(bad ? 0xef5350 : pass && t > 0.45 ? 0x66bb6a : 0x2a3138);
    },
  };
}

/* ------------------------------------------------------------------ panneau de 256 voyants */
export function hashProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  g.add(at(block(ctx, 1.0, 0.5, 1.0, ctx.plastic(0x2a3138, 0.5)), 0, 0.25, 0));
  g.add(at(block(ctx, 0.25, 1.2, 0.25, ctx.metal(0xb4bcc2, 0.3)), 0, 0.9, 0));
  const panel = new THREE.Group();
  panel.position.set(0, 2.45, 0);
  panel.add(at(roundedBox(ctx, 3.0, 3.0, 0.18, 0.08, ctx.plastic(0x2a3138, 0.5)), 0, 0, 0));
  const leds = new THREE.InstancedMesh(ctx.track(new THREE.BoxGeometry(0.14, 0.14, 0.06)), ctx.track(new THREE.MeshBasicMaterial()), 256);
  panel.add(leds);
  g.add(panel);
  const scr = display(ctx, 2.8, 0.45, 600, "#b9c7a4");
  scr.mesh.position.set(0, 0.5, 0.52);
  g.add(scr.mesh);
  const cOff = new THREE.Color(0x1b2a34), cOn = new THREE.Color(0x4fc3f7), cBad = new THREE.Color(0xef5350);
  const rnd = new THREE.Color();
  let a: Uint8Array = new Uint8Array(32), b: Uint8Array = new Uint8Array(32);
  let t = 0;
  const bit = (arr: Uint8Array, i: number) => (arr[i >> 3] >> (7 - (i & 7))) & 1;
  const paint = (scramble: number) => {
    for (let i = 0; i < 256; i++) {
      const x = i % 16, y = Math.floor(i / 16);
      tmp.makeTranslation(-1.2 + x * 0.16, 1.2 - y * 0.16, 0.1);
      leds.setMatrixAt(i, tmp);
      const final = bit(b, i) ? (bit(a, i) !== bit(b, i) ? cBad : cOn) : bit(a, i) ? cBad : cOff;
      if (scramble > 0 && Math.random() < scramble) leds.setColorAt(i, rnd.set(Math.random() < 0.5 ? 0x4fc3f7 : 0x1b2a34));
      else leds.setColorAt(i, final);
    }
    leds.instanceMatrix.needsUpdate = true;
    if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
  };
  return {
    update(_s, v: Values) {
      const h = hashes(v);
      a = h.a;
      b = h.b;
      t = 1;
      scr.draw((c, _W, H) => {
        c.fillStyle = "#1e2a1a";
        c.font = `700 ${Math.round(H * 0.5)}px ui-monospace, Menlo, monospace`;
        c.textAlign = "left";
        c.fillText(MESSAGES[v.msg] + (v.bit ? ` (bit ${v.bit})` : ""), 12, H * 0.7);
      });
    },
    tick(dt) {
      if (t > 0) {
        t = Math.max(0, t - dt * 1.2);
        paint(t);
      }
    },
  };
}

/* ------------------------------------------------------------------ disque à chiffrer */
export function cipherProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const steel = ctx.metal(0xb4bcc2, 0.3);
  g.add(at(roundedBox(ctx, 2.4, 0.2, 1.6, 0.06, ctx.plastic(0xcaa77a, 0.75)), 0, 0.1, 0));
  g.add(at(block(ctx, 0.3, 1.2, 0.3, steel), 0, 0.8, -0.2));
  const ring = (r: number, inner: number, bg: string, fg: string, letters: boolean) =>
    ctx.canvas(512, 512, (c) => {
      c.fillStyle = bg;
      c.beginPath();
      c.arc(256, 256, 256, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#f4f6f7";
      c.beginPath();
      c.arc(256, 256, 256 * inner, 0, Math.PI * 2);
      c.fill();
      if (!letters) return;
      c.fillStyle = fg;
      c.font = "700 46px system-ui, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 - Math.PI / 2;
        c.save();
        c.translate(256 + Math.cos(a) * 256 * ((1 + inner) / 2), 256 + Math.sin(a) * 256 * ((1 + inner) / 2));
        c.rotate(a + Math.PI / 2);
        c.fillText(String.fromCharCode(65 + i), 0, 0);
        c.restore();
      }
      void r;
    });
  const outer = new THREE.Mesh(ctx.track(new THREE.CircleGeometry(1.3, 64)), ctx.track(new THREE.MeshBasicMaterial({ map: ring(1.3, 0.72, "#2f4f6a", "#f4f6f7", true), toneMapped: false })));
  // le disque intérieur : anneau avec lettres sur fond plus clair
  const inner = new THREE.Mesh(ctx.track(new THREE.CircleGeometry(0.92, 64)), ctx.track(new THREE.MeshBasicMaterial({ map: ring(0.92, 0.0, "#e8ddc4", "#2a3138", false), toneMapped: false })));
  const innerLetters = new THREE.Mesh(ctx.track(new THREE.CircleGeometry(0.92, 64)), ctx.track(new THREE.MeshBasicMaterial({
    map: ctx.canvas(512, 512, (c) => {
      c.fillStyle = "#e8ddc4";
      c.beginPath();
      c.arc(256, 256, 256, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#2a3138";
      c.font = "700 54px system-ui, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 - Math.PI / 2;
        c.save();
        c.translate(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200);
        c.rotate(a + Math.PI / 2);
        c.fillText(String.fromCharCode(65 + i), 0, 0);
        c.restore();
      }
    }),
    toneMapped: false,
  })));
  void inner;
  const disc = new THREE.Group();
  disc.position.set(0, 2.1, 0);
  outer.position.z = 0;
  innerLetters.position.z = 0.02;
  const pin = at(cyl(ctx, 0.08, 0.08, 0.1, steel, 16), 0, 0, 0.05);
  pin.rotation.x = Math.PI / 2;
  const pointer = at(block(ctx, 0.08, 0.3, 0.04, ctx.plastic(0xc4572e, 0.4)), 0, 1.45, 0.04);
  disc.add(outer, innerLetters, pin, pointer);
  g.add(disc);
  let mode = 0, shift = 7, ang = 0, clock = 0;
  return {
    handles: [{
      id: "disque",
      label: "Disque intérieur : fais-le tourner pour changer le décalage",
      parts: [innerLetters],
      param: "shift",
      track: () => [P(-0.6, 2.1, 0.1), P(0.6, 2.1, 0.1)],
      reach: 1.4,
    }],
    update(_s, v: Values) {
      mode = v.mode;
      shift = v.shift;
    },
    tick(dt) {
      clock += dt;
      const target = mode === 0 ? -(shift / 26) * Math.PI * 2 : -(("SECRET".charCodeAt(Math.floor(clock / 1.2) % 6) - 65) / 26) * Math.PI * 2;
      ang += (target - ang) * Math.min(1, dt * 6);
      innerLetters.rotation.z = ang;
    },
  };
}

/* ------------------------------------------------------------------ pont à treillis */
export function trussProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const steel = ctx.metal(0xb4bcc2, 0.3);
  g.add(at(roundedBox(ctx, 4.2, 0.2, 2.4, 0.06, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.1, 0));
  const mat = ctx.plastic(0x9aa6ad, 0.4);
  const members = Array.from({ length: 64 }, () => {
    const m = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(1, 1, 1, 8)), mat.clone());
    ctx.track({ dispose: () => (m.material as THREE.Material).dispose() });
    g.add(m);
    return m;
  });
  const joint = ctx.track(new THREE.SphereGeometry(0.07, 10, 8));
  const jM = ctx.plastic(0xf2f5f6, 0.4);
  const nodes = Array.from({ length: 36 }, () => {
    const n = new THREE.Mesh(joint, jM);
    g.add(n);
    return n;
  });
  const deck = at(block(ctx, 3.6, 0.05, 0.9, ctx.plastic(0xb08a5a, 0.7)), 0, 0.95, 0);
  g.add(deck);
  // appuis
  const pin = at(cyl(ctx, 0, 0.2, 0.4, steel, 4), -1.8, 0.7, 0);
  const rol = at(cyl(ctx, 0.14, 0.14, 0.9, steel, 16), 1.8, 0.72, 0);
  rol.rotation.x = Math.PI / 2;
  g.add(pin, rol, at(block(ctx, 0.8, 0.2, 1.2, ctx.plastic(0x8a959c, 0.7)), -1.8, 0.35, 0), at(block(ctx, 0.8, 0.2, 1.2, ctx.plastic(0x8a959c, 0.7)), 1.8, 0.35, 0));
  // charge suspendue
  const weightM = ctx.plastic(0xe8741a, 0.4);
  const weight = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(1, 1, 1)), weightM);
  const cable = rod(ctx, ctx.plastic(0x2a3138, 0.5), 6);
  g.add(weight, cable);
  const Z = 0.45;
  return {
    update(_s, v: Values) {
      const { t, s, load, node } = truss(v);
      const sx = 3.6 / 12, sy = 0.3;
      const P3 = (i: number, z: number) => new THREE.Vector3(-1.8 + t.nodes[i].x * sx, 0.95 + t.nodes[i].y * sy, z);
      const fmax = Math.max(1, ...s.forces.map(Math.abs));
      members.forEach((m, k) => {
        const idx = k % 32;
        const side = k < 32 ? -Z : Z;
        const mb = t.members[idx];
        m.visible = !!mb && (k < 32 || k >= 32);
        if (!mb) { m.visible = false; return; }
        const f = s.forces[idx];
        between(m, P3(mb.a, side), P3(mb.b, side), 0.025 + 0.06 * (Math.abs(f) / fmax));
        const c = (m.material as THREE.MeshStandardMaterial).color;
        c.setHex(Math.abs(f) < 1e-6 * fmax ? 0x9aa6ad : f > 0 ? 0x4fc3f7 : 0xef5350);
      });
      nodes.forEach((n, k) => {
        const idx = k % 18;
        n.visible = idx < t.nodes.length;
        if (n.visible) n.position.copy(P3(idx, k < 18 ? -Z : Z));
      });
      deck.scale.x = 1;
      const top = P3(node, 0);
      weight.scale.set(0.25 + load / 250, 0.25 + load / 250, 0.5);
      weight.position.set(top.x, top.y - 0.9 - (0.25 + load / 250) / 2, 0);
      between(cable, new THREE.Vector3(top.x, top.y - 0.05, 0), new THREE.Vector3(top.x, top.y - 0.9, 0), 0.015);
    },
  };
}

/* ------------------------------------------------------------------ machine d'essai de flambement */
export function bucklingProp(ctx: BuildCtx, g: THREE.Group): Prop<unknown> {
  const steel = ctx.metal(0xb4bcc2, 0.3);
  const dark = ctx.plastic(0x2a3138, 0.5);
  g.add(at(roundedBox(ctx, 3.0, 0.3, 2.0, 0.06, ctx.plastic(0x3a444c, 0.5)), 0, 0.15, 0));
  for (const x of [-1.3, 1.3]) g.add(at(cyl(ctx, 0.07, 0.07, 4.2, steel, 12), x, 2.3, -0.4));
  const head = at(block(ctx, 3.0, 0.3, 0.6, dark), 0, 4.2, -0.4);
  const ram = at(cyl(ctx, 0.12, 0.12, 0.7, steel, 16), 0, 3.85, 0);
  g.add(head, ram, at(block(ctx, 1.0, 0.1, 1.0, dark), 0, 0.35, 0));
  const top = at(block(ctx, 1.0, 0.1, 1.0, dark), 0, 3, 0);
  g.add(top);
  const mat = ctx.plastic(0x9aa6ad, 0.4);
  const SEG = 14;
  const segs = Array.from({ length: SEG }, () => {
    const m = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(1, 1, 1)), mat.clone());
    ctx.track({ dispose: () => (m.material as THREE.Material).dispose() });
    g.add(m);
    return m;
  });
  const gd = gauge(ctx, 0.45, ["0", "limite"], "charge");
  gd.group.position.set(1.0, 3.5, 0.35);
  g.add(gd.group);
  let st = { L: 3, a: 5, fix: 0, P: 50 };
  const lay = (ratio: number, mode: string) => {
    const len = 0.9 + st.L * 0.3;
    const w = 0.1 + st.a * 0.028;
    const crush = ratio >= 1 && mode === "écrasement" ? 0.9 : 1;
    const bow = (Math.min(1, ratio) ** 2 * 0.35 * (mode === "flambement" ? 1 : 0.15) + (ratio >= 1 && mode === "flambement" ? 0.45 : 0));
    const shape = (u: number) => (st.fix === 1 ? 1 - Math.cos((Math.PI * u) / 2) : Math.sin(Math.PI * u));
    const y0 = 0.4;
    segs.forEach((m, i) => {
      const u0 = i / SEG, u1 = (i + 1) / SEG;
      const p0 = new THREE.Vector3(bow * shape(u0), y0 + len * crush * u0, 0);
      const p1 = new THREE.Vector3(bow * shape(u1), y0 + len * crush * u1, 0);
      m.position.copy(p0).add(p1).multiplyScalar(0.5);
      const d = new THREE.Vector3().subVectors(p1, p0);
      m.scale.set(w, d.length() * 1.04, w);
      m.rotation.z = -Math.atan2(d.x, d.y);
      (m.material as THREE.MeshStandardMaterial).color.copy(mix(0x9aa6ad, 0xef5350, Math.min(1, ratio) ** 3));
    });
    const ytop = y0 + len * crush + 0.06;
    top.position.y = ytop;
    ram.position.y = ytop + 0.45;
    head.position.y = 4.2;
  };
  return {
    update(_s, v: Values) {
      st = { L: v.L, a: v.a, fix: v.fix, P: v.P };
      const r = limitLoad(E_STEEL, 250e6, v.a / 100, v.L, K_FACTOR[FIXITIES[v.fix]]);
      const ratio = (v.P * 1000) / r.p;
      gd.set(Math.min(1, ratio));
      lay(ratio, r.mode);
    },
  };
}

/* ------------------------------------------------------------------ robot mobile dans l'arène */
export function robotProp(ctx: BuildCtx, g: THREE.Group): Prop<{ pose: Pose; trail: [number, number][]; hit: boolean }> {
  const S = 0.78;
  g.add(at(block(ctx, 2*HALF*S+0.3, 0.12, 2*HALF*S+0.3, ctx.plastic(0xcaa77a, 0.75)), 0, 0.06, 0));
  g.add(at(block(ctx, 2*HALF*S, 0.02, 2*HALF*S, ctx.plastic(0xe8ecee, 0.8)), 0, 0.13, 0));
  const wallM = ctx.plastic(0x8a959c, 0.7);
  for (const [x, z, w, d] of [[0, -HALF, 2 * HALF, 0.06], [0, HALF, 2 * HALF, 0.06], [-HALF, 0, 0.06, 2 * HALF], [HALF, 0, 0.06, 2 * HALF]] as const) g.add(at(block(ctx, w * S, 0.3, d * S, wallM), x * S, 0.28, z * S));
  const obM = ctx.plastic(0x6d4c41, 0.7);
  for (const o of OBST) g.add(at(cyl(ctx, o.r * S, o.r * S, 0.4, obM, 20), o.x * S, 0.34, -o.y * S));
  // robot (agrandi pour être lisible)
  const robot = new THREE.Group();
  const K = 1.9;
  robot.scale.setScalar(K * S);
  const body = at(roundedBox(ctx, 0.26, 0.1, 0.18, 0.03, ctx.plastic(0xe8741a, 0.4)), 0, 0.1, 0);
  const wheelM = ctx.plastic(0x2a3138, 0.6);
  const wl = at(cyl(ctx, 0.05, 0.05, 0.03, wheelM, 16), -0.02, 0.06, 0.105);
  const wr = at(cyl(ctx, 0.05, 0.05, 0.03, wheelM, 16), -0.02, 0.06, -0.105);
  wl.rotation.x = wr.rotation.x = Math.PI / 2;
  const eyeM = ctx.plastic(0xf2f5f6, 0.4);
  const e1 = at(cyl(ctx, 0.025, 0.025, 0.03, eyeM, 12), 0.135, 0.12, 0.045);
  const e2 = at(cyl(ctx, 0.025, 0.025, 0.03, eyeM, 12), 0.135, 0.12, -0.045);
  e1.rotation.z = e2.rotation.z = Math.PI / 2;
  robot.add(body, wl, wr, e1, e2);
  robot.position.y = 0.14;
  g.add(robot);
  const beamM = ctx.mat(0x4fc3f7, { emissive: 0x2a6a88, opacity: 0.7 });
  const beam = rod(ctx, beamM, 6);
  g.add(beam);
  const trailGeo = ctx.track(new THREE.BufferGeometry());
  const buf = new Float32Array(300 * 3);
  trailGeo.setAttribute("position", new THREE.BufferAttribute(buf, 3));
  const line = new THREE.Line(trailGeo, ctx.track(new THREE.LineBasicMaterial({ color: 0x1f6fb0 })));
  line.frustumCulled = false;
  g.add(line);
  return {
    tick(_dt, s) {
      robot.position.set(s.pose.x * S, 0.14, -s.pose.y * S);
      robot.rotation.y = s.pose.th;
      const d = ultrasound(s.pose, OBST, HALF, 1.5);
      const a = new THREE.Vector3(s.pose.x * S + Math.cos(s.pose.th) * 0.2 * S * K * 0.75, 0.28, -s.pose.y * S - Math.sin(s.pose.th) * 0.2 * S * K * 0.75);
      const b = new THREE.Vector3((s.pose.x + Math.cos(s.pose.th) * d) * S, 0.28, -(s.pose.y + Math.sin(s.pose.th) * d) * S);
      between(beam, a, b, 0.012);
      beamM.emissive.setHex(d < 0.45 ? 0xef5350 : 0x2a6a88);
      beamM.color.setHex(d < 0.45 ? 0xef5350 : 0x4fc3f7);
      const n = s.trail.length;
      for (let i = 0; i < n; i++) {
        buf[i * 3] = s.trail[i][0] * S;
        buf[i * 3 + 1] = 0.15;
        buf[i * 3 + 2] = -s.trail[i][1] * S;
      }
      trailGeo.setDrawRange(0, n);
      (trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    },
  };
}
