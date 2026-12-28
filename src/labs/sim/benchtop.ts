/**
 * Instruments de paillasse d'électronique : oscilloscope, générateur de fonctions, multimètre, alimentation stabilisée, RLC-mètre.
 * Calcul pur (sans rendu), testé. Les défauts d'appareil et les erreurs de manipulation passent par `metrology.ts`.
 */
import { FAULTS, combine, resolutionU, uniform, rng, type Instrument, measure, exemplar, format } from "./metrology";

// ======================================================= signaux
export const WAVES = ["Sinus", "Carré", "Triangle"] as const;
export type Complex = [number, number];
const cmul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const cdiv = (a: Complex, b: Complex): Complex => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const cabs = (a: Complex) => Math.hypot(a[0], a[1]);
const carg = (a: Complex) => Math.atan2(a[1], a[0]);

/** Série de Fourier d'un signal périodique d'amplitude 1 : somme des a·sin(k·ω·t). 61 harmoniques : amplitude des fronts exacte à ~2 %. */
export function harmonics(kind: number, n = 61): { k: number; a: number }[] {
  if (kind === 0) return [{ k: 1, a: 1 }];
  const h: { k: number; a: number }[] = [];
  for (let k = 1; k <= n; k += 2) h.push({ k, a: kind === 1 ? 4 / (Math.PI * k) : ((8 / (Math.PI * Math.PI)) * (k % 4 === 1 ? 1 : -1)) / (k * k) });
  return h;
}

/** Cellule du premier ordre RC. */
export const lowPass = (tau: number) => (w: number): Complex => cdiv([1, 0], [1, w * tau]);
export const highPass = (tau: number) => (w: number): Complex => cdiv([0, w * tau], [1, w * tau]);
export const lowPass2 = (tau: number) => (w: number): Complex => cmul(lowPass(tau)(w), lowPass(tau)(w));
export const identity = (): Complex => [1, 0];
export type Filter = (w: number) => Complex;

/** Tension en régime établi à la sortie d'un filtre linéaire, pour un signal d'amplitude `amp` (crête) et de composante continue `dc`. */
export function filtered(kind: number, f: number, amp: number, dc: number, H: Filter, t: number): number {
  const w = 2 * Math.PI * f;
  let y = dc * H(0)[0];
  for (const { k, a } of harmonics(kind)) {
    const h = H(k * w);
    y += amp * a * cabs(h) * Math.sin(k * w * t + carg(h));
  }
  return y;
}

// ======================================================= oscilloscope
export const TDIVS = [1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2] as const;
export const VDIVS = [0.1, 0.2, 0.5, 1, 2, 5] as const;
export const FREQS = [100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5] as const;
export const RS = [100, 220, 470, 1e3, 2.2e3, 4.7e3, 1e4] as const;
export const CS = [1e-9, 1e-8, 1e-7, 1e-6] as const;
export const PROBES = ["Sonde ×1 · voie ×1", "Sonde ×10 · voie ×1", "Sonde ×10 · voie ×10"] as const;
export const COUPLINGS = ["DC", "AC", "Masse"] as const;
export const SCOPE_N = 1200;
export const HDIV = 12;
export const SCOPE_LSB = 1 / 32; // 8 bits : 32 niveaux par division

export interface ScopeSetup {
  kind: number;
  f: number;
  amp: number;
  /** Composante continue du signal d'essai. */
  dc: number;
  R: number;
  C: number;
  tdiv: number;
  vdiv: number;
  /** Niveau de déclenchement en divisions. */
  trig: number;
  coupling: number;
  probe: number;
  /** Curseurs en divisions horizontales. */
  x1: number;
  x2: number;
}

export interface Trace {
  /** Tension affichée (V, déjà corrigée du facteur de sonde déclaré) pour chaque point. */
  v: Float32Array;
  /** Position verticale en divisions (limitée à ±4). */
  div: Float32Array;
  clipped: boolean;
}

