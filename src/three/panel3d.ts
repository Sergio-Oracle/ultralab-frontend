import * as THREE from "three";
import type { Equipment, ParamSpec } from "../labs/kit";

type Tab = "reglages" | "mesures" | "experience";
const TABS: { id: Tab; label: string }[] = [
  { id: "reglages", label: "Réglages" },
  { id: "mesures", label: "Mesures" },
  { id: "experience", label: "Expérience" },
];

/** Zone cliquable du panneau, en pixels du canevas (logiques, avant mise à l'échelle). */
interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "tab" | "slider" | "prev" | "next" | "close" | "remove" | "fold";
  tab?: Tab;
  param?: ParamSpec;
  /** Piste du curseur (x0..x1), pour convertir la position en valeur. */
  x0?: number;
  x1?: number;
}

const W = 520; // largeur logique
const SCALE = 2; // densité de la texture
const PAD = 22;
// Thème clair, comme le reste de l'interface : fond blanc, accents bleu marine et vert d'eau.
const C = { bg: "rgba(255,255,255,0.97)", edge: "#c9d8e5", text: "#14212c", dim: "#566677", teal: "#0f8f83", amber: "#0a5ea8", track: "#d6e2ec", hover: "#dbe9f5", warn: "#b26a00", title: "#003c6e", btn: "#eaf1f7", rule: "#e1e9f0", press: "#b9e0db" };
const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";

