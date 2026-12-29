/**
 * Optique de paillasse (vague E3) : banc d'optique de 2 m, goniomètre à réseau, interféromètre de Michelson.
 * Chaque modèle sépare le VRAI (focale réelle, pas réel du réseau, vis micrométrique réelle) de ce que
 * l'étudiant PEUT LIRE (graduations, vernier, comptage d'anneaux) avec leurs résolutions et défauts.
 */
import { combine, resolutionU, rng, uniform } from "./metrology";

/* ================================================================== banc d'optique */
/** Position de l'objet sur le rail (cm). */
export const XO = 0;
/** Focale de la lentille divergente accolée (cm). */
export const F_DIV = -25.4;
/** Les focales réelles s'écartent des valeurs marquées de quelques % (tolérance de fabrication). */
export const LENSES = [
  { name: "Convergente marquée 10 cm", f: 10.18 },
  { name: "Convergente marquée 15 cm", f: 14.86 },
  { name: "Convergente marquée 20 cm", f: 20.35 },
  { name: "Doublet : convergente 10 cm accolée à une divergente", f: 1 / (1 / 10.18 + 1 / F_DIV) },
] as const;
export const DIAPH = [{ name: "Diaphragme ouvert (3 cm)", D: 3 }, { name: "Diaphragme fermé (1 cm)", D: 1 }] as const;
export const OPT_MODE = ["Projection sur l'écran", "Autocollimation (miroir plan accolé)"] as const;
/** Diamètre du plus grand cercle de flou qu'on juge encore net à l'œil (cm). */
export const C_NET = 0.02;
/** Hauteur de l'objet (cm). */
export const H_OBJ = 2;
/** Résolution de lecture de la graduation du rail (cm). */
export const RAIL_RES = 0.1;
export interface OptSetup { lens: number; xl: number; xe: number; diaph: number; mode: number }
export interface OptResult {
  f: number;
  /** distance objet-lentille */
  p: number;
  /** distance lentille-image (infinie si l'image est virtuelle) */
  pImg: number;
  real: boolean;
  /** position de l'image sur le rail (mode projection) */
  xi: number;
  /** écart écran - image (cm) ; en autocollimation, écart image - objet */
  delta: number;
  /** diamètre du cercle de flou sur l'écran (cm) */
  blur: number;
  /** netteté de 0 à 1 */
  sharp: number;
  net: boolean;
  /** demi-largeur de la zone où l'image paraît nette (cm) */
  zone: number;
  gamma: number;
  /** hauteur de l'image (cm, positive) */
  hImg: number;
}
export function optics(s: OptSetup): OptResult {
  const f = LENSES[s.lens].f;
  const D = DIAPH[s.diaph].D;
  const p = s.xl - XO;
  const none = { f, p, pImg: Infinity, real: false, xi: Infinity, delta: Infinity, blur: Infinity, sharp: 0, net: false, zone: 0, gamma: 0, hImg: 0 };
  if (p <= 0) return none;
  // projection : 1/p' = 1/f − 1/p ; autocollimation : la lumière traverse deux fois la lentille, 1/p' = 2/f − 1/p
  const inv = (s.mode === 1 ? 2 : 1) / f - 1 / p;
  if (inv <= 1e-9) return { ...none, p };
  const pImg = 1 / inv;
  const delta = s.mode === 1 ? pImg - p : s.xe - s.xl - pImg;
  const blur = (D * Math.abs(delta)) / pImg;
  const sharp = 1 / (1 + (blur / C_NET) ** 2);
  const gamma = s.mode === 1 ? pImg / p : pImg / p;
  return { f, p, pImg, real: true, xi: s.xl + pImg, delta, blur, sharp, net: blur <= C_NET, zone: (C_NET * pImg) / (D * (s.mode === 1 ? 2 : 1)), gamma, hImg: gamma * H_OBJ };
}
/** Position de l'écran pour laquelle l'image est exactement nette (mode projection). */
export const ecranNet = (s: OptSetup) => {
  const r = optics(s);
  return r.real ? s.xl + r.pImg : null;
};
/** Incertitude-type de la lecture d'une position sur le rail (graduation de 1 mm, repérage au mieux à 1 mm). */
export const uRail = () => combine(resolutionU(RAIL_RES), uniform(0.1));
/** Incertitude-type de la position de netteté jugée à l'œil : le quart de la zone de netteté. */
export const uNetteté = (r: OptResult) => (r.real ? r.zone / 2 / Math.sqrt(3) : Infinity);

