/** Robustesse d'un mot de passe tiré au hasard : entropie et temps moyen d'une attaque par force brute. */
export interface PasswordStrength {
  bits: number;
  combinations: number; // peut valoir Infinity pour de très longs mots de passe
  seconds: number; // temps moyen (la moitié de l'espace)
}

export function strength(length: number, alphabet: number, guessesPerSecond: number): PasswordStrength {
  const bits = length * Math.log2(alphabet);
  const combinations = Math.pow(alphabet, length);
  return { bits, combinations, seconds: combinations / 2 / guessesPerSecond };
}

export function humanTime(s: number): string {
  if (!isFinite(s) || s > 1e30) return "pratiquement infini";
  if (s < 1) return "moins d'une seconde";
  const units: [number, string][] = [[1e9 * 31557600, "milliards d'années"], [1e6 * 31557600, "millions d'années"], [1000 * 31557600, "millénaires"], [31557600, "ans"], [86400, "jours"], [3600, "heures"], [60, "minutes"], [1, "secondes"]];
  for (const [u, name] of units) if (s >= u) return `${(s / u).toLocaleString("fr-FR", { maximumFractionDigits: s / u < 10 ? 1 : 0 })} ${name}`;
  return `${s.toFixed(0)} secondes`;
}
