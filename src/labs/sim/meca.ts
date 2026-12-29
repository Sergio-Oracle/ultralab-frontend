/**
 * Mécanique de paillasse (vague E5) : ressort (statique et oscillations), chute libre à chronomètre électronique,
 * pendule de torsion. Chaque modèle sépare le VRAI (raideur réelle, g local, module de cisaillement) de ce que
 * l'étudiant PEUT LIRE (règle au millimètre, chronomètre à main, compteur au dixième de milliseconde).
 * Les valeurs numériques sont des ordres de grandeur de tables usuelles : à faire relire par un enseignant.
 */
import { gauss, rng } from "./metrology";

const q = (x: number, res: number) => Math.round(x / res + 1e-9) * res;
/** g local (m/s²), valeur de Dakar : un peu inférieure à 9,81. */
export const G_LOC = 9.783;

/* ================================================================== ressort */
export const SPRINGS = [
  { name: "Ressort n° 1 (souple)", k: 12.4, ms: 0.012 },
  { name: "Ressort n° 2", k: 25.6, ms: 0.016 },
  { name: "Ressort n° 3 (raide)", k: 48.9, ms: 0.021 },
] as const;
export const RES_AMORT = ["Sans amortisseur (air)", "Avec amortisseur (godet d'huile)"] as const;
export const RES_MODE = ["Statique : allongement", "Dynamique : oscillations"] as const;
/** Masse du crochet porte-masses (kg). */
export const M_CROCHET = 0.01;
/** Les masses marquées sont un peu plus légères que leur valeur nominale. */
export const M_REEL = 0.998;
/** Lecture de la règle quand le ressort porte le seul crochet (cm) : le zéro de la règle n'est pas au bout du ressort. */
export const R0_CM = 14.3;
/** Allongement au-delà duquel le ressort est déformé (m) : il s'assouplit. */
export const X_LIM = 0.3;
/** Coefficient d'amortissement visqueux (kg/s) : air, godet d'huile. */
const B_AMORT = [0.012, 0.34] as const;
export interface ResSetup { ressort: number; m: number; amort: number }
const mTot = (s: ResSetup) => M_CROCHET + (s.m / 1000) * M_REEL;
/** Allongement réel (m) du ressort sous la masse. */
export function allongement(s: ResSetup): number {
  const k = SPRINGS[s.ressort].k;
  const x = (mTot(s) * G_LOC) / k;
  return x <= X_LIM ? x : X_LIM + (x - X_LIM) * 1.35;
}
/** Lecture de la règle au millimètre (cm), avec le jugement de l'œil (±0,3 mm). */
export function lectureRegle(s: ResSetup): number {
  const rand = rng(s.ressort * 131 + s.m + 7);
  const jug = (rand() * 2 - 1) * 0.03;
  return q(R0_CM + allongement(s) * 100 + jug, 0.1);
}
/** Lecture de la règle avec le crochet seul (cm), pour trouver l'allongement par différence. */
export const lectureVide = (ressort: number) => lectureRegle({ ressort, m: 0, amort: 0 });
export interface ResDyn {
  /** période propre (s) */
  T0: number;
  /** pseudo-période (s) */
  T: number;
  /** taux d'amortissement ζ */
  zeta: number;
  /** masse oscillante (kg), avec le tiers de la masse du ressort */
  meff: number;
}
export function resDyn(s: ResSetup): ResDyn {
  const sp = SPRINGS[s.ressort];
  const meff = mTot(s) + sp.ms / 3;
  const w0 = Math.sqrt(sp.k / meff);
  const zeta = B_AMORT[s.amort] / (2 * Math.sqrt(sp.k * meff));
  return { T0: (2 * Math.PI) / w0, T: (2 * Math.PI) / (w0 * Math.sqrt(1 - zeta * zeta)), zeta, meff };
}
/** Amplitude (cm) lue à la règle après n oscillations, pour un lâcher à 4,0 cm. */
export function amplitudeApres(s: ResSetup, n: number): number {
  const d = resDyn(s);
  const A = 4 * Math.exp(-d.zeta * ((2 * Math.PI) / Math.sqrt(1 - d.zeta ** 2)) * n);
  return Math.max(0, q(A, 0.1));
}
/** Durée de dix oscillations lue au chronomètre à main (s) au lâcher n° n. */
export function chronoRes(s: ResSetup, n: number): number {
  const d = resDyn(s);
  const rand = rng(n * 733 + s.ressort * 17 + s.m + s.amort * 5 + 3);
  return q(10 * d.T + gauss(rand) * 0.1, 0.01);
}

