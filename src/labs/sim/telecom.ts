/** Bilan de liaison radio en espace libre. */
const C = 299792458;

/** Affaiblissement en espace libre (dB), d en km, f en MHz. */
export const fspl = (dKm: number, fMHz: number) => 32.44 + 20 * Math.log10(dKm) + 20 * Math.log10(fMHz);

/** Gain d'une antenne parabolique (dBi), diamètre en m, fréquence en MHz, rendement η. */
export function dishGain(dM: number, fMHz: number, eta = 0.55): number {
  const x = (Math.PI * dM * fMHz * 1e6) / C;
  return 10 * Math.log10(eta * x * x);
}

/** Ouverture à −3 dB (degrés) ≈ 70·λ/D. */
export const beamwidth = (dM: number, fMHz: number) => (70 * (C / (fMHz * 1e6))) / dM;

export interface LinkBudget {
  gain: number;
  beam: number;
  loss: number;
  rx: number; // dBm
  margin: number; // dB au-dessus de la sensibilité
  ok: boolean;
}

/** Liaison entre deux paraboles identiques. */
export function link(dKm: number, fMHz: number, txDbm: number, dishM: number, sensitivityDbm = -90): LinkBudget {
  const gain = dishGain(dishM, fMHz);
  const loss = fspl(dKm, fMHz);
  const rx = txDbm + 2 * gain - loss;
  return { gain, beam: beamwidth(dishM, fMHz), loss, rx, margin: rx - sensitivityDbm, ok: rx >= sensitivityDbm };
}
