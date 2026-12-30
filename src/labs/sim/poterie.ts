/**
 * Tesson de bord et reconstitution d'un vase (vague E11). Un tesson de bord est un arc de cercle : sa corde c et sa flèche s donnent le rayon
 * R = c²/(8 s) + s/2, donc le diamètre D = c²/(4 s) + s. Mais la flèche d'un petit arc est minuscule, donc très sensible à l'erreur de mesure.
 * Le vase est un solide de révolution dont le profil est un polygone (rayon, hauteur) proportionnel au diamètre D de l'ouverture : volume exact
 * des troncs de cône. Formes types simplifiées, pas des relevés de céramiques réelles.
 */
import { gauss, rng } from "./metrology";
export interface Forme { nom: string; /** points (r/D, z/D) du bas vers le bord ; le dernier a r/D = 0,5 */ prof: readonly (readonly [number, number])[] }
export const FORMES: readonly Forme[] = [
  { nom: "Bol", prof: [[0.16, 0], [0.3, 0.05], [0.42, 0.2], [0.49, 0.35], [0.5, 0.45]] },
  { nom: "Jatte", prof: [[0.2, 0], [0.38, 0.08], [0.5, 0.25], [0.52, 0.45], [0.5, 0.7]] },
  { nom: "Jarre", prof: [[0.28, 0], [0.5, 0.1], [0.65, 0.45], [0.62, 0.8], [0.5, 1.1]] },
  { nom: "Cruche", prof: [[0.4, 0], [0.8, 0.2], [1.0, 0.7], [0.75, 1.3], [0.5, 1.8]] },
];
/** Rapport hauteur / diamètre d'ouverture. */
export const hd = (f: number) => FORMES[f].prof[FORMES[f].prof.length - 1][1];
/** Hauteur du vase (cm) pour un diamètre d'ouverture D (cm). */
export const hauteur = (f: number, D: number) => hd(f) * D;
/** Capacité (litres) d'un vase de diamètre D (cm) et de paroi e (cm), jusqu'au bord. Intérieur : rayon extérieur moins l'épaisseur. */
export function capacite(f: number, D: number, e: number): number {
  const p = FORMES[f].prof;
  let v = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const r1 = Math.max(0, p[i][0] * D - e), r2 = Math.max(0, p[i + 1][0] * D - e), h = (p[i + 1][1] - p[i][1]) * D;
    v += (Math.PI * h * (r1 * r1 + r1 * r2 + r2 * r2)) / 3;
  }
  return v / 1000;
}
export const fragment = (D: number, frac: number) => {
  const theta = 2 * Math.PI * (frac / 100);
  return { theta, corde: D * Math.sin(theta / 2), fleche: (D / 2) * (1 - Math.cos(theta / 2)) };
};
/** Diamètre déduit d'une corde et d'une flèche. */
export const diametre = (c: number, s: number) => c * c / (4 * s) + s;
const melange = (n: number) => { let h = n | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
export interface PoterieSetup { forme: number; D: number; frac: number; sigma: number; n: number; graine: number; e: number }
export interface Reconstitution {
  theta: number;
  corde: number;
  fleche: number;
  /** Moyennes des n mesures (cm). */
  cordeMes: number;
  flecheMes: number;
  Dest: number;
  /** Incertitude-type sur D (cm), par propagation de la corde et de la flèche moyennes. */
  uD: number;
  erreur: number;
  hauteurEst: number;
  capaciteVraie: number;
  capaciteEst: number;
  /** Incertitude-type sur la capacité (litres), propagée à partir de uD. */
  uV: number;
}
export function reconstituer(s: PoterieSetup): Reconstitution {
  const fr = fragment(s.D, s.frac);
  const r = rng(melange(s.graine * 104729 + s.n * 31 + 7));
  const sig = s.sigma / 10; // mm → cm
  let c = 0, f = 0;
  for (let i = 0; i < s.n; i++) { c += fr.corde + sig * gauss(r); f += fr.fleche + sig * gauss(r); }
  c /= s.n; f /= s.n;
  const Dest = f > 0.001 ? diametre(c, f) : NaN;
  // propagation : ∂D/∂c = c/(2 s), ∂D/∂s = 1 − c²/(4 s²)
  const u = sig / Math.sqrt(s.n);
  const uD = Math.hypot((fr.corde / (2 * fr.fleche)) * u, (1 - (fr.corde * fr.corde) / (4 * fr.fleche * fr.fleche)) * u);
  const Vest = capacite(s.forme, Dest, s.e), Vvr = capacite(s.forme, s.D, s.e);
  const dV = (capacite(s.forme, s.D + 0.01, s.e) - capacite(s.forme, s.D - 0.01, s.e)) / 0.02;
  return { theta: fr.theta, corde: fr.corde, fleche: fr.fleche, cordeMes: c, flecheMes: f, Dest, uD, erreur: Dest - s.D, hauteurEst: hauteur(s.forme, Dest), capaciteVraie: Vvr, capaciteEst: Vest, uV: Math.abs(dV) * uD };
}
