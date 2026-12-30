/**
 * Lidar 2D à balayage de 360° : lancer de rayon sur une carte de murs (segments) et d'obstacles circulaires,
 * résolution angulaire, portée maximale, bruit gaussien sur la distance, extraction de droites (séparation et fusion)
 * et recalage de deux balayages par l'algorithme ICP (point à point).
 */
import { gauss, rng } from "./metrology";

export interface Seg { a: [number, number]; b: [number, number] }
export interface Cercle { x: number; y: number; r: number }
export interface Carte { nom: string; murs: Seg[]; cercles: Cercle[]; depart: { x: number; y: number; th: number }; cadre: [number, number, number, number] }

const rect = (x0: number, y0: number, x1: number, y1: number): Seg[] => [
  { a: [x0, y0], b: [x1, y0] }, { a: [x1, y0], b: [x1, y1] }, { a: [x1, y1], b: [x0, y1] }, { a: [x0, y1], b: [x0, y0] },
];

export const CARTES: Carte[] = [
  { nom: "Salle avec une table", murs: [...rect(0, 0, 8, 6), ...rect(4.5, 1.2, 5.7, 2)], cercles: [{ x: 6.5, y: 4.4, r: 0.3 }], depart: { x: 2, y: 3, th: 0 }, cadre: [0, 0, 8, 6] },
  { nom: "Couloir de 40 m", murs: rect(0, 0, 40, 2), cercles: [], depart: { x: 20, y: 1, th: 0 }, cadre: [0, -2, 40, 4] },
  { nom: "Salle à quatre poteaux", murs: rect(0, 0, 12, 6), cercles: [{ x: 3, y: 3, r: 0.05 }, { x: 5, y: 3.5, r: 0.05 }, { x: 7, y: 2.3, r: 0.05 }, { x: 9, y: 3.9, r: 0.05 }], depart: { x: 1, y: 3, th: 0 }, cadre: [0, 0, 12, 6] },
];

export interface Pose { x: number; y: number; th: number }
export interface Reglages { res: number; portee: number; sigma: number; seed: number }
export interface Point {
  /** Angle du rayon dans le repère du capteur (rad). */
  ang: number;
  /** Distance vraie et mesurée (m) ; mesurée = null : pas d'écho (au-delà de la portée). */
  vrai: number;
  d: number | null;
  /** Coordonnées dans le repère du capteur (null si pas d'écho). */
  x: number | null;
  y: number | null;
}

/** Distance vraie du premier obstacle sur le rayon (portée infinie). */
export function lancer(c: Carte, ox: number, oy: number, ang: number): number {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  let best = Infinity;
  for (const s of c.murs) {
    const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1];
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((s.a[0] - ox) * ey - (s.a[1] - oy) * ex) / den;
    const u = ((s.a[0] - ox) * dy - (s.a[1] - oy) * dx) / den;
    if (t > 1e-9 && u >= 0 && u <= 1 && t < best) best = t;
  }
  for (const d of c.cercles) {
    const px = ox - d.x, py = oy - d.y;
    const b = px * dx + py * dy, cc = px * px + py * py - d.r * d.r, disc = b * b - cc;
    if (disc >= 0) { const t = -b - Math.sqrt(disc); if (t > 1e-9 && t < best) best = t; }
  }
  return best;
}

const melange = (n: number) => { let h = (n | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };

/** Un balayage complet de 360°, rayons à `res` degrés d'écart, à partir de `pose`. */
export function balayer(c: Carte, pose: Pose, r: Reglages): Point[] {
  const n = Math.max(3, Math.round(360 / r.res));
  const rand = rng(melange(r.seed));
  const pts: Point[] = [];
  for (let k = 0; k < n; k++) {
    const ang = (k * 2 * Math.PI) / n - Math.PI;
    const vrai = lancer(c, pose.x, pose.y, pose.th + ang);
    if (!isFinite(vrai) || vrai > r.portee) { pts.push({ ang, vrai: isFinite(vrai) ? vrai : Infinity, d: null, x: null, y: null }); continue; }
    const d = Math.max(0.01, vrai + (r.sigma / 100) * gauss(rand));
    pts.push({ ang, vrai, d, x: d * Math.cos(ang), y: d * Math.sin(ang) });
  }
  return pts;
}

export interface Droite {
  /** Indices des points (dans l'ordre du balayage). */
  debut: number; fin: number;
  n: number;
  longueur: number;
  /** Écart quadratique moyen des points à la droite ajustée (m). */
  rms: number;
  /** Distance de la droite au capteur (m) et orientation de sa normale (rad). */
  dist: number;
  normale: number;
}

/** Ajustement d'une droite par moindres carrés orthogonaux. */
export function ajuster(p: { x: number; y: number }[]): { dist: number; normale: number; rms: number; longueur: number } {
  const n = p.length;
  const mx = p.reduce((s, q) => s + q.x, 0) / n, my = p.reduce((s, q) => s + q.y, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const q of p) { sxx += (q.x - mx) ** 2; syy += (q.y - my) ** 2; sxy += (q.x - mx) * (q.y - my); }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); // direction principale
  let nx = -Math.sin(th), ny = Math.cos(th);
  let dist = nx * mx + ny * my;
  if (dist < 0) { nx = -nx; ny = -ny; dist = -dist; }
  let s2 = 0, tmin = Infinity, tmax = -Infinity;
  for (const q of p) {
    const e = nx * q.x + ny * q.y - dist;
    s2 += e * e;
    const t = -ny * q.x + nx * q.y;
    tmin = Math.min(tmin, t); tmax = Math.max(tmax, t);
  }
  return { dist, normale: Math.atan2(ny, nx), rms: Math.sqrt(s2 / n), longueur: tmax - tmin };
}

