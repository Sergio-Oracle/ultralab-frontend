/**
 * Électricité et magnétisme de paillasse (vague E6) : pont de Wheatstone, bobines de Helmholtz avec teslamètre et boussole,
 * transformateur monophasé. Chaque modèle sépare le VRAI (résistance réelle, rayon réel des bobines, nombre de spires,
 * circuit équivalent du transformateur) de ce que l'étudiant PEUT LIRE (galvanomètre, teslamètre, wattmètres).
 * Les valeurs numériques sont des ordres de grandeur : à faire relire par un enseignant.
 */
import { rng } from "./metrology";

const q = (x: number, res: number) => Math.round(x / res + 1e-9) * res;

/* ================================================================== pont de Wheatstone */
/** Résistances inconnues : valeur réelle à 20 °C, coefficient de température (1/K), résistance thermique (K/W). */
export const WHEAT_RX = [
  { name: "Résistance A (bobinée en cuivre)", R: 47.3, alpha: 0.0039, rth: 25 },
  { name: "Résistance B (film métallique)", R: 331.2, alpha: 0.0001, rth: 40 },
  { name: "Résistance C (film métallique)", R: 2189, alpha: 0.0001, rth: 40 },
] as const;
export const WHEAT_RATIO = ["R₁/R₂ = 0,1", "R₁/R₂ = 1", "R₁/R₂ = 10"] as const;
/** Rapports réels des bras : la valeur marquée est exacte à 0,2 % près. */
const RATIO_NOM = [0.1, 1, 10];
const RATIO_REEL = [0.1 * 1.0012, 1 * 0.9985, 10 * 1.0021];
export const WHEAT_CAL = ["Galvanomètre sensible (± 50 µA, lecture au 0,5 µA)", "Galvanomètre peu sensible (± 500 µA, lecture au 5 µA)"] as const;
const GAL_RES = [0.5e-6, 5e-6];
export const WHEAT_PERM = ["Montage normal", "Résistances R₁ et R₂ permutées"] as const;
/** Résistance interne du galvanomètre (Ω). */
export const R_GAL = 100;
export interface WheatSetup { rx: number; ratio: number; a: number; f: number; E: number; cal: number; perm: number }
export interface WheatResult {
  R3: number;
  /** résistance inconnue réelle, échauffement compris (Ω) */
  Rx: number;
  /** tension de déséquilibre (V) */
  dV: number;
  /** courant dans le galvanomètre (A) */
  Ig: number;
  /** courant lu (A), arrondi à la résolution */
  Ilu: number;
  /** échauffement de Rx (K) */
  dT: number;
  /** valeur de R₃ qui équilibre le pont (Ω) */
  R3eq: number;
}
export const r3 = (s: WheatSetup) => 10 * s.a + 0.1 * s.f;
export function wheat(s: WheatSetup): WheatResult {
  const R3 = r3(s);
  const x = WHEAT_RX[s.rx];
  // échauffement : le courant dans la branche Rx/R3 dissipe de la chaleur ; on itère car Rx dépend de la température
  let Rx = x.R, dT = 0;
  for (let i = 0; i < 20; i++) {
    const I = s.E / (Rx + Math.max(R3, 0.01));
    dT = I * I * Rx * x.rth;
    Rx = x.R * (1 + x.alpha * dT);
  }
  const k = RATIO_REEL[s.ratio]; // R1/R2 réel
  // R2 = 1000 Ω, R1 = k·R2 : branche R1 (haut), R2 (bas). Rx (haut) et R3 (bas) de l'autre branche, ou permutés
  const R2 = 1000, R1 = k * R2;
  const [top, bot] = s.perm === 0 ? [Rx, R3] : [R3, Rx];
  const [p1, p2] = s.perm === 0 ? [R1, R2] : [R1, R2];
  const V = s.E * (bot / (top + bot) - p2 / (p1 + p2));
  const Rth = (top * bot) / (top + bot + 1e-9) + (p1 * p2) / (p1 + p2);
  const Ig = V / (Rth + R_GAL);
  const noise = (rng(s.a * 977 + s.f * 31 + s.E * 7 + s.rx * 3 + s.cal)() * 2 - 1) * 0.15 * GAL_RES[s.cal];
  // à l'équilibre Rx/R3 = R1/R2 (normal) ; permuté : R3/Rx = R1/R2
  const R3eq = s.perm === 0 ? Rx / k : Rx * k;
  return { R3, Rx, dV: V, Ig, Ilu: q(Ig + noise, GAL_RES[s.cal]), dT, R3eq };
}
/** Valeur nominale du rapport marquée sur le sélecteur. */
export const ratioMarque = (i: number) => RATIO_NOM[i];

