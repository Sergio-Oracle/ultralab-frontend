import * as THREE from "three";
import { bench, fmt, plot, title, txt } from "../bench";
import { at, cyl, roundedBox } from "../parts";
import { simulatePid } from "../sim/pid";
import { criticalT, idealP, R as RGAS, vdwP } from "../sim/gas";
import { fringe, intensity, wavelengthRgb } from "../sim/young";
import { conc, daniell, F as FARADAY, halfLife } from "../sim/chem";
import { velocity, type Inhibition } from "../sim/chem";
import { cross, drift, hardyWeinberg, phenotypes, rng } from "../sim/genetics";
import { deltaV, fly, G0, type Flight, type Stage } from "../sim/rocket";
import { ageFromFraction, ageUncertainty, fractionLeft, HALF_LIFE } from "../sim/carbon";

const COL = { a: "#4fc3f7", b: "#ffb74d", c: "#81c784", d: "#ef9a9a", dim: "#8fb3c8" };

/* ------------------------------------------------------------------ moteur + PID */
interface PidState { run: ReturnType<typeof simulatePid>; reveal: number }
export const motorPid = bench<PidState>({
  key: "moteur-pid",
  name: "Banc d'asservissement : moteur à régulateur PID",
  lab: "robotique",
  blurb: "La vitesse d'un moteur à courant continu est régulée par un correcteur proportionnel, intégral et dérivé. Le moteur est modélisé par deux retards (mécanique et électrique) ; une charge brutale est appliquée à 2 s.",
  experiment: "Avec le seul terme proportionnel, observe l'erreur qui reste. Ajoute l'intégrale : l'erreur disparaît mais la vitesse dépasse. Monte trop le gain : le moteur oscille. Ajoute un peu de dérivée pour amortir. Regarde enfin comment la charge à 2 s est rattrapée.",
  params: [
    { id: "kp", label: "Gain proportionnel", min: 0, max: 20, step: 0.5, value: 4 },
    { id: "ki", label: "Gain intégral", min: 0, max: 40, step: 1, value: 8 },
    { id: "kd", label: "Gain dérivé", min: 0, max: 1, step: 0.02, value: 0.06 },
    { id: "load", label: "Charge appliquée à 2 s", min: 0, max: 60, step: 1, value: 30, unit: "%" },
  ],
  short: { kp: "P", ki: "I", kd: "D", load: "Charge" },
  init: () => ({ run: simulatePid({ kp: 4, ki: 8, kd: 0.06, tau1: 0.3, tau2: 0.1, setpoint: 100, loadAt: 2, load: 30 }), reveal: 0 }),
  update(s, v) {
    s.run = simulatePid({ kp: v.kp, ki: v.ki, kd: v.kd, tau1: 0.3, tau2: 0.1, setpoint: 100, loadAt: 2, load: v.load });
    s.reveal = 0;
  },
  step(s, dt) {
    if (s.reveal >= 1) return false;
    s.reveal = Math.min(1, s.reveal + dt / 2.5);
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, "Vitesse du moteur (consigne 100)");
    const p = plot(g, { x: W * 0.09, y: H * 0.13, w: W * 0.87, h: H * 0.7 }, [0, 4], [0, 150], { xLabel: "temps (s)", yLabel: "vitesse", nx: 8, ny: 5 });
    const n = Math.max(2, Math.floor(s.run.t.length * s.reveal));
    g.setLineDash([8, 8]);
    p.line([0, 4], [100, 100], COL.dim, 2);
    g.setLineDash([]);
    p.line([2, 2], [0, 150], "#455a64", 2);
    p.line(s.run.t.slice(0, n), s.run.u.slice(0, n).map((u) => u * 0.6), "#546e7a", 2);
    p.line(s.run.t.slice(0, n), s.run.y.slice(0, n), COL.b, 4);
    txt(g, H, "commande (échelle réduite)", W * 0.55, H * 0.2, 0.04, "#78909c");
    txt(g, H, "charge", W * 0.575, H * 0.8, 0.04, "#78909c");
  },
  readout: (s) => [
    { label: "Dépassement", value: `${fmt(s.run.overshoot, 3)} %`, warn: s.run.overshoot > 25 },
    { label: "Temps de montée", value: s.run.rise === null ? "—" : `${fmt(s.run.rise * 1000, 3)} ms` },
    { label: "Stabilisation (±2 %)", value: s.run.settle === null ? "pas stable" : `${fmt(s.run.settle, 3)} s`, warn: s.run.settle === null },
    { label: "Erreur avant la charge", value: `${fmt(s.run.steadyError, 3)}`, warn: Math.abs(s.run.steadyError) > 5 },
  ],
});

