import type { LabId } from "../labs/kit";
import { DEFAULT_BACKDROP, type Backdrop } from "../three/backdrop";

export interface EquipmentInfo {
  id: string;
  name: string;
  key: string;
  lab: LabId;
}

export interface Perf {
  fps: number;
  inferMs: number;
  inferMax: number;
  latencyMs: number;
  latencyKind: string;
  delegate: "GPU" | "CPU";
  camera: string;
  hands: string;
  zone: string;
}

/** État du laboratoire vu par l'interface : un instantané immuable, remplacé à chaque changement. */
export interface LabState {
  /** ready : caméra non demandée · loading : modèle ou caméra en cours · running : mains suivies · mouse : souris seule · error */
  phase: "ready" | "loading" | "running" | "mouse" | "error";
  message: string;
  secure: boolean;
  toast: { text: string; error: boolean } | null;
  equipment: EquipmentInfo[];
  activeId: string | null;
  panelFor: string | null;
  calib: { active: boolean; step: 1 | 2; custom: boolean };
  perf: Perf | null;
  hint: { text: string; x: number; y: number } | null;
  backdrop: Backdrop;
}

export const INITIAL: LabState = {
  phase: "ready",
  message: "",
  secure: true,
  toast: null,
  equipment: [],
  activeId: null,
  panelFor: null,
  calib: { active: false, step: 1, custom: false },
  perf: null,
  hint: null,
  backdrop: DEFAULT_BACKDROP,
};

/** Petite boîte à état compatible avec useSyncExternalStore. */
export class Store {
  private state: LabState = INITIAL;
  private readonly subs = new Set<() => void>();
  get = (): LabState => this.state;
  subscribe = (fn: () => void): (() => void) => {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  };
  set(patch: Partial<LabState>): void {
    this.state = { ...this.state, ...patch };
    for (const f of [...this.subs]) f();
  }
}
