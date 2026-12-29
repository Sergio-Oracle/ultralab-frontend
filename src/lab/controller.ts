import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { build, CATALOG } from "../labs/catalog";
import { isEquipment, type Equipment } from "../labs/kit";
import { GestureEngine, type HandFrame } from "../gesture-engine";
import { Stage } from "../three/stage";
import { loadBackdrop, saveBackdrop, type Backdrop } from "../three/backdrop";
import { CalibrationFlow } from "./calibration";
import { Store, type Perf } from "./store";

/** Positions de départ des équipements posés (le panneau de commande 3D occupe la droite de l'écran). */
const SLOTS = [-1.4, -3.6, 0.6];
const FIST_HOLD_MS = 600;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

/** Moyenne glissante simple pour des mesures lisibles. */
class Avg {
  private v: number[] = [];
  constructor(private n = 30) {}
  push(x: number) {
    this.v.push(x);
    if (this.v.length > this.n) this.v.shift();
  }
  get mean() {
    return this.v.length ? this.v.reduce((a, b) => a + b, 0) / this.v.length : 0;
  }
  get max() {
    return this.v.length ? Math.max(...this.v) : 0;
  }
}

/**
 * Tout ce qui n'est pas de l'affichage : la scène 3D, le moteur de gestes, la caméra et le matériel posé.
 * L'interface (React) lit `store` et appelle les méthodes ; elle ne touche jamais à la scène directement.
 */
