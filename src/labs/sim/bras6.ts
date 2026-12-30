/**
 * Bras à six axes de type anthropomorphe à poignet sphérique (famille PUMA, sans décalage) :
 *  - axe 1 : rotation autour de la verticale (base) ;
 *  - axe 2 : épaule, autour d'un axe horizontal ; q2 = 0 : bras vertical ;
 *  - axe 3 : coude ; q3 = 0 : avant-bras dans le prolongement du bras ;
 *  - axes 4, 5, 6 : poignet sphérique (roulis, tangage, roulis) dont les trois axes se coupent au centre du poignet.
 * Repère : x, y horizontaux, z vertical, en mètres et en radians.
 */
export const BRAS = { d1: 0.35, a2: 0.45, a3: 0.40, d6: 0.10 };
/** Butées articulaires, en radians. */
export const BUTEES_DEG: [number, number][] = [[-170, 170], [-120, 120], [-140, 140], [-180, 180], [-120, 120], [-180, 180]];
export const BUTEES: [number, number][] = BUTEES_DEG.map(([a, b]) => [(a * Math.PI) / 180, (b * Math.PI) / 180]);

export type Vec = [number, number, number];
export type Mat = [Vec, Vec, Vec]; // lignes
export type Q6 = [number, number, number, number, number, number];

export const mul = (A: Mat, B: Mat): Mat => {
  const R: Mat = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
  return R;
};
export const tr = (A: Mat): Mat => [[A[0][0], A[1][0], A[2][0]], [A[0][1], A[1][1], A[2][1]], [A[0][2], A[1][2], A[2][2]]];
export const rz = (a: number): Mat => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
export const ry = (a: number): Mat => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
export const col = (A: Mat, j: number): Vec => [A[0][j], A[1][j], A[2][j]];
export const norm = (a: number) => { let x = a; while (x > Math.PI + 1e-12) x -= 2 * Math.PI; while (x < -Math.PI - 1e-12) x += 2 * Math.PI; return x; };

export interface Pose6 {
  /** Positions : base, épaule, coude, centre du poignet, bout de l'outil. */
  pts: Vec[];
  /** Centre du poignet. */
  pw: Vec;
  /** Bout de l'outil. */
  p: Vec;
  /** Orientation de l'outil (colonnes : axes x, y, z de l'outil ; z = axe d'approche). */
  R: Mat;
}

export function directe(q: readonly number[]): Pose6 {
  const { d1, a2, a3, d6 } = BRAS;
  const R03 = mul(rz(q[0]), ry(q[1] + q[2]));
  const R36 = mul(mul(rz(q[3]), ry(q[4])), rz(q[5]));
  const R = mul(R03, R36);
  const u = (phi: number): Vec => [Math.sin(phi) * Math.cos(q[0]), Math.sin(phi) * Math.sin(q[0]), Math.cos(phi)];
  const e: Vec = [0, 0, d1];
  const u2 = u(q[1]), u3 = u(q[1] + q[2]);
  const c: Vec = [e[0] + a2 * u2[0], e[1] + a2 * u2[1], e[2] + a2 * u2[2]];
  const pw: Vec = [c[0] + a3 * u3[0], c[1] + a3 * u3[1], c[2] + a3 * u3[2]];
  const z = col(R, 2);
  const p: Vec = [pw[0] + d6 * z[0], pw[1] + d6 * z[1], pw[2] + d6 * z[2]];
  return { pts: [[0, 0, 0], e, c, pw, p], pw, p, R };
}

/** Orientation de l'outil définie par le cap (azimut) et l'élévation de son axe d'approche, sans roulis supplémentaire. */
export function orientation(az: number, el: number): Mat {
  return mul(rz(az), ry(Math.PI / 2 - el));
}

export interface Solution {
  q: Q6;
  /** Épaule : 1 devant, −1 derrière ; coude : 1 / −1 (signe de q3) ; poignet : 1 normal, −1 retourné. */
  epaule: 1 | -1;
  coude: 1 | -1;
  poignet: 1 | -1;
  /** Vrai si les six angles respectent les butées. */
  valide: boolean;
  /** Indice de la première butée dépassée, ou −1. */
  butee: number;
}

