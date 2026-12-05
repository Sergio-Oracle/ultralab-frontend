/** Quelques molécules, construites à partir de leur géométrie expérimentale (longueurs en Å, angles en degrés). */
export type Vec = [number, number, number];
export interface Atom {
  el: "H" | "C" | "N" | "O";
  p: Vec;
}
export interface Molecule {
  name: string;
  formula: string;
  atoms: Atom[];
  bonds: [number, number][];
}

const rad = (d: number) => (d * Math.PI) / 180;

function water(): Molecule {
  const L = 0.9572;
  const h = rad(104.52 / 2);
  return {
    name: "Eau",
    formula: "H₂O",
    atoms: [
      { el: "O", p: [0, 0, 0] },
      { el: "H", p: [L * Math.sin(h), L * Math.cos(h), 0] },
      { el: "H", p: [-L * Math.sin(h), L * Math.cos(h), 0] },
    ],
    bonds: [[0, 1], [0, 2]],
  };
}
function co2(): Molecule {
  return {
    name: "Dioxyde de carbone",
    formula: "CO₂",
    atoms: [{ el: "C", p: [0, 0, 0] }, { el: "O", p: [1.16, 0, 0] }, { el: "O", p: [-1.16, 0, 0] }],
    bonds: [[0, 1], [0, 2]],
  };
}
function methane(): Molecule {
  const L = 1.087 / Math.sqrt(3);
  const dirs: Vec[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  return {
    name: "Méthane",
    formula: "CH₄",
    atoms: [{ el: "C", p: [0, 0, 0] }, ...dirs.map((d): Atom => ({ el: "H", p: [d[0] * L, d[1] * L, d[2] * L] }))],
    bonds: [[0, 1], [0, 2], [0, 3], [0, 4]],
  };
}
function ammonia(): Molecule {
  // pyramide : angle H–N–H de 106,7°, liaison 1,012 Å
  const L = 1.012;
  const theta = rad(106.7);
  // trois liaisons à 120° autour de l'axe y, inclinées d'un angle φ tel que l'angle entre elles soit θ
  const sinPhi = Math.sqrt((2 * (1 - Math.cos(theta))) / 3); // sin φ = (2/√3)·sin(θ/2) simplifié
  const s = Math.min(1, sinPhi);
  const phi = Math.asin(s);
  const hs = [0, 1, 2].map((i): Atom => {
    const a = (i * 2 * Math.PI) / 3;
    return { el: "H", p: [L * Math.sin(phi) * Math.cos(a), -L * Math.cos(phi), L * Math.sin(phi) * Math.sin(a)] };
  });
  return { name: "Ammoniac", formula: "NH₃", atoms: [{ el: "N", p: [0, 0, 0] }, ...hs], bonds: [[0, 1], [0, 2], [0, 3]] };
}

export const MOLECULES: readonly Molecule[] = [water(), co2(), methane(), ammonia()];

export const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Angle (degrés) en `center` entre les atomes `a` et `b`. */
export function angle(a: Vec, center: Vec, b: Vec): number {
  const u = [a[0] - center[0], a[1] - center[1], a[2] - center[2]];
  const v = [b[0] - center[0], b[1] - center[1], b[2] - center[2]];
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const c = dot / (Math.hypot(...u) * Math.hypot(...v));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
}

export interface Measures {
  bondLength: number; // première liaison
  angles: number[]; // tous les angles entre liaisons voisines
}

/** Mesures prises sur les positions réelles (donc justes même quand la molécule vibre). */
export function measure(atoms: readonly Atom[], bonds: readonly [number, number][]): Measures {
  const [i, j] = bonds[0];
  const center = bonds[0][0];
  const partners = bonds.filter((b) => b[0] === center).map((b) => b[1]);
  const angles: number[] = [];
  for (let x = 0; x < partners.length; x++)
    for (let y = x + 1; y < partners.length; y++) angles.push(angle(atoms[partners[x]].p, atoms[center].p, atoms[partners[y]].p));
  return { bondLength: dist(atoms[i].p, atoms[j].p), angles };
}

const MASS = { H: 1.008, C: 12.011, N: 14.007, O: 15.999 } as const;
/** Masse molaire (g/mol). */
export const molarMass = (atoms: readonly Atom[]) => atoms.reduce((s, a) => s + MASS[a.el], 0);
