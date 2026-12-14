import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, display, lcdText, roundedBox } from "../parts";
import { BRIDGE_BANDS, bridge } from "../sim/radiobridge";

const HALF = 4; // demi-longueur du dessin
const S = 25; // mètres par unité de hauteur

export const radioBridge: Spec = {
  key: "pont-radio",
  name: "Pont radio longue distance (5, 24 et 60 GHz)",
  lab: "telecoms",
  blurb: "Deux radios à paraboles sur des pylônes. La courbure de la Terre, un relief au milieu, la zone de Fresnel, la pluie et l'oxygène de l'air décident du débit. Le 5 GHz porte à des dizaines de kilomètres, le 60 GHz donne des gigabits sur un kilomètre.",
  experiment: "Passe à 40 km en 5 GHz avec des pylônes de 30 m : la Terre bombe. Monte les pylônes jusqu'à retrouver tout le débit. Pose une colline de 30 m au milieu. Puis essaie le 60 GHz à 2 km sous 20 mm/h de pluie : pourquoi s'effondre-t-il ?",
  size: [9.6, 4.6, 3.2],
  center: [0, 1.5, 0],
  fit: 5.6,
  params: [
    { id: "band", label: "Bande", min: 0, max: BRIDGE_BANDS.length - 1, step: 1, value: 0, options: BRIDGE_BANDS.map((b) => b.name) },
    { id: "d", label: "Distance", min: 0.5, max: 80, step: 0.5, value: 20, unit: "km" },
    { id: "D", label: "Diamètre de l'antenne", min: 0.3, max: 1.2, step: 0.1, value: 0.6, unit: "m" },
    { id: "mast", label: "Hauteur des pylônes", min: 5, max: 80, step: 5, value: 30, unit: "m" },
    { id: "obst", label: "Colline ou immeuble au milieu", min: 0, max: 80, step: 5, value: 0, unit: "m" },
    { id: "rain", label: "Pluie", min: 0, max: 100, step: 5, value: 0, unit: "mm/h" },
  ],
  build(ctx: BuildCtx) {
    const { track, label } = ctx;
    const holder = new THREE.Group();
    holder.rotation.y = -0.5; // vue de trois quarts : on voit l'ouverture des antennes
    holder.updateMatrix();
    ctx.group.add(holder);
    const group = holder;
    const toContent = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(holder.matrix);
    const white = ctx.plastic(0xeef2f4, 0.4);
    white.side = THREE.DoubleSide;
    const steel = ctx.metal(0x8e9aa3, 0.4);
    const grass = ctx.plastic(0x9dc48b, 0.95);
    const rock = ctx.plastic(0x8a9a78, 0.9);
    const ground = new THREE.Mesh(new THREE.BufferGeometry(), grass);
    group.add(ground);
    const dyn = new THREE.Group();
    group.add(dyn);
    const hill = new THREE.Mesh(track(new THREE.ConeGeometry(0.9, 1, 24)), rock);
    group.add(hill);
    const masts: { shaft: THREE.Mesh; head: THREE.Group; wrap: THREE.Group }[] = [];
    const beamMat = new THREE.MeshBasicMaterial({ color: COLORS.teal });
    const fresnelMat = new THREE.MeshBasicMaterial({ color: COLORS.teal, transparent: true, opacity: 0.16, depthWrite: false });
    track(beamMat);
    track(fresnelMat);
    for (const dir of [-1, 1]) {
      const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.07, 1, 10)), steel);
      const wrap = new THREE.Group();
      const dish = new THREE.Group();
      const disk = new THREE.Mesh(track(new THREE.CylinderGeometry(1, 1, 0.1, 32)), white); // radôme
      disk.rotation.z = Math.PI / 2;
      dish.add(disk, at(block(ctx, 0.2, 0.2, 0.2, ctx.plastic(0x2a3138, 0.5)), -0.12 * dir, 0, 0));
      wrap.add(dish);
      group.add(shaft, wrap);
      masts.push({ shaft, head: dish, wrap });
    }
    const ellipsoid = new THREE.Mesh(track(new THREE.SphereGeometry(1, 32, 16)), fresnelMat);
    const los = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 1, 8)), beamMat);
    los.rotation.z = Math.PI / 2;
    group.add(ellipsoid, los);
    const lcd = display(ctx, 2.6, 0.5, 420, "#b9c7a4");
    group.add(at(roundedBox(ctx, 3.0, 0.8, 0.5, 0.05, ctx.plastic(0xe3e8eb, 0.5)), 0, 0.4, 1.9), at(lcd.mesh, 0, 0.45, 2.16));
    const labL = label("Émetteur", 0.3);
    const labR = label("Récepteur", 0.3);
    const labK = label("", 0.28);
    group.add(labL, labR);
    void labK;
    const labD = label("20 km", 0.34);
    group.add(labD);
    const track2 = (a: [number, number, number], b: [number, number, number]) => () => [toContent(...a), toContent(...b)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      { id: "colline", label: "Colline : tire vers le haut pour la faire grandir", parts: [hill], param: "obst", track: () => [toContent(0, 0.3, 0.3), toContent(0, 2.3, 0.3)] as [THREE.Vector3, THREE.Vector3], reach: 0.8 },
      ...[-1, 1].map((dir, k) => ({
        id: k ? "pylone-recepteur" : "pylone-emetteur",
        label: `Pylône ${k ? "récepteur" : "émetteur"} : tire vers le haut pour l'agrandir`,
        parts: [masts[k].shaft],
        param: "mast",
        track: track2([dir * HALF, 0.5, 0.2], [dir * HALF, 2.5, 0.2]),
        reach: 0.8,
      })),
    ];
    let res = bridge(BRIDGE_BANDS[0], 20, 0.6, 30, 0, 0);
    return {
      handles,
      apply(v) {
        const b = BRIDGE_BANDS[v.band];
        res = bridge(b, v.d, v.D, v.mast, v.obst, v.rain);
        const bul = res.fspl > 0 ? Math.min(6, (v.d * v.d) / 67.95 / S) : 0; // bombement dessiné (en unités)
        const mastH = v.mast / S;
        const obsH = v.obst / S;
        // relief : profil terrestre bombé, extrudé sur la profondeur
        const shape = new THREE.Shape();
        shape.moveTo(-HALF - 0.8, -0.5);
        shape.lineTo(-HALF - 0.8, 0);
        for (let i = 0; i <= 40; i++) {
          const x = -HALF + (i / 40) * 2 * HALF;
          const u = x / HALF;
          shape.lineTo(x, bul * (1 - u * u));
        }
        shape.lineTo(HALF + 0.8, 0);
        shape.lineTo(HALF + 0.8, -0.5);
        shape.closePath();
        ground.geometry.dispose();
        ground.geometry = new THREE.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false });
        ground.position.z = -1;
        hill.scale.set(1, Math.max(0.01, obsH), 1);
        hill.position.set(0, bul + Math.max(0.01, obsH) / 2, 0);
        hill.visible = v.obst > 0;
        masts.forEach((m, k) => {
          const dir = k ? 1 : -1;
          m.shaft.scale.y = mastH;
          m.shaft.position.set(dir * HALF, mastH / 2, 0);
          const r = 0.16 + v.D * 0.34;
          m.head.scale.set(1, r, r);
          m.head.scale.x = 0.5;
          m.wrap.position.set(dir * HALF - dir * 0.1, mastH, 0);
          m.wrap.scale.x = -dir; // la parabole regarde l'autre pylône
        });
        labL.position.set(-HALF, mastH + 0.6, 0);
        labR.position.set(HALF, mastH + 0.6, 0);
        labD.position.set(0, mastH + 1.1, 0);
        // ligne de visée et ellipsoïde de Fresnel
        los.scale.set(1, 2 * HALF, 1);
        los.position.set(0, mastH, 0);
        const rr = Math.max(0.05, res.r1 / S);
        ellipsoid.scale.set(HALF, rr, rr);
        ellipsoid.position.set(0, mastH, 0);
        const ratio = res.clear / res.r1;
        fresnelMat.color.setHex(ratio >= 0.6 ? COLORS.teal : ratio >= 0 ? COLORS.amber : COLORS.red);
        const good = res.mbps >= 0.5 * b.maxMbps;
        beamMat.color.setHex(res.mbps === 0 ? COLORS.red : good ? COLORS.teal : COLORS.amber);
        lcd.draw((g, W, H) => lcdText(g, W, H, res.mbps > 0 ? res.mbps.toFixed(0) : "0", "Mb/s", res.mbps > 0 ? `${res.rx.toFixed(0)} dBm` : "LIAISON COUPÉE"));
        void dyn;
      },
      readout(v) {
        const b = BRIDGE_BANDS[v.band];
        const ratio = res.clear / res.r1;
        return [
          { label: "Gain de chaque antenne", value: `${res.gain.toFixed(1)} dBi` },
          { label: "Affaiblissement en espace libre", value: `${res.fspl.toFixed(1)} dB` },
          { label: "Zone de Fresnel (rayon, au milieu)", value: `${res.r1.toFixed(1)} m` },
          { label: "Dégagement au milieu (pylône − Terre − relief)", value: `${res.clear.toFixed(1)} m, soit ${Math.round(100 * ratio)} % de la zone de Fresnel`, warn: ratio < 0.6 },
          { label: "Perte due à l'obstacle", value: `${res.obstacle.toFixed(1)} dB`, warn: res.obstacle > 1 },
          { label: "Perte due à la pluie", value: `${res.rain.toFixed(1)} dB`, warn: res.rain > 3 },
          { label: "Absorption par l'oxygène", value: `${res.o2.toFixed(1)} dB`, warn: res.o2 > 10 },
          { label: "Puissance reçue", value: `${res.rx.toFixed(1)} dBm (émission ${b.txDbm} dBm)` },
          { label: "Rapport signal/bruit", value: `${res.snr.toFixed(1)} dB`, warn: res.snr < 10 },
          { label: "Débit", value: res.mbps > 0 ? `${res.mbps.toFixed(0)} Mbit/s sur ${b.bwMHz} MHz (maximum du matériel : ${b.maxMbps})` : "liaison coupée", warn: res.mbps < b.maxMbps * 0.5 },
        ];
      },
    };
  },
};
