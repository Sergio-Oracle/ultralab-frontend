import { bench, fmt, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import {
  BAL_ETAL, BAL_OBJETS, BAL_PORTES, BAL_TARE, COND_CELL, COND_COMP, COND_SOLS, MICRO_CLIQUET, MICRO_PIECES, MICRO_ZERO, PH_ATC, PH_CAL, PH_RINC, PH_SOLS, PIED_OEIL, PIED_PIECES,
  PIED_SERRAGE, PIED_ZERO, THERMO, THERMO_AGIT, THERMO_IMM, THERMO_SPEED, T_AMB, balance, bainLocal, conductivite, electrodeE, kappa25, micrometre, ph, phCalibration, pied,
  thermoRead, nernst, type BalReading, type CondReading, type MicroReading, type PhReading, type PiedReading, type ThermoSetup,
} from "../sim/basics";
import { balanceProp, condProp, microProp, phProp, piedProp, thermoProp } from "./props-e";

const num = (x: number, d = 3) => String(Number(x.toPrecision(d))).replace(".", ",");
const signed = (x: number, d = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(d).replace(".", ",")}`;
const DIM = "#8fb3c8";
const ACC = "#ffd54f";

function lcd(g: CanvasRenderingContext2D, W: number, H: number, text: string, y = 0.12, h = 0.2) {
  g.fillStyle = "#cfe8c8";
  g.fillRect(W * 0.04, H * y, W * 0.92, H * h);
  g.fillStyle = "#1e2a1a";
  g.textAlign = "left";
  g.font = `700 ${Math.round(H * h * 0.5)}px ui-monospace, Menlo, monospace`;
  g.fillText(text, W * 0.06, H * (y + h * 0.68));
}

/* ================================================================== pied à coulisse */
interface PiedS { r: PiedReading; setup: { piece: number; serrage: number; oeil: number; zero: number; seed: number } }
const piedSetup = (v: Record<string, number>) => ({ piece: v.piece, serrage: v.serrage, oeil: v.oeil, zero: v.zero, seed: v.seed });
export const piedACoulisse = bench<PiedS>({
  key: "pied-a-coulisse",
  name: "Pied à coulisse au 1/20 mm",
  lab: "physique",
  blurb: "Un pied à coulisse à vernier de 20 divisions : le corps est gradué au millimètre, le vernier au 1/20 de millimètre. La lecture est la graduation du corps juste avant le zéro du vernier, plus 0,05 mm par trait du vernier qui coïncide avec un trait du corps. Chaque exemplaire a son propre défaut de zéro.",
  experiment:
    "Ferme les mâchoires : la lecture à vide donne le défaut de zéro de cet exemplaire. Mesure la bille, la tige, la rondelle et le tube. Passe en serrage excessif ou en lecture de biais : le résultat change de quelques centièmes à plusieurs vingtièmes de millimètre. Corrige le zéro et compare. Change d'exemplaire : chacun a son propre défaut.",
  params: [
    { id: "piece", label: "Pièce à mesurer", min: 0, max: PIED_PIECES.length - 1, step: 1, value: 0, options: PIED_PIECES.map((p) => `${p.name} · ${p.dim}`) },
    { id: "serrage", label: "Force de serrage des mâchoires", min: 0, max: 2, step: 1, value: 1, options: PIED_SERRAGE },
    { id: "oeil", label: "Position de l'œil pour lire", min: 0, max: 1, step: 1, value: 0, options: PIED_OEIL },
    { id: "zero", label: "Défaut de zéro", min: 0, max: 1, step: 1, value: 0, options: PIED_ZERO },
    { id: "seed", label: "Exemplaire n°", min: 1, max: 20, step: 1, value: 1 },
  ],
  short: { piece: "Pièce", serrage: "Serrage", oeil: "Œil", zero: "Zéro", seed: "N°" },
  prop: piedProp,
  init: () => ({ r: pied({ piece: 0, serrage: 1, oeil: 0, zero: 0, seed: 1 }), setup: { piece: 0, serrage: 1, oeil: 0, zero: 0, seed: 1 } }),
  update(s, v) {
    s.setup = piedSetup(v);
    s.r = pied(s.setup);
  },
  draw(s, g, W, H) {
    const r = s.r;
    title(g, W, H, "Pied à coulisse · vernier au 1/20 mm");
    const span = 24, mm0 = r.shown - 2;
    const X = (mm: number) => W * 0.05 + ((mm - mm0) * W * 0.9) / span;
    // corps gradué (mm)
    g.fillStyle = "#e7ecef";
    g.fillRect(W * 0.03, H * 0.15, W * 0.94, H * 0.2);
    g.fillStyle = "#dfe7ea";
    g.fillRect(W * 0.03, H * 0.38, W * 0.94, H * 0.22);
    g.strokeStyle = "#1c262d";
    g.fillStyle = "#1c262d";
    g.lineWidth = 2;
    g.font = `600 ${Math.round(H * 0.05)}px system-ui, sans-serif`;
    g.textAlign = "center";
    for (let m = Math.ceil(mm0); m <= mm0 + span; m++) {
      const h = m % 10 === 0 ? 0.11 : m % 5 === 0 ? 0.085 : 0.06;
      g.beginPath();
      g.moveTo(X(m), H * 0.35);
      g.lineTo(X(m), H * (0.35 - h));
      g.stroke();
      if (m % 10 === 0 && m > 0) g.fillText(String(m / 10), X(m), H * 0.215);
    }
    // vernier : 20 divisions de 0,95 mm
    const k = r.vernier;
    for (let j = 0; j <= 20; j++) {
      const x = X(r.shown + 0.95 * j);
      const hit = j === k;
      g.strokeStyle = hit ? "#d9381e" : "#1c262d";
      g.lineWidth = hit ? 4 : 2;
      g.beginPath();
      g.moveTo(x, H * 0.38);
      g.lineTo(x, H * (0.38 + (j % 5 === 0 ? 0.11 : 0.07)));
      g.stroke();
      if (j % 5 === 0) {
        g.fillStyle = "#1c262d";
        g.fillText(["0", "25", "50", "75", "1"][j / 5], x, H * 0.57);
      }
    }
    // trait de coïncidence prolongé jusqu'au corps
    g.strokeStyle = "#d9381e";
    g.lineWidth = 3;
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(X(r.shown + 0.95 * k), H * 0.38);
    g.lineTo(X(r.shown + 0.95 * k), H * 0.3);
    g.stroke();
    g.setLineDash([]);
    // zéro du vernier
    g.fillStyle = "#1c262d";
    g.beginPath();
    g.moveTo(X(r.shown), H * 0.38);
    g.lineTo(X(r.shown) - H * 0.02, H * 0.34);
    g.lineTo(X(r.shown) + H * 0.02, H * 0.34);
    g.fill();
    txt(g, H, `Corps : ${r.main} mm`, W * 0.05, H * 0.73, 0.055, "#e8f1f7", "left", 600);
    txt(g, H, `Vernier : trait ${k} × 0,05 mm = ${num(k * 0.05, 2)} mm`, W * 0.05, H * 0.81, 0.055, ACC, "left", 600);
    txt(g, H, `Lecture : ${r.text}`, W * 0.05, H * 0.9, 0.07, "#e8f1f7", "left", 700);
    txt(g, H, `à vide : ${signed(r.closed)} mm`, W * 0.95, H * 0.9, 0.045, DIM, "right");
  },
  readout(s) {
    const r = s.r, c = s.setup;
    const out: Reading[] = [
      { label: `${PIED_PIECES[c.piece].name} : ${PIED_PIECES[c.piece].dim}`, value: `${r.text.replace(" mm", "")} ± ${num(r.U, 2)} mm`.replace(".", ",") },
      { label: "Lecture mâchoires fermées (défaut de zéro)", value: `${signed(r.closed)} mm`, warn: r.closed !== 0 && c.zero === 0 },
      { label: "Résolution du vernier", value: "0,05 mm" },
    ];
    if (c.zero === 0 && r.closed !== 0) out.push({ label: "Zéro", value: `l'appareil lit ${signed(r.closed)} mm à vide : soustrais ce défaut de chaque mesure`, warn: true });
    if (c.serrage === 0) out.push({ label: "Serrage", value: "contact incomplet : la lecture est un peu trop grande", warn: true });
    if (c.serrage === 2) out.push({ label: "Serrage", value: "mâchoires fléchies : la lecture est un peu trop petite", warn: true });
    if (c.oeil === 1) out.push({ label: "Lecture", value: "de biais, on décale d'un trait : regarde le vernier de face", warn: true });
    return out;
  },
});

