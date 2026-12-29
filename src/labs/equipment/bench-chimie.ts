import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import {
  C_CE_NOM, CCM_ECH, CCM_ELUANTS, CCM_VOL, POLAR_MODE, POLAR_SOLS, POLAR_SPEED, POLAR_TUBE, POLAR_ZERO, RAPPORT_INV, REDOX_AGIT, REDOX_PRISE, REDOX_SOLS,
  front, plaque, potentiel, potentielLu, rotationLue, rotationVraie, type CcmSetup, type PolarSetup, type RedoxSetup,
} from "../sim/chimie";
import { ccmProp, polarimetreProp, titrationProp } from "./props-j";

const num = (x: number, d = 3) => String(Number(x.toPrecision(d))).replace(".", ",");
const fix = (x: number, d: number) => x.toFixed(d).replace(".", ",");
const sgn = (x: number, d: number) => (x >= 0 ? "+" : "−") + fix(Math.abs(x), d);
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";

/* ================================================================== dosage potentiométrique redox */
interface RedoxS { setup: RedoxSetup; key: string; pts: { V: number; E: number }[] }
const redoxSetup = (v: Record<string, number>): RedoxSetup => ({ sol: v.sol, V: v.V, prise: v.prise, agit: v.agit });
export const dosageRedox = bench<RedoxS>({
  key: "dosage-redox",
  name: "Dosage potentiométrique du fer(II) par le cérium(IV)",
  lab: "chimie",
  blurb: "Un bécher contient une prise d'essai de fer(II) acidifiée, un barreau aimanté, une électrode de platine et une électrode de référence au calomel saturé. On verse une solution de cérium(IV) à la burette et on lit la différence de potentiel au millivolt. Le potentiel varie lentement, puis saute de plus de 500 mV à l'équivalence : on lit ce volume sur la courbe, ou sur sa dérivée. Sans agitation, le potentiel fluctue de plusieurs millivolts. La solution de cérium est préparée à quelques millièmes près, et le fer(II) s'est un peu oxydé à l'air.",
  experiment:
    "Choisis la solution A et la prise de 20 mL. Verse le cérium millilitre par millilitre, relève le potentiel et trace la courbe. Resserre les points près du saut (tous les 0,1 mL) pour placer l'équivalence. Détermine le volume équivalent par la méthode des tangentes, puis par la dérivée, et déduis la concentration du fer(II). Compare avec et sans agitation. Lis le potentiel à la demi-équivalence : à quel couple correspond-il ? Dose aussi la solution B et la solution C.",
  params: [
    { id: "sol", label: "Solution de fer(II) à doser", min: 0, max: REDOX_SOLS.length - 1, step: 1, value: 0, options: REDOX_SOLS.map((x) => x.name) },
    { id: "prise", label: "Prise d'essai", min: 0, max: 1, step: 1, value: 1, options: REDOX_PRISE.map((x) => `${x} mL`) },
    { id: "agit", label: "Agitation", min: 0, max: 1, step: 1, value: 1, options: REDOX_AGIT },
    { id: "V", label: "Volume de cérium(IV) versé", min: 0, max: 40, step: 0.05, value: 0, unit: "mL" },
  ],
  short: { sol: "Solution", prise: "Prise", agit: "Agitation", V: "Volume" },
  prop: (ctx, g, s) => {
    const p = titrationProp(ctx, g);
    const st = () => ({ V: s.setup.V, agit: s.setup.agit, E: potentiel(s.setup) });
    return { update: () => p.update?.(st(), {}), tick: (dt) => p.tick?.(dt, st(), {}) };
  },
  init: () => ({ setup: { sol: 0, V: 0, prise: 1, agit: 1 }, key: "0-1-1", pts: [] }),
  update(s, v) {
    s.setup = redoxSetup(v);
    const key = `${v.sol}-${v.prise}-${v.agit}`;
    if (key !== s.key) { s.key = key; s.pts = []; }
    const V = Math.round(v.V * 20) / 20;
    const E = potentielLu(s.setup);
    const i = s.pts.findIndex((p) => Math.abs(p.V - V) < 1e-6);
    if (i >= 0) s.pts[i] = { V, E };
    else { s.pts.push({ V, E }); s.pts.sort((a, b) => a.V - b.V); }
  },
  draw(s, g, W, H) {
    title(g, W, H, REDOX_SOLS[s.setup.sol].name);
    const E = potentielLu(s.setup);
    txt(g, H, `${fix(s.setup.V, 2)} mL`, W * 0.04, H * 0.22, 0.1, ACC, "left", 700);
    txt(g, H, `${Math.round(E * 1000)} mV`, W * 0.04, H * 0.36, 0.1, "#e8f1f7", "left", 700);
    txt(g, H, "(contre l'ECS)", W * 0.04, H * 0.43, 0.04, DIM);
    txt(g, H, `${REDOX_PRISE[s.setup.prise]} mL de fer(II)`, W * 0.04, H * 0.55, 0.045, DIM);
    txt(g, H, REDOX_AGIT[s.setup.agit], W * 0.04, H * 0.62, 0.045, DIM);
    txt(g, H, `${s.pts.length} point${s.pts.length > 1 ? "s" : ""} relevé${s.pts.length > 1 ? "s" : ""}`, W * 0.04, H * 0.72, 0.045, DIM);
    const vmax = Math.max(10, Math.ceil((Math.max(...s.pts.map((p) => p.V), 1) * 1.2) / 5) * 5);
    const p = plot(g, { x: W * 0.4, y: H * 0.14, w: W * 0.55, h: H * 0.66 }, [0, vmax], [0.2, 1.3], {
      xLabel: "volume versé (mL)", yLabel: "potentiel (mV)", nx: 5, ny: 5, fmtY: (v) => String(Math.round(v * 1000)),
    });
    p.line(s.pts.map((x) => x.V), s.pts.map((x) => x.E), CYAN, 2);
    g.fillStyle = ACC;
    for (const x of s.pts) {
      g.beginPath();
      g.arc(p.px(x.V), p.py(x.E), Math.max(3, H * 0.011), 0, Math.PI * 2);
      g.fill();
    }
  },
  readout(s) {
    const out: Reading[] = [
      { label: "Burette (graduée au 0,05 mL)", value: `${fix(s.setup.V, 2)} mL de cérium(IV), concentration annoncée ${fix(C_CE_NOM, 3)} mol/L (préparée à ± 0,5 % près)` },
      { label: "Prise d'essai", value: `${REDOX_PRISE[s.setup.prise]} mL, ${REDOX_SOLS[s.setup.sol].name}, acidifiée` },
      { label: "Potentiel lu contre l'électrode au calomel saturé (résolution 1 mV)", value: `${Math.round(potentielLu(s.setup) * 1000)} mV` },
      { label: "Points relevés pour la courbe", value: String(s.pts.length) },
    ];
    if (!s.setup.agit) out.push({ label: "Agitation", value: "arrêtée : le potentiel fluctue de plusieurs millivolts et se stabilise mal", warn: true });
    return out;
  },
});

