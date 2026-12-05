/** Tuyère de Laval idéale (gaz parfait, écoulement isentropique 1D). */

/** Rapport de section A/A* en fonction du Mach. */
export function areaRatio(M: number, g: number): number {
  return (1 / M) * Math.pow(((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M)), (g + 1) / (2 * (g - 1)));
}

/** Mach supersonique de sortie pour un rapport de sections donné (bissection, ε ≥ 1). */
export function exitMach(eps: number, g: number): number {
  let lo = 1;
  let hi = 30;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (areaRatio(mid, g) < eps) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Rapport de pression p/p0 au Mach M. */
export const pressureRatio = (M: number, g: number) => Math.pow(1 + ((g - 1) / 2) * M * M, -g / (g - 1));

export interface NozzleResult {
  mach: number;
  pe: number; // bar
  cf: number; // coefficient de poussée
  thrust: number; // kN
  adapted: "sous-détendue" | "adaptée" | "sur-détendue";
}

/**
 * @param throatDiameterMm diamètre du col
 * @param eps rapport de sections sortie/col
 * @param pc pression chambre, bar
 * @param pa pression ambiante, bar (0 = vide)
 * @param g rapport des chaleurs spécifiques (≈ 1,2 pour des gaz de combustion)
 */
export function nozzle(throatDiameterMm: number, eps: number, pc: number, pa: number, g = 1.2): NozzleResult {
  const mach = exitMach(eps, g);
  const pr = pressureRatio(mach, g);
  const pe = pr * pc;
  const momentum = Math.sqrt(((2 * g * g) / (g - 1)) * Math.pow(2 / (g + 1), (g + 1) / (g - 1)) * (1 - Math.pow(pr, (g - 1) / g)));
  const cf = momentum + ((pe - pa) / pc) * eps;
  const at = (Math.PI * Math.pow(throatDiameterMm / 1000, 2)) / 4; // m²
  const thrust = (cf * pc * 1e5 * at) / 1000;
  const tol = 0.03 * pa || 1e-9;
  const adapted = Math.abs(pe - pa) <= Math.max(tol, 0.02) ? "adaptée" : pe > pa ? "sous-détendue" : "sur-détendue";
  return { mach, pe, cf, thrust, adapted };
}
