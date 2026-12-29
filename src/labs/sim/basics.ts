/**
 * Instruments de mesure de base (vague E2) : pied à coulisse, micromètre, balance, thermomètres, pH-mètre, conductimètre.
 * Chaque modèle sépare ce qui est VRAI (la pièce, la solution, le bain) de ce que l'APPAREIL AFFICHE
 * (défauts de l'exemplaire, manipulation, quantification, incertitude). Fonctions pures : le corrigé des TP les réutilise.
 */
import { INSTRUMENTS, calibrate, exemplar, instrumentU, measure, rng, series, type Bias, type Instrument } from "./metrology";

const quant = (x: number, res: number) => Math.round(x / res + 1e-9) * res;
const r2 = (x: number) => Math.round(x * 100) / 100;
const pick = <T,>(seed: number, list: readonly T[]): T => list[Math.floor(rng(seed * 31 + 5)() * list.length) % list.length];

/* ================================================================== pied à coulisse (vernier au 1/20 mm) */
export const PIED_PIECES = [
  { name: "Bille d'acier", dim: "diamètre", mm: 12.7 },
  { name: "Tige filetée", dim: "diamètre", mm: 5.94 },
  { name: "Rondelle", dim: "épaisseur", mm: 3.18 },
  { name: "Tube de laiton", dim: "diamètre extérieur", mm: 24.62 },
] as const;
export const PIED_SERRAGE = ["Serrage léger (contact incomplet)", "Serrage normal", "Serrage excessif (mâchoires fléchies)"] as const;
const PIED_SERRAGE_ERR = [0.04, 0, -0.06];
export const PIED_OEIL = ["Lecture de face", "Lecture de biais (parallaxe)"] as const;
export const PIED_ZERO = ["Zéro non vérifié", "Zéro corrigé (lecture à vide soustraite)"] as const;
/** Erreur de zéro de l'exemplaire n° : multiple de 0,05 mm, de −0,10 à +0,10 mm. */
export const zeroPied = (seed: number) => pick(seed, [-0.1, -0.05, 0.05, 0.1, 0.05, -0.05]);
const PIED: Instrument = { ...INSTRUMENTS.pied, noise: 0.012 };

export interface PiedSetup { piece: number; serrage: number; oeil: number; zero: number; seed: number }
export interface PiedReading {
  truth: number;
  zeroErr: number;
  shown: number;
  /** graduation entière du corps, en mm */
  main: number;
  /** trait du vernier en coïncidence (0 à 19) */
  vernier: number;
  /** lecture mâchoires fermées */
  closed: number;
  U: number;
  text: string;
}
export function pied(s: PiedSetup): PiedReading {
  const truth = PIED_PIECES[s.piece].mm;
  const zeroErr = zeroPied(s.seed);
  const rand = rng(s.piece * 17 + s.seed * 5 + s.serrage * 3 + s.oeil);
  const parallax = s.oeil === 1 ? 0.05 : 0;
  const raw = truth + zeroErr + PIED_SERRAGE_ERR[s.serrage] + parallax + PIED.noise * (rand() * 2 - 1);
  const closed = quant(zeroErr, PIED.resolution);
  const shown = r2(Math.max(0, quant(raw, PIED.resolution) - (s.zero === 1 ? closed : 0)));
  const main = Math.floor(shown + 1e-9);
  const vernier = Math.round((shown - main) / 0.05);
  const U = 2 * instrumentU(PIED, shown);
  return { truth, zeroErr, shown, main, vernier, closed, U, text: `${shown.toFixed(2).replace(".", ",")} mm` };
}