/* ------------------------------------------------------------------ piston + gaz */
interface GasState { piston?: THREE.Object3D; gas?: THREE.Mesh }
const V_MAX = 3;
export const gasPiston = bench<GasState>({
  key: "piston-gaz",
  name: "Cylindre à piston : gaz parfait et gaz réel",
  lab: "physique",
  blurb: "Du dioxyde de carbone est comprimé dans un cylindre. La pression suit la loi des gaz parfaits, ou celle de van der Waals qui tient compte de la taille des molécules et de leurs attractions. Sous 31 °C, le gaz réel se liquéfie.",
  experiment: "Comprime lentement à 300 K, en gaz parfait puis en gaz de van der Waals : à quel volume les courbes se séparent-elles ? Refroidis sous 304 K (température critique) : la courbe réelle présente un palier de liquéfaction. Double la quantité de gaz : que devient la pression ?",
  params: [
    { id: "model", label: "Modèle de gaz", min: 0, max: 1, step: 1, value: 1, options: ["Gaz parfait", "Gaz de van der Waals"] },
    { id: "T", label: "Température", min: 200, max: 500, step: 5, value: 280, unit: "K" },
    { id: "V", label: "Volume du cylindre", min: 0.08, max: 3, step: 0.02, value: 1, unit: "L" },
    { id: "n", label: "Quantité de gaz", min: 0.5, max: 3, step: 0.5, value: 1, unit: "mol" },
  ],
  short: { model: "Modèle", T: "Temp.", V: "Volume", n: "Gaz" },
  init: () => ({}),
  update() {},
  prop(ctx, group) {
    const body = cyl(ctx, 0.62, 0.62, 2.6, ctx.glass(0.22, 0xcfe3ee), 36);
    at(body, 4.2, 1.9, 0.2);
    const base = at(roundedBox(ctx, 1.8, 0.3, 1.6, 0.08, ctx.metal(0x8a959c, 0.4)), 4.2, 0.45, 0.2);
    const gas = cyl(ctx, 0.58, 0.58, 1, ctx.liquid(0xffb74d, 0.45), 32);
    const piston = new THREE.Group();
    piston.add(cyl(ctx, 0.6, 0.6, 0.16, ctx.metal(0xb0b8bd, 0.3), 32), at(cyl(ctx, 0.08, 0.08, 1.4, ctx.metal(0xb0b8bd, 0.3), 12), 0, 0.7, 0));
    group.add(body, base, gas, piston);
    return {
      update(_s, v) {
        const h = 2.4 * (v.V / V_MAX);
        gas.scale.y = Math.max(0.02, h);
        gas.position.set(4.2, 0.6 + h / 2, 0.2);
        piston.position.set(4.2, 0.6 + h + 0.08, 0.2);
      },
    };
  },
  draw(_s, g, W, H, v) {
    const n = v.n;
    const T = v.T;
    const Vl = v.V;
    const pOf = (V: number, T2: number, real: boolean) => (real ? vdwP(n, V / 1000, T2) : idealP(n, V / 1000, T2)) / 1e5; // bar
    title(g, W, H, `Isothermes à ${T} K${T < criticalT() ? " (sous la température critique)" : ""}`);
    const p = plot(g, { x: W * 0.1, y: H * 0.13, w: W * 0.86, h: H * 0.7 }, [0, V_MAX], [0, 200], { xLabel: "volume (L)", yLabel: "pression (bar)", nx: 6, ny: 4 });
    const xs: number[] = [];
    for (let i = 0; i <= 160; i++) xs.push(0.06 + (V_MAX - 0.06) * (i / 160));
    p.line(xs, xs.map((x) => pOf(x, T, false)), COL.a, 3);
    p.line(xs, xs.map((x) => (Number.isFinite(pOf(x, T, true)) ? pOf(x, T, true) : 1e6)), COL.b, 3);
    p.line(xs, xs.map((x) => pOf(x, criticalT(), true)), "#546e7a", 2);
    txt(g, H, "gaz parfait", W * 0.63, H * 0.22, 0.045, COL.a, "left", 700);
    txt(g, H, "van der Waals", W * 0.63, H * 0.28, 0.045, COL.b, "left", 700);
    txt(g, H, "isotherme critique", W * 0.63, H * 0.34, 0.04, "#78909c");
    const pt = pOf(Vl, T, v.model === 1);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(p.px(Vl), p.py(pt), H * 0.018, 0, Math.PI * 2);
    g.fill();
  },
  readout(_s, v) {
    const pi = idealP(v.n, v.V / 1000, v.T) / 1e5;
    const pr = vdwP(v.n, v.V / 1000, v.T) / 1e5;
    const p = v.model === 1 ? pr : pi;
    return [
      { label: "Pression", value: Number.isFinite(p) ? `${fmt(p, 3)} bar` : "volume impossible", warn: !Number.isFinite(p) },
      { label: "Écart gaz parfait / réel", value: Number.isFinite(pr) ? `${fmt(((pr - pi) / pi) * 100, 3)} %` : "—" },
      { label: "Température critique du CO₂", value: `${fmt(criticalT() - 273.15, 3)} °C` },
      { label: "Liquéfaction possible", value: v.T < criticalT() ? "oui (courbe à palier)" : "non (fluide supercritique)" },
    ];
  },
});
void RGAS;

