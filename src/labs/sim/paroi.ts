/**
 * Thermique d'une paroi (vague E10) : conduction en régime permanent à travers des couches planes en série.
 * R = e/λ par couche, résistances superficielles Rsi = 0,13 et Rse = 0,04 m²·K/W (flux horizontal) ; U = 1/ΣR ; densité de flux q = U·ΔT ;
 * température à chaque interface par continuité du flux. Exact pour ce modèle (1D, régime permanent, matériaux homogènes, pas de pont thermique).
 * Point de rosée par la formule de Magnus. Valeurs de λ : ordres de grandeur de tables usuelles, à faire relire.
 */
export const RSI = 0.13;
export const RSE = 0.04;
export const MURS = [
  { name: "Béton plein 20 cm", lam: 1.75, e: 0.2 },
  { name: "Brique alvéolaire 20 cm", lam: 0.3, e: 0.2 },
  { name: "Parpaing creux 20 cm", lam: 0.87, e: 0.2 },
  { name: "Pierre calcaire 40 cm", lam: 2.0, e: 0.4 },
] as const;
export const ISOLANTS = [
  { name: "Aucun", lam: 0 },
  { name: "Laine de roche (λ = 0,040)", lam: 0.04 },
  { name: "Polystyrène expansé (λ = 0,038)", lam: 0.038 },
  { name: "Polyuréthane (λ = 0,025)", lam: 0.025 },
  { name: "Liège expansé (λ = 0,042)", lam: 0.042 },
] as const;
export const POSITIONS = ["Isolation par l'intérieur", "Isolation par l'extérieur"] as const;
export interface ParoiSetup { mur: number; iso: number; eIso: number; pos: number; Ti: number; Te: number; hr: number }
export interface Couche { nom: string; e: number; lam: number; R: number }
export interface ParoiRes {
  couches: Couche[];
  Rtot: number;
  U: number;
  /** Densité de flux (W/m²), positive de l'intérieur vers l'extérieur. */
  q: number;
  /** Températures (°C) : surface intérieure, interfaces entre couches, surface extérieure ; longueur = couches + 1. */
  T: number[];
  Tsi: number;
  Tse: number;
  rosee: number;
  /** Surface intérieure plus froide que le point de rosée de l'air intérieur. */
  condSurface: boolean;
  /** Indices d'interfaces (entre couches) plus froides que le point de rosée de l'air intérieur : indicateur de risque seulement. */
  froides: number[];
}
export const rosee = (T: number, hr: number) => {
  const a = 17.62, b = 243.12, g = Math.log(hr / 100) + (a * T) / (b + T);
  return (b * g) / (a - g);
};
/** Couches de l'intérieur vers l'extérieur. */
export function couches(s: ParoiSetup): Couche[] {
  const mur = MURS[s.mur], iso = ISOLANTS[s.iso];
  const c = (nom: string, e: number, lam: number): Couche => ({ nom, e, lam, R: e / lam });
  const list: Couche[] = [c("Enduit de plâtre", 0.015, 0.35)];
  const isolant = iso.lam > 0 && s.eIso > 0 ? c(iso.name.split(" (")[0], s.eIso / 100, iso.lam) : null;
  if (isolant && s.pos === 0) list.push(isolant);
  list.push(c(mur.name.replace(/ \d+ cm$/, ""), mur.e, mur.lam));
  if (isolant && s.pos === 1) list.push(isolant);
  list.push(c("Enduit extérieur", 0.02, 1.0));
  return list;
}
export function paroi(s: ParoiSetup): ParoiRes {
  const cs = couches(s);
  const Rtot = RSI + cs.reduce((a, c) => a + c.R, 0) + RSE;
  const q = (s.Ti - s.Te) / Rtot;
  const T = [s.Ti - q * RSI];
  for (const c of cs) T.push(T[T.length - 1] - q * c.R);
  const r = rosee(s.Ti, s.hr);
  const froides = T.slice(1, -1).map((t, i) => (t < r ? i + 1 : -1)).filter((i) => i > 0);
  return { couches: cs, Rtot, U: 1 / Rtot, q, T, Tsi: T[0], Tse: T[T.length - 1], rosee: r, condSurface: T[0] < r, froides };
}
