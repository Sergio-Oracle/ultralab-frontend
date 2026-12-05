/** RSA didactique avec de très petits nombres premiers (BigInt, calculs exacts). Aucune valeur de ce module ne protège quoi que ce soit. */
export const PRIMES = [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
export const EXPONENTS = [3, 5, 7, 17, 65537];

export const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));

export function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let r = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return r;
}

/** Inverse de a modulo m (algorithme d'Euclide étendu) ; null s'il n'existe pas. */
export function modInverse(a: bigint, m: bigint): bigint | null {
  let [r0, r1, s0, s1] = [m, ((a % m) + m) % m, 0n, 1n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  return r0 === 1n ? ((s0 % m) + m) % m : null;
}

export interface Keys {
  p: number;
  q: number;
  n: number;
  phi: number;
  e: number;
  /** null : e n'est pas premier avec φ(n), on ne peut pas fabriquer de clé privée. */
  d: number | null;
}

export function makeKeys(p: number, q: number, e: number): Keys {
  const n = BigInt(p) * BigInt(q);
  const phi = BigInt(p - 1) * BigInt(q - 1); // valable pour p ≠ q ; avec p = q on refuse la clé privée plus bas
  const d = modInverse(BigInt(e), phi);
  return { p, q, n: Number(n), phi: Number(phi), e, d: p === q || d === null || gcd(BigInt(e), phi) !== 1n ? null : Number(d) };
}

export const encrypt = (m: number, k: Keys) => Number(modPow(BigInt(m), BigInt(k.e), BigInt(k.n)));
export const decrypt = (c: number, k: Keys) => (k.d === null ? null : Number(modPow(BigInt(c), BigInt(k.d), BigInt(k.n))));

/** Attaque par essais de division : nombre de divisions avant de trouver le plus petit facteur de n. */
export function factorByTrial(n: number): { factor: number; steps: number } {
  let steps = 0;
  for (let d = 2; d * d <= n; d++) {
    steps++;
    if (n % d === 0) return { factor: d, steps };
  }
  return { factor: n, steps };
}
