/** Montages à composants discrets décrits en netlist SPICE, et leurs mesures. */
import { mean, peakToPeak, window, type Trace } from "./spice";

export const DIODES = [
  { name: "1N4148 (signal)", model: ".model DX D(Is=2.52e-9 N=1.752 Rs=0.568 Cjo=4e-12 M=0.4 Bv=100 Ibv=1e-7)" },
  { name: "1N4007 (puissance)", model: ".model DX D(Is=2.55e-9 N=1.75 Rs=0.042 Cjo=1.6e-11 M=0.333 Bv=1000 Ibv=5e-8)" },
  { name: "1N5819 (Schottky)", model: ".model DX D(Is=3.1e-6 N=1.15 Rs=0.05 Cjo=1.1e-10 M=0.5 Bv=40 Ibv=1e-3)" },
] as const;

export interface RectOpts {
  bridge: boolean;
  diode: number;
  vpeak: number;
  f: number;
  cµF: number;
  rLoad: number;
}

export const RECT_PERIODS = 6;

export function rectifierNetlist(o: RectOpts): string {
  const T = 1 / o.f;
  const src = `VIN a b SIN(0 ${o.vpeak} ${o.f})`;
  const diodes = o.bridge ? "D1 a out DX\nD2 b out DX\nD3 0 a DX\nD4 0 b DX\nRREF b 0 1G" : "D1 a out DX\nVB b 0 0";
  const cap = o.cµF > 0 ? `C1 out 0 ${o.cµF}u` : "";
  return `Redresseur
${DIODES[o.diode].model}
${src}
${diodes}
${cap}
RL out 0 ${o.rLoad}
.tran ${(T / 200).toExponential(3)} ${(RECT_PERIODS * T).toExponential(3)}
.end`;
}

export interface RectResult {
  avg: number;
  max: number;
  min: number;
  ripple: number;
  drop: number; // tension perdue dans les diodes au sommet
  iPeak: number; // courant de pointe du secondaire
}

/** Mesures sur les deux dernières périodes (régime établi). */
export function rectifierMetrics(tr: Trace, o: RectOpts): RectResult {
  const T = 1 / o.f;
  const w = (k: string) => window(tr, k, (RECT_PERIODS - 2) * T, RECT_PERIODS * T);
  const out = w("v(out)");
  const i = w("i(vin)");
  return { avg: mean(out), max: Math.max(...out), min: Math.min(...out), ripple: peakToPeak(out), drop: o.vpeak - Math.max(...out), iPeak: Math.max(...i.map(Math.abs)) };
}

export interface BjtOpts {
  vcc: number;
  rbK: number;
  rcK: number;
  vinMv: number;
}
export const BJT_F = 1000;
export const BJT_PERIODS = 5;

export function bjtNetlist(o: BjtOpts): string {
  const T = 1 / BJT_F;
  return `Emetteur commun
.model Q2N2222 NPN(Is=1e-14 Bf=200 Vaf=100 Cjc=8p Cje=25p Rb=10 Re=0.5 Rc=1 Tf=0.4n Tr=50n)
VCC vcc 0 ${o.vcc}
VIN in 0 SIN(0 ${o.vinMv / 1000} ${BJT_F})
C1 in b 10u
RB vcc b ${o.rbK}k
RC vcc c ${o.rcK}k
Q1 c b 0 Q2N2222
C2 c out 10u
RL out 0 100k
.tran ${(T / 100).toExponential(3)} ${(BJT_PERIODS * T).toExponential(3)}
.end`;
}

export interface BjtResult {
  vce: number;
  ic: number; // mA
  gain: number; // rapport crête à crête, signe de l'inversion de phase
  vinPP: number;
  voutPP: number;
  region: "linéaire" | "saturé" | "bloqué" | "écrêté";
}

export function bjtMetrics(tr: Trace, o: BjtOpts): BjtResult {
  const T = 1 / BJT_F;
  const w = (k: string) => window(tr, k, (BJT_PERIODS - 2) * T, BJT_PERIODS * T);
  const c = w("v(c)");
  const vce = mean(c);
  const ic = (o.vcc - vce) / (o.rcK * 1000) * 1000;
  const vinPP = peakToPeak(w("v(in)"));
  const voutPP = peakToPeak(w("v(out)"));
  const cMin = Math.min(...c);
  const cMax = Math.max(...c);
  const region = vce < 1 ? "saturé" : vce > o.vcc - 0.3 ? "bloqué" : cMin < 0.2 || cMax > o.vcc - 0.05 ? "écrêté" : "linéaire";
  return { vce, ic, gain: voutPP / Math.max(1e-9, vinPP), vinPP, voutPP, region };
}
