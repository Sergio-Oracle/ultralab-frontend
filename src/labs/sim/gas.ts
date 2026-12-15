/** Gaz dans un cylindre à piston : gaz parfait et gaz de van der Waals (dioxyde de carbone). */
export const R = 8.314462618; // J/(mol·K)
export const VDW_CO2 = { a: 0.3640, b: 4.267e-5 }; // Pa·m⁶/mol², m³/mol

/** Pression (Pa) pour n mol dans V m³ à T kelvin. */
export const idealP = (n: number, V: number, T: number) => (n * R * T) / V;
export function vdwP(n: number, V: number, T: number): number {
  const Vm = V / n;
  if (Vm <= VDW_CO2.b * 1.0001) return Infinity;
  return (R * T) / (Vm - VDW_CO2.b) - VDW_CO2.a / (Vm * Vm);
}
/** Température critique de van der Waals (K). */
export const criticalT = () => (8 * VDW_CO2.a) / (27 * R * VDW_CO2.b);
/** Travail reçu par le gaz (J) dans une compression isotherme de V1 à V2 (gaz parfait). */
export const isothermalWork = (n: number, T: number, V1: number, V2: number) => n * R * T * Math.log(V1 / V2);
