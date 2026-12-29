import { bench, title, txt } from "../bench";
import type { Reading } from "../kit";
import {
  BALLS, DISQUE, M_CROCHET, M_MASSELOTTE, RES_AMORT, RES_MODE, SPRINGS, TORS_CHARGE, TORS_FILS, X_LIM,
  allongement, amplitudeApres, chronoChute, chronoRes, chronoTors, dFilLu, lectureRegle, lectureVide, periodeTorsion, resDyn,
  type ChuteSetup, type ResSetup, type TorsSetup,
} from "../sim/meca";
import { chuteProp, ressortProp, torsionProp } from "./props-h";

const num = (x: number, d = 3) => String(Number(x.toPrecision(d))).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";

/* ================================================================== ressort */
interface ResS { setup: ResSetup; mode: number; n: number; el: number; running: boolean; last: number | null; hist: number[] }
const resSetup = (v: Record<string, number>): ResSetup => ({ ressort: v.ressort, m: v.m, amort: v.amort });
const oscX = (s: ResS) => {
  if (!s.running) return 0;
  const d = resDyn(s.setup);
  const w = (2 * Math.PI) / d.T;
  const w0 = (2 * Math.PI) / d.T0;
  return 0.04 * Math.exp(-d.zeta * w0 * s.el) * Math.cos(w * s.el);
};
export const ressort = bench<ResS>({
  key: "ressort",
  name: "Ressort : loi de Hooke et oscillations",
  lab: "physique",
  blurb: "Un ressort suspendu à une potence, avec un crochet de 10 g, des masses marquées et une règle graduée au millimètre dont le zéro n'est pas au bout du ressort. En statique, l'allongement est proportionnel à la masse tant qu'on reste dans le domaine élastique. En dynamique, la période dépend de la masse et d'un tiers de celle du ressort ; un godet d'huile amortit les oscillations. Le chronomètre est tenu à la main. Les trois ressorts ont des raideurs différentes, à mesurer.",
  experiment:
    "Accroche des masses de 20 à 200 g et lis la position du crochet sur la règle : trace l'allongement en fonction de la masse. Écarte ensuite le ressort et chronomètre dix oscillations : la période change avec la masse. Trace T² en fonction de m. Compare les deux raideurs. Charge le ressort souple à 500 g : il dépasse sa limite élastique. Mets le godet d'huile et regarde l'amplitude diminuer.",
  params: [
    { id: "ressort", label: "Ressort", min: 0, max: SPRINGS.length - 1, step: 1, value: 1, options: SPRINGS.map((x) => x.name) },
    { id: "m", label: "Masse accrochée (en plus du crochet de 10 g)", min: 0, max: 500, step: 10, value: 100, unit: "g" },
    { id: "mode", label: "Mode", min: 0, max: 1, step: 1, value: 0, options: RES_MODE },
    { id: "amort", label: "Amortissement", min: 0, max: 1, step: 1, value: 0, options: RES_AMORT },
    { id: "go", label: "Écarter de 4 cm et lâcher, chronométrer dix oscillations", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { ressort: "Ressort", m: "Masse", mode: "Mode", amort: "Amortir", go: "Lâcher" },
  prop: (ctx, g, s) => {
    const p = ressortProp(ctx, g);
    const st = () => ({ x: allongement(s.setup), osc: oscX(s), m: s.setup.m });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { ressort: 1, m: 100, amort: 0 }, mode: 0, n: 0, el: 0, running: false, last: null, hist: [] }),
  update(s, v, go) {
    s.setup = resSetup(v);
    s.mode = v.mode;
    if (go) {
      s.n += 1;
      s.el = 0;
      s.running = v.mode === 1;
      s.last = chronoRes(s.setup, s.n);
      s.hist = [...s.hist, s.last].slice(-6);
    }
    if (v.mode === 0) s.running = false;
  },
  step(s, dt) {
    if (!s.running) return false;
    s.el += dt;
    if (s.el > 40) s.running = false;
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, SPRINGS[s.setup.ressort].name);
    const x0 = W * 0.16, top = H * 0.14, bot = H * 0.92;
    // règle verticale : 0 à 60 cm, descendant
    g.strokeStyle = "#274456";
    g.fillStyle = DIM;
    g.font = `500 ${Math.round(H * 0.04)}px system-ui, sans-serif`;
    g.textAlign = "right";
    for (let c = 0; c <= 60; c += 5) {
      const y = top + ((bot - top) * c) / 60;
      g.beginPath();
      g.moveTo(x0 + W * 0.05, y);
      g.lineTo(x0 + W * 0.09, y);
      g.stroke();
      g.fillText(String(c), x0 + W * 0.045, y + 4);
    }
    const read = lectureRegle(s.setup);
    const yOsc = top + ((bot - top) * (read + oscX(s) * 100)) / 60;
    g.strokeStyle = "#aeb6bb";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0 + W * 0.13, top);
    for (let i = 0; i <= 18; i++) g.lineTo(x0 + W * 0.13 + (i % 2 ? 7 : -7), top + ((yOsc - 14 - top) * i) / 18);
    g.stroke();
    g.fillStyle = "#8a949a";
    g.fillRect(x0 + W * 0.13 - 16, yOsc - 14, 32, 28);
    const X = W * 0.52;
    if (s.mode === 0) {
      txt(g, H, `lecture : ${num(read, 4)} cm`, X, H * 0.28, 0.075, ACC, "left", 700);
      txt(g, H, `masse accrochée : ${s.setup.m} g`, X, H * 0.42, 0.055, "#e8f1f7", "left", 600);
      txt(g, H, `crochet seul : ${num(lectureVide(s.setup.ressort), 4)} cm`, X, H * 0.54, 0.05, DIM);
    } else {
      txt(g, H, s.last === null ? "lâche le ressort" : `10 oscillations : ${num(s.last, 4)} s`, X, H * 0.26, 0.065, ACC, "left", 700);
      txt(g, H, `lâchers : ${s.n}`, X, H * 0.38, 0.05, DIM);
      s.hist.forEach((t, i) => txt(g, H, `${i + 1}.  ${num(t, 4)} s`, X, H * (0.5 + i * 0.07), 0.045, "#e8f1f7"));
    }
  },
  readout(s) {
    const { setup } = s;
    const out: Reading[] = [
      { label: "Masse accrochée (masses marquées)", value: `${setup.m} g, en plus du crochet de ${num(M_CROCHET * 1000, 3)} g` },
    ];
    if (s.mode === 0) {
      out.push({ label: "Lecture de la règle (position du crochet)", value: `${num(lectureRegle(setup), 4)} cm (règle graduée au mm, ± 0,05 cm)` });
      out.push({ label: "Lecture avec le crochet seul", value: `${num(lectureVide(setup.ressort), 4)} cm (le zéro de la règle n'est pas au bout du ressort)` });
      if (allongement(setup) > X_LIM) out.push({ label: "Ressort", value: "au-delà de sa limite élastique : il se déforme, l'allongement n'est plus proportionnel à la masse", warn: true });
    } else {
      out.push({ label: "Dernier temps de dix oscillations (chronomètre à main, 0,01 s)", value: s.last === null ? "aucun : appuie sur « Lâcher »" : `${num(s.last, 4)} s` });
      if (s.hist.length) out.push({ label: "Derniers temps", value: s.hist.map((t) => num(t, 4)).join(" ; ") + " s" });
      out.push({ label: "Amplitude lue à la règle (lâcher à 4,0 cm)", value: [0, 5, 10, 20].map((n) => `après ${n} oscillations : ${num(amplitudeApres(setup, n), 3)} cm`).join(" ; ") });
    }
    out.push({ label: "Amortissement", value: RES_AMORT[setup.amort] });
    return out;
  },
});

