import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine, plotFrame, sphere } from "../plot";
import { ACIDS, equivalence, indicatorColor, INDICATORS, pH, volumeAt, type Titration } from "../sim/titration";

const VMAX = 60; // volume maximal de la burette (mL)
const PX0 = -0.5, PX1 = 3.9, PY0 = -2.0, PY1 = 1.9;
const px = (v: number) => PX0 + (v / VMAX) * (PX1 - PX0);
const py = (ph: number) => PY0 + (Math.min(14, Math.max(0, ph)) / 14) * (PY1 - PY0);
const BY = -0.7; // pointe de la burette
const BH = 3.4;

export const acidBaseTitration: Spec = {
  key: "dosage",
  name: "Dosage acide-base (burette)",
  lab: "chimie",
  blurb: "Un acide dosé par de la soude, avec un indicateur coloré. Le pH est calculé exactement (bilan de charges), pas par formules simplifiées ; la courbe est tracée à droite.",
  experiment:
    "Dose l'acide éthanoïque avec la phénolphtaléine : le virage tombe à l'équivalence. Refais-le avec l'hélianthine : de combien se trompe-t-on ? Au demi-équivalent, le pH vaut le pKa : vérifie-le. Essaie l'acide cyanhydrique : pourquoi le saut de pH est-il si faible ?",
  size: [8.4, 5.4, 1.6],
  center: [0.4, 0.25, 0],
  fit: 3.6,
  params: [
    { id: "acid", label: "Acide dosé", min: 0, max: ACIDS.length - 1, step: 1, value: 2, options: ACIDS.map((a) => a.name) },
    { id: "ca", label: "Concentration de l'acide", min: 0.05, max: 0.2, step: 0.01, value: 0.1, unit: "mol/L" },
    { id: "va", label: "Volume d'acide prélevé", min: 10, max: 25, step: 1, value: 25, unit: "mL" },
    { id: "cb", label: "Concentration de la soude", min: 0.1, max: 0.2, step: 0.01, value: 0.1, unit: "mol/L" },
    { id: "ind", label: "Indicateur coloré", min: 0, max: INDICATORS.length - 1, step: 1, value: 2, options: INDICATORS.map((i) => `${i.name} (${i.lo}–${i.hi})`) },
    { id: "v", label: "Volume de soude versé", min: 0, max: VMAX, step: 0.1, value: 20, unit: "mL" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label } = ctx;
    const glass = mat(0xbfe3f2, { opacity: 0.18, rough: 0.1, double: true });
    glass.depthWrite = false; // le verre transparent ne doit pas cacher le liquide qu'il contient
    const cyl = (r: number, h: number) => new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(r, r, h, 24, 1, true)), glass);
    const tube = cyl(0.13, BH);
    tube.position.set(-2.4, BY + BH / 2, 0);
    const beaker = cyl(0.72, 1.5);
    beaker.position.set(-2.4, -2.2 + 0.75, 0);
    const base = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.72, 0.72, 0.04, 24)), glass);
    base.position.set(-2.4, -2.18, 0);
    const burLiq = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.1, 0.1, 1, 16)), mat(0xdfeaf2, { opacity: 0.8 }));
    const liqMat = mat(0xe6f1f8, { opacity: 0.85, rough: 0.2 });
    const liq = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.68, 0.68, 1, 24)), liqMat);
    const tap = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.34, 0.08, 0.1)), mat(COLORS.amber));
    tap.position.set(-2.4, BY + 0.1, 0);
    const stand = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.03, 0.03, BH + 1.3, 8)), mat(COLORS.slate, { metal: 0.7 }));
    stand.position.set(-3.5, BY + BH / 2 - 0.4, 0);
    group.add(tube, beaker, base, burLiq, liq, tap, stand);
    group.add(plotFrame(ctx, PX0, PY0, PX1, PY1, 6, 7));

    const curve = dynLine(ctx, 241, COLORS.teal);
    const eq = dynLine(ctx, 2, COLORS.amber, 0.8);
    const zoneLo = dynLine(ctx, 2, COLORS.slate, 0.5);
    const zoneHi = dynLine(ctx, 2, COLORS.slate, 0.5);
    const dot = sphere(ctx, 0.08, mat(COLORS.white, { emissive: COLORS.white }));
    group.add(curve.line, eq.line, zoneLo.line, zoneHi.line, dot);
    const tag = (t: string, x: number, y: number, h = 0.2) => {
      const s = label(t, h);
      s.position.set(x, y, 0.1);
      group.add(s);
    };
    tag("pH 14", PX0 - 0.42, PY1);
    tag("pH 7", PX0 - 0.42, py(7));
    tag("pH 0", PX0 - 0.42, PY0);
    tag("0 mL", PX0, PY0 - 0.2);
    tag("60 mL de soude", PX1 - 0.5, PY0 - 0.2);
    tag("burette", -2.4, BY + BH + 0.2);

    let t: Titration = { acid: 2, ca: 0.1, va: 25, cb: 0.1 };
    let ind = 2, v = 0;
    return {
      apply(vals: Values) {
        t = { acid: vals.acid, ca: vals.ca, va: vals.va, cb: vals.cb };
        ind = vals.ind;
        v = vals.v;
        curve.set(Array.from({ length: 241 }, (_, i) => [px((i / 240) * VMAX), py(pH(t, (i / 240) * VMAX))]));
        const ve = equivalence(t);
        eq.set([[px(Math.min(ve, VMAX)), PY0], [px(Math.min(ve, VMAX)), PY1]], 0.01);
        const I = INDICATORS[ind];
        zoneLo.set([[PX0, py(I.lo)], [PX1, py(I.lo)]], 0.01);
        zoneHi.set([[PX0, py(I.hi)], [PX1, py(I.hi)]], 0.01);
        const ph = pH(t, v);
        dot.position.set(px(v), py(ph), 0.02);
        const f = Math.max(0.001, 1 - v / VMAX);
        burLiq.scale.y = Math.max(0.001, (BH - 0.1) * f);
        burLiq.position.set(-2.4, BY + 0.05 + (burLiq.scale.y) / 2, 0);
        const fill = Math.min(1.35, 0.25 + ((t.va + v - 10) / 75) * 1.1);
        liq.scale.y = fill;
        liq.position.set(-2.4, -2.18 + 0.02 + fill / 2, 0);
        liqMat.color.setHex(indicatorColor(ind, ph));
      },
      readout() {
        const ph = pH(t, v);
        const I = INDICATORS[ind];
        const ve = equivalence(t);
        const mid = (I.lo + I.hi) / 2;
        const vir = volumeAt(t, mid, VMAX);
        const err = vir === null ? null : ((vir - ve) / ve) * 100;
        const jump = pH(t, ve * 1.01) - pH(t, ve * 0.99);
        const zone = ph < I.lo ? "teinte acide" : ph > I.hi ? "teinte basique" : "dans la zone de virage";
        return [
          { label: "pH de la solution", value: `${ph.toFixed(2)} (${zone})` },
          { label: "Volume équivalent théorique Ca·Va/Cb", value: `${ve.toFixed(2)} mL${ve > VMAX ? " — hors burette" : ""}`, warn: ve > VMAX },
          { label: "pH à l'équivalence", value: pH(t, ve).toFixed(2) },
          { label: "Saut de pH pour ±1 % du volume équivalent", value: `${jump.toFixed(2)} unité${jump >= 2 ? "s" : ""}`, warn: jump < 2 },
          { label: `Virage de l'indicateur (pH ${mid.toFixed(1)})`, value: vir === null ? "jamais avant 60 mL" : `${vir.toFixed(2)} mL`, warn: vir === null },
          { label: "Erreur sur le volume équivalent", value: err === null ? "—" : `${err >= 0 ? "+" : ""}${err.toFixed(1)} %${Math.abs(err) > 2 ? " — indicateur mal choisi" : ""}`, warn: err === null || Math.abs(err) > 2 },
        ];
      },
    };
  },
};
