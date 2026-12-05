import * as THREE from "three";
import { makeFrame, nextId } from "../objects/frame";
import type { SceneObject } from "../objects/types";

export type LabId = "robotique" | "physique" | "spatial" | "chimie" | "biologie" | "archeologie" | "informatique" | "telecoms" | "reseaux" | "cybersecurite" | "batiment";

export const LABS: readonly { id: LabId; name: string; blurb: string }[] = [
  { id: "robotique", name: "Robotique", blurb: "Bras articulés, cinématique" },
  { id: "physique", name: "Physique", blurb: "Mécanique, électricité, optique" },
  { id: "spatial", name: "Spatial", blurb: "Orbites, propulsion" },
  { id: "chimie", name: "Chimie", blurb: "Molécules, géométrie" },
  { id: "biologie", name: "Biologie", blurb: "ADN, génétique" },
  { id: "archeologie", name: "Archéologie", blurb: "Objets, mesures" },
  { id: "informatique", name: "Informatique", blurb: "Logique, binaire" },
  { id: "telecoms", name: "Télécoms", blurb: "Liaisons radio" },
  { id: "reseaux", name: "Réseaux", blurb: "Routage, pannes" },
  { id: "cybersecurite", name: "Cybersécurité", blurb: "Mots de passe, chiffrement" },
  { id: "batiment", name: "Bâtiment", blurb: "Structures, résistance" },
];

/** Un paramètre réglable de l'expérience. Avec `options`, la valeur est l'indice dans la liste. */
export interface ParamSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: string;
  options?: readonly string[];
}

export type Values = Record<string, number>;

/** Une mesure affichée en direct. `warn` : à signaler (limite atteinte, panne…). */
export interface Reading {
  label: string;
  value: string;
  warn?: boolean;
}

export interface Equipment extends SceneObject {
  readonly lab: LabId;
  readonly key: string;
  readonly blurb: string;
  /** Ce que l'étudiant peut chercher à observer ou à réussir. */
  readonly experiment: string;
  readonly params: readonly ParamSpec[];
  getParam(id: string): number;
  /** Valeur bornée et arrondie au pas ; renvoie la valeur retenue. */
  setParam(id: string, value: number): number;
  readout(): Reading[];
}

/** Outils donnés à chaque constructeur d'équipement. */
export interface BuildCtx {
  /** Les formes sont ajoutées ici (unités du modèle : mètres, cm, Å… au choix de l'équipement). */
  group: THREE.Group;
  /** Enregistre une ressource à libérer à la fermeture. */
  track<T extends { dispose(): void }>(x: T): T;
  /** Étiquette de texte (toujours face à la caméra), `height` en unités du modèle. */
  label(text: string, height: number, color?: string): THREE.Sprite;
  /** Matière opaque simple. */
  mat(color: number, opts?: { emissive?: number; opacity?: number; metal?: number; rough?: number; double?: boolean }): THREE.MeshStandardMaterial;
}

export interface Behaviour {
  /** Les paramètres ont changé : met la forme à jour. Appelé une fois à la création. */
  apply(v: Values): void;
  /** Animation (dt en secondes). */
  tick?(dt: number, v: Values): void;
  readout(v: Values): Reading[];
}

export interface Spec {
  key: string;
  name: string;
  lab: LabId;
  blurb: string;
  experiment: string;
  /** Encombrement maximal du contenu (unités du modèle) et son centre, pour le cadre et la mise à l'échelle. */
  size: [number, number, number];
  center?: [number, number, number];
  /** Taille finale du plus grand côté dans la scène. */
  fit?: number;
  params: ParamSpec[];
  build(ctx: BuildCtx): Behaviour;
}

/** Retire et libère la géométrie des enfants d'un groupe (les matières, partagées, restent à l'équipement). */
export function clearGroup(g: THREE.Object3D): void {
  for (const c of [...g.children]) {
    clearGroup(c);
    if (!c.userData.shared) (c as THREE.Mesh).geometry?.dispose(); // une géométrie partagée est libérée par l'équipement
    g.remove(c);
  }
}

/** Marque une forme dont la géométrie est partagée : `clearGroup` ne la libère pas. */
export const shared = <T extends THREE.Object3D>(o: T): T => ((o.userData.shared = true), o);

/** Cylindre de rayon r entre deux points. */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material, mesh?: THREE.Mesh): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(dir.length(), 1e-6);
  const m = mesh ?? new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

export const COLORS = { teal: 0x17b3a3, amber: 0xf0b24a, slate: 0x8aa4b8, dark: 0x203442, white: 0xe6f1f8, blue: 0x4da3ff, green: 0x6ccf6c, red: 0xe5604d } as const;

export function createEquipment(spec: Spec): Equipment {
  const geometries: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => (geometries.push(x), x);
  const content = new THREE.Group();
  const ctx: BuildCtx = {
    group: content,
    track,
    label(text, height, color = "#e6f1f8") {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 128;
      const g = canvas.getContext("2d")!;
      g.font = "600 64px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = color;
      g.fillText(text, 256, 64, 500);
      const tex = track(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })));
      sprite.scale.set(height * 4, height, 1);
      sprite.renderOrder = 5;
      return sprite;
    },
    mat: (color, o = {}) =>
      track(
        new THREE.MeshStandardMaterial({
          color,
          emissive: o.emissive ?? 0x000000,
          metalness: o.metal ?? 0.25,
          roughness: o.rough ?? 0.55,
          transparent: o.opacity !== undefined && o.opacity < 1,
          opacity: o.opacity ?? 1,
          side: o.double ? THREE.DoubleSide : THREE.FrontSide,
        }),
      ),
  };
  const behaviour = spec.build(ctx);

  const values: Values = Object.fromEntries(spec.params.map((p) => [p.id, p.value]));
  const k = (spec.fit ?? 2.4) / Math.max(...spec.size);
  const c = spec.center ?? [0, 0, 0];
  content.scale.setScalar(k);
  content.position.set(-c[0] * k, -c[1] * k, -c[2] * k);
  const frame = makeFrame(spec.size[0] * k, spec.size[1] * k, spec.size[2] * k);
  const root = new THREE.Group();
  root.add(content, frame.line);
  behaviour.apply(values);

  return {
    id: nextId(spec.key),
    name: spec.name,
    root,
    spins: false,
    orbitable: true,
    annotatable: true,
    lab: spec.lab,
    key: spec.key,
    blurb: spec.blurb,
    experiment: spec.experiment,
    params: spec.params,
    getParam: (id) => values[id],
    setParam(id, value) {
      const p = spec.params.find((q) => q.id === id);
      if (!p || !Number.isFinite(value)) return values[id];
      const v = Math.min(p.max, Math.max(p.min, Math.round(value / p.step) * p.step));
      const clean = Number(v.toFixed(6));
      if (clean !== values[id]) {
        values[id] = clean;
        behaviour.apply(values);
      }
      return clean;
    },
    readout: () => behaviour.readout(values),
    setState: frame.setState,
    update: (dt) => behaviour.tick?.(dt, values),
    dispose: () => {
      clearGroup(content);
      frame.dispose();
      for (const g of geometries) g.dispose();
    },
  };
}