/* ================================================================== micromètre */
interface MicroS { r: MicroReading; setup: { piece: number; cliquet: number; zero: number; seed: number } }
const microSetup = (v: Record<string, number>) => ({ piece: v.piece, cliquet: v.cliquet, zero: v.zero, seed: v.seed });
export const micrometreBench = bench<MicroS>({
  key: "micrometre",
  name: "Micromètre (palmer) au 1/100 mm",
  lab: "physique",
  blurb: "Un micromètre d'extérieur : le tambour avance de 0,5 mm par tour et il est gradué en 50 divisions de 0,01 mm. La lecture est la graduation du fût (au demi-millimètre) plus les centièmes lus sur le tambour. Sans le cliquet, on serre trop et on écrase l'objet.",
  experiment:
    "Ferme le micromètre : la lecture à vide est son défaut de zéro. Mesure la cale étalon de 5,000 mm : un micromètre juste donne 5,00 mm. Mesure le fil de cuivre, puis la feuille de papier, à la main puis au cliquet : sur un objet mou la différence atteint plusieurs centièmes de millimètre. Corrige le zéro et compare.",
  params: [
    { id: "piece", label: "Pièce à mesurer", min: 0, max: MICRO_PIECES.length - 1, step: 1, value: 3, options: MICRO_PIECES.map((p) => (p.name === "Cale étalon" ? "Cale étalon 5,000 mm" : `${p.name} · ${p.dim}`)) },
    { id: "cliquet", label: "Serrage", min: 0, max: 1, step: 1, value: 1, options: MICRO_CLIQUET },
    { id: "zero", label: "Défaut de zéro", min: 0, max: 1, step: 1, value: 0, options: MICRO_ZERO },
    { id: "seed", label: "Exemplaire n°", min: 1, max: 20, step: 1, value: 1 },
  ],
  short: { piece: "Pièce", cliquet: "Serrage", zero: "Zéro", seed: "N°" },
  prop: microProp,
  init: () => ({ r: micrometre({ piece: 3, cliquet: 1, zero: 0, seed: 1 }), setup: { piece: 3, cliquet: 1, zero: 0, seed: 1 } }),
  update(s, v) {
    s.setup = microSetup(v);
    s.r = micrometre(s.setup);
  },
  draw(s, g, W, H) {
    const r = s.r;
    title(g, W, H, "Micromètre · tambour de 50 divisions");
    // fût : graduations au millimètre (en haut) et au demi-millimètre (en bas) ; le bord du tambour indique la position
    const span = 8, mm0 = Math.max(0, r.sleeve - 3.5);
    const X = (mm: number) => W * 0.05 + ((mm - mm0) * W * 0.62) / span;
    g.fillStyle = "#e7ecef";
    g.fillRect(W * 0.03, H * 0.16, W * 0.68, H * 0.3);
    g.strokeStyle = "#1c262d";
    g.lineWidth = 2;
    g.fillStyle = "#1c262d";
    g.font = `600 ${Math.round(H * 0.05)}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.beginPath();
    g.moveTo(W * 0.03, H * 0.31);
    g.lineTo(W * 0.71, H * 0.31);
    g.stroke();
    for (let m = Math.ceil(mm0 * 2) / 2; m <= mm0 + span; m += 0.5) {
      const whole = Math.abs(m - Math.round(m)) < 1e-9;
      g.beginPath();
      g.moveTo(X(m), H * 0.31);
      g.lineTo(X(m), whole ? H * 0.2 : H * 0.42);
      g.stroke();
      if (whole) g.fillText(String(Math.round(m)), X(m), H * 0.19);
    }
    // bord du tambour
    const edge = X(r.sleeve);
    g.fillStyle = "#2a3138";
    g.fillRect(edge, H * 0.1, W * 0.28, H * 0.42);
    g.strokeStyle = ACC;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(edge, H * 0.1);
    g.lineTo(edge, H * 0.52);
    g.stroke();
    // tambour : 50 divisions, la ligne d'index lit la division en regard
    g.font = `600 ${Math.round(H * 0.04)}px system-ui, sans-serif`;
    for (let d = -5; d <= 5; d++) {
      const n = (((r.thimble + d) % 50) + 50) % 50;
      const y = H * 0.31 + d * H * 0.034;
      g.strokeStyle = "#e8f1f7";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(edge + W * 0.05, y);
      g.lineTo(edge + W * (n % 5 === 0 ? 0.13 : 0.1), y);
      g.stroke();
      if (n % 5 === 0) {
        g.fillStyle = "#e8f1f7";
        g.textAlign = "left";
        g.fillText(String(n), edge + W * 0.14, y + H * 0.013);
      }
    }
    g.strokeStyle = "#ff8a65";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(edge - W * 0.01, H * 0.31);
    g.lineTo(edge + W * 0.2, H * 0.31);
    g.stroke();
    txt(g, H, `Fût : ${num(r.sleeve, 3)} mm`, W * 0.05, H * 0.63, 0.055, "#e8f1f7", "left", 600);
    txt(g, H, `Tambour : ${r.thimble} × 0,01 mm = ${num(r.thimble * 0.01, 2)} mm`, W * 0.05, H * 0.72, 0.055, ACC, "left", 600);
    txt(g, H, `Lecture : ${r.text}`, W * 0.05, H * 0.84, 0.075, "#e8f1f7", "left", 700);
    txt(g, H, `à vide : ${signed(r.closed)} mm`, W * 0.95, H * 0.84, 0.045, DIM, "right");
  },
  readout(s) {
    const r = s.r, c = s.setup;
    const out: Reading[] = [
      { label: `${MICRO_PIECES[c.piece].name} : ${MICRO_PIECES[c.piece].dim}`, value: `${r.text.replace(" mm", "")} ± ${num(r.U, 2)} mm`.replace(".", ",") },
      { label: "Lecture mâchoires fermées (défaut de zéro)", value: `${signed(r.closed)} mm`, warn: r.closed !== 0 && c.zero === 0 },
      { label: "Résolution du tambour", value: "0,01 mm" },
    ];
    if (c.zero === 0 && r.closed !== 0) out.push({ label: "Zéro", value: `l'appareil lit ${signed(r.closed)} mm à vide : soustrais ce défaut de chaque mesure`, warn: true });
    if (c.cliquet === 0) out.push({ label: "Serrage", value: MICRO_PIECES[c.piece].soft ? "objet mou écrasé : la lecture est trop petite de plusieurs centièmes" : "serré à la main : lecture un peu trop petite", warn: true });
    return out;
  },
});