/* ================================================================== goniomètre à réseau */
export const GRATINGS = [
  { name: "Réseau marqué 300 traits/mm", N: 299.1 },
  { name: "Réseau marqué 600 traits/mm", N: 601.8 },
  { name: "Réseau marqué 1200 traits/mm", N: 1203.5 },
] as const;
export const NOMINAL_N = [300, 600, 1200] as const;
export const SOURCES = [
  { name: "Lampe à mercure", lines: [{ nm: 404.7, name: "violette" }, { nm: 435.8, name: "indigo" }, { nm: 546.1, name: "verte" }, { nm: 577.0, name: "jaune (1)" }, { nm: 579.1, name: "jaune (2)" }] },
  { name: "Lampe à cadmium (raies à identifier)", lines: [{ nm: 467.8, name: "bleue" }, { nm: 480.0, name: "bleu-vert" }, { nm: 508.6, name: "verte" }, { nm: 643.8, name: "rouge" }] },
] as const;
export const GON_INCID = ["Réseau réglé (incidence normale)", "Réseau mal réglé (tourné de 5°)"] as const;
/** Lecture du cercle quand la lunette vise le faisceau direct (ordre 0) : une valeur quelconque. */
export const Z_DIRECT = 137.35;
export const GON_RES = 1 / 60; // vernier à la minute d'arc
export interface GonSetup { src: number; raie: number; ordre: number; reseau: number; incid: number }
export interface GonResult {
  exists: boolean;
  /** raie observée */
  nm: number;
  name: string;
  /** angles vrais de déviation par rapport au faisceau direct (degrés) */
  devPlus: number;
  devMoins: number;
  /** lectures du cercle (degrés, au vernier près) */
  zero: number;
  lecDroite: number;
  lecGauche: number;
  /** résultat que l'étudiant calcule : demi-écart des lectures */
  demi: number;
  /** incertitude élargie sur une lecture (degrés) */
  U: number;
  /** écart angulaire entre les deux raies du doublet jaune (arcmin) à cet ordre, si la raie en fait partie */
  doublet: number | null;
}
const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;
export function goniometre(s: GonSetup): GonResult {
  const line = SOURCES[s.src].lines[s.raie];
  const none: GonResult = { exists: false, nm: 0, name: "", devPlus: 0, devMoins: 0, zero: Z_DIRECT, lecDroite: Z_DIRECT, lecGauche: Z_DIRECT, demi: 0, U: 0, doublet: null };
  if (!line) return none;
  const a = 1e6 / GRATINGS[s.reseau].N; // pas en nm
  const i = s.incid === 1 ? rad(5) : 0;
  const x = (s.ordre * line.nm) / a;
  const sp = Math.sin(i) + x, sm = Math.sin(i) - x;
  if (Math.abs(sp) >= 1 || Math.abs(sm) >= 1) return { ...none, nm: line.nm, name: line.name };
  const devPlus = deg(Math.asin(sp) - i);
  const devMoins = deg(i - Math.asin(sm));
  const rand = rng(s.src * 97 + s.raie * 13 + s.ordre * 7 + s.reseau * 3 + s.incid);
  const read = (v: number) => Math.round((v + (rand() * 2 - 1) * (0.3 * GON_RES)) / GON_RES) * GON_RES;
  const zero = read(Z_DIRECT);
  const lecDroite = read(Z_DIRECT + devPlus);
  const lecGauche = read(Z_DIRECT - devMoins);
  const U = 2 * combine(resolutionU(GON_RES), uniform(GON_RES));
  let doublet: number | null = null;
  if (s.src === 0 && (s.raie === 3 || s.raie === 4)) {
    const o = SOURCES[0].lines;
    const xx = (nm: number) => Math.asin(Math.sin(i) + (s.ordre * nm) / a);
    doublet = deg(Math.abs(xx(o[4].nm) - xx(o[3].nm))) * 60;
  }
  return { exists: true, nm: line.nm, name: line.name, devPlus, devMoins, zero, lecDroite, lecGauche, demi: (lecDroite - lecGauche) / 2, U, doublet };
}
/** Longueur d'onde (nm) déduite d'une mesure de demi-écart θ pour un réseau de N traits/mm à l'ordre m, incidence normale. */
export const lambdaFromAngle = (thetaDeg: number, N: number, m: number) => (Math.sin(rad(thetaDeg)) * 1e6) / (N * m);
/** Pas du réseau (traits/mm) déduit d'une raie connue. */
export const traitsFromAngle = (thetaDeg: number, nm: number, m: number) => (Math.sin(rad(thetaDeg)) * 1e6) / (m * nm);
/** Format d'un angle en degrés et minutes. */
export const dm = (d: number) => {
  const t = Math.round(d * 60);
  return `${Math.floor(t / 60)}° ${String(t % 60).padStart(2, "0")}'`;
};

