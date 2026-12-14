import * as THREE from "three";

/** Pièces communes aux salles : texture dessinée sur un canevas, bouteille de réactif. */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** Bouteille de réactif : lathe (épaule, goulot) + bouchon. */
export function bottle(glass: THREE.Material, liquid: THREE.Material, cap: THREE.Material, r: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const prof = [
    [0, 0], [r * 0.92, 0], [r, h * 0.04], [r, h * 0.62], [r * 0.9, h * 0.76], [r * 0.38, h * 0.86], [r * 0.34, h * 0.98],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), glass);
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, h * 0.5, 20), liquid);
  fill.position.y = h * 0.28;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.4, r * 0.4, h * 0.1, 16), cap);
  top.position.y = h * 1.0;
  body.castShadow = true;
  g.add(fill, body, top);
  return g;
}

