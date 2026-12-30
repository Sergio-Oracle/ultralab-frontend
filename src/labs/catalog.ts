import { circuitKirchhoff, champElectrique } from "./equipment/bench-circuits";
import { equilibreChimique } from "./equipment/bench-equilibre";
import { acidBaseTitration } from "./equipment/acid-base-titration";
import { beamBending } from "./equipment/beam-bending";
import { hohmannTransfer } from "./equipment/hohmann-transfer";
import { modulationLab } from "./equipment/modulation-lab";
import { pcrThermocycler } from "./equipment/pcr-thermocycler";
import { pendulum } from "./equipment/pendulum";
import { rlcCircuit } from "./equipment/rlc-circuit";
import { rsaKeys } from "./equipment/rsa-keys";
import { subnetCalculator } from "./equipment/subnet-calculator";
import { thinLens } from "./equipment/thin-lens";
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
import { raidServer } from "./equipment/raid-server";
import { ethernetSwitch } from "./equipment/ethernet-switch";
import { vsatTerminal } from "./equipment/vsat-terminal";
import { radioBridge } from "./equipment/radio-bridge";
import { fiberOtdr } from "./equipment/fiber-otdr";
import { antennaArray } from "./equipment/antenna-array";
import { rectifier } from "./equipment/rectifier";
import { bjtAmplifier } from "./equipment/bjt-amplifier";
import { inclinedPlane } from "./equipment/inclined-plane";
import { airTrack } from "./equipment/air-track";
import { linuxServer, linuxRouter } from "./equipment/linux-server";
import { motorPid, gasPiston, youngSlits, kinetics, daniellCell, enzymeKinetics, mendelCross, geneticDrift, stagedRocket, carbonDating } from "./equipment/bench-sciences";
import { sortingBench, cacheBench, tcpBench, firewallBench, hashBench, classicCipher, trussBench, bucklingBench, diffDrive } from "./equipment/bench-systems";
import { oscilloscope, functionGenerator, digitalMultimeter, labPsu, lcrMeter } from "./equipment/bench-electro";
import { piedACoulisse, micrometreBench, balancePrecision, thermometres, phMetre, conductimetre } from "./equipment/bench-mesures";
import { bancOptique, goniometreReseau, michelsonBench } from "./equipment/bench-optique";
import { calorimetre, spectrophotometre, viscosimetre } from "./equipment/bench-analyse";
import { chuteLibre, penduleTorsion, ressort } from "./equipment/bench-meca";
import { helmholtz, pontWheatstone, transformateur } from "./equipment/bench-elec";
import { ccm, dosageRedox, polarimetre } from "./equipment/bench-chimie";
import { croissance, electrophorese, microscope } from "./equipment/bench-bio";
import { codageCanal, fileAttente, machineTuring } from "./equipment/bench-info";
import { ensoleillement, paroiThermique, poutreBeton } from "./equipment/bench-bat";
import { photogrammetrie, stratigraphie, tessonPoterie } from "./equipment/bench-arch";
import { constellationWalker, couvertureSatellite, rentreeAtmospherique } from "./equipment/bench-spatial";
import { bras6Axes, bras6Inverse, lidar2D } from "./equipment/bench-robot";
import { gripperArm } from "./equipment/gripper-arm";
import { createEquipment, type Equipment, type LabId, type Spec } from "./kit";

/** Tout le matériel virtuel fourni par la plateforme. Ajouter un équipement = ajouter un fichier dans equipment/ et l'inscrire ici. */
export const CATALOG: readonly Spec[] = [
  robotArm, orbitSystem, nozzleEngine, moleculeLab, dnaHelix, amphoraLab, aluBoard, radioLink, networkLab, passwordVault,
  pendulum, rlcCircuit, thinLens, beamBending, acidBaseTitration, pcrThermocycler, hohmannTransfer, rsaKeys, subnetCalculator, modulationLab,
  raidServer, ethernetSwitch, vsatTerminal, radioBridge, fiberOtdr, antennaArray,
  rectifier, bjtAmplifier, inclinedPlane, airTrack, linuxServer,
  motorPid, gasPiston, youngSlits, kinetics, daniellCell, enzymeKinetics, mendelCross, geneticDrift, stagedRocket, carbonDating,
  gripperArm, linuxRouter,
  oscilloscope, functionGenerator, digitalMultimeter, labPsu, lcrMeter,
  piedACoulisse, micrometreBench, balancePrecision, thermometres, phMetre, conductimetre,
  bancOptique, goniometreReseau, michelsonBench,
  spectrophotometre, viscosimetre, calorimetre,
  ressort, chuteLibre, penduleTorsion,
  pontWheatstone, helmholtz, transformateur,
  dosageRedox, polarimetre, ccm,
  microscope, electrophorese, croissance,
  fileAttente, codageCanal, machineTuring,
  paroiThermique, poutreBeton, ensoleillement,
  stratigraphie, photogrammetrie, tessonPoterie,
  rentreeAtmospherique, couvertureSatellite, constellationWalker,
  bras6Axes, bras6Inverse, lidar2D,
  circuitKirchhoff, champElectrique, equilibreChimique,
  sortingBench, cacheBench, tcpBench, firewallBench, hashBench, classicCipher, trussBench, bucklingBench, diffDrive,
];

export const inLab = (lab: LabId): Spec[] => CATALOG.filter((s) => s.lab === lab);

export function build(key: string): Equipment {
  const spec = CATALOG.find((s) => s.key === key);
  if (!spec) throw new Error(`équipement inconnu : ${key}`);
  return createEquipment(spec);
}
