/**
 * Ensoleillement d'une façade (vague E10) : position du soleil (déclinaison de Cooper, angle horaire en HEURE SOLAIRE VRAIE,
 * sans équation du temps ni réfraction), éclairement par ciel clair (modèle ASHRAE : flux direct normal A·exp(−B/sinβ), diffus
 * C × direct normal × 0,5 sur un plan vertical, sans réflexion du sol), ombre portée d'un débord horizontal par l'angle de profil.
 * Exact pour la géométrie ; le modèle de ciel est un ordre de grandeur (ciel clair sans poussière saharienne ni nuages).
 */
export const VILLES = [
  { name: "Dakar (14,7° N)", lat: 14.7 },
  { name: "Saint-Louis (16,0° N)", lat: 16.0 },
  { name: "Ziguinchor (12,6° N)", lat: 12.6 },
  { name: "Paris (48,9° N)", lat: 48.9 },
  { name: "Quito (équateur)", lat: -0.2 },
  { name: "Johannesburg (26,2° S)", lat: -26.2 },
] as const;
export const ORIENTATIONS = ["Nord", "Est", "Sud", "Ouest"] as const;
/** Azimut de la normale à la façade, compté depuis le sud, positif vers l'ouest (degrés). */
export const AZ_FACADE = [180, -90, 0, 90] as const;
/** Constantes du ciel clair ASHRAE, jour 21 de chaque mois : A (W/m²), B, C. */
const CIEL = [
  [1230, 0.142, 0.058], [1215, 0.144, 0.06], [1186, 0.156, 0.071], [1136, 0.18, 0.097], [1104, 0.196, 0.121], [1088, 0.205, 0.134],
  [1085, 0.207, 0.136], [1107, 0.201, 0.122], [1151, 0.177, 0.092], [1192, 0.16, 0.073], [1221, 0.149, 0.063], [1233, 0.142, 0.057],
] as const;
const MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const FENETRE_H = 1.2;
export const FENETRE_HAUT = 0.2;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export interface SolSetup { ville: number; jour: number; heure: number; orient: number; debord: number }
export const declinaison = (n: number) => 23.45 * Math.sin(rad((360 / 365) * (284 + n)));
export function mois(n: number): number {
  let c = 0;
  for (let m = 0; m < 12; m++) { c += MOIS[m]; if (n <= c) return m; }
  return 11;
}
/** Date lisible du jour n (année non bissextile). */
export function dateDuJour(n: number): string {
  const noms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const m = mois(n), avant = MOIS.slice(0, m).reduce((a, b) => a + b, 0);
  const j = n - avant;
  return `${j}${j === 1 ? "er" : ""} ${noms[m]}`;
}
export interface Position { hauteur: number; azimut: number; sinH: number }
export function position(lat: number, n: number, heure: number): Position {
  const d = rad(declinaison(n)), p = rad(lat), w = rad(15 * (heure - 12));
  const sinH = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(w);
  const az = Math.atan2(Math.sin(w), Math.cos(w) * Math.sin(p) - Math.tan(d) * Math.cos(p));
  return { hauteur: deg(Math.asin(sinH)), azimut: deg(az), sinH };
}
/** Heures solaires de lever et de coucher ; null si le soleil ne se lève pas ou ne se couche pas ce jour-là. */
export function leverCoucher(lat: number, n: number): { lever: number; coucher: number; duree: number } | { lever: null; coucher: null; duree: number } {
  const c = -Math.tan(rad(lat)) * Math.tan(rad(declinaison(n)));
  if (c >= 1) return { lever: null, coucher: null, duree: 0 };
  if (c <= -1) return { lever: null, coucher: null, duree: 24 };
  const w0 = deg(Math.acos(c)) / 15;
  return { lever: 12 - w0, coucher: 12 + w0, duree: 2 * w0 };
}
export interface Instant extends Position {
  Gdn: number;
  /** Éclairement direct reçu par la façade (W/m²). */
  direct: number;
  diffus: number;
  total: number;
  /** Fraction de la fenêtre dans l'ombre du débord (0 à 1). */
  ombre: number;
  /** Le soleil est devant la façade. */
  devant: boolean;
}
export function instant(s: SolSetup): Instant {
  const lat = VILLES[s.ville].lat, pos = position(lat, s.jour, s.heure);
  const [A, B, C] = CIEL[mois(s.jour)];
  const up = pos.hauteur > 0;
  const Gdn = up ? A * Math.exp(-B / pos.sinH) : 0;
  const dg = rad(pos.azimut - AZ_FACADE[s.orient]);
  const cosT = up ? Math.cos(rad(pos.hauteur)) * Math.cos(dg) : 0;
  const devant = cosT > 0;
  const direct = devant ? Gdn * cosT : 0;
  const diffus = up ? C * Gdn * 0.5 : 0;
  let ombre = 0;
  if (devant && s.debord > 0) {
    const tanOmega = Math.tan(rad(pos.hauteur)) / Math.cos(dg);
    ombre = Math.min(1, Math.max(0, (s.debord * tanOmega - FENETRE_HAUT) / FENETRE_H));
  }
  return { ...pos, Gdn, direct, diffus, total: direct + diffus, ombre, devant };
}
export interface Jour {
  dec: number;
  duree: number;
  lever: number | null;
  coucher: number | null;
  /** Hauteur du soleil à midi solaire (degrés). */
  hMidi: number;
  /** Énergie reçue par la façade dans la journée (kWh/m²), sans protection. */
  energie: number;
  /** Énergie reçue par la fenêtre avec le débord (kWh/m²). */
  energieAvecDebord: number;
}
export function jour(s: SolSetup): Jour {
  const lat = VILLES[s.ville].lat, lc = leverCoucher(lat, s.jour);
  let e = 0, ed = 0;
  const pas = 0.1;
  for (let h = pas / 2; h < 24; h += pas) {
    const i = instant({ ...s, heure: h });
    e += i.total * pas;
    ed += (i.direct * (1 - i.ombre) + i.diffus) * pas;
  }
  return { dec: declinaison(s.jour), duree: lc.duree, lever: lc.lever, coucher: lc.coucher, hMidi: position(lat, s.jour, 12).hauteur, energie: e / 1000, energieAvecDebord: ed / 1000 };
}