/* ================================================================== balance */
interface BalS { r: BalReading; setup: { obj: number; portes: number; tare: number; etal: number } }
const balSetup = (v: Record<string, number>) => ({ obj: v.obj, portes: v.portes, tare: v.tare, etal: v.etal });
export const balancePrecision = bench<BalS>({
  key: "balance",
  name: "Balance de précision au 0,01 g",
  lab: "physique",
  blurb: "Une balance de précision de 600 g : elle affiche au centième de gramme. Les courants d'air agitent l'affichage (portes du pare-brise), la tare soustrait la masse du récipient, et une balance déplacée a une sensibilité qui dérive : on la contrôle et on l'étalonne avec une masse étalon.",
  experiment:
    "Pèse la cale étalon de 100 g : la balance non étalonnée affiche un peu plus. Étalonne-la avec la cale, repèse : l'écart disparaît. Ouvre les portes : l'affichage fluctue, et la série de pesées s'élargit. Pèse la fiole vide, puis la fiole avec 25,00 mL d'eau : fais la tare avec la fiole vide pour lire directement la masse d'eau, et déduis sa masse volumique.",
  params: [
    { id: "obj", label: "Objet à peser", min: 0, max: BAL_OBJETS.length - 1, step: 1, value: 1, options: BAL_OBJETS.map((o) => o.name) },
    { id: "portes", label: "Pare-brise", min: 0, max: 1, step: 1, value: 1, options: BAL_PORTES },
    { id: "tare", label: "Tare", min: 0, max: 1, step: 1, value: 0, options: BAL_TARE },
    { id: "etal", label: "Étalonnage", min: 0, max: 1, step: 1, value: 0, options: BAL_ETAL },
  ],
  short: { obj: "Objet", portes: "Portes", tare: "Tare", etal: "Étalon." },
  prop: balanceProp,
  init: () => ({ r: balance({ obj: 1, portes: 1, tare: 0, etal: 0 }), setup: { obj: 1, portes: 1, tare: 0, etal: 0 } }),
  update(s, v) {
    s.setup = balSetup(v);
    s.r = balance(s.setup);
  },
  draw(s, g, W, H) {
    const r = s.r;
    title(g, W, H, "Balance de précision · 0,01 g");
    lcd(g, W, H, r.text.padStart(11), 0.12, 0.24);
    // série de cinq pesées : chaque point est une pesée, la bande est la moyenne ± U
    const p = plot(g, { x: W * 0.1, y: H * 0.5, w: W * 0.86, h: H * 0.32 }, [0.5, 5.5], [r.series.mean - 0.2, r.series.mean + 0.2], { xLabel: "n° de la pesée", yLabel: "g", nx: 5, ny: 4, fmtX: (v) => String(Math.round(v)), fmtY: (v) => v.toFixed(2).replace(".", ",") });
    g.fillStyle = "rgba(79,195,247,0.22)";
    g.fillRect(p.px(0.5), p.py(r.series.mean + r.series.U), p.px(5.5) - p.px(0.5), p.py(r.series.mean - r.series.U) - p.py(r.series.mean + r.series.U));
    r.series.values.forEach((x, i) => {
      g.fillStyle = ACC;
      g.beginPath();
      g.arc(p.px(i + 1), p.py(x), H * 0.018, 0, 7);
      g.fill();
    });
    txt(g, H, `moyenne ${r.series.text}`, W * 0.96, H * 0.95, 0.045, DIM, "right");
  },
  readout(s) {
    const r = s.r, c = s.setup;
    const out: Reading[] = [
      { label: "Masse affichée", value: `${r.text.replace(" g", "")} ± ${num(r.U, 2)} g`.replace(".", ",") },
      { label: "Cinq pesées successives : moyenne ± U", value: r.series.text },
      { label: "Écart-type des cinq pesées (répétabilité)", value: `${num(r.series.s, 2)} g` },
    ];
    if (c.obj === 0) out.push({ label: "Écart à la valeur de la cale étalon (100,000 g)", value: `${signed(r.shown - 100, 2)} g`, warn: Math.abs(r.shown - 100) > 0.02 });
    if (c.portes === 0) out.push({ label: "Courants d'air", value: "les portes sont ouvertes : l'affichage fluctue, ferme-les", warn: true });
    if (c.etal === 0) out.push({ label: "Sensibilité", value: "la balance vient d'être déplacée : contrôle-la avec la cale de 100 g", warn: true });
    if (c.tare === 1) out.push({ label: "Tare", value: "la masse de la fiole vide est soustraite" });
    return out;
  },
});

