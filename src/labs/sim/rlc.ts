/** Circuit RLC série en régime sinusoïdal. Unités : Ω, H, F, Hz, V. */
export interface Rlc {
  R: number;
  L: number;
  C: number;
}

export const resonance = ({ L, C }: Rlc) => 1 / (2 * Math.PI * Math.sqrt(L * C));
export const quality = ({ R, L, C }: Rlc) => Math.sqrt(L / C) / R;
export const bandwidth = (c: Rlc) => resonance(c) / quality(c);

export function impedance(c: Rlc, f: number) {
  const w = 2 * Math.PI * f;
  const x = w * c.L - 1 / (w * c.C); // réactance
  return { x, z: Math.hypot(c.R, x), phase: Math.atan2(x, c.R) };
}

/** Courant et tension aux bornes du condensateur et de la bobine (amplitudes) pour une source d'amplitude v. */
export function response(c: Rlc, f: number, v: number) {
  const { z, phase, x } = impedance(c, f);
  const i = v / z;
  const w = 2 * Math.PI * f;
  return { z, phase, x, i, vC: i / (w * c.C), vL: i * w * c.L, vR: i * c.R, gain: c.R / z };
}
