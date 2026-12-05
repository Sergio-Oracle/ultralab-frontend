import * as THREE from "three";
import type { BuildCtx } from "./kit";

/** Ligne dont les points sont réécrits à chaque changement de paramètre (nombre de points fixe, pas de fuite). */
export function dynLine(ctx: BuildCtx, n: number, color: number, opacity = 1): { line: THREE.Line; set(pts: ArrayLike<readonly [number, number]>, z?: number): void } {
  const geo = ctx.track(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const mat = ctx.track(new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  return {
    line,
    set(pts, z = 0) {
      const a = geo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) {
        const p = pts[Math.min(i, pts.length - 1)];
        a.setXYZ(i, p[0], p[1], z);
      }
      a.needsUpdate = true;
    },
  };
}

/** Segments fixes entre paires de points [x1,y1,x2,y2]. */
export function segments(ctx: BuildCtx, list: readonly (readonly [number, number, number, number])[], color: number, opacity = 1, z = 0): THREE.LineSegments {
  const arr = new Float32Array(list.length * 6);
  list.forEach(([a, b, c, d], i) => arr.set([a, b, z, c, d, z], i * 6));
  const geo = ctx.track(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return new THREE.LineSegments(geo, ctx.track(new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })));
}

/** Cadre rectangulaire x0..x1, y0..y1 avec graduations verticales/horizontales régulières. */
export function plotFrame(ctx: BuildCtx, x0: number, y0: number, x1: number, y1: number, nx: number, ny: number, color = 0x2c4a5e): THREE.LineSegments {
  const l: [number, number, number, number][] = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]];
  for (let i = 1; i < nx; i++) l.push([x0 + ((x1 - x0) * i) / nx, y0, x0 + ((x1 - x0) * i) / nx, y1]);
  for (let j = 1; j < ny; j++) l.push([x0, y0 + ((y1 - y0) * j) / ny, x1, y0 + ((y1 - y0) * j) / ny]);
  return segments(ctx, l, color, 0.9);
}

export const sphere = (ctx: BuildCtx, r: number, color: THREE.Material): THREE.Mesh => new THREE.Mesh(ctx.track(new THREE.SphereGeometry(r, 16, 12)), color);

/** Texte compact pour les mesures : notation scientifique au-delà de 6 chiffres. */
export function sci(x: number, digits = 2): string {
  if (!Number.isFinite(x)) return "—";
  if (x === 0) return "0";
  const a = Math.abs(x);
  return a >= 1e6 || a < 1e-3 ? x.toExponential(digits).replace("e+", " × 10^").replace("e-", " × 10^−") : String(Number(x.toPrecision(4)));
}
