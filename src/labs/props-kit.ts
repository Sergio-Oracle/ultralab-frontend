import * as THREE from "three";
import type { BuildCtx } from "./kit";
import { at, block, cyl } from "./parts";

/** Matière lumineuse (voyant, filament, flamme). */
export const glow = (ctx: BuildCtx, color: number) => ctx.mat(color, { emissive: color });

/** Cadran à aiguille de face (axe z) : `set(t)` avec t ∈ [0, 1] de la butée gauche à la butée droite (270°). */
export function gauge(ctx: BuildCtx, r: number, labels: [string, string], unit = ""): { group: THREE.Group; set(t: number): void } {
  const group = new THREE.Group();
  const tex = ctx.canvas(256, 256, (g) => {
    g.fillStyle = "#f4f6f7";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#2a3138";
    g.fillStyle = "#2a3138";
    g.lineWidth = 3;
    for (let i = 0; i <= 10; i++) {
      const a = (Math.PI * 3) / 4 + (i / 10) * ((Math.PI * 3) / 2);
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
      g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
      g.stroke();
    }
    g.font = "600 22px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText(labels[0], 62, 214);
    g.fillText(labels[1], 194, 214);
    g.font = "500 20px system-ui, sans-serif";
    g.fillText(unit, 128, 86);
  });
  const face = new THREE.Mesh(ctx.track(new THREE.CircleGeometry(r, 40)), ctx.track(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  const rim = at(cyl(ctx, r * 1.08, r * 1.08, 0.06, ctx.metal(0x8a959c, 0.35), 40), 0, 0, -0.03);
  rim.rotation.x = Math.PI / 2;
  const needle = new THREE.Group();
  needle.add(at(block(ctx, 0.02 * r * 3, r * 0.85, 0.01, ctx.plastic(0xc4572e, 0.4)), 0, r * 0.35, 0.01));
  needle.position.z = 0.012;
  group.add(rim, face, needle);
  return {
    group,
    set(t) {
      needle.rotation.z = THREE.MathUtils.degToRad(135 - 270 * Math.min(1, Math.max(0, t)));
    },
  };
}

/** Pose un cylindre ou une barre entre deux points (pour les barres, câbles, rayons). */
export function between(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, thickness: number): void {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  mesh.scale.set(thickness, Math.max(1e-4, len), thickness);
}

/** Barre de longueur 1 le long de y, à étirer avec `between`. */
export function rod(ctx: BuildCtx, material: THREE.Material, seg = 8): THREE.Mesh {
  return new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(1, 1, 1, seg)), material);
}

/** Bécher de verre à fond plein : renvoie le groupe et le liquide (à mettre à l'échelle en y). */
export function beaker(ctx: BuildCtx, r: number, h: number, color: number, opacity = 0.7): { group: THREE.Group; liquid: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; setLevel(f: number): void } {
  const group = new THREE.Group();
  const glass = at(cyl(ctx, r, r * 0.98, h, ctx.glass(0.22, 0xcfe3ee), 32), 0, h / 2, 0);
  const mat = ctx.liquid(color, opacity);
  const liquid = cyl(ctx, r * 0.93, r * 0.93, h, mat, 32);
  group.add(glass, liquid);
  const setLevel = (f: number) => {
    const lv = Math.max(0.001, f) * h * 0.85;
    liquid.scale.y = lv / h;
    liquid.position.y = lv / 2 + 0.02;
  };
  setLevel(0.8);
  return { group, liquid, mat, setLevel };
}

/** Couleur interpolée. */
export const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t)));
