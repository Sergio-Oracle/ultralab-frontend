import { bench, title, txt } from "../bench";
import type { Reading } from "../kit";
import {
  HELM, HELM_GEO, HELM_MODE, HELM_ZERO, TRANSFO_CHARGE, WHEAT_CAL, WHEAT_PERM, WHEAT_RATIO, WHEAT_RX, R_GAL,
  helm, r3, transfo, wheat, type HelmResult, type HelmSetup, type TransfoResult, type TransfoSetup, type WheatResult, type WheatSetup,
} from "../sim/elec";
import { helmProp, transfoProp, wheatProp } from "./props-i";

const num = (x: number, d = 3) => String(Number(x.toPrecision(d))).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";

/* ================================================================== pont de Wheatstone */
interface WS { setup: WheatSetup; r: WheatResult }
const wsetup = (v: Record<string, number>): WheatSetup => ({ rx: v.rx, ratio: v.ratio, a: v.a, f: v.f, E: v.E, cal: v.cal, perm: v.perm });
const FS = [50e-6, 500e-6];
export const pontWheatstone = bench<WS>({
  key: "pont-wheatstone",
  name: "Pont de Wheatstone",
  lab: "physique",
  blurb: "Un pont à quatre résistances : deux bras de rapport R₁/R₂ connu, une boîte à décades R₃ et la résistance inconnue Rx. Un galvanomètre mesure la tension de déséquilibre ; à l'équilibre il n'indique rien et Rx = R₃·R₁/R₂. Les rapports des bras ne sont exacts qu'à 0,2 % près. Le galvanomètre a une sensibilité limitée : on ne trouve jamais la valeur exacte de R₃, seulement un intervalle. Une résistance de cuivre s'échauffe sous une forte tension, et sa valeur change.",
  experiment:
    "Place le rapport sur 1 et cherche R₃ pour que le galvanomètre indique zéro : commence par la décade des dizaines d'ohms, puis affine avec celle des dixièmes. Lis Rx. Augmente la tension d'alimentation et refais : la sensibilité augmente, mais la résistance de cuivre chauffe. Permute R₁ et R₂ : le produit des deux valeurs de R₃ donne Rx² et élimine l'erreur de rapport.",
  params: [
    { id: "rx", label: "Résistance inconnue", min: 0, max: WHEAT_RX.length - 1, step: 1, value: 1, options: WHEAT_RX.map((x) => x.name) },
    { id: "ratio", label: "Rapport des bras R₁/R₂", min: 0, max: WHEAT_RATIO.length - 1, step: 1, value: 1, options: WHEAT_RATIO },
    { id: "a", label: "Boîte à décades R₃ : dizaines d'ohms (× 10 Ω)", min: 0, max: 99, step: 1, value: 20 },
    { id: "f", label: "Boîte à décades R₃ : dixièmes d'ohm (× 0,1 Ω)", min: 0, max: 99, step: 1, value: 0 },
    { id: "E", label: "Tension d'alimentation", min: 1, max: 12, step: 1, value: 4, unit: "V" },
    { id: "cal", label: "Galvanomètre", min: 0, max: WHEAT_CAL.length - 1, step: 1, value: 0, options: WHEAT_CAL },
    { id: "perm", label: "Montage des bras", min: 0, max: 1, step: 1, value: 0, options: WHEAT_PERM },
  ],
  short: { rx: "Rx", ratio: "Rapport", a: "R₃ ×10", f: "R₃ ×0,1", E: "Tension", cal: "Galvano", perm: "Permuter" },
  prop: (ctx, g, s) => {
    const p = wheatProp(ctx, g);
    const st = () => ({ frac: s.r.Ilu / FS[s.setup.cal] });
    return { update: () => p.update?.(st(), {}), tick: () => p.update?.(st(), {}) };
  },
  init: () => ({ setup: { rx: 1, ratio: 1, a: 20, f: 0, E: 4, cal: 0, perm: 0 }, r: wheat({ rx: 1, ratio: 1, a: 20, f: 0, E: 4, cal: 0, perm: 0 }) }),
  update(s, v) {
    s.setup = wsetup(v);
    s.r = wheat(s.setup);
  },
  draw(s, g, W, H) {
    const { r, setup } = s;
    title(g, W, H, "Pont de Wheatstone");
    // cadran du galvanomètre
    const cx = W * 0.27, cy = H * 0.7, R = H * 0.5;
    g.strokeStyle = "#274456";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
    for (let i = -5; i <= 5; i++) {
      g.beginPath();
      const a = (i / 5) * 0.55;
      g.moveTo(cx + (R - (i === 0 ? 20 : 10)) * Math.sin(a), cy - (R - (i === 0 ? 20 : 10)) * Math.cos(a));
      g.lineTo(cx + R * Math.sin(a), cy - R * Math.cos(a));
      g.stroke();
    }
    const frac = Math.max(-1, Math.min(1, r.Ilu / FS[setup.cal]));
    g.strokeStyle = "#ff8a65";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + (R - 6) * Math.sin(frac * 0.55), cy - (R - 6) * Math.cos(frac * 0.55));
    g.stroke();
    const X = W * 0.52;
    txt(g, H, `I = ${num(r.Ilu * 1e6, 4)} µA`, X, H * 0.24, 0.075, ACC, "left", 700);
    txt(g, H, `R₃ = ${num(r3(setup), 5)} Ω`, X, H * 0.4, 0.06, "#e8f1f7", "left", 600);
    txt(g, H, `R₁/R₂ = ${["0,1", "1", "10"][setup.ratio]}${setup.perm ? " (permutés)" : ""}`, X, H * 0.52, 0.05, "#e8f1f7", "left");
    txt(g, H, `E = ${setup.E} V`, X, H * 0.62, 0.05, DIM);
    if (Math.abs(r.Ilu) < 1e-12) txt(g, H, "équilibre apparent", X, H * 0.78, 0.055, "#7ee08b", "left", 700);
  },
  readout(s) {
    const { r, setup } = s;
    const out: Reading[] = [
      { label: "Courant dans le galvanomètre", value: `${num(r.Ilu * 1e6, 4)} µA (${WHEAT_CAL[setup.cal]})` },
      { label: "Boîte à décades R₃", value: `${num(r3(setup), 5)} Ω (exacte à 0,05 % près)` },
      { label: "Rapport des bras", value: `${WHEAT_RATIO[setup.ratio]}${setup.perm ? ", R₁ et R₂ permutées" : ""} (exact à 0,2 % près)` },
      { label: "Tension d'alimentation", value: `${setup.E} V` },
      { label: "Résistance interne du galvanomètre", value: `${R_GAL} Ω` },
    ];
    if (Math.abs(r.Ilu) < 1e-12) out.push({ label: "Équilibre", value: "le galvanomètre ne dévie plus à sa résolution près : l'équilibre exact est dans un petit intervalle autour de R₃" });
    if (r.dT > 1) out.push({ label: "Échauffement", value: "la résistance inconnue chauffe : sa valeur change pendant la mesure", warn: r.dT > 3 });
    if (Math.abs(r.Ilu) >= FS[setup.cal]) out.push({ label: "Galvanomètre", value: "en butée : le pont est très déséquilibré", warn: true });
    return out;
  },
});

