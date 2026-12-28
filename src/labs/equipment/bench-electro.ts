import { bench, fmt, plot, title, txt } from "../bench";
import {
  CHANNELS, COUPLINGS, CS, FREQS, GBF_WAVES, HDIV, LCR_FREQS, LCR_MODES, LCR_PARTS, LOADS, LOAD_NAMES, LOAD_SETTINGS, MM_MODES, MM_RS, MM_SOURCES, MM_UNITS, MM_WIRING,
  PROBES, PSU_LOADS, PSU_R, RS, TDIVS, VDIVS, WAVES, acquire, autoMeasures, cursors, cutoff, dividerTruth, gbfOutput, gbfRms, genWave, lampVoltage, lcr, multimeter,
  partImpedance, psu, type LcrReading, type MmResult, type PsuState, type ScopeMeasures, type ScopeSetup, type Trace,
} from "../sim/benchtop";
import { FAULTS, INSTRUMENTS, exemplar, format, measure, rng } from "../sim/metrology";
import { gbfProp, lcrProp, multimeterProp, psuProp, scopeProp } from "./props-d";

const num = (x: number) => String(Number(x.toPrecision(4))).replace(".", ",");
const si = (x: number, unit: string) => {
  const pre = [[1e-12, "p"], [1e-9, "n"], [1e-6, "µ"], [1e-3, "m"], [1, ""], [1e3, "k"], [1e6, "M"]] as const;
  let best: (typeof pre)[number] = pre[0];
  for (const p of pre) if (Math.abs(x) >= p[0]) best = p;
  return `${String(Number((x / best[0]).toPrecision(3))).replace(".", ",")} ${best[1]}${unit}`;
};
const hz = (f: number) => si(f, "Hz");
const COLS = ["#ffd54f", "#4dd0e1", "#81c784", "#ff8a65"];
const DIM = "#8fb3c8";

