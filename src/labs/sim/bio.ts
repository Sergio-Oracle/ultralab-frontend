/**
 * Biologie de paillasse (vague E8) : électrophorèse d'ADN sur gel d'agarose, croissance bactérienne (DO600 et dénombrement),
 * microscope optique avec réticule oculaire. Chaque modèle sépare le VRAI de ce que l'étudiant PEUT LIRE.
 * Valeurs : ordres de grandeur de la littérature et des protocoles usuels, à faire relire par un enseignant de biologie.
 */
import { gauss, rng } from "./metrology";

const q = (x: number, res: number) => Math.round(x / res + 1e-9) * res;

/* ================================================================== électrophorèse sur gel d'agarose */
/** Distance migrée (mm) à 100 V pendant 60 min : d = A − B·log10(L), jusqu'à une limite d'exclusion du gel (dmin). */
export const GELS = [
  { name: "Agarose 0,8 %", A: 75.4, B: 15.2, dmin: 10 },
  { name: "Agarose 1,0 %", A: 86.5, B: 18.3, dmin: 12 },
  { name: "Agarose 1,5 %", A: 105.2, B: 23.6, dmin: 16 },
  { name: "Agarose 2,0 %", A: 125.7, B: 29.9, dmin: 20 },
] as const;
/** Longueur du gel dans le sens de la migration (mm) : au-delà, le fragment est sorti du gel. */
export const GEL_LEN = 90;
export const LADDER = [250, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 8000, 10000] as const;
export const GEL_ECH = [
  { name: "Fragment inconnu (produit de PCR)", frag: [1850], noms: ["fragment unique"] },
  { name: "Plasmide digéré (trois fragments)", frag: [4210, 2380, 960], noms: ["grand fragment", "fragment moyen", "petit fragment"] },
  { name: "Plasmide non digéré (trois formes)", frag: [4500, 7550, 9800], noms: ["superenroulée", "linéaire", "relâchée"] },
  { name: "Deux fragments voisins (1000 et 1150 pb)", frag: [1000, 1150], noms: ["fragment court", "fragment long"] },
] as const;
export interface GelSetup { gel: number; ech: number; U: number; t: number }
export interface Bande { lane: 0 | 1; L: number; nom: string; d: number; w: number; sorti: boolean; masse: number }
/** Distance vraie (mm) d'un fragment de L paires de bases dans le gel, pour la tension et la durée choisies. */
export function distanceVraie(gel: number, L: number, U: number, t: number): number {
  const g = GELS[gel];
  const d100 = Math.max(g.dmin, g.A - g.B * Math.log10(L));
  return d100 * (U / 100) * (t / 60);
}
/** Largeur d'une bande (mm) : elle s'élargit par diffusion avec la durée. */
export const largeur = (t: number) => (t <= 0 ? 1 : 0.5 + 0.7 * Math.sqrt(t / 60));
/** Les deux pistes : l'échelle (piste 0) et l'échantillon (piste 1). Lecture à la règle au 0,5 mm. Au-dessus de 120 V le gel chauffe : la piste de l'échantillon avance 3 % de plus par tranche de 30 V. */
export function bandes(s: GelSetup): Bande[] {
  const out: Bande[] = [];
  const rand = rng(s.gel * 101 + s.ech * 13 + Math.round(s.U) + Math.round(s.t) * 7 + 5);
  const chauffe = 1 + (0.03 * Math.max(0, s.U - 120)) / 30;
  const mk = (lane: 0 | 1, L: number, nom: string, m: number) => {
    const dv = distanceVraie(s.gel, L, s.U, s.t) * (lane === 1 ? chauffe : 1);
    out.push({ lane, L, nom, d: q(dv + (rand() * 2 - 1) * 0.25, 0.5), w: largeur(s.t), sorti: dv > GEL_LEN, masse: m });
  };
  LADDER.forEach((L) => mk(0, L, `${L} pb`, 1));
  GEL_ECH[s.ech].frag.forEach((L, i) => mk(1, L, GEL_ECH[s.ech].noms[i], 1));
  return out;
}
export const resolutionGel = (a: Bande, b: Bande) => Math.abs(b.d - a.d) / ((a.w + b.w) / 2);

