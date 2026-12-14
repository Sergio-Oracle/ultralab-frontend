import { Calibrator, DEFAULT_BOX, parseStoredBox, type ControlBox, type GestureEngine } from "../gesture-engine";

const STORAGE_KEY = "ultralab.controlBox.v1";
const OLD_KEY = "spatial-ai.controlBox.v1"; // ancien nom (avant UltraLab) : lu une fois pour ne pas perdre la calibration

const same = (a: ControlBox, b: ControlBox) => a.x0 === b.x0 && a.x1 === b.x1 && a.y0 === b.y0 && a.y1 === b.y1;

/** Stockage du navigateur : peut être absent ou refusé (navigation privée) sans que l'application en souffre. */
const store = {
  read: (): string | null => {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(OLD_KEY);
    } catch {
      return null;
    }
  },
  write: (box: ControlBox | null) => {
    try {
      if (box) localStorage.setItem(STORAGE_KEY, JSON.stringify(box));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* tant pis : la zone vaut pour cette session seulement */
    }
  },
};

export interface CalibrationHooks {
  say(text: string, error?: boolean, ms?: number): void;
  clear(): void;
  changed(): void;
}

/**
 * Calibration de la zone de contrôle : l'utilisateur pince aux deux extrémités de sa zone confortable.
 * Le résultat est mémorisé dans ce navigateur (jamais envoyé nulle part).
 */
export class CalibrationFlow {
  private readonly calibrator = new Calibrator();

  constructor(
    private readonly engine: GestureEngine,
    private readonly hooks: CalibrationHooks,
  ) {
    const saved = parseStoredBox(store.read());
    if (saved) engine.setBox(saved);
    else if (store.read() !== null) store.write(null); // valeur illisible ou piégée : on la jette
  }

  get active() {
    return this.calibrator.active;
  }
  get step(): 1 | 2 {
    return this.calibrator.step === 2 ? 2 : 1;
  }
  get firstCorner() {
    return this.calibrator.firstCorner;
  }
  get custom() {
    return !same(this.engine.getBox(), DEFAULT_BOX);
  }

  private instructions() {
    return this.calibrator.step === 1
      ? "Calibration 1/2 : pince au coin HAUT-GAUCHE de la zone où ta main est à l'aise (à ta portée, sans tendre le bras). Échap pour annuler."
      : "Calibration 2/2 : pince au coin BAS-DROIT de cette zone. Échap pour annuler.";
  }

  toggle(): void {
    if (this.calibrator.active) this.cancel("Calibration annulée.");
    else {
      this.calibrator.start();
      this.hooks.say(this.instructions(), false, 0);
      this.hooks.changed();
    }
  }

  cancel(text?: string): void {
    if (!this.calibrator.active) return;
    this.calibrator.cancel();
    if (text) this.hooks.say(text);
    else this.hooks.clear();
    this.hooks.changed();
  }

  reset(): void {
    if (this.calibrator.active) this.calibrator.cancel();
    this.engine.setBox({ ...DEFAULT_BOX });
    store.write(null);
    this.hooks.say("Zone de contrôle remise par défaut.");
    this.hooks.changed();
  }

  /** À appeler pour chaque pincement pendant la calibration. */
  pinch(raw: { x: number; y: number } | undefined): void {
    const r = this.calibrator.pinch(raw);
    if (r.kind === "first") this.hooks.say(this.instructions(), false, 0);
    else if (r.kind === "too-small") this.hooks.say("Zone trop petite : recommence en pinçant deux coins bien écartés (haut-gauche puis bas-droite).", true, 0);
    else if (r.kind === "done") {
      this.engine.setBox(r.box);
      store.write(r.box);
      this.hooks.say("Zone de contrôle enregistrée dans ce navigateur. Les bords de la zone atteignent maintenant les bords de l'écran.");
    }
    this.hooks.changed();
  }

  describe(): string {
    const b = this.engine.getBox();
    const pct = (v: number) => `${Math.round(v * 100)}`;
    const where = `x ${pct(b.x0)}–${pct(b.x1)} %, y ${pct(b.y0)}–${pct(b.y1)} %`;
    if (this.calibrator.active) return `calibration ${this.calibrator.step}/2`;
    return same(b, DEFAULT_BOX) ? `par défaut (${where})` : `calibrée (${where})`;
  }
}
