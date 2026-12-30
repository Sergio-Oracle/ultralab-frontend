import { ELECTRONIQUE } from "./electronique";
import { MESURES } from "./mesures";
import { ANALYSE } from "./analyse";
import { ELECTRICITE } from "./electricite";
import { CHIMIE } from "./chimie";
import { BIOLOGIE } from "./biologie";
import { INFORMATIQUE } from "./informatique";
import { RESEAUX } from "./reseaux";
import { TELECOMS } from "./telecoms";
import { MECA } from "./meca";
import { OPTIQUE } from "./optique";
import { BATIMENT } from "./batiment";
import { ARCHEOLOGIE } from "./archeologie";
import { SPATIAL } from "./spatial";
import type { TP } from "./types";

export type { Attendu, TP } from "./types";

/** Bibliothèque de TP, par vagues de laboratoires (vague 1 : électronique de paillasse ; vague 2 : instruments de mesure de base ; vague 3 : optique ; vague 4 : analyse, fluides, thermique ; vague 5 : mécanique ; vague 6 : électricité et magnétisme ; vague 7 : chimie avancée ; vague 8 : biologie ; vague 9 : files d'attente, codage de canal, machines de Turing ; vague 10 : bâtiment, parois, béton armé, ensoleillement ; vague 11 : archéologie, stratigraphie, photogrammétrie, tessons de poterie ; vague 12 : spatial, rentrée atmosphérique, couverture de satellite, constellation). */
export const TPS: readonly TP[] = [...ELECTRONIQUE, ...MESURES, ...OPTIQUE, ...ANALYSE, ...MECA, ...ELECTRICITE, ...CHIMIE, ...BIOLOGIE, ...RESEAUX, ...TELECOMS, ...INFORMATIQUE, ...BATIMENT, ...ARCHEOLOGIE, ...SPATIAL];
export const tpById = (id: string): TP | undefined => TPS.find((t) => t.id === id);
