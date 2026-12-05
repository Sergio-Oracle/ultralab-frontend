import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine, segments } from "../plot";
import { image, vergence } from "../sim/optics";

const S = 0.1; // unités de scène par cm
const H = 6; // hauteur de l'objet (cm)
const XEND = 45; // les rayons sont tracés jusqu'à 45 cm de la lentille
const YMAX = 15; // et rognés à ±15 cm de l'axe pour rester dans le cadre

/** Raccourcit le dernier segment [a → b] pour que |y| ne dépasse pas YMAX. */
function clip(a: [number, number], b: [number, number]): [number, number] {
  const ys = Math.abs(b[1]) > YMAX * S ? Math.sign(b[1]) * YMAX * S : null;
  if (ys === null || Math.abs(b[1] - a[1]) < 1e-9) return b;
  const t = (ys - a[1]) / (b[1] - a[1]);
  return t >= 0 && t <= 1 ? [a[0] + t * (b[0] - a[0]), ys] : b;
}

function lens(ctx: BuildCtx, converging: boolean, color: number): THREE.Mesh {
  const R = 1.2;
  const t = (r: number) => (converging ? 0.04 + 0.28 * (1 - (r / R) ** 2) : 0.04 + 0.26 * (r / R) ** 2);
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2((i / 10) * R, t((i / 10) * R) / 2));
  for (let i = 10; i >= 0; i--) pts.push(new THREE.Vector2((i / 10) * R, -t((i / 10) * R) / 2));
  const m = new THREE.Mesh(ctx.track(new THREE.LatheGeometry(pts, 32)), ctx.mat(color, { opacity: 0.5, double: true, rough: 0.15 }));
  m.rotation.z = Math.PI / 2; // l'axe optique est horizontal
  return m;
}

