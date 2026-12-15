import { R } from "./gas";
/** Cinétique chimique : A → produits, constante de vitesse d'Arrhenius. */
export const rateConstant = (A: number, Ea: number, T: number) => A * Math.exp(-Ea / (R * T)); // Ea en J/mol
export const conc = (c0: number, k: number, t: number, order: 1 | 2) => (order === 1 ? c0 * Math.exp(-k * t) : c0 / (1 + k * c0 * t));
export const halfLife = (c0: number, k: number, order: 1 | 2) => (order === 1 ? Math.LN2 / k : 1 / (k * c0));

/** Pile Daniell Zn | Zn²⁺ ‖ Cu²⁺ | Cu : équation de Nernst. */
export const F = 96485.33212;
export function daniell(znM: number, cuM: number, T: number, E0 = 1.1): number {
  const Q = znM / cuM;
  return E0 - ((R * T) / (2 * F)) * Math.log(Q);
}
/** Quantité d'électricité disponible (C) et durée (s) pour un courant I, de `mZn` grammes de zinc consommés. */
export const zincCharge = (mZnGrams: number) => (mZnGrams / 65.38) * 2 * F;

/** Cinétique enzymatique de Michaelis-Menten avec inhibiteur. */
export type Inhibition = "aucun" | "compétitif" | "non compétitif";
export function velocity(S: number, Vmax: number, Km: number, I: number, Ki: number, kind: Inhibition): number {
  if (kind === "compétitif") return (Vmax * S) / (Km * (1 + I / Ki) + S);
  if (kind === "non compétitif") return (Vmax / (1 + I / Ki)) * (S / (Km + S));
  return (Vmax * S) / (Km + S);
}