/** Voies : 0 = signal du GBF, 1 = sortie passe-bas RC, 2 = sortie passe-haut CR, 3 = deuxième étage passe-bas. */
export const CHANNELS = ["CH1 · signal", "CH2 · passe-bas RC", "CH3 · passe-haut CR", "CH4 · 2ᵉ ordre"] as const;
export function channelFilter(ch: number, tau: number): Filter {
  return [identity, lowPass(tau), highPass(tau), lowPass2(tau)][ch];
}

/** Rapport entre la tension réellement atteinte et celle que l'oscilloscope croit lire (sonde réelle / sonde déclarée). */
export function probeScale(probe: number): number {
  // 0 : sonde ×1 déclarée ×1 → 1 ; 1 : sonde ×10 déclarée ×1 → 0,1 (la voie ne corrige pas l'atténuation) ; 2 : sonde ×10 déclarée ×10 → la voie rétablit le facteur : 1
  return probe === 1 ? FAULTS.probe10().apply(1) : 1;
}

/** Instant de déclenchement : premier front montant de la voie 1 qui passe par le niveau, au-delà d'une période de chauffe. */
export function triggerTime(s: ScopeSetup): number {
  const T = 1 / s.f;
  const level = s.trig * s.vdiv;
  const sig = (t: number) => filtered(s.kind, s.f, s.amp, s.dc, identity, t) - (s.coupling === 1 ? s.dc : 0);
  const steps = 800;
  let prev = sig(0);
  for (let i = 1; i <= steps; i++) {
    const t = (T * i) / steps;
    const cur = sig(t);
    if (prev < level && cur >= level) return t - (T / steps) * ((cur - level) / (cur - prev));
    prev = cur;
  }
  return 0;
}

export function acquire(s: ScopeSetup, ch: number): Trace {
  const tau = s.R * s.C;
  const H = channelFilter(ch, tau);
  const t0 = triggerTime(s);
  const span = HDIV * s.tdiv;
  const v = new Float32Array(SCOPE_N);
  const div = new Float32Array(SCOPE_N);
  const sc = probeScale(s.probe);
  let clipped = false;
  for (let i = 0; i < SCOPE_N; i++) {
    const t = t0 + (span * i) / (SCOPE_N - 1);
    let u = filtered(s.kind, s.f, s.amp, s.dc, H, t);
    if (s.coupling === 1) u -= s.dc * H(0)[0];
    if (s.coupling === 2) u = 0;
    const shown = u * sc;
    v[i] = shown;
    let d = shown / s.vdiv;
    if (Math.abs(d) > 4) {
      d = Math.sign(d) * 4;
      clipped = true;
    }
    div[i] = Math.round(d / SCOPE_LSB) * SCOPE_LSB;
  }
  return { v, div, clipped };
}

export interface ScopeMeasures {
  vpp: number | null;
  uVpp: number;
  vmean: number;
  vrms: number;
  freq: number | null;
  uFreq: number;
  clipped: boolean;
}

/** Mesures automatiques sur ce qui est affiché (comme un vrai oscilloscope : sur la fenêtre à l'écran, pas sur le signal idéal). */
export function autoMeasures(tr: Trace, s: ScopeSetup): ScopeMeasures {
  const n = tr.div.length;
  const volts = Array.from(tr.div, (d) => d * s.vdiv);
  let hi = -Infinity, lo = Infinity, sum = 0;
  for (const x of volts) {
    hi = Math.max(hi, x);
    lo = Math.min(lo, x);
    sum += x;
  }
  const mid = (hi + lo) / 2;
  const cross: number[] = [];
  for (let i = 1; i < n; i++) {
    if (volts[i - 1] < mid && volts[i] >= mid) cross.push(i - 1 + (mid - volts[i - 1]) / (volts[i] - volts[i - 1]));
  }
  const dt = (HDIV * s.tdiv) / (n - 1);
  let freq: number | null = null;
  let uFreq = 0;
  if (cross.length >= 2 && hi - lo > 2 * s.vdiv * SCOPE_LSB) {
    const per = ((cross[cross.length - 1] - cross[0]) / (cross.length - 1)) * dt;
    freq = 1 / per;
    uFreq = combine(freq * 5e-5, (freq * resolutionU(dt)) / (per * Math.sqrt(cross.length - 1)));
  }
  const vpp = hi - lo;
  const uVpp = combine(uniform(0.03 * Math.abs(vpp)), resolutionU(s.vdiv * SCOPE_LSB) * Math.SQRT2);
  const rms = Math.sqrt(volts.reduce((a, x) => a + x * x, 0) / n);
  return { vpp, uVpp, vmean: sum / n, vrms: rms, freq, uFreq, clipped: tr.clipped };
}

