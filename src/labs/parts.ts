import * as THREE from "three";
import { rod, type BuildCtx } from "./kit";

/** Pièces réalistes communes aux équipements : verrerie, potence, écran à cristaux liquides, bouton, pieds. */

type Pt = readonly [number, number];

/** Solide de révolution à partir d'un profil (rayon, hauteur). */
export function lathe(ctx: BuildCtx, pts: readonly Pt[], material: THREE.Material, segments = 40): THREE.Mesh {
  return new THREE.Mesh(ctx.track(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments)), material);
}

/** Profil d'une paroi de verre épaisse : contour extérieur (de bas en haut), bord, puis intérieur (de haut en bas). */
export function glassProfile(outer: readonly Pt[], wall: number): Pt[] {
  const inner = outer.map(([r, y], i): Pt => [Math.max(0, r - wall), i === 0 ? y + wall : y]).reverse();
  return [...outer, ...inner];
}

/** Boîtier d'appareil à arêtes arrondies (centré, face avant vers +z). */
export function roundedBox(ctx: BuildCtx, w: number, h: number, d: number, r: number, material: THREE.Material): THREE.Mesh {
  const b = r * 0.4;
  const s = new THREE.Shape();
  const x = -w / 2 + b, y = -h / 2 + b, ww = w - 2 * b, hh = h - 2 * b;
  s.moveTo(x + r, y);
  s.lineTo(x + ww - r, y);
  s.quadraticCurveTo(x + ww, y, x + ww, y + r);
  s.lineTo(x + ww, y + hh - r);
  s.quadraticCurveTo(x + ww, y + hh, x + ww - r, y + hh);
  s.lineTo(x + r, y + hh);
  s.quadraticCurveTo(x, y + hh, x, y + hh - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const depth = d - 2 * b;
  const g = ctx.track(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 6 }));
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, material);
}

/** Écran dessiné (LCD d'appareil, moniteur) : `draw` repeint la texture. */
export function display(
  ctx: BuildCtx,
  w: number,
  h: number,
  pxW: number,
  background: string,
): { mesh: THREE.Mesh; draw(fn: (g: CanvasRenderingContext2D, W: number, H: number) => void): void } {
  const pxH = Math.round(pxW * (h / w));
  const c = document.createElement("canvas");
  c.width = pxW;
  c.height = pxH;
  const g = c.getContext("2d")!;
  const tex = ctx.track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(ctx.track(new THREE.PlaneGeometry(w, h)), ctx.track(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  return {
    mesh,
    draw(fn) {
      g.fillStyle = background;
      g.fillRect(0, 0, pxW, pxH);
      fn(g, pxW, pxH);
      tex.needsUpdate = true;
    },
  };
}

/** Bouton rotatif de face avant (axe z) : corps sombre et repère clair. */
export function knob(ctx: BuildCtx, r: number, depth: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(r, r * 1.08, depth, 28)), ctx.metal(0x2b3238, 0.45));
  body.rotation.x = Math.PI / 2;
  body.position.z = depth / 2;
  const mark = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(r * 0.12, r * 0.7, 0.012)), ctx.plastic(0xf0f3f4, 0.5));
  mark.position.set(0, r * 0.45, depth + 0.003);
  g.add(body, mark);
  g.userData.knob = true; // la scène le saisit par un geste de rotation autour de son centre
  return g;
}

/** Potence : socle en fonte et tige chromée. `userData.rod` donne la position de la tige. */
export function retortStand(ctx: BuildCtx, x: number, y0: number, h: number, base: { w: number; d: number }): THREE.Group {
  const g = new THREE.Group();
  const iron = ctx.metal(0x262b30, 0.55);
  const plate = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(base.w, 0.1, base.d)), iron);
  plate.position.set(x, y0 + 0.05, 0);
  const post = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.05, 0.05, h, 20)), ctx.metal(0xc9d1d6, 0.18));
  post.position.set(x - base.w * 0.25, y0 + 0.1 + h / 2, -base.d * 0.1);
  const foot = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 20)), iron);
  foot.position.set(post.position.x, y0 + 0.14, post.position.z);
  g.add(plate, post, foot);
  g.userData.rod = post.position.clone();
  return g;
}