/** Cinématique inverse : jusqu'à huit solutions (épaule × coude × poignet). Vide si le centre du poignet est hors d'atteinte. */
export function inverse(p: Vec, R: Mat): Solution[] {
  const { d1, a2, a3, d6 } = BRAS;
  const z = col(R, 2);
  const w: Vec = [p[0] - d6 * z[0], p[1] - d6 * z[1], p[2] - d6 * z[2]];
  const rho = Math.hypot(w[0], w[1]), zz = w[2] - d1;
  const c3 = (rho * rho + zz * zz - a2 * a2 - a3 * a3) / (2 * a2 * a3);
  if (c3 > 1 + 1e-9 || c3 < -1 - 1e-9) return [];
  const q3a = Math.acos(Math.max(-1, Math.min(1, c3)));
  const out: Solution[] = [];
  for (const sh of [1, -1] as const) {
    const q1 = rho < 1e-9 ? 0 : norm(Math.atan2(w[1], w[0]) + (sh < 0 ? Math.PI : 0));
    const r = sh * rho;
    for (const co of [1, -1] as const) {
      const q3 = co * q3a;
      const delta = Math.atan2(a3 * Math.sin(q3), a2 + a3 * Math.cos(q3));
      const q2 = norm(Math.atan2(r, zz) - delta);
      const R36 = mul(tr(mul(rz(q1), ry(q2 + q3))), R);
      const sb = Math.hypot(R36[0][2], R36[1][2]);
      const b = Math.atan2(sb, R36[2][2]);
      for (const po of [1, -1] as const) {
        let q4: number, q5: number, q6: number;
        if (sb < 1e-9) {
          // poignet singulier : seule la somme (ou la différence) de q4 et q6 est déterminée ; on fixe q4 = 0
          if (po < 0) continue;
          q4 = 0; q5 = R36[2][2] > 0 ? 0 : Math.PI;
          q6 = R36[2][2] > 0 ? Math.atan2(R36[1][0], R36[0][0]) : Math.atan2(R36[1][0], -R36[0][0]);
        } else {
          const a = Math.atan2(R36[1][2], R36[0][2]);
          const c = Math.atan2(R36[2][1], -R36[2][0]);
          if (po > 0) { q4 = a; q5 = b; q6 = c; } else { q4 = a + Math.PI; q5 = -b; q6 = c + Math.PI; }
        }
        const q: Q6 = [q1, q2, q3, norm(q4), q5, norm(q6)];
        let butee = -1;
        for (let i = 0; i < 6; i++) if (q[i] < BUTEES[i][0] - 1e-9 || q[i] > BUTEES[i][1] + 1e-9) { butee = i; break; }
        out.push({ q, epaule: sh, coude: co, poignet: po, valide: butee < 0, butee });
      }
    }
  }
  return out;
}

/** Indices de singularité du bras pour la configuration q. */
export interface Singularites {
  /** |det J| = a2·a3·|sin q3|·|ρ|·|sin q5| (m²). */
  det: number;
  /** Distance horizontale signée du centre du poignet à l'axe 1 (m) : singularité d'épaule si nulle. */
  rho: number;
  /** sin q3 : singularité de coude (bras tendu ou replié) si nul. */
  s3: number;
  /** sin q5 : singularité de poignet (axes 4 et 6 alignés) si nul. */
  s5: number;
  /** Indice de manipulabilité normalisé entre 0 et 1. */
  w: number;
}
export function singularites(q: readonly number[]): Singularites {
  const { a2, a3 } = BRAS;
  const rho = a2 * Math.sin(q[1]) + a3 * Math.sin(q[1] + q[2]);
  const s3 = Math.sin(q[2]), s5 = Math.sin(q[4]);
  const det = a2 * a3 * Math.abs(s3) * Math.abs(rho) * Math.abs(s5);
  const wmax = a2 * a3 * Math.hypot(a2, a3);
  return { det, rho, s3, s5, w: Math.min(1, det / wmax) };
}

/** Jacobienne 6×6 numérique (différences centrées) : trois lignes de vitesse linéaire de l'outil, trois de vitesse angulaire. */
export function jacobienne(q: readonly number[]): number[][] {
  const h = 1e-6, J: number[][] = Array.from({ length: 6 }, () => new Array(6).fill(0));
  const R0 = directe(q).R;
  for (let j = 0; j < 6; j++) {
    const qa = [...q], qb = [...q];
    qa[j] += h; qb[j] -= h;
    const A = directe(qa), B = directe(qb);
    for (let i = 0; i < 3; i++) J[i][j] = (A.p[i] - B.p[i]) / (2 * h);
    const d: Mat = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) d[r][c] = (A.R[r][c] - B.R[r][c]) / (2 * h);
    const S = mul(d, tr(R0));
    J[3][j] = S[2][1]; J[4][j] = S[0][2]; J[5][j] = S[1][0];
  }
  return J;
}
export function det6(M: number[][]): number {
  const A = M.map((r) => [...r]);
  let d = 1;
  for (let i = 0; i < 6; i++) {
    let p = i;
    for (let k = i + 1; k < 6; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    if (Math.abs(A[p][i]) < 1e-14) return 0;
    if (p !== i) { [A[p], A[i]] = [A[i], A[p]]; d = -d; }
    d *= A[i][i];
    for (let k = i + 1; k < 6; k++) { const f = A[k][i] / A[i][i]; for (let c = i; c < 6; c++) A[k][c] -= f * A[i][c]; }
  }
  return d;
}

/** Portée : distances minimale et maximale du centre du poignet à l'épaule, et portée maximale de l'outil. */
export const PORTEE = { min: Math.abs(BRAS.a2 - BRAS.a3), max: BRAS.a2 + BRAS.a3, outil: BRAS.a2 + BRAS.a3 + BRAS.d6 };
