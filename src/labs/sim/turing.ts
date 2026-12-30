/**
 * Machines de Turing (vague E9). Exact : une machine à ruban infini, une règle par couple (état, symbole lu),
 * exécutée pas à pas. Aucune approximation, aucune partie aléatoire.
 * Les « castors affairés » (3 et 4 états) sont les machines connues qui écrivent le plus de 1 avant de s'arrêter :
 * leurs résultats (nombre de 1 et de pas) sont calculés ici par simulation et vérifiés par les tests.
 */
export type Dir = -1 | 1;
export interface Regle { ecrit: string; dir: Dir; suivant: string }
export interface Entree { label: string; bande: string }
export interface Machine {
  id: string;
  nom: string;
  /** Une phrase : ce que fait la machine. */
  role: string;
  /** États dans lesquels la machine s'arrête. */
  finaux: readonly string[];
  depart: string;
  regles: Readonly<Record<string, Readonly<Record<string, Regle>>>>;
  entrees: readonly Entree[];
}
export const BLANC = "_";
const R = (ecrit: string, dir: Dir, suivant: string): Regle => ({ ecrit, dir, suivant });
const G = -1 as const, D = 1 as const;

export const MACHINES: readonly Machine[] = [
  {
    id: "inc", nom: "Ajouter 1 à un nombre binaire", role: "Lit un nombre écrit en binaire et le remplace par son successeur.",
    finaux: ["H"], depart: "D",
    regles: {
      D: { "0": R("0", D, "D"), "1": R("1", D, "D"), [BLANC]: R(BLANC, G, "R") },
      R: { "1": R("0", G, "R"), "0": R("1", G, "H"), [BLANC]: R("1", D, "H") },
    },
    entrees: [{ label: "1011", bande: "1011" }, { label: "111", bande: "111" }, { label: "10011", bande: "10011" }, { label: "1111111", bande: "1111111" }],
  },
  {
    id: "pal", nom: "Reconnaître un palindrome", role: "Efface la première et la dernière lettre si elles sont égales, puis recommence. S'arrête dans l'état ACC (palindrome) ou REJ (pas un palindrome).",
    finaux: ["ACC", "REJ"], depart: "Q0",
    regles: {
      Q0: { a: R(BLANC, D, "QA"), b: R(BLANC, D, "QB"), [BLANC]: R(BLANC, D, "ACC") },
      QA: { a: R("a", D, "QA"), b: R("b", D, "QA"), [BLANC]: R(BLANC, G, "QA2") },
      QA2: { a: R(BLANC, G, "RET"), b: R("b", D, "REJ"), [BLANC]: R(BLANC, D, "ACC") },
      QB: { a: R("a", D, "QB"), b: R("b", D, "QB"), [BLANC]: R(BLANC, G, "QB2") },
      QB2: { b: R(BLANC, G, "RET"), a: R("a", D, "REJ"), [BLANC]: R(BLANC, D, "ACC") },
      RET: { a: R("a", G, "RET"), b: R("b", G, "RET"), [BLANC]: R(BLANC, D, "Q0") },
    },
    entrees: [{ label: "abba", bande: "abba" }, { label: "abab", bande: "abab" }, { label: "aabbaa", bande: "aabbaa" }, { label: "abaaaaba", bande: "abaaaaba" }],
  },
  {
    id: "add", nom: "Additionner deux nombres en unaire", role: "Lit deux nombres écrits en bâtons séparés par un +, et laisse leur somme en bâtons.",
    finaux: ["H"], depart: "Q0",
    regles: {
      Q0: { "1": R("1", D, "Q0"), "+": R("1", D, "Q1") },
      Q1: { "1": R("1", D, "Q1"), [BLANC]: R(BLANC, G, "Q2") },
      Q2: { "1": R(BLANC, G, "H") },
    },
    entrees: [{ label: "11+1", bande: "11+1" }, { label: "111+11", bande: "111+11" }, { label: "1+111", bande: "1+111" }, { label: "1111+11", bande: "1111+11" }],
  },
  {
    id: "bb3", nom: "Castor affairé à 3 états", role: "Part d'un ruban vide et écrit le plus possible de 1 avant de s'arrêter (3 états, 2 symboles).",
    finaux: ["H"], depart: "A",
    regles: {
      A: { [BLANC]: R("1", D, "B"), "1": R("1", D, "H") },
      B: { [BLANC]: R(BLANC, D, "C"), "1": R("1", D, "B") },
      C: { [BLANC]: R("1", G, "C"), "1": R("1", G, "A") },
    },
    entrees: [{ label: "ruban vide", bande: "" }],
  },
  {
    id: "bb4", nom: "Castor affairé à 4 états", role: "Même défi avec 4 états : le résultat est déjà bien plus long à obtenir à la main.",
    finaux: ["H"], depart: "A",
    regles: {
      A: { [BLANC]: R("1", D, "B"), "1": R("1", G, "B") },
      B: { [BLANC]: R("1", G, "A"), "1": R(BLANC, G, "C") },
      C: { [BLANC]: R("1", D, "H"), "1": R("1", G, "D") },
      D: { [BLANC]: R("1", D, "D"), "1": R(BLANC, D, "A") },
    },
    entrees: [{ label: "ruban vide", bande: "" }],
  },
];

