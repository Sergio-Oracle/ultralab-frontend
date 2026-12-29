/**
 * Chimie analytique, fluides et thermique de paillasse (vague E4) : spectrophotomètre UV-visible,
 * viscosimètre à chute de bille, calorimètre. Comme pour les autres vagues, chaque modèle sépare le VRAI
 * (concentration réelle, densité réelle, valeur en eau réelle) de ce que l'étudiant PEUT LIRE.
 * Les valeurs numériques sont des ordres de grandeur de tables usuelles : à faire relire par un enseignant.
 */
import { combine, rng, gauss } from "./metrology";

const q = (x: number, res: number) => Math.round(x / res + 1e-9) * res;

/* ================================================================== spectrophotomètre UV-visible */
type Band = readonly [centre: number, hauteur: number, sigma: number];
export interface SpecSol {
  name: string;
  /** concentration de la solution mère (mol/L) */
  c0: number;
  /** coefficient d'absorption molaire au maximum (L·mol⁻¹·cm⁻¹) */
  epsMax: number;
  bands: readonly Band[];
  /** couleur de la solution dans la cuve */
  color: string;
}
export const SPEC_SOLS: readonly SpecSol[] = [
  { name: "Permanganate de potassium (solution mère)", c0: 6.0e-4, epsMax: 2400, bands: [[525, 1, 14], [548, 0.55, 10], [503, 0.4, 10]], color: "#a3203f" },
  { name: "Bleu de méthylène (solution mère)", c0: 3.0e-5, epsMax: 7.4e4, bands: [[664, 1, 22], [612, 0.45, 20]], color: "#1f5fd6" },
  { name: "Sulfate de cuivre (solution mère)", c0: 0.1, epsMax: 12.5, bands: [[810, 1, 110]], color: "#4aa8e0" },
  { name: "Permanganate de concentration inconnue", c0: 3.7e-4, epsMax: 2400, bands: [[525, 1, 14], [548, 0.55, 10], [503, 0.4, 10]], color: "#a3203f" },
];
export const SPEC_DIL = ["Solution mère", "Diluée 2 fois", "Diluée 4 fois", "Diluée 8 fois", "Diluée 16 fois", "Diluée 32 fois"] as const;
export const SPEC_CUVE = ["Cuve de 1 cm propre", "Cuve de 1 cm (traces de doigts)", "Cuve de 0,5 cm"] as const;
export const SPEC_ZERO = ["Blanc non fait", "Blanc fait (solvant seul)"] as const;
export const SPEC_MODE = ["Mesure à une longueur d'onde", "Balayage 380 à 900 nm"] as const;
export const LAMBDA_MIN = 380;
export const LAMBDA_MAX = 900;
const shapeRaw = (s: SpecSol, l: number) => s.bands.reduce((a, [c, h, sg]) => a + h * Math.exp(-((l - c) ** 2) / (2 * sg * sg)), 0);
const SHAPE_MAX = SPEC_SOLS.map((s) => {
  let m = 0;
  for (let l = LAMBDA_MIN; l <= LAMBDA_MAX; l += 0.5) m = Math.max(m, shapeRaw(s, l));
  return m;
});
/** Coefficient d'absorption molaire à la longueur d'onde l (nm). */
export const eps = (sol: number, l: number) => (SPEC_SOLS[sol].epsMax * shapeRaw(SPEC_SOLS[sol], l)) / SHAPE_MAX[sol];
/** Concentration réelle (mol/L) de la fiole : la dilution n'est jamais parfaite (écart de ±0,5 % propre à chaque fiole). */
export const concReelle = (sol: number, dil: number) => (SPEC_SOLS[sol].c0 / 2 ** dil) * (1 + (rng(sol * 17 + dil * 5 + 3)() * 2 - 1) * 0.005);
/** Concentration théorique annoncée d'une fiole (celle que l'étudiant connaît) : la mère divisée par le facteur. Inconnue pour la solution n° 4. */
export const concAnnoncee = (sol: number, dil: number) => (sol === 3 ? null : SPEC_SOLS[sol].c0 / 2 ** dil);
const CUVE_L = [1, 1, 0.5];
/** Lumière parasite : fraction de lumière qui atteint le détecteur sans traverser l'échantillon. */
export const STRAY = 0.0008;
export interface SpecSetup { sol: number; dil: number; lambda: number; cuve: number; zero: number }
export interface SpecReading {
  /** absorbance vraie de l'échantillon (loi de Beer-Lambert) */
  Atrue: number;
  /** absorbance affichée */
  A: number;
  T: number;
  U: number;
  l: number;
  /** concentration réelle */
  c: number;
  warn: string | null;
}
/** Absorbance de base (cuve + solvant) quand le blanc n'est pas fait. */
const baseline = (l: number) => 0.04 - 0.00004 * (l - 500);
export function spectro(s: SpecSetup): SpecReading {
  const l = CUVE_L[s.cuve];
  const c = concReelle(s.sol, s.dil);
  const Atrue = eps(s.sol, s.lambda) * c * l;
  const off = (s.zero === 0 ? baseline(s.lambda) : 0.002) + (s.cuve === 1 ? 0.02 : 0);
  const Tdet = (10 ** -(Atrue + off) + STRAY) / (1 + STRAY);
  const noise = (rng(s.sol * 7919 + s.dil * 131 + Math.round(s.lambda) * 17 + s.cuve * 5 + s.zero)() * 2 - 1) * 0.0012;
  const A = q(Math.max(-0.05, -Math.log10(Tdet) + noise), 0.001);
  const U = 2 * combine(0.0015, 0.0003, 0.004 * Math.max(0, A));
  const warn = A > 2 ? "absorbance au-dessus de 2 : la lumière parasite fausse la mesure, dilue la solution" : A < 0.05 ? "absorbance très faible : l'incertitude relative est grande, concentre ou prends une cuve plus longue" : null;
  return { Atrue, A, T: 10 ** -A, U, l, c, warn };
}
/** Spectre complet pour le tracé (balayage). */
export function balayage(s: Omit<SpecSetup, "lambda">, pas = 4): { l: number[]; A: number[] } {
  const l: number[] = [], A: number[] = [];
  for (let x = LAMBDA_MIN; x <= LAMBDA_MAX; x += pas) { l.push(x); A.push(spectro({ ...s, lambda: x }).A); }
  return { l, A };
}
/** Longueur d'onde du maximum d'absorption (nm) d'une solution. */
export const lambdaMax = (sol: number): number => {
  let best = LAMBDA_MIN, m = -1;
  for (let x = LAMBDA_MIN; x <= LAMBDA_MAX; x += 0.5) { const e = eps(sol, x); if (e > m) { m = e; best = x; } }
  return best;
};

