import type { Step } from "@/lib/classes";

/** Une valeur du corrigé : calculée par le même modèle que l'instrument, jamais écrite à la main. */
export interface Attendu {
  label: string;
  value: string;
}

/**
 * Un TP de la bibliothèque : un devoir guidé prêt à l'emploi pour UN instrument.
 * Les points du barème ne sont PAS fixés ici : seuls les critères sont proposés, l'enseignant donne les points.
 */
export interface TP {
  id: string;
  lab: string;
  niveau: "L1" | "L2" | "L3";
  /** Durée raisonnable pour un étudiant, en minutes. */
  duree: number;
  titre: string;
  /** Clé de l'équipement dans le catalogue. */
  equipment: string;
  /** Objectifs d'apprentissage, une phrase chacun. */
  objectifs: string[];
  enonce: string;
  steps: Step[];
  /** Libellés des critères (sans points). */
  criteres: string[];
  /** Réglages de référence (par rapport aux valeurs par défaut de l'instrument) : servent aux tests et au corrigé. */
  solution: Record<string, number>;
  /** Valeurs exactes attendues pour ce montage. */
  corrige: () => Attendu[];
}

/** Écrit un nombre à la française, avec `d` chiffres significatifs. */
export const nb = (x: number, d = 3): string => String(Number(x.toPrecision(d))).replace(".", ",");
export const idx = <T,>(list: readonly T[], v: T): number => {
  const i = list.indexOf(v);
  if (i < 0) throw new Error(`valeur absente de la liste : ${String(v)}`);
  return i;
};
/** Étape guidée. `set` : ce que « Fais-le pour moi » règle ; `when` : réglage qui valide l'étape toute seule. */
export const step = (text: string, hint: string, set?: [string, number], when?: [string, number, number]): Step => ({
  text,
  hint,
  ...(set ? { set: { param: set[0], value: set[1] } } : {}),
  ...(when ? { when: { param: when[0], min: when[1], max: when[2] } } : {}),
});