export const thinLens: Spec = {
  key: "lentille",
  name: "Lentille mince sur banc d'optique",
  lab: "physique",
  blurb: "Un objet, une lentille convergente ou divergente, et les trois rayons principaux. L'image est calculée par 1/f = 1/do + 1/di ; ses rayons le sont par la géométrie, pas dessinés à la main.",
  experiment:
    "Place l'objet à 2f : l'image est réelle, renversée, de même taille. Rapproche-le de F, puis entre F et la lentille : l'image devient virtuelle et droite (c'est une loupe). Avec une lentille divergente, l'image est-elle jamais réelle ?",
  size: [11.5, 3.2, 2.6],
  center: [-0.55, 0, 0],
  fit: 4.8,
  params: [
    { id: "kind", label: "Type de lentille", min: 0, max: 1, step: 1, value: 0, options: ["Convergente", "Divergente"] },
    { id: "f", label: "Distance focale |f|", min: 5, max: 25, step: 1, value: 10, unit: "cm" },
    { id: "d", label: "Distance objet–lentille", min: 5, max: 60, step: 1, value: 25, unit: "cm" },
  ],
  build(ctx: BuildCtx) {
    const { group, label } = ctx;
    const conv = lens(ctx, true, COLORS.teal);
    const div = lens(ctx, false, COLORS.amber);
    group.add(conv, div, segments(ctx, [[-6.4, 0, 5, 0]], 0x607b8e, 0.9));
    // graduations tous les 10 cm
    group.add(segments(ctx, Array.from({ length: 12 }, (_, i): [number, number, number, number] => [(i - 6) * 1, -0.05, (i - 6) * 1, 0.05]), 0x607b8e, 0.9));
    const arrow = (color: number) => new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1, color, 0.12, 0.07);
    const obj = ctx.track(arrow(COLORS.white));
    const img = ctx.track(arrow(COLORS.green));
    group.add(obj, img);
    const rays = [0, 1, 2].map(() => dynLine(ctx, 3, COLORS.red, 0.9));
    const ext = [0, 1].map(() => dynLine(ctx, 2, COLORS.red, 0.35));
    for (const r of [...rays, ...ext]) group.add(r.line);
    const fl = [label("F", 0.22), label("F'", 0.22)];
    const nameSprite = label("lentille", 0.2);
    nameSprite.position.set(0, 1.45, 0);
    for (const s of fl) group.add(s);
    group.add(nameSprite);

    let f = 10, d = 25;
    const P = (x: number, y: number): [number, number] => [x * S, y * S];
    return {
      apply(v: Values) {
        f = v.kind === 0 ? v.f : -v.f;
        d = v.d;
        conv.visible = v.kind === 0;
        div.visible = v.kind === 1;
        obj.position.set(-d * S, 0, 0);
        obj.setLength(H * S, 0.12, 0.07);
        fl[0].position.set(-Math.abs(f) * S, -0.25, 0);
        fl[1].position.set(Math.abs(f) * S, -0.25, 0);
        const im = image(f, d);
        const tip: [number, number] = P(-d, H);
        const centre: [number, number][] = [tip, P(0, 0), clip(P(0, 0), P(XEND, (-H * XEND) / d))];
        rays[1].set(centre);
        ext[0].set([P(0, 0), P(0, 0)]);
        ext[1].set([P(0, 0), P(0, 0)]);
        if (im.di === null) {
          // objet au foyer : les rayons ressortent parallèles
          rays[0].set([tip, P(0, H), clip(P(0, H), P(XEND, H - (H * XEND) / d))]);
          rays[2].set([tip, tip, tip]);
          img.visible = false;
          return;
        }
        const hi = im.m! * H;
        const sgn = im.di > 0 ? 1 : -1;
        const dx = im.di * sgn;
        const dy = (hi - H) * sgn;
        rays[0].set([tip, P(0, H), clip(P(0, H), P(XEND, H + (dy * XEND) / dx))]);
        rays[2].set([tip, clip(tip, P(0, hi)), clip(P(0, hi), P(XEND, hi))]);
        const show = Math.abs(im.di) <= XEND && Math.abs(hi) <= 40;
        img.visible = show;
        if (show) {
          img.position.set(im.di * S, 0, 0);
          img.setDirection(new THREE.Vector3(0, hi >= 0 ? 1 : -1, 0));
          img.setLength(Math.max(0.02, Math.abs(hi) * S), Math.min(0.12, Math.abs(hi) * S), 0.07);
          (img.line.material as THREE.LineBasicMaterial).color.setHex(im.real ? COLORS.green : COLORS.blue);
          (img.cone.material as THREE.MeshBasicMaterial).color.setHex(im.real ? COLORS.green : COLORS.blue);
        }
        if (!im.real) {
          ext[0].set([P(0, H), P(im.di, hi)]);
          ext[1].set([P(0, hi), P(im.di, hi)]);
        }
      },
      readout() {
        const im = image(f, d);
        const kind = f > 0 ? "convergente" : "divergente";
        if (im.di === null) return [
          { label: `Lentille ${kind}`, value: `f = ${f} cm (${vergence(f).toFixed(1)} δ)` },
          { label: "Image", value: "rejetée à l'infini : l'objet est au foyer, les rayons ressortent parallèles", warn: true },
        ];
        return [
          { label: `Lentille ${kind}`, value: `f = ${f} cm (vergence ${vergence(f).toFixed(1)} δ)` },
          { label: "Position de l'image", value: `${Math.abs(im.di).toFixed(1)} cm ${im.di > 0 ? "après" : "avant"} la lentille` },
          { label: "Nature", value: `${im.real ? "réelle" : "virtuelle"}, ${im.m! < 0 ? "renversée" : "droite"}` },
          { label: "Grandissement", value: `${im.m!.toFixed(2)} (${Math.abs(im.m!) > 1 ? "agrandie" : Math.abs(im.m!) < 1 ? "réduite" : "même taille"})` },
          { label: "Taille de l'image", value: `${(Math.abs(im.m!) * H).toFixed(1)} cm pour un objet de ${H} cm` },
          { label: "Vérification 1/do + 1/di", value: `${(1 / d + 1 / im.di).toFixed(4)} = 1/f = ${(1 / f).toFixed(4)}` },
        ];
      },
    };
  },
};
