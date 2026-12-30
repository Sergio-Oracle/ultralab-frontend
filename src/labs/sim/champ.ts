/**
 * Champ et potentiel électrostatiques de deux charges ponctuelles placées sur l'axe x, dans le vide, dans un plan.
 * Distances en mètres, charges en coulombs. Calcul exact (loi de Coulomb et superposition), pas de maillage.
 */
export const K_COULOMB = 8.9875517923e9;
export const EPS0 = 8.8541878128e-12;

export interface Charge { x: number; y: number; q: number }
/** Fenêtre d'étude : −20 à +20 cm en x, −12,5 à +12,5 cm en y. */
export const FENETRE = { x0: -0.2, x1: 0.2, y0: -0.125, y1: 0.125 };
const RMIN = 0.002; // en dessous de 2 mm d'une charge, on borne la distance (la valeur exacte diverge)

/** Deux charges (en nC) à ±d/2 de l'origine, d en cm. */
export function charges(q1nC: number, q2nC: number, dcm: number): Charge[] {
  return [
    { x: -dcm / 200, y: 0, q: q1nC * 1e-9 },
    { x: dcm / 200, y: 0, q: q2nC * 1e-9 },
  ];
}

export function champ(cs: readonly Charge[], x: number, y: number): { ex: number; ey: number; e: number } {
  let ex = 0, ey = 0;
  for (const c of cs) {
    const dx = x - c.x, dy = y - c.y;
    const r = Math.max(RMIN, Math.hypot(dx, dy));
    const k = (K_COULOMB * c.q) / (r * r * r);
    ex += k * dx; ey += k * dy;
  }
  return { ex, ey, e: Math.hypot(ex, ey) };
}
export function potentiel(cs: readonly Charge[], x: number, y: number): number {
  let v = 0;
  for (const c of cs) v += (K_COULOMB * c.q) / Math.max(RMIN, Math.hypot(x - c.x, y - c.y));
  return v;
}
export const surUneCharge = (cs: readonly Charge[], x: number, y: number): boolean => cs.some((c) => c.q !== 0 && Math.hypot(x - c.x, y - c.y) < 0.004);

/** Force de Coulomb entre les deux charges : positive = répulsion. */
export function forceEntre(cs: readonly Charge[]): number {
  const [a, b] = cs;
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  return (K_COULOMB * a.q * b.q) / (d * d);
}
export const energieMutuelle = (cs: readonly Charge[]): number => {
  const [a, b] = cs;
  return (K_COULOMB * a.q * b.q) / Math.hypot(a.x - b.x, a.y - b.y);
};

/**
 * Point où le champ des deux charges s'annule sur l'axe x (abscisse en m), ou null.
 * Même signe : entre les deux charges. Signes opposés : à l'extérieur, du côté de la plus petite charge.
 */
export function pointNeutre(cs: readonly Charge[]): number | null {
  const [a, b] = cs;
  if (a.q === 0 || b.q === 0) return null;
  const d = b.x - a.x;
  const ra = Math.sqrt(Math.abs(a.q)), rb = Math.sqrt(Math.abs(b.q));
  if (a.q * b.q > 0) return a.x + (d * ra) / (ra + rb);
  if (Math.abs(a.q) === Math.abs(b.q)) return null;
  if (Math.abs(a.q) < Math.abs(b.q)) {
    // à gauche de a : |a|/x² = |b|/(x+d)²
    const x = d / (rb / ra - 1);
    return a.x - x;
  }
  const x = d / (ra / rb - 1);
  return b.x + x;
}

