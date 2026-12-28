/**
 * Métrologie : ce qui sépare une « valeur exacte » d'une vraie mesure de laboratoire.
 * Suit le GUM (Guide pour l'expression de l'incertitude de mesure) : incertitudes de type A (statistique)
 * et de type B (résolution, exactitude de l'appareil), composition quadratique, propagation, incertitude élargie.
 * Calcul pur, sans rendu : testé contre des valeurs de référence.
 */

// ---------- aléa reproductible ----------
/** Générateur pseudo-aléatoire (mulberry32) : une graine donne toujours la même série. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tirage gaussien centré réduit (Box-Muller). */
export function gauss(rand: () => number): number {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

// ---------- statistiques ----------
export const mean = (x: readonly number[]) => x.reduce((s, v) => s + v, 0) / x.length;

/** Écart-type expérimental (n − 1). */
export function stdev(x: readonly number[]): number {
  if (x.length < 2) return 0;
  const m = mean(x);
  return Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1));
}

/** Facteur d'élargissement de Student à 95 % (bilatéral) pour ν degrés de liberté. */
export function student95(nu: number): number {
  const T = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];
  if (nu < 1) return Infinity;
  if (nu <= 30) return T[Math.round(nu) - 1];
  if (nu <= 60) return 2.0 + ((60 - nu) / 30) * 0.042;
  return 1.96;
}

// ---------- incertitudes ----------
/** Incertitude-type d'une mesure répétée : s/√n (type A). */
export const typeA = (x: readonly number[]) => (x.length < 2 ? 0 : stdev(x) / Math.sqrt(x.length));

/** Demi-étendue a d'une loi uniforme → incertitude-type a/√3 (type B). */
export const uniform = (a: number) => a / Math.sqrt(3);
/** Lecture d'un graduation ou d'un affichage de résolution r : demi-étendue r/2 → r/√12. */
export const resolutionU = (r: number) => r / Math.sqrt(12);
/** Loi triangulaire : a/√6. */
export const triangular = (a: number) => a / Math.sqrt(6);

/** Composition quadratique de composantes indépendantes. */
export const combine = (...u: number[]) => Math.sqrt(u.reduce((s, v) => s + v * v, 0));

/** Incertitude élargie U = k·u (k = 2 par défaut : environ 95 %). */
export const expanded = (u: number, k = 2) => k * u;

/** Propagation GUM d'une fonction de plusieurs grandeurs indépendantes : u²(y) = Σ (∂f/∂xᵢ)² u²(xᵢ), dérivées numériques centrées. */
export function propagate(f: (...x: number[]) => number, x: readonly number[], u: readonly number[]): { y: number; u: number; parts: number[] } {
  const y = f(...x);
  const parts = x.map((xi, i) => {
    const h = Math.max(Math.abs(xi) * 1e-6, 1e-12);
    const hi = x.slice();
    const lo = x.slice();
    hi[i] = xi + h;
    lo[i] = xi - h;
    const d = (f(...hi) - f(...lo)) / (2 * h);
    return Math.abs(d) * u[i];
  });
  return { y, u: combine(...parts), parts };
}

/** Propagation de Monte-Carlo (GUM supplément 1) : lois gaussiennes. Renvoie moyenne, incertitude-type et intervalle à 95 %. */
export function monteCarlo(f: (...x: number[]) => number, x: readonly number[], u: readonly number[], n = 20000, seed = 1) {
  const r = rng(seed);
  const ys: number[] = [];
  for (let k = 0; k < n; k++) ys.push(f(...x.map((xi, i) => xi + u[i] * gauss(r))));
  ys.sort((a, b) => a - b);
  return { mean: mean(ys), u: stdev(ys), lo: ys[Math.floor(0.025 * n)], hi: ys[Math.floor(0.975 * n)] };
}

// ---------- écriture d'un résultat ----------
/** Nombre de décimales pour que l'incertitude s'écrive avec 2 chiffres significatifs si son premier est 1 ou 2, 1 sinon (usage du GUM). */
export function decimalsFor(U: number): number {
  if (!(U > 0) || !Number.isFinite(U)) return 3;
  const e = Math.floor(Math.log10(U));
  const lead = Math.floor(U / 10 ** e + 1e-9);
  return Math.max(0, lead <= 2 ? 1 - e : -e);
}

/** « 12,34 ± 0,05 mL » : le résultat est arrondi à la décimale de l'incertitude (arrondie par excès). */
export function format(value: number, U: number, unit = ""): string {
  const d = decimalsFor(U);
  const f = 10 ** d;
  const Ur = Math.ceil(U * f - 1e-9) / f;
  const s = (x: number) => x.toFixed(d).replace(".", ",");
  return `${s(Math.round(value * f) / f)} ± ${s(Ur)}${unit ? ` ${unit}` : ""}`;
}

/** Écart normalisé En = |a − b| / √(U_a² + U_b²) : deux résultats sont compatibles si En ≤ 1. */
export const normalizedError = (a: number, Ua: number, b: number, Ub: number) => Math.abs(a - b) / combine(Ua, Ub);
export const compatible = (a: number, Ua: number, b: number, Ub: number) => normalizedError(a, Ua, b, Ub) <= 1;