/* ================================================================== micromètre (palmer) 0,01 mm */
export const MICRO_PIECES = [
  { name: "Fil de cuivre", dim: "diamètre", mm: 0.812, soft: true },
  { name: "Feuille de papier", dim: "épaisseur", mm: 0.095, soft: true },
  { name: "Bille d'acier", dim: "diamètre", mm: 6.35, soft: false },
  { name: "Cale étalon", dim: "épaisseur", mm: 5.0, soft: false },
] as const;
export const MICRO_CLIQUET = ["Serrage à la main", "Serrage au cliquet"] as const;
export const MICRO_ZERO = ["Zéro non vérifié", "Zéro corrigé (lecture à vide soustraite)"] as const;
export const zeroMicro = (seed: number) => pick(seed, [-0.02, -0.01, 0.01, 0.02, 0.01, -0.01]);
const MICRO: Instrument = { resolution: 0.01, pct: 0, digits: 0.4, noise: 0.002, range: [0, 25], unit: "mm" };
export interface MicroSetup { piece: number; cliquet: number; zero: number; seed: number }
export interface MicroReading { truth: number; zeroErr: number; shown: number; sleeve: number; thimble: number; closed: number; U: number; text: string }
export function micrometre(s: MicroSetup): MicroReading {
  const p = MICRO_PIECES[s.piece];
  const zeroErr = zeroMicro(s.seed);
  const rand = rng(s.piece * 23 + s.seed * 7 + s.cliquet + 3);
  // à la main on écrase l'objet (davantage s'il est mou) ; le cliquet limite la force
  const force = s.cliquet === 1 ? -0.002 : p.soft ? -0.03 : -0.012;
  const raw = p.mm + zeroErr + force + MICRO.noise * (rand() * 2 - 1);
  const closed = quant(zeroErr, MICRO.resolution);
  const shown = r2(Math.max(0, quant(raw, MICRO.resolution) - (s.zero === 1 ? closed : 0)));
  const sleeve = Math.floor(shown / 0.5 + 1e-9) * 0.5;
  const thimble = Math.round((shown - sleeve) / 0.01);
  const U = 2 * instrumentU(MICRO, shown);
  return { truth: p.mm, zeroErr, shown, sleeve, thimble, closed, U, text: `${shown.toFixed(2).replace(".", ",")} mm` };
}

/* ================================================================== balance de précision 0,01 g */
export const BAL_OBJETS = [
  { name: "Cale étalon 100 g", g: 100.0 },
  { name: "Pièce de laiton", g: 9.234 },
  { name: "Fiole vide", g: 48.372 },
  { name: "Fiole + 25,00 mL d'eau", g: 73.298 },
] as const;
export const FIOLE = 48.372;
export const BAL_PORTES = ["Portes du pare-brise ouvertes", "Portes fermées"] as const;
export const BAL_TARE = ["Sans tare", "Tare faite avec la fiole vide"] as const;
export const BAL_ETAL = ["Non étalonnée", "Étalonnée avec la cale de 100 g"] as const;
/** Dérive de sensibilité d'une balance qui vient d'être déplacée : +0,04 % (0,04 g à 100 g). */
export const BAL_BIAS: Bias = { offset: 0, gain: 0.0004 };
const BAL: Instrument = { ...INSTRUMENTS.balance, noise: 0.004 };
export interface BalSetup { obj: number; portes: number; tare: number; etal: number }
export interface BalReading { truth: number; shown: number; U: number; text: string; bias: Bias; series: { values: number[]; mean: number; s: number; U: number; text: string } }
export function balance(s: BalSetup): BalReading {
  const noise = s.portes === 0 ? 0.03 : BAL.noise;
  const inst: Instrument = { ...BAL, noise, range: [-600, 600] };
  const rand = rng(s.obj * 11 + s.portes * 5 + s.tare * 3 + s.etal + 1);
  const bias = s.etal === 1 ? calibrate(BAL_BIAS, { ...BAL, noise: BAL.noise }, [0, 100], rng(99)) : BAL_BIAS;
  const net = (m: number) => measure(m, inst, bias, rand).value;
  const tareVal = s.tare === 1 ? net(FIOLE) : 0;
  const truth = BAL_OBJETS[s.obj].g - (s.tare === 1 ? FIOLE : 0);
  const shown = r2(quant(net(BAL_OBJETS[s.obj].g) - tareVal, BAL.resolution));
  const U = 2 * instrumentU(BAL, Math.abs(shown));
  const ser = series(truth, inst, bias, 5, rand);
  return { truth, shown, U, text: `${shown.toFixed(2).replace(".", ",")} g`, bias, series: { values: ser.values, mean: ser.mean, s: ser.s, U: ser.U, text: ser.text } };
}