/* ================================================================== croissance bactérienne */
export const SOUCHES = [
  { name: "Escherichia coli K-12", mu: 2.0, Tmin: 8, Topt: 39, Tmax: 48, h0: 1.1 },
  { name: "Bacillus subtilis", mu: 1.5, Tmin: 8, Topt: 36, Tmax: 50, h0: 1.6 },
  { name: "Pseudomonas fluorescens", mu: 1.3, Tmin: 2, Topt: 27, Tmax: 35, h0: 1.4 },
] as const;
export const MILIEUX = [
  { name: "Bouillon LB (riche)", f: 1, Nmax: 4e9, h0: 0, fond: 0.04 },
  { name: "Milieu minimum, glucose 0,4 %", f: 0.45, Nmax: 2.5e9, h0: 0.8, fond: 0.006 },
  { name: "Milieu minimum, glucose 0,04 %", f: 0.25, Nmax: 6e8, h0: 1.2, fond: 0.006 },
] as const;
export const TEMPS = [25, 30, 37, 42] as const;
export const DILOD = [1, 2, 5, 10] as const;
/** Densité cellulaire au départ (UFC/mL), OD600 d'une cellule/mL (1 unité de DO ≈ 8·10⁸ UFC/mL). */
export const N0 = 1.6e7;
export const SIGMA = 1 / 8e8;
/** Lumière parasite du spectrophotomètre : la DO lue sature vers 2. */
const STRAY = 0.01;
export interface CroissSetup { souche: number; milieu: number; T: number; t: number; dilod: number; blanc: number; dil: number }
/** Taux de croissance maximal (h⁻¹) selon la température : modèle à températures cardinales (Rosso). */
export function muMax(souche: number, milieu: number, T: number): number {
  const s = SOUCHES[souche];
  if (T <= s.Tmin || T >= s.Tmax) return 0;
  const num = (T - s.Tmax) * (T - s.Tmin) ** 2;
  const den = (s.Topt - s.Tmin) * ((s.Topt - s.Tmin) * (T - s.Topt) - (s.Topt - s.Tmax) * (s.Topt + s.Tmin - 2 * T));
  return Math.max(0, s.mu * MILIEUX[milieu].f * (num / den));
}
/** Durée de latence (h) : h0 « travail à fournir » divisé par μ. */
export const latence = (souche: number, milieu: number, T: number) => {
  const mu = muMax(souche, milieu, T);
  return mu > 0 ? (SOUCHES[souche].h0 + MILIEUX[milieu].h0) / mu : Infinity;
};
/** Densité vraie (UFC/mL) à t minutes : modèle de Baranyi et Roberts (latence, exponentielle, plateau). */
export function densite(s: Pick<CroissSetup, "souche" | "milieu" | "T">, tMin: number): number {
  const mu = muMax(s.souche, s.milieu, s.T);
  if (mu <= 0) return N0;
  const t = tMin / 60, h0 = SOUCHES[s.souche].h0 + MILIEUX[s.milieu].h0;
  const A = t + Math.log(Math.exp(-mu * t) + Math.exp(-h0) - Math.exp(-mu * t - h0)) / mu;
  const lmax = Math.log(MILIEUX[s.milieu].Nmax / N0);
  const lnr = mu * A - Math.log(1 + (Math.exp(mu * A) - 1) / Math.exp(lmax));
  return N0 * Math.exp(lnr);
}
/** DO600 vraie (sans défaut d'appareil). */
export const doVraie = (s: CroissSetup) => densite(s, s.t) * SIGMA;
/** DO lue sur l'échantillon dilué : lumière parasite, bruit de 0,002, résolution 0,001, fond du milieu si le blanc n'est pas fait. */
export function doLue(s: CroissSetup): number {
  const d = DILOD[s.dilod];
  const vrai = doVraie(s) / d;
  const rand = rng(Math.round(s.t) * 31 + s.souche * 7 + s.milieu * 3 + Math.round(s.T) + s.dilod * 11 + 2);
  const lu = Math.log10((1 + STRAY) / (10 ** -vrai + STRAY));
  const fond = s.blanc ? 0 : MILIEUX[s.milieu].fond / d;
  return Math.max(0, q(lu + fond + (rand() * 2 - 1) * 0.002, 0.001));
}
/** Nombre de colonies sur une boîte de 0,1 mL de la dilution 10⁻ᵉ (loi de Poisson). */
export function colonies(s: CroissSetup): number {
  const att = densite(s, s.t) * 10 ** -s.dil * 0.1;
  const rand = rng(Math.round(s.t) * 17 + s.souche * 5 + s.milieu * 3 + Math.round(s.T) + s.dil * 23 + 9);
  return Math.max(0, Math.round(att + gauss(rand) * Math.sqrt(att)));
}