/* ------------------------------------------------------------------ fentes d'Young */
export const youngSlits = bench<{ v: Record<string, number> }>({
  key: "fentes-young",
  name: "Interféromètre : fentes d'Young",
  lab: "physique",
  blurb: "Un laser éclaire deux fentes fines. Sur l'écran, des franges alternativement brillantes et sombres se dessinent : l'interfrange vaut λ·D/d. La largeur de chaque fente module l'intensité de toutes les franges.",
  experiment: "Passe du rouge au bleu : les franges se resserrent. Écarte les fentes : elles aussi. Élargis chaque fente : l'enveloppe se rétrécit et moins de franges sont visibles. Mesure l'interfrange et vérifie λ·D/d.",
  params: [
    { id: "lam", label: "Longueur d'onde", min: 400, max: 700, step: 10, value: 600, unit: "nm" },
    { id: "d", label: "Distance entre les fentes", min: 0.1, max: 1, step: 0.05, value: 0.5, unit: "mm" },
    { id: "a", label: "Largeur d'une fente", min: 10, max: 200, step: 5, value: 40, unit: "µm" },
    { id: "D", label: "Distance à l'écran", min: 0.5, max: 4, step: 0.1, value: 2, unit: "m" },
  ],
  short: { lam: "Couleur", d: "Écart", a: "Largeur", D: "Écran" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const lam = v.lam * 1e-9, d = v.d * 1e-3, a = v.a * 1e-6, D = v.D;
    const span = 0.012; // ±12 mm sur l'écran
    const [r, gr, b] = wavelengthRgb(v.lam);
    title(g, W, H, "Figure sur l'écran");
    const x0 = W * 0.07, w = W * 0.86, y0 = H * 0.12, hStrip = H * 0.28;
    g.fillStyle = "#000";
    g.fillRect(x0, y0, w, hStrip);
    const cols = 400;
    const ys: number[] = [];
    for (let i = 0; i < cols; i++) {
      const y = -span + (2 * span * i) / (cols - 1);
      const I = intensity(y, lam, a, d, D);
      ys.push(I);
      g.fillStyle = `rgb(${Math.round(255 * r * I)},${Math.round(255 * gr * I)},${Math.round(255 * b * I)})`;
      g.fillRect(x0 + (w * i) / cols, y0, w / cols + 1, hStrip);
    }
    const p = plot(g, { x: x0, y: H * 0.5, w, h: H * 0.34 }, [-span * 1000, span * 1000], [0, 1], { xLabel: "position sur l'écran (mm)", yLabel: "intensité", nx: 8, ny: 2 });
    p.line(Array.from({ length: cols }, (_, i) => -span * 1000 + (2 * span * 1000 * i) / (cols - 1)), ys, `rgb(${Math.round(80 + 175 * r)},${Math.round(80 + 175 * gr)},${Math.round(80 + 175 * b)})`, 3);
    const i = fringe(lam, d, D) * 1000;
    g.strokeStyle = "#fff";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(p.px(0), H * 0.9);
    g.lineTo(p.px(i), H * 0.9);
    g.stroke();
    txt(g, H, `interfrange ${fmt(i, 3)} mm`, p.px(i / 2), H * 0.96, 0.045, "#fff", "center", 700);
  },
  readout: (_s, v) => {
    const i = fringe(v.lam * 1e-9, v.d * 1e-3, v.D) * 1000;
    const n = Math.floor((2 * (v.d * 1e-3)) / (v.a * 1e-6));
    return [
      { label: "Interfrange λ·D/d", value: `${fmt(i, 3)} mm` },
      { label: "Franges brillantes dans l'enveloppe", value: `${n % 2 ? n : n - 1}` },
      { label: "Largeur de la tache centrale", value: `${fmt(((2 * v.lam * 1e-9 * v.D) / (v.a * 1e-6)) * 1000, 3)} mm` },
    ];
  },
});

/* ------------------------------------------------------------------ cinétique */
export const kinetics = bench<{ v: Record<string, number> }>({
  key: "cinetique-arrhenius",
  name: "Réacteur : vitesse de réaction et température",
  lab: "chimie",
  blurb: "Un réactif se transforme dans un bain thermostaté. La constante de vitesse suit la loi d'Arrhenius : elle double environ tous les 10 °C pour une énergie d'activation de 50 kJ/mol. L'ordre de la réaction change la forme de la décroissance.",
  experiment: "Trace la décroissance à 300 K, puis à 310 K : mesure le temps de demi-réaction. Compare une réaction d'ordre 1 (demi-vie constante) et d'ordre 2 (demi-vie qui s'allonge). Augmente l'énergie d'activation : la réaction devient-elle plus sensible à la température ?",
  params: [
    { id: "T", label: "Température du bain", min: 280, max: 360, step: 2, value: 310, unit: "K" },
    { id: "Ea", label: "Énergie d'activation", min: 20, max: 100, step: 5, value: 50, unit: "kJ/mol" },
    { id: "order", label: "Ordre de la réaction", min: 0, max: 1, step: 1, value: 0, options: ["Ordre 1", "Ordre 2"] },
    { id: "c0", label: "Concentration initiale", min: 0.5, max: 2, step: 0.1, value: 1, unit: "mol/L" },
  ],
  short: { T: "Temp.", Ea: "Ea", order: "Ordre", c0: "c₀" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const k = kOf(v);
    const ord = (v.order + 1) as 1 | 2;
    title(g, W, H, "Concentration du réactif");
    const p = plot(g, { x: W * 0.09, y: H * 0.13, w: W * 0.87, h: H * 0.7 }, [0, 120], [0, 2], { xLabel: "temps (s)", yLabel: "mol/L", nx: 6, ny: 4 });
    const ts = Array.from({ length: 121 }, (_, i) => i);
    for (const [dT, color] of [[-10, "#546e7a"], [10, "#546e7a"]] as const) p.line(ts, ts.map((t) => conc(v.c0, kOf({ ...v, T: v.T + dT }), t, ord)), color, 2);
    p.line(ts, ts.map((t) => conc(v.c0, k, t, ord)), COL.b, 4);
    txt(g, H, `${v.T + 10} K`, W * 0.2, H * 0.3, 0.04, "#78909c");
    txt(g, H, `${v.T - 10} K`, W * 0.7, H * 0.28, 0.04, "#78909c");
    txt(g, H, `${v.T} K`, W * 0.4, H * 0.5, 0.045, COL.b, "left", 700);
    const th = halfLife(v.c0, k, ord);
    if (th < 120) {
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(p.px(th), p.py(v.c0 / 2), H * 0.015, 0, Math.PI * 2);
      g.fill();
    }
  },
  readout: (_s, v) => {
    const k = kOf(v);
    const ord = (v.order + 1) as 1 | 2;
    return [
      { label: "Constante de vitesse k", value: `${fmt(k, 3)} ${ord === 1 ? "s⁻¹" : "L/(mol·s)"}` },
      { label: "Temps de demi-réaction", value: `${fmt(halfLife(v.c0, k, ord), 3)} s` },
      { label: "Effet de +10 K", value: `× ${fmt(kOf({ ...v, T: v.T + 10 }) / k, 3)}` },
    ];
  },
});
/** k(300 K) = 0,05 pour toute énergie d'activation : seule la sensibilité à T change. */
function kOf(v: Record<string, number>) {
  return 0.05 * Math.exp((-v.Ea * 1000 / RGAS) * (1 / v.T - 1 / 300));
}