/** Noix de serrage + bras horizontal (tient une burette, un fil de pendule). Le bras peut être repositionné via `arm`. */
export function bossArm(ctx: BuildCtx, from: THREE.Vector3, to: THREE.Vector3): { group: THREE.Group; boss: THREE.Mesh; arm: THREE.Mesh } {
  const g = new THREE.Group();
  const boss = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.2, 0.2, 0.22)), ctx.metal(0x8d979d, 0.4));
  boss.position.copy(from);
  const screw = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 12)), ctx.plastic(0x15191c, 0.5));
  screw.rotation.x = Math.PI / 2;
  screw.position.set(0, 0, 0.18);
  boss.add(screw);
  const arm = rod(from, to, 0.03, ctx.metal(0xc9d1d6, 0.2));
  g.add(boss, arm);
  return { group: g, boss, arm };
}

/** Anneau de serrage autour d'un tube vertical d'axe x, à la hauteur y. */
export function ringClamp(ctx: BuildCtx, x: number, y: number, r: number): THREE.Mesh {
  const m = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(r + 0.03, 0.028, 10, 28)), ctx.metal(0x2b3035, 0.5));
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, 0);
  return m;
}

/** Quatre pieds en caoutchouc sous un appareil. */
export function feet(ctx: BuildCtx, w: number, d: number, y: number, x = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  const m = ctx.plastic(0x15191c, 0.8);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const f = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 12)), m);
      f.position.set(x + (sx * w) / 2, y + 0.02, z + (sz * d) / 2);
      g.add(f);
    }
  return g;
}

/** Cylindre d'axe y (rayons haut et bas, hauteur). */
export function cyl(ctx: BuildCtx, rTop: number, rBottom: number, h: number, material: THREE.Material, seg = 28): THREE.Mesh {
  return new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(rTop, rBottom, h, seg)), material);
}

/** Parallélépipède. */
export function block(ctx: BuildCtx, w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(ctx.track(new THREE.BoxGeometry(w, h, d)), material);
}

/** Place un objet. */
export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z = 0): T {
  o.position.set(x, y, z);
  return o;
}

/** Tourne un bouton de face avant (voir `knob`) : t ∈ [0, 1] sur 270°, de la butée gauche à la butée droite. */
export function setKnob(k: THREE.Object3D, t: number): void {
  k.rotation.z = THREE.MathUtils.degToRad(135 - 270 * Math.min(1, Math.max(0, t)));
}

/** Trois chiffres d'un affichage à segments dessiné (LCD) : texte à droite, unité à gauche. */
export function lcdText(g: CanvasRenderingContext2D, W: number, H: number, value: string, unit = "", label = ""): void {
  g.fillStyle = "#1e2a1a";
  g.textAlign = "right";
  g.font = `700 ${Math.round(H * 0.5)}px ui-monospace, Menlo, monospace`;
  g.fillText(value, W - 16 - (unit ? H * 0.5 : 0), H * 0.66);
  if (unit) {
    g.font = `600 ${Math.round(H * 0.24)}px system-ui, sans-serif`;
    g.textAlign = "left";
    g.fillText(unit, W - H * 0.5 - 8, H * 0.66);
  }
  if (label) {
    g.font = `500 ${Math.round(H * 0.17)}px system-ui, sans-serif`;
    g.textAlign = "left";
    g.fillText(label, 12, H * 0.92);
  }
}

/** Boutons-poussoirs ou bascules alignés : renvoie les formes (une par bit), dans l'ordre. */
export function switchRow(ctx: BuildCtx, n: number, pitch: number, x0: number, y: number, z = 0): THREE.Mesh[] {
  const base = ctx.plastic(0x2a3138, 0.5);
  return Array.from({ length: n }, (_, i) => {
    const m = block(ctx, pitch * 0.62, 0.22, 0.2, base);
    return at(m, x0 + i * pitch, y, z);
  });
}
