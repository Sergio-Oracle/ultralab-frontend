/**
 * Équilibre chimique en système fermé, à température et volume imposés.
 * K°(T) suit la loi de van 't Hoff avec ΔH° constante (approximation : valable sur quelques centaines de kelvins, à ±un ordre de grandeur loin de 298 K).
 * Gaz parfaits ; solutions idéales (activité = c / c°). Aucune cinétique : on ne regarde que l'état final.
 */
export const R_GAZ = 8.314462618;
export const T0 = 298.15;
const P0 = 1e5; // pression standard, Pa
const C0 = 1; // concentration standard, mol/L

export interface Espece { nom: string; /** Nom court pour l'écran. */ court: string; nu: number }
export interface Reaction {
  nom: string;
  equation: string;
  phase: "gaz" | "solution";
  especes: Espece[];
  /** Constante d'équilibre standard à 298,15 K. */
  k298: number;
  /** Enthalpie standard de réaction (J/mol d'avancement). */
  dH: number;
}

export const REACTIONS: Reaction[] = [
  {
    nom: "Estérification (liquide)",
    equation: "CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O",
    phase: "solution",
    especes: [{ nom: "acide éthanoïque", court: "acide", nu: -1 }, { nom: "éthanol", court: "alcool", nu: -1 }, { nom: "éthanoate d'éthyle", court: "ester", nu: 1 }, { nom: "eau", court: "eau", nu: 1 }],
    k298: 4.0,
    dH: -1000,
  },
  {
    nom: "Dimérisation du dioxyde d'azote (gaz)",
    equation: "N₂O₄ ⇌ 2 NO₂",
    phase: "gaz",
    especes: [{ nom: "N₂O₄", court: "N₂O₄", nu: -1 }, { nom: "NO₂", court: "NO₂", nu: 2 }],
    k298: 0.143,
    dH: 57200,
  },
  {
    nom: "Synthèse de l'ammoniac (gaz)",
    equation: "N₂ + 3 H₂ ⇌ 2 NH₃",
    phase: "gaz",
    especes: [{ nom: "N₂", court: "N₂", nu: -1 }, { nom: "H₂", court: "H₂", nu: -3 }, { nom: "NH₃", court: "NH₃", nu: 2 }],
    k298: 6.0e5,
    dH: -92200,
  },
];

/** K°(T) par van 't Hoff, T en kelvins. */
export const constante = (r: Reaction, T: number): number => r.k298 * Math.exp((-r.dH / R_GAZ) * (1 / T - 1 / T0));

export interface Conditions {
  /** Température, °C. */
  tC: number;
  /** Volume, L. */
  V: number;
  /** Quantité initiale de chaque réactif (en nombre de « jeux » stœchiométriques), mol. */
  n0: number;
  /** Quantité supplémentaire du premier réactif, mol. */
  exces: number;
  /** Quantité de produits présente au départ, en nombre de « jeux » stœchiométriques (mol). */
  produit: number;
}

export function quantitesInitiales(r: Reaction, c: Conditions): number[] {
  return r.especes.map((e, i) => (e.nu < 0 ? c.n0 * -e.nu + (i === 0 ? c.exces : 0) : c.produit * e.nu));
}

/** Activité de l'espèce i pour une quantité n. */
const activite = (r: Reaction, n: number, T: number, V: number): number =>
  r.phase === "gaz" ? (n * R_GAZ * T) / (V * 1e-3 * P0) : n / V / C0;

/** Quotient réactionnel pour des quantités données (null si un réactif manque : Q infini). */
export function quotient(r: Reaction, n: readonly number[], tC: number, V: number): number | null {
  const T = tC + 273.15;
  let ln = 0;
  for (let i = 0; i < n.length; i++) {
    const nu = r.especes[i].nu;
    if (n[i] <= 0) { if (nu < 0) return null; return 0; }
    ln += nu * Math.log(activite(r, n[i], T, V));
  }
  return Math.exp(ln);
}

export interface Equilibre {
  K: number;
  /** Avancement à l'équilibre, mol. */
  xi: number;
  xiMax: number;
  /** Taux d'avancement ξ / ξmax (de 0 à 1). */
  tau: number;
  n: number[];
  n0: number[];
  /** Q à l'état initial ; null si indéfini. */
  q0: number | null;
  /** Sens d'évolution spontané depuis l'état initial. */
  sens: "direct" | "inverse" | "aucun";
  /** Pression totale à l'équilibre, bar (gaz seulement ; 0 pour une solution). */
  pTot: number;
  /** Concentration de chaque espèce, mol/L. */
  conc: number[];
}

export function equilibre(r: Reaction, c: Conditions): Equilibre {
  const T = c.tC + 273.15;
  const K = constante(r, T);
  const n0 = quantitesInitiales(r, c);
  // bornes de l'avancement : aucune quantité négative
  let lo = -Infinity, hi = Infinity;
  r.especes.forEach((e, i) => {
    if (e.nu < 0) hi = Math.min(hi, n0[i] / -e.nu);
    else lo = Math.max(lo, -n0[i] / e.nu);
  });
  const xiMax = hi;
  const f = (xi: number) => {
    let s = -Math.log(K);
    r.especes.forEach((e, i) => { s += e.nu * Math.log(Math.max(1e-300, activite(r, n0[i] + e.nu * xi, T, c.V))); });
    return s;
  };
  let a = lo, b = hi;
  for (let it = 0; it < 200; it++) {
    const m = (a + b) / 2;
    if (f(m) < 0) a = m; else b = m;
  }
  const xi = (a + b) / 2;
  const n = n0.map((x, i) => Math.max(0, x + r.especes[i].nu * xi));
  const q0 = quotient(r, n0, c.tC, c.V);
  const sens = q0 === null ? "inverse" : Math.abs(Math.log(q0 + 1e-300) - Math.log(K)) < 1e-9 ? "aucun" : q0 < K ? "direct" : "inverse";
  const ntot = n.reduce((s, x) => s + x, 0);
  return {
    K, xi, xiMax, tau: xi / xiMax, n, n0, q0, sens,
    pTot: r.phase === "gaz" ? (ntot * R_GAZ * T) / (c.V * 1e-3 * 1e5) : 0,
    conc: n.map((x) => x / c.V),
  };
}

/** Taux d'avancement pour des températures de 0 à 500 °C (courbe de l'écran). */
export function courbeTau(r: Reaction, c: Conditions, pas = 10): { t: number[]; tau: number[] } {
  const t: number[] = [], tau: number[] = [];
  for (let x = 0; x <= 500; x += pas) { t.push(x); tau.push(equilibre(r, { ...c, tC: x }).tau); }
  return { t, tau };
}