/** Mesure entre curseurs (Δt, 1/Δt). */
export function cursors(s: ScopeSetup) {
  const dt = Math.abs(s.x2 - s.x1) * s.tdiv;
  const u = combine(resolutionU((HDIV * s.tdiv) / SCOPE_N) * Math.SQRT2, uniform(5e-5 * dt));
  return { dt, u, f: dt > 0 ? 1 / dt : null, uf: dt > 0 ? u / (dt * dt) : 0 };
}

/** Fréquence de coupure d'une cellule RC. */
export const cutoff = (R: number, C: number) => 1 / (2 * Math.PI * R * C);

// ======================================================= générateur de fonctions
export const GBF_WAVES = ["Sinus", "Carré", "Triangle", "Impulsions"] as const;
export const LOAD_SETTINGS = ["Réglé sur 50 Ω", "Réglé sur haute impédance"] as const;
export const LOADS = [50, 1000, Infinity] as const;
export const LOAD_NAMES = ["Charge réelle 50 Ω", "Charge réelle 1 kΩ", "Sortie à vide"] as const;
export const R_OUT = 50;

/** Valeur instantanée (amplitude crête 1) d'un signal de phase `ph` (en tours), de rapport cyclique `duty`. */
export function genWave(kind: number, ph: number, duty = 0.5): number {
  const p = ph - Math.floor(ph);
  if (kind === 0) return Math.sin(2 * Math.PI * p);
  if (kind === 1) return p < 0.5 ? 1 : -1;
  if (kind === 2) return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
  return p < duty ? 1 : -1;
}

export interface GbfSetup {
  kind: number;
  /** Amplitude crête à crête affichée (V). */
  vpp: number;
  offset: number;
  duty: number;
  /** 0 : réglé sur 50 Ω · 1 : réglé sur haute impédance. */
  setting: number;
  /** Indice dans LOADS. */
  load: number;
}

/** Ce que le générateur affiche croit délivrer, et ce qu'il délivre réellement : pont diviseur avec les 50 Ω de sortie. */
export function gbfOutput(s: GbfSetup) {
  const rl = LOADS[s.load];
  const emf = s.setting === 0 ? 2 * s.vpp : s.vpp;
  const emfOff = s.setting === 0 ? 2 * s.offset : s.offset;
  const k = rl === Infinity ? 1 : rl / (rl + R_OUT);
  const vpp = emf * k;
  const offset = emfOff * k;
  const shown = s.vpp;
  return { vpp, offset, shown, ratio: vpp / Math.max(1e-12, shown), mismatch: Math.abs(vpp / Math.max(1e-12, shown) - 1) > 0.03 };
}

/** Valeur efficace d'un signal de crête à crête vpp : sinus vpp/(2√2), carré vpp/2, triangle vpp/(2√3), impulsions selon le rapport cyclique ; avec la composante continue. */
export function gbfRms(kind: number, vpp: number, offset: number, duty: number): number {
  const a = vpp / 2;
  const ac2 = kind === 0 ? (a * a) / 2 : kind === 1 ? a * a : kind === 2 ? (a * a) / 3 : a * a * (1 - (2 * duty - 1) ** 2);
  const mean = kind === 3 ? offset + a * (2 * duty - 1) : offset;
  return Math.sqrt(ac2 + mean * mean);
}