/** Ligne de champ lancée en (x0, y0) ; `sens` = 1 suit le champ, −1 le remonte. */
export function ligne(cs: readonly Charge[], x0: number, y0: number, sens: 1 | -1, pas = 0.004): [number, number][] {
  const pts: [number, number][] = [[x0, y0]];
  let x = x0, y = y0;
  const dir = (px: number, py: number): [number, number] | null => {
    const f = champ(cs, px, py);
    return f.e < 1e-6 ? null : [(sens * f.ex) / f.e, (sens * f.ey) / f.e];
  };
  for (let i = 0; i < 1500; i++) {
    const k1 = dir(x, y);
    if (!k1) break;
    const k2 = dir(x + (k1[0] * pas) / 2, y + (k1[1] * pas) / 2);
    if (!k2) break;
    x += k2[0] * pas; y += k2[1] * pas;
    const proche = cs.find((c) => c.q !== 0 && Math.hypot(x - c.x, y - c.y) < 1.5 * pas);
    if (proche) { pts.push([proche.x, proche.y]); break; }
    pts.push([x, y]);
    if (x < FENETRE.x0 || x > FENETRE.x1 || y < FENETRE.y0 || y > FENETRE.y1) break;
  }
  return pts;
}

/** Lignes de champ : nombre proportionnel à la charge ; elles partent du signe majoritaire (vers l'extérieur si +, à rebours si −). */
export function lignes(cs: readonly Charge[], parGrande = 12): [number, number][][] {
  const qmax = Math.max(...cs.map((c) => Math.abs(c.q)));
  if (qmax === 0) return [];
  const qtot = cs.reduce((a, c) => a + c.q, 0);
  const signe = qtot >= 0 ? 1 : -1;
  const out: [number, number][][] = [];
  for (const c of cs) {
    if (c.q === 0 || Math.sign(c.q) !== signe) continue;
    const n = Math.max(2, Math.round((parGrande * Math.abs(c.q)) / qmax));
    for (let k = 0; k < n; k++) {
      const th = (2 * Math.PI * (k + 0.5)) / n;
      out.push(ligne(cs, c.x + 0.005 * Math.cos(th), c.y + 0.005 * Math.sin(th), signe as 1 | -1));
    }
  }
  return out;
}

/** Segments [x1, y1, x2, y2] de l'équipotentielle de valeur `niveau` (carrés marchants sur une grille régulière). */
export function equipotentielle(cs: readonly Charge[], niveau: number, nx = 100, ny = 63): [number, number, number, number][] {
  const { x0, x1, y0, y1 } = FENETRE;
  const dx = (x1 - x0) / nx, dy = (y1 - y0) / ny;
  const v: number[][] = [];
  for (let j = 0; j <= ny; j++) { const row: number[] = []; for (let i = 0; i <= nx; i++) row.push(potentiel(cs, x0 + i * dx, y0 + j * dy)); v.push(row); }
  return coupe(v, nx, ny, x0, y0, dx, dy, niveau);
}
function coupe(v: number[][], nx: number, ny: number, x0: number, y0: number, dx: number, dy: number, niveau: number) {
  const segs: [number, number, number, number][] = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = v[j][i] - niveau, b = v[j][i + 1] - niveau, c = v[j + 1][i + 1] - niveau, d = v[j + 1][i] - niveau;
      const pts: [number, number][] = [];
      const inter = (p: number, q: number, xa: number, ya: number, xb: number, yb: number) => {
        if ((p < 0) === (q < 0) || p === q) return;
        const t = p / (p - q);
        pts.push([xa + t * (xb - xa), ya + t * (yb - ya)]);
      };
      const X = x0 + i * dx, Y = y0 + j * dy;
      inter(a, b, X, Y, X + dx, Y);
      inter(b, c, X + dx, Y, X + dx, Y + dy);
      inter(d, c, X, Y + dy, X + dx, Y + dy);
      inter(a, d, X, Y, X, Y + dy);
      if (pts.length === 2) segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
      else if (pts.length === 4) { segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]); segs.push([pts[2][0], pts[2][1], pts[3][0], pts[3][1]]); }
    }
  }
  return segs;
}
/** Niveaux de potentiel tracés, en volts (tracé en plus de la valeur de la sonde). */
export const NIVEAUX = [-800, -400, -200, -100, -50, -25, 0, 25, 50, 100, 200, 400, 800] as const;
