import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine } from "../plot";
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

function lens(ctx: BuildCtx, converging: boolean, tint: number): THREE.Mesh {
  const R = 1.2;
  const t = (r: number) => (converging ? 0.05 + 0.3 * (1 - (r / R) ** 2) : 0.05 + 0.28 * (r / R) ** 2);
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) pts.push(new THREE.Vector2((i / 14) * R, t((i / 14) * R) / 2));
  for (let i = 14; i >= 0; i--) pts.push(new THREE.Vector2((i / 14) * R, -t((i / 14) * R) / 2));
  const m = new THREE.Mesh(ctx.track(new THREE.LatheGeometry(pts, 48)), ctx.glass(0.38, tint));
  m.rotation.z = Math.PI / 2; // l'axe optique est horizontal
  m.renderOrder = 3;
  return m;
}

/** Flèche pleine dans le plan xy, de hauteur 1 (base en y = 0), à étirer en y. */
function arrowGeometry(ctx: BuildCtx): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.07, 0);
  s.lineTo(0.07, 0);
  s.lineTo(0.07, 0.72);
  s.lineTo(0.2, 0.72);
  s.lineTo(0, 1);
  s.lineTo(-0.2, 0.72);
  s.lineTo(-0.07, 0.72);
  s.closePath();
  const g = ctx.track(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }));
  g.translate(0, 0, -0.025);
  return g;
}

const RAIL_Y = -1.9; // dessus du banc
const X0 = -7.5, X1 = 5.2; // extrémités du banc