// ======================================================= multimètre
export const MM_MODES = ["Tension continue (V=)", "Tension alternative (V~)", "Résistance (Ω)", "Courant (A)"] as const;
export const MM_SOURCES = ["Source continue", "Source alternative 50 Hz"] as const;
export const MM_WIRING = ["En parallèle sur R2", "En série (circuit coupé)"] as const;
export const MM_RS = [100, 220, 470, 1e3, 2.2e3, 4.7e3, 1e4, 1e5, 1e6, 1e7] as const;
export const MM_RANGES: readonly (readonly number[])[] = [
  [0.4, 4, 40, 400, 1000],
  [0.4, 4, 40, 400, 750],
  [400, 4e3, 4e4, 4e5, 4e6],
  [4e-3, 4e-2, 0.4, 4, 10],
];
export const MM_UNITS = ["V", "V", "Ω", "A"] as const;
export const R_IN = 1e7; // impédance d'entrée en tension
export const FUSE = 0.1; // A

export interface MmSetup {
  mode: number;
  /** 0..4 */
  range: number;
  wiring: number;
  powered: boolean;
  source: number;
  /** Tension de la source (valeur continue ou efficace). */
  E: number;
  R1: number;
  R2: number;
}

export interface MmResult {
  value: number | null;
  /** Texte de l'afficheur. */
  text: string;
  overload: boolean;
  /** Message d'erreur de manipulation, s'il y en a. */
  fault: string | null;
  range: number;
  u: number;
  U: number;
}

/** Appareil à 4 000 points : la résolution suit le calibre ; exactitude ± (% de la lecture + digits) selon la fonction. */
export function mmInstrument(mode: number, range: number): Instrument {
  const full = MM_RANGES[mode][range];
  const acc = [
    { pct: 0.5, digits: 2 },
    { pct: 1.2, digits: 5 },
    { pct: 0.8, digits: 3 },
    { pct: 1.5, digits: 3 },
  ][mode];
  const res = full / 4000;
  return { resolution: res, ...acc, noise: res * 0.3, range: [-full, full], unit: MM_UNITS[mode] };
}

export function multimeter(s: MmSetup, seed = 11): MmResult {
  const inst = mmInstrument(s.mode, s.range);
  const full = MM_RANGES[s.mode][s.range];
  const ac = s.source === 1;
  const e = s.powered ? s.E : 0;
  const rand = rng(Math.round(s.E * 100) * 31 + s.range * 7 + s.mode * 3 + (s.wiring + 1) * 5 + (s.powered ? 1 : 0) + s.R1 + s.R2);
  const bias = exemplar(inst, seed + s.mode);
  const show = (truth: number, fault: string | null = null): MmResult => {
    const m = measure(truth, inst, bias, rand);
    const text = m.saturated ? "OL" : format(m.value, m.U, inst.unit);
    return { value: m.saturated ? null : m.value, text, overload: m.saturated, fault, range: full, u: m.u, U: m.U };
  };
  const par = (a: number, b: number) => (a * b) / (a + b);
  if (s.mode === 0 || s.mode === 1) {
    // tension : en parallèle sur R2 le voltmètre charge le circuit (10 MΩ) ; en série il ne voit presque que la source
    const rp = s.wiring === 0 ? par(s.R2, R_IN) : R_IN;
    const vTrue = s.wiring === 0 ? (e * rp) / (s.R1 + rp) : (e * R_IN) / (s.R1 + s.R2 + R_IN);
    const dcPart = ac ? 0 : vTrue;
    const acPart = ac ? vTrue : 0;
    const truth = s.mode === 0 ? dcPart : acPart;
    const fault = s.mode === 0 && ac && s.powered ? "Mode continu sur une source alternative : l'appareil lit la moyenne, donc presque rien." : s.mode === 1 && !ac && s.powered ? "Mode alternatif sur une source continue : la composante continue est bloquée." : s.wiring === 1 ? "Voltmètre en série : il ne doit jamais couper le circuit." : null;
    return show(truth, fault);
  }
  if (s.mode === 2) {
    if (s.powered) return { value: null, text: "OL", overload: true, fault: "Résistance mesurée sous tension : à ne jamais faire (valeur fausse, risque pour l'appareil).", range: full, u: 0, U: 0 };
    // hors tension, R1 reste dans le montage : en parallèle on lit R1 // R2
    const rt = s.wiring === 0 ? par(s.R1, s.R2) : s.R1 + s.R2;
    return show(rt, s.wiring === 0 ? "R1 est encore en parallèle : sors le composant pour mesurer sa résistance seule." : null);
  }
  // courant : appareil en série ; la résistance du shunt = 0,4 V / calibre
  const rb = 0.4 / full;
  if (s.wiring === 0) {
    const i = e / (s.R1 + rb);
    const blown = i > FUSE;
    return show(blown ? 0 : i, blown ? "Fusible grillé : l'ampèremètre était en parallèle, donc en court-circuit sur R2." : "Ampèremètre en parallèle : il court-circuite R2, le courant lu n'est pas celui du circuit.");
  }
  const i = e / (s.R1 + s.R2 + rb);
  return show(ac ? 0 : i, ac ? "Source alternative : le calibre ampère mesure ici le continu." : null);
}

