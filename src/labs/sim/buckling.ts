/** Flambement d'un poteau : charge critique d'Euler et résistance à l'écrasement. */
export const E_STEEL = 210e9;
export type Fixity = "articulé–articulé" | "encastré–libre" | "encastré–articulé" | "encastré–encastré";
export const K_FACTOR: Record<Fixity, number> = { "articulé–articulé": 1, "encastré–libre": 2, "encastré–articulé": 0.7, "encastré–encastré": 0.5 };
export const FIXITIES = Object.keys(K_FACTOR) as Fixity[];
/** Section carrée pleine de côté a (m) : aire et moment quadratique minimal. */
export const square = (a: number) => ({ area: a * a, I: a ** 4 / 12 });
export const eulerLoad = (E: number, I: number, L: number, K: number) => (Math.PI ** 2 * E * I) / (K * L) ** 2;
export const slenderness = (K: number, L: number, area: number, I: number) => (K * L) / Math.sqrt(I / area);
export const crushLoad = (area: number, fy: number) => area * fy;
/** Charge limite : le plus petit de l'écrasement et du flambement d'Euler (Euler n'a de sens que pour un poteau élancé). */
export function limitLoad(E: number, fy: number, a: number, L: number, K: number) {
  const { area, I } = square(a);
  const pe = eulerLoad(E, I, L, K);
  const pc = crushLoad(area, fy);
  return { pe, pc, p: Math.min(pe, pc), mode: pe < pc ? ("flambement" as const) : ("écrasement" as const), lambda: slenderness(K, L, area, I) };
}