/**
 * Extraction de droites par séparation et fusion : on suit les points consécutifs ayant un écho (une coupure de plus de
 * `saut` mètres entre deux points voisins sépare deux objets), puis on coupe récursivement là où le point est le plus éloigné
 * de la corde, tant que cet écart dépasse `seuil`.
 */
export function extraire(pts: readonly Point[], seuil: number, nMin = 6, saut = 0.5): Droite[] {
  const out: Droite[] = [];
  const ok = (i: number) => pts[i].x !== null;
  const groupes: number[][] = [];
  let g: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (!ok(i)) { if (g.length) groupes.push(g); g = []; continue; }
    if (g.length) {
      const q = pts[g[g.length - 1]];
      if (Math.hypot(pts[i].x! - q.x!, pts[i].y! - q.y!) > saut) { groupes.push(g); g = []; }
    }
    g.push(i);
  }
  if (g.length) groupes.push(g);
  const couper = (idx: number[]) => {
    if (idx.length < nMin) return;
    const A = pts[idx[0]], B = pts[idx[idx.length - 1]];
    const L = Math.hypot(B.x! - A.x!, B.y! - A.y!);
    let imax = -1, dmax = 0;
    for (let k = 1; k < idx.length - 1; k++) {
      const P = pts[idx[k]];
      const e = L < 1e-9 ? Math.hypot(P.x! - A.x!, P.y! - A.y!) : Math.abs((B.x! - A.x!) * (A.y! - P.y!) - (A.x! - P.x!) * (B.y! - A.y!)) / L;
      if (e > dmax) { dmax = e; imax = k; }
    }
    if (dmax > seuil && imax > 0) { couper(idx.slice(0, imax + 1)); couper(idx.slice(imax)); return; }
    const f = ajuster(idx.map((i) => ({ x: pts[i].x!, y: pts[i].y! })));
    out.push({ debut: idx[0], fin: idx[idx.length - 1], n: idx.length, longueur: f.longueur, rms: f.rms, dist: f.dist, normale: f.normale });
  };
  for (const gr of groupes) couper(gr);
  return out;
}

export interface Recalage { tx: number; ty: number; th: number; iterations: number; residu: number; appariements: number }

/**
 * Recalage ICP point à point : cherche la transformation (rotation th, translation tx, ty) qui superpose le balayage `B`
 * (repère du capteur après le déplacement) sur le balayage `A` (repère du capteur avant) ; départ : aucune transformation.
 */
