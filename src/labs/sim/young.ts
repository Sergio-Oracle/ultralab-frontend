/** Fentes d'Young : interférences de deux fentes de largeur finie (champ lointain). */
export function intensity(y: number, lambda: number, a: number, d: number, D: number): number {
  const s = Math.sin(Math.atan(y / D));
  const beta = (Math.PI * a * s) / lambda;
  const sinc = Math.abs(beta) < 1e-9 ? 1 : Math.sin(beta) / beta;
  const alpha = (Math.PI * d * s) / lambda;
  return Math.cos(alpha) ** 2 * sinc * sinc;
}
/** Interfrange λ·D/d (m). */
export const fringe = (lambda: number, d: number, D: number) => (lambda * D) / d;
/** Couleur approchée d'une longueur d'onde (nm). */
export function wavelengthRgb(nm: number): [number, number, number] {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  return [r, g, b];
}