/* ================================================================== bobines de Helmholtz */
interface HS { setup: HelmSetup; r: HelmResult }
const hsetup = (v: Record<string, number>): HelmSetup => ({ mode: v.mode, geo: v.geo, I: v.I, x: v.x, zero: v.zero });
export const helmholtz = bench<HS>({
  key: "helmholtz",
  name: "Bobines de Helmholtz, teslamètre et boussole",
  lab: "physique",
  blurb: "Deux bobines de 130 spires et de rayon annoncé 15,0 cm, que l'on peut utiliser seules ou à la distance R (montage de Helmholtz, champ presque uniforme au centre). Une sonde de Hall et un teslamètre mesurent le champ le long de l'axe ; la sonde a un défaut de zéro et une erreur de gain. En mode boussole, le champ des bobines se compose avec la composante horizontale du champ terrestre : tan α = B/BH. Le rayon réel des bobines n'est pas exactement celui qui est annoncé.",
  experiment:
    "Fais le zéro du teslamètre, puis mesure le champ au centre pour plusieurs courants et compare à μ₀NI/(2R). Avec la bobine seule, mesure B en fonction de la position sur l'axe, puis refais avec deux bobines à R : à quelle distance le champ est-il uniforme à 1 % ? Passe en boussole : cherche le courant qui donne 45° et déduis la composante horizontale du champ terrestre.",
  params: [
    { id: "mode", label: "Appareil de mesure", min: 0, max: 1, step: 1, value: 0, options: HELM_MODE },
    { id: "geo", label: "Bobines", min: 0, max: HELM_GEO.length - 1, step: 1, value: 1, options: HELM_GEO },
    { id: "I", label: "Courant dans les bobines", min: 0, max: 2, step: 0.005, value: 1, unit: "A" },
    { id: "x", label: "Position de la sonde sur l'axe (0 au centre)", min: -15, max: 15, step: 0.5, value: 0, unit: "cm" },
    { id: "zero", label: "Zéro du teslamètre", min: 0, max: 1, step: 1, value: 0, options: HELM_ZERO },
  ],
  short: { mode: "Appareil", geo: "Bobines", I: "Courant", x: "Position", zero: "Zéro" },
  prop: (ctx, g, s) => {
    const p = helmProp(ctx, g);
    const st = () => ({ geo: s.setup.geo, x: s.setup.x, I: s.setup.I, mode: s.setup.mode });
    return { update: () => p.update?.(st(), {}), tick: () => p.update?.(st(), {}) };
  },
  init: () => ({ setup: { mode: 0, geo: 1, I: 1, x: 0, zero: 0 }, r: helm({ mode: 0, geo: 1, I: 1, x: 0, zero: 0 }) }),
  update(s, v) {
    s.setup = hsetup(v);
    s.r = helm(s.setup);
  },
  draw(s, g, W, H) {
    const { r, setup } = s;
    title(g, W, H, setup.mode === 0 ? "Teslamètre · sonde de Hall" : "Boussole · plan des bobines dans le méridien");
    if (setup.mode === 0) {
      g.fillStyle = "#cfe8c8";
      g.fillRect(W * 0.06, H * 0.14, W * 0.88, H * 0.3);
      g.fillStyle = "#1e2a1a";
      g.textAlign = "left";
      g.font = `700 ${Math.round(H * 0.2)}px ui-monospace, Menlo, monospace`;
      g.fillText(`${((r.lu ?? 0) * 1000).toFixed(2)} mT`, W * 0.1, H * 0.37);
      txt(g, H, `I = ${num(setup.I, 4)} A`, W * 0.1, H * 0.58, 0.06, "#e8f1f7", "left", 600);
      txt(g, H, `x = ${num(setup.x, 3)} cm`, W * 0.1, H * 0.7, 0.06, "#e8f1f7", "left", 600);
      txt(g, H, setup.zero ? "zéro fait" : "zéro non fait", W * 0.1, H * 0.84, 0.05, setup.zero ? "#7ee08b" : "#ffb74d", "left", 600);
    } else {
      const cx = W * 0.3, cy = H * 0.55, R = H * 0.34;
      g.strokeStyle = "#8fb3c8";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, R, 0, 7);
      g.stroke();
      const a = ((r.angle ?? 0) * Math.PI) / 180;
      g.strokeStyle = "#ff8a65";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(cx - R * 0.9 * Math.cos(a), cy + R * 0.9 * Math.sin(a));
      g.lineTo(cx + R * 0.9 * Math.cos(a), cy - R * 0.9 * Math.sin(a));
      g.stroke();
      txt(g, H, "N", cx - 6, cy - R - 8, 0.05, DIM);
      txt(g, H, `α = ${r.angle ?? 0}°`, W * 0.6, H * 0.34, 0.09, ACC, "left", 700);
      txt(g, H, `I = ${num(setup.I, 4)} A`, W * 0.6, H * 0.52, 0.06, "#e8f1f7", "left", 600);
    }
  },
  readout(s) {
    const { r, setup } = s;
    const out: Reading[] = [
      { label: "Bobines", value: `${HELM_GEO[setup.geo]} : ${HELM.N} spires chacune, rayon annoncé ${num(HELM.R * 100, 3)} cm` },
      { label: "Courant", value: `${num(setup.I, 4)} A (ampèremètre à ± 0,5 %)` },
    ];
    if (setup.mode === 0) {
      out.push({ label: "Champ lu au teslamètre", value: `${((r.lu ?? 0) * 1000).toFixed(2).replace(".", ",")} mT (résolution 0,01 mT)` });
      out.push({ label: "Position de la sonde", value: `${num(setup.x, 3)} cm du centre ± 0,2 cm` });
      out.push({ label: "Zéro", value: setup.zero ? "fait, sonde hors des bobines" : "non fait : la sonde a un défaut de zéro", warn: setup.zero === 0 });
    } else {
      out.push({ label: "Angle de la boussole", value: `${r.angle ?? 0}° (lecture au degré)` });
      if ((r.angle ?? 0) > 80) out.push({ label: "Boussole", value: "presque en butée : tan α varie très vite, la mesure est peu précise", warn: true });
    }
    return out;
  },
});

