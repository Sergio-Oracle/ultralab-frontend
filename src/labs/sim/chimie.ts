/**
 * Chimie avancée de paillasse (vague E7) : dosage potentiométrique redox (Fe²⁺ par Ce⁴⁺), polarimètre (saccharose,
 * inversion), chromatographie sur couche mince. Chaque modèle sépare le VRAI (concentration réelle, tube réel,
 * rapport frontal vrai) de ce que l'étudiant PEUT LIRE. Valeurs : ordres de grandeur de tables usuelles,
 * à faire relire par un enseignant de chimie.
 */
import { rng } from "./metrology";

const q = (x: number, res: number) => Math.round(x / res + 1e-9) * res;

/* ================================================================== dosage potentiométrique Fe²⁺ / Ce⁴⁺ */
export const E_FE = 0.68; // V/ENH, potentiel formel Fe³⁺/Fe²⁺ en milieu H₂SO₄ 1 mol/L
export const E_CE = 1.44; // V/ENH, potentiel formel Ce⁴⁺/Ce³⁺ en milieu H₂SO₄ 1 mol/L
export const E_ECS = 0.241; // V, électrode au calomel saturé
export const NERNST = 0.05916; // V par décade à 25 °C
export const K_REDOX = 10 ** ((E_CE - E_FE) / NERNST);
/** Concentration nominale et réelle du titrant (mol/L) : la solution de Ce⁴⁺ est préparée à 0,2 % près. */
export const C_CE_NOM = 0.1;
export const C_CE = 0.1004;
export const REDOX_SOLS = [
  { name: "Solution A de fer(II)", c0: 0.0412 },
  { name: "Solution B de fer(II)", c0: 0.0735 },
  { name: "Solution C de fer(II)", c0: 0.0268 },
] as const;
export const REDOX_PRISE = [10, 20] as const;
export const REDOX_AGIT = ["Sans agitation", "Avec agitation"] as const;
/** Fraction du fer(II) oxydée par l'air avant le dosage. */
const F0 = 0.002;
export interface RedoxSetup { sol: number; V: number; prise: number; agit: number }
/** Volume équivalent réel : seul le fer(II) non oxydé est dosé, soit (1 − F0) de la quantité préparée. */
export const veqVrai = (sol: number, prise: number) => (REDOX_SOLS[sol].c0 * REDOX_PRISE[prise] * (1 - F0)) / C_CE;
/** Potentiel réel (V/ENH) de la solution après ajout de V mL de titrant. */
export function potentiel(s: RedoxSetup): number {
  const nF = REDOX_SOLS[s.sol].c0 * REDOX_PRISE[s.prise]; // mmol
  const nC = C_CE * s.V;
  const a = F0 * nF, nF2 = nF - a;
  if (nC <= 0) return E_FE + NERNST * Math.log10(a / nF2);
  const A = K_REDOX - 1, B = -(a + K_REDOX * (nF2 + nC)), C = K_REDOX * nF2 * nC;
  const y = (2 * C) / (-B + Math.sqrt(B * B - 4 * A * C));
  const fe3 = y + a, fe2 = nF2 - y, ce3 = y, ce4 = nC - y;
  return fe2 >= ce4 ? E_FE + NERNST * Math.log10(fe3 / fe2) : E_CE + NERNST * Math.log10(ce4 / ce3);
}
/** Potentiel lu contre l'électrode au calomel saturé (V), arrondi au mV, avec le bruit d'agitation. */
export function potentielLu(s: RedoxSetup): number {
  const rand = rng(Math.round(s.V * 20) * 53 + s.sol * 11 + s.prise * 3 + s.agit + 17);
  const noise = (rand() * 2 - 1) * (s.agit ? 0.0012 : 0.007);
  return q(potentiel(s) - E_ECS + 0.003 + noise, 0.001);
}

