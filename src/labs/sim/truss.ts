/** Treillis plan isostatique : efforts dans les barres par résolution des équilibres des nœuds. */
export interface Node { x: number; y: number }
export interface Member { a: number; b: number }
export interface Truss {
  nodes: Node[];
  members: Member[];
  /** Appui fixe (2 réactions) et appui mobile (1 réaction verticale). */
  pin: number;
  roller: number;
}
export interface Solution {
  forces: number[]; // N : + traction, − compression
  reactions: { pin: [number, number]; roller: number };
  ok: boolean;
}
/** Résout les inconnues (efforts des barres + réactions) par élimination de Gauss. `loads[i]` = [fx, fy] sur le nœud i. */
export function solve(t: Truss, loads: ReadonlyArray<readonly [number, number]>): Solution {
  const m = t.members.length;
  const n = t.nodes.length;
  const unknowns = m + 3;
  if (2 * n !== unknowns) return { forces: Array(m).fill(0), reactions: { pin: [0, 0], roller: 0 }, ok: false };
  const A = Array.from({ length: 2 * n }, () => Array(unknowns + 1).fill(0));
  t.members.forEach((mb, j) => {
    const dx = t.nodes[mb.b].x - t.nodes[mb.a].x;
    const dy = t.nodes[mb.b].y - t.nodes[mb.a].y;
    const L = Math.hypot(dx, dy);
    // une barre en traction tire chaque nœud vers l'autre extrémité
    A[2 * mb.a][j] += dx / L;
    A[2 * mb.a + 1][j] += dy / L;
    A[2 * mb.b][j] -= dx / L;
    A[2 * mb.b + 1][j] -= dy / L;
  });
  A[2 * t.pin][m] = 1;
  A[2 * t.pin + 1][m + 1] = 1;
  A[2 * t.roller + 1][m + 2] = 1;
  for (let i = 0; i < n; i++) {
    A[2 * i][unknowns] = -loads[i][0];
    A[2 * i + 1][unknowns] = -loads[i][1];
  }
  for (let c = 0; c < unknowns; c++) {
    let p = c;
    for (let r = c + 1; r < unknowns; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-9) return { forces: Array(m).fill(0), reactions: { pin: [0, 0], roller: 0 }, ok: false };
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < unknowns; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k <= unknowns; k++) A[r][k] -= f * A[c][k];
    }
  }
  const x = Array.from({ length: unknowns }, (_, i) => A[i][unknowns] / A[i][i]);
  return { forces: x.slice(0, m), reactions: { pin: [x[m], x[m + 1]], roller: x[m + 2] }, ok: true };
}
/** Treillis de Warren à `panels` panneaux (nombre pair de nœuds au total = 2·nœuds), portée L, hauteur h. */
export function warren(panels: number, L: number, h: number): Truss {
  const nodes: Node[] = [];
  for (let i = 0; i <= panels; i++) nodes.push({ x: (i * L) / panels, y: 0 });
  for (let i = 0; i < panels; i++) nodes.push({ x: ((i + 0.5) * L) / panels, y: h });
  const members: Member[] = [];
  for (let i = 0; i < panels; i++) members.push({ a: i, b: i + 1 }); // membrure inférieure
  for (let i = 0; i < panels - 1; i++) members.push({ a: panels + 1 + i, b: panels + 2 + i }); // membrure supérieure
  for (let i = 0; i < panels; i++) {
    members.push({ a: i, b: panels + 1 + i });
    members.push({ a: i + 1, b: panels + 1 + i });
  }
  return { nodes, members, pin: 0, roller: panels };
}
