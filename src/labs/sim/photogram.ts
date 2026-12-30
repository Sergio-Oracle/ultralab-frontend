/**
 * Photogrammétrie aérienne d'un site (vague E11) : emprise au sol d'une photo, distance entre prises de vue, nombre de photos,
 * durée de vol et précision en altitude. Géométrie exacte d'un nadir parfait au-dessus d'un terrain plat : GSD = H·p/f ; précision en profondeur
 * du couple stéréo σZ = (H/B)·GSD·σpx (cas normal, erreur de pointé σpx indépendante). Capteur d'un drone courant (1 pouce, 20 Mpx) ; vitesse fixée à 5 m/s.
 * Hors modèle : relief, parallaxe de l'ombre, flou de bougé, auto-étalonnage, points d'appui.
 */
import { gauss, rng } from "./metrology";
export const CAPTEUR = { largeur: 13.2, nx: 5472, ny: 3648 } as const;
/** Taille du pixel en mm. */
export const PIXEL = CAPTEUR.largeur / CAPTEUR.nx;
export const VITESSE = 5;
export const INTERVALLE_MIN = 2;
export const AUTONOMIE = 1200;
export const SITES_PHOTO = [
  { nom: "Fosse de 40 × 30 m", L: 40, l: 30 },
  { nom: "Nécropole de 100 × 60 m", L: 100, l: 60 },
  { nom: "Cité de 300 × 200 m", L: 300, l: 200 },
] as const;
export interface PhotoSetup { site: number; H: number; f: number; ovL: number; ovT: number; sigma: number; graine: number }
export interface Plan {
  /** m par pixel. */
  gsd: number;
  /** Emprise d'une photo (m) le long de la ligne de vol et en travers. */
  a: number;
  b: number;
  /** Distance entre prises de vue (m) et entre lignes (m). */
  B: number;
  E: number;
  lignes: number;
  parLigne: number;
  photos: number;
  distance: number;
  duree: number;
  intervalle: number;
  /** Rapport base sur hauteur. */
  bh: number;
  sigmaZ: number;
  sigmaXY: number;
  /** Nombre moyen d'images qui voient un même point. */
  vues: number;
  intervalleOk: boolean;
  autonomieOk: boolean;
  /** Erreur quadratique moyenne de 100 points de contrôle simulés (m). */
  rmse: number;
}
const melange = (n: number) => { let h = n | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
export function plan(s: PhotoSetup): Plan {
  const site = SITES_PHOTO[s.site];
  const gsd = (s.H * PIXEL) / s.f;
  const a = gsd * CAPTEUR.ny, b = gsd * CAPTEUR.nx;
  const B = a * (1 - s.ovL / 100), E = b * (1 - s.ovT / 100);
  const lignes = Math.max(1, Math.ceil((site.l - b) / E - 1e-9) + 1);
  const parLigne = Math.max(2, Math.ceil((site.L - a) / B - 1e-9) + 1);
  const distance = lignes * site.L + (lignes - 1) * E;
  const bh = B / s.H;
  const sigmaZ = (s.H / B) * gsd * s.sigma;
  const r = rng(melange(s.graine * 7919 + 13));
  let q = 0;
  for (let i = 0; i < 100; i++) { const e = sigmaZ * gauss(r); q += e * e; }
  const duree = distance / VITESSE;
  const intervalle = B / VITESSE;
  return {
    gsd, a, b, B, E, lignes, parLigne, photos: lignes * parLigne, distance, duree, intervalle, bh, sigmaZ, sigmaXY: gsd * s.sigma,
    vues: 1 / ((1 - s.ovL / 100) * (1 - s.ovT / 100)), intervalleOk: intervalle >= INTERVALLE_MIN, autonomieOk: duree <= AUTONOMIE, rmse: Math.sqrt(q / 100),
  };
}
