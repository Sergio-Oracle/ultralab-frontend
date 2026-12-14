import * as THREE from "three";
import { clearGroup, COLORS, type BuildCtx, type Spec } from "../kit";
import { at, block, cyl } from "../parts";
import { measureAmphora, radiusAt, volumeUpTo, type AmphoraShape } from "../sim/amphora";

const WATER_KG_PER_L = 1.0;

export const amphoraLab: Spec = {
  key: "amphore",
  name: "Amphore (mesure de capacité)",
  lab: "archeologie",
  blurb: "Vase de révolution défini par sa hauteur, sa panse, son col et la paroi : capacité et masse d'argile sont calculées sur la forme.",
  experiment: "Reconstitue une amphore de transport : hauteur 60 cm, panse 32 cm, capacité proche de 25 L. Remplis-la à moitié : quel volume contient-elle ? Combien pèse-t-elle pleine ? Que change une paroi plus épaisse ?",
  size: [80, 102, 50],
  center: [-7, 47, 0],
  fit: 3.6,
  params: [
    { id: "h", label: "Hauteur", min: 30, max: 90, step: 1, value: 60, unit: "cm" },
    { id: "d", label: "Diamètre de la panse", min: 20, max: 50, step: 1, value: 32, unit: "cm" },
    { id: "at", label: "Position de la panse", min: 25, max: 70, step: 1, value: 55, unit: "% de la hauteur" },
    { id: "neck", label: "Diamètre du col", min: 6, max: 20, step: 1, value: 10, unit: "cm" },
    { id: "wall", label: "Épaisseur de paroi", min: 0.5, max: 2, step: 0.1, value: 1, unit: "cm" },
    { id: "fill", label: "Remplissage", min: 0, max: 100, step: 5, value: 0, unit: "%" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat } = ctx;
    const steel = ctx.metal(0x8d979d, 0.4);
    const brass = ctx.metal(0xc99a3e, 0.3);
    // table de potier : plateau de bois tournant sous la jarre, règle d'atelier verticale, pichet gradué
    group.add(at(cyl(ctx, 24, 25, 4, ctx.plastic(0x8a6a45, 0.7), 40), 0, -2, 0));
    const staff = cyl(ctx, 0.5, 0.5, 100, steel, 10);
    const hCursor = at(block(ctx, 5, 2.2, 3, brass), 0, 0, 0);
    const bCursor = at(block(ctx, 5, 2.2, 3, ctx.plastic(0xd6362a, 0.4)), 0, 0, 0);
    group.add(staff, hCursor, bCursor);
    // compas d'épaisseur à la panse et au col
    const bellyCal = new THREE.Group();
    bellyCal.add(at(block(ctx, 7, 1.4, 1.4, brass), 0, 0, 0), at(cyl(ctx, 0.6, 0.6, 7, steel, 8), 3.5, 0, 0));
    bellyCal.children[1].rotation.z = Math.PI / 2;
    const neckCal = new THREE.Group();
    neckCal.add(at(block(ctx, 5, 1.2, 1.2, brass), 0, 0, 0));
    group.add(bellyCal, neckCal);
    const jug = new THREE.Group();
    const jugGlass = ctx.glass(0.25, 0xdff1f7);
    jug.add(at(cyl(ctx, 5, 4.6, 16, jugGlass, 28), 0, 8, 0), at(cyl(ctx, 4.5, 4.3, 7, ctx.liquid(COLORS.teal, 0.7), 24), 0, 3.8, 0));
    jug.children[0].renderOrder = 3;
    group.add(jug);
    const clay = mat(0xc9854a, { rough: 0.85, metal: 0, double: true });
    const water = mat(COLORS.teal, { opacity: 0.55 });
    const tickMat = new THREE.LineBasicMaterial({ color: COLORS.slate });
    const holder = new THREE.Group();
    group.add(holder);
    let shape: AmphoraShape = { height: 60, base: 5.6, belly: 16, bellyAt: 0.55, neck: 5, lip: 6.5, wall: 1 };
    let fill = 0;
    const vert = (x: () => number, y: () => number) => () => [new THREE.Vector3(x(), y(), 0), new THREE.Vector3(x(), y() + 1, 0)] as [THREE.Vector3, THREE.Vector3];
    const horiz = (x: () => number, y: () => number) => () => [new THREE.Vector3(x(), y(), 0), new THREE.Vector3(x() + 1, y(), 0)] as [THREE.Vector3, THREE.Vector3];
    return {
      handles: [
        { id: "hauteur", label: "Curseur de la règle : monte-le ou descends-le pour régler la hauteur", parts: [hCursor], param: "h", track: vert(() => hCursor.position.x, () => hCursor.position.y), reach: 1.2 },
        { id: "position-panse", label: "Repère rouge : déplace-le pour monter ou descendre la panse", parts: [bCursor], param: "at", track: vert(() => bCursor.position.x, () => bCursor.position.y), reach: 0.9 },
        { id: "panse", label: "Compas : écarte-le pour élargir la panse", parts: [bellyCal], param: "d", track: horiz(() => bellyCal.position.x, () => bellyCal.position.y), reach: 1.0 },
        { id: "col", label: "Compas du col : écarte-le pour élargir le col", parts: [neckCal], param: "neck", track: horiz(() => neckCal.position.x, () => neckCal.position.y), reach: 0.8 },
        { id: "pichet", label: "Pichet : tire-le vers le haut pour remplir la jarre", parts: [jug], param: "fill", track: vert(() => jug.position.x, () => jug.position.y), reach: 0.9 },
      ],
      apply(v) {
        clearGroup(holder);
        const belly = v.d / 2;
        const neck = v.neck / 2;
        staff.position.set(belly + 14, 50 - 2, 0);
        hCursor.position.set(belly + 14, v.h, 0);
        bCursor.position.set(belly + 14, (v.at / 100) * v.h, 0);
        bellyCal.position.set(belly + 3.5, (v.at / 100) * v.h, 0);
        neckCal.position.set(neck * 1.3 + 3, v.h, 0);
        jug.position.set(-belly - 26, 0, 0);
        shape = { height: v.h, base: Math.max(3, belly * 0.35), belly, bellyAt: v.at / 100, neck, lip: neck * 1.3, wall: Math.min(v.wall, neck - 0.5, belly - 1) };
        fill = v.fill;
        const pts: THREE.Vector2[] = [];
        for (let i = 0; i <= 60; i++) pts.push(new THREE.Vector2(radiusAt(shape, (i / 60) * shape.height), (i / 60) * shape.height));
        holder.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), clay));
        const level = (fill / 100) * shape.height;
        if (level > 0.3) {
          const inner: THREE.Vector2[] = [new THREE.Vector2(0, shape.wall)];
          const n = 40;
          for (let i = 0; i <= n; i++) {
            const y = shape.wall + (i / n) * Math.max(level - shape.wall, 0.01);
            inner.push(new THREE.Vector2(Math.max(0.05, radiusAt(shape, y) - shape.wall), y));
          }
          inner.push(new THREE.Vector2(0, level));
          holder.add(new THREE.Mesh(new THREE.LatheGeometry(inner, 48), water));
        }
        // règle graduée tous les 10 cm, à gauche
        const x = -belly - 10;
        const seg: number[] = [x, 0, 0, x, shape.height, 0];
        for (let y = 0; y <= shape.height + 1e-6; y += 10) seg.push(x, y, 0, x + 3, y, 0);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
        holder.add(new THREE.LineSegments(g, tickMat));
      },
      readout() {
        const m = measureAmphora(shape);
        const content = volumeUpTo(shape, (fill / 100) * shape.height);
        return [
          { label: "Hauteur / Ø maximal", value: `${shape.height.toFixed(0)} / ${m.maxDiameter.toFixed(0)} cm` },
          { label: "Capacité", value: `${m.capacityL.toFixed(1)} L` },
          { label: "Contenu", value: `${content.toFixed(1)} L` },
          { label: "Argile", value: `${m.clayKg.toFixed(1)} kg` },
          { label: "Masse pleine d'eau", value: `${(m.clayKg + m.capacityL * WATER_KG_PER_L).toFixed(1)} kg` },
        ];
      },
    };
  },
};