/* ================================================================== chute libre */
interface ChuteS { setup: ChuteSetup; n: number; falling: boolean; el: number; prog: number; last: number | null; hist: number[] }
const chuteSetup = (v: Record<string, number>): ChuteSetup => ({ bille: v.bille, h: v.h });
export const chuteLibre = bench<ChuteS>({
  key: "chute-libre",
  name: "Chute libre et chronomètre électronique",
  lab: "physique",
  blurb: "Une bille est tenue par un électro-aimant, puis lâchée : le compteur part à l'instant où on coupe le courant et s'arrête quand le bas de la bille coupe un faisceau infrarouge, à la hauteur lue sur la règle verticale. Deux défauts classiques : l'électro-aimant retient la bille quelques millisecondes après la coupure, et la hauteur de chute n'est pas la graduation lue (la bille a un diamètre). La résistance de l'air pèse peu sur l'acier, beaucoup sur une balle légère.",
  experiment:
    "Lâche la bille d'acier plusieurs fois à 80 cm : le compteur affiche des durées qui varient de quelques dixièmes de milliseconde. Calcule g avec h et t. Fais la même chose à 40, 60, 100 et 120 cm et trace h en fonction de t² : l'ordonnée à l'origine n'est pas nulle. Essaie la balle de tennis de table et la balle de mousse : g semble plus petit.",
  params: [
    { id: "bille", label: "Bille", min: 0, max: BALLS.length - 1, step: 1, value: 0, options: BALLS.map((b) => b.name) },
    { id: "h", label: "Hauteur lue sur la règle (du bas de l'électro-aimant au faisceau)", min: 10, max: 150, step: 0.1, value: 80, unit: "cm" },
    { id: "go", label: "Couper l'électro-aimant et lâcher la bille", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { bille: "Bille", h: "Hauteur", go: "Lâcher" },
  prop: (ctx, g, s) => {
    const p = chuteProp(ctx, g);
    const st = () => ({ prog: s.prog * s.prog, h: s.setup.h, bille: s.setup.bille, falling: s.falling });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { bille: 0, h: 80 }, n: 0, falling: false, el: 0, prog: 0, last: null, hist: [] }),
  update(s, v, go) {
    s.setup = chuteSetup(v);
    if (go) {
      s.n += 1;
      s.falling = true;
      s.el = 0;
      s.prog = 0.001;
    } else if (!s.falling) s.prog = 0;
  },
  step(s, dt) {
    if (!s.falling) return false;
    s.el += dt;
    s.prog = Math.min(1, s.el / 0.9);
    if (s.prog >= 1) {
      s.falling = false;
      s.last = chronoChute(s.setup, s.n);
      s.hist = [...s.hist, s.last].slice(-8);
    }
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, "Chute libre · compteur au 0,1 ms");
    const x0 = W * 0.18, top = H * 0.14, bot = H * 0.92;
    g.fillStyle = "#16303f";
    g.fillRect(x0 - 4, top, 8, bot - top);
    g.fillStyle = "#8fb3c8";
    g.fillRect(x0 - 22, top - 8, 44, 14);
    const yG = top + (bot - top) * 0.08 + ((bot - top) * 0.88 * (s.setup.h - 10)) / 140;
    g.fillStyle = "#ff8a65";
    g.fillRect(x0 - 28, yG, 56, 4);
    txt(g, H, `${num(s.setup.h, 4)} cm`, x0 + 40, yG + 5, 0.045, "#ff8a65");
    const yb = top + 14 + (yG - top - 14) * (s.prog * s.prog);
    g.fillStyle = "#dfe6ea";
    g.beginPath();
    g.arc(x0, yb + 6, [4, 8, 10][s.setup.bille], 0, 7);
    g.fill();
    const X = W * 0.52;
    g.fillStyle = "#cfe8c8";
    g.fillRect(X, H * 0.16, W * 0.42, H * 0.2);
    g.fillStyle = "#1e2a1a";
    g.font = `700 ${Math.round(H * 0.12)}px ui-monospace, Menlo, monospace`;
    g.textAlign = "left";
    g.fillText(s.last === null ? "0.0000" : s.last.toFixed(4), X + W * 0.02, H * 0.3);
    txt(g, H, "s", X + W * 0.4, H * 0.34, 0.05, "#1e2a1a", "right", 700);
    txt(g, H, `lâchers : ${s.n}`, X, H * 0.46, 0.05, DIM);
    s.hist.forEach((t, i) => txt(g, H, `${i + 1}.  ${t.toFixed(4)} s`, X, H * (0.56 + i * 0.05), 0.04, "#e8f1f7"));
  },
  readout(s) {
    const { setup } = s;
    const b = BALLS[setup.bille];
    const out: Reading[] = [
      { label: "Bille", value: `${b.name} : diamètre ${num(b.d, 3)} ± 0,01 mm, masse ${num(b.m, 3)} g` },
      { label: "Hauteur lue sur la règle", value: `${num(setup.h, 4)} cm ± 0,1 cm (du bas de l'électro-aimant au faisceau)` },
      { label: "Lâchers effectués", value: String(s.n) },
    ];
    if (s.last !== null) out.push({ label: "Dernier temps affiché", value: `${s.last.toFixed(4).replace(".", ",")} s` });
    if (s.hist.length) out.push({ label: "Derniers temps", value: s.hist.map((t) => t.toFixed(4).replace(".", ",")).join(" ; ") + " s" });
    return out;
  },
});