// ---------- régression ----------
export interface Fit {
  slope: number;
  intercept: number;
  uSlope: number;
  uIntercept: number;
  r2: number;
  n: number;
}

/** Régression linéaire y = a·x + b par moindres carrés, avec incertitudes-types sur a et b. */
export function linearFit(x: readonly number[], y: readonly number[]): Fit {
  const n = x.length;
  const mx = mean(x), my = mean(y);
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2;
    sxy += (x[i] - mx) * (y[i] - my);
    syy += (y[i] - my) ** 2;
  }
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const sse = Math.max(0, syy - slope * sxy);
  const s2 = n > 2 ? sse / (n - 2) : 0;
  return {
    slope,
    intercept,
    uSlope: Math.sqrt(s2 / sxx),
    uIntercept: Math.sqrt(s2 * (1 / n + (mx * mx) / sxx)),
    r2: syy === 0 ? 1 : (sxy * sxy) / (sxx * syy),
    n,
  };
}

// ---------- instruments ----------
/** Caractéristiques métrologiques d'un appareil. */
export interface Instrument {
  /** Plus petite variation affichée (ou graduation). */
  resolution: number;
  /** Exactitude : ± (pct % de la lecture + digits × résolution). */
  pct: number;
  digits: number;
  /** Bruit aléatoire d'une lecture (écart-type). */
  noise: number;
  /** Étendue de mesure : au-delà, l'appareil sature. */
  range?: [number, number];
  unit: string;
}

/** Défauts d'un exemplaire précis : l'appareil du banc n'est jamais parfait. Un étalonnage les réduit. */
export interface Bias {
  /** Décalage de zéro. */
  offset: number;
  /** Erreur de gain relative (0,01 = +1 %). */
  gain: number;
}

export interface Measurement {
  /** Valeur affichée, quantifiée. */
  value: number;
  /** Incertitude-type composée. */
  u: number;
  /** Incertitude élargie (k = 2). */
  U: number;
  saturated: boolean;
  text: string;
}

/** Incertitude-type de type B de l'appareil à la lecture x (résolution + exactitude constructeur). */
export function instrumentU(inst: Instrument, x: number): number {
  const acc = (inst.pct / 100) * Math.abs(x) + inst.digits * inst.resolution;
  return combine(resolutionU(inst.resolution), uniform(acc));
}

/** Une lecture : valeur vraie → défauts de l'exemplaire + bruit → quantification → incertitude. */
export function measure(truth: number, inst: Instrument, bias: Bias, rand: () => number): Measurement {
  let x = truth * (1 + bias.gain) + bias.offset + inst.noise * gauss(rand);
  let saturated = false;
  if (inst.range) {
    if (x > inst.range[1]) (x = inst.range[1]), (saturated = true);
    if (x < inst.range[0]) (x = inst.range[0]), (saturated = true);
  }
  const value = Math.round(x / inst.resolution) * inst.resolution;
  const u = instrumentU(inst, value);
  const U = expanded(u);
  return { value, u, U, saturated, text: saturated ? "hors calibre" : format(value, U, inst.unit) };
}

/** Série de lectures répétées : moyenne, écart-type, incertitude de répétabilité (type A) composée avec celle de l'appareil (type B). */
export function series(truth: number, inst: Instrument, bias: Bias, n: number, rand: () => number) {
  const xs: number[] = [];
  for (let i = 0; i < n; i++) xs.push(measure(truth, inst, bias, rand).value);
  const m = mean(xs);
  const u = combine(typeA(xs), instrumentU(inst, m));
  const nu = Math.max(1, n - 1);
  const U = student95(nu) * u;
  return { values: xs, mean: m, s: stdev(xs), u, U, text: format(m, U, inst.unit) };
}

/** Étalonnage à un point (zéro) puis à deux points (zéro + pente) sur des étalons connus : réduit le biais à ce que permet la résolution. */
export function calibrate(bias: Bias, inst: Instrument, standards: readonly number[], rand: () => number): Bias {
  if (standards.length === 0) return bias;
  const reads = standards.map((s) => measure(s, inst, bias, rand).value);
  if (standards.length === 1) return { offset: bias.offset - (reads[0] - standards[0]), gain: bias.gain };
  const f = linearFit(standards, reads);
  // lecture = pente·vrai + ordonnée : on réajuste l'appareil pour que lecture' = (lecture − ordonnée) / pente (le bruit résiduel reste)
  return { gain: (1 + bias.gain) / f.slope - 1, offset: (bias.offset - f.intercept) / f.slope };
}

// ---------- erreurs de manipulation ----------
/**
 * Une erreur de manipulation a un effet physique réel sur la grandeur mesurée, pas un simple message.
 * `apply` transforme la valeur vraie (ex : bulle dans la burette → volume lu trop grand).
 */
