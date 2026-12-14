import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, knob, roundedBox, setKnob } from "../parts";
import { pattern } from "../sim/antennaarray";
import { dynLine, segments } from "../plot";

const R = 3.2; // rayon du diagramme (unités)
const FLOOR = -40; // dB au centre du diagramme

export const antennaArray: Spec = {
  key: "reseau-antennes",
  name: "Antenne réseau à pointage électronique",
  lab: "telecoms",
  blurb: "Une rangée d'éléments rayonnants alimentés avec des déphasages. Sans bouger l'antenne, on oriente le faisceau : c'est le principe des radars à balayage électronique et de la 5G massive MIMO.",
  experiment: "Avec 8 éléments à une demi-longueur d'onde, pointe à 0° puis à 40° : le faisceau s'élargit-il ? Double le nombre d'éléments : que deviennent l'ouverture et le gain ? Passe en pondération de Hamming : les lobes secondaires baissent, mais à quel prix ? Écarte les éléments à plus d'une longueur d'onde : que se passe-t-il ?",
  size: [10, 5, 1],
  center: [0, 1.6, 0],
  fit: 5.2,
  params: [
    { id: "n", label: "Éléments rayonnants", min: 1, max: 16, step: 1, value: 8 },
    { id: "d", label: "Espacement", min: 0.25, max: 1.2, step: 0.05, value: 0.5, unit: "λ" },
    { id: "steer", label: "Direction du faisceau", min: -60, max: 60, step: 1, value: 0, unit: "°" },
    { id: "taper", label: "Pondération", min: 0, max: 1, step: 1, value: 0, options: ["Uniforme", "Hamming"] },
  ],
  build(ctx: BuildCtx) {
    const { group, track, label } = ctx;
    const body = ctx.plastic(0xe3e8eb, 0.5);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const gold = ctx.metal(0xd7b45a, 0.35);
    // diagramme polaire : demi-disque gradué tous les 10 dB, rayons tous les 30°
    const grid: [number, number, number, number][] = [];
    for (const db of [0, -10, -20, -30]) {
      const rr = (R * (db - FLOOR)) / -FLOOR;
      for (let a = -90; a < 90; a += 3) {
        const p = (a * Math.PI) / 180;
        const q = ((a + 3) * Math.PI) / 180;
        grid.push([rr * Math.sin(p), rr * Math.cos(p), rr * Math.sin(q), rr * Math.cos(q)]);
      }
    }
    for (let a = -90; a <= 90; a += 30) grid.push([0, 0, R * Math.sin((a * Math.PI) / 180), R * Math.cos((a * Math.PI) / 180)]);
    const gl = segments(ctx, grid, 0x8fa4b4, 0.7, 0.01);
    group.add(gl);
    for (const [db, a] of [[0, 0], [-10, 0], [-20, 0], [-30, 0]] as const) {
      const t = label(`${db} dB`, 0.2, "#4a6b82");
      t.position.set(0.42, (R * (db - FLOOR)) / -FLOOR, 0.02);
      void a;
      group.add(t);
    }
    for (const a of [-60, -30, 0, 30, 60]) {
      const t = label(`${a}°`, 0.22, "#4a6b82");
      const p = (a * Math.PI) / 180;
      t.position.set((R + 0.3) * Math.sin(p), (R + 0.3) * Math.cos(p), 0.02);
      group.add(t);
    }
    const lineMat = dynLine(ctx, 181, COLORS.teal);
    (lineMat.line.material as THREE.LineBasicMaterial).linewidth = 2;
    group.add(lineMat.line);
    const fill = new THREE.Mesh(track(new THREE.BufferGeometry()), track(new THREE.MeshBasicMaterial({ color: COLORS.teal, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));
    fill.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(183 * 3), 3));
    fill.frustumCulled = false;
    group.add(fill);
    // panneau d'antenne : rangée de plaques rayonnantes sur un support, déphaseurs en dessous (leur couleur = la phase)
    group.add(at(block(ctx, 9.6, 0.16, 0.5, body), 0, -0.1, 0));
    const el: { patch: THREE.Mesh; shifter: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
    const patchGeo = track(new THREE.BoxGeometry(0.2, 0.05, 0.3));
    const shGeo = track(new THREE.BoxGeometry(0.2, 0.26, 0.26));
    for (let i = 0; i < 16; i++) {
      const m = track(new THREE.MeshStandardMaterial({ color: 0x4a6b82, roughness: 0.5 }));
      const patch = new THREE.Mesh(patchGeo, gold);
      const shifter = new THREE.Mesh(shGeo, m);
      group.add(patch, shifter);
      el.push({ patch, shifter, mat: m });
    }
    const feed = new THREE.Mesh(track(new THREE.BoxGeometry(1, 0.05, 0.05)), dark);
    group.add(feed, at(block(ctx, 1.3, 0.5, 0.5, ctx.plastic(0x3a444c, 0.5)), 0, -0.85, 0), at(label("Émetteur", 0.22), 0, -0.85, 0.3));
    // pupitre : trois boutons
    group.add(at(roundedBox(ctx, 4.2, 0.8, 0.4, 0.05, body), 4.2, -0.9, 0.3));
    const kN = at(knob(ctx, 0.2, 0.1), 3.2, -0.88, 0.5);
    const kD = at(knob(ctx, 0.2, 0.1), 4.2, -0.88, 0.5);
    const kS = at(knob(ctx, 0.2, 0.1), 5.2, -0.88, 0.5);
    group.add(kN, kD, kS, at(label("Éléments", 0.17), 3.2, -1.2, 0.5), at(label("Espacement", 0.17), 4.2, -1.2, 0.5), at(label("Direction", 0.17), 5.2, -1.2, 0.5));
    const track2 = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      { id: "bouton-elements", label: "Nombre d'éléments : tourne le bouton", parts: [kN], param: "n", track: track2(3.2, -0.88, 0.5), reach: 1.0 },
      { id: "bouton-espacement", label: "Espacement : tourne le bouton", parts: [kD], param: "d", track: track2(4.2, -0.88, 0.5), reach: 1.0 },
      { id: "bouton-direction", label: "Direction du faisceau : tourne le bouton", parts: [kS], param: "steer", track: track2(5.2, -0.88, 0.5), reach: 1.0 },
    ];
    let p = pattern(8, 0.5, 0, 0);
    const polar = (db: number, a: number): [number, number] => {
      const rr = (R * (Math.max(FLOOR, db) - FLOOR)) / -FLOOR;
      const ang = (a * Math.PI) / 180;
      return [rr * Math.sin(ang), rr * Math.cos(ang)];
    };
    return {
      handles,
      apply(v) {
        p = pattern(v.n, v.d, v.steer, v.taper);
        const pts = p.db.map((db, i) => polar(db, i - 90));
        lineMat.set(pts, 0.03);
        const pos = fill.geometry.getAttribute("position") as THREE.BufferAttribute;
        pos.setXYZ(0, 0, 0, 0.02);
        pts.forEach((q, i) => pos.setXYZ(i + 1, q[0], q[1], 0.02));
        pos.setXYZ(182, 0, 0, 0.02);
        const idx: number[] = [];
        for (let i = 1; i < 182; i++) idx.push(0, i, i + 1);
        fill.geometry.setIndex(idx);
        pos.needsUpdate = true;
        // éléments : espacement dessiné proportionnel à d (une longueur d'onde = 1,2 unité)
        const pitch = v.d * 1.2;
        const s0 = Math.sin((v.steer * Math.PI) / 180);
        el.forEach((e, i) => {
          const on = i < v.n;
          e.patch.visible = on;
          e.shifter.visible = on;
          if (!on) return;
          const x = (i - (v.n - 1) / 2) * pitch;
          e.patch.position.set(x, 0.03, 0);
          e.shifter.position.set(x, -0.3, 0);
          const phase = (((-2 * Math.PI * v.d * i * s0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
          e.mat.color.setHSL(phase / (2 * Math.PI), 0.55, 0.55);
        });
        feed.scale.x = Math.max(0.05, (v.n - 1) * pitch);
        feed.position.set(0, -0.55, 0);
        setKnob(kN, (v.n - 1) / 15);
        setKnob(kD, (v.d - 0.25) / 0.95);
        setKnob(kS, (v.steer + 60) / 120);
      },
      readout(v) {
        return [
          { label: "Gain du réseau (par rapport à un élément)", value: `${p.gain.toFixed(1)} dB` },
          { label: "Direction du maximum", value: `${p.peak}°` },
          { label: "Ouverture du faisceau à −3 dB", value: `${p.beam}°` },
          { label: "Lobe secondaire le plus fort", value: p.sidelobe === null ? "aucun" : `${p.sidelobe.toFixed(1)} dB sous le lobe principal` },
          { label: "Lobes de réseau", value: p.grating ? `présents : l'espacement (${v.d} λ) dépasse ce que permet le dépointage` : "absents ✓", warn: p.grating },
        ];
      },
    };
  },
};
