import { ELECTRONIQUE } from "./electronique";
import { MESURES } from "./mesures";
import { ANALYSE } from "./analyse";
import { OPTIQUE } from "./optique";
import type { TP } from "./types";

export type { Attendu, TP } from "./types";

/** Bibliothèque de TP, par vagues de laboratoires (vague 1 : électronique de paillasse ; vague 2 : instruments de mesure de base ; vague 3 : optique ; vague 4 : analyse, fluides, thermique). */
export const TPS: readonly TP[] = [...ELECTRONIQUE, ...MESURES, ...OPTIQUE, ...ANALYSE];
export const tpById = (id: string): TP | undefined => TPS.find((t) => t.id === id);