/* ================================================================== polarimètre */
export const POLAR_SOLS = [
  { name: "Saccharose", alpha: 66.5 },
  { name: "D-glucose (à l'équilibre)", alpha: 52.7 },
  { name: "D-fructose", alpha: -92.4 },
  { name: "Saccharose de concentration inconnue", alpha: 66.5 },
] as const;
export const POLAR_TUBE = ["Tube de 10 cm", "Tube de 20 cm"] as const;
export const POLAR_ZERO = ["Zéro non fait", "Zéro fait (tube d'eau)"] as const;
export const POLAR_MODE = ["Mesure d'une solution", "Suivi de l'inversion du saccharose (HCl)"] as const;
/** Longueurs réelles des tubes (dm). */
const L_TUBE = [0.9985, 1.9972];
/** Concentration réelle de la solution inconnue (g pour 100 mL). */
export const C_INCONNUE = 12.4;
/** Défaut de zéro de l'analyseur (degrés). */
export const ZERO_POLAR = 0.14;
/** Constante de vitesse de l'inversion (min⁻¹, temps du modèle) et rapport α∞/α₀. */
export const K_INV = 0.0125;
export const RAPPORT_INV = -0.33;
/** Une seconde réelle vaut POLAR_SPEED minutes du modèle. */
export const POLAR_SPEED = 1;
export interface PolarSetup { sol: number; c: number; tube: number; zero: number; mode: number }
const c0Polar = (s: PolarSetup) => (s.sol === 3 ? C_INCONNUE : s.c);
/** Rotation vraie (degrés) de la solution à l'instant t (min) après l'ajout d'acide en mode inversion. */
export function rotationVraie(s: PolarSetup, t: number): number {
  const a0 = (POLAR_SOLS[s.mode === 1 ? 0 : s.sol].alpha * L_TUBE[s.tube] * c0Polar(s.mode === 1 ? { ...s, sol: 0 } : s)) / 100;
  if (s.mode === 0) return a0;
  const ainf = RAPPORT_INV * a0;
  return ainf + (a0 - ainf) * Math.exp(-K_INV * t);
}
/** Rotation lue (degrés) : défaut de zéro, résolution 0,05°, bruit de ± 0,02°. */
export function rotationLue(s: PolarSetup, t: number): number {
  const rand = rng(Math.round(t * 2) * 97 + Math.round(s.c * 2) * 7 + s.sol * 13 + s.tube + s.mode * 5 + 3);
  return q(rotationVraie(s, t) + (s.zero ? 0 : ZERO_POLAR) + (rand() * 2 - 1) * 0.02, 0.05);
}

/* ================================================================== chromatographie sur couche mince */
export const CCM_PIGMENTS = [
  { name: "β-carotène", color: "#ff8a1f", rf0: 0.97 },
  { name: "phéophytine a", color: "#9a9a74", rf0: 0.82 },
  { name: "chlorophylle a", color: "#2f8f6a", rf0: 0.64 },
  { name: "chlorophylle b", color: "#7fa83a", rf0: 0.45 },
  { name: "xanthophylles", color: "#e8c53a", rf0: 0.25 },
] as const;
export const CCM_ELUANTS = [
  { name: "Heptane pur (très peu polaire)", eps: 0.35 },
  { name: "Éther de pétrole / acétone 70/30", eps: 1 },
  { name: "Acétone / éther de pétrole 70/30 (plus polaire)", eps: 2.2 },
] as const;
export const CCM_ECH = [
  { name: "Extrait d'épinards", pig: [0, 1, 2, 3, 4] },
  { name: "Extrait de carotte", pig: [0, 4] },
  { name: "Extrait de feuilles de laurier", pig: [0, 2, 3, 4] },
  { name: "Mélange de référence (cinq pigments)", pig: [0, 1, 2, 3, 4] },
] as const;
export const CCM_VOL = ["Dépôt de 1 µL", "Dépôt de 3 µL", "Dépôt de 10 µL"] as const;
const D0 = [2, 4, 7]; // mm
/** Distance du front du solvant à la ligne de dépôt (cm) : x² ∝ t (loi de Washburn), 8,0 cm à 30 min. */
export const front = (t: number) => 8 * Math.sqrt(Math.max(0, t) / 30);
export const rfVrai = (pig: number, eluant: number) => CCM_PIGMENTS[pig].rf0 ** (1 / CCM_ELUANTS[eluant].eps);
export interface CcmSetup { eluant: number; ech: number; t: number; vol: number }
export interface Tache { pig: number; name: string; color: string; d: number; diam: number }
/** Taches visibles : distance du centre à la ligne de dépôt (cm, au 1 mm) et diamètre (mm). */
export function plaque(s: CcmSetup): Tache[] {
  const f = front(s.t);
  return CCM_ECH[s.ech].pig.map((p) => {
    const rf = rfVrai(p, s.eluant);
    const rand = rng(p * 31 + s.eluant * 7 + s.ech * 3 + 1);
    return { pig: p, name: CCM_PIGMENTS[p].name, color: CCM_PIGMENTS[p].color, d: q(rf * f + (rand() * 2 - 1) * 0.03, 0.05), diam: D0[s.vol] * (1 + 0.6 * rf) };
  }).sort((a, b) => a.d - b.d);
}
/** Résolution entre deux taches : écart des centres divisé par le diamètre moyen. */
export const resolution = (a: Tache, b: Tache) => Math.abs(b.d - a.d) * 10 / ((a.diam + b.diam) / 2);
