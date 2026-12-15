import * as THREE from "three";
import type { BuildCtx, HandleSpec, LabId, ParamSpec, Reading, Spec, Values } from "./kit";
import { at, block, display, knob, roundedBox, setKnob } from "./parts";

/**
 * Gabarit d'instrument de paillasse : un grand écran qui montre le phénomène (courbes, schémas, animations),
 * un pupitre avec un bouton rotatif par réglage numérique, un poussoir par choix et par action, et, si besoin,
 * une pièce 3D réaliste à côté. Chaque équipement fournit son état, son dessin et ses mesures.
 */
export interface BenchDef<S> {
  key: string;
  name: string;
  lab: LabId;
  blurb: string;
  experiment: string;
  params: ParamSpec[];
  /** Noms courts des commandes sous le pupitre (par défaut : début du libellé). */
  short?: Record<string, string>;
  /** Fond de l'écran (par défaut un écran sombre). */
  bg?: string;
  init(): S;
  /** Les réglages ont changé. `go` : une action vient d'être déclenchée (paramètre `go`). */
  update(s: S, v: Values, go: boolean): void;
  /** Animation. Renvoie vrai si l'écran doit être redessiné. */
  step?(s: S, dt: number, v: Values): boolean;
  draw(s: S, g: CanvasRenderingContext2D, W: number, H: number, v: Values): void;
  readout(s: S, v: Values): Reading[];
  /** Pièce 3D à droite du pupitre (moteur, piston, fentes…). */
  prop?(ctx: BuildCtx, group: THREE.Group, s: S): { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void; handles?: HandleSpec[] };
  /** Libération (moteurs externes, écouteurs). */
  dispose?(s: S): void;
}

/** Origine de la maquette 3D (dessus du socle) dans le repère de l'équipement. */
export const PROP_ORIGIN = { x: 5.1, y: 0.3, z: 0.3 };
/** Point de la maquette (repère local) → repère de l'équipement : pour les pièces saisissables. */
export const P = (x: number, y: number, z = 0) => new THREE.Vector3(x + PROP_ORIGIN.x, y + PROP_ORIGIN.y, z + PROP_ORIGIN.z);

export function bench<S>(d: BenchDef<S>): Spec {
  return {
    key: d.key,
    name: d.name,
    lab: d.lab,
    blurb: d.blurb,
    experiment: d.experiment,
    size: [11.4, 5.4, 3.2],
    center: [1.65, 2.3, 0.3],
    fit: 7.4,
    params: d.params,
    build(ctx: BuildCtx) {
      const { group, label, track } = ctx;
      const grey = ctx.plastic(0xd9dee2, 0.45);
      const dark = ctx.plastic(0x2a3138, 0.5);
      // écran sur pied
      group.add(at(roundedBox(ctx, 6.2, 3.6, 0.3, 0.1, ctx.plastic(0x3a444c, 0.5)), -0.6, 3.1, -0.2), at(block(ctx, 0.6, 0.5, 0.3, dark), -0.6, 1.1, -0.25));
      const scr = display(ctx, 5.8, 3.2, 1000, d.bg ?? "#0e1a24");
      group.add(at(scr.mesh, -0.6, 3.1, -0.04));
      // pupitre
      group.add(at(roundedBox(ctx, 6.6, 1.1, 0.8, 0.08, grey), -0.6, 0.55, 0.4));
      const handles: HandleSpec[] = [];
      const items = d.params;
      const n = items.length;
      const pitch = Math.min(0.95, 6.0 / Math.max(1, n));
      const x0 = -0.6 - (pitch * (n - 1)) / 2;
      const knobs: { id: string; m: THREE.Object3D; lo: number; hi: number }[] = [];
      const buttons: { id: string; m: THREE.Mesh; opt: boolean }[] = [];
      const sp = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
      items.forEach((p, i) => {
        const x = x0 + i * pitch;
        const name = d.short?.[p.id] ?? p.label.split(" ").slice(0, 2).join(" ");
        group.add(at(label(name, 0.15), x, 0.12, 0.86));
        if (p.options || p.id.startsWith("go")) {
          const go = p.id.startsWith("go");
          const m = at(block(ctx, Math.min(0.6, pitch * 0.72), 0.34, 0.14, ctx.plastic(go ? 0x1f8f5a : 0x4a6b82, 0.4)), x, 0.55, 0.82);
          group.add(m);
          buttons.push({ id: p.id, m, opt: !!p.options });
          handles.push({
            id: `poussoir-${p.id}`,
            label: go ? `${p.label.split(" (")[0]} : appuie` : `${p.label} : appuie pour changer`,
            parts: [m],
            param: p.id,
            track: sp(x, 0.55, 0.82),
            press: (v) => (go ? 1 - v[p.id] : (v[p.id] + 1) % (p.max + 1)),
          });
        } else {
          const m = at(knob(ctx, 0.2, 0.1), x, 0.55, 0.8);
          group.add(m);
          knobs.push({ id: p.id, m, lo: p.min, hi: p.max });
          handles.push({ id: `bouton-${p.id}`, label: `${p.label} : tourne le bouton`, parts: [m], param: p.id, track: sp(x, 0.55, 0.8), reach: 1 });
        }
      });
      // socle et maquette 3D de l'instrument
      group.add(at(roundedBox(ctx, 4.2, 0.3, 3.0, 0.08, grey), PROP_ORIGIN.x, 0.15, PROP_ORIGIN.z));
      const pg = new THREE.Group();
      pg.position.set(PROP_ORIGIN.x, PROP_ORIGIN.y, PROP_ORIGIN.z);
      group.add(pg);
      const S = d.init();
      const prop = d.prop?.(ctx, pg, S);
      if (prop?.handles) handles.push(...prop.handles);
      track({ dispose: () => d.dispose?.(S) });
      let dirty = true;
      let last = 0;
      let clock = 0;
      let lastGo = 0;
      let v0: Values = Object.fromEntries(items.map((p) => [p.id, p.value]));
      const goId = items.find((p) => p.id.startsWith("go"))?.id;
      const paint = () => {
        dirty = false;
        scr.draw((g, W, H) => d.draw(S, g, W, H, v0));
      };
      return {
        handles,
        apply(v) {
          v0 = v;
          let go = false;
          if (goId && v[goId] !== lastGo) {
            lastGo = v[goId];
            go = true;
          }
          d.update(S, v, go);
          knobs.forEach((k) => setKnob(k.m, (v[k.id] - k.lo) / (k.hi - k.lo)));
          prop?.update?.(S, v);
          dirty = true;
        },
        tick(dt) {
          clock += dt;
          if (d.step?.(S, dt, v0)) dirty = true;
          prop?.tick?.(dt, S, v0);
          if (dirty && clock - last > 1 / 30) {
            last = clock;
            paint();
          }
        },
        readout: () => d.readout(S, v0),
      };
    },
  };
}

