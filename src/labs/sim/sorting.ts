/** Algorithmes de tri : chaque opération est un pas animable. */
export type Algo = "bulles" | "insertion" | "sélection" | "rapide" | "fusion";
export const ALGOS: readonly Algo[] = ["bulles", "insertion", "sélection", "rapide", "fusion"];
export type Op = { k: "cmp"; i: number; j: number } | { k: "swap"; i: number; j: number } | { k: "set"; i: number; v: number };

export interface SortRun {
  ops: Op[];
  comparisons: number;
  moves: number;
  result: number[];
}
export function sortSteps(algo: Algo, input: readonly number[]): SortRun {
  const a = [...input];
  const ops: Op[] = [];
  let comparisons = 0;
  let moves = 0;
  const cmp = (i: number, j: number) => (ops.push({ k: "cmp", i, j }), comparisons++, a[i] - a[j]);
  const swap = (i: number, j: number) => {
    if (i === j) return;
    ops.push({ k: "swap", i, j });
    moves++;
    [a[i], a[j]] = [a[j], a[i]];
  };
  const n = a.length;
  if (algo === "bulles") {
    for (let i = 0; i < n - 1; i++) {
      let swapped = false;
      for (let j = 0; j < n - 1 - i; j++) if (cmp(j, j + 1) > 0) (swap(j, j + 1), (swapped = true));
      if (!swapped) break;
    }
  } else if (algo === "insertion") {
    for (let i = 1; i < n; i++) for (let j = i; j > 0 && cmp(j - 1, j) > 0; j--) swap(j - 1, j);
  } else if (algo === "sélection") {
    for (let i = 0; i < n - 1; i++) {
      let m = i;
      for (let j = i + 1; j < n; j++) if (cmp(j, m) < 0) m = j;
      swap(i, m);
    }
  } else if (algo === "rapide") {
    const qs = (lo: number, hi: number) => {
      if (lo >= hi) return;
      let i = lo;
      for (let j = lo; j < hi; j++) if (cmp(j, hi) < 0) swap(i++, j);
      swap(i, hi);
      qs(lo, i - 1);
      qs(i + 1, hi);
    };
    qs(0, n - 1);
  } else {
    for (let w = 1; w < n; w *= 2) {
      for (let lo = 0; lo < n - w; lo += 2 * w) {
        const mid = lo + w;
        const hi = Math.min(lo + 2 * w, n);
        const left = a.slice(lo, mid);
        const right = a.slice(mid, hi);
        let l = 0, r = 0, k = lo;
        while (l < left.length && r < right.length) {
          comparisons++;
          ops.push({ k: "cmp", i: lo + l, j: mid + r });
          const take = left[l] <= right[r] ? left[l++] : right[r++];
          a[k] = take;
          ops.push({ k: "set", i: k, v: take });
          moves++;
          k++;
        }
        while (l < left.length) (a[k] = left[l++], ops.push({ k: "set", i: k, v: a[k] }), moves++, k++);
        while (r < right.length) (a[k] = right[r++], ops.push({ k: "set", i: k, v: a[k] }), moves++, k++);
      }
    }
  }
  return { ops, comparisons, moves, result: a };
}
export function makeData(n: number, kind: "aléatoire" | "trié" | "inversé" | "presque trié", seed = 7): number[] {
  const r = (() => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const a = Array.from({ length: n }, (_, i) => i + 1);
  if (kind === "inversé") return a.reverse();
  if (kind === "trié") return a;
  const swaps = kind === "presque trié" ? Math.max(1, Math.floor(n / 10)) : n * 3;
  for (let k = 0; k < swaps; k++) {
    const i = kind === "presque trié" ? Math.floor(r() * (n - 1)) : Math.floor(r() * n);
    const j = kind === "presque trié" ? i + 1 : Math.floor(r() * n);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
