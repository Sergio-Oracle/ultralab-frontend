/** Chiffrements classiques et analyse de fréquences. */
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const clean = (s: string) => s.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z]/g, "");
export const caesar = (text: string, k: number) => [...clean(text)].map((c) => A[(A.indexOf(c) + ((k % 26) + 26)) % 26]).join("");
export function vigenere(text: string, key: string, decrypt = false): string {
  const kk = clean(key) || "A";
  return [...clean(text)].map((c, i) => A[(A.indexOf(c) + (decrypt ? -1 : 1) * A.indexOf(kk[i % kk.length]) + 26) % 26]).join("");
}
/** Fréquence des lettres en français (%). */
export const FR_FREQ = [7.64, 0.9, 3.26, 3.67, 14.72, 1.07, 0.87, 0.74, 7.53, 0.61, 0.05, 5.46, 2.97, 7.1, 5.38, 3.02, 1.36, 6.55, 7.95, 7.24, 6.31, 1.63, 0.04, 0.43, 0.31, 0.14];
export function frequencies(text: string): number[] {
  const t = clean(text);
  const c = Array(26).fill(0);
  for (const ch of t) c[A.indexOf(ch)]++;
  return c.map((x) => (t.length ? (100 * x) / t.length : 0));
}
/** Indice de coïncidence : ≈ 0,074 en français, ≈ 0,038 pour un texte uniforme. */
export function coincidence(text: string): number {
  const t = clean(text);
  const c = Array(26).fill(0);
  for (const ch of t) c[A.indexOf(ch)]++;
  const n = t.length;
  return n < 2 ? 0 : c.reduce((s, x) => s + x * (x - 1), 0) / (n * (n - 1));
}
/** Décalage de César le plus probable, par le khi-deux avec les fréquences du français. */
export function breakCaesar(cipher: string): { shift: number; score: number } {
  const f = frequencies(cipher);
  let best = { shift: 0, score: Infinity };
  for (let k = 0; k < 26; k++) {
    let s = 0;
    for (let i = 0; i < 26; i++) {
      const obs = f[(i + k) % 26];
      s += (obs - FR_FREQ[i]) ** 2 / Math.max(0.05, FR_FREQ[i]);
    }
    if (s < best.score) best = { shift: k, score: s };
  }
  return best;
}