/** Courbe y(x) dans un cadre gradué ; renvoie les fonctions de passage monde → pixel. */
export function plot(
  g: CanvasRenderingContext2D,
  box: { x: number; y: number; w: number; h: number },
  xr: [number, number],
  yr: [number, number],
  o: { xLabel?: string; yLabel?: string; nx?: number; ny?: number; fmtX?: (v: number) => string; fmtY?: (v: number) => string } = {},
) {
  const { x, y, w, h } = box;
  const nx = o.nx ?? 5;
  const ny = o.ny ?? 4;
  const fx = o.fmtX ?? ((v: number) => String(Number(v.toPrecision(3))));
  const fy = o.fmtY ?? ((v: number) => String(Number(v.toPrecision(3))));
  g.strokeStyle = "#274456";
  g.lineWidth = 1;
  g.fillStyle = "#8fb3c8";
  g.font = `500 ${Math.round(h * 0.05)}px system-ui, sans-serif`;
  for (let i = 0; i <= nx; i++) {
    const px = x + (w * i) / nx;
    g.beginPath();
    g.moveTo(px, y);
    g.lineTo(px, y + h);
    g.stroke();
    g.textAlign = "center";
    g.fillText(fx(xr[0] + ((xr[1] - xr[0]) * i) / nx), px, y + h + h * 0.07);
  }
  for (let j = 0; j <= ny; j++) {
    const py = y + h - (h * j) / ny;
    g.beginPath();
    g.moveTo(x, py);
    g.lineTo(x + w, py);
    g.stroke();
    g.textAlign = "right";
    g.fillText(fy(yr[0] + ((yr[1] - yr[0]) * j) / ny), x - 6, py + 4);
  }
  g.fillStyle = "#e8f1f7";
  g.textAlign = "center";
  if (o.xLabel) g.fillText(o.xLabel, x + w / 2, y + h + h * 0.15);
  if (o.yLabel) {
    g.save();
    g.translate(x - w * 0.11, y + h / 2);
    g.rotate(-Math.PI / 2);
    g.fillText(o.yLabel, 0, 0);
    g.restore();
  }
  const px = (vx: number) => x + (w * (vx - xr[0])) / (xr[1] - xr[0]);
  const py = (vy: number) => y + h - (h * (Math.min(yr[1], Math.max(yr[0], vy)) - yr[0])) / (yr[1] - yr[0]);
  return {
    px,
    py,
    line(xs: ArrayLike<number>, ys: ArrayLike<number>, color: string, width = 3) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (let i = 0; i < xs.length; i++) (i ? g.lineTo : g.moveTo).call(g, px(xs[i]), py(ys[i]));
      g.stroke();
    },
  };
}

export const title = (g: CanvasRenderingContext2D, W: number, H: number, text: string, color = "#e8f1f7") => {
  g.fillStyle = color;
  g.textAlign = "left";
  g.font = `600 ${Math.round(H * 0.06)}px system-ui, sans-serif`;
  g.fillText(text, W * 0.04, H * 0.07);
};

/** Texte posé à (x, y) ; `size` en fraction de la hauteur de l'écran. */
export function txt(g: CanvasRenderingContext2D, H: number, s: string, x: number, y: number, size = 0.05, color = "#e8f1f7", align: CanvasTextAlign = "left", weight = 500) {
  g.fillStyle = color;
  g.textAlign = align;
  g.font = `${weight} ${Math.round(H * size)}px system-ui, sans-serif`;
  g.fillText(s, x, y);
}
export const fmt = (v: number, d = 3) => (Number.isFinite(v) ? String(Number(v.toPrecision(d))) : "—");
