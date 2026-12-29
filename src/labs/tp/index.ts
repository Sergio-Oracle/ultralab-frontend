import { ELECTRONIQUE } from "./electronique";
import { MESURES } from "./mesures";
import type { TP } from "./types";

export type { Attendu, TP } from "./types";

/** Bibliothèque de TP, par vagues de laboratoires (vague 1 : électronique de paillasse ; vague 2 : instruments de mesure de base). */
export const TPS: readonly TP[] = [...ELECTRONIQUE, ...MESURES];
export const tpById = (id: string): TP | undefined => TPS.find((t) => t.id === id);
