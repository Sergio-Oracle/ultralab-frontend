/** Grappes de disques RAID : capacité utile, tolérance aux pannes, reconstruction, performances. */
export type RaidLevel = 0 | 1 | 5 | 6 | 10;
export const RAID_LEVELS: readonly RaidLevel[] = [0, 1, 5, 6, 10];

/** Nombre minimal de disques pour un niveau. */
export const minDisks = (lvl: RaidLevel): number => ({ 0: 2, 1: 2, 5: 3, 6: 4, 10: 4 })[lvl];

/** Le niveau est-il constructible avec n disques ? (RAID 10 : nombre pair.) */
export const valid = (lvl: RaidLevel, n: number): boolean => n >= minDisks(lvl) && (lvl !== 10 || n % 2 === 0);

/** Capacité utile (To) pour n disques de `sizeTb`. */
export function usable(lvl: RaidLevel, n: number, sizeTb: number): number {
  if (!valid(lvl, n)) return 0;
  switch (lvl) {
    case 0: return n * sizeTb;
    case 1: return sizeTb; // miroir à n copies
    case 5: return (n - 1) * sizeTb;
    case 6: return (n - 2) * sizeTb;
    case 10: return (n / 2) * sizeTb;
  }
}

/** Nombre de pannes que le niveau garantit de supporter. */
export const guaranteed = (lvl: RaidLevel, n: number): number => ({ 0: 0, 1: n - 1, 5: 1, 6: 2, 10: 1 })[lvl];

export type State = "optimal" | "degrade" | "perdu";

/** État de la grappe d'après la liste des disques en panne (indices 0..n-1). */
export function state(lvl: RaidLevel, n: number, failed: readonly number[]): State {
  const f = [...new Set(failed.filter((i) => i >= 0 && i < n))];
  if (f.length === 0) return "optimal";
  let alive: boolean;
  switch (lvl) {
    case 0: alive = false; break;
    case 1: alive = f.length < n; break;
    case 5: alive = f.length <= 1; break;
    case 6: alive = f.length <= 2; break;
    case 10: alive = ![...Array(n / 2).keys()].some((p) => f.includes(2 * p) && f.includes(2 * p + 1)); break; // une paire miroir entière perdue
  }
  return alive ? "degrade" : "perdu";
}

/** Durée de reconstruction d'un disque (h) à `mbps` Mo/s. */
export const rebuildHours = (sizeTb: number, mbps: number): number => (sizeTb * 1e6) / mbps / 3600;

/** Pénalité d'écriture : nombre d'accès disque par écriture logique. */
export const writePenalty = (lvl: RaidLevel): number => ({ 0: 1, 1: 2, 5: 4, 6: 6, 10: 2 })[lvl];

/** IOPS aléatoires de la grappe pour une part de lectures (0..1) et des disques à `iopsDisk` IOPS. */
export function iops(lvl: RaidLevel, n: number, iopsDisk: number, readShare: number): number {
  if (!valid(lvl, n)) return 0;
  const raw = n * iopsDisk;
  return raw / (readShare + (1 - readShare) * writePenalty(lvl));
}

/** Probabilité de rencontrer une erreur de lecture irrécupérable en relisant tous les autres disques (RAID 5 dégradé), taux `ure` par bit lu. */
export function rebuildRisk(n: number, sizeTb: number, ure = 1e-15): number {
  const bits = (n - 1) * sizeTb * 8e12;
  return 1 - Math.exp(-bits * ure);
}
