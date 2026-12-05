/** Petit réseau d'enseignement : routage au plus court chemin (latence), liens que l'on peut couper. */
export interface Link {
  a: string;
  b: string;
  ms: number;
}
export const NODES = ["Client", "Switch", "R1", "R2", "R3", "Serveur"] as const;
export const LINKS: readonly Link[] = [
  { a: "Client", b: "Switch", ms: 1 },
  { a: "Switch", b: "R1", ms: 2 },
  { a: "R1", b: "R2", ms: 5 },
  { a: "R1", b: "R3", ms: 8 },
  { a: "R3", b: "R2", ms: 8 },
  { a: "R2", b: "Serveur", ms: 2 },
];

export interface Route {
  reachable: boolean;
  path: string[];
  oneWayMs: number;
}

/** Dijkstra de `from` à `to`, en ignorant le lien d'indice `cut` (−1 : aucun). */
export function route(from: string, to: string, cut = -1, links: readonly Link[] = LINKS): Route {
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, string>();
  const todo = new Set<string>([from]);
  const done = new Set<string>();
  while (todo.size) {
    let u = "";
    let best = Infinity;
    for (const n of todo) if (dist.get(n)! < best) [u, best] = [n, dist.get(n)!];
    todo.delete(u);
    done.add(u);
    if (u === to) break;
    links.forEach((l, i) => {
      if (i === cut) return;
      const v = l.a === u ? l.b : l.b === u ? l.a : null;
      if (!v || done.has(v)) return;
      const nd = best + l.ms;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        prev.set(v, u);
        todo.add(v);
      }
    });
  }
  if (!dist.has(to) || !done.has(to)) return { reachable: false, path: [], oneWayMs: Infinity };
  const path = [to];
  while (path[0] !== from) path.unshift(prev.get(path[0])!);
  return { reachable: true, path, oneWayMs: dist.get(to)! };
}
