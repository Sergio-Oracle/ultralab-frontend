import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine, plotFrame, segments, sphere } from "../plot";
import { bandwidth, quality, resonance, response } from "../sim/rlc";

const X0 = -3, X1 = 3, Y0 = 0.25, Y1 = 2.05;
const fx = (f: number) => X0 + ((Math.log10(Math.min(1e5, Math.max(100, f))) - 2) / 3) * (X1 - X0);
const fy = (gain: number) => Y0 + Math.min(1, Math.max(0, gain)) * (Y1 - Y0);
const fmtF = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(0)} Hz`);

export const rlcCircuit: Spec = {
  key: "rlc",
  name: "Circuit RLC série",
  lab: "physique",
  blurb: "Résistance, bobine et condensateur en série, alimentés par un générateur sinusoïdal. La courbe montre le courant selon la fréquence ; le point jaune est la fréquence du générateur.",
  experiment:
    "Amène le générateur sur la fréquence de résonance f₀ : le courant est maximal, le déphasage nul. Mesure la tension aux bornes du condensateur : elle dépasse celle du générateur (surtension). Diminue R : le pic se resserre (facteur de qualité Q).",
  size: [6.4, 4.4, 0.6],
  center: [0, 0.3, 0],
  fit: 3.2,
  params: [
    { id: "R", label: "Résistance R", min: 10, max: 1000, step: 10, value: 100, unit: "Ω" },
    { id: "L", label: "Inductance L", min: 1, max: 100, step: 1, value: 10, unit: "mH" },
    { id: "C", label: "Capacité C", min: 10, max: 1000, step: 10, value: 100, unit: "nF" },
    { id: "f", label: "Fréquence du générateur", min: 100, max: 60000, step: 100, value: 3000, unit: "Hz" },
    { id: "V", label: "Tension du générateur", min: 1, max: 10, step: 1, value: 5, unit: "V" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label } = ctx;
    const board = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(6.4, 4.4, 0.1)), mat(COLORS.dark, { metal: 0.4 }));
    board.position.set(0, 0.3, -0.12);
    group.add(board);

    // composants sur la rangée du bas
    const y = -1.3;
    const body = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.15, 0.15, 0.9, 16)), mat(0xd9c39a, { rough: 0.8 }));
    body.rotation.z = Math.PI / 2;
    body.position.set(-2.0, y, 0);
    group.add(body);
    for (const [dx, c] of [[-0.25, 0xb5521b], [0, 0x111111], [0.25, 0xb5521b]] as const) {
      const band = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 16)), mat(c));
      band.rotation.z = Math.PI / 2;
      band.position.set(-2.0 + dx, y, 0);
      group.add(band);
    }
    const helix = new THREE.CatmullRomCurve3(Array.from({ length: 61 }, (_, i) => new THREE.Vector3(-0.8 + (i / 60) * 1.6, y + 0.28 * Math.cos(i * 0.52), 0.28 * Math.sin(i * 0.52))));
    group.add(new THREE.Mesh(ctx.track(new THREE.TubeGeometry(helix, 120, 0.04, 8)), mat(0xc9824a, { metal: 0.7, rough: 0.35 })));
    for (const dx of [-0.07, 0.07]) {
      const plate = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.05, 0.7, 0.55)), mat(COLORS.slate, { metal: 0.8 }));
      plate.position.set(1.85 + dx, y, 0);
      group.add(plate);
    }
    const src = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.28, 0.035, 8, 28)), mat(COLORS.teal, { emissive: 0x0b4a44 }));
    src.position.set(-3.0 + 0.2, y, 0);
    group.add(src);
    group.add(
      segments(ctx, [[-2.5, y, -2.45, y], [-1.55, y, -0.8, y], [0.8, y, 1.78, y], [1.92, y, 2.7, y], [2.7, y, 2.7, -1.95], [2.7, -1.95, -2.72, -1.95], [-2.72, -1.95, -2.72, y - 0.0], [-2.72, y, -2.5, y]], 0xb8c7d3, 1),
    );
    const tag = (t: string, x: number, h: number, yy: number) => {
      const s = label(t, h);
      s.position.set(x, yy, 0.1);
      group.add(s);
    };
    tag("R", -2.0, 0.34, y + 0.5);
    tag("L", 0, 0.34, y + 0.6);
    tag("C", 1.85, 0.34, y + 0.6);
    tag("~", -2.8, 0.36, y + 0.5);

    // courbe de réponse
    group.add(plotFrame(ctx, X0, Y0, X1, Y1, 3, 4));
    const curve = dynLine(ctx, 181, COLORS.teal);
    const f0Line = dynLine(ctx, 2, COLORS.slate, 0.7);
    const drop = dynLine(ctx, 2, COLORS.amber, 0.7);
    const dot = sphere(ctx, 0.075, mat(COLORS.amber, { emissive: COLORS.amber }));
    group.add(curve.line, f0Line.line, drop.line, dot);
    for (const [f, t] of [[100, "100 Hz"], [1000, "1 kHz"], [10000, "10 kHz"], [100000, "100 kHz"]] as const) tag(t, fx(f), 0.2, Y0 - 0.17);
    tag("courant relatif  I·R / V", -1.9, 0.22, Y1 + 0.2);

    let R = 100, L = 0.01, C = 1e-7, f = 3000, V = 5;
    return {
      apply(v: Values) {
        R = v.R;
        L = v.L * 1e-3;
        C = v.C * 1e-9;
        f = v.f;
        V = v.V;
        const c = { R, L, C };
        curve.set(Array.from({ length: 181 }, (_, i) => {
          const ff = Math.pow(10, 2 + (i / 180) * 3);
          return [fx(ff), fy(response(c, ff, 1).gain)];
        }));
        const f0 = resonance(c);
        f0Line.set([[fx(f0), Y0], [fx(f0), Y1]], 0.01);
        const g = response(c, f, V).gain;
        dot.position.set(fx(f), fy(g), 0.02);
        drop.set([[fx(f), Y0], [fx(f), fy(g)]], 0.01);
      },
      readout() {
        const c = { R, L, C };
        const f0 = resonance(c);
        const r = response(c, f, V);
        const nearRes = Math.abs(f - f0) <= bandwidth(c) / 2;
        return [
          { label: "Fréquence de résonance f₀ = 1/(2π√LC)", value: fmtF(f0) },
          { label: "Facteur de qualité Q", value: quality(c).toFixed(2) },
          { label: "Bande passante à −3 dB", value: fmtF(bandwidth(c)) },
          { label: `Impédance |Z| à ${fmtF(f)}`, value: `${r.z.toFixed(1)} Ω` },
          { label: "Déphasage tension/courant", value: `${((r.phase * 180) / Math.PI).toFixed(1)}° (${r.phase < -0.01 ? "capacitif" : r.phase > 0.01 ? "inductif" : "résistif"})` },
          { label: "Courant (amplitude)", value: `${(r.i * 1000).toFixed(2)} mA`, warn: nearRes },
          { label: "Tension aux bornes de C", value: `${r.vC.toFixed(2)} V (${(r.vC / V).toFixed(2)} × le générateur)`, warn: r.vC > V * 1.5 },
          { label: "Tension aux bornes de L", value: `${r.vL.toFixed(2)} V` },
        ];
      },
    };
  },
};