/* ================================================================== oscilloscope numérique 4 voies */
interface ScopeState { setup: ScopeSetup; tr: Trace[]; m: ScopeMeasures[] }
const scopeSetup = (v: Record<string, number>): ScopeSetup => ({
  kind: v.kind, f: FREQS[v.f], amp: v.amp, dc: 1, R: RS[v.R], C: CS[v.C], tdiv: TDIVS[v.tdiv], vdiv: VDIVS[v.vdiv], trig: v.trig, coupling: v.cpl, probe: v.probe, x1: v.x1, x2: v.x2,
});
export const oscilloscope = bench<ScopeState>({
  key: "oscilloscope",
  name: "Oscilloscope numérique 4 voies",
  lab: "physique",
  blurb: "Un générateur (avec une composante continue de 1 V) attaque deux cellules RC. L'oscilloscope affiche ses quatre voies : le signal, la sortie passe-bas, la sortie passe-haut et un deuxième étage. Base de temps, calibre, déclenchement, couplage, sonde et curseurs se règlent comme sur l'appareil.",
  experiment:
    "Règle le déclenchement : l'image se stabilise. À la fréquence de coupure du filtre, la voie 2 vaut 0,707 de la voie 1 : mesure les deux amplitudes avec leurs incertitudes. Passe en couplage AC : la composante continue disparaît. Choisis « sonde ×10 · voie ×1 » : les amplitudes sont divisées par dix, une erreur classique. Avec un carré bien au-dessus de la coupure, le passe-bas donne un triangle.",
  params: [
    { id: "kind", label: "Forme du signal", min: 0, max: WAVES.length - 1, step: 1, value: 0, options: WAVES },
    { id: "f", label: "Fréquence du signal", min: 0, max: FREQS.length - 1, step: 1, value: 3, options: FREQS.map(hz) },
    { id: "amp", label: "Amplitude crête du signal", min: 0.5, max: 5, step: 0.1, value: 2, unit: "V" },
    { id: "R", label: "Résistance du filtre", min: 0, max: RS.length - 1, step: 1, value: 3, options: RS.map((r) => si(r, "Ω")) },
    { id: "C", label: "Condensateur du filtre", min: 0, max: CS.length - 1, step: 1, value: 2, options: CS.map((c) => si(c, "F")) },
    { id: "tdiv", label: "Base de temps (par division)", min: 0, max: TDIVS.length - 1, step: 1, value: 5, options: TDIVS.map((t) => si(t, "s")) },
    { id: "vdiv", label: "Calibre vertical (par division)", min: 0, max: VDIVS.length - 1, step: 1, value: 3, options: VDIVS.map((x) => si(x, "V")) },
    { id: "trig", label: "Niveau de déclenchement", min: -3, max: 3, step: 0.1, value: 0, unit: "div" },
    { id: "cpl", label: "Couplage d'entrée", min: 0, max: COUPLINGS.length - 1, step: 1, value: 0, options: COUPLINGS },
    { id: "probe", label: "Sonde et atténuation déclarée", min: 0, max: PROBES.length - 1, step: 1, value: 0, options: PROBES },
    { id: "x1", label: "Curseur 1", min: 0, max: HDIV, step: 0.1, value: 2, unit: "div" },
    { id: "x2", label: "Curseur 2", min: 0, max: HDIV, step: 0.1, value: 6, unit: "div" },
  ],
  short: { kind: "Forme", f: "Fréq.", amp: "Ampl.", R: "R", C: "C", tdiv: "Temps", vdiv: "Volts", trig: "Trig.", cpl: "Couplage", probe: "Sonde", x1: "X1", x2: "X2" },
  prop: scopeProp,
  init: () => ({ setup: scopeSetup({ kind: 0, f: 3, amp: 2, R: 3, C: 2, tdiv: 5, vdiv: 3, trig: 0, cpl: 0, probe: 0, x1: 2, x2: 6 }), tr: [], m: [] }),
  update(s, v) {
    s.setup = scopeSetup(v);
    s.tr = [0, 1, 2, 3].map((c) => acquire(s.setup, c));
    s.m = s.tr.map((t) => autoMeasures(t, s.setup));
  },
  bg: "#0b1318",
  draw(s, g, W, H) {
    const bx = W * 0.035, by = H * 0.1, bw = W * 0.69, bh = H * 0.8;
    g.fillStyle = "#06100f";
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = "#1f3a36";
    g.lineWidth = 1;
    for (let i = 0; i <= HDIV; i++) {
      g.beginPath();
      g.moveTo(bx + (bw * i) / HDIV, by);
      g.lineTo(bx + (bw * i) / HDIV, by + bh);
      g.stroke();
    }
    for (let j = 0; j <= 8; j++) {
      g.strokeStyle = j === 4 ? "#2e5a52" : "#1f3a36";
      g.beginPath();
      g.moveTo(bx, by + (bh * j) / 8);
      g.lineTo(bx + bw, by + (bh * j) / 8);
      g.stroke();
    }
    g.save();
    g.beginPath();
    g.rect(bx, by, bw, bh);
    g.clip();
    const n = s.tr[0]?.div.length ?? 0;
    for (let c = 3; c >= 0; c--) {
      const t = s.tr[c];
      if (!t) continue;
      g.strokeStyle = COLS[c];
      g.lineWidth = Math.max(2, H * 0.006);
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const x = bx + (bw * i) / (n - 1);
        const y = by + bh / 2 - (t.div[i] / 4) * (bh / 2);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    // curseurs
    g.setLineDash([6, 6]);
    g.strokeStyle = "#e8f1f7";
    g.lineWidth = 1.5;
    for (const x of [s.setup.x1, s.setup.x2]) {
      g.beginPath();
      g.moveTo(bx + (bw * x) / HDIV, by);
      g.lineTo(bx + (bw * x) / HDIV, by + bh);
      g.stroke();
    }
    g.setLineDash([]);
    g.restore();
    // repère de déclenchement
    const ty = by + bh / 2 - (s.setup.trig / 4) * (bh / 2);
    g.fillStyle = "#ffd54f";
    g.beginPath();
    g.moveTo(bx - 2, ty);
    g.lineTo(bx - 12, ty - 7);
    g.lineTo(bx - 12, ty + 7);
    g.fill();
    // bandeau d'état
    txt(g, H, `${si(s.setup.tdiv, "s")}/div`, bx, by + bh + H * 0.065, 0.045, "#e8f1f7", "left", 700);
    txt(g, H, `${si(s.setup.vdiv, "V")}/div · ${COUPLINGS[s.setup.coupling]}`, bx + bw * 0.33, by + bh + H * 0.065, 0.045, "#ffd54f", "left", 700);
    txt(g, H, PROBES[s.setup.probe], bx + bw, by + bh + H * 0.065, 0.04, s.setup.probe === 1 ? "#ff8a3d" : DIM, "right", 600);
    if (s.tr[0]?.clipped) txt(g, H, "SATURATION : change de calibre", bx + bw / 2, by + H * 0.06, 0.05, "#ff8a3d", "center", 700);
    // mesures automatiques
    const rx = W * 0.745;
    title(g, W, H, "Oscilloscope");
    CHANNELS.forEach((name, c) => {
      const y = H * (0.2 + c * 0.19);
      const m = s.m[c];
      g.fillStyle = COLS[c];
      g.fillRect(rx, y - H * 0.04, W * 0.01, H * 0.13);
      txt(g, H, name.split(" · ")[0], rx + W * 0.02, y, 0.05, COLS[c], "left", 700);
      txt(g, H, m?.vpp != null ? `Vpp ${num(m.vpp)} V` : "Vpp —", rx + W * 0.02, y + H * 0.06, 0.042, "#e8f1f7");
      txt(g, H, m?.freq != null ? hz(m.freq) : "f —", rx + W * 0.02, y + H * 0.115, 0.042, "#e8f1f7");
    });
  },
  readout(s, v) {
    const out: { label: string; value: string; warn?: boolean }[] = [];
    const fc = cutoff(s.setup.R, s.setup.C);
    s.m.forEach((m, c) => {
      out.push({
        label: `${CHANNELS[c]} : amplitude crête à crête`,
        value: m.vpp === null ? "—" : m.vpp < 1e-9 ? "0 V" : format(m.vpp, 2 * m.uVpp, "V"),
        warn: m.clipped,
      });
    });
    const f1 = s.m[0];
    out.push({ label: "CH1 : fréquence mesurée", value: f1.freq === null ? "pas de période complète à l'écran" : format(f1.freq, 2 * f1.uFreq, "Hz"), warn: f1.freq === null });
    if (s.m[0].vpp && s.m[1].vpp && s.m[0].vpp > 0) {
      const g = s.m[1].vpp / s.m[0].vpp;
      const ug = g * Math.hypot(s.m[0].uVpp / s.m[0].vpp, s.m[1].uVpp / s.m[1].vpp);
      out.push({ label: "Gain CH2 / CH1", value: format(g, 2 * ug) });
    }
    out.push({ label: "Fréquence de coupure théorique 1/(2πRC)", value: hz(fc) });
    const c = cursors(s.setup);
    out.push({ label: "Curseurs : Δt", value: c.f === null ? "—" : `${format(c.dt, 2 * c.u, "s")}  (1/Δt = ${hz(c.f)})` });
    if (v.probe === 1) out.push({ label: "Attention", value: "sonde ×10 déclarée ×1 : amplitudes divisées par 10", warn: true });
    out.push({ label: "Défaut évité si…", value: FAULTS.probe10().remedy });
    return out;
  },
});

/* ================================================================== générateur de fonctions */
interface GbfState { out: ReturnType<typeof gbfOutput>; mismatch: boolean; ratio: number; ph: number }
const gbfSetup = (v: Record<string, number>) => ({ kind: v.kind, vpp: v.vpp, offset: v.offset, duty: v.duty / 100, setting: v.setting, load: v.load });
export const functionGenerator = bench<GbfState>({
  key: "gbf",
  name: "Générateur de fonctions (GBF)",
  lab: "physique",
  blurb: "Générateur à sortie de 50 Ω. L'amplitude affichée n'est celle de la charge que si le réglage « 50 Ω / haute impédance » correspond à la charge réelle : sinon l'amplitude est doublée ou divisée par deux.",
  experiment:
    "Règle 4 Vpp, réglage « 50 Ω », charge réelle 50 Ω : l'amplitude réelle est 4 V. Débranche la charge (sortie à vide) : elle double. Passe en « haute impédance » avec une charge de 50 Ω : elle est divisée par deux. Essaie une charge de 1 kΩ : le facteur vaut 2 × 1000/1050. Pour les impulsions, change le rapport cyclique et mesure la valeur efficace.",
  params: [
    { id: "kind", label: "Forme d'onde", min: 0, max: GBF_WAVES.length - 1, step: 1, value: 0, options: GBF_WAVES },
    { id: "f", label: "Fréquence", min: 0, max: FREQS.length - 1, step: 1, value: 3, options: FREQS.map(hz) },
    { id: "vpp", label: "Amplitude affichée (crête à crête)", min: 0.2, max: 10, step: 0.2, value: 4, unit: "V" },
    { id: "offset", label: "Tension de décalage", min: -2, max: 2, step: 0.1, value: 0, unit: "V" },
    { id: "duty", label: "Rapport cyclique (impulsions)", min: 10, max: 90, step: 5, value: 50, unit: "%" },
    { id: "setting", label: "Réglage de charge de l'appareil", min: 0, max: 1, step: 1, value: 0, options: LOAD_SETTINGS },
    { id: "load", label: "Charge réellement branchée", min: 0, max: LOADS.length - 1, step: 1, value: 0, options: LOAD_NAMES },
  ],
  short: { kind: "Forme", f: "Fréq.", vpp: "Ampl.", offset: "Décal.", duty: "Rapport", setting: "Réglage", load: "Charge" },
  prop: gbfProp,
  init: () => ({ out: gbfOutput({ kind: 0, vpp: 4, offset: 0, duty: 0.5, setting: 0, load: 0 }), mismatch: false, ratio: 1, ph: 0 }),
  update(s, v) {
    s.out = gbfOutput(gbfSetup(v));
    s.mismatch = s.out.mismatch;
    s.ratio = s.out.ratio;
  },
  draw(s, g, W, H, v) {
    title(g, W, H, "Générateur de fonctions");
    // afficheur
    g.fillStyle = "#cfe8c8";
    g.fillRect(W * 0.04, H * 0.12, W * 0.92, H * 0.2);
    g.fillStyle = "#1e2a1a";
    g.textAlign = "left";
    g.font = `700 ${Math.round(H * 0.11)}px ui-monospace, Menlo, monospace`;
    g.fillText(`${num(v.vpp)} Vpp`, W * 0.06, H * 0.265);
    g.font = `700 ${Math.round(H * 0.075)}px ui-monospace, Menlo, monospace`;
    g.fillText(`${hz(FREQS[v.f])} · ${GBF_WAVES[v.kind]}${v.kind === 3 ? ` ${v.duty} %` : ""}`, W * 0.4, H * 0.2);
    g.font = `600 ${Math.round(H * 0.05)}px system-ui, sans-serif`;
    g.fillText(v.setting === 0 ? "Charge : 50 Ω" : "Charge : Hi-Z", W * 0.4, H * 0.295);
    // forme réellement appliquée à la charge (plein) et affichée (tireté)
    const p = plot(g, { x: W * 0.1, y: H * 0.4, w: W * 0.86, h: H * 0.44 }, [0, 2], [-10, 10], { yLabel: "V", nx: 4, ny: 4 });
    const xs: number[] = [], real: number[] = [], shown: number[] = [];
    for (let i = 0; i <= 400; i++) {
      const ph = (2 * i) / 400;
      xs.push(ph);
      const w = genWave(v.kind, ph, v.duty / 100);
      real.push((w * s.out.vpp) / 2 + s.out.offset);
      shown.push((w * v.vpp) / 2 + v.offset);
    }
    g.setLineDash([8, 8]);
    p.line(xs, shown, DIM, 2);
    g.setLineDash([]);
    p.line(xs, real, s.mismatch ? "#ffb74d" : "#4fc3f7", 4);
    txt(g, H, "tireté : valeur affichée · plein : tension réelle sur la charge", W * 0.1, H * 0.95, 0.04, DIM);
    if (s.mismatch) txt(g, H, `Amplitude réelle ${num(s.out.vpp)} V ≠ affichée`, W * 0.96, H * 0.37, 0.05, "#ffb74d", "right", 700);
  },
  readout(s, v) {
    const inst = { ...INSTRUMENTS.multimetre, resolution: 0.01, pct: 2, digits: 1, noise: 0.004, range: undefined as undefined, unit: "V" };
    const m = measure(s.out.vpp, inst, exemplar(inst, 8), rng(Math.round(v.vpp * 100) + v.load * 7 + v.setting));
    const rms = gbfRms(v.kind === 3 ? 3 : v.kind, s.out.vpp, s.out.offset, v.duty / 100);
    return [
      { label: "Amplitude affichée", value: `${num(s.out.shown)} Vpp` },
      { label: "Amplitude réelle sur la charge (mesurée)", value: format(m.value, m.U, "V"), warn: s.mismatch },
      { label: "Rapport réel / affiché", value: num(s.ratio), warn: s.mismatch },
      { label: "Décalage réel", value: `${num(s.out.offset)} V` },
      { label: "Valeur efficace (calculée)", value: `${num(rms)} V` },
      { label: "Charge", value: LOAD_NAMES[v.load] + (s.mismatch ? " : le réglage ne correspond pas" : "") , warn: s.mismatch },
      ...(s.mismatch ? [{ label: "Conseil", value: FAULTS.load50().remedy, warn: true }] : []),
    ];
  },
});

/* ================================================================== multimètre */
interface MmState { setup: Parameters<typeof multimeter>[0]; res: MmResult }
const mmSetup = (v: Record<string, number>) => ({ mode: v.mode, range: v.range, wiring: v.wiring, powered: v.powered === 1, source: v.source, E: v.E, R1: MM_RS[v.R1], R2: MM_RS[v.R2] });
export const digitalMultimeter = bench<MmState>({
  key: "multimetre",
  name: "Multimètre numérique 4 000 points",
  lab: "physique",
  blurb: "Un diviseur de tension (source, R1, R2) à mesurer en tension, en courant ou en résistance. L'appareil a une impédance d'entrée de 10 MΩ, un calibre à choisir, un fusible et une exactitude de ± (% de la lecture + chiffres) : les erreurs de branchement ont leurs vrais effets.",
  experiment:
    "Mesure la tension aux bornes de R2 au bon calibre et compare avec E·R2/(R1+R2). Choisis un calibre trop petit : « OL ». Trop grand : la résolution se dégrade. Avec R1 = R2 = 10 MΩ, le voltmètre lui-même fausse le montage. Mets le mode continu sur une source alternative, puis un ampèremètre en parallèle avec R1 = 100 Ω et 12 V : le fusible grille.",
  params: [
    { id: "mode", label: "Fonction", min: 0, max: MM_MODES.length - 1, step: 1, value: 0, options: MM_MODES },
    { id: "range", label: "Calibre (du plus petit au plus grand)", min: 0, max: 4, step: 1, value: 2, options: ["Calibre 1 (min)", "Calibre 2", "Calibre 3", "Calibre 4", "Calibre 5 (max)"] },
    { id: "wiring", label: "Branchement de l'appareil", min: 0, max: MM_WIRING.length - 1, step: 1, value: 0, options: MM_WIRING },
    { id: "powered", label: "Alimentation du montage", min: 0, max: 1, step: 1, value: 1, options: ["Éteinte", "Allumée"] },
    { id: "source", label: "Nature de la source", min: 0, max: 1, step: 1, value: 0, options: MM_SOURCES },
    { id: "E", label: "Tension de la source", min: 1, max: 12, step: 0.5, value: 10, unit: "V" },
    { id: "R1", label: "Résistance R1", min: 0, max: MM_RS.length - 1, step: 1, value: 3, options: MM_RS.map((r) => si(r, "Ω")) },
    { id: "R2", label: "Résistance R2", min: 0, max: MM_RS.length - 1, step: 1, value: 3, options: MM_RS.map((r) => si(r, "Ω")) },
  ],
  short: { mode: "Fonction", range: "Calibre", wiring: "Branch.", powered: "Alim.", source: "Source", E: "E", R1: "R1", R2: "R2" },
  prop: multimeterProp,
  init: () => {
    const setup = mmSetup({ mode: 0, range: 2, wiring: 0, powered: 1, source: 0, E: 10, R1: 3, R2: 3 });
    return { setup, res: multimeter(setup) };
  },
  update(s, v) {
    s.setup = mmSetup(v);
    s.res = multimeter(s.setup);
  },
  draw(s, g, W, H) {
    title(g, W, H, "Multimètre");
    const { setup: st, res } = s;
    // afficheur à cristaux liquides
    g.fillStyle = "#cfe8c8";
    g.fillRect(W * 0.04, H * 0.12, W * 0.52, H * 0.3);
    g.fillStyle = "#1e2a1a";
    g.textAlign = "right";
    g.font = `700 ${Math.round(H * 0.15)}px ui-monospace, Menlo, monospace`;
    const dec = Math.max(0, Math.round(-Math.log10(res.range / 4000)));
    const big = res.overload ? "OL" : res.value === null ? "—" : res.value.toFixed(dec);
    g.fillText(big.replace(".", ","), W * 0.5, H * 0.3);
    g.textAlign = "left";
    g.font = `600 ${Math.round(H * 0.052)}px system-ui, sans-serif`;
    g.fillText(`${["DC", "AC", "Ω", "A"][st.mode]}  ·  calibre ${fmt(res.range, 3)} ${MM_UNITS[st.mode]}`, W * 0.06, H * 0.385);
    // schéma du montage : source — R1 — R2, instrument sur R2 ou en série
    const y0 = H * 0.62, x0 = W * 0.08;
    g.strokeStyle = "#e8f1f7";
    g.lineWidth = 3;
    g.fillStyle = "#e8f1f7";
    g.beginPath();
    g.arc(x0 + W * 0.04, y0 + H * 0.1, H * 0.07, 0, 7);
    g.stroke();
    txt(g, H, st.source === 0 ? "E=" : "E~", x0 + W * 0.04, y0 + H * 0.115, 0.05, "#e8f1f7", "center", 700);
    const rect = (x: number, label: string) => {
      g.strokeRect(x, y0 - H * 0.03, W * 0.1, H * 0.065);
      txt(g, H, label, x + W * 0.05, y0 - H * 0.05, 0.045, DIM, "center");
    };
    g.beginPath();
    g.moveTo(x0 + W * 0.04, y0 + H * 0.03);
    g.lineTo(x0 + W * 0.04, y0);
    g.lineTo(x0 + W * 0.12, y0);
    g.moveTo(x0 + W * 0.22, y0);
    g.lineTo(x0 + W * 0.3, y0);
    g.moveTo(x0 + W * 0.4, y0);
    g.lineTo(x0 + W * 0.48, y0);
    g.lineTo(x0 + W * 0.48, y0 + H * 0.2);
    g.lineTo(x0 + W * 0.04, y0 + H * 0.2);
    g.lineTo(x0 + W * 0.04, y0 + H * 0.17);
    g.stroke();
    rect(x0 + W * 0.12, `R1 = ${si(st.R1, "Ω")}`);
    rect(x0 + W * 0.3, `R2 = ${si(st.R2, "Ω")}`);
    // instrument
    g.strokeStyle = "#ffb74d";
    g.fillStyle = "#ffb74d";
    if (st.wiring === 0) {
      g.beginPath();
      g.moveTo(x0 + W * 0.3, y0 + H * 0.035);
      g.lineTo(x0 + W * 0.3, y0 + H * 0.08);
      g.lineTo(x0 + W * 0.4, y0 + H * 0.08);
      g.lineTo(x0 + W * 0.4, y0 + H * 0.035);
      g.stroke();
      txt(g, H, st.mode === 3 ? "A" : st.mode === 2 ? "Ω" : "V", x0 + W * 0.35, y0 + H * 0.075, 0.05, "#ffb74d", "center", 700);
    } else {
      txt(g, H, "coupure : l'appareil s'intercale", x0 + W * 0.2, y0 + H * 0.085, 0.04, "#ffb74d", "center");
    }
    if (res.fault) {
      g.fillStyle = "#ffb74d";
      g.font = `600 ${Math.round(H * 0.04)}px system-ui, sans-serif`;
      g.textAlign = "left";
      const words = res.fault.split(" ");
      let line = "";
      let y = H * 0.48;
      for (const w of words) {
        if ((line + w).length > 28) {
          g.fillText(line, W * 0.6, y);
          line = "";
          y += H * 0.05;
        }
        line += w + " ";
      }
      g.fillText(line, W * 0.6, y);
    }
  },
  readout(s) {
    const t = dividerTruth(s.setup);
    const r = s.res;
    const expected = s.setup.mode === 3 ? t.i : t.v2;
    return [
      { label: "Affichage de l'appareil", value: r.text, warn: r.overload },
      { label: "Incertitude élargie de la lecture (k = 2)", value: r.U > 0 ? `± ${fmt(r.U, 2)} ${MM_UNITS[s.setup.mode]}` : "—" },
      { label: s.setup.mode === 3 ? "Courant exact du circuit E/(R1+R2)" : s.setup.mode === 2 ? "R2 exacte" : "Tension exacte aux bornes de R2", value: s.setup.mode === 2 ? si(s.setup.R2, "Ω") : `${fmt(expected, 4)} ${MM_UNITS[s.setup.mode]}` },
      ...(r.fault ? [{ label: "Erreur de manipulation", value: r.fault, warn: true }] : []),
      ...(r.value !== null && !r.fault && Math.abs(r.value - expected) > 2 * r.U + 1e-9 && s.setup.mode !== 2 ? [{ label: "Écart avec l'exact", value: "lecture incompatible : cherche l'effet de charge de l'appareil", warn: true }] : []),
    ];
  },
});

/* ================================================================== alimentation stabilisée */
interface PsuS { st: PsuState; setup: Parameters<typeof psu>[0] }
const psuSetup = (v: Record<string, number>) => ({ vset: v.vset, ilim: v.ilim, load: v.load, on: v.on === 1 });
export const labPsu = bench<PsuS>({
  key: "alimentation",
  name: "Alimentation stabilisée à limitation de courant",
  lab: "physique",
  blurb: "Alimentation de laboratoire : elle maintient la tension réglée (mode CV) tant que le courant reste sous la limite, puis limite le courant et laisse la tension s'effondrer (mode CC). Charges : résistances et lampe à filament, dont la résistance croît avec la température.",
  experiment:
    "Règle 10 V et une limite de 1 A sur 22 Ω : la sortie reste en tension constante (0,45 A). Baisse la limite à 0,2 A : elle passe en courant constant et la tension tombe à 4,4 V. Avec la lampe de 12 V, monte lentement la tension : le courant n'est pas proportionnel, car le filament chaud résiste davantage.",
  params: [
    { id: "vset", label: "Tension réglée", min: 0, max: 30, step: 0.1, value: 10, unit: "V" },
    { id: "ilim", label: "Limite de courant", min: 0.01, max: 3, step: 0.01, value: 1, unit: "A" },
    { id: "load", label: "Charge branchée", min: 0, max: PSU_LOADS.length - 1, step: 1, value: 2, options: PSU_LOADS },
    { id: "on", label: "Sortie", min: 0, max: 1, step: 1, value: 1, options: ["Éteinte", "Allumée"] },
  ],
  short: { vset: "Volts", ilim: "Limite", load: "Charge", on: "Sortie" },
  prop: psuProp,
  init: () => ({ setup: psuSetup({ vset: 10, ilim: 1, load: 2, on: 1 }), st: psu(psuSetup({ vset: 10, ilim: 1, load: 2, on: 1 })) }),
  update(s, v) {
    s.setup = psuSetup(v);
    s.st = psu(s.setup);
  },
  draw(s, g, W, H) {
    title(g, W, H, "Alimentation stabilisée");
    const { st, setup } = s;
    const seg = (x: number, label: string, value: string, unit: string, color: string) => {
      g.fillStyle = "#101a14";
      g.fillRect(x, H * 0.12, W * 0.28, H * 0.24);
      g.fillStyle = color;
      g.textAlign = "right";
      g.font = `700 ${Math.round(H * 0.11)}px ui-monospace, Menlo, monospace`;
      g.fillText(value, x + W * 0.215, H * 0.3);
      g.font = `600 ${Math.round(H * 0.07)}px system-ui, sans-serif`;
      g.textAlign = "left";
      g.fillText(unit, x + W * 0.225, H * 0.3);
      txt(g, H, label, x + W * 0.01, H * 0.17, 0.045, DIM);
    };
    seg(W * 0.04, "TENSION", st.v.toFixed(2).replace(".", ","), "V", "#7fe39a");
    seg(W * 0.34, "COURANT", st.i.toFixed(3).replace(".", ","), "A", "#ffd54f");
    // voyants
    const cc = st.mode === "CC";
    g.fillStyle = st.mode === "CV" ? "#2fb36a" : "#2a3b33";
    g.beginPath();
    g.arc(W * 0.7, H * 0.2, H * 0.04, 0, 7);
    g.fill();
    g.fillStyle = cc ? "#e0533d" : "#3b2a28";
    g.beginPath();
    g.arc(W * 0.7, H * 0.31, H * 0.04, 0, 7);
    g.fill();
    txt(g, H, "CV tension constante", W * 0.73, H * 0.215, 0.045, "#e8f1f7");
    txt(g, H, "CC courant limité", W * 0.73, H * 0.325, 0.045, "#e8f1f7");
    // caractéristique tension-courant
    const p = plot(g, { x: W * 0.1, y: H * 0.47, w: W * 0.86, h: H * 0.36 }, [0, 3.2], [0, 32], { xLabel: "courant (A)", yLabel: "tension (V)", nx: 4, ny: 4 });
    p.line([0, setup.ilim, setup.ilim], [setup.vset, setup.vset, 0], "#4fc3f7", 3);
    const lx: number[] = [], ly: number[] = [];
    for (let k = 0; k <= 80; k++) {
      const i = (3.2 * k) / 80;
      lx.push(i);
      ly.push(setup.load === 5 ? lampVoltage(i) : i * PSU_R[setup.load]);
    }
    p.line(lx, ly, "#ffb74d", 3);
    if (st.mode !== "OFF") {
      g.fillStyle = "#e8f1f7";
      g.beginPath();
      g.arc(p.px(st.i), p.py(st.v), H * 0.018, 0, 7);
      g.fill();
    }
    txt(g, H, "source", W * 0.14, H * 0.53, 0.04, "#4fc3f7", "left", 700);
    txt(g, H, "charge", W * 0.7, H * 0.64, 0.04, "#ffb74d", "left", 700);
    txt(g, H, "le point blanc est le point de fonctionnement", W * 0.96, H * 0.93, 0.04, DIM, "right");
  },
  readout(s, v) {
    const { st } = s;
    const vi = { resolution: 0.01, pct: 0.5, digits: 2, noise: 0.002, unit: "V" };
    const ii = { resolution: 0.001, pct: 1, digits: 2, noise: 0.0005, unit: "A" };
    const rand = rng(Math.round(v.vset * 10) * 13 + Math.round(v.ilim * 100) + v.load);
    const mv = measure(st.v, vi, exemplar(vi, 2), rand);
    const mi = measure(st.i, ii, exemplar(ii, 3), rand);
    return [
      { label: "Mode de fonctionnement", value: st.mode === "OFF" ? "sortie éteinte" : st.mode === "CV" ? "tension constante (CV)" : "courant limité (CC)", warn: st.mode === "CC" },
      { label: "Tension de sortie", value: st.mode === "OFF" ? "0 V" : format(mv.value, mv.U, "V") },
      { label: "Courant de sortie", value: st.mode === "OFF" ? "0 A" : format(mi.value, mi.U, "A") },
      { label: "Puissance fournie", value: `${num(st.p)} W` },
      { label: "Résistance vue par la source V/I", value: st.i > 0 ? `${num(st.v / st.i)} Ω` : "—" },
      { label: "Charge", value: PSU_LOADS[v.load] + (v.load === 5 ? " : la résistance dépend de la température" : "") },
    ];
  },
});

/* ================================================================== RLC-mètre */
interface LcrS { r: LcrReading; seed: number; part: number; f: number }
export const lcrMeter = bench<LcrS>({
  key: "rlc-metre",
  name: "RLC-mètre (pont d'impédance)",
  lab: "physique",
  blurb: "Un pont qui mesure l'impédance d'un composant réel à une fréquence de test et l'écrit comme une inductance, une capacité ou une résistance, en modèle série ou parallèle. Les composants ont leurs défauts : résistance du fil, inductance des pattes, capacité parasite, pertes du diélectrique.",
  experiment:
    "Mesure la bobine de 10 mH à 1 kHz, puis à 100 kHz : elle paraît plus grande, car sa capacité parasite la rapproche de son autorésonance (≈ 411 kHz). Mesure le condensateur électrolytique : sa perte D est élevée, et les modèles série et parallèle donnent des valeurs différentes. Compare deux exemplaires du même composant : chacun a sa propre tolérance.",
  params: [
    { id: "part", label: "Composant à mesurer", min: 0, max: LCR_PARTS.length - 1, step: 1, value: 1, options: LCR_PARTS },
    { id: "freq", label: "Fréquence de test", min: 0, max: LCR_FREQS.length - 1, step: 1, value: 1, options: LCR_FREQS.map(hz) },
    { id: "mode", label: "Modèle équivalent", min: 0, max: 1, step: 1, value: 0, options: LCR_MODES },
    { id: "seed", label: "Exemplaire n°", min: 1, max: 20, step: 1, value: 1 },
  ],
  short: { part: "Composant", freq: "Fréq.", mode: "Modèle", seed: "N°" },
  prop: lcrProp,
  init: () => ({ r: lcr(1, 1000, false, 1), seed: 1, part: 1, f: 1000 }),
  update(s, v) {
    s.part = v.part;
    s.seed = v.seed;
    s.f = LCR_FREQS[v.freq];
    s.r = lcr(v.part, s.f, v.mode === 1, v.seed);
  },
  draw(s, g, W, H, v) {
    title(g, W, H, "RLC-mètre");
    g.fillStyle = "#cfe8c8";
    g.fillRect(W * 0.04, H * 0.12, W * 0.92, H * 0.22);
    g.fillStyle = "#1e2a1a";
    g.textAlign = "left";
    g.font = `700 ${Math.round(H * 0.095)}px ui-monospace, Menlo, monospace`;
    g.fillText(s.r.text, W * 0.06, H * 0.24);
    g.font = `600 ${Math.round(H * 0.055)}px ui-monospace, Menlo, monospace`;
    g.fillText(s.r.second, W * 0.06, H * 0.31);
    // |Z|(f) du composant : échelle log-log, avec la fréquence de test
    const lf: number[] = [], lz: number[] = [];
    for (let k = 0; k <= 90; k++) {
      const x = 1.7 + ((7.5 - 1.7) * k) / 90;
      lf.push(x);
      lz.push(Math.log10(Math.hypot(...partImpedance(v.part, 10 ** x, v.seed))));
    }
    const lo = Math.floor(Math.min(...lz)), hi = Math.ceil(Math.max(...lz));
    const p = plot(g, { x: W * 0.1, y: H * 0.43, w: W * 0.86, h: H * 0.4 }, [1.7, 7.5], [lo, Math.max(hi, lo + 1)], {
      xLabel: "fréquence",
      yLabel: "|Z| (Ω)",
      nx: 6,
      ny: Math.max(hi, lo + 1) - lo,
      fmtX: (x) => hz(10 ** x).replace(" ", ""),
      fmtY: (y) => `10^${Math.round(y)}`,
    });
    p.line(lf, lz, "#4fc3f7", 3);
    const fx = Math.log10(s.f);
    g.strokeStyle = "#ffb74d";
    g.lineWidth = 2;
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(p.px(fx), H * 0.43);
    g.lineTo(p.px(fx), H * 0.83);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "#e8f1f7";
    g.beginPath();
    g.arc(p.px(fx), p.py(Math.log10(s.r.z)), H * 0.018, 0, 7);
    g.fill();
    txt(g, H, `phase ${num(s.r.phase)} °`, W * 0.96, H * 0.93, 0.045, DIM, "right");
  },
  readout(s, v) {
    const odd = (v.part === 0 && s.r.kind !== "R") || (v.part === 1 && s.r.kind !== "L") || (v.part >= 2 && s.r.kind !== "C");
    const nominal = ["1 kΩ", "10 mH", "100 nF", "100 µF"][v.part];
    return [
      { label: "Lecture", value: s.r.text },
      { label: "Pertes", value: s.r.second },
      { label: "Facteur de qualité Q = 1/D", value: num(s.r.q) },
      { label: "Module de l'impédance |Z|", value: si(s.r.z, "Ω") },
      { label: "Déphasage", value: `${num(s.r.phase)} °` },
      { label: "Valeur nominale", value: nominal },
      ...(odd ? [{ label: "Attention", value: "au-delà de son autorésonance, le composant ne se comporte plus comme sa valeur nominale", warn: true }] : []),
    ];
  },
});
