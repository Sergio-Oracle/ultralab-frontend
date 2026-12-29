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

type ParamObserver = (key: string, id: string, value: number, remote: boolean) => void;
const observers = new Set<ParamObserver>();
let remoteDepth = 0;
/** Exécute un réglage venu d'ailleurs (enseignant, projection) : les observateurs savent qu'il n'est pas de la main de l'étudiant. */
export function asRemote<T>(fn: () => T): T {
  remoteDepth++;
  try {
    return fn();
  } finally {
    remoteDepth--;
  }
}
/** Observe tous les changements de réglage de tous les équipements (journal d'actions d'un devoir). Renvoie la désinscription. */
export function observeParams(fn: ParamObserver): () => void {
  observers.add(fn);
  return () => void observers.delete(fn);
}

/** Une mesure affichée en direct. `warn` : à signaler (limite atteinte, panne…). */
export interface Reading {
  label: string;
  value: string;
  warn?: boolean;
}

/**
 * Une pièce que l'on saisit pour de vrai : le robinet de la burette, la masse du pendule, le cavalier d'un banc d'optique.
 * La saisir et la glisser (souris ou pincement) règle le paramètre lié, comme on tourne ou on pousse la pièce réelle.
 */
export interface HandleSpec {
  id: string;
  /** Nom de la pièce, affiché au survol. */
  label: string;
  /** Formes qui composent la pièce (repère du contenu de l'équipement). */
  parts: THREE.Object3D[];
  param: string;
  /** Positions de la pièce pour deux valeurs du paramètre (par défaut min puis max) : donnent le sens et la course du glissé. Repère du contenu. */
  track: (v: Values) => [THREE.Vector3, THREE.Vector3];
  /** Course du glissé à l'écran pour parcourir tout l'intervalle, en demi-hauteurs d'écran (1 = la moitié de l'écran). Par défaut : la longueur de `track`. */
  reach?: number;
  /** Valeurs du paramètre aux deux extrémités de `track`. */
  ends?: [number, number];
  /** Valeur de départ du glissé, si elle diffère du paramètre (le pendule en mouvement, par exemple). */
  grabValue?: () => number | null;
  /** Début et fin de la saisie (figer le mouvement pendant qu'on tient la pièce). */
  hold?: (on: boolean) => void;
  /**
   * Pièce à bouton (interrupteur, touche, bascule) : un appui suffit, sans glissé. Reçoit les valeurs courantes
   * et renvoie la nouvelle valeur du paramètre (ou null pour ne rien changer).
   */
  press?: (v: Values) => number | null;
}

export interface Equipment extends SceneObject {
  readonly lab: LabId;
  readonly key: string;
  readonly blurb: string;
  /** Ce que l'étudiant peut chercher à observer ou à réussir. */
  readonly experiment: string;
  readonly params: readonly ParamSpec[];
  /** Pièces saisissables à la main ou à la souris. */
  readonly handles: readonly HandleSpec[];
  /** Groupe qui porte le contenu : sert à passer des repères du modèle au repère de la scène. */
  readonly content: THREE.Object3D;
  getParam(id: string): number;
  /** Valeur bornée et arrondie au pas ; renvoie la valeur retenue. */
  setParam(id: string, value: number): number;
  readout(): Reading[];
}

export const isEquipment = (o: unknown): o is Equipment => typeof (o as Equipment).getParam === "function" && "lab" in (o as object);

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
  /** Verre : transparent, très lisse, il reflète l'environnement. Ne cache pas ce qu'il contient. */
  glass(opacity?: number, tint?: number): THREE.MeshPhysicalMaterial;
  /** Liquide : un peu plus opaque que le verre, légèrement brillant. */
  liquid(color: number, opacity?: number): THREE.MeshPhysicalMaterial;
  /** Métal poli (acier, laiton, aluminium) : ne se voit bien qu'avec un environnement à refléter. */
  metal(color: number, rough?: number): THREE.MeshStandardMaterial;
  /** Plastique ou peinture mate / satinée. */
  plastic(color: number, rough?: number): THREE.MeshStandardMaterial;
  /** Texture dessinée (graduations, écran…) ; libérée avec l'équipement. */
  canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture;
}

export interface Behaviour {
  /** Les paramètres ont changé : met la forme à jour. Appelé une fois à la création. */
  apply(v: Values): void;
  /** Animation (dt en secondes). */
  tick?(dt: number, v: Values): void;
  readout(v: Values): Reading[];
  /** Pièces que l'on peut saisir (voir HandleSpec). */
  handles?: HandleSpec[];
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
    label(text, height, color = "#12202b") {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 128;
      const g = canvas.getContext("2d")!;
      g.font = "600 64px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = 12;
      g.strokeStyle = "rgba(255,255,255,0.92)"; // liseré clair : lisible sur la faïence comme sur un écran sombre
      g.strokeText(text, 256, 64, 500);
      g.fillStyle = color;
      g.fillText(text, 256, 64, 500);
      const tex = track(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false })));
      sprite.scale.set(height * 4, height, 1);
      sprite.renderOrder = 5;
      return sprite;
    },
    glass: (opacity = 0.2, tint = 0xdff1f7) =>
      track(new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.5, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide })),
    liquid: (color, opacity = 0.78) =>
      track(new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.08, metalness: 0, clearcoat: 0.6, envMapIntensity: 1.2, depthWrite: false })),
    metal: (color, rough = 0.3) => track(new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough })),
    plastic: (color, rough = 0.45) => track(new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: rough })),
    canvas(w, h, draw) {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      draw(c.getContext("2d")!);
      const t = track(new THREE.CanvasTexture(c));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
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
  // La matière d'une pièce saisissable est copiée : la mettre en évidence au survol ne doit pas colorer le reste du montage.
  for (const h of behaviour.handles ?? []) {
    for (const part of h.parts) {
      part.traverse((n) => {
        const m = n as THREE.Mesh;
        if (!m.isMesh || Array.isArray(m.material)) return;
        const c = track((m.material as THREE.Material).clone());
        m.material = c;
      });
    }
  }

  const values: Values = Object.fromEntries(spec.params.map((p) => [p.id, p.value]));
  const k = (spec.fit ?? 2.4) / Math.max(...spec.size);
  const c = spec.center ?? [0, 0, 0];
  content.scale.setScalar(k);
  content.position.set(-c[0] * k, -c[1] * k, -c[2] * k);
  const frame = makeFrame(spec.size[0] * k, spec.size[1] * k, spec.size[2] * k, true); // le cadre n'apparaît qu'au survol ou à la saisie
  const root = new THREE.Group();
  root.add(content, frame.line);
  behaviour.apply(values);

  return {
    id: nextId(spec.key),
    name: spec.name,
    root,
    spins: false,
    rests: true,
    orbitable: true,
    lab: spec.lab,
    key: spec.key,
    blurb: spec.blurb,
    experiment: spec.experiment,
    params: spec.params,
    handles: behaviour.handles ?? [],
    content,
    getParam: (id) => values[id],
    setParam(id, value) {
      const p = spec.params.find((q) => q.id === id);
      if (!p || !Number.isFinite(value)) return values[id];
      const v = Math.min(p.max, Math.max(p.min, Math.round(value / p.step) * p.step));
      const clean = Number(v.toFixed(6));
      if (clean !== values[id]) {
        values[id] = clean;
        behaviour.apply(values);
        observers.forEach((f) => f(spec.key, id, clean, remoteDepth > 0));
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