export function icp(A: readonly Point[], B: readonly Point[], iter = 40, rejet = 1): Recalage {
  const a = A.filter((p) => p.x !== null).map((p) => [p.x!, p.y!] as const);
  const b = B.filter((p) => p.x !== null).map((p) => [p.x!, p.y!] as const);
  let th = 0, tx = 0, ty = 0, res = 0, nApp = 0, it = 0;
  for (it = 1; it <= iter; it++) {
    const c = Math.cos(th), s = Math.sin(th);
    const P: [number, number][] = [], Q: [number, number][] = [];
    for (const [bx, by] of b) {
      const x = c * bx - s * by + tx, y = s * bx + c * by + ty;
      let best = Infinity, qi = -1;
      for (let j = 0; j < a.length; j++) { const d = (a[j][0] - x) ** 2 + (a[j][1] - y) ** 2; if (d < best) { best = d; qi = j; } }
      if (qi >= 0 && best < rejet * rejet) { P.push([x, y]); Q.push([a[qi][0], a[qi][1]]); }
    }
    nApp = P.length;
    if (nApp < 3) break;
    const pm = [0, 0], qm = [0, 0];
    for (let i = 0; i < nApp; i++) { pm[0] += P[i][0]; pm[1] += P[i][1]; qm[0] += Q[i][0]; qm[1] += Q[i][1]; }
    pm[0] /= nApp; pm[1] /= nApp; qm[0] /= nApp; qm[1] /= nApp;
    let sn = 0, sd = 0;
    for (let i = 0; i < nApp; i++) {
      const px = P[i][0] - pm[0], py = P[i][1] - pm[1], qx = Q[i][0] - qm[0], qy = Q[i][1] - qm[1];
      sn += px * qy - py * qx; sd += px * qx + py * qy;
    }
    const dth = Math.atan2(sn, sd), dc = Math.cos(dth), ds = Math.sin(dth);
    const dtx = qm[0] - (dc * pm[0] - ds * pm[1]), dty = qm[1] - (ds * pm[0] + dc * pm[1]);
    // composition : nouvelle = delta ∘ ancienne
    const ntx = dc * tx - ds * ty + dtx, nty = ds * tx + dc * ty + dty;
    th += dth; tx = ntx; ty = nty;
    res = 0;
    for (let i = 0; i < nApp; i++) { const x = dc * (P[i][0]) - ds * P[i][1] + dtx, y = ds * P[i][0] + dc * P[i][1] + dty; res += (x - Q[i][0]) ** 2 + (y - Q[i][1]) ** 2; }
    res = Math.sqrt(res / nApp);
    if (Math.abs(dth) < 1e-7 && Math.hypot(dtx, dty) < 1e-7) break;
  }
  return { tx, ty, th, iterations: it, residu: res, appariements: nApp };
}

/** Nombre de rayons qui touchent un objet de largeur `w` à la distance `d` (balayage à `res` degrés). */
export const rayonsSurObjet = (w: number, d: number, res: number) => (w / d) / ((res * Math.PI) / 180);
/** Largeur de la plus petite cible touchée par au moins deux rayons à la distance d : deux rayons voisins sont distants de d·Δθ. */
export const cibleMinimale = (d: number, res: number) => d * ((res * Math.PI) / 180);

/** Nombre de rayons dont le premier écho (dans la portée) est chaque obstacle circulaire de la carte. */
export function rayonsParCercle(c: Carte, pose: Pose, res: number, portee: number): number[] {
  const n = Math.max(3, Math.round(360 / res));
  const out = c.cercles.map(() => 0);
  for (let k = 0; k < n; k++) {
    const ang = pose.th + (k * 2 * Math.PI) / n - Math.PI;
    const tTout = lancer(c, pose.x, pose.y, ang);
    if (!isFinite(tTout) || tTout > portee) continue;
    c.cercles.forEach((d, i) => {
      const seul: Carte = { ...c, murs: [], cercles: [d] };
      const t = lancer(seul, pose.x, pose.y, ang);
      if (isFinite(t) && Math.abs(t - tTout) < 1e-9) out[i]++;
    });
  }
  return out;
}

export interface Montage { carte: number; res: number; portee: number; sigma: number; dep: number; tirage: number }
/** Les deux balayages de l'instrument : avant et après un déplacement `dep` le long de l'axe x, avec des tirages de bruit distincts. */
export function deuxBalayages(m: Montage) {
  const c = CARTES[m.carte], p0 = c.depart, p1 = { ...p0, x: p0.x + m.dep };
  const A = balayer(c, p0, { res: m.res, portee: m.portee, sigma: m.sigma, seed: 100 * m.tirage + 1 });
  const B = balayer(c, p1, { res: m.res, portee: m.portee, sigma: m.sigma, seed: 100 * m.tirage + 2 });
  return { c, p0, p1, A, B };
}
/** Nombre d'échos et écart-type de (distance mesurée − distance vraie). */
export function resumeBruit(A: readonly Point[]): { echos: number; sd: number } {
  const e = A.filter((p) => p.d !== null).map((p) => p.d! - p.vrai);
  const m = e.length ? e.reduce((a, b) => a + b, 0) / e.length : 0;
  return { echos: e.length, sd: e.length > 1 ? Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / (e.length - 1)) : 0 };
}
/** Droites extraites (les plus longues d'abord) et mur le plus net de face (normale vers l'avant). */
export function droitesEtMur(A: readonly Point[], sigmaCm: number): { droites: Droite[]; face: Droite | undefined } {
  const droites = extraire(A, 0.03 + 2.5 * (sigmaCm / 100)).sort((a, b) => b.longueur - a.longueur);
  return { droites, face: droites.find((d) => Math.abs(Math.sin(d.normale)) < 0.5 && d.normale > -1 && d.normale < 1) ?? droites[0] };
}