/** Valeurs exactes du circuit, sans appareil de mesure. */
export function dividerTruth(s: MmSetup) {
  return { v2: (s.E * s.R2) / (s.R1 + s.R2), i: s.E / (s.R1 + s.R2) };
}

// ======================================================= alimentation stabilisée
export const PSU_LOADS = ["4,7 Ω", "10 Ω", "22 Ω", "47 Ω", "100 Ω", "Lampe 12 V · 5 W"] as const;
export const PSU_R = [4.7, 10, 22, 47, 100] as const;
export const LAMP = { v: 12, i: 5 / 12 };

/** Courant d'une lampe à filament sous la tension v : I ∝ V^0,58 (loi usuelle du tungstène : la résistance croît avec la température, donc avec la tension). */
export const lampCurrent = (v: number) => LAMP.i * Math.pow(Math.max(0, v) / LAMP.v, 0.58);
export const lampVoltage = (i: number) => LAMP.v * Math.pow(Math.max(0, i) / LAMP.i, 1 / 0.58);

export interface PsuSetup {
  vset: number;
  ilim: number;
  load: number;
  on: boolean;
}
export interface PsuState {
  mode: "CV" | "CC" | "OFF";
  v: number;
  i: number;
  p: number;
}

export function psu(s: PsuSetup): PsuState {
  if (!s.on) return { mode: "OFF", v: 0, i: 0, p: 0 };
  const lamp = s.load === 5;
  const iDemand = lamp ? lampCurrent(s.vset) : s.vset / PSU_R[s.load];
  if (iDemand <= s.ilim) return { mode: "CV", v: s.vset, i: iDemand, p: s.vset * iDemand };
  const v = lamp ? lampVoltage(s.ilim) : s.ilim * PSU_R[s.load];
  return { mode: "CC", v, i: s.ilim, p: v * s.ilim };
}

/** Caractéristique V(I) de l'alimentation et droite de charge, pour le tracé. */
export function psuCurve(s: PsuSetup, n = 60) {
  const imax = 3.2;
  const pts: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const i = (imax * k) / n;
    pts.push([i, i <= s.ilim ? s.vset : 0]);
  }
  return pts;
}

// ======================================================= RLC-mètre
export const LCR_PARTS = ["Résistance 1 kΩ (1 %)", "Bobine 10 mH (10 %)", "Condensateur céramique 100 nF (10 %)", "Condensateur électrolytique 100 µF (20 %)"] as const;
export const LCR_FREQS = [100, 1000, 1e4, 1e5] as const;
export const LCR_MODES = ["Modèle série", "Modèle parallèle"] as const;
const TOL = [0.01, 0.1, 0.1, 0.2];

