import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { analyse, deflectionAt, inertia, LOADS, MATERIALS, momentAt, SUPPORTS, type BeamIn } from "../sim/beam";
import { sci } from "../plot";
import { at, block, cyl, display, lcdText, roundedBox } from "../parts";

const N = 32;
const W = 6; // longueur affichée
const teal = new THREE.Color(COLORS.teal), amber = new THREE.Color(COLORS.amber), red = new THREE.Color(COLORS.red);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const beamBending: Spec = {
  key: "poutre",
  name: "Poutre en flexion",
  lab: "batiment",
  blurb: "Une poutre rectangulaire chargée. Flèche, moment, contrainte et coefficient de sécurité sont calculés par la résistance des matériaux (Euler-Bernoulli) ; la couleur montre où la poutre travaille le plus. Le poids propre n'est pas pris en compte.",
  experiment:
    "Double la hauteur de la section : la flèche est-elle divisée par 2, 4 ou 8 ? Remplace l'acier par du bois à section égale. Charge la console jusqu'à passer sous un coefficient de sécurité de 1 : la poutre dépasse sa limite élastique.",
  size: [9.4, 3.6, 2.2],
  center: [0.5, 1.7, 0],
  fit: 5.4,
  params: [
    { id: "L", label: "Portée", min: 1, max: 10, step: 0.5, value: 4, unit: "m" },
    { id: "b", label: "Largeur de la section", min: 50, max: 300, step: 10, value: 100, unit: "mm" },
    { id: "h", label: "Hauteur de la section", min: 50, max: 400, step: 10, value: 200, unit: "mm" },
    { id: "material", label: "Matériau", min: 0, max: MATERIALS.length - 1, step: 1, value: 0, options: MATERIALS.map((m) => m.name) },
    { id: "support", label: "Appuis", min: 0, max: 1, step: 1, value: 0, options: SUPPORTS },
    { id: "load", label: "Chargement", min: 0, max: 1, step: 1, value: 0, options: LOADS },
    { id: "q", label: "Charge (kN ou kN/m)", min: 0.5, max: 100, step: 0.5, value: 10, unit: "kN" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat } = ctx;
    const Y0 = 1.25; // axe de la poutre au repos
    const steel = ctx.metal(0x8d979d, 0.4);
    const paint = ctx.plastic(0x2f6fa8, 0.45);

    // --- bâti d'essai : socle, deux colonnes, traverse
    group.add(at(block(ctx, 8.0, 0.2, 2.0, ctx.plastic(0x3b4650, 0.6)), 0, 0.1, 0));
    for (const s of [-1, 1]) group.add(at(block(ctx, 0.35, 3.0, 0.5, paint), s * 3.85, 1.7, -0.5));
    group.add(at(block(ctx, 8.05, 0.4, 0.55, paint), 0, 3.2, -0.5));

    // --- poutre : tronçons colorés par le taux de travail, dans un groupe posé à hauteur d'axe
    const rig = new THREE.Group();
    rig.position.y = Y0;
    group.add(rig);
    const unit = ctx.track(new THREE.BoxGeometry(1, 1, 1));
    const segs = Array.from({ length: N }, () => {
      const m = mat(COLORS.teal, { metal: 0.45, rough: 0.5 });
      const s = new THREE.Mesh(unit, m);
      rig.add(s);
      return s;
    });
    const wall = block(ctx, 0.5, 2.2, 1.6, ctx.plastic(0x59656d, 0.9));
    rig.add(wall);
    // appuis : blocs d'acier en V sur le socle (le droit est mobile)
    const vee = () => {
      const g = new THREE.Group();
      g.add(at(block(ctx, 0.6, 0.18, 0.7, steel), 0, 0, 0), at(new THREE.Mesh(ctx.track(new THREE.ConeGeometry(0.28, 0.36, 4)), steel), 0, 0.27, 0));
      g.children[1].rotation.y = Math.PI / 4;
      return g;
    };
    const pins = [vee(), vee()];
    rig.add(...pins);

    // charge ponctuelle : vérin hydraulique sous la traverse, cellule de force et tête de chargement
    const ram = new THREE.Group();
    ram.add(at(cyl(ctx, 0.2, 0.2, 1.4, ctx.metal(0xc9d1d6, 0.2), 24), 0, 1.0, 0), at(cyl(ctx, 0.09, 0.09, 0.8, ctx.metal(0xe4e9ec, 0.15), 18), 0, 0.2, 0));
    ram.add(at(cyl(ctx, 0.26, 0.26, 0.3, ctx.plastic(0x2a3138, 0.5), 24), 0, -0.3, 0), at(new THREE.Mesh(ctx.track(new THREE.ConeGeometry(0.22, 0.28, 4)), steel), 0, -0.6, 0));
    ram.children[3].rotation.set(Math.PI, Math.PI / 4, 0);
    const forceLcd = display(ctx, 0.9, 0.3, 256, "#b9c7a4");
    at(forceLcd.mesh, 0, -0.3, 0.27);
    ram.add(forceLcd.mesh);
    rig.add(ram);
    // charge répartie : une file de flèches
    const arrows = Array.from({ length: 9 }, () => ctx.track(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 0.7, COLORS.amber, 0.2, 0.12)));
    for (const a of arrows) rig.add(a);

    // comparateur à cadran devant la poutre : l'aiguille donne la flèche au milieu
    const dialBody = cyl(ctx, 0.5, 0.5, 0.22, ctx.metal(0x2b3035, 0.4), 36);
    dialBody.rotation.x = Math.PI / 2;
    at(dialBody, -3.5, 0.95, 1.2);
    const dial = display(ctx, 0.84, 0.84, 256, "#f4f6f4");
    at(dial.mesh, -3.5, 0.95, 1.315);
    group.add(dialBody, dial.mesh, at(cyl(ctx, 0.06, 0.06, 0.8, steel, 12), -3.5, 0.45, 1.2));

    // armoire de commande : trois touches (appuis, chargement, matériau) et un afficheur
    const CX = 4.9;
    group.add(at(roundedBox(ctx, 1.9, 1.6, 1.1, 0.1, ctx.plastic(0xdfe4e7, 0.5)), CX, 0.9, 0));
    const ctl = display(ctx, 1.5, 0.62, 384, "#b9c7a4");
    at(ctl.mesh, CX, 1.35, 0.553);
    group.add(ctl.mesh);
    const btnMat = [0, 1, 2].map((i) => ctx.plastic([0x2f6fa8, 0xe08a00, 0x2f9e44][i], 0.4));
    const btns = btnMat.map((m, i) => {
      const b = cyl(ctx, 0.12, 0.12, 0.1, m, 20);
      b.rotation.x = Math.PI / 2;
      return at(b, CX - 0.5 + i * 0.5, 0.78, 0.58);
    });
    group.add(...btns);

    let p: BeamIn = { L: 4, b: 0.1, h: 0.2, material: 0, support: 0, load: 0, q: 10e3 };
    let k = 1;
    const dialDraw = (mm: number, limit: number) =>
      dial.draw((g, W, H) => {
        const cx = W / 2, cy = H / 2, r = W * 0.45;
        g.strokeStyle = "#14212c";
        g.fillStyle = "#14212c";
        g.lineWidth = 3;
        g.font = "600 22px system-ui, sans-serif";
        g.textAlign = "center";
        const max = Math.max(limit * 2, 1e-6);
        for (let i = 0; i <= 20; i++) {
          const a = (-225 + (270 * i) / 20) * (Math.PI / 180);
          const len = i % 5 === 0 ? 24 : 12;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          g.lineTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len));
          g.stroke();
          if (i % 5 === 0) g.fillText(sci((max * i) / 20, 2), cx + Math.cos(a) * (r - 42), cy + Math.sin(a) * (r - 42) + 7);
        }
        g.font = "600 18px system-ui, sans-serif";
        g.fillText("flèche (mm)", cx, cy + 62);
        const a = (-225 + 270 * Math.min(1, mm / max)) * (Math.PI / 180);
        g.strokeStyle = "#d6362a";
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
        g.stroke();
      });
    return {
      handles: [
        {
          id: "verin",
          label: "Vérin : pousse-le vers le bas pour augmenter la charge",
          parts: [ram],
          param: "q",
          track: () => [new THREE.Vector3(0, Y0 + 1.2, 0), new THREE.Vector3(0, Y0 + 0.2, 0)],
          reach: 0.9,
        },
        {
          id: "appui",
          label: "Appui mobile : écarte-le pour allonger la portée",
          parts: [pins[1]],
          param: "L",
          track: () => [new THREE.Vector3(2.5, 0.8, 0), new THREE.Vector3(3.5, 0.8, 0)],
          reach: 1,
        },
        { id: "touche-appuis", label: "Touche « Appuis » : appuyer pour changer de type d'appui", parts: [btns[0]], param: "support", track: () => [new THREE.Vector3(), new THREE.Vector3(1, 0, 0)], press: (v) => (v.support + 1) % SUPPORTS.length },
        { id: "touche-charge", label: "Touche « Chargement » : appuyer pour changer de type de charge", parts: [btns[1]], param: "load", track: () => [new THREE.Vector3(), new THREE.Vector3(1, 0, 0)], press: (v) => (v.load + 1) % LOADS.length },
        { id: "touche-materiau", label: "Touche « Matériau » : appuyer pour changer de matériau", parts: [btns[2]], param: "material", track: () => [new THREE.Vector3(), new THREE.Vector3(1, 0, 0)], press: (v) => (v.material + 1) % MATERIALS.length },
      ],
      apply(v: Values) {
        p = { L: v.L, b: v.b / 1000, h: v.h / 1000, material: v.material, support: v.support, load: v.load, q: v.q * 1000 };
        const a = analyse(p);
        const fy = MATERIALS[p.material].fy;
        const I = inertia(p.b, p.h);
        const th = clamp((p.h / p.L) * W, 0.1, 0.9);
        const dp = clamp((p.b / p.L) * W, 0.1, 0.9);
        k = clamp(0.6 / Math.max((a.deflection / p.L) * W, 1e-12), 1, 500);
        const X = (x: number) => (x / p.L) * W - W / 2;
        const Y = (x: number) => -(deflectionAt(p, x) / p.L) * W * k;
        for (let i = 0; i < N; i++) {
          const x = ((i + 0.5) / N) * p.L;
          const xa = Math.max(0, x - p.L / N), xb = Math.min(p.L, x + p.L / N);
          const s = segs[i];
          s.position.set(X(x), Y(x), 0);
          s.scale.set((W / N) * 1.04, th, dp);
          s.rotation.z = Math.atan2(Y(xb) - Y(xa), X(xb) - X(xa));
          const r = (momentAt(p, x) * (p.h / 2)) / I / fy;
          const c = teal.clone().lerp(amber, clamp(r / 0.7, 0, 1)).lerp(red, clamp((r - 0.7) / 0.3, 0, 1));
          (s.material as THREE.MeshStandardMaterial).color.copy(c);
          (s.material as THREE.MeshStandardMaterial).emissive.copy(a.yields ? red : c).multiplyScalar(a.yields ? 0.35 : 0.08);
        }
        const cant = p.support === 1;
        wall.visible = cant;
        wall.position.set(-W / 2 - 0.25, 0, 0);
        pins.forEach((c, i) => {
          c.position.set(i === 0 ? -W / 2 : W / 2, -Y0 + 0.18, 0); // posés sur le socle
        });
        pins[1].visible = !cant;
        pins[0].visible = !cant;
        const point = p.load === 0;
        const xr = cant ? p.L : p.L / 2;
        ram.visible = point;
        ram.position.set(X(xr), Y(xr) + th / 2 + 0.68, 0);
        arrows.forEach((ar, i) => {
          const n = p.load === 1 ? 9 : 0;
          ar.visible = i < n;
          if (i >= n) return;
          const x = (i / 8) * p.L;
          ar.position.set(X(x), Y(x) + th / 2 + 0.7, 0);
        });
        forceLcd.draw((g, Wd, H) => lcdText(g, Wd, H, (p.q / 1000).toFixed(1), "kN"));
        ctl.draw((g, _w, H) => {
          g.fillStyle = "#1e2a1a";
          g.textAlign = "left";
          g.font = `600 ${Math.round(H * 0.19)}px ui-monospace, Menlo, monospace`;
          g.fillText(`L ${p.L.toFixed(1)} m  ${(p.b * 1000).toFixed(0)}×${(p.h * 1000).toFixed(0)}`, 10, H * 0.28);
          g.fillText(SUPPORTS[p.support].slice(0, 22), 10, H * 0.52);
          g.fillText(`${LOADS[p.load].slice(0, 12)} · ${MATERIALS[p.material].name.slice(0, 10)}`, 10, H * 0.78);
        });
        dialDraw(a.deflection * 1000, a.limit * 1000);
      },
      readout() {
        const a = analyse(p);
        const m = MATERIALS[p.material];
        const mm = a.deflection * 1000;
        return [
          { label: "Flèche maximale", value: `${sci(mm)} mm (L/${sci(p.L / a.deflection, 3)})`, warn: a.deflection > a.limit },
          { label: p.support === 1 ? "Limite de service L/125" : "Limite de service L/250", value: `${sci(a.limit * 1000)} mm — ${a.deflection > a.limit ? "dépassée" : "respectée"}` },
          { label: "Moment fléchissant maximal", value: `${sci(a.moment / 1000)} kN·m` },
          { label: "Contrainte maximale σ = M·(h/2)/I", value: `${sci(a.stress / 1e6)} MPa (limite ${sci(m.fy / 1e6)} MPa)`, warn: a.stress > m.fy * 0.67 },
          { label: "Coefficient de sécurité", value: a.yields ? `${a.safety.toFixed(2)} — limite élastique DÉPASSÉE` : a.safety.toFixed(2), warn: a.safety < 1.5 },
          { label: p.support === 1 ? "Réaction à l'encastrement" : "Réaction sur chaque appui", value: `${sci(a.reaction / 1000)} kN` },
          { label: "Masse de la poutre (non comptée)", value: `${sci(m.rho * p.b * p.h * p.L)} kg` },
          { label: "Déformée affichée", value: `amplifiée ${Math.round(k)} fois` },
        ];
      },
    };
  },
};