export class LabController {
  readonly store = new Store();
  readonly stage: Stage;
  readonly engine = new GestureEngine();
  private readonly canvas = document.createElement("canvas");
  private readonly calibration: CalibrationFlow;
  private video: HTMLVideoElement | null = null;
  private overlay: HTMLCanvasElement | null = null;
  private raf = 0;
  private toastTimer = 0;
  private perfTimer = 0;
  private stream: MediaStream | null = null;
  private landmarker: HandLandmarker | null = null;
  private disposed = false;
  private frameHandle = 0;
  private readonly fistTimers = new Map<string, number>();
  private readonly inferMs = new Avg();
  private readonly e2eMs = new Avg();
  private frames = 0;
  private fps = 0;
  private fpsT = performance.now();
  private lastHands = "aucune";
  private latencyKind = "estimée";
  private pendingCapture: number | null = null;
  private debugFreeze = false;
  private usedDelegate: "GPU" | "CPU" = "GPU";
  private camInfo = "—";
  private active: Equipment | null = null;
  private readonly keydown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && this.calibration.active) this.calibration.cancel("Calibration annulée.");
  };

  constructor(host: HTMLElement) {
    this.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none";
    host.append(this.canvas);
    this.stage = new Stage(this.canvas);
    if (new URLSearchParams(location.search).get("salle") !== "0") {
      const saved = loadBackdrop();
      if (saved.kind !== "salle" || saved.room !== "auto") this.stage.setBackdrop(saved);
      this.store.set({ backdrop: saved });
    }
    this.stage.events = {
      onChange: () => this.syncEquipment(),
      onHint: (hint) => this.store.set({ hint }),
    };
    this.calibration = new CalibrationFlow(this.engine, {
      say: (t, e, ms) => this.say(t, e, ms),
      clear: () => this.say(null),
      changed: () => this.syncCalibration(),
    });
    this.store.set({ secure: window.isSecureContext });
    this.syncCalibration();
    addEventListener("keydown", this.keydown);
    const loop = () => {
      this.stage.render();
      if (this.pendingCapture !== null) {
        this.e2eMs.push(performance.now() - this.pendingCapture);
        this.pendingCapture = null;
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    this.perfTimer = window.setInterval(() => this.publishPerf(), 1000);

    // Accès de test (?debug=1) : injecte des mains synthétiques dans le vrai moteur et la vraie scène, sans caméra réelle.
    if (new URLSearchParams(location.search).get("debug") === "1") {
      (window as unknown as { __ultralab: unknown }).__ultralab = {
        stage: this.stage,
        engine: this.engine,
        controller: this,
        feed: (hands: HandFrame[], t: number) => this.handle(hands, t, 16 / 9),
        freeze: (on: boolean) => (this.debugFreeze = on),
      };
    }

    // Lien profond depuis l'accueil : /lab?poser=<clé de l'équipement>
    const wanted = new URLSearchParams(location.search).get("poser");
    if (wanted && CATALOG.some((s) => s.key === wanted)) this.pose(wanted);
  }

  // ---- messages -----------------------------------------------------------------------------

  /** Message court ; `ms` = 0 : reste jusqu'au prochain. `null` l'efface. */
  say(text: string | null, error = false, ms = 5000): void {
    window.clearTimeout(this.toastTimer);
    this.store.set({ toast: text ? { text, error } : null });
    if (text && ms > 0) this.toastTimer = window.setTimeout(() => this.store.set({ toast: null }), ms);
  }

  // ---- matériel -----------------------------------------------------------------------------

  private equipment(): Equipment[] {
    return this.stage.list().filter(isEquipment);
  }

  /** Tout le matériel posé sur la paillasse (salle partagée : trouver l'instrument visé). */
  allEquipment(): Equipment[] {
    return this.equipment();
  }

  private syncEquipment(): void {
    const eqs = this.equipment();
    if (this.active && !eqs.includes(this.active)) this.active = eqs.at(-1) ?? null;
    if (!this.active) this.active = eqs.at(-1) ?? null;
    if (this.active) this.stage.hintLab(this.active.lab);
    this.store.set({
      equipment: eqs.map((e) => ({ id: e.id, name: e.name, key: e.key, lab: e.lab })),
      activeId: this.active?.id ?? null,
      panelFor: this.stage.panelFor?.id ?? null,
    });
    if (!eqs.length && this.stage.panelFor) this.stage.setPanel(null);
  }

  pose(key: string): void {
    let eq: Equipment;
    try {
      eq = build(key);
    } catch (e) {
      this.say(`Impossible de créer cet équipement : ${(e as Error).message}`, true);
      return;
    }
    this.stage.hintLab(eq.lab);
    this.stage.add(eq, this.stage.narrow ? 0 : SLOTS[this.equipment().length % SLOTS.length]);
    this.active = eq;
    this.showPanel(eq);
    this.say(`${eq.name} posé sur la paillasse. Saisis ses pièces (robinet, masse, cavalier…) ou règle-le avec le panneau 3D.`, false, 7000);
    this.syncEquipment();
  }

  showPanel(eq: Equipment): void {
    this.stage.setPanel(eq, {
      onRemove: () => this.remove(eq.id),
      onClose: () => {
        this.stage.setPanel(null);
        this.syncEquipment();
      },
    });
    this.syncEquipment();
  }

  select(id: string): void {
    const eq = this.equipment().find((e) => e.id === id);
    if (!eq) return;
    this.active = eq;
    this.showPanel(eq);
  }

  remove(id: string): void {
    this.stage.remove(id);
    this.syncEquipment();
  }

  clearAll(): void {
    this.stage.clear();
    this.syncEquipment();
  }

  /** Les valeurs de l'équipement actif, pour les réglages accessibles au clavier. */
  activeEquipment(): Equipment | null {
    return this.active;
  }

  /** Change le fond du laboratoire (et s'en souvient sur ce poste). */
  setBackdrop(b: Backdrop): void {
    this.stage.setBackdrop(b);
    saveBackdrop(b);
    this.store.set({ backdrop: b });
  }

  // ---- calibration --------------------------------------------------------------------------

  toggleCalibration(): void {
    this.calibration.toggle();
  }
  resetCalibration(): void {
    this.calibration.reset();
  }
  private syncCalibration(): void {
    this.store.set({ calib: { active: this.calibration.active, step: this.calibration.step, custom: this.calibration.custom } });
  }

  // ---- caméra et gestes ---------------------------------------------------------------------

  attachCamera(video: HTMLVideoElement | null, overlay: HTMLCanvasElement | null): void {
    this.video = video;
    this.overlay = overlay;
  }

  /** Continuer sans caméra : tout reste utilisable à la souris. */
  useMouse(): void {
    this.store.set({ phase: "mouse", message: "" });
  }

  async startCamera(): Promise<void> {
    const q = new URLSearchParams(location.search);
    const RES = { "360": [640, 360], "480": [640, 480], "720": [1280, 720] } as const;
    const [reqW, reqH] = RES[(q.get("res") ?? "720") as keyof typeof RES] ?? RES["720"];
    const wantDelegate = q.get("delegate") === "cpu" ? "CPU" : "GPU";
    this.usedDelegate = wantDelegate;
    try {
      this.store.set({ phase: "loading", message: "Chargement du suivi des mains…" });
      const fileset = await FilesetResolver.forVisionTasks("/wasm");
      const make = (delegate: "GPU" | "CPU") =>
        HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.6,
        });
      try {
        this.landmarker = await make(wantDelegate);
      } catch {
        this.usedDelegate = "CPU"; // repli signalé dans le diagnostic
        this.landmarker = await make("CPU");
      }
      if (this.disposed) return;
      this.store.set({ message: "Accès à la caméra…" });
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: reqW }, height: { ideal: reqH }, frameRate: { ideal: 30 } },
        audio: false,
      });
      const video = this.video;
      if (!video || this.disposed) {
        this.stopStream();
        return;
      }
      video.srcObject = this.stream;
      await video.play();
      this.camInfo = `${video.videoWidth}×${video.videoHeight}`;
      if (this.overlay) {
        this.overlay.width = video.videoWidth;
        this.overlay.height = video.videoHeight;
      }
      this.store.set({ phase: "running", message: "" });
      this.scheduleFrame();
    } catch (err) {
      const e = err as Error;
      this.stopStream();
      this.store.set({ phase: "error", message: this.explain(e) });
    }
  }

  private explain(e: Error): string {
    if (e.name === "NotAllowedError") return "L'accès à la caméra a été refusé. Autorise-le dans la barre d'adresse du navigateur, ou continue à la souris.";
    if (e.name === "NotFoundError") return "Aucune caméra détectée. Tu peux continuer à la souris.";
    return `${e.name} — ${e.message}`;
  }

  private stopStream(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  private scheduleFrame(): void {
    const video = this.video;
    if (!video || this.disposed) return;
    const onFrame: VideoFrameRequestCallback = (now, meta) => {
      if (this.disposed || !this.landmarker) return;
      const t0 = performance.now();
      const res = this.landmarker.detectForVideo(video, t0);
      const t1 = performance.now();
      const hands: HandFrame[] = res.landmarks.map((landmarks, i) => ({
        hand: res.handedness[i]?.[0]?.categoryName ?? `main${i}`,
        score: res.handedness[i]?.[0]?.score ?? 0,
        landmarks,
      }));
      this.drawHands(hands);
      if (!this.debugFreeze) this.handle(hands, t0, video.videoWidth / video.videoHeight);
      const t2 = performance.now();
      this.inferMs.push(t1 - t0);
      // captureTime : instant de capture réel de l'image par la caméra (Chrome). Sinon, repli sur le callback.
      const cap = (meta as VideoFrameCallbackMetadata & { captureTime?: number }).captureTime;
      this.pendingCapture = cap ?? now;
      this.latencyKind = cap !== undefined ? "capteur→rendu" : "estimée, hors capteur";
      this.frames++;
      if (t2 - this.fpsT >= 1000) {
        this.fps = (this.frames * 1000) / (t2 - this.fpsT);
        this.frames = 0;
        this.fpsT = t2;
      }
      this.frameHandle = video.requestVideoFrameCallback(onFrame);
    };
    this.frameHandle = video.requestVideoFrameCallback(onFrame);
  }

  private publishPerf(): void {
    if (this.store.get().phase !== "running") return;
    const perf: Perf = {
      fps: this.fps,
      inferMs: this.inferMs.mean,
      inferMax: this.inferMs.max,
      latencyMs: this.e2eMs.mean,
      latencyKind: this.latencyKind,
      delegate: this.usedDelegate,
      camera: this.camInfo,
      hands: this.lastHands,
      zone: this.calibration.describe(),
    };
    this.store.set({ perf });
  }

  private drawHands(hands: HandFrame[]): void {
    const o = this.overlay;
    if (!o) return;
    const ctx = o.getContext("2d")!;
    ctx.clearRect(0, 0, o.width, o.height);
    // zone de contrôle en pointillés
    const b = this.engine.getBox();
    ctx.save();
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = this.calibration.active ? "#e08a00" : "rgba(15, 123, 140, .8)";
    ctx.strokeRect(b.x0 * o.width, b.y0 * o.height, (b.x1 - b.x0) * o.width, (b.y1 - b.y0) * o.height);
    const p = this.calibration.firstCorner;
    if (p) {
      ctx.setLineDash([]);
      ctx.fillStyle = "#e08a00";
      ctx.beginPath();
      ctx.arc(p.x * o.width, p.y * o.height, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.lineWidth = 2;
    for (const h of hands) {
      ctx.strokeStyle = "#17b3a3";
      ctx.beginPath();
      for (const [a, c] of CONNECTIONS) {
        ctx.moveTo(h.landmarks[a].x * o.width, h.landmarks[a].y * o.height);
        ctx.lineTo(h.landmarks[c].x * o.width, h.landmarks[c].y * o.height);
      }
      ctx.stroke();
      ctx.fillStyle = "#fab40e";
      for (const i of [4, 8]) {
        ctx.beginPath();
        ctx.arc(h.landmarks[i].x * o.width, h.landmarks[i].y * o.height, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private handlePose(hand: string, pose: string): void {
    clearTimeout(this.fistTimers.get(hand));
    this.fistTimers.delete(hand);
    if (pose === "fist") {
      this.fistTimers.set(
        hand,
        window.setTimeout(() => {
          if (!this.stage.grabbed && !this.stage.twoHanded) this.stage.resetAll();
          this.fistTimers.delete(hand);
        }, FIST_HOLD_MS),
      );
    }
  }

  private handle(hands: HandFrame[], t: number, aspect: number): void {
    const stage = this.stage;
    for (const e of this.engine.update(hands, t, aspect)) {
      if (this.calibration.active) {
        // Pendant la calibration, les pincements servent à poser les coins : rien d'autre ne bouge dans la scène.
        // Seules les fins de geste passent, pour ne jamais laisser une saisie ou une rotation bloquée.
        if (e.type === "pinch.start") this.calibration.pinch(e.raw);
        if (!["hand.lost", "pinch.end", "point.end", "two.end"].includes(e.type)) continue;
      }
      if (e.type === "hand.lost") {
        stage.removeCursor(e.hand);
        clearTimeout(this.fistTimers.get(e.hand));
        this.fistTimers.delete(e.hand);
        continue;
      }
      if (e.type === "pose.change") {
        this.handlePose(e.hand, e.pose!);
        continue;
      }
      if (e.type === "swipe.left" || e.type === "swipe.right") continue; // plus de document à feuilleter
      if (e.type === "point.start" || e.type === "point.move" || e.type === "point.end") {
        // Index pointé : le curseur suit le bout du doigt ; posé sur un équipement, le déplacement du doigt le fait tourner.
        if (e.type === "point.end") {
          stage.orbitEnd(e.hand);
          continue;
        }
        stage.moveCursor(e.hand, e.x, e.y, false);
        if (e.type === "point.start") stage.orbitBegin(e.hand, e.x, e.y);
        else stage.orbitMove(e.hand, e.x, e.y);
        continue;
      }
      if (e.type === "two.start") {
        stage.beginTwoHand(e.x, e.y);
        continue;
      }
      if (e.type === "two.move") {
        stage.updateTwoHand(e.x, e.y, e.scale!, e.rotation!);
        continue;
      }
      if (e.type === "two.end") {
        stage.endTwoHand();
        continue;
      }
      stage.moveCursor(e.hand, e.x, e.y, e.type !== "pinch.end");
      if (e.type === "pinch.start") stage.tryGrab(e.hand, e.x, e.y);
      if (e.type === "pinch.end") stage.release(e.hand);
    }
    this.lastHands = this.engine.debug.length ? this.engine.debug.map((d) => `${d.hand} ${d.ratio.toFixed(2)} ${d.pose}`).join(" | ") : "aucune";
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.clearInterval(this.perfTimer);
    window.clearTimeout(this.toastTimer);
    removeEventListener("keydown", this.keydown);
    this.video?.cancelVideoFrameCallback?.(this.frameHandle);
    this.stopStream();
    this.landmarker?.close();
    this.landmarker = null;
    for (const t of this.fistTimers.values()) clearTimeout(t);
    this.stage.dispose();
    this.canvas.remove();
    delete (window as unknown as { __ultralab?: unknown }).__ultralab;
  }
}