/** Impédance complexe réelle du composant à la fréquence f : valeur nominale, tolérance de l'exemplaire et éléments parasites. */
export function partImpedance(part: number, f: number, seed: number): Complex {
  const r = rng(seed * 977 + part);
  const dev = 1 + TOL[part] * 0.8 * (r() * 2 - 1);
  const w = 2 * Math.PI * f;
  const par = (a: Complex, b: Complex): Complex => cdiv(cmul(a, b), [a[0] + b[0], a[1] + b[1]]);
  if (part === 0) return par([1000 * dev, w * 20e-9], cdiv([1, 0], [0, w * 0.5e-12]));
  if (part === 1) {
    const L = 10e-3 * dev;
    const rs = 12 + 4e-4 * f; // résistance du fil + pertes du noyau
    return par([rs, w * L], cdiv([1, 0], [0, w * 15e-12]));
  }
  if (part === 2) {
    const C = 100e-9 * dev;
    return [0.05 + 0.02 / (w * C), w * 8e-9 - 1 / (w * C)];
  }
  const C = 100e-6 * dev;
  return par([0.6, w * 25e-9 - 1 / (w * C)], [1e6, 0]);
}

export interface LcrReading {
  /** Grandeur principale lue (L, C ou R selon le caractère du composant à cette fréquence). */
  kind: "L" | "C" | "R";
  value: number;
  unit: string;
  /** Résistance associée (Rs ou Rp). */
  loss: number;
  q: number;
  d: number;
  z: number;
  phase: number;
  text: string;
  second: string;
  U: number;
}

export function lcr(part: number, f: number, parallel: boolean, seed: number): LcrReading {
  const Z = partImpedance(part, f, seed);
  const w = 2 * Math.PI * f;
  const z = cabs(Z);
  const phase = (carg(Z) * 180) / Math.PI;
  let reactive: number, loss: number, d: number;
  if (!parallel) {
    reactive = Z[1];
    loss = Z[0];
    d = Math.abs(Z[0] / Z[1]);
  } else {
    const Y = cdiv([1, 0], Z);
    reactive = -1 / Y[1]; // réactance équivalente parallèle
    loss = 1 / Y[0];
    d = Math.abs(Y[0] / Y[1]);
  }
  let kind: LcrReading["kind"], value: number, unit: string;
  if (part === 0 && Math.abs(phase) < 1) (kind = "R"), (value = parallel ? loss : Z[0]), (unit = "Ω");
  else if (reactive > 0) (kind = "L"), (value = reactive / w), (unit = "H");
  else (kind = "C"), (value = -1 / (w * reactive)), (unit = "F");
  // incertitude : ±(0,5 % + 1 chiffre de 5 digits) comme un pont de précision ; plus large hors zone de confiance (|Z| < 1 Ω ou > 10 MΩ)
  const pct = 0.5 + (z < 1 ? 1.5 : z > 1e7 ? 2 : 0);
  const res = Math.pow(10, Math.floor(Math.log10(Math.abs(value) || 1)) - 3);
  const uu = combine(resolutionU(res), uniform((pct / 100) * Math.abs(value)));
  const U = 2 * uu;
  const sym = kind === "L" ? "L" : kind === "C" ? "C" : "R";
  const scale = (x: number, u: string) => {
    const pre = [[1e-12, "p"], [1e-9, "n"], [1e-6, "µ"], [1e-3, "m"], [1, ""], [1e3, "k"], [1e6, "M"]] as const;
    let best: (typeof pre)[number] = pre[0];
    for (const p of pre) if (Math.abs(x) >= p[0]) best = p;
    return { v: x / best[0], u: best[1] + u };
  };
  const sv = scale(value, unit);
  const text = `${sym}${parallel ? "p" : "s"} = ${format(sv.v, U / (value / sv.v), sv.u)}`;
  const second = `${parallel ? "Rp" : "Rs"} = ${(() => { const s2 = scale(loss, "Ω"); return `${Number(s2.v.toPrecision(3)).toString().replace(".", ",")} ${s2.u}`; })()}  ·  D = ${Number(d.toPrecision(3)).toString().replace(".", ",")}`;
  return { kind, value, unit, loss, q: 1 / Math.max(1e-12, d), d, z, phase, text, second, U };
}

/** Fréquence d'autorésonance de la bobine de 10 mH avec ses 15 pF. */
export const COIL_SRF = 1 / (2 * Math.PI * Math.sqrt(10e-3 * 15e-12));