/* ================================================================== viscosimètre à chute de bille */
export const G = 9.81;
export const VISC_FLUIDS = [
  { name: "Glycérine pure", rho: 1260, eta20: 1.41, B: 7700 },
  { name: "Huile végétale", rho: 915, eta20: 0.065, B: 3500 },
  { name: "Eau glycérinée à 50 %", rho: 1126, eta20: 0.006, B: 2300 },
] as const;
/** d : diamètre réel de la bille, en mm (mesuré au micromètre). */
export const VISC_BILLES = [
  { name: "Bille d'acier de 2 mm", d: 2.01, rho: 7800 },
  { name: "Bille d'acier de 4 mm", d: 3.99, rho: 7800 },
  { name: "Bille d'acier de 6 mm", d: 6.02, rho: 7800 },
  { name: "Bille de verre de 4 mm", d: 4.03, rho: 2500 },
] as const;
/** Diamètre intérieur du tube (m) et distance entre les deux repères (m). */
export const D_TUBE = 0.025;
export const H_MARQUES = 0.2;
/** Les masses volumiques réelles diffèrent un peu des valeurs de la fiche. */
const FLUID_REAL = 1.003, BALL_REAL = 0.998;
export const etaVraie = (fluid: number, T: number) => VISC_FLUIDS[fluid].eta20 * Math.exp(VISC_FLUIDS[fluid].B * (1 / (T + 273.15) - 1 / 293.15));
/** Facteur de paroi de Francis / Faxén : la vitesse limite est réduite dans un tube étroit. */
export const parois = (d: number) => {
  const k = d / D_TUBE;
  return 1 - 2.104 * k + 2.09 * k ** 3 - 0.95 * k ** 5;
};
export interface ViscSetup { fluid: number; bille: number; T: number }
export interface ViscResult {
  eta: number;
  rhoF: number;
  rhoB: number;
  d: number;
  /** vitesse limite réelle (m/s) */
  v: number;
  Re: number;
  /** durée réelle de chute entre les deux repères (s) */
  t: number;
  /** vitesse de Stokes sans correction de paroi, pour comparaison (m/s) */
  vStokes: number;
}
export function chute(s: ViscSetup): ViscResult {
  const f = VISC_FLUIDS[s.fluid], b = VISC_BILLES[s.bille];
  const eta = etaVraie(s.fluid, s.T);
  const rhoF = f.rho * FLUID_REAL, rhoB = b.rho * BALL_REAL, d = b.d / 1000;
  const w = parois(d);
  const poids = ((rhoB - rhoF) * G * Math.PI * d ** 3) / 6;
  // traînée de Schiller-Naumann, divisée par le facteur de paroi (la paroi augmente la traînée)
  const drag = (v: number) => {
    const Re = (rhoF * v * d) / eta;
    const Cd = Re < 1e-9 ? 0 : (24 / Re) * (1 + 0.15 * Re ** 0.687);
    return ((0.5 * rhoF * Cd * v * v * Math.PI * d * d) / 4) / w;
  };
  let lo = 0, hi = 50;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (drag(m) < poids) lo = m; else hi = m; }
  const v = (lo + hi) / 2;
  return { eta, rhoF, rhoB, d, v, Re: (rhoF * v * d) / eta, t: H_MARQUES / v, vStokes: ((rhoB - rhoF) * G * d * d) / (18 * eta) };
}
/** Durée lue au chronomètre à main pour le lâcher n° n : écart de réaction de l'opérateur, 0,01 s de résolution. */
export function chrono(s: ViscSetup, n: number): number {
  const r = chute(s);
  const rand = rng(n * 977 + s.fluid * 31 + s.bille * 7 + Math.round(s.T) + 1);
  return Math.max(0.01, q(r.t + gauss(rand) * 0.07, 0.01));
}
/** Viscosité déduite par l'étudiant à partir d'une durée mesurée : loi de Stokes, avec ou sans correction de paroi (valeurs de la fiche). */
export function etaStokes(bille: number, fluid: number, t: number, corrParoi = false): number {
  const b = VISC_BILLES[bille], d = b.d / 1000;
  const v = H_MARQUES / t;
  const eta = ((b.rho - VISC_FLUIDS[fluid].rho) * G * d * d) / (18 * v);
  return corrParoi ? eta * parois(d) : eta;
}
export const uThermo = 0.5;

