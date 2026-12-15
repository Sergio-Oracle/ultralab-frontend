/** Mémoire cache à associativité par ensembles, remplacement LRU. */
export interface CacheOpts {
  sizeBytes: number;
  blockBytes: number;
  ways: number;
}
export class Cache {
  readonly sets: number;
  private readonly tags: number[][];
  hits = 0;
  misses = 0;
  constructor(readonly o: CacheOpts) {
    this.sets = Math.max(1, o.sizeBytes / (o.blockBytes * o.ways));
    this.tags = Array.from({ length: this.sets }, () => []);
  }
  /** Accède à l'adresse ; renvoie vrai si l'accès est un succès. Le plus récent est en fin de liste. */
  access(addr: number): boolean {
    const block = Math.floor(addr / this.o.blockBytes);
    const set = this.tags[block % this.sets];
    const i = set.indexOf(block);
    if (i >= 0) {
      set.splice(i, 1);
      set.push(block);
      this.hits++;
      return true;
    }
    if (set.length >= this.o.ways) set.shift();
    set.push(block);
    this.misses++;
    return false;
  }
  /** Part des voies occupées pour `buckets` groupes d'ensembles consécutifs. */
  occupancy(buckets: number): number[] {
    const per = Math.max(1, Math.floor(this.sets / buckets));
    return Array.from({ length: buckets }, (_, b) => {
      let used = 0, n = 0;
      for (let i = b * per; i < Math.min(this.sets, (b + 1) * per); i++) (used += this.tags[i].length), (n += this.o.ways);
      return n ? used / n : 0;
    });
  }
  get hitRate() {
    return this.hits + this.misses ? this.hits / (this.hits + this.misses) : 0;
  }
}
export type Pattern = "séquentiel" | "pas de 64 octets" | "aléatoire" | "boucle sur 8 Ko" | "matrice par colonnes";
export const PATTERNS: readonly Pattern[] = ["séquentiel", "pas de 64 octets", "aléatoire", "boucle sur 8 Ko", "matrice par colonnes"];
/** Adresses accédées (entiers de 4 octets) par le motif. */
export function addresses(p: Pattern, n: number, seed = 3): number[] {
  const out: number[] = [];
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    if (p === "séquentiel") out.push(i * 4);
    else if (p === "pas de 64 octets") out.push(i * 64);
    else if (p === "aléatoire") out.push(Math.floor(rnd() * 1_000_000) * 4);
    else if (p === "boucle sur 8 Ko") out.push((i * 4) % 8192);
    else out.push(((i % 256) * 256 + Math.floor(i / 256)) * 4); // matrice 256×256 parcourue colonne par colonne
  }
  return out;
}