/* ================================================================== polarimètre */
interface PolS { setup: PolarSetup; t: number; running: boolean; tab: { t: number; a: number }[]; nextT: number }
const polSetup = (v: Record<string, number>): PolarSetup => ({ sol: v.sol, c: v.c, tube: v.tube, zero: v.zero, mode: v.mode });
const aNow = (s: PolS) => rotationLue(s.setup, s.setup.mode === 1 ? Math.round(s.t * 2) / 2 : 0);
export const polarimetre = bench<PolS>({
  key: "polarimetre",
  name: "Polarimètre et inversion du saccharose",
  lab: "chimie",
  blurb: "Une lampe au sodium éclaire un polariseur, un tube contenant la solution et un analyseur gradué que l'on tourne jusqu'à l'égalité de teinte. La rotation du plan de polarisation vaut α = [α]·l·c (loi de Biot) : elle dépend de la substance, de la longueur du tube en décimètres et de la concentration en grammes pour 100 mL. L'analyseur a un petit défaut de zéro, à corriger avec le tube d'eau. En présence d'acide, le saccharose s'hydrolyse en glucose et fructose : la rotation décroît, change de signe, puis se stabilise.",
  experiment:
    "Fais le zéro avec le tube d'eau. Mesure la rotation du saccharose pour six concentrations de 5 à 30 g/100 mL avec le tube de 20 cm et trace α en fonction de c : déduis le pouvoir rotatoire spécifique. Mesure la solution inconnue. Compare le glucose et le fructose : quel est le signe de chaque rotation ? Passe en mode « inversion », déclenche la réaction et relève α toutes les cinq minutes (une seconde réelle vaut une minute) : trace ln(α − α∞) en fonction du temps.",
  params: [
    { id: "sol", label: "Solution dans le tube", min: 0, max: POLAR_SOLS.length - 1, step: 1, value: 0, options: POLAR_SOLS.map((x) => x.name) },
    { id: "c", label: "Concentration préparée", min: 0, max: 30, step: 0.5, value: 20, unit: "g/100 mL" },
    { id: "tube", label: "Longueur du tube", min: 0, max: 1, step: 1, value: 1, options: POLAR_TUBE },
    { id: "zero", label: "Réglage du zéro", min: 0, max: 1, step: 1, value: 0, options: POLAR_ZERO },
    { id: "mode", label: "Mode", min: 0, max: 1, step: 1, value: 0, options: POLAR_MODE },
    { id: "go", label: "Ajouter l'acide et lancer le suivi de l'inversion", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { sol: "Solution", c: "Conc.", tube: "Tube", zero: "Zéro", mode: "Mode", go: "Lancer" },
  prop: (ctx, g, s) => {
    const p = polarimetreProp(ctx, g);
    const st = () => ({ tube: s.setup.tube, rot: rotationVraie(s.setup, Math.round(s.t * 2) / 2) + (s.setup.zero ? 0 : 0.14) });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { sol: 0, c: 20, tube: 1, zero: 0, mode: 0 }, t: 0, running: false, tab: [], nextT: 0 }),
  update(s, v, go) {
    s.setup = polSetup(v);
    if (v.mode === 0) { s.running = false; s.t = 0; s.tab = []; s.nextT = 0; }
    else if (go) { s.running = true; s.t = 0; s.tab = []; s.nextT = 0; }
  },
  step(s, dt) {
    if (!s.running) return false;
    s.t += dt * POLAR_SPEED;
    while (s.nextT <= s.t) { s.tab.push({ t: s.nextT, a: rotationLue(s.setup, s.nextT) }); s.nextT += 5; }
    if (s.t > 600) s.running = false;
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, s.setup.mode === 1 ? "Inversion du saccharose" : s.setup.sol === 3 ? "Solution inconnue" : POLAR_SOLS[s.setup.sol].name);
    const a = aNow(s);
    txt(g, H, `${sgn(a, 2)} °`, W * 0.04, H * 0.24, 0.12, ACC, "left", 700);
    txt(g, H, POLAR_TUBE[s.setup.tube], W * 0.04, H * 0.34, 0.045, DIM);
    if (s.setup.mode === 1) {
      txt(g, H, `temps : ${fix(s.t, 0)} min`, W * 0.04, H * 0.44, 0.05, "#e8f1f7", "left", 600);
      txt(g, H, s.running ? "réaction en cours" : s.t > 0 ? "suivi terminé" : "appuie sur « Lancer »", W * 0.04, H * 0.51, 0.04, DIM);
      const a0 = rotationVraie(s.setup, 0) + 0.14;
      const lo = Math.floor(Math.min(0, RAPPORT_INV * a0) - 2), hi = Math.ceil(Math.max(a0, 0) + 2);
      const tmax = Math.max(60, Math.ceil((s.t * 1.1) / 60) * 60);
      const p = plot(g, { x: W * 0.42, y: H * 0.14, w: W * 0.53, h: H * 0.66 }, [0, tmax], [lo, hi], { xLabel: "temps (min)", yLabel: "rotation (°)", nx: tmax / 60, ny: 4 });
      p.line(s.tab.map((x) => x.t), s.tab.map((x) => x.a), CYAN, 2);
      g.fillStyle = ACC;
      for (const x of s.tab) { g.beginPath(); g.arc(p.px(x.t), p.py(x.a), Math.max(3, H * 0.01), 0, Math.PI * 2); g.fill(); }
    } else {
      // cadran de l'analyseur
      const cx = W * 0.68, cy = H * 0.52, R = H * 0.34;
      g.strokeStyle = "#274456";
      g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      g.fillStyle = DIM;
      g.font = `500 ${Math.round(H * 0.04)}px system-ui, sans-serif`;
      g.textAlign = "center";
      for (let d = -180; d < 180; d += 10) {
        const t = ((d - 90) * Math.PI) / 180, len = d % 30 === 0 ? 0.14 : 0.07;
        g.beginPath(); g.moveTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R); g.lineTo(cx + Math.cos(t) * R * (1 - len), cy + Math.sin(t) * R * (1 - len)); g.stroke();
        if (d % 30 === 0) g.fillText(String(d), cx + Math.cos(t) * R * 0.74, cy + Math.sin(t) * R * 0.74 + 5);
      }
      const t = ((a - 90) * Math.PI) / 180;
      g.strokeStyle = ACC;
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t) * R * 0.95, cy + Math.sin(t) * R * 0.95); g.stroke();
      txt(g, H, "la graduation croît dans le sens des aiguilles d'une montre", cx, H * 0.93, 0.035, DIM, "center");
    }
  },
  readout(s) {
    const { setup } = s;
    const out: Reading[] = [
      { label: "Rotation lue sur l'analyseur (résolution 0,05°)", value: `${sgn(aNow(s), 2)} °` },
      { label: "Tube", value: `${POLAR_TUBE[setup.tube]} (longueur nominale ${setup.tube === 0 ? "1" : "2"} dm)` },
    ];
    if (setup.mode === 0) {
      out.push({ label: "Solution", value: setup.sol === 3 ? "saccharose, concentration à déterminer" : `${POLAR_SOLS[setup.sol].name}, ${fix(setup.c, 1)} g pour 100 mL` });
    } else {
      out.push({ label: "Solution", value: `saccharose à ${fix(setup.c, 1)} g pour 100 mL, avec de l'acide chlorhydrique` });
      out.push({ label: "Temps écoulé depuis l'ajout de l'acide", value: s.running || s.t > 0 ? `${fix(s.t, 0)} min` : "pas encore lancé : appuie sur « Lancer »" });
      if (s.tab.length) out.push({ label: "Relevés toutes les cinq minutes (t en min : α en °)", value: s.tab.slice(-12).map((x) => `${fix(x.t, 0)} : ${sgn(x.a, 2)}`).join(" ; ") });
    }
    if (!setup.zero) out.push({ label: "Zéro", value: "non fait : l'analyseur n'indique peut-être pas zéro avec le tube d'eau", warn: true });
    return out;
  },
});