/* ================================================================== interféromètre de Michelson */
export const MICH_SOURCES = [
  { name: "Laser He-Ne rouge (632,8 nm)", lines: [632.8] },
  { name: "Laser vert (532,0 nm)", lines: [532.0] },
  { name: "Lampe au sodium (doublet 589,0 et 589,6 nm)", lines: [589.0, 589.6] },
] as const;
export const MICH_REGLAGE = ["Anneaux (miroirs parallèles)", "Franges rectilignes (coin d'air)"] as const;
/** Épaisseur de la lame d'air quand la vis micrométrique est à zéro (µm). */
export const E0 = 40;
/** Erreur de gain de la vis micrométrique de l'exemplaire (+0,4 %). */
export const VIS_GAIN = 0.004;
export interface MichSetup { src: number; x: number; reglage: number; ref: number }
export interface MichResult {
  /** lecture de la vis (µm), avec son défaut de gain */
  lecture: number;
  /** déplacement réel du miroir depuis la référence (µm) */
  depl: number;
  /** nombre d'anneaux (ou de franges) défilés depuis la référence, compté à 0,1 près */
  N: number;
  /** épaisseur de la lame d'air (µm) */
  e: number;
  /** contraste des anneaux de 0 à 1 */
  contraste: number;
  /** ordre d'interférence au centre */
  ordre: number;
  U: number;
}
export function michelson(s: MichSetup): MichResult {
  const L = MICH_SOURCES[s.src].lines;
  const e = E0 + s.x;
  const lam = L[0];
  const depl = s.x - s.ref;
  const N = Math.round(((2 * depl * 1000) / lam) * 10) / 10;
  const ordre = (2 * e * 1000) / lam;
  let contraste = 1;
  if (L.length === 2) {
    const ds = 1 / L[0] - 1 / L[1]; // nm⁻¹
    contraste = Math.abs(Math.cos(Math.PI * 2 * e * 1000 * ds));
  }
  const lecture = Math.round(s.x * (1 + VIS_GAIN) * 2) / 2;
  const U = 2 * combine(resolutionU(0.5), uniform(0.5));
  return { lecture, depl, N, e, contraste, ordre, U };
}
/** Longueur d'onde (nm) déduite d'un déplacement Δd (µm) et d'un nombre N d'anneaux défilés : λ = 2Δd/N. */
export const lambdaMichelson = (dd: number, N: number) => (2 * dd * 1000) / N;
/** Épaisseur (µm) du premier brouillage du doublet : 2e(1/λ1 − 1/λ2) = 1/2. */
export const brouillageDoublet = () => {
  const [a, b] = MICH_SOURCES[2].lines;
  return 1 / (4 * (1 / a - 1 / b)) / 1000;
};
/** Période du contraste (µm) : la différence d'épaisseur entre deux brouillages successifs. */
export const periodeContraste = () => {
  const [a, b] = MICH_SOURCES[2].lines;
  return 1 / (2 * (1 / a - 1 / b)) / 1000;
};