/* ================================================================== thermomètres */
interface ThS { setup: ThermoSetup; Ts: number; t: number; immersed: boolean; hist: [number, number][]; sample: number }
const thSetup = (v: Record<string, number>): ThermoSetup => ({ capt: v.capt, Tb: v.Tb, agit: v.agit, imm: v.imm });
export const thermometres = bench<ThS>({
  key: "thermometres",
  name: "Thermomètres : alcool, thermocouple, Pt100",
  lab: "physique",
  blurb: "Trois capteurs dans un bain d'eau chaude : un thermomètre à alcool, un thermocouple K et une sonde Pt100. Chacun a sa résolution, son exactitude et son temps de réponse. Un capteur donne sa propre température, pas celle du bain : il faut attendre qu'il s'y mette, agiter le bain et bien l'immerger. Le temps de la simulation passe 5 fois plus vite.",
  experiment:
    "Plonge le thermocouple dans le bain à 60 °C : sa lecture monte en quelques secondes. Fais de même avec le thermomètre à alcool : il met près d'une minute (temps du modèle). Passe en immersion partielle : le thermomètre à alcool lit trop bas. Coupe l'agitation : le bain est stratifié et les lectures fluctuent. Compare les trois capteurs à l'équilibre.",
  params: [
    { id: "capt", label: "Capteur", min: 0, max: THERMO.length - 1, step: 1, value: 2, options: THERMO.map((t) => t.name) },
    { id: "Tb", label: "Température du bain", min: 20, max: 90, step: 1, value: 60, unit: "°C" },
    { id: "agit", label: "Agitation du bain", min: 0, max: 1, step: 1, value: 1, options: THERMO_AGIT },
    { id: "imm", label: "Immersion du capteur", min: 0, max: 1, step: 1, value: 1, options: THERMO_IMM },
    { id: "go", label: "Plonger le capteur dans le bain", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { capt: "Capteur", Tb: "Bain", agit: "Agiter", imm: "Immers.", go: "Plonger" },
  prop: (ctx, g, s) => {
    const p = thermoProp(ctx, g);
    return {
      update: (_s, v) => p.update?.({ Ts: s.Ts, Tb: v.Tb }, v),
      tick: (dt, _s, v) => {
        p.update?.({ Ts: s.Ts, Tb: v.Tb }, v);
        p.tick?.(dt, { Ts: s.Ts, Tb: v.Tb }, v);
      },
    };
  },
  init: () => ({ setup: { capt: 2, Tb: 60, agit: 1, imm: 1 }, Ts: T_AMB, t: 0, immersed: false, hist: [], sample: 0 }),
  update(s, v, go) {
    s.setup = thSetup(v);
    if (go) {
      s.immersed = true;
      s.Ts = T_AMB;
      s.t = 0;
      s.hist = [];
      s.sample = 0;
    }
  },
  step(s, dt) {
    if (!s.immersed) return false;
    const dtm = dt * THERMO_SPEED;
    const tl = bainLocal(s.setup);
    s.Ts += (tl - s.Ts) * (1 - Math.exp(-dtm / THERMO[s.setup.capt].tau));
    s.t += dtm;
    if (s.t - s.sample >= 2 && s.hist.length < 150) {
      s.sample = s.t;
      s.hist.push([s.t, thermoRead(s.setup, s.Ts, s.t).value]);
    }
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, THERMO[s.setup.capt].name);
    const r = thermoRead(s.setup, s.Ts, s.t);
    lcd(g, W, H, s.immersed ? r.text : "air ambiant", 0.12, 0.2);
    const p = plot(g, { x: W * 0.1, y: H * 0.45, w: W * 0.86, h: H * 0.38 }, [0, 300], [15, 95], { xLabel: "temps depuis l'immersion (s, temps du modèle)", yLabel: "°C", nx: 5, ny: 4 });
    p.line([0, 300], [s.setup.Tb, s.setup.Tb], "#4fc3f7", 2);
    if (s.hist.length > 1) p.line(s.hist.map((h) => h[0]), s.hist.map((h) => h[1]), "#ffb74d", 3);
    txt(g, H, "bain", W * 0.97, H * 0.5, 0.04, "#4fc3f7", "right", 700);
    txt(g, H, `τ du capteur ≈ ${THERMO[s.setup.capt].tau} s`, W * 0.96, H * 0.96, 0.04, DIM, "right");
  },
  readout(s) {
    const r = thermoRead(s.setup, s.Ts, s.t);
    if (!s.immersed) return [{ label: "Capteur", value: "dans l'air ambiant (22 °C) : appuie sur « Plonger » pour l'immerger", warn: true }, { label: "Température du bain réglée", value: `${s.setup.Tb} °C` }];
    const out: Reading[] = [
      { label: "Température indiquée par le capteur", value: r.text },
      { label: "Temps depuis l'immersion (temps du modèle)", value: `${Math.round(s.t)} s` },
      { label: "Constante de temps du capteur", value: `${THERMO[s.setup.capt].tau} s` },
      { label: "Température du bain réglée", value: `${s.setup.Tb} °C` },
    ];
    if (s.setup.agit === 0) out.push({ label: "Bain", value: "non agité : la température n'est pas uniforme, les lectures fluctuent", warn: true });
    if (s.setup.imm === 0) out.push({ label: "Immersion", value: "partielle : la tige reste à l'air, la lecture est trop basse", warn: true });
    return out;
  },
});

/* ================================================================== pH-mètre */
interface PhS { r: PhReading; setup: { sol: number; cal: number; T: number; atc: number; rinc: number } }
const phSetup = (v: Record<string, number>) => ({ sol: v.sol, cal: v.cal, T: v.T, atc: v.atc, rinc: v.rinc });
export const phMetre = bench<PhS>({
  key: "ph-metre",
  name: "pH-mètre et électrode de verre",
  lab: "chimie",
  blurb: "Une électrode de verre donne une tension qui varie d'environ 59 mV par unité de pH à 25 °C (loi de Nernst), plus un décalage propre à l'électrode. Le pH-mètre n'est juste qu'après un étalonnage avec des tampons : un point règle le décalage, deux points règlent aussi la pente. La température, le rinçage et l'intervalle d'étalonnage comptent.",
  experiment:
    "Mesure le tampon 7 sans étalonnage : l'appareil se trompe de quelques dixièmes. Étalonne à un point (tampon 7), puis à deux points (7 et 4) et mesure le vinaigre. Mesure l'ammoniaque avec l'étalonnage 7 et 4 : elle est hors de l'intervalle, la lecture est moins juste qu'avec 7 et 10. Monte la température à 60 °C sans compensation : l'erreur grandit loin de pH 7.",
  params: [
    { id: "sol", label: "Solution à mesurer", min: 0, max: PH_SOLS.length - 1, step: 1, value: 3, options: PH_SOLS.map((p) => p.name) },
    { id: "cal", label: "Étalonnage de l'appareil", min: 0, max: PH_CAL.length - 1, step: 1, value: 0, options: PH_CAL },
    { id: "T", label: "Température de la solution", min: 5, max: 60, step: 1, value: 25, unit: "°C" },
    { id: "atc", label: "Compensation de température", min: 0, max: 1, step: 1, value: 1, options: PH_ATC },
    { id: "rinc", label: "Rinçage de l'électrode", min: 0, max: 1, step: 1, value: 1, options: PH_RINC },
  ],
  short: { sol: "Solution", cal: "Étalon.", T: "Temp.", atc: "ATC", rinc: "Rinçage" },
  prop: phProp,
  init: () => ({ r: ph({ sol: 3, cal: 0, T: 25, atc: 1, rinc: 1 }), setup: { sol: 3, cal: 0, T: 25, atc: 1, rinc: 1 } }),
  update(s, v) {
    s.setup = phSetup(v);
    s.r = ph(s.setup);
  },
  draw(s, g, W, H) {
    const r = s.r, c = s.setup;
    title(g, W, H, "pH-mètre · électrode de verre");
    lcd(g, W, H, `pH ${r.value.toFixed(2).replace(".", ",")}`, 0.12, 0.22);
    const p = plot(g, { x: W * 0.12, y: H * 0.45, w: W * 0.84, h: H * 0.38 }, [2, 12], [-250, 350], { xLabel: "pH de la solution", yLabel: "tension (mV)", nx: 5, ny: 4, fmtY: (v) => String(Math.round(v)) });
    const xs = [2, 7, 12];
    p.line(xs, xs.map((x) => electrodeE(x, c.T)), "#ffb74d", 3);
    const cal = phCalibration(c.cal);
    const slope = c.atc === 1 ? (cal.slope * (c.T + 273.15)) / 298.15 : cal.slope;
    p.line(xs, xs.map((x) => cal.offset + slope * (7 - x)), "#4fc3f7", 2);
    g.fillStyle = "#e8f1f7";
    g.beginPath();
    g.arc(p.px(r.truth), p.py(r.E), H * 0.02, 0, 7);
    g.fill();
    txt(g, H, "orange : électrode réelle", W * 0.15, H * 0.72, 0.04, "#ffb74d", "left", 700);
    txt(g, H, "bleu : droite d'étalonnage de l'appareil", W * 0.15, H * 0.77, 0.04, "#4fc3f7", "left", 700);
    txt(g, H, `pente ${num(r.slopePct, 3)} % · 59,16 mV/pH à 25 °C`, W * 0.96, H * 0.95, 0.04, DIM, "right");
  },
  readout(s) {
    const r = s.r, c = s.setup;
    const out: Reading[] = [
      { label: "pH lu ± U (k = 2)", value: r.text },
      { label: "Tension de l'électrode", value: `${num(r.E, 4)} mV` },
      { label: "Pente de l'étalonnage (en % de 59,16 mV/pH)", value: c.cal === 0 ? "réglage d'usine : 100 %" : `${num(r.slopePct, 3)} %`, warn: !r.ok && c.cal >= 2 },
      { label: "Loi de Nernst à cette température", value: `${num(nernst(c.T), 4)} mV/pH` },
    ];
    if (c.cal === 0) out.push({ label: "Étalonnage", value: "aucun : la justesse n'est pas garantie, étalonne avec des tampons", warn: true });
    if (c.cal >= 2 && !r.ok) out.push({ label: "Électrode", value: "pente hors de 95 à 105 % : électrode à nettoyer ou à changer", warn: true });
    const lo = c.cal === 2 ? 4 : c.cal === 3 ? 7 : 7, hi = c.cal === 2 ? 7 : c.cal === 3 ? 10 : 7;
    if (c.cal >= 2 && (r.truth < lo - 0.05 || r.truth > hi + 0.05)) out.push({ label: "Intervalle d'étalonnage", value: `solution hors de ${lo} à ${hi} : choisis des tampons qui l'encadrent`, warn: true });
    if (c.atc === 0 && Math.abs(c.T - 25) > 3) out.push({ label: "Température", value: "non compensée : la pente change avec la température", warn: true });
    if (c.rinc === 0) out.push({ label: "Rinçage", value: "l'électrode garde un peu de la solution précédente : rince-la et essuie-la", warn: true });
    return out;
  },
});

/* ================================================================== conductimètre */
interface CondS { r: CondReading; setup: { sol: number; T: number; comp: number; cell: number } }
const condSetup = (v: Record<string, number>) => ({ sol: v.sol, T: v.T, comp: v.comp, cell: v.cell });
export const conductimetre = bench<CondS>({
  key: "conductimetre",
  name: "Conductimètre et cellule à deux plaques",
  lab: "chimie",
  blurb: "La cellule mesure une conductance ; l'appareil la multiplie par la constante de cellule pour afficher une conductivité. La constante annoncée n'est pas exactement celle de la cellule : on l'étalonne dans une solution de KCl connue (0,010 mol/L : 1 413 µS/cm à 25 °C). La conductivité augmente d'environ 2 % par degré : on la ramène à 25 °C.",
  experiment:
    "Mesure la solution étalon de KCl à 0,010 mol/L avec la cellule non étalonnée : l'écart vient de la constante de cellule. Étalonne la cellule, remesure. Passe à 35 °C sans compensation : la conductivité grimpe de 20 %. Mesure les solutions de 0,001 à 0,100 mol/L, trace la conductivité en fonction de la concentration et déduis la concentration de la solution inconnue.",
  params: [
    { id: "sol", label: "Solution à mesurer", min: 0, max: COND_SOLS.length - 1, step: 1, value: 3, options: COND_SOLS.map((c) => c.name) },
    { id: "T", label: "Température de la solution", min: 10, max: 40, step: 1, value: 25, unit: "°C" },
    { id: "comp", label: "Compensation de température", min: 0, max: 1, step: 1, value: 0, options: COND_COMP },
    { id: "cell", label: "Étalonnage de la cellule", min: 0, max: 1, step: 1, value: 0, options: COND_CELL },
  ],
  short: { sol: "Solution", T: "Temp.", comp: "Compens.", cell: "Cellule" },
  prop: condProp,
  init: () => ({ r: conductivite({ sol: 3, T: 25, comp: 0, cell: 0 }), setup: { sol: 3, T: 25, comp: 0, cell: 0 } }),
  update(s, v) {
    s.setup = condSetup(v);
    s.r = conductivite(s.setup);
  },
  draw(s, g, W, H) {
    const r = s.r, c = s.setup;
    title(g, W, H, "Conductimètre");
    lcd(g, W, H, r.text, 0.12, 0.22);
    const p = plot(g, { x: W * 0.12, y: H * 0.45, w: W * 0.84, h: H * 0.38 }, [0, 0.1], [0, 14], { xLabel: "concentration en KCl (mol/L)", yLabel: "mS/cm à 25 °C", nx: 5, ny: 4, fmtX: (v) => v.toFixed(2).replace(".", ",") });
    const xs: number[] = [], ys: number[] = [];
    for (let k = 0; k <= 60; k++) {
      const x = (0.1 * k) / 60;
      xs.push(x);
      ys.push(x === 0 ? 0 : kappa25(x) / 1000);
    }
    p.line(xs, ys, "#4fc3f7", 3);
    const cc = COND_SOLS[c.sol].c;
    g.fillStyle = ACC;
    g.beginPath();
    g.arc(p.px(cc), p.py(r.value / 1000), H * 0.02, 0, 7);
    g.fill();
    txt(g, H, `constante de cellule utilisée : ${fmt(r.kUsed, 3).replace(".", ",")} cm⁻¹`, W * 0.96, H * 0.95, 0.04, DIM, "right");
  },
  readout(s) {
    const r = s.r, c = s.setup;
    const out: Reading[] = [
      { label: "Conductivité lue", value: `${(r.unit === "mS/cm" ? r.value / 1000 : r.value).toFixed(r.unit === "mS/cm" ? 3 : 1).replace(".", ",")} ± ${num(r.U / (r.unit === "mS/cm" ? 1000 : 1), 2)} ${r.unit}` },
      { label: "Constante de cellule utilisée par l'appareil", value: `${num(r.kUsed, 3)} cm⁻¹` },
      { label: "Température de la solution", value: `${c.T} °C` },
    ];
    if (c.cell === 0) out.push({ label: "Cellule", value: "non étalonnée : la constante annoncée (1,00 cm⁻¹) n'est pas la sienne, étalonne dans KCl 0,010 mol/L", warn: true });
    if (c.comp === 0 && Math.abs(c.T - 25) > 1) out.push({ label: "Température", value: "non compensée : environ 2 % de plus par degré au-dessus de 25 °C", warn: true });
    return out;
  },
});