export const thinLens: Spec = {
  key: "lentille",
  name: "Lentille mince sur banc d'optique",
  lab: "physique",
  blurb: "Un objet, une lentille convergente ou divergente, et les trois rayons principaux. L'image est calculée par 1/f = 1/do + 1/di ; ses rayons le sont par la géométrie, pas dessinés à la main.",
  experiment:
    "Place l'objet à 2f : l'image est réelle, renversée, de même taille. Rapproche-le de F, puis entre F et la lentille : l'image devient virtuelle et droite (c'est une loupe). Avec une lentille divergente, l'image est-elle jamais réelle ?",
  size: [13, 4.1, 1.4],
  center: [-1.15, -0.4, 0],
  fit: 5.4,
  params: [
    { id: "kind", label: "Type de lentille", min: 0, max: 1, step: 1, value: 0, options: ["Convergente", "Divergente"] },
    { id: "f", label: "Distance focale |f|", min: 5, max: 25, step: 1, value: 10, unit: "cm" },
    { id: "d", label: "Distance objet–lentille", min: 5, max: 60, step: 1, value: 25, unit: "cm" },
  ],
  build(ctx: BuildCtx) {
    const { group, label } = ctx;
    const black = ctx.plastic(0x181c20, 0.5);
    const alu = ctx.metal(0xb4bcc2, 0.3);
    // --- banc : profilé d'aluminium, pieds, règle gravée en cm (0 = lentille)
    const rail = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(X1 - X0, 0.2, 0.46)), alu);
    rail.position.set((X0 + X1) / 2, RAIL_Y - 0.1, 0);
    group.add(rail);
    for (const fx of [X0 + 0.7, X1 - 0.7]) {
      const foot = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.5, 0.5, 0.9)), black);
      foot.position.set(fx, RAIL_Y - 0.45, 0);
      group.add(foot);
    }
    const ruler = ctx.canvas(2048, 64, (g) => {
      g.fillStyle = "#f2f0e6";
      g.fillRect(0, 0, 2048, 64);
      g.fillStyle = "#111";
      g.font = "600 20px system-ui, sans-serif";
      g.textAlign = "center";
      const cm0 = X0 * 10, cm1 = X1 * 10;
      for (let cm = Math.ceil(cm0); cm <= cm1; cm++) {
        const x = ((cm - cm0) / (cm1 - cm0)) * 2048;
        const len = cm % 10 === 0 ? 30 : cm % 5 === 0 ? 20 : 11;
        g.fillRect(x - 1, 0, 2, len);
        if (cm % 10 === 0) g.fillText(String(Math.abs(cm)), x, 52);
      }
    });
    const rulerM = new THREE.Mesh(ctx.track(new THREE.PlaneGeometry(X1 - X0, 0.17)), ctx.track(new THREE.MeshBasicMaterial({ map: ruler, toneMapped: false })));
    rulerM.position.set((X0 + X1) / 2, RAIL_Y - 0.09, 0.232);
    group.add(rulerM);

    /** Cavalier coulissant : bloc noir sur le banc + tige jusqu'à la hauteur voulue (l'axe optique est en y = 0). */
    const carrier = (topY: number) => {
      const g = new THREE.Group();
      const block = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(0.62, 0.3, 0.62)), black);
      block.position.y = RAIL_Y + 0.15;
      const screw = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 14)), ctx.metal(0x2b3035, 0.4));
      screw.rotation.x = Math.PI / 2;
      screw.position.set(0, RAIL_Y + 0.15, 0.39);
      const post = new THREE.Mesh(ctx.track(new THREE.CylinderGeometry(0.045, 0.045, topY - (RAIL_Y + 0.3), 14)), alu);
      post.position.y = RAIL_Y + 0.3 + (topY - (RAIL_Y + 0.3)) / 2;
      g.add(block, screw, post);
      return g;
    };

    // --- lentille dans sa monture annulaire, au centre du repère
    const conv = lens(ctx, true, 0xcfe9f2);
    const div = lens(ctx, false, 0xe8e2cf);
    const ring = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(1.26, 0.06, 12, 48)), black);
    ring.rotation.y = Math.PI / 2;
    const lensCarrier = carrier(-1.24);
    group.add(conv, div, ring, lensCarrier);

    // --- objet lumineux (flèche) sur son cavalier, et écran d'observation pour l'image réelle
    const lit = ctx.track(new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe9b0, emissiveIntensity: 1.1, roughness: 0.5 }));
    const objArrow = new THREE.Mesh(arrowGeometry(ctx), lit);
    const objCarrier = carrier(-0.05);
    group.add(objArrow, objCarrier);
    const imgMat = ctx.track(new THREE.MeshStandardMaterial({ color: COLORS.green, emissive: COLORS.green, emissiveIntensity: 0.5, roughness: 0.5 }));
    const imgArrow = new THREE.Mesh(arrowGeometry(ctx), imgMat);
    const screenGroup = new THREE.Group();
    const screenPlate = new THREE.Mesh(ctx.track(new THREE.BoxGeometry(2.4, 1.9, 0.04)), ctx.plastic(0xf3f1ea, 0.85));
    screenPlate.position.set(0, 0.1, -0.06);
    const imgCarrier = carrier(-0.85);
    screenGroup.add(screenPlate, imgCarrier);
    group.add(imgArrow, screenGroup);

    // --- repères des foyers : fanions rouges sur le banc
    const pins = [0, 1].map(() => {
      const pin = new THREE.Mesh(ctx.track(new THREE.ConeGeometry(0.07, 0.24, 12)), ctx.plastic(COLORS.red, 0.4));
      pin.position.y = RAIL_Y + 0.12;
      group.add(pin);
      return pin;
    });
    const rays = [0, 1, 2].map(() => dynLine(ctx, 3, COLORS.red, 0.95));
    const ext = [0, 1].map(() => dynLine(ctx, 2, COLORS.red, 0.35));
    for (const r of [...rays, ...ext]) group.add(r.line);
    const fl = [label("F", 0.22), label("F'", 0.22)];
    for (const s of fl) group.add(s);

    let f = 10, d = 25;
    const P = (x: number, y: number): [number, number] => [x * S, y * S];
    return {
      apply(v: Values) {
        f = v.kind === 0 ? v.f : -v.f;
        d = v.d;
        conv.visible = v.kind === 0;
        div.visible = v.kind === 1;
        objArrow.position.set(-d * S, 0, 0);
        objArrow.scale.set(1, H * S, 1);
        objCarrier.position.x = -d * S;
        pins[0].position.x = -Math.abs(f) * S;
        pins[1].position.x = Math.abs(f) * S;
        fl[0].position.set(-Math.abs(f) * S, RAIL_Y + 0.55, 0.3);
        fl[1].position.set(Math.abs(f) * S, RAIL_Y + 0.55, 0.3);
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
          imgArrow.visible = false;
          screenGroup.visible = false;
          return;
        }
        const hi = im.m! * H;
        const sgn = im.di > 0 ? 1 : -1;
        const dx = im.di * sgn;
        const dy = (hi - H) * sgn;
        rays[0].set([tip, P(0, H), clip(P(0, H), P(XEND, H + (dy * XEND) / dx))]);
        rays[2].set([tip, clip(tip, P(0, hi)), clip(P(0, hi), P(XEND, hi))]);
        const show = Math.abs(im.di) <= XEND && Math.abs(hi) <= 40;
        imgArrow.visible = show;
        // image réelle : elle se forme sur un écran blanc placé là où elle est ; image virtuelle : rien à capter
        screenGroup.visible = show && im.real;
        if (show) {
          imgArrow.position.set(im.di * S, 0, 0.03);
          imgArrow.scale.set(1, hi === 0 ? 0.001 : hi * S, 1);
          imgMat.color.setHex(im.real ? COLORS.green : COLORS.blue);
          imgMat.emissive.setHex(im.real ? COLORS.green : COLORS.blue);
          screenGroup.position.x = im.di * S;
        }
        if (!im.real) {
          ext[0].set([P(0, H), P(im.di, hi)]);
          ext[1].set([P(0, hi), P(im.di, hi)]);
        }
      },
      handles: [
        {
          id: "objet",
          label: "Objet lumineux : fais-le coulisser sur le banc",
          parts: [objArrow, objCarrier],
          param: "d",
          track: () => [new THREE.Vector3(-5 * S, RAIL_Y + 0.15, 0), new THREE.Vector3(-60 * S, RAIL_Y + 0.15, 0)],
          ends: [5, 60],
        },
        {
          id: "lentille",
          label: "Lentille : glisse pour choisir une focale plus longue ou plus courte",
          parts: [ring, lensCarrier],
          param: "f",
          track: () => [new THREE.Vector3(0, RAIL_Y + 0.15, 0), new THREE.Vector3(0, RAIL_Y + 3.5, 0)],
          ends: [5, 25],
        },
      ],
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