/* ================================================================== pendule de torsion */
interface TorsS { setup: TorsSetup; n: number; el: number; running: boolean; last: number | null; hist: number[] }
const torsSetup = (v: Record<string, number>): TorsSetup => ({ fil: v.fil, L: v.L, charge: v.charge });
const angle = (s: TorsS) => (s.running ? 0.5 * Math.cos((2 * Math.PI * s.el) / periodeTorsion(s.setup)) : 0);
export const penduleTorsion = bench<TorsS>({
  key: "pendule-torsion",
  name: "Pendule de torsion",
  lab: "physique",
  blurb: "Un disque d'acier est suspendu à un fil d'acier tendu : en le tournant puis en le lâchant, il oscille avec la période T = 2π√(I/C). I est le moment d'inertie du disque (½MR², plus deux masselottes éventuelles) et C la constante de torsion du fil, C = Gπd⁴/(32L), qui dépend du module de cisaillement G de l'acier. La longueur du fil et son diamètre se règlent. Le diamètre intervient à la puissance 4 : c'est lui qui domine l'incertitude sur G.",
  experiment:
    "Mesure le diamètre du fil au micromètre, la masse et le diamètre du disque. Chronomètre dix oscillations avec le fil de 0,50 mm à 40 cm : déduis C. Change la longueur du fil : T² est-il proportionnel à L ? Passe au fil de 0,80 mm. Ajoute les deux masselottes à 3 puis 5 cm de l'axe et vérifie le théorème de Huygens-Steiner. Déduis le module de cisaillement de l'acier.",
  params: [
    { id: "fil", label: "Fil", min: 0, max: TORS_FILS.length - 1, step: 1, value: 0, options: TORS_FILS.map((f) => f.name) },
    { id: "L", label: "Longueur du fil", min: 20, max: 80, step: 5, value: 40, unit: "cm" },
    { id: "charge", label: "Charge sur le disque", min: 0, max: TORS_CHARGE.length - 1, step: 1, value: 0, options: TORS_CHARGE },
    { id: "go", label: "Tourner le disque et lâcher, chronométrer dix oscillations", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { fil: "Fil", L: "Longueur", charge: "Charge", go: "Lâcher" },
  prop: (ctx, g, s) => {
    const p = torsionProp(ctx, g);
    const st = () => ({ angle: angle(s), L: s.setup.L, fil: s.setup.fil, charge: s.setup.charge });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { fil: 0, L: 40, charge: 0 }, n: 0, el: 0, running: false, last: null, hist: [] }),
  update(s, v, go) {
    s.setup = torsSetup(v);
    if (go) {
      s.n += 1;
      s.el = 0;
      s.running = true;
      s.last = chronoTors(s.setup, s.n);
      s.hist = [...s.hist, s.last].slice(-6);
    }
  },
  step(s, dt) {
    if (!s.running) return false;
    s.el += dt;
    if (s.el > 60) s.running = false;
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, "Pendule de torsion");
    const cx = W * 0.26, cy = H * 0.52, R = H * 0.3;
    g.strokeStyle = "#8fb3c8";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, R, 0, 7);
    g.stroke();
    const a = angle(s);
    g.strokeStyle = ACC;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - R * Math.cos(a), cy - R * Math.sin(a));
    g.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
    g.stroke();
    if (s.setup.charge > 0) {
      const r = (R * [0, 0.03, 0.05][s.setup.charge]) / 0.06;
      g.fillStyle = "#6f777c";
      for (const sg of [1, -1]) {
        g.beginPath();
        g.arc(cx + sg * r * Math.cos(a), cy + sg * r * Math.sin(a), 9, 0, 7);
        g.fill();
      }
    }
    const X = W * 0.56;
    txt(g, H, s.last === null ? "lâche le disque" : `10 oscillations : ${num(s.last, 4)} s`, X, H * 0.26, 0.06, ACC, "left", 700);
    txt(g, H, `lâchers : ${s.n}`, X, H * 0.38, 0.05, DIM);
    s.hist.forEach((t, i) => txt(g, H, `${i + 1}.  ${num(t, 4)} s`, X, H * (0.5 + i * 0.07), 0.045, "#e8f1f7"));
  },
  readout(s) {
    const { setup } = s;
    const out: Reading[] = [
      { label: "Fil", value: `${TORS_FILS[setup.fil].name} : diamètre lu au micromètre ${num(dFilLu(setup.fil), 4)} mm ± 0,005 mm` },
      { label: "Longueur du fil", value: `${setup.L} cm ± 0,2 cm` },
      { label: "Disque d'acier", value: `masse ${num(DISQUE.M, 4)} kg ± 0,001 kg, diamètre ${num(DISQUE.R * 2000, 4)} mm ± 0,1 mm` },
      { label: "Charge", value: setup.charge === 0 ? "aucune" : `deux masselottes de ${num(M_MASSELOTTE * 1000, 3)} g ± 0,1 g, à ${setup.charge === 1 ? 3 : 5} cm ± 0,1 cm de l'axe` },
      { label: "Dernier temps de dix oscillations (chronomètre à main, 0,01 s)", value: s.last === null ? "aucun : appuie sur « Lâcher »" : `${num(s.last, 4)} s` },
    ];
    if (s.hist.length) out.push({ label: "Derniers temps", value: s.hist.map((t) => num(t, 4)).join(" ; ") + " s" });
    return out;
  },
});
