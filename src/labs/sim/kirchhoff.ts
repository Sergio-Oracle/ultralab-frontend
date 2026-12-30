/**
 * Circuit à deux sources et trois résistances, résolu par les lois de Kirchhoff.
 *
 *   E1 ── R1 ──┬── R2 ── E2        branche 1 : E1 en série avec R1, vers le nœud A
 *              │                    branche 2 : E2 en série avec R2, vers le nœud A
 *              R3                   branche 3 : R3 du nœud A à la masse
 *              │
 *   masse ─────┴──── masse
 *
 * Sources idéales (pas de résistance interne), résistances parfaites (pas de dérive thermique).
 * Convention : I1 et I2 vont de la source vers le nœud A, I3 va du nœud A à la masse (I1 + I2 = I3).
 */
export interface Montage {
  E1: number;
  E2: number;
  R1: number;
  R2: number;
  R3: number;
  /** 0 : les deux sources ; 1 : E1 seule (E2 remplacée par un fil) ; 2 : E2 seule. */
  mode: number;
}
export interface Etat {
  /** Potentiel du nœud A par rapport à la masse. */
  va: number;
  i1: number;
  i2: number;
  i3: number;
  /** Tensions de source réellement appliquées (0 si éteinte par le mode). */
  e1: number;
  e2: number;
}

/** Puissance qu'une résistance courante de paillasse peut dissiper sans chauffer dangereusement. */
export const PUISSANCE_MAX_RESISTANCE = 0.25;

/** Solution par le théorème de Millman (loi des nœuds exprimée avec les potentiels). */
export function resoudre(m: Montage): Etat {
  const e1 = m.mode === 2 ? 0 : m.E1;
  const e2 = m.mode === 1 ? 0 : m.E2;
  const g1 = 1 / m.R1, g2 = 1 / m.R2, g3 = 1 / m.R3;
  const va = (e1 * g1 + e2 * g2) / (g1 + g2 + g3);
  return { va, i1: (e1 - va) * g1, i2: (e2 - va) * g2, i3: va * g3, e1, e2 };
}

/** Même solution par les courants de maille (deux lois des mailles, résolues par Cramer). */
export function mailles(m: Montage): { i1: number; i2: number; det: number } {
  const e1 = m.mode === 2 ? 0 : m.E1;
  const e2 = m.mode === 1 ? 0 : m.E2;
  const a = m.R1 + m.R3, b = m.R3, c = m.R3, d = m.R2 + m.R3;
  const det = a * d - b * c;
  return { i1: (e1 * d - b * e2) / det, i2: (a * e2 - c * e1) / det, det };
}

export interface Puissances {
  /** Puissance fournie par chaque source (négative si la source reçoit de l'énergie). */
  s1: number;
  s2: number;
  r1: number;
  r2: number;
  r3: number;
  fournie: number;
  dissipee: number;
}
export function puissances(s: Etat, m: Montage): Puissances {
  const p1 = s.e1 * s.i1, p2 = s.e2 * s.i2;
  const r1 = m.R1 * s.i1 * s.i1, r2 = m.R2 * s.i2 * s.i2, r3 = m.R3 * s.i3 * s.i3;
  return { s1: p1, s2: p2, r1, r2, r3, fournie: p1 + p2, dissipee: r1 + r2 + r3 };
}

/** Dipôle de Thévenin vu par R3 (les deux sources toutes allumées, quel que soit le mode). */
export function thevenin(m: Montage): { eth: number; rth: number; pmax: number; i: number; u: number } {
  const eth = (m.E1 * m.R2 + m.E2 * m.R1) / (m.R1 + m.R2);
  const rth = (m.R1 * m.R2) / (m.R1 + m.R2);
  const i = eth / (rth + m.R3);
  return { eth, rth, pmax: (eth * eth) / (4 * rth), i, u: m.R3 * i };
}

/** Superposition : E1 seule, E2 seule, et leur somme. */
export function superposition(m: Montage): { seul1: Etat; seul2: Etat; somme: { i1: number; i2: number; i3: number; va: number } } {
  const seul1 = resoudre({ ...m, mode: 1 });
  const seul2 = resoudre({ ...m, mode: 2 });
  return { seul1, seul2, somme: { i1: seul1.i1 + seul2.i1, i2: seul1.i2 + seul2.i2, i3: seul1.i3 + seul2.i3, va: seul1.va + seul2.va } };
}
