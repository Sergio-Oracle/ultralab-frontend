import type * as THREE from "three";

export type ObjectState = "idle" | "hover" | "active";

/**
 * Tout ce qui vit dans la scène : un équipement de laboratoire (ou, plus tard, tout autre objet 3D).
 * La scène sait saisir, déplacer, agrandir et faire tourner n'importe quel SceneObject ;
 * chaque type de contenu n'a qu'à fournir sa géométrie et son aspect.
 */
export interface SceneObject {
  readonly id: string;
  readonly name: string;
  readonly root: THREE.Object3D;
  /** Tourne doucement sur lui-même au repos, jusqu'à ce qu'on le touche (utile pour découvrir un modèle 3D). */
  readonly spins: boolean;
  /** Peut être pivoté dans tous les sens (index pointé, Maj + glisser). */
  readonly orbitable: boolean;
  /** Se pose sur la paillasse (équipement de laboratoire) au lieu de flotter. */
  readonly rests?: boolean;
  setState(state: ObjectState): void;
  /** Appelé à chaque image avec le temps écoulé (secondes) : animations propres à l'objet (équipement de labo). */
  update?(dt: number): void;
  dispose(): void;
}