/* ================================================================== calorimètre */
export const CALO_SAMPLES = [
  { name: "Eau chaude (100 g)", m: 100, c: 4.186, tau: [60, 8], ice: false },
  { name: "Cuivre (150 g)", m: 150, c: 0.385, tau: [150, 25], ice: false },
  { name: "Aluminium (100 g)", m: 100, c: 0.897, tau: [150, 25], ice: false },
  { name: "Laiton (120 g)", m: 120, c: 0.38, tau: [150, 25], ice: false },
  { name: "Plomb (200 g)", m: 200, c: 0.129, tau: [120, 20], ice: false },
  { name: "Glace fondante (30 g)", m: 30, c: 4.186, tau: [200, 40], ice: true },
] as const;
export const CALO_AGIT = ["Sans agitation", "Avec agitation"] as const;
/** Valeur en eau du calorimètre : masse d'eau équivalente au vase, à l'agitateur et au thermomètre (g). */
export const MU = 28.4;
export const T_AMB = 21;
/** Constante de temps des pertes thermiques (s du modèle). */
export const TAU_LOSS = 1800;
/** Vitesse du temps : une seconde réelle vaut CALO_SPEED secondes du modèle. */
export const CALO_SPEED = 10;
export const L_FUSION = 334;
/** Fraction de la glace pesée qui est réellement solide (le reste est de l'eau liquide à sa surface). */
export const GLACE_SOLIDE = 0.95;
/** Perte de température de l'échantillon pendant son transfert (°C). */
export const TRANSFERT = 0.5;
export interface CaloSetup { ech: number; me: number; Tech: number; agit: number }
/** Température d'équilibre sans pertes (°C) : bilan énergétique exact. */
export function caloEq(s: CaloSetup): number {
  const p = CALO_SAMPLES[s.ech];
  const Cw = (s.me + MU) * 4.186;
  if (p.ice) return (Cw * T_AMB - p.m * GLACE_SOLIDE * L_FUSION) / (Cw + p.m * 4.186);
  const Ts = s.Tech - TRANSFERT;
  return (Cw * T_AMB + p.m * p.c * Ts) / (Cw + p.m * p.c);
}
/** Température de départ de l'échantillon (°C), telle que l'affiche le bain de chauffage. */
export const caloTs0 = (s: CaloSetup) => (CALO_SAMPLES[s.ech].ice ? 0 : s.Tech);
/** Température lue sur le thermomètre au 1/10 de degré (bruit de 0,03 °C ; sans agitation l'eau n'est pas uniforme). */
export function caloRead(s: CaloSetup, T: number, t: number): number {
  const rand = rng(Math.round(t) * 31 + s.ech * 7 + 5);
  const nonUniform = s.agit === 0 ? (rand() * 2 - 1) * 0.12 : 0;
  return q(T + (rand() * 2 - 1) * 0.03 + nonUniform, 0.1);
}
/**
 * Température de l'eau t secondes du modèle après le plongeon. L'échantillon cède (ou prend) la chaleur Cw·(Téq − Tamb) selon une
 * exponentielle de constante τm (mise en équilibre), pendant que le calorimètre fuit vers l'ambiante avec la constante τl :
 * θ' = −θ/τl + (θéq/τm)·e^(−t/τm), de solution exacte θ = θéq/τm · (e^(−t/τm) − e^(−t/τl)) / (1/τl − 1/τm).
 */
export function caloAt(s: CaloSetup, t: number): number {
  const tm = CALO_SAMPLES[s.ech].tau[s.agit];
  const th = caloEq(s) - T_AMB;
  const k = 1 / TAU_LOSS - 1 / tm;
  return T_AMB + ((th / tm) * (Math.exp(-t / tm) - Math.exp(-t / TAU_LOSS))) / k;
}
