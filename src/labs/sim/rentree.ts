/**
 * Rentrée atmosphérique balistique (vague E12) : intégration (Runge-Kutta d'ordre 4, pas de 0,05 s) d'un corps sans portance qui entre dans l'atmosphère à
 * 120 km. Atmosphère exponentielle ρ = ρ0·exp(−h/H) avec H = 7,2 km ; pesanteur en 1/r² ; Terre sphérique immobile ; traînée de coefficient balistique β = m/(Cd·A).
 * Flux de chaleur convectif au point d'arrêt par la formule de Sutton-Graves, q = k·√(ρ/Rn)·v³ (k = 1,7415·10⁻⁴ en unités SI). Hors modèle : portance,
 * rayonnement du plasma (dominant au-delà de 10 km/s), ablation, rotation de la Terre, atmosphère réelle (une seule hauteur d'échelle).
 */
export const R_T = 6371e3;
export const MU = 3.986004418e14;
export const RHO0 = 1.225;
export const H_ECH = 7200;
export const H_ENTREE = 120e3;
export const G0 = 9.80665;
export const K_SG = 1.7415e-4;
export interface EntreeSetup { v: number; gamma: number; beta: number; rn: number }
export interface Pt { t: number; h: number; v: number; gamma: number; /** décélération aérodynamique en g */ g: number; /** flux de chaleur W/m² */ q: number }
export interface EntreeRes {
  trace: Pt[];
  gMax: number;
  hGMax: number;
  vGMax: number;
  qMax: number;
  hQMax: number;
  /** Charge thermique totale (J/m²). */
  Q: number;
  fin: "sol" | "rebond";
  tFin: number;
  vFin: number;
  /** Distance parcourue au sol (km). */
  distance: number;
}
const rho = (h: number) => RHO0 * Math.exp(-h / H_ECH);
const grav = (h: number) => MU / ((R_T + h) * (R_T + h));
/** Solution analytique d'Allen-Eggers (trajectoire rectiligne, pesanteur négligée). */
export function allenEggers(s: EntreeSetup) {
  const v = s.v * 1000, sg = Math.sin((s.gamma * Math.PI) / 180);
  const gMax = (v * v * sg) / (2 * Math.E * H_ECH) / G0;
  const hG = H_ECH * Math.log((RHO0 * H_ECH) / (s.beta * sg));
  const qMax = K_SG * v * v * v * Math.exp(-0.5) * Math.sqrt((s.beta * sg) / (3 * H_ECH * s.rn));
  const hQ = H_ECH * Math.log((3 * RHO0 * H_ECH) / (s.beta * sg));
  return { gMax, hG, vG: v * Math.exp(-0.5), qMax, hQ };
}
export function entree(s: EntreeSetup): EntreeRes {
  let h = H_ENTREE, v = s.v * 1000, g = (s.gamma * Math.PI) / 180, x = 0, t = 0, Q = 0;
  const dt = 0.05;
  const trace: Pt[] = [];
  const f = (hh: number, vv: number, gg: number): [number, number, number, number] => {
    const gr = grav(hh), r = R_T + hh;
    return [-vv * Math.sin(gg), -(rho(hh) * vv * vv) / (2 * s.beta) + gr * Math.sin(gg), (gr / vv - vv / r) * Math.cos(gg), (vv * Math.cos(gg) * R_T) / r];
  };
  const pt = (): Pt => ({ t, h, v, gamma: (g * 180) / Math.PI, g: (rho(h) * v * v) / (2 * s.beta) / G0, q: K_SG * Math.sqrt(rho(h) / s.rn) * v * v * v });
  let gMax = 0, hG = h, vG = v, qMax = 0, hQ = h, fin: EntreeRes["fin"] = "sol";
  trace.push(pt());
  let k = 0;
  while (t < 5000) {
    const p = pt();
    if (p.g > gMax) { gMax = p.g; hG = h; vG = v; }
    if (p.q > qMax) { qMax = p.q; hQ = h; }
    Q += p.q * dt;
    const k1 = f(h, v, g), k2 = f(h + (dt / 2) * k1[0], v + (dt / 2) * k1[1], g + (dt / 2) * k1[2]);
    const k3 = f(h + (dt / 2) * k2[0], v + (dt / 2) * k2[1], g + (dt / 2) * k2[2]), k4 = f(h + dt * k3[0], v + dt * k3[1], g + dt * k3[2]);
    h += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    v += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    g += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    x += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
    t += dt;
    if (++k % 10 === 0) trace.push(pt());
    if (h <= 0) { fin = "sol"; break; }
    if (g < 0 && h > H_ENTREE) { fin = "rebond"; break; }
  }
  trace.push(pt());
  return { trace, gMax, hGMax: hG, vGMax: vG, qMax, hQMax: hQ, Q, fin, tFin: t, vFin: v, distance: x / 1000 };
}
