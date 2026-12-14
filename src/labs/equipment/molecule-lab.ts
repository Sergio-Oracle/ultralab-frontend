import * as THREE from "three";
import { clearGroup, COLORS, rod, type BuildCtx, type Reading, type Spec } from "../kit";
import { at, cyl, knob, roundedBox, setKnob } from "../parts";
import { MOLECULES, measure, molarMass, type Atom } from "../sim/molecule";

const LOOK = {
  H: { r: 0.28, c: COLORS.white },
  C: { r: 0.42, c: 0x5a6f80 },
  N: { r: 0.4, c: COLORS.blue },
  O: { r: 0.4, c: COLORS.red },
} as const;

export const moleculeLab: Spec = {
  key: "molecule",
  name: "Molécules (modèle boules et bâtons)",
  lab: "chimie",
  blurb: "Quatre molécules à leur géométrie expérimentale : les longueurs et angles affichés sont mesurés sur le modèle, en direct.",
  experiment: "Compare les angles : pourquoi l'eau est-elle coudée (104,5°) alors que le CO₂ est linéaire (180°) ? Le méthane (109,5°) et l'ammoniac (106,7°) : que devient l'angle quand un doublet non liant remplace une liaison ? Augmente l'agitation et regarde la longueur de liaison vibrer.",
  size: [3.8, 3.0, 2.4],
  center: [0, -0.6, 0],
  fit: 2.8,
  params: [
    { id: "mol", label: "Molécule", min: 0, max: MOLECULES.length - 1, step: 1, value: 0, options: MOLECULES.map((m) => `${m.name} (${m.formula})`) },
    { id: "amp", label: "Agitation (vibration)", min: 0, max: 1, step: 0.05, value: 0 },
  ],
  build(ctx: BuildCtx) {
    const { group, mat } = ctx;
    // socle de présentation : plateau blanc, potence en acier qui tient la molécule, deux boutons de face
    group.add(at(roundedBox(ctx, 3.6, 0.32, 2.0, 0.08, ctx.plastic(0xe6eaec, 0.4)), 0, -1.75, 0));
    group.add(at(cyl(ctx, 0.045, 0.045, 1.9, ctx.metal(0xc9d1d6, 0.2), 14), 0, -0.7, -0.85));
    const arm = cyl(ctx, 0.04, 0.04, 0.6, ctx.metal(0xc9d1d6, 0.2), 12);
    arm.rotation.x = Math.PI / 2;
    group.add(at(arm, 0, 0.25, -0.62));
    const kSel = at(knob(ctx, 0.2, 0.12), -1.0, -1.75, 0.98);
    const kAmp = at(knob(ctx, 0.2, 0.12), 1.0, -1.75, 0.98);
    group.add(kSel, kAmp, at(ctx.label("Molécule", 0.2), -1.0, -1.45, 1.1), at(ctx.label("Agitation", 0.2), 1.0, -1.45, 1.1));
    const mats = { H: mat(LOOK.H.c), C: mat(LOOK.C.c, { metal: 0.4 }), N: mat(LOOK.N.c), O: mat(LOOK.O.c) };
    const bondMat = mat(COLORS.slate);
    const holder = new THREE.Group();
    group.add(holder);
    let mol = MOLECULES[0];
    let amp = 0;
    let phase = 0;
    let atomMeshes: THREE.Mesh[] = [];
    let bondMeshes: THREE.Mesh[] = [];
    let current: Atom[] = mol.atoms;

    /** Étire les liaisons de `k` autour de l'atome central (mode de vibration symétrique). */
    const layout = (k: number) => {
      const c = mol.atoms[mol.bonds[0][0]].p;
      current = mol.atoms.map((a, i) => (i === mol.bonds[0][0] ? a : { el: a.el, p: [c[0] + (a.p[0] - c[0]) * k, c[1] + (a.p[1] - c[1]) * k, c[2] + (a.p[2] - c[2]) * k] }));
      current.forEach((a, i) => atomMeshes[i].position.set(...a.p));
      mol.bonds.forEach(([i, j], n) => rod(atomMeshes[i].position, atomMeshes[j].position, 0.07, bondMat, bondMeshes[n]));
    };

    const side = (x: number) => () => [new THREE.Vector3(x, -1.75, 0.98), new THREE.Vector3(x + 1, -1.75, 0.98)] as [THREE.Vector3, THREE.Vector3];
    return {
      handles: [
        { id: "selecteur", label: "Sélecteur : tourne pour changer de molécule", parts: [kSel], param: "mol", track: side(-1.0), reach: 1.1 },
        { id: "agitation", label: "Agitation : tourne pour faire vibrer la molécule", parts: [kAmp], param: "amp", track: side(1.0), reach: 0.8 },
        { id: "molecule", label: "Molécule : touche-la pour passer à la suivante", parts: [holder], param: "mol", track: side(0), press: (v) => (v.mol + 1) % MOLECULES.length },
      ],
      apply(v) {
        amp = v.amp;
        setKnob(kSel, v.mol / (MOLECULES.length - 1));
        setKnob(kAmp, v.amp);
        const next = MOLECULES[v.mol];
        if (next !== mol || !atomMeshes.length) {
          mol = next;
          clearGroup(holder);
          atomMeshes = mol.atoms.map((a) => new THREE.Mesh(new THREE.SphereGeometry(LOOK[a.el].r, 24, 16), mats[a.el]));
          bondMeshes = mol.bonds.map(() => new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 12), bondMat));
          holder.add(...atomMeshes, ...bondMeshes);
        }
        layout(1 + amp * 0.12 * Math.sin(phase));
      },
      tick(dt) {
        if (amp <= 0) return;
        phase += dt * 9;
        layout(1 + amp * 0.12 * Math.sin(phase));
      },
      readout(): Reading[] {
        const m = measure(current, mol.bonds);
        const uniq = [...new Set(m.angles.map((a) => a.toFixed(1)))];
        return [
          { label: "Formule", value: `${mol.formula} — ${mol.atoms.length} atomes` },
          { label: "Masse molaire", value: `${molarMass(mol.atoms).toFixed(2)} g/mol` },
          { label: "Longueur de liaison", value: `${m.bondLength.toFixed(3)} Å` },
          { label: `Angle${uniq.length > 1 ? "s" : ""} entre liaisons`, value: `${uniq.join(" ; ")}°` },
        ];
      },
    };
  },
};