export interface Fault {
  id: string;
  label: string;
  /** Ce que l'étudiant doit constater pour la repérer. */
  symptom: string;
  /** Comment l'éviter. */
  remedy: string;
  apply(truth: number): number;
}

export type FaultSet = readonly Fault[];

/** Applique, dans l'ordre, les erreurs actives à la valeur vraie. */
export const withFaults = (truth: number, active: FaultSet) => active.reduce((x, f) => f.apply(x), truth);

/** Quelques erreurs classiques, réutilisables par les TP. Paramétrées pour que chaque labo règle son amplitude. */
export const FAULTS = {
  /** Bulle d'air dans la pointe de la burette : le volume lu est trop grand de la taille de la bulle. */
  bubble: (mL = 0.4): Fault => ({
    id: "bulle",
    label: "Bulle d'air dans la burette",
    symptom: "La pointe n'est pas remplie : le premier millilitre coule trop vite.",
    remedy: "Purger la pointe avant de lire le zéro.",
    apply: (v) => v + mL,
  }),
  /** Pipette non rincée avec la solution : l'eau de rinçage dilue le prélèvement. */
  unrinsedPipette: (dilution = 0.03): Fault => ({
    id: "pipette",
    label: "Pipette non rincée avec la solution",
    symptom: "Des gouttes d'eau restent sur les parois avant le prélèvement.",
    remedy: "Rincer la pipette deux fois avec la solution à prélever.",
    apply: (c) => c * (1 - dilution),
  }),
  /** Zéro non réglé : décalage constant. */
  zero: (offset: number): Fault => ({
    id: "zero",
    label: "Zéro non réglé",
    symptom: "L'appareil indique une valeur non nulle à vide.",
    remedy: "Tarer ou régler le zéro avant la mesure.",
    apply: (x) => x + offset,
  }),
  /** Erreur de parallaxe de lecture : biais proportionnel. */
  parallax: (rel = 0.02): Fault => ({
    id: "parallaxe",
    label: "Erreur de parallaxe",
    symptom: "On lit la graduation de biais.",
    remedy: "Placer l'œil à hauteur du ménisque ou de l'aiguille.",
    apply: (x) => x * (1 + rel),
  }),
  /** Sonde d'oscilloscope en position ×10 non déclarée : amplitude lue divisée par 10. */
  probe10: (): Fault => ({
    id: "sonde",
    label: "Atténuation de la sonde non déclarée",
    symptom: "Le signal paraît dix fois trop petit.",
    remedy: "Régler l'atténuation de la voie sur celle de la sonde (×1 / ×10).",
    apply: (x) => x / 10,
  }),
  /** Charge de 50 Ω non déclarée sur un GBF : la tension en circuit ouvert vaut le double de l'affichage. */
  load50: (): Fault => ({
    id: "charge",
    label: "Charge du générateur mal réglée",
    symptom: "L'amplitude mesurée est le double de l'amplitude affichée.",
    remedy: "Régler le générateur sur « charge 50 Ω » quand il est chargé, ou « haute impédance » à vide.",
    apply: (x) => x * 2,
  }),
} as const;

// ---------- appareils courants ----------
export const INSTRUMENTS = {
  /** Burette de 50 mL, classe A : graduée au 0,1 mL, tolérance ±0,05 mL. */
  burette: { resolution: 0.05, pct: 0, digits: 1, noise: 0.02, range: [0, 50], unit: "mL" } as Instrument,
  /** Pipette jaugée de 10 mL classe A : tolérance ±0,02 mL. */
  pipette10: { resolution: 0.01, pct: 0, digits: 2, noise: 0.005, unit: "mL" } as Instrument,
  /** pH-mètre de paillasse : résolution 0,01, exactitude ±0,02. */
  phmetre: { resolution: 0.01, pct: 0, digits: 2, noise: 0.005, range: [0, 14], unit: "" } as Instrument,
  /** Multimètre 4 000 points : ±(0,5 % + 2 digits). Calibre 4 V. */
  multimetre: { resolution: 0.001, pct: 0.5, digits: 2, noise: 0.0005, range: [-4, 4], unit: "V" } as Instrument,
  /** Balance de précision 0,01 g. */
  balance: { resolution: 0.01, pct: 0, digits: 2, noise: 0.004, range: [0, 600], unit: "g" } as Instrument,
  /** Chronomètre à la main : le temps de réaction domine (≈ 0,15 s). */
  chrono: { resolution: 0.01, pct: 0, digits: 0, noise: 0.15, unit: "s" } as Instrument,
  /** Pied à coulisse au 1/20 mm. */
  pied: { resolution: 0.05, pct: 0, digits: 1, noise: 0.01, range: [0, 150], unit: "mm" } as Instrument,
} as const;

/** Exemplaire « réel » d'un appareil : défauts tirés une fois pour toutes dans la tolérance du constructeur (80 % de l'exactitude). */
export function exemplar(inst: Instrument, seed: number): Bias {
  const r = rng(seed);
  return { offset: inst.digits * inst.resolution * 0.8 * (r() * 2 - 1), gain: (inst.pct / 100) * 0.8 * (r() * 2 - 1) };
}
