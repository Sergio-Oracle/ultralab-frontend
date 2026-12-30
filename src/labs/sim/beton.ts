/**
 * Béton armé (vague E10) : poutre rectangulaire sur deux appuis, flexion simple à l'état limite ultime,
 * bloc de contraintes rectangulaire (Eurocode 2, bétons de fck ≤ 50 MPa : λ = 0,8, η = 1), acier S500 à palier horizontal.
 * fcd = fck/1,5 ; fyd = 500/1,15 ; déformation ultime du béton 3,5 ‰ ; module de l'acier 200 GPa.
 * Section sous-armée : l'acier plastifie (rupture ductile, avertie par une forte fissuration).
 * Section sur-armée : le béton s'écrase avant que l'acier plastifie (rupture fragile) ; x est alors calculé par la compatibilité des déformations.
 * Simplifié : pas de flexion composée, d'effort tranchant, d'armatures comprimées, de fluage ni de flèche ; enrobage 30 mm, cadres Ø8 ;
 * la charge q est une valeur de CALCUL (déjà pondérée), le poids propre est ajouté pondéré par 1,35.
 */
export const CLASSES = [
  { name: "C20/25", fck: 20, fctm: 2.2 },
  { name: "C25/30", fck: 25, fctm: 2.6 },
  { name: "C30/37", fck: 30, fctm: 2.9 },
  { name: "C35/45", fck: 35, fctm: 3.2 },
  { name: "C40/50", fck: 40, fctm: 3.5 },
] as const;
export const DIAMETRES = [10, 12, 14, 16, 20, 25] as const;
export const FYK = 500;
export const FYD = FYK / 1.15;
export const ES = 200000;
export const ECU = 0.0035;
export const XI_LIM = ECU / (ECU + FYD / ES);
export const ENROBAGE = 30;
export const CADRE = 8;
export interface PoutreSetup { classe: number; b: number; h: number; nb: number; diam: number; L: number; q: number }
export interface PoutreRes {
  d: number;
  As: number;
  rho: number;
  AsMin: number;
  AsMax: number;
  fcd: number;
  /** Hauteur comprimée (mm). */
  x: number;
  xi: number;
  /** Contrainte de l'acier à la rupture (MPa) : fyd si l'acier plastifie. */
  sigmaS: number;
  ductile: boolean;
  /** Moment résistant (kN·m). */
  MRd: number;
  /** Moment de fissuration (kN·m), section non fissurée. */
  Mcr: number;
  /** Poids propre (kN/m), non pondéré. */
  g: number;
  /** Moment sollicitant (kN·m) = (q + 1,35 g)·L²/8. */
  MEd: number;
  taux: number;
  etat: "non fissurée" | "fissurée" | "rupture";
  /** Charge répartie q (kN/m) qui amène exactement à la rupture. */
  qRupture: number;
}
export function poutre(s: PoutreSetup): PoutreRes {
  const c = CLASSES[s.classe], fcd = c.fck / 1.5;
  const phi = s.diam;
  const d = s.h - ENROBAGE - CADRE - phi / 2;
  const As = (s.nb * Math.PI * phi * phi) / 4;
  const xy = (As * FYD) / (0.8 * s.b * fcd); // hauteur comprimée si l'acier plastifie
  let x = xy, sigmaS = FYD, ductile = true;
  if (xy / d > XI_LIM) {
    // béton écrasé, acier élastique : 0,8·b·fcd·x² + As·Es·εcu·x − As·Es·εcu·d = 0
    const a = 0.8 * s.b * fcd, bq = As * ES * ECU, cq = -As * ES * ECU * d;
    x = (-bq + Math.sqrt(bq * bq - 4 * a * cq)) / (2 * a);
    sigmaS = Math.min(FYD, (ES * ECU * (d - x)) / x);
    ductile = false;
  }
  const MRd = (0.8 * s.b * x * fcd * (d - 0.4 * x)) / 1e6;
  const Mcr = (c.fctm * s.b * s.h * s.h) / 6 / 1e6;
  const g = (25 * s.b * s.h) / 1e6;
  const w = 1.35 * g, k = (s.L * s.L) / 8;
  const MEd = (s.q + w) * k;
  const taux = MEd / MRd;
  const etat = MEd >= MRd ? "rupture" : MEd >= Mcr ? "fissurée" : "non fissurée";
  return {
    d, As, rho: As / (s.b * d), AsMin: Math.max((0.26 * c.fctm * s.b * d) / FYK, 0.0013 * s.b * d), AsMax: 0.04 * s.b * s.h,
    fcd, x, xi: x / d, sigmaS, ductile, MRd, Mcr, g, MEd, taux, etat, qRupture: Math.max(0, MRd / k - w),
  };
}
