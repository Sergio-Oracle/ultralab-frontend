/** Réseau linéaire d'antennes : facteur de réseau, dépointage électronique, lobes secondaires. */
export interface Pattern {
  /** Gain normalisé (dB, ≤ 0) pour chaque angle de −90° à +90° au pas d'un degré. */
  db: number[];
  /** Gain du réseau par rapport à un élément (dB). */
  gain: number;
  /** Ouverture à −3 dB (°). */
  beam: number;
  /** Niveau du plus fort lobe secondaire (dB sous le lobe principal), ou null s'il n'y en a pas. */
  sidelobe: number | null;
  /** Direction du maximum (°). */
  peak: number;
  /** Lobe de réseau (grating lobe) : un second maximum du même niveau. */
  grating: boolean;
}

/** `n` éléments espacés de `d` longueurs d'onde, pointés vers `steerDeg`, pondération `taper` (0 = uniforme, 1 = Hamming). */
export function pattern(n: number, d: number, steerDeg: number, taper: number): Pattern {
  // Hamming : 0,54 − 0,46·cos(2πi/(n−1)), mélangé à l'uniforme avec le poids `taper`
  const w = Array.from({ length: n }, (_, i) => (n === 1 ? 1 : 1 - taper + taper * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1)))));
  const sum = w.reduce((a, b) => a + b, 0);
  const sumSq = w.reduce((a, b) => a + b * b, 0);
  const s0 = Math.sin((steerDeg * Math.PI) / 180);
  const af: number[] = [];
  for (let a = -90; a <= 90; a++) {
    const u = Math.sin((a * Math.PI) / 180) - s0;
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      const ph = 2 * Math.PI * d * (i - (n - 1) / 2) * u;
      re += w[i] * Math.cos(ph);
      im += w[i] * Math.sin(ph);
    }
    af.push(Math.hypot(re, im) / sum);
  }
  const db = af.map((x) => 20 * Math.log10(Math.max(x, 1e-4)));
  let pk = 0;
  for (let i = 1; i < db.length; i++) if (db[i] > db[pk]) pk = i;
  // ouverture à −3 dB autour du maximum
  let lo = pk;
  while (lo > 0 && db[lo] > -3.01) lo--;
  let hi = pk;
  while (hi < db.length - 1 && db[hi] > -3.01) hi++;
  // lobes secondaires : maxima locaux hors du lobe principal (au premier creux de chaque côté)
  let l = pk;
  while (l > 0 && db[l - 1] <= db[l]) l--;
  let r = pk;
  while (r < db.length - 1 && db[r + 1] <= db[r]) r++;
  let side = -Infinity;
  for (let i = 1; i < db.length - 1; i++) if ((i < l || i > r) && db[i] >= db[i - 1] && db[i] >= db[i + 1]) side = Math.max(side, db[i] - db[pk]);
  const grating = side > -0.5;
  return { db, gain: 10 * Math.log10((sum * sum) / sumSq), beam: hi - lo, sidelobe: Number.isFinite(side) ? side : null, peak: pk - 90, grating };
}
