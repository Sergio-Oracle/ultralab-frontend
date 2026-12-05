/** Bras robotique à 3 articulations : rotation de la base (lacet), épaule et coude (tangage). Longueurs en mètres. */
export interface ArmGeometry {
  base: number; // hauteur de l'épaule au-dessus du sol
  upper: number;
  fore: number;
}
export const ARM: ArmGeometry = { base: 0.4, upper: 1.0, fore: 0.9 };

export interface ArmPose {
  yaw: number; // radians
  shoulder: number; // radians, 0 = horizontal, + = vers le haut
  elbow: number; // radians relatifs au bras, 0 = aligné
}

export interface ArmState {
  elbowPos: { x: number; y: number; z: number };
  tip: { x: number; y: number; z: number };
  reach: number; // distance horizontale de la pince à l'axe
  belowFloor: boolean;
}

/** Modèle géométrique direct : position du coude et de la pince pour des angles donnés. Repère : y vers le haut. */
export function forwardKinematics(p: ArmPose, g: ArmGeometry = ARM): ArmState {
  const r1 = g.upper * Math.cos(p.shoulder);
  const z1 = g.base + g.upper * Math.sin(p.shoulder);
  const a2 = p.shoulder + p.elbow;
  const r2 = r1 + g.fore * Math.cos(a2);
  const z2 = z1 + g.fore * Math.sin(a2);
  const at = (r: number, h: number) => ({ x: r * Math.cos(p.yaw), y: h, z: -r * Math.sin(p.yaw) });
  return { elbowPos: at(r1, z1), tip: at(r2, z2), reach: r2, belowFloor: z2 < 0 || z1 < 0 };
}

export const deg = (d: number) => (d * Math.PI) / 180;
