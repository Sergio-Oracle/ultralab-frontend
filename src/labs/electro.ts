import * as THREE from "three";
import type { BuildCtx } from "./kit";
import { at, block, cyl, display } from "./parts";

const BAND = ["#111111", "#7a3b12", "#d6362a", "#f08a1c", "#f2d21b", "#2f9e44", "#2f6fd1", "#7b3fb0", "#8d8d8d", "#f5f5f5"];

/** Résistance à couches : corps beige, trois anneaux de couleur (le troisième est le multiplicateur) et deux fils. */
export function resistor(ctx: BuildCtx, ohms: number): THREE.Group {
  const g = new THREE.Group();
  const body = cyl(ctx, 0.09, 0.09, 0.5, ctx.plastic(0xd8c39a, 0.6), 16);
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const e = Math.floor(Math.log10(Math.max(1, ohms)));
  const mant = Math.round(ohms / 10 ** (e - 1));
  const digits = [Math.floor(mant / 10) % 10, mant % 10, Math.max(0, e - 1)];
  digits.forEach((d, i) => {
    const b = cyl(ctx, 0.095, 0.095, 0.045, ctx.plastic(parseInt(BAND[d].slice(1), 16), 0.6), 16);
    b.rotation.z = Math.PI / 2;
    b.position.x = -0.15 + i * 0.1;
    g.add(b);
  });
  for (const s of [-1, 1]) {
    const w = cyl(ctx, 0.012, 0.012, 0.22, ctx.metal(0xc4ccd1, 0.3), 6);
    w.rotation.z = Math.PI / 2;
    w.position.x = s * 0.36;
    g.add(w);
  }
  return g;
}

/** Condensateur chimique : boîtier bleu à bande claire, hauteur croissante avec la capacité (0 = absent). */
export function electrolytic(ctx: BuildCtx, h: number): THREE.Group {
  const g = new THREE.Group();
  g.add(at(cyl(ctx, 0.17, 0.17, h, ctx.plastic(0x1f4f8f, 0.4), 24), 0, h / 2, 0));
  g.add(at(block(ctx, 0.04, h * 0.9, 0.34, ctx.plastic(0xdfe6ea, 0.5)), 0.165, h / 2, 0));
  g.add(at(cyl(ctx, 0.15, 0.15, 0.02, ctx.metal(0xb8c2c8, 0.3), 24), 0, h + 0.005, 0));
  return g;
}

/** Diode : corps noir et bague argentée côté cathode. */
export function diodePart(ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  const body = cyl(ctx, 0.07, 0.07, 0.34, ctx.plastic(0x1f262b, 0.4), 16);
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const ring = cyl(ctx, 0.074, 0.074, 0.05, ctx.metal(0xd4dadd, 0.3), 16);
  ring.rotation.z = Math.PI / 2;
  ring.position.x = 0.12;
  g.add(ring);
  for (const s of [-1, 1]) {
    const w = cyl(ctx, 0.012, 0.012, 0.2, ctx.metal(0xc4ccd1, 0.3), 6);
    w.rotation.z = Math.PI / 2;
    w.position.x = s * 0.27;
    g.add(w);
  }
  return g;
}

/** Transistor boîtier TO-92 : demi-cylindre noir sur trois broches. */
export function transistorPart(ctx: BuildCtx): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 20, 1, false, -Math.PI / 2, Math.PI)), ctx.plastic(0x1f262b, 0.4));
  body.position.set(0, 0.3, 0);
  g.add(body, at(block(ctx, 0.3, 0.3, 0.001, ctx.plastic(0x1f262b, 0.4)), 0, 0.3, 0));
  for (const x of [-0.08, 0, 0.08]) g.add(at(cyl(ctx, 0.01, 0.01, 0.22, ctx.metal(0xc4ccd1, 0.3), 6), x, 0.08, 0.02));
  return g;
}

export interface Series {
  y: readonly number[];
  color: string;
  label: string;
}

/** Écran d'oscilloscope : quadrillage, courbes, étiquettes. Le même modèle pour tous les montages SPICE. */
export function scope(ctx: BuildCtx, w: number, h: number): { mesh: THREE.Mesh; draw(t: readonly number[], series: Series[], yMin: number, yMax: number, tUnit: string, tScale: number, note?: string): void } {
  const d = display(ctx, w, h, 640, "#0e1a24");
  return {
    mesh: d.mesh,
    draw(t, series, yMin, yMax, tUnit, tScale, note) {
      d.draw((g, W, H) => {
        const L = 56;
        const R = W - 14;
        const T = 34;
        const B = H - 40;
        g.strokeStyle = "#274456";
        g.lineWidth = 1;
        for (let i = 0; i <= 10; i++) {
          g.beginPath();
          g.moveTo(L + ((R - L) * i) / 10, T);
          g.lineTo(L + ((R - L) * i) / 10, B);
          g.stroke();
        }
        for (let j = 0; j <= 6; j++) {
          g.beginPath();
          g.moveTo(L, T + ((B - T) * j) / 6);
          g.lineTo(R, T + ((B - T) * j) / 6);
          g.stroke();
        }
        g.fillStyle = "#8fb3c8";
        g.font = `500 ${H * 0.05}px system-ui, sans-serif`;
        g.textAlign = "right";
        for (let j = 0; j <= 6; j += 2) g.fillText(`${(yMax - ((yMax - yMin) * j) / 6).toFixed(Math.abs(yMax - yMin) < 5 ? 1 : 0)} V`, L - 6, T + ((B - T) * j) / 6 + 5);
        if (t.length > 1) {
          const t0 = t[0];
          const t1 = t[t.length - 1];
          g.textAlign = "center";
          for (let i = 0; i <= 10; i += 2) g.fillText(`${((t0 + ((t1 - t0) * i) / 10) * tScale).toFixed(1)}`, L + ((R - L) * i) / 10, B + H * 0.07);
          g.textAlign = "right";
          g.fillText(tUnit, R, B + H * 0.07 + H * 0.0);
          for (const s of series) {
            g.strokeStyle = s.color;
            g.lineWidth = 2.5;
            g.beginPath();
            for (let i = 0; i < t.length; i++) {
              const x = L + ((R - L) * (t[i] - t0)) / (t1 - t0);
              const y = T + ((B - T) * (yMax - Math.min(yMax, Math.max(yMin, s.y[i])))) / (yMax - yMin);
              if (i) g.lineTo(x, y);
              else g.moveTo(x, y);
            }
            g.stroke();
          }
        }
        g.textAlign = "left";
        g.font = `600 ${H * 0.058}px system-ui, sans-serif`;
        let x = L;
        for (const s of series) {
          g.fillStyle = s.color;
          g.fillText(`● ${s.label}`, x, 22);
          x += g.measureText(`● ${s.label}   `).width;
        }
        if (note) {
          g.fillStyle = "#e8f1f7";
          g.textAlign = "center";
          g.font = `600 ${H * 0.07}px system-ui, sans-serif`;
          g.fillText(note, (L + R) / 2, (T + B) / 2);
        }
      });
    },
  };
}
