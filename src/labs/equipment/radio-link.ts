import * as THREE from "three";
import { clearGroup, COLORS, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, cyl, display, knob, lcdText, roundedBox, setKnob } from "../parts";
import { link } from "../sim/telecom";

const GAP = 6; // distance entre les deux antennes dans le dessin
const SENS = -90; // dBm

function dish(r: number, track: <T extends { dispose(): void }>(x: T) => T, m: THREE.Material): THREE.Group {
  const f = r * 0.9; // distance focale
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const x = (i / 20) * r;
    pts.push(new THREE.Vector2(x, (x * x) / (4 * f)));
  }
  const bowl = new THREE.Mesh(track(new THREE.LatheGeometry(pts, 40)), m);
  bowl.rotation.z = -Math.PI / 2; // l'ouverture regarde vers +x
  const g = new THREE.Group();
  g.add(bowl);
  return g;
}

export const radioLink: Spec = {
  key: "liaison-radio",
  name: "Liaison radio point à point",
  lab: "telecoms",
  blurb: "Deux paraboles identiques : affaiblissement en espace libre, gain d'antenne, puissance reçue et marge par rapport à la sensibilité du récepteur (−90 dBm).",
  experiment: "Trouve la distance maximale d'une liaison à 2,4 GHz avec une parabole de 0,6 m et 20 dBm. Puis double la fréquence : de combien de dB l'affaiblissement augmente-t-il, et de combien le gain des antennes ? Observe l'ouverture du faisceau.",
  size: [9.4, 3.4, 3.6],
  center: [0, 1.1, 0],
  fit: 3.2,
  params: [
    { id: "f", label: "Fréquence", min: 0.7, max: 30, step: 0.1, value: 5, unit: "GHz" },
    { id: "d", label: "Distance", min: 0.5, max: 50, step: 0.5, value: 10, unit: "km" },
    { id: "p", label: "Puissance d'émission", min: 0, max: 50, step: 1, value: 30, unit: "dBm" },
    { id: "D", label: "Diamètre des paraboles", min: 0.3, max: 3, step: 0.1, value: 1, unit: "m" },
  ],
  build(ctx: BuildCtx) {
    const { group, track, label } = ctx;
    const metal = ctx.metal(0xd7dde1, 0.35);
    metal.side = THREE.DoubleSide;
    const holder = new THREE.Group();
    holder.rotation.y = -0.45; // vue de trois quarts : on voit l'ouverture des paraboles, pas leur tranche
    holder.updateMatrix();
    group.add(holder);
    const toContent = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(holder.matrix);
    // terrain, pylônes en treillis, paraboles sur potence
    holder.add(at(block(ctx, 8.8, 0.14, 3.4, ctx.plastic(0xb9c9b0, 0.9)), 0, -0.07, 0));
    const dyn = new THREE.Group();
    holder.add(dyn);
    const dishes: THREE.Group[] = [];
    for (const [x, dir] of [[-GAP / 2, 1], [GAP / 2, -1]] as const) {
      holder.add(at(cyl(ctx, 0.07, 0.1, 1.0, ctx.metal(0x8e9aa3, 0.4), 10), x - dir * 0.2, 0.5, 0));
      holder.add(at(block(ctx, 0.5, 0.1, 0.5, ctx.plastic(0x9aa5ab, 0.7)), x - dir * 0.2, 0.05, 0));
      const wrap = new THREE.Group();
      wrap.position.set(x - dir * 0.2, 1, 0);
      wrap.scale.x = dir;
      const inner = dish(1, track, metal);
      inner.position.x = 0.1;
      wrap.add(inner, at(cyl(ctx, 0.04, 0.04, 0.3, ctx.metal(0x6c7880, 0.4), 8), 0, 0, 0), at(block(ctx, 0.12, 0.12, 0.12, ctx.plastic(0x3a4650, 0.5)), 0.55, 0, 0));
      holder.add(wrap);
      dishes.push(inner);
    }
    const tx = label("Émetteur", 0.4);
    tx.position.set(-GAP / 2 - 0.6, 2.4, 0);
    const rx = label("Récepteur", 0.4);
    rx.position.set(GAP / 2 + 0.6, 2.4, 0);
    group.add(tx, rx);
    // pupitre de commande au premier plan : écran et quatre boutons
    const CONS = [
      { id: "f", label: "Fréquence", x: -1.35, lo: 0.7, hi: 30 },
      { id: "p", label: "Puissance", x: -0.45, lo: 0, hi: 50 },
      { id: "d", label: "Distance", x: 0.45, lo: 0.5, hi: 50 },
      { id: "D", label: "Parabole", x: 1.35, lo: 0.3, hi: 3 },
    ];
    holder.add(at(roundedBox(ctx, 3.6, 1.35, 0.6, 0.08, ctx.plastic(0xe3e8eb, 0.5)), 0, 0.68, -1.3));
    const lcd = display(ctx, 2.5, 0.45, 400, "#b9c7a4");
    holder.add(at(lcd.mesh, 0, 1.0, -0.995));
    const knobs = CONS.map((q) => at(knob(ctx, 0.2, 0.12), q.x, 0.48, -1.0));
    holder.add(...knobs);
    CONS.forEach((q) => holder.add(at(label(q.label, 0.17), q.x, 0.14, -0.92)));
    const beamMat = new THREE.MeshBasicMaterial({ color: COLORS.teal, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
    const barMat = new THREE.MeshBasicMaterial({ color: COLORS.teal });
    track(beamMat);
    track(barMat);
    const handles: HandleSpec[] = [
      ...dishes.map((d, k) => ({
        id: k ? "parabole-recepteur" : "parabole-emetteur",
        label: `Parabole ${k ? "réceptrice" : "émettrice"} : tire vers le haut pour l'agrandir`,
        parts: [d],
        param: "D",
        track: () => [toContent(k ? GAP / 2 : -GAP / 2, 1, 0), toContent(k ? GAP / 2 : -GAP / 2, 2, 0)] as [THREE.Vector3, THREE.Vector3],
        reach: 0.7,
      })),
      ...CONS.map((q, i) => ({
        id: `bouton-${q.id}`,
        label: `Bouton « ${q.label} » : tourne pour régler`,
        parts: [knobs[i]],
        param: q.id,
        track: () => [toContent(q.x, 0.48, -1.0), toContent(q.x + 1, 0.48, -1.0)] as [THREE.Vector3, THREE.Vector3],
        reach: 0.8,
      })),
    ];
    let last = link(10, 5000, 30, 1);
    return {
      handles,
      apply(v) {
        clearGroup(dyn);
        last = link(v.d, v.f * 1000, v.p, v.D, SENS);
        const r = 0.25 + v.D * 0.4; // rayon visuel de la parabole
        dishes.forEach((d) => d.scale.setScalar(r));
        CONS.forEach((q, i) => setKnob(knobs[i], (v[q.id] - q.lo) / (q.hi - q.lo)));
        lcd.draw((g, W, H) => lcdText(g, W, H, `${last.rx.toFixed(0)}`, "dBm", last.ok ? "LIAISON ÉTABLIE" : "LIAISON COUPÉE"));
        const color = last.margin >= 10 ? COLORS.teal : last.ok ? COLORS.amber : COLORS.red;
        beamMat.color.setHex(color);
        barMat.color.setHex(color);
        // faisceau : demi-angle exagéré ×3 pour rester lisible (la valeur réelle est dans les mesures)
        const half = Math.min(60, (last.beam / 2) * 3) * (Math.PI / 180);
        const far = r + GAP * Math.tan(half);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(far, r, GAP, 32, 1, true), beamMat);
        cone.rotation.z = Math.PI / 2;
        cone.position.set(0, 1, 0);
        dyn.add(cone);
        // barre de niveau reçu
        const h = Math.min(1.5, Math.max(0.06, (last.margin + 20) / 80));
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), barMat);
        bar.position.set(GAP / 2 + 1.0, h / 2, 0);
        dyn.add(bar);
      },
      readout(v) {
        return [
          { label: "Gain de chaque antenne", value: `${last.gain.toFixed(1)} dBi` },
          { label: "Ouverture du faisceau", value: `${last.beam.toFixed(1)}° à −3 dB` },
          { label: "Affaiblissement (espace libre)", value: `${last.loss.toFixed(1)} dB sur ${v.d} km` },
          { label: "Puissance reçue", value: `${last.rx.toFixed(1)} dBm` },
          { label: "Marge / sensibilité (−90 dBm)", value: `${last.margin >= 0 ? "+" : ""}${last.margin.toFixed(1)} dB`, warn: !last.ok },
          { label: "Liaison", value: last.ok ? (last.margin < 10 ? "établie, marge faible" : "établie ✓") : "coupée", warn: !last.ok || last.margin < 10 },
        ];
      },
    };
  },
};