/* ================================================================== chromatographie sur couche mince */
interface CcmS { setup: CcmSetup }
const ccmSetup = (v: Record<string, number>): CcmSetup => ({ eluant: v.eluant, ech: v.ech, t: v.t, vol: v.vol });
const COULEURS = ["orange", "gris-olive", "vert bleuté", "vert jaunâtre", "jaune"];
export const ccm = bench<CcmS>({
  key: "ccm",
  name: "Chromatographie sur couche mince des pigments",
  lab: "chimie",
  blurb: "Une plaque de silice est placée verticalement dans une cuve fermée où un éluant monte par capillarité. Les pigments déposés sur la ligne de dépôt montent plus ou moins vite selon leur affinité pour la silice et pour l'éluant. Le rapport frontal Rf est le quotient de la distance du centre de la tache à la ligne de dépôt par la distance du front du solvant à cette même ligne. Un éluant plus polaire entraîne tous les pigments plus haut. Un dépôt trop gros fait des taches larges qui se chevauchent.",
  experiment:
    "Dépose l'extrait d'épinards, laisse migrer 30 minutes et mesure les distances à la règle : calcule les Rf des taches. Compare avec le mélange de référence. Refais avec l'autre éluant : que deviennent les Rf et l'ordre des taches ? Identifie les pigments de l'extrait de carotte et de feuilles de laurier. Arrête la migration à différents instants : comment le front avance-t-il ? Compare un dépôt de 1 µL et de 10 µL : que devient la séparation ?",
  params: [
    { id: "eluant", label: "Éluant", min: 0, max: CCM_ELUANTS.length - 1, step: 1, value: 1, options: CCM_ELUANTS.map((x) => x.name) },
    { id: "ech", label: "Échantillon déposé", min: 0, max: CCM_ECH.length - 1, step: 1, value: 0, options: CCM_ECH.map((x) => x.name) },
    { id: "vol", label: "Volume déposé", min: 0, max: CCM_VOL.length - 1, step: 1, value: 1, options: [...CCM_VOL] },
    { id: "t", label: "Durée de migration", min: 0, max: 30, step: 0.5, value: 30, unit: "min" },
  ],
  short: { eluant: "Éluant", ech: "Dépôt", vol: "Volume", t: "Durée" },
  prop: (ctx, g, s) => {
    const p = ccmProp(ctx, g);
    const st = () => ({ front: front(s.setup.t), taches: plaque(s.setup), ligne: true });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { eluant: 1, ech: 0, t: 30, vol: 1 } }),
  update(s, v) { s.setup = ccmSetup(v); },
  draw(s, g, W, H) {
    title(g, W, H, CCM_ECH[s.setup.ech].name);
    const f = front(s.setup.t);
    const top = H * 0.12, bot = H * 0.92, cmPx = (bot - top) / 12; // plaque de 12 cm
    const x0 = W * 0.08, pw = W * 0.26;
    const yLine = bot - cmPx; // ligne de dépôt à 1 cm du bas
    g.fillStyle = "#f4f4ee";
    g.fillRect(x0, top, pw, bot - top);
    g.fillStyle = "rgba(120,130,140,0.35)";
    g.fillRect(x0, yLine - f * cmPx, pw, bot - (yLine - f * cmPx));
    g.strokeStyle = "#555";
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x0, yLine); g.lineTo(x0 + pw, yLine); g.stroke();
    if (f > 0.05) {
      g.setLineDash([6, 4]);
      g.beginPath(); g.moveTo(x0, yLine - f * cmPx); g.lineTo(x0 + pw, yLine - f * cmPx); g.stroke();
      g.setLineDash([]);
    }
    for (const t of plaque(s.setup)) {
      const r = Math.max(2, (t.diam / 10) * cmPx * 0.5);
      g.fillStyle = t.color;
      g.globalAlpha = 0.85;
      g.beginPath(); g.ellipse(x0 + pw / 2, yLine - t.d * cmPx, r * 1.3, r, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
    // règle graduée : zéro à la ligne de dépôt
    const rx = x0 + pw + W * 0.03;
    g.fillStyle = "#cfe0ea";
    g.fillRect(rx, top, W * 0.07, bot - top);
    g.strokeStyle = "#222";
    g.fillStyle = "#222";
    g.font = `600 ${Math.round(H * 0.035)}px system-ui, sans-serif`;
    g.textAlign = "left";
    for (let mm = -10; mm <= 110; mm++) {
      const y = yLine - (mm / 10) * cmPx;
      if (y < top || y > bot) continue;
      const len = mm % 10 === 0 ? W * 0.045 : mm % 5 === 0 ? W * 0.03 : W * 0.018;
      g.beginPath(); g.moveTo(rx, y); g.lineTo(rx + len, y); g.stroke();
      if (mm % 10 === 0) g.fillText(String(mm / 10), rx + W * 0.048, y + 5);
    }
    txt(g, H, "règle en cm, zéro à la ligne de dépôt", rx + W * 0.1, H * 0.2, 0.04, DIM);
    txt(g, H, `éluant : ${CCM_ELUANTS[s.setup.eluant].name}`, rx + W * 0.1, H * 0.3, 0.04, "#e8f1f7");
    txt(g, H, `migration : ${num(s.setup.t, 3)} min`, rx + W * 0.1, H * 0.4, 0.05, ACC, "left", 700);
    txt(g, H, `front du solvant : ${f > 0.01 ? fix(f, 2) + " cm" : "—"}`, rx + W * 0.1, H * 0.5, 0.05, "#e8f1f7", "left", 600);
    txt(g, H, CCM_VOL[s.setup.vol], rx + W * 0.1, H * 0.6, 0.04, DIM);
  },
  readout(s) {
    const f = front(s.setup.t);
    const out: Reading[] = [
      { label: "Éluant", value: CCM_ELUANTS[s.setup.eluant].name },
      { label: "Durée de migration", value: `${num(s.setup.t, 3)} min` },
      { label: "Front du solvant, depuis la ligne de dépôt (règle au mm)", value: f > 0.01 ? `${fix(f, 2)} cm` : "pas encore parti" },
    ];
    if (f > 0.2) {
      for (const t of plaque(s.setup)) {
        out.push({ label: `Tache ${COULEURS[t.pig]}`, value: `centre à ${fix(t.d, 2)} cm de la ligne de dépôt (± 0,05 cm), diamètre ${num(t.diam, 2)} mm` });
      }
    } else out.push({ label: "Taches", value: "toutes encore sur la ligne de dépôt" });
    return out;
  },
});