/* ================================================================== microscope optique */
export const OBJ = [
  { name: "Objectif ×4", nom: 4, real: 4.08, NA: 0.1, dof: 16, off: 0 },
  { name: "Objectif ×10", nom: 10, real: 9.84, NA: 0.25, dof: 10, off: 4 },
  { name: "Objectif ×40", nom: 40, real: 39.3, NA: 0.65, dof: 5, off: -6 },
  { name: "Objectif ×100 à immersion", nom: 100, real: 101.2, NA: 1.25, dof: 2.5, off: 7 },
] as const;
export const MICRO_ECH = [
  { name: "Micromètre objet (lame étalon, traits de 0,01 mm)" },
  { name: "Levure de boulangerie" },
  { name: "Globules rouges humains" },
  { name: "Épiderme d'oignon" },
  { name: "Paramécie" },
] as const;
/** Nombre de champ de l'oculaire (mm) ; le réticule porte 100 divisions de 0,1 mm dans le plan de l'oculaire. */
export const CHAMP = 18;
export const RETICULE = 100;
export interface MicroSetup { obj: number; ech: number; mp: number; ouv: number; huile: number; cell: number }
/** Taille vraie (µm) de la cellule n° k (1 à 10) de l'échantillon : (longueur, largeur). Dispersion propre à chaque population. */
export function tailleCellule(ech: number, k: number): { L: number; l: number } {
  // dix tirages normalisés (moyenne 0, écart-type 1) : l'échantillon de dix cellules a exactement la moyenne et la dispersion de la population
  const z = (which: number) => {
    const rand = rng(ech * 1000 + which * 77 + 11);
    const x = Array.from({ length: 10 }, () => gauss(rand));
    const m = x.reduce((a, b) => a + b, 0) / 10, sd = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / 9);
    return (x[k - 1] - m) / sd;
  };
  if (ech === 1) { const d = 5.4 + 0.7 * z(0); return { L: d * 1.08, l: d }; }
  if (ech === 2) { const d = 7.5 + 0.45 * z(0); return { L: d, l: d }; }
  if (ech === 3) return { L: 250 * (1 + 0.15 * z(0)), l: 95 * (1 + 0.12 * z(1)) };
  if (ech === 4) return { L: 180 * (1 + 0.12 * z(0)), l: 45 * (1 + 0.1 * z(1)) };
  return { L: 10, l: 10 };
}
/** Valeur d'une division du réticule (µm sur l'échantillon) : 100 µm divisés par le grandissement réel de l'objectif. */
export const umParDiv = (obj: number) => 100 / OBJ[obj].real;
/** Diamètre du champ (µm). */
export const champUm = (obj: number) => (CHAMP * 1000) / OBJ[obj].real;
/** Netteté et contraste de l'image (0 à 1). */
export function qualite(s: MicroSetup): { net: number; contraste: number } {
  const o = OBJ[s.obj];
  let net = Math.exp(-(((s.mp - (50 + o.off)) / o.dof) ** 2));
  if (s.obj === 3 && !s.huile) net *= 0.2;
  if (s.obj !== 3 && s.huile) net *= 0.6;
  return { net, contraste: 1 - 0.8 * ((s.ouv - 5) / 5) ** 2 };
}
export const lectureOk = (s: MicroSetup) => { const q2 = qualite(s); return q2.net > 0.5 && q2.contraste > 0.35; };
/** Limite de résolution théorique d'Abbe à 550 nm (µm) : 0,61·λ/NA. */
export const abbe = (obj: number) => (0.61 * 0.55) / OBJ[obj].NA;
/** Nombre de divisions du réticule couvertes par N traits de la lame étalon (10 µm chacun), et N choisi pour rester dans le réticule. */
export function traitsLame(obj: number): { n: number; div: number } {
  const n = Math.min(100, Math.floor((90 * umParDiv(obj)) / 10));
  const rand = rng(obj * 7 + 3);
  return { n, div: q((n * 10) / umParDiv(obj) + (rand() * 2 - 1) * 0.05, 0.1) };
}
/** Longueur lue (divisions du réticule, au 0,1) d'une dimension de l'objet en µm. */
export function lireDiv(um: number, obj: number, seed: number): number {
  const rand = rng(seed * 13 + obj * 5 + 1);
  return Math.max(0, q(um / umParDiv(obj) + (rand() * 2 - 1) * 0.08, 0.1));
}