/* ================================================================== bobines de Helmholtz */
export const MU0 = 4e-7 * Math.PI;
/** Spires par bobine, rayon moyen annoncé (m) ; le rayon réel est 2,7 % plus grand. */
export const HELM: { N: number; R: number; Rreel: number } = { N: 130, R: 0.15, Rreel: 0.1540 };
export const HELM_GEO = ["Une seule bobine", "Deux bobines à la distance R (Helmholtz)", "Deux bobines à la distance 2R"] as const;
export const HELM_MODE = ["Teslamètre (sonde de Hall)", "Boussole (tangente)"] as const;
export const HELM_ZERO = ["Zéro du teslamètre non fait", "Zéro du teslamètre fait"] as const;
/** Composante horizontale du champ terrestre (T) : environ 31 µT à Dakar. */
export const B_H = 3.1e-5;
/** Défaut de zéro de la sonde de Hall (T) et erreur de gain. */
export const HALL_OFFSET = 5.2e-5;
export const HALL_GAIN = 1.012;
export interface HelmSetup { mode: number; geo: number; I: number; x: number; zero: number }
/** Champ magnétique réel sur l'axe (T) à l'abscisse x (m), pour le courant I (A). */
export function champAxe(geo: number, I: number, x: number, R = HELM.Rreel, N = HELM.N): number {
  const loop = (xx: number) => (MU0 * N * I * R * R) / (2 * (R * R + xx * xx) ** 1.5);
  if (geo === 0) return loop(x);
  const d = geo === 1 ? R : 2 * R;
  return loop(x - d / 2) + loop(x + d / 2);
}
/** Valeur théorique avec les données ANNONCÉES (R = 15,0 cm). */
export const champTheorique = (geo: number, I: number, x: number) => champAxe(geo, I, x, HELM.R);
export interface HelmResult {
  /** champ réel (T) */
  B: number;
  /** champ lu au teslamètre (T) ou null en mode boussole */
  lu: number | null;
  /** angle de la boussole en degrés (résolution 1°) */
  angle: number | null;
}
export function helm(s: HelmSetup): HelmResult {
  const B = champAxe(s.geo, s.I, s.mode === 0 ? s.x / 100 : 0);
  if (s.mode === 1) {
    const jug = (rng(Math.round(s.I * 1000) + s.geo * 7 + 11)() * 2 - 1) * 0.7;
    return { B, lu: null, angle: Math.round((Math.atan(B / B_H) * 180) / Math.PI + jug) };
  }
  const noise = (rng(Math.round(s.I * 1000) * 13 + Math.round(s.x * 2) * 3 + s.geo)() * 2 - 1) * 0.6e-5;
  const off = s.zero === 1 ? 0 : HALL_OFFSET;
  return { B, lu: q(B * HALL_GAIN + off + noise, 1e-5), angle: null };
}

/* ================================================================== transformateur */
export const TRANSFO_CHARGE = ["À vide", "Court-circuit au secondaire", "100 Ω", "47 Ω", "22 Ω", "10 Ω", "4,7 Ω", "2,2 Ω"] as const;
const RC = [Infinity, 0, 100, 47, 22, 10, 4.7, 2.2];
/** Rapport de spires réel et annoncé (230 V / 12 V). */
export const M_REEL = 0.0508;
export const M_ANNONCE = 12 / 230;
export const TRANSFO = { R1: 30, X1: 10, R2: 0.075, X2: 0.026, Rfe: 17000, Xm: 3300, Unom: 230, Inom: 0.217, I2nom: 4.17 } as const;
export interface TransfoSetup { U1: number; charge: number }
export interface TransfoResult {
  U1: number; I1: number; P1: number; U2: number; I2: number; P2: number;
  /** valeurs réelles */
  true: { I1: number; P1: number; U2: number; I2: number; P2: number; Pfer: number; Pcu: number };
  warn: string | null;
}
type C = [number, number];
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: C, b: C): C => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const abs = (a: C) => Math.hypot(a[0], a[1]);
const conj = (a: C): C => [a[0], -a[1]];
export function transfo(s: TransfoSetup): TransfoResult {
  const t = TRANSFO, m = M_REEL, Rc = RC[s.charge];
  const U1: C = [s.U1, 0];
  const Z1: C = [t.R1, t.X1];
  const noLoad = !Number.isFinite(Rc);
  const ZL: C = noLoad ? [1e12, 0] : div([t.R2 + Rc, t.X2], [m * m, 0]);
  let E: C = U1, Xm: number = t.Xm;
  let I1: C = [0, 0], I2p: C = [0, 0];
  const par = (a: C, b: C): C => div(mul(a, b), add(a, b));
  for (let i = 0; i < 12; i++) {
    const Zm = par([t.Rfe, 0], [0, Xm]);
    const Zin = add(Z1, par(Zm, ZL));
    I1 = div(U1, Zin);
    E = add(U1, mul(I1, Z1).map((v) => -v) as C);
    I2p = div(E, ZL);
    Xm = t.Xm / (1 + 5 * (abs(E) / 300) ** 10); // saturation du noyau
  }
  const U2c = noLoad ? ([m * E[0], m * E[1]] as C) : mul(I2p, [Rc / m, 0]);
  const I2c: C = noLoad ? [0, 0] : [I2p[0] / m, I2p[1] / m];
  const S1 = mul(U1, conj(I1)), S2 = mul(U2c, conj(I2c));
  const Pfer = (abs(E) ** 2) / t.Rfe, Pcu = abs(I1) ** 2 * t.R1 + abs(I2c) ** 2 * t.R2;
  const rand = rng(s.U1 * 7 + s.charge * 101 + 4);
  const meas = (x: number, rel: number, off: number, res: number) => Math.max(0, q(x * (1 + (rand() * 2 - 1) * rel) + (rand() * 2 - 1) * off, res));
  const i1 = abs(I1), i2 = abs(I2c);
  const warn = i1 > 0.3 || i2 > 4.5 ? "surcharge : le courant dépasse le courant nominal, le transformateur chauffe" : s.charge === 1 && s.U1 > 25 ? "court-circuit sous forte tension : courant très au-dessus du courant nominal" : null;
  return {
    U1: meas(s.U1, 0.004, 0.1, 0.1), I1: meas(i1 * 1000, 0.008, 1.5, 1) / 1000, P1: meas(S1[0], 0.01, 0.05, 0.01),
    U2: meas(abs(U2c), 0.004, 0.02, 0.01), I2: meas(i2 * 1000, 0.008, 3, 1) / 1000, P2: meas(S2[0], 0.01, 0.03, 0.01),
    true: { I1: i1, P1: S1[0], U2: abs(U2c), I2: i2, P2: S2[0], Pfer, Pcu },
    warn,
  };
}