/* ================================================================== chute libre */
export const BALLS = [
  { name: "Bille d'acier de 16 mm", d: 16.0, m: 16.3, A: 2.011e-4 },
  { name: "Balle de tennis de table de 40 mm", d: 40.0, m: 2.7, A: 1.2566e-3 },
  { name: "Balle de mousse de 60 mm", d: 60.0, m: 5.0, A: 2.827e-3 },
] as const;
/** Retard de l'électro-aimant : le chronomètre part avant que la bille ne se détache (s). */
export const DELAI_AIMANT = 0.008;
const RHO_AIR = 1.2;
const CD = 0.47;
export interface ChuteSetup { bille: number; h: number }
/** Hauteur réellement parcourue (m) : la bille est tenue sous l'électro-aimant et son bas coupe le faisceau. */
export const hVraie = (s: ChuteSetup) => s.h / 100 - BALLS[s.bille].d / 1000;
/** Coefficient de traînée quadratique k (m⁻¹) : dv/dt = g − k·v². */
export const kTrainee = (bille: number) => (0.5 * RHO_AIR * CD * BALLS[bille].A) / (BALLS[bille].m / 1000);
/** Durée vraie de chute (s) sur la hauteur h (m) avec traînée quadratique : t = acosh(e^(kh)) / √(g·k). */
export function tChute(bille: number, h: number): number {
  const k = kTrainee(bille);
  if (k * h < 1e-9) return Math.sqrt((2 * h) / G_LOC);
  return Math.acosh(Math.exp(k * h)) / Math.sqrt(G_LOC * k);
}
/** Durée affichée par le compteur au lâcher n° n : retard de l'aimant, gigue de 0,4 ms, résolution 0,1 ms. */
export function chronoChute(s: ChuteSetup, n: number): number {
  const rand = rng(n * 911 + s.bille * 37 + Math.round(s.h * 10) + 5);
  return q(tChute(s.bille, hVraie(s)) + DELAI_AIMANT + gauss(rand) * 0.0004, 0.0001);
}

/* ================================================================== pendule de torsion */
export const TORS_FILS = [
  { name: "Fil d'acier de 0,50 mm", d: 0.502 },
  { name: "Fil d'acier de 0,80 mm", d: 0.803 },
] as const;
export const TORS_CHARGE = ["Disque seul", "Deux masselottes à 3 cm de l'axe", "Deux masselottes à 5 cm de l'axe"] as const;
export const TORS_R = [0, 0.03, 0.05] as const;
/** Module de cisaillement réel de l'acier du fil (Pa). */
export const G_ACIER = 78.6e9;
/** Disque : masse (kg), rayon (m). */
export const DISQUE = { M: 0.412, R: 0.06 } as const;
/** Masse de chaque masselotte (kg). */
export const M_MASSELOTTE = 0.05;
export interface TorsSetup { fil: number; L: number; charge: number }
export const I0 = 0.5 * DISQUE.M * DISQUE.R ** 2;
/** Moment d'inertie total (kg·m²). */
export const inertie = (s: TorsSetup) => I0 + 2 * M_MASSELOTTE * TORS_R[s.charge] ** 2;
/** Constante de torsion du fil (N·m/rad) : C = G·π·d⁴ / (32·L). */
export const constanteTorsion = (s: TorsSetup) => (G_ACIER * Math.PI * (TORS_FILS[s.fil].d * 1e-3) ** 4) / (32 * (s.L / 100));
export const periodeTorsion = (s: TorsSetup) => 2 * Math.PI * Math.sqrt(inertie(s) / constanteTorsion(s));
/** Durée de dix oscillations lue au chronomètre à main (s). */
export function chronoTors(s: TorsSetup, n: number): number {
  const rand = rng(n * 521 + s.fil * 29 + s.L + s.charge * 11 + 9);
  return q(10 * periodeTorsion(s) + gauss(rand) * 0.1, 0.01);
}
/** Diamètre du fil lu au micromètre (mm) : défaut de l'exemplaire de ±0,003 mm. */
export const dFilLu = (fil: number) => q(TORS_FILS[fil].d + (rng(fil * 5 + 2)() * 2 - 1) * 0.003, 0.001);