/* ================================================================== thermomètres dans un bain */
export const T_AMB = 22;
export const THERMO = [
  { name: "Thermomètre à alcool (graduation 1 °C)", inst: { resolution: 0.5, pct: 0, digits: 2, noise: 0.15, range: [-20, 110], unit: "°C" } as Instrument, tau: 25, imm: 0.02 },
  { name: "Thermocouple K numérique", inst: { resolution: 0.1, pct: 0.4, digits: 10, noise: 0.1, range: [-50, 400], unit: "°C" } as Instrument, tau: 4, imm: 0.006 },
  { name: "Sonde Pt100 classe A", inst: { resolution: 0.01, pct: 0.2, digits: 15, noise: 0.01, range: [-50, 300], unit: "°C" } as Instrument, tau: 8, imm: 0.003 },
] as const;
export const THERMO_IMM = ["Immersion partielle (colonne qui dépasse)", "Immersion correcte"] as const;
export const THERMO_AGIT = ["Bain non agité", "Bain agité"] as const;
/** Le temps du modèle s'écoule 5 fois plus vite que le temps réel. */
export const THERMO_SPEED = 5;
export interface ThermoSetup { capt: number; Tb: number; agit: number; imm: number }
/** Température locale du bain autour du capteur : non agité, il y a une stratification. */
export const bainLocal = (s: ThermoSetup) => s.Tb - (s.agit === 1 ? 0 : 0.012 * (s.Tb - T_AMB));
/** Température du capteur (et non du bain) t secondes après l'immersion : réponse du 1er ordre. */
export const capteurA = (s: ThermoSetup, t: number) => {
  const tl = bainLocal(s);
  return tl - (tl - T_AMB) * Math.exp(-t / THERMO[s.capt].tau);
};
/** Ce que le capteur indique en vérité (avant bruit et quantification) : l'immersion partielle fausse la lecture. */
export const lectureVraie = (s: ThermoSetup, Ts: number) => Ts - (s.imm === 0 ? THERMO[s.capt].imm * (Ts - T_AMB) : 0);
export function thermoRead(s: ThermoSetup, Ts: number, t: number) {
  const k = THERMO[s.capt];
  const inst: Instrument = { ...k.inst, noise: k.inst.noise * (s.agit === 1 ? 1 : 3) };
  const bias = exemplar(k.inst, 40 + s.capt);
  const rand = rng(Math.round(t) * 13 + s.capt * 7 + s.Tb);
  const m = measure(lectureVraie(s, Ts), inst, bias, rand);
  return { value: m.value, U: m.U, text: m.text };
}

/* ================================================================== pH-mètre et électrode */
export const PH_SOLS = [
  { name: "Tampon pH 4,00", pH: 4.0 },
  { name: "Tampon pH 7,00", pH: 7.0 },
  { name: "Tampon pH 10,00", pH: 10.0 },
  { name: "Vinaigre dilué au 1/10", pH: 3.4 },
  { name: "Eau du robinet", pH: 7.62 },
  { name: "Ammoniaque diluée", pH: 10.64 },
] as const;
export const PH_CAL = ["Pas d'étalonnage (réglage d'usine)", "1 point : tampon 7", "2 points : tampons 7 et 4", "2 points : tampons 7 et 10"] as const;
export const PH_ATC = ["Sans compensation de température", "Compensation automatique"] as const;
export const PH_RINC = ["Électrode non rincée", "Électrode rincée et essuyée"] as const;
/** 2,303 RT/F en mV par unité de pH : 59,16 mV à 25 °C. */
export const nernst = (tC: number) => 0.1984 * (tC + 273.15);
/** Électrode réelle : potentiel d'asymétrie de +12 mV, pente de 97,2 % en milieu acide mais 95,0 % en milieu basique. */
export const E_AS = 12;
export const EFF_ACID = 0.972;
export const EFF_BASE = 0.95;
export const electrodeE = (pH: number, tC: number) => E_AS + nernst(tC) * (pH < 7 ? EFF_ACID : EFF_BASE) * (7 - pH);
export interface PhSetup { sol: number; cal: number; T: number; atc: number; rinc: number }
export interface PhReading { value: number; U: number; text: string; E: number; slopePct: number; offset: number; truth: number; ok: boolean }
/** Réglage de l'appareil après étalonnage, à 25 °C : décalage (mV) et pente (mV/pH). */
export function phCalibration(cal: number) {
  if (cal === 0) return { offset: 0, slope: nernst(25), cal: false };
  const e7 = electrodeE(7, 25);
  if (cal === 1) return { offset: e7, slope: nernst(25), cal: true };
  const other = cal === 2 ? 4 : 10;
  const slope = Math.abs((electrodeE(other, 25) - e7) / (7 - other));
  return { offset: e7, slope, cal: true };
}
export function ph(s: PhSetup): PhReading {
  const truth = PH_SOLS[s.sol].pH;
  const c = phCalibration(s.cal);
  // une électrode non rincée garde 3 % de la solution précédente (tampon 7) : le pH se rapproche de 7
  const eff = s.rinc === 0 ? truth + 0.03 * (7 - truth) : truth;
  const E = electrodeE(eff, s.T);
  const slopeUsed = s.atc === 1 ? (c.slope * (s.T + 273.15)) / 298.15 : c.slope;
  const raw = 7 - (E - c.offset) / slopeUsed;
  const inst: Instrument = { ...INSTRUMENTS.phmetre, range: [0, 14] };
  const m = measure(raw, inst, { offset: 0, gain: 0 }, rng(s.sol * 19 + s.cal * 7 + Math.round(s.T)));
  const slopePct = (c.slope / nernst(25)) * 100;
  return { value: r2(m.value), U: m.U, text: `${m.value.toFixed(2).replace(".", ",")} ± ${m.U.toFixed(2).replace(".", ",")}`, E, slopePct, offset: c.offset, truth, ok: slopePct >= 95 && slopePct <= 105 };
}