/** Coupe un texte en lignes de largeur maximale `max` (mesurée avec la police courante du contexte). */
function wrap(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

const fmt = (p: ParamSpec, v: number) => (p.options ? p.options[v] : `${Number(v.toFixed(3))}${p.unit ? ` ${p.unit}` : ""}`);

/**
 * Panneau de commande flottant, dans la scène 3D : onglets Réglages / Mesures / Expérience.
 * Il se vise comme tout le reste : par un rayon (souris) ou par le curseur de la main (pincement pour appuyer,
 * pincement maintenu et glissé sur une piste pour régler). Aucun élément HTML.
 */
export class Panel3D {
  readonly mesh: THREE.Mesh;
  private canvas = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private texSize = "";
  private regions: Region[] = [];
  private tab: Tab = "reglages";
  private folded = false;
  private hoverRegion: Region | null = null;
  private dragging: Region | null = null;
  private pressed: Region | null = null;
  private heightLogical = 0;
  private lastKey = "";
  private lastDraw = 0;
  /** Hauteur / largeur du panneau, pour que la scène le place et le dimensionne. */
  aspect = 1;
  onResize: () => void = () => {};

  constructor(
    readonly eq: Equipment,
    private readonly onRemove: () => void,
    private readonly onClose: () => void,
    experimentOpen = false,
  ) {
    if (experimentOpen) this.tab = "experience";
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, depthWrite: false }),
    );
    this.mesh.renderOrder = 20;
    this.mesh.userData.panel = this;
    this.redraw(true);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.tex.dispose();
  }

  // ---- interaction ---------------------------------------------------------------------------

  private regionAt(px: number, py: number): Region | null {
    for (const r of this.regions) if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r;
    return null;
  }

  /** Coordonnées canevas d'un point d'impact (uv du maillage). */
  private toPx(uv: THREE.Vector2): [number, number] {
    return [uv.x * W, (1 - uv.y) * this.heightLogical];
  }

  /** Survol : met en évidence la zone visée (null si le rayon ne touche pas le panneau). */
  hover(uv: THREE.Vector2 | null): void {
    const r = uv ? this.regionAt(...this.toPx(uv)) : null;
    if (r !== this.hoverRegion) {
      this.hoverRegion = r;
      this.redraw(true);
    }
  }

  /** Vrai si l'appui a touché une zone active. */
  press(uv: THREE.Vector2): boolean {
    const [px, py] = this.toPx(uv);
    const r = this.regionAt(px, py);
    if (!r) return false;
    this.pressed = r;
    if (r.kind === "slider") {
      this.dragging = r;
      this.setFromX(r, px);
    } else this.activate(r);
    this.redraw(true);
    return true;
  }

  /** Glissé sur une piste : suit le curseur même s'il sort un peu du panneau. */
  drag(uv: THREE.Vector2): void {
    if (!this.dragging) return;
    this.setFromX(this.dragging, this.toPx(uv)[0]);
    this.redraw(true);
  }

  release(): void {
    this.dragging = null;
    this.pressed = null;
    this.redraw(true);
  }

  get isDragging(): boolean {
    return this.dragging !== null;
  }

  private setFromX(r: Region, px: number): void {
    const p = r.param!;
    const t = Math.min(1, Math.max(0, (px - r.x0!) / (r.x1! - r.x0!)));
    this.eq.setParam(p.id, p.min + t * (p.max - p.min));
  }

  private activate(r: Region): void {
    if (r.kind === "tab") this.tab = r.tab!;
    else if (r.kind === "fold") this.folded = !this.folded;
    else if (r.kind === "close") this.onClose();
    else if (r.kind === "remove") this.onRemove();
    else if (r.kind === "prev" || r.kind === "next") {
      const p = r.param!;
      this.eq.setParam(p.id, this.eq.getParam(p.id) + (r.kind === "next" ? 1 : -1) * p.step);
    }
  }

  /** Replie ou déplie le panneau (réduit à son en-tête). */
  fold(on: boolean): void {
    this.folded = on;
    this.redraw(true);
  }

  /** Commandes de test et d'accessibilité : mêmes effets que le toucher. */
  select(tab: Tab): void {
    this.tab = tab;
    this.redraw(true);
  }
  get currentTab(): Tab {
    return this.tab;
  }
  /** Position (uv) du centre d'une zone, pour viser par programme (tests, démonstration). */
  uvOf(match: (r: Region) => boolean, frac = 0.5): THREE.Vector2 | null {
    const r = this.regions.find(match);
    if (!r) return null;
    const x = r.kind === "slider" ? r.x0! + (r.x1! - r.x0!) * frac : r.x + r.w / 2;
    return new THREE.Vector2(x / W, 1 - (r.y + r.h / 2) / this.heightLogical);
  }
  list(): readonly Region[] {
    return this.regions;
  }

  // ---- dessin -------------------------------------------------------------------------------

  /** Redessine si les mesures ont changé (au plus 8 fois par seconde) ou si `force`. */
  tick(): void {
    const now = performance.now();
    if (now - this.lastDraw < 125) return;
    this.redraw(false);
  }

  private redraw(force: boolean): void {
    const rows = this.tab === "mesures" ? this.eq.readout() : [];
    const key = this.tab === "mesures" ? rows.map((r) => `${r.label}=${r.value}${r.warn ? "!" : ""}`).join("|") : "";
    const sig = `${this.tab}|${this.folded}|${key}|${this.params().map((p) => this.eq.getParam(p.id)).join(",")}`;
    if (!force && sig === this.lastKey) return;
    this.lastKey = sig;
    this.lastDraw = performance.now();
    this.paint(rows);
  }

  private params(): readonly ParamSpec[] {
    return this.eq.params;
  }

  private paint(rows: ReturnType<Equipment["readout"]>): void {
    const c = this.canvas;
    // 1. mise en page sur un contexte provisoire pour connaître la hauteur
    const meas = document.createElement("canvas").getContext("2d")!;
    meas.font = `500 17px ${FONT}`;
    const regions: Region[] = [];
    type Draw = (g: CanvasRenderingContext2D) => void;
    const ops: Draw[] = [];
    let y = 0;
    const header = 56;
    y += header;
    regions.push({ x: W - 84, y: 12, w: 34, h: 32, kind: "fold" }, { x: W - 46, y: 12, w: 34, h: 32, kind: "close" });
    const tabH = 40;
    if (!this.folded) {
      const tw = (W - PAD * 2) / TABS.length;
      TABS.forEach((t, i) => regions.push({ x: PAD + i * tw, y, w: tw - 6, h: tabH, kind: "tab", tab: t.id }));
      y += tabH + 14;

      if (this.tab === "reglages") {
        for (const p of this.params()) {
          const top = y;
          const v = this.eq.getParam(p.id);
          if (p.options) {
            const prev: Region = { x: PAD, y: top + 24, w: 46, h: 40, kind: "prev", param: p };
            const next: Region = { x: W - PAD - 46, y: top + 24, w: 46, h: 40, kind: "next", param: p };
            regions.push(prev, next);
            ops.push((g) => {
              this.label(g, p.label, PAD, top + 16);
              this.button(g, prev, "‹", prev === this.hoverRegion);
              this.button(g, next, "›", next === this.hoverRegion);
              g.fillStyle = C.amber;
              g.font = `600 18px ${FONT}`;
              g.textAlign = "center";
              g.fillText(this.fit(g, p.options![v], W - PAD * 2 - 120), W / 2, top + 51);
            });
            y += 74;
          } else {
            const slider: Region = { x: PAD, y: top + 20, w: W - PAD * 2, h: 36, kind: "slider", param: p, x0: PAD + 10, x1: W - PAD - 10 };
            regions.push(slider);
            ops.push((g) => {
              this.label(g, p.label, PAD, top + 16);
              g.fillStyle = C.amber;
              g.font = `600 18px ${FONT}`;
              g.textAlign = "right";
              g.fillText(fmt(p, v), W - PAD, top + 16);
              const t = (v - p.min) / (p.max - p.min);
              const ty = top + 40;
              g.fillStyle = C.track;
              this.round(g, slider.x0!, ty - 4, slider.x1! - slider.x0!, 8, 4);
              g.fillStyle = C.teal;
              this.round(g, slider.x0!, ty - 4, (slider.x1! - slider.x0!) * t, 8, 4);
              const active = this.dragging === slider || this.hoverRegion === slider;
              g.fillStyle = active ? "#005daa" : "#003c6e";
              g.beginPath();
              g.arc(slider.x0! + (slider.x1! - slider.x0!) * t, ty, active ? 13 : 11, 0, Math.PI * 2);
              g.fill();
            });
            y += 66;
          }
        }
      } else if (this.tab === "mesures") {
        ops.push((g) => (g.font = `500 17px ${FONT}`));
        for (const r of rows) {
          const top = y;
          meas.font = `600 18px ${FONT}`;
          const lines = wrap(meas, r.value, W - PAD * 2);
          ops.push((g) => {
            g.textAlign = "left";
            g.font = `500 15px ${FONT}`;
            g.fillStyle = C.dim;
            g.fillText(this.fit(g, r.label, W - PAD * 2), PAD, top + 14);
            g.font = `600 18px ${FONT}`;
            g.fillStyle = r.warn ? C.warn : C.text;
            lines.forEach((l, i) => g.fillText(l, PAD, top + 38 + i * 23));
            g.fillStyle = C.rule;
            g.fillRect(PAD, top + 44 + (lines.length - 1) * 23 + 6, W - PAD * 2, 1);
          });
          y += 58 + (lines.length - 1) * 23;
        }
      } else {
        meas.font = `500 18px ${FONT}`;
        const lines = wrap(meas, this.eq.experiment, W - PAD * 2);
        const top = y;
        ops.push((g) => {
          g.fillStyle = C.amber;
          g.font = `600 17px ${FONT}`;
          g.textAlign = "left";
          g.fillText("Expérience à mener", PAD, top + 16);
          g.fillStyle = C.text;
          g.font = `500 18px ${FONT}`;
          lines.forEach((l, i) => g.fillText(l, PAD, top + 46 + i * 26));
        });
        y += 46 + lines.length * 26;
      }
      // pied : retirer l'équipement
      y += 8;
      const rm: Region = { x: W - PAD - 150, y, w: 150, h: 34, kind: "remove" };
      regions.push(rm);
      ops.push((g) => {
        this.button(g, rm, "Retirer", rm === this.hoverRegion, 16);
      });
      y += 34 + 16;
    } else y += 6;

    const H = Math.ceil(y);
    if (c.width !== W * SCALE || c.height !== H * SCALE) {
      c.width = W * SCALE;
      c.height = H * SCALE;
    }
    // Une texture GPU a une taille fixe : si le panneau change de hauteur, on en recrée une (sinon l'ancien contenu reste en fantôme).
    const size = `${c.width}x${c.height}`;
    if (size !== this.texSize) {
      if (this.texSize) {
        this.tex.dispose();
        this.tex = new THREE.CanvasTexture(c);
        this.tex.colorSpace = THREE.SRGBColorSpace;
        this.tex.anisotropy = 4;
        (this.mesh.material as THREE.MeshBasicMaterial).map = this.tex;
        (this.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
      }
      this.texSize = size;
    }
    this.heightLogical = H;
    this.regions = regions;
    const g = c.getContext("2d")!;
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = C.bg;
    this.round(g, 1, 1, W - 2, H - 2, 16);
    g.strokeStyle = C.edge;
    g.lineWidth = 2;
    this.strokeRound(g, 1, 1, W - 2, H - 2, 16);
    // en-tête
    g.fillStyle = C.title;
    g.font = `700 19px ${FONT}`;
    g.textAlign = "left";
    g.fillText(this.fit(g, this.eq.name, W - 150), PAD, 34);
    g.fillStyle = C.dim;
    g.font = `500 13px ${FONT}`;
    const f = regions.find((r) => r.kind === "fold")!;
    const cl = regions.find((r) => r.kind === "close")!;
    this.button(g, f, this.folded ? "▢" : "–", f === this.hoverRegion, 18);
    this.button(g, cl, "×", cl === this.hoverRegion, 22);
    if (!this.folded) {
      const tabs = regions.filter((r) => r.kind === "tab");
      for (const r of tabs) {
        const on = r.tab === this.tab;
        g.fillStyle = on ? C.teal : r === this.hoverRegion ? C.hover : C.btn;
        this.round(g, r.x, r.y, r.w, r.h, 8);
        g.fillStyle = on ? "#ffffff" : C.text;
        g.font = `600 16px ${FONT}`;
        g.textAlign = "center";
        g.fillText(TABS.find((t) => t.id === r.tab)!.label, r.x + r.w / 2, r.y + 26);
      }
    }
    g.textAlign = "left";
    for (const op of ops) op(g);
    this.tex.needsUpdate = true;
    const aspect = H / W;
    if (Math.abs(aspect - this.aspect) > 1e-6) {
      this.aspect = aspect;
      this.onResize();
    }
  }

  private label(g: CanvasRenderingContext2D, text: string, x: number, y: number): void {
    g.fillStyle = C.dim;
    g.font = `500 16px ${FONT}`;
    g.textAlign = "left";
    g.fillText(this.fit(g, text, W - PAD * 2 - 150), x, y);
  }

  /** Tronque avec « … » pour tenir dans `max` pixels. */
  private fit(g: CanvasRenderingContext2D, text: string, max: number): string {
    if (g.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 1 && g.measureText(`${t}…`).width > max) t = t.slice(0, -1);
    return `${t}…`;
  }

  private button(g: CanvasRenderingContext2D, r: Region, text: string, hover: boolean, size = 26): void {
    g.fillStyle = this.pressed === r ? C.press : hover ? C.hover : C.btn;
    this.round(g, r.x, r.y, r.w, r.h, 8);
    g.fillStyle = C.text;
    g.font = `600 ${size}px ${FONT}`;
    g.textAlign = "center";
    g.fillText(text, r.x + r.w / 2, r.y + r.h / 2 + size * 0.34);
  }

  private round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    g.beginPath();
    g.roundRect(x, y, Math.max(0, w), h, r);
    g.fill();
  }

  private strokeRound(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.stroke();
  }
}
