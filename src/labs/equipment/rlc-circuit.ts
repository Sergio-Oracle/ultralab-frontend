import * as THREE from "three";
import { type BuildCtx, type Spec, type Values } from "../kit";
import { at, block, cyl, display, knob, lcdText, roundedBox, setKnob } from "../parts";
import { bandwidth, quality, resonance, response } from "../sim/rlc";

const BAND = ["#111111", "#7a3b12", "#d6362a", "#f08a1c", "#f2d21b", "#2f9e44", "#2f6fd1", "#7b3fb0", "#8d8d8d", "#f5f5f5"];
const fmtF = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(0)} Hz`);

export const rlcCircuit: Spec = {
  key: "rlc",
  name: "Circuit RLC série",
  lab: "physique",
  blurb: "Résistance, bobine et condensateur en série, alimentés par un générateur sinusoïdal. La courbe montre le courant selon la fréquence ; le point jaune est la fréquence du générateur.",
  experiment:
    "Amène le générateur sur la fréquence de résonance f₀ : le courant est maximal, le déphasage nul. Mesure la tension aux bornes du condensateur : elle dépasse celle du générateur (surtension). Diminue R : le pic se resserre (facteur de qualité Q).",
  size: [9.6, 3.4, 2.4],
  center: [-0.1, 1.5, 0],
  fit: 5.4,
  params: [
    { id: "R", label: "Résistance R", min: 10, max: 1000, step: 10, value: 100, unit: "Ω" },
    { id: "L", label: "Inductance L", min: 1, max: 100, step: 1, value: 10, unit: "mH" },
    { id: "C", label: "Capacité C", min: 10, max: 1000, step: 10, value: 100, unit: "nF" },
    { id: "f", label: "Fréquence du générateur", min: 100, max: 60000, step: 100, value: 3000, unit: "Hz" },
    { id: "V", label: "Tension du générateur", min: 1, max: 10, step: 1, value: 5, unit: "V" },
  ],
  build(ctx: BuildCtx) {
    const { group } = ctx;
    const grey = ctx.plastic(0xd9dee2, 0.45);
    const dark = ctx.plastic(0x1f262b, 0.5);

    // --- générateur de fonctions (à gauche) : afficheur de fréquence, deux boutons
    const GX = -3.7;
    const gen = roundedBox(ctx, 2.0, 1.0, 1.3, 0.1, grey);
    at(gen, GX, 0.5, 0);
    const genLcd = display(ctx, 1.1, 0.34, 256, "#b9c7a4");
    at(genLcd.mesh, GX - 0.32, 0.72, 0.653);
    const kf = knob(ctx, 0.2, 0.1);
    at(kf, GX + 0.55, 0.62, 0.62);
    const kv = knob(ctx, 0.12, 0.08);
    at(kv, GX + 0.55, 0.25, 0.62);
    const out = [0, 1].map((i) => at(cyl(ctx, 0.07, 0.07, 0.12, ctx.metal(i ? 0x8d979d : 0xd6362a, 0.3), 16), GX - 0.55 + i * 0.35, 0.22, 0.66));
    for (const o of out) o.rotation.x = Math.PI / 2;
    group.add(gen, genLcd.mesh, kf, kv, ...out);

    // --- platine d'essai blanche avec ses rangées de trous
    const bbTex = ctx.canvas(512, 256, (g) => {
      g.fillStyle = "#eceff1";
      g.fillRect(0, 0, 512, 256);
      g.fillStyle = "#9aa5ab";
      for (let i = 0; i < 60; i++) for (const y of [34, 52, 70, 90, 166, 186, 204, 222]) g.fillRect(14 + i * 8, y, 4, 4);
      g.fillStyle = "#c9d3d9";
      g.fillRect(0, 118, 512, 20);
    });
    const bb = block(ctx, 3.6, 0.16, 1.5, grey);
    at(bb, -0.3, 0.08, 0);
    const bbTop = new THREE.Mesh(ctx.track(new THREE.PlaneGeometry(3.6, 1.5)), ctx.track(new THREE.MeshBasicMaterial({ map: bbTex, toneMapped: false })));
    bbTop.rotation.x = -Math.PI / 2;
    at(bbTop, -0.3, 0.165, 0);
    group.add(bb, bbTop);

    // résistance : corps beige et trois anneaux de couleur qui suivent la valeur
    const resistor = new THREE.Group();
    const rBody = cyl(ctx, 0.14, 0.14, 0.9, ctx.plastic(0xd8c39a, 0.7));
    rBody.rotation.z = Math.PI / 2;
    const bandMats = [0, 1, 2].map(() => ctx.plastic(0x111111, 0.6));
    const bands = bandMats.map((m, i) => {
      const b = cyl(ctx, 0.152, 0.152, 0.07, m);
      b.rotation.z = Math.PI / 2;
      b.position.x = -0.26 + i * 0.2;
      return b;
    });
    const leadM = ctx.metal(0xc9d1d6, 0.25);
    const leads = [-1, 1].map((s) => at(cyl(ctx, 0.02, 0.02, 0.5, leadM, 8), s * 0.62, 0, 0));
    for (const l of leads) l.rotation.z = Math.PI / 2;
    resistor.add(rBody, ...bands, ...leads);
    resistor.position.set(-1.5, 0.34, 0.1);
    group.add(resistor);

    // bobine : fil de cuivre émaillé enroulé sur un mandrin ; elle s'allonge avec L
    const coil = new THREE.Group();
    const helix = new THREE.CatmullRomCurve3(Array.from({ length: 121 }, (_, i) => new THREE.Vector3((i / 120 - 0.5) * 1.2, 0.3 * Math.cos(i * 0.52), 0.3 * Math.sin(i * 0.52))));
    coil.add(new THREE.Mesh(ctx.track(new THREE.TubeGeometry(helix, 240, 0.045, 8)), ctx.metal(0xc9824a, 0.3)));
    const core = cyl(ctx, 0.24, 0.24, 1.2, ctx.plastic(0x2c3a44, 0.6), 20);
    core.rotation.z = Math.PI / 2;
    coil.add(core);
    coil.position.set(-0.2, 0.52, 0.1);
    group.add(coil);

    // condensateur chimique bleu : plus haut quand C grandit
    const cap = new THREE.Group();
    cap.add(cyl(ctx, 0.2, 0.2, 0.7, ctx.plastic(0x1f5fa8, 0.45), 24), at(cyl(ctx, 0.2, 0.2, 0.02, ctx.metal(0xb4bcc2, 0.3), 24), 0, 0.351, 0));
    const stripe = block(ctx, 0.05, 0.6, 0.02, ctx.plastic(0xf2f4f5, 0.5));
    stripe.position.set(0, 0, 0.202);
    cap.add(stripe);
    cap.position.set(1.0, 0.51, 0.1);
    group.add(cap);

    // fils de liaison
    const wire = (pts: [number, number, number][], color: number) => group.add(new THREE.Mesh(ctx.track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.2), 40, 0.028, 8)), ctx.plastic(color, 0.5)));
    wire([[GX + 0.9, 0.2, 0.66], [-2.4, 0.5, 0.6], [-1.9, 0.38, 0.3]], 0xd6362a);
    wire([[-1.1, 0.34, 0.1], [-0.9, 0.7, 0.3], [-0.6, 0.55, 0.1]], 0xf2d21b);
    wire([[0.3, 0.55, 0.1], [0.45, 0.9, 0.2], [0.85, 0.5, 0.1]], 0x2f9e44);
    wire([[1.2, 0.3, 0.1], [1.45, 0.35, -0.45], [-2.4, 0.35, -0.5], [GX + 1.0, 0.3, -0.1]], 0x111111);

    // --- oscilloscope (à droite) : deux voies, quadrillage, boutons
    const SX = 3.4;
    const scope = roundedBox(ctx, 3.0, 2.4, 1.6, 0.12, ctx.plastic(0xc9d0d5, 0.5));
    at(scope, SX, 1.2, 0);
    const bezel = block(ctx, 2.2, 1.7, 0.04, dark);
    at(bezel, SX - 0.25, 1.45, 0.8);
    const scr = display(ctx, 2.0, 1.5, 640, "#06140f");
    at(scr.mesh, SX - 0.25, 1.45, 0.825);
    const sk = [0, 1, 2].map((i) => at(knob(ctx, 0.11, 0.08), SX + 0.95, 1.95 - i * 0.5, 0.78));
    const bnc = [0, 1].map((i) => at(cyl(ctx, 0.07, 0.07, 0.1, ctx.metal(0x8d979d, 0.3), 14), SX + 0.55 + i * 0.4, 0.28, 0.8));
    for (const c of bnc) c.rotation.x = Math.PI / 2;
    group.add(scope, bezel, scr.mesh, ...sk, ...bnc);

    // --- écran de la réponse en fréquence, sur pied, derrière la platine
    const bode = display(ctx, 3.0, 1.35, 768, "#0b1822");
    const bodeFrame = block(ctx, 3.2, 1.55, 0.1, dark);
    at(bodeFrame, -0.3, 2.35, -0.7);
    at(bode.mesh, -0.3, 2.35, -0.645);
    group.add(bodeFrame, bode.mesh, at(block(ctx, 0.3, 1.0, 0.1, ctx.metal(0x9aa5ab, 0.4)), -0.3, 1.15, -0.72), at(block(ctx, 1.6, 0.06, 0.8, ctx.metal(0x9aa5ab, 0.4)), -0.3, 0.03, -0.7));

    let R = 100, L = 0.01, C = 1e-7, f = 3000, V = 5, t = 0, sinceDraw = 1;
    const drawScope = () => {
      const r = response({ R, L, C }, f, V);
      scr.draw((g, W, H) => {
        g.strokeStyle = "rgba(120, 220, 170, .22)";
        g.lineWidth = 1;
        for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo((i * W) / 8, 0); g.lineTo((i * W) / 8, H); g.stroke(); }
        for (let j = 0; j <= 6; j++) { g.beginPath(); g.moveTo(0, (j * H) / 6); g.lineTo(W, (j * H) / 6); g.stroke(); }
        const amp = H / 2 / 11; // 11 V en plein écran
        const trace = (color: string, a: number, ph: number) => {
          g.strokeStyle = color;
          g.lineWidth = 3;
          g.beginPath();
          for (let x = 0; x <= W; x += 3) {
            const tt = (x / W) * 3 / f; // trois périodes à l'écran
            const y = H / 2 - Math.sin(2 * Math.PI * f * tt - ph + t * 0.004) * a * amp;
            x ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.stroke();
        };
        trace("#fab40e", V, 0);
        trace("#4be0c7", r.i * R, r.phase);
        g.fillStyle = "#9fe9c4";
        g.font = "600 17px ui-monospace, monospace";
        g.textAlign = "left";
        g.fillText("CH1 générateur", 10, 22);
        g.fillStyle = "#4be0c7";
        g.fillText("CH2 tension sur R", 10, 42);
        g.fillStyle = "#9fe9c4";
        g.textAlign = "right";
        g.fillText(`${fmtF(f)} · ${V} V`, W - 10, 22);
      });
    };
    const fx = (ff: number, W: number) => 70 + ((Math.log10(Math.min(1e5, Math.max(100, ff))) - 2) / 3) * (W - 90);
    const drawBode = () => {
      const c = { R, L, C };
      const f0 = resonance(c);
      const g0 = response(c, f, V).gain;
      bode.draw((g, W, H) => {
        const y = (gain: number) => H - 50 - Math.min(1, Math.max(0, gain)) * (H - 90);
        g.strokeStyle = "#2c4a5e";
        g.fillStyle = "#8fa5b6";
        g.font = "600 19px system-ui, sans-serif";
        g.textAlign = "center";
        for (const [ff, tx] of [[100, "100 Hz"], [1000, "1 kHz"], [10000, "10 kHz"], [100000, "100 kHz"]] as const) {
          g.beginPath(); g.moveTo(fx(ff, W), 40); g.lineTo(fx(ff, W), H - 50); g.stroke();
          g.fillText(tx, fx(ff, W), H - 22);
        }
        g.textAlign = "left";
        g.fillText("courant relatif  I·R / V", 14, 26);
        g.strokeStyle = "#17b3a3";
        g.lineWidth = 3;
        g.beginPath();
        for (let i = 0; i <= 180; i++) {
          const ff = Math.pow(10, 2 + (i / 180) * 3);
          const px = fx(ff, W), py = y(response(c, ff, 1).gain);
          i ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.stroke();
        g.strokeStyle = "#8aa4b8";
        g.setLineDash([6, 6]);
        g.beginPath(); g.moveTo(fx(f0, W), 40); g.lineTo(fx(f0, W), H - 50); g.stroke();
        g.setLineDash([]);
        g.fillStyle = "#fab40e";
        g.beginPath(); g.arc(fx(f, W), y(g0), 9, 0, 7); g.fill();
      });
    };
    const drawGen = () => genLcd.draw((g, W, H) => lcdText(g, W, H, (f / 1000).toFixed(2), "kHz", `${V.toFixed(0)} V crête`));
    const track = (p: [number, number, number]) => () => [new THREE.Vector3(...p), new THREE.Vector3(p[0] + 1, p[1], p[2])] as [THREE.Vector3, THREE.Vector3];
    return {
      handles: [
        { id: "R", label: "Résistance : glisse pour changer de résistance", parts: [resistor], param: "R", track: track([-1.5, 0.34, 0.1]), reach: 0.9 },
        { id: "L", label: "Bobine : glisse pour changer l'inductance", parts: [coil], param: "L", track: track([-0.2, 0.52, 0.1]), reach: 0.9 },
        { id: "C", label: "Condensateur : glisse pour changer la capacité", parts: [cap], param: "C", track: track([1.0, 0.51, 0.1]), reach: 0.9 },
        { id: "f", label: "Générateur : tourne le grand bouton pour régler la fréquence", parts: [kf], param: "f", track: track([GX + 0.55, 0.62, 0.62]), reach: 1.1 },
        { id: "V", label: "Générateur : tourne le petit bouton pour régler la tension", parts: [kv], param: "V", track: track([GX + 0.55, 0.25, 0.62]), reach: 0.7 },
      ],
      apply(v: Values) {
        R = v.R;
        L = v.L * 1e-3;
        C = v.C * 1e-9;
        f = v.f;
        V = v.V;
        // anneaux de couleur : deux chiffres significatifs et multiplicateur
        const e = Math.floor(Math.log10(R)) - 1;
        const m = Math.round(R / Math.pow(10, e));
        const d1 = Math.floor(m / 10), d2 = m % 10;
        for (const [i, d] of [[0, d1], [1, d2], [2, e]] as const) (bandMats[i].color as THREE.Color).set(BAND[Math.max(0, Math.min(9, d))]);
        coil.scale.set(0.6 + (v.L / 100) * 0.8, 1, 1);
        cap.scale.y = 0.65 + (Math.log10(v.C / 10) / 2) * 0.9;
        cap.position.y = 0.17 + 0.35 * cap.scale.y;
        setKnob(kf, (v.f - 100) / 59900);
        setKnob(kv, (v.V - 1) / 9);
        drawGen();
        drawBode();
        drawScope();
      },
      tick(dt) {
        t += dt * 1000;
        sinceDraw += dt;
        if (sinceDraw > 0.12) {
          sinceDraw = 0;
          drawScope();
        }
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