/* ------------------------------------------------------------------ pile Daniell */
interface CellState { zn: number; cu: number; on: boolean; t: number; hist: number[]; base: { zn: number; cu: number; T: number } }
const ACCEL = 1500;
export const daniellCell = bench<CellState>({
  key: "pile-daniell",
  name: "Pile Daniell zinc-cuivre",
  lab: "chimie",
  blurb: "Deux compartiments (zinc dans le sulfate de zinc, cuivre dans le sulfate de cuivre) reliés par un pont salin forment une pile de 1,10 V. La tension suit la loi de Nernst et s'effondre quand les concentrations s'équilibrent.",
  experiment: "Mesure la tension à concentrations égales. Dilue le sulfate de cuivre : la tension baisse. Branche la résistance : le temps est accéléré 1 500 fois, observe l'usure de la pile et la tension qui chute. Chauffe la pile : que change la température ?",
  params: [
    { id: "zn", label: "Concentration en Zn²⁺", min: 0.01, max: 2, step: 0.01, value: 1, unit: "mol/L" },
    { id: "cu", label: "Concentration en Cu²⁺", min: 0.01, max: 2, step: 0.01, value: 1, unit: "mol/L" },
    { id: "T", label: "Température", min: 275, max: 350, step: 5, value: 298, unit: "K" },
    { id: "go", label: "Brancher la résistance de 10 Ω", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { zn: "Zn²⁺", cu: "Cu²⁺", T: "Temp.", go: "Charge" },
  init: () => ({ zn: 1, cu: 1, on: false, t: 0, hist: [], base: { zn: 1, cu: 1, T: 298 } }),
  update(s, v, go) {
    if (go) s.on = v.go === 1;
    if (s.base.zn !== v.zn || s.base.cu !== v.cu) {
      s.zn = v.zn;
      s.cu = v.cu;
      s.t = 0;
      s.hist = [];
    }
    s.base = { zn: v.zn, cu: v.cu, T: v.T };
  },
  step(s, dt, v) {
    if (!s.on) return false;
    const E = daniell(s.zn, s.cu, v.T);
    const I = Math.max(0, E) / 11; // 10 Ω de charge, 1 Ω de résistance interne
    const dn = (I * dt * ACCEL) / (2 * FARADAY * 0.1); // mol/L pour 0,1 L de solution
    s.zn += dn;
    s.cu = Math.max(0.0005, s.cu - dn);
    s.t += dt * ACCEL;
    if (s.hist.length < 400 && Math.floor(s.t / 30) > s.hist.length) s.hist.push(Math.max(0, daniell(s.zn, s.cu, v.T)));
    return true;
  },
  draw(s, g, W, H, v) {
    title(g, W, H, s.on ? "Pile en décharge (temps accéléré × 1 500)" : "Pile à vide");
    const E = daniell(s.zn, s.cu, v.T);
    // compartiments
    const bx = [W * 0.08, W * 0.44];
    const cols = ["rgba(200,230,255,.9)", "rgba(60,140,230,.9)"];
    const levels = [s.zn / 2, s.cu / 2];
    for (let i = 0; i < 2; i++) {
      g.fillStyle = "#1c3140";
      g.fillRect(bx[i], H * 0.2, W * 0.3, H * 0.34);
      g.fillStyle = cols[i];
      g.globalAlpha = 0.25 + 0.65 * Math.min(1, levels[i]);
      g.fillRect(bx[i] + 6, H * 0.26, W * 0.3 - 12, H * 0.28 - 6);
      g.globalAlpha = 1;
      g.fillStyle = i ? "#c77b4b" : "#b0bec5";
      g.fillRect(bx[i] + W * 0.12, H * 0.14, W * 0.06, H * 0.34);
      txt(g, H, i ? "Cu | Cu²⁺" : "Zn | Zn²⁺", bx[i] + W * 0.15, H * 0.62, 0.045, "#fff", "center", 700);
      txt(g, H, `${fmt(i ? s.cu : s.zn, 3)} mol/L`, bx[i] + W * 0.15, H * 0.68, 0.04, COL.dim, "center");
    }
    g.strokeStyle = "#cfd8dc";
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(bx[0] + W * 0.27, H * 0.3);
    g.lineTo(bx[0] + W * 0.27, H * 0.22);
    g.lineTo(bx[1] + W * 0.03, H * 0.22);
    g.lineTo(bx[1] + W * 0.03, H * 0.3);
    g.stroke();
    txt(g, H, "pont salin", W * 0.41, H * 0.19, 0.035, COL.dim, "center");
    // voltmètre
    g.fillStyle = "#0b1217";
    g.fillRect(W * 0.78, H * 0.18, W * 0.19, H * 0.22);
    txt(g, H, `${fmt(Math.max(0, E), 3).padStart(4)} V`, W * 0.875, H * 0.33, 0.1, E > 0.05 ? COL.c : COL.d, "center", 700);
    const p = plot(g, { x: W * 0.09, y: H * 0.76, w: W * 0.87, h: H * 0.14 }, [0, 400 * 30 / 60], [0, 1.3], { nx: 4, ny: 1, xLabel: "temps (min)" });
    if (s.hist.length > 1) p.line(s.hist.map((_, i) => (i * 30) / 60), s.hist, COL.b, 3);
  },
  readout: (s, v) => {
    const E = daniell(s.zn, s.cu, v.T);
    return [
      { label: "Tension de la pile", value: `${fmt(E, 3)} V`, warn: E < 0.9 },
      { label: "Courant dans la résistance", value: s.on ? `${fmt((Math.max(0, E) / 11) * 1000, 3)} mA` : "circuit ouvert" },
      { label: "Quotient de réaction Q", value: fmt(s.zn / s.cu, 3) },
    ];
  },
});

/* ------------------------------------------------------------------ enzyme */
export const enzymeKinetics = bench<{ v: Record<string, number> }>({
  key: "enzyme-michaelis",
  name: "Spectrophotomètre : cinétique enzymatique",
  lab: "biologie",
  blurb: "La vitesse d'une enzyme sature quand le substrat devient abondant (équation de Michaelis-Menten). Un inhibiteur compétitif masque le site actif : il augmente le Km apparent. Un inhibiteur non compétitif réduit la vitesse maximale.",
  experiment: "Mesure Vmax et Km sur la courbe sans inhibiteur. Ajoute un inhibiteur compétitif : à forte concentration de substrat la vitesse revient à Vmax. Avec un inhibiteur non compétitif, ce n'est jamais le cas. Le graphique de Lineweaver-Burk à droite permet de les distinguer par leurs droites.",
  params: [
    { id: "km", label: "Km de l'enzyme", min: 1, max: 20, step: 0.5, value: 5, unit: "mM" },
    { id: "inh", label: "Inhibiteur", min: 0, max: 2, step: 1, value: 1, options: ["Aucun", "Compétitif", "Non compétitif"] },
    { id: "i", label: "Concentration d'inhibiteur", min: 0, max: 10, step: 0.5, value: 4, unit: "mM" },
    { id: "s", label: "Substrat étudié", min: 0.5, max: 50, step: 0.5, value: 5, unit: "mM" },
  ],
  short: { km: "Km", inh: "Type", i: "[I]", s: "[S]" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const kinds: Inhibition[] = ["aucun", "compétitif", "non compétitif"];
    const kind = kinds[v.inh];
    const vel = (S: number, inh: Inhibition, I: number) => velocity(S, 100, v.km, I, 2, inh);
    title(g, W, H, "Vitesse en fonction du substrat");
    const p = plot(g, { x: W * 0.09, y: H * 0.14, w: W * 0.42, h: H * 0.68 }, [0, 50], [0, 100], { xLabel: "substrat (mM)", yLabel: "vitesse", nx: 5, ny: 4 });
    const xs = Array.from({ length: 101 }, (_, i) => 0.25 + (i * 49.75) / 100);
    p.line(xs, xs.map((x) => vel(x, "aucun", 0)), COL.a, 3);
    if (kind !== "aucun") p.line(xs, xs.map((x) => vel(x, kind, v.i)), COL.b, 3);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(p.px(v.s), p.py(vel(v.s, kind, v.i)), H * 0.018, 0, Math.PI * 2);
    g.fill();
    // Lineweaver-Burk : 1/v en fonction de 1/S
    txt(g, H, "Lineweaver-Burk (1/v selon 1/S)", W * 0.56, H * 0.07, 0.045, "#e8f1f7", "left", 600);
    const q = plot(g, { x: W * 0.6, y: H * 0.14, w: W * 0.37, h: H * 0.68 }, [-0.25, 2], [-0.02, 0.1], { xLabel: "1/[S]", yLabel: "1/v", nx: 3, ny: 4 });
    const inv = [-0.25, 2];
    const line = (x: number) => (1 / 100) * (1 + (kind === "compétitif" ? (v.km * (1 + v.i / 2)) : kind === "non compétitif" ? v.km : v.km) * x) * (kind === "non compétitif" ? 1 + v.i / 2 : 1);
    q.line(inv, inv.map((x) => (1 / 100) * (1 + v.km * x)), COL.a, 3);
    if (kind !== "aucun") q.line(inv, inv.map(line), COL.b, 3);
    txt(g, H, "sans inhibiteur", W * 0.61, H * 0.9, 0.04, COL.a, "left", 700);
    if (kind !== "aucun") txt(g, H, `avec : ${kind}`, W * 0.78, H * 0.9, 0.04, COL.b, "left", 700);
  },
  readout: (_s, v) => {
    const kind = ["aucun", "compétitif", "non compétitif"][v.inh] as Inhibition;
    const f = 1 + (v.i > 0 ? v.i / 2 : 0);
    const kmApp = kind === "compétitif" ? v.km * f : v.km;
    const vmax = kind === "non compétitif" ? 100 / f : 100;
    return [
      { label: "Vitesse à ce substrat", value: `${fmt(velocity(v.s, 100, v.km, v.i, 2, kind), 3)} µmol/min` },
      { label: "Vmax apparente", value: `${fmt(vmax, 3)} µmol/min` },
      { label: "Km apparent", value: `${fmt(kmApp, 3)} mM` },
    ];
  },
});

/* ------------------------------------------------------------------ Mendel */
const GENO = ["AA", "Aa", "aa"];
const GENO_B = ["BB", "Bb", "bb"];
interface MendelState { seed: number; draw: Map<string, number> | null; n: number }
export const mendelCross = bench<MendelState>({
  key: "genetique-mendel",
  name: "Croisements de Mendel et échiquier de Punnett",
  lab: "biologie",
  blurb: "Deux parents transmettent chacun un allèle par gène. L'échiquier de Punnett donne les proportions attendues de génotypes et de phénotypes (allèle majuscule dominant). Un tirage au sort de 100 descendants montre l'écart entre attendu et observé.",
  experiment: "Croise deux hétérozygotes Aa × Aa : retrouve le rapport 3 : 1. Passe à deux gènes : AaBb × AaBb donne 9 : 3 : 3 : 1. Fais plusieurs tirages de 100 descendants : les proportions observées fluctuent autour des proportions attendues.",
  params: [
    { id: "two", label: "Nombre de gènes", min: 0, max: 1, step: 1, value: 0, options: ["Un gène (A)", "Deux gènes (A et B)"] },
    { id: "p1a", label: "Parent 1, gène A", min: 0, max: 2, step: 1, value: 1, options: GENO },
    { id: "p2a", label: "Parent 2, gène A", min: 0, max: 2, step: 1, value: 1, options: GENO },
    { id: "p1b", label: "Parent 1, gène B", min: 0, max: 2, step: 1, value: 1, options: GENO_B },
    { id: "p2b", label: "Parent 2, gène B", min: 0, max: 2, step: 1, value: 1, options: GENO_B },
    { id: "gotirage", label: "Tirer 100 descendants", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { two: "Gènes", p1a: "P1 A", p2a: "P2 A", p1b: "P1 B", p2b: "P2 B", gotirage: "Tirage" },
  init: () => ({ seed: 1, draw: null, n: 0 }),
  update(s, v, go) {
    if (go) {
      s.seed++;
      const r = rng(s.seed * 7919);
      const c = cross(...parents(v));
      const entries = [...c.entries()];
      const out = new Map<string, number>();
      for (let i = 0; i < 100; i++) {
        let u = r();
        for (const [g, f] of entries) {
          if ((u -= f) <= 0) {
            out.set(g, (out.get(g) ?? 0) + 1);
            break;
          }
        }
      }
      s.draw = out;
      s.n = 100;
    } else s.draw = null;
  },
  draw(s, g, W, H, v) {
    const [p1, p2] = parents(v);
    title(g, W, H, `${p1} × ${p2}`);
    const c = cross(p1, p2);
    const gam = (x: string) => (x.length === 2 ? [x[0], x[1]] : ["AB", "Ab", "aB", "ab"].filter((q) => [...q].every((l, i) => x.slice(i * 2, i * 2 + 2).includes(l))));
    const g1 = gam(p1), g2 = gam(p2);
    const n = g1.length;
    const cell = Math.min((W * 0.5) / (n + 1), (H * 0.74) / (n + 1));
    const ox = W * 0.04, oy = H * 0.14;
    const phen = phenotypes(c);
    for (let i = 0; i < n; i++) {
      txt(g, H, g2[i], ox + cell * (i + 1.5), oy + cell * 0.65, 0.05, COL.b, "center", 700);
      txt(g, H, g1[i], ox + cell * 0.5, oy + cell * (i + 1.65), 0.05, COL.a, "center", 700);
      for (let j = 0; j < n; j++) {
        const geno = [...Array(p1.length / 2)].map((_, k) => [g1[j][k], g2[i][k]].sort((x, y) => (x < y ? -1 : 1)).join("")).join("");
        const dominant = [...Array(p1.length / 2)].every((_, k) => /[A-Z]/.test(geno.slice(k * 2, k * 2 + 2)));
        g.fillStyle = dominant ? "#1f4d3a" : "#4d3a1f";
        g.fillRect(ox + cell * (j + 1) + 2, oy + cell * (i + 1) + 2, cell - 4, cell - 4);
        txt(g, H, geno, ox + cell * (j + 1.5), oy + cell * (i + 1.55), n > 2 ? 0.04 : 0.06, "#fff", "center", 600);
      }
    }
    // phénotypes attendus et tirage
    const px = W * 0.52;
    txt(g, H, "Phénotypes", px, H * 0.16, 0.05, "#e8f1f7", "left", 600);
    const rows = [...phen.entries()].sort();
    rows.forEach(([ph, f], i) => {
      const y = H * 0.24 + i * H * 0.12;
      txt(g, H, ph, px, y + H * 0.04, 0.05, "#fff", "left", 700);
      g.fillStyle = "#37474f";
      g.fillRect(px + W * 0.08, y, W * 0.26, H * 0.06);
      g.fillStyle = COL.c;
      g.fillRect(px + W * 0.08, y, W * 0.26 * f, H * 0.06);
      txt(g, H, `${fmt(f * 100, 3)} %`, px + W * 0.36, y + H * 0.045, 0.04, COL.dim);
      if (s.draw) {
        let obs = 0;
        for (const [gg, k] of s.draw) {
          let q = "";
          for (let z = 0; z < gg.length; z += 2) q += /[A-Z]/.test(gg.slice(z, z + 2)) ? gg[z].toUpperCase() : gg[z];
          if (q === ph) obs += k;
        }
        g.fillStyle = COL.b;
        g.fillRect(px + W * 0.08, y + H * 0.065, W * 0.26 * (obs / 100), H * 0.02);
        txt(g, H, `${obs} sur 100`, px + W * 0.36, y + H * 0.085, 0.035, COL.b);
      }
    });
  },
  readout: (s, v) => {
    const c = cross(...parents(v));
    const hom = [...c.entries()].filter(([g]) => [...Array(g.length / 2)].every((_, k) => g[2 * k] === g[2 * k + 1])).reduce((a, [, f]) => a + f, 0);
    return [
      { label: "Génotypes différents", value: `${c.size}` },
      { label: "Descendants homozygotes", value: `${fmt(hom * 100, 3)} %` },
      { label: "Tirage", value: s.draw ? "100 descendants tirés (barres orange)" : "aucun (appuie sur Tirage)" },
    ];
  },
});
function parents(v: Record<string, number>): [string, string] {
  return v.two === 1 ? [GENO[v.p1a] + GENO_B[v.p1b], GENO[v.p2a] + GENO_B[v.p2b]] : [GENO[v.p1a], GENO[v.p2a]];
}
void hardyWeinberg;

/* ------------------------------------------------------------------ dérive */
export const geneticDrift = bench<{ seed: number; v: Record<string, number> }>({
  key: "derive-genetique",
  name: "Population simulée : dérive génétique et sélection",
  lab: "biologie",
  blurb: "Dix populations identiques évoluent pendant 60 générations. Dans une petite population, le hasard seul fait fluctuer la fréquence d'un allèle jusqu'à sa disparition ou sa fixation. Un avantage sélectif oriente la dérive.",
  experiment: "Avec 10 individus, compte combien de populations fixent ou perdent l'allèle. Passe à 500 : les courbes deviennent presque lisses. Ajoute un avantage de 10 % : l'allèle gagne-t-il toujours ? Relance l'expérience : le résultat change.",
  params: [
    { id: "N", label: "Effectif de chaque population", min: 5, max: 500, step: 5, value: 20 },
    { id: "p0", label: "Fréquence de départ de l'allèle", min: 0.1, max: 0.9, step: 0.05, value: 0.5 },
    { id: "s", label: "Avantage sélectif", min: 0, max: 0.3, step: 0.01, value: 0, unit: "" },
    { id: "gonew", label: "Relancer l'expérience", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { N: "Effectif", p0: "Départ", s: "Avantage", gonew: "Relancer" },
  init: () => ({ seed: 1, v: {} }),
  update(s, v, go) {
    if (go) s.seed++;
    s.v = v;
  },
  draw(s, g, W, H, v) {
    title(g, W, H, "Fréquence de l'allèle A dans 10 populations");
    const p = plot(g, { x: W * 0.09, y: H * 0.13, w: W * 0.87, h: H * 0.7 }, [0, 60], [0, 1], { xLabel: "générations", yLabel: "fréquence de A", nx: 6, ny: 4 });
    const palette = ["#4fc3f7", "#ffb74d", "#81c784", "#ef9a9a", "#ba68c8", "#fff176", "#4db6ac", "#f48fb1", "#aed581", "#90a4ae"].map((c) => (c === "#ba68c8" ? "#80cbc4" : c));
    for (let k = 0; k < 10; k++) {
      const tr = drift(v.p0, v.N, 60, s.seed * 100 + k, v.s);
      p.line(tr.map((_, i) => i), tr, palette[k], 2.5);
    }
  },
  readout: (s, v) => {
    let fixed = 0, lost = 0;
    for (let k = 0; k < 10; k++) {
      const tr = drift(v.p0, v.N, 60, s.seed * 100 + k, v.s);
      const last = tr[tr.length - 1];
      if (last === 1) fixed++;
      else if (last === 0) lost++;
    }
    return [
      { label: "Allèle fixé à 100 %", value: `${fixed} populations sur 10` },
      { label: "Allèle disparu", value: `${lost} populations sur 10` },
      { label: "Encore variable après 60 générations", value: `${10 - fixed - lost} populations sur 10` },
    ];
  },
});

/* ------------------------------------------------------------------ fusée */
const STAGE1 = { dry: 3000, fuel: 40000, isp: 290 };
const STAGE2 = { dry: 800, fuel: 9000, isp: 345, thrust: 120e3 };
function rocketOf(v: Record<string, number>): Stage[] {
  const s1: Stage = { ...STAGE1, thrust: v.thrust * 1e3 };
  return v.stages === 0 ? [{ ...s1, fuel: s1.fuel + STAGE2.fuel + STAGE2.dry - 200, dry: s1.dry }] : [s1, STAGE2];
}
export const stagedRocket = bench<{ flight: Flight; reveal: number; dv: number }>({
  key: "fusee-etages",
  name: "Fusée à étages : montée verticale",
  lab: "spatial",
  blurb: "Une fusée monte à la verticale. La poussée, la pesanteur qui diminue avec l'altitude et la traînée de l'air agissent ensemble ; larguer un étage vide allège la fusée. Le calcul est celui de Tsiolkovsky, avec les pertes.",
  experiment: "Compare un étage unique et deux étages avec la même masse d'ergols. Réduis la poussée au décollage : que se passe-t-il quand elle est inférieure au poids ? Passe en 'vide' pour mesurer le coût de la traînée et la pression dynamique maximale (Max Q).",
  params: [
    { id: "stages", label: "Nombre d'étages", min: 0, max: 1, step: 1, value: 1, options: ["1 étage", "2 étages"] },
    { id: "thrust", label: "Poussée au décollage", min: 400, max: 1400, step: 50, value: 900, unit: "kN" },
    { id: "payload", label: "Charge utile", min: 100, max: 3000, step: 100, value: 500, unit: "kg" },
    { id: "air", label: "Atmosphère", min: 0, max: 1, step: 1, value: 0, options: ["Avec air", "Vide"] },
  ],
  short: { stages: "Étages", thrust: "Poussée", payload: "Charge", air: "Air" },
  init: () => ({ flight: fly(rocketOf({ stages: 1, thrust: 900 }), 500, { cdA: 3, dt: 0.1, T: 1500 }), reveal: 0, dv: 0 }),
  update(s, v) {
    const st = rocketOf(v);
    s.flight = fly(st, v.payload, { drag: v.air === 0, cdA: 3, dt: 0.1, T: 1500 });
    s.dv = deltaV(st, v.payload);
    s.reveal = 0;
  },
  step(s, dt) {
    if (s.reveal >= 1) return false;
    s.reveal = Math.min(1, s.reveal + dt / 2);
    return true;
  },
  draw(s, g, W, H) {
    const f = s.flight;
    title(g, W, H, "Altitude (km) et vitesse (km/s)");
    const tmax = Math.max(60, f.t[f.t.length - 1] ?? 60);
    const hmax = Math.max(10, Math.ceil(f.maxAlt / 1000 / 10) * 10);
    const p = plot(g, { x: W * 0.09, y: H * 0.13, w: W * 0.87, h: H * 0.7 }, [0, tmax], [0, hmax], { xLabel: "temps (s)", yLabel: "altitude (km)", nx: 6, ny: 4 });
    const n = Math.max(2, Math.floor(f.t.length * s.reveal));
    p.line(f.t.slice(0, n), f.alt.slice(0, n).map((x) => x / 1000), COL.a, 4);
    const q = Math.max(1, Math.ceil(f.maxVel / 1000));
    p.line(f.t.slice(0, n), f.vel.slice(0, n).map((x) => (x / 1000 / q) * hmax), COL.b, 3);
    txt(g, H, `vitesse (échelle ${q} km/s)`, W * 0.55, H * 0.22, 0.04, COL.b, "left", 700);
    for (const b of f.burnout) {
      g.strokeStyle = "#78909c";
      g.setLineDash([6, 6]);
      g.beginPath();
      g.moveTo(p.px(b), p.py(0));
      g.lineTo(p.px(b), p.py(hmax));
      g.stroke();
      g.setLineDash([]);
    }
  },
  readout: (s, v) => {
    const m0 = rocketOf(v).reduce((a, x) => a + x.dry + x.fuel, 0) + v.payload;
    const twr = (v.thrust * 1e3) / (m0 * G0);
    return [
      { label: "Rapport poussée / poids au décollage", value: fmt(twr, 3), warn: twr <= 1 },
      { label: "Δv idéal (Tsiolkovsky)", value: `${fmt(s.dv / 1000, 3)} km/s` },
      { label: "Apogée", value: `${fmt(s.flight.maxAlt / 1000, 3)} km` },
      { label: "Vitesse maximale / Max Q", value: `${fmt(s.flight.maxVel, 3)} m/s / ${fmt(s.flight.maxQ / 1000, 3)} kPa` },
    ];
  },
});

/* ------------------------------------------------------------------ carbone 14 */
export const carbonDating = bench<{ v: Record<string, number> }>({
  key: "datation-c14",
  name: "Compteur de radiocarbone : datation d'un échantillon",
  lab: "archeologie",
  blurb: "Un être vivant renouvelle son carbone 14 ; à sa mort, il se désintègre avec une demi-vie de 5 730 ans. En mesurant la fraction restante, on retrouve l'âge. Le comptage de désintégrations limite la précision, et une pollution rajeunit l'échantillon.",
  experiment: "Choisis l'âge réel d'un échantillon puis lis l'âge mesuré. Réduis le comptage : l'incertitude augmente. Ajoute une pollution par du carbone récent : pourquoi un échantillon très ancien paraît-il alors bien plus jeune ? Au-delà de 50 000 ans la mesure devient impossible.",
  params: [
    { id: "age", label: "Âge réel de l'échantillon", min: 0, max: 60000, step: 500, value: 4000, unit: "ans" },
    { id: "counts", label: "Durée de comptage (désintégrations)", min: 100, max: 100000, step: 100, value: 10000 },
    { id: "pol", label: "Pollution par du carbone récent", min: 0, max: 10, step: 0.5, value: 0, unit: "%" },
  ],
  short: { age: "Âge", counts: "Comptage", pol: "Pollution" },
  init: () => ({ v: {} }),
  update(s, v) { s.v = v; },
  draw(_s, g, W, H, v) {
    const { f, meas, ageM, unc } = measure(v);
    title(g, W, H, "Fraction de carbone 14 restante");
    const p = plot(g, { x: W * 0.09, y: H * 0.13, w: W * 0.87, h: H * 0.7 }, [0, 60000], [0, 1], { xLabel: "âge (ans)", yLabel: "fraction", nx: 6, ny: 4, fmtX: (x) => `${Math.round(x / 1000)}k` });
    const xs = Array.from({ length: 121 }, (_, i) => i * 500);
    p.line(xs, xs.map(fractionLeft), COL.a, 4);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(p.px(v.age), p.py(f), H * 0.017, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = COL.b;
    g.beginPath();
    g.arc(p.px(Math.min(60000, ageM)), p.py(meas), H * 0.017, 0, Math.PI * 2);
    g.fill();
    if (Number.isFinite(unc)) {
      g.strokeStyle = COL.b;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(p.px(Math.max(0, ageM - unc)), p.py(meas) + 18);
      g.lineTo(p.px(Math.min(60000, ageM + unc)), p.py(meas) + 18);
      g.stroke();
    }
    txt(g, H, "âge réel", p.px(v.age) + 14, p.py(f) - 14, 0.04, "#fff");
    txt(g, H, "âge mesuré", p.px(Math.min(60000, ageM)) + 14, p.py(meas) + 50, 0.04, COL.b, "left", 700);
  },
  readout: (_s, v) => {
    const { meas, ageM, unc } = measure(v);
    return [
      { label: "Fraction mesurée", value: `${fmt(meas * 100, 3)} %` },
      { label: "Âge mesuré", value: Number.isFinite(ageM) ? `${Math.round(ageM)} ± ${Math.round(unc)} ans` : "indéterminé", warn: v.age > 50000 || v.pol > 2 },
      { label: "Écart avec l'âge réel", value: Number.isFinite(ageM) ? `${Math.round(ageM - v.age)} ans` : "—", warn: Math.abs(ageM - v.age) > 500 },
    ];
  },
});
function measure(v: Record<string, number>) {
  const f = fractionLeft(v.age);
  const meas = f + (v.pol / 100) * (1 - f); // l'ajout de carbone récent remonte la fraction
  const ageM = meas < 0.001 ? Infinity : ageFromFraction(meas);
  return { f, meas, ageM, unc: ageUncertainty(v.counts) * (1 / Math.max(0.02, meas)) * 0.5 };
}
void HALF_LIFE;
