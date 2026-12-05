import { aluBoard } from "./equipment/alu-board";
import { amphoraLab } from "./equipment/amphora-lab";
import { dnaHelix } from "./equipment/dna-helix";
import { moleculeLab } from "./equipment/molecule-lab";
import { networkLab } from "./equipment/network-lab";
import { nozzleEngine } from "./equipment/nozzle-engine";
import { orbitSystem } from "./equipment/orbit-system";
import { passwordVault } from "./equipment/password-vault";
import { radioLink } from "./equipment/radio-link";
import { robotArm } from "./equipment/robot-arm";
import { createEquipment, type Equipment, type LabId, type Spec } from "./kit";

/** Tout le matériel virtuel fourni par la plateforme. Ajouter un équipement = ajouter un fichier dans equipment/ et l'inscrire ici. */
export const CATALOG: readonly Spec[] = [robotArm, orbitSystem, nozzleEngine, moleculeLab, dnaHelix, amphoraLab, aluBoard, radioLink, networkLab, passwordVault];

export const inLab = (lab: LabId): Spec[] => CATALOG.filter((s) => s.lab === lab);

export function build(key: string): Equipment {
  const spec = CATALOG.find((s) => s.key === key);
  if (!spec) throw new Error(`équipement inconnu : ${key}`);
  return createEquipment(spec);
}