/* ================================================================== conductimètre */
/** Conductivité molaire du KCl à 25 °C (S·cm²/mol) : valeurs usuelles de tables. */
export const KCL_LAMBDA: readonly [number, number][] = [
  [0.001, 146.95], [0.005, 143.55], [0.01, 141.27], [0.02, 138.34], [0.05, 133.37], [0.1, 128.96],
];
/** Conductivité à 25 °C d'une solution de KCl (µS/cm), interpolée sur √c entre les valeurs tabulées. */
export function kappaKcl(c: number): number {
  const t = KCL_LAMBDA;
  const r = Math.sqrt(c);
  let i = 0;
  while (i < t.length - 2 && r > Math.sqrt(t[i + 1][0])) i++;
  const [c0, l0] = t[i], [c1, l1] = t[i + 1];
  const f = (r - Math.sqrt(c0)) / (Math.sqrt(c1) - Math.sqrt(c0));
  const lam = l0 + f * (l1 - l0);
  return lam * c * 1000; // S·cm²/mol × mol/L → ×1e-3 S/cm → ×1e6 µS/cm / 1e3
}
export const COND_SOLS = [
  { name: "Eau déionisée", c: 0 },
  { name: "KCl 0,001 mol/L", c: 0.001 },
  { name: "KCl 0,005 mol/L", c: 0.005 },
  { name: "KCl 0,010 mol/L (étalon)", c: 0.01 },
  { name: "KCl 0,050 mol/L", c: 0.05 },
  { name: "KCl 0,100 mol/L", c: 0.1 },
  { name: "KCl inconnue (à déterminer)", c: 0.0273 },
] as const;
export const COND_COMP = ["Sans compensation en température", "Ramenée à 25 °C"] as const;
export const COND_CELL = ["Cellule non étalonnée (K = 1,00 cm⁻¹)", "Cellule étalonnée dans KCl 0,010 mol/L"] as const;
/** Constante réelle de la cellule : le fabricant annonce 1,00 cm⁻¹, l'exemplaire vaut 0,962. */
export const K_CELL = 0.962;
/** Coefficient de température réel du KCl et celui que suppose l'appareil. */
export const ALPHA_TRUE = 0.0196;
export const ALPHA_METER = 0.02;
export const kappa25 = (c: number) => (c === 0 ? 1.2 : kappaKcl(c) + 1.2);
export const kappaT = (c: number, T: number) => kappa25(c) * (1 + ALPHA_TRUE * (T - 25));
export interface CondSetup { sol: number; T: number; comp: number; cell: number }
export interface CondReading { value: number; U: number; text: string; unit: string; truth25: number; kUsed: number }
export function conductivite(s: CondSetup): CondReading {
  const c = COND_SOLS[s.sol].c;
  const G = kappaT(c, s.T) / K_CELL; // conductance mesurée (µS)
  const kUsed = s.cell === 1 ? K_CELL : 1;
  let kappa = G * kUsed;
  if (s.comp === 1) kappa /= 1 + ALPHA_METER * (s.T - 25);
  const res = Math.pow(10, Math.floor(Math.log10(Math.max(kappa, 0.01))) - 3);
  const inst: Instrument = { resolution: res, pct: 0.5, digits: 1, noise: res * 0.3, unit: "µS/cm" };
  const m = measure(kappa, inst, { offset: 0, gain: 0 }, rng(s.sol * 29 + Math.round(s.T) * 3 + s.comp + s.cell * 2));
  const big = m.value >= 1000;
  const f = big ? 1e-3 : 1;
  const unit = big ? "mS/cm" : "µS/cm";
  return { value: m.value, U: m.U, unit, text: `${(m.value * f).toFixed(big ? 3 : 1).replace(".", ",")} ${unit}`, truth25: kappa25(c), kUsed };
}
