import { ELECTRONIQUE } from "./electronique";
import type { TP } from "./types";

export type { Attendu, TP } from "./types";

/** Bibliothèque de TP, par vagues de laboratoires (vague 1 : électronique de paillasse). */
export const TPS: readonly TP[] = [...ELECTRONIQUE];
export const tpById = (id: string): TP | undefined => TPS.find((t) => t.id === id);