export interface Etat {
  etat: string;
  /** Contenu du ruban : position → symbole (absent = blanc). */
  ruban: Map<number, string>;
  tete: number;
  pas: number;
  /** « marche » tant que la machine tourne ; sinon l'état final atteint ou « bloquee » (aucune règle applicable). */
  statut: "marche" | "arret" | "bloquee";
  /** Dernière règle appliquée (pour la surligner). */
  derniere: { etat: string; lu: string } | null;
}

export function debut(m: Machine, entree: number): Etat {
  const e = m.entrees[Math.min(entree, m.entrees.length - 1)];
  const ruban = new Map<number, string>();
  [...e.bande].forEach((c, i) => ruban.set(i, c));
  return { etat: m.depart, ruban, tete: 0, pas: 0, statut: "marche", derniere: null };
}
export const lu = (e: Etat) => e.ruban.get(e.tete) ?? BLANC;

/** Un pas. Ne fait rien si la machine est arrêtée. */
export function pas(m: Machine, e: Etat): void {
  if (e.statut !== "marche") return;
  if (m.finaux.includes(e.etat)) { e.statut = "arret"; return; }
  const sym = lu(e);
  const r = m.regles[e.etat]?.[sym];
  if (!r) { e.statut = "bloquee"; return; }
  e.derniere = { etat: e.etat, lu: sym };
  if (r.ecrit === BLANC) e.ruban.delete(e.tete); else e.ruban.set(e.tete, r.ecrit);
  e.tete += r.dir;
  e.etat = r.suivant;
  e.pas++;
  if (m.finaux.includes(e.etat)) e.statut = "arret";
}

/** État après n pas (ou à l'arrêt si la machine s'arrête avant). */
export function apres(m: Machine, entree: number, n: number): Etat {
  const e = debut(m, entree);
  for (let i = 0; i < n && e.statut === "marche"; i++) pas(m, e);
  return e;
}
/** Exécution complète (limite de sécurité). */
export function tout(m: Machine, entree: number, limite = 100000): Etat {
  const e = debut(m, entree);
  while (e.statut === "marche" && e.pas < limite) pas(m, e);
  return e;
}
/** Contenu du ruban, de la première à la dernière case non blanche (cases blanches intérieures notées « _ »). */
export function texte(e: Etat): string {
  const k = [...e.ruban.keys()];
  if (!k.length) return "(ruban vide)";
  let s = "";
  for (let i = Math.min(...k); i <= Math.max(...k); i++) s += e.ruban.get(i) ?? BLANC;
  return s;
}
export const nbUns = (e: Etat) => [...e.ruban.values()].filter((c) => c === "1").length;
export const machine = (i: number) => MACHINES[Math.min(MACHINES.length - 1, Math.max(0, i))];