/* ================================================================== transformateur */
interface TS { setup: TransfoSetup; r: TransfoResult }
const tsetup = (v: Record<string, number>): TransfoSetup => ({ U1: v.U1, charge: v.charge });
export const transformateur = bench<TS>({
  key: "transformateur",
  name: "Transformateur monophasé 230 V / 12 V",
  lab: "physique",
  blurb: "Un petit transformateur à noyau feuilleté, alimenté par un autotransformateur réglable (0 à 250 V, 50 Hz), avec voltmètres, ampèremètres et wattmètres au primaire et au secondaire. Le rapport réel du nombre de spires diffère un peu de 230/12. Les pertes sont de deux sortes : les pertes fer (hystérésis et courants de Foucault), qui ne dépendent que de la tension, et les pertes cuivre, qui dépendent du courant. Au-dessus de la tension nominale, le noyau sature et le courant à vide explose.",
  experiment:
    "À vide, mesure U₂ pour plusieurs valeurs de U₁ : le rapport est-il celui qui est marqué ? Relève la puissance absorbée à vide : ce sont les pertes fer. Mets le secondaire en court-circuit sous faible tension (moins de 15 V) : la puissance absorbée donne les pertes cuivre. Charge le transformateur avec des résistances de plus en plus faibles et trace le rendement : où est-il maximal ? Dépasse 230 V à vide.",
  params: [
    { id: "U1", label: "Tension d'alimentation U₁", min: 0, max: 250, step: 5, value: 100, unit: "V" },
    { id: "charge", label: "Charge au secondaire", min: 0, max: TRANSFO_CHARGE.length - 1, step: 1, value: 0, options: TRANSFO_CHARGE },
  ],
  short: { U1: "U₁", charge: "Charge" },
  prop: (ctx, g, s) => {
    const p = transfoProp(ctx, g);
    return { update: () => p.update?.({ u1: s.setup.U1, chaud: s.r.warn ? 1 : 0 }, {}) };
  },
  init: () => ({ setup: { U1: 100, charge: 0 }, r: transfo({ U1: 100, charge: 0 }) }),
  update(s, v) {
    s.setup = tsetup(v);
    s.r = transfo(s.setup);
  },
  draw(s, g, W, H) {
    const { r } = s;
    title(g, W, H, "Transformateur · primaire et secondaire");
    const cell = (x: number, y: number, label: string, value: string, unit: string) => {
      g.fillStyle = "#cfe8c8";
      g.fillRect(x, y, W * 0.28, H * 0.2);
      g.fillStyle = "#1e2a1a";
      g.textAlign = "left";
      g.font = `700 ${Math.round(H * 0.1)}px ui-monospace, Menlo, monospace`;
      g.fillText(value, x + W * 0.012, y + H * 0.14);
      txt(g, H, unit, x + W * 0.27, y + H * 0.14, 0.04, "#1e2a1a", "right", 700);
      txt(g, H, label, x, y - 6, 0.04, DIM);
    };
    const x1 = W * 0.04, x2 = W * 0.36, x3 = W * 0.68;
    txt(g, H, "PRIMAIRE", x1, H * 0.15, 0.045, ACC, "left", 700);
    cell(x1, H * 0.2, "U₁", r.U1.toFixed(1), "V");
    cell(x2, H * 0.2, "I₁", (r.I1 * 1000).toFixed(0), "mA");
    cell(x3, H * 0.2, "P₁", r.P1.toFixed(2), "W");
    txt(g, H, "SECONDAIRE", x1, H * 0.56, 0.045, ACC, "left", 700);
    cell(x1, H * 0.62, "U₂", r.U2.toFixed(2), "V");
    cell(x2, H * 0.62, "I₂", (r.I2 * 1000).toFixed(0), "mA");
    cell(x3, H * 0.62, "P₂", r.P2.toFixed(2), "W");
    if (r.warn) txt(g, H, "SURCHARGE", W * 0.04, H * 0.93, 0.055, "#ff8a65", "left", 700);
  },
  readout(s) {
    const { r, setup } = s;
    const out: Reading[] = [
      { label: "Primaire", value: `U₁ = ${num(r.U1, 4)} V, I₁ = ${num(r.I1 * 1000, 3)} mA, P₁ = ${num(r.P1, 3)} W` },
      { label: "Secondaire", value: `U₂ = ${num(r.U2, 4)} V, I₂ = ${num(r.I2 * 1000, 3)} mA, P₂ = ${num(r.P2, 3)} W` },
      { label: "Charge", value: TRANSFO_CHARGE[setup.charge] },
      { label: "Inscriptions", value: "230 V / 12 V, 50 VA, 50 Hz : courant nominal 0,217 A au primaire, 4,17 A au secondaire" },
      { label: "Précision des appareils", value: "tensions ± 0,4 % ± 0,1 V ; courants ± 0,8 % ± quelques mA ; puissances ± 1 % ± 0,05 W" },
    ];
    if (r.warn) out.push({ label: "Attention", value: r.warn, warn: true });
    return out;
  },
});
