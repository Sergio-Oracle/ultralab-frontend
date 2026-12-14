import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, cyl, display, knob, lcdText, roundedBox, setKnob } from "../parts";
import { BANDS, downlink, pointing, sepAngle } from "../sim/vsat";

const PIVOT_Y = 1.5;
const SKY = 5; // distance du satellite dans le dessin
const dirOf = (az: number, el: number) => {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); // nord = −z, est = +x
};

export const vsatTerminal: Spec = {
  key: "vsat",
  name: "Terminal VSAT et satellite géostationnaire",
  lab: "telecoms",
  blurb: "Une parabole VSAT à orienter vers un satellite géostationnaire. L'azimut et l'élévation exacts sont calculés pour le site ; chaque dixième de degré de dépointage coûte du signal, la pluie aussi.",
  experiment: "Règle la parabole sur l'azimut et l'élévation cibles : le débit apparaît. Écarte-la d'un degré : de combien de dB le signal baisse-t-il ? Fais pleuvoir à 50 mm/h : compare la bande C, la bande Ku et la bande Ka. Quelle parabole minimale tient la bande Ku sous la pluie ?",
  size: [9, 7.6, 7],
  center: [0, 3.2, 0],
  fit: 4.6,
  params: [
    { id: "lat", label: "Latitude du site", min: -40, max: 60, step: 1, value: 15, unit: "°" },
    { id: "dlon", label: "Longitude du satellite − celle du site", min: -60, max: 60, step: 1, value: 17, unit: "°" },
    { id: "band", label: "Bande de fréquences", min: 0, max: BANDS.length - 1, step: 1, value: 1, options: BANDS.map((b) => b.name) },
    { id: "D", label: "Diamètre de la parabole", min: 0.6, max: 2.4, step: 0.1, value: 1.2, unit: "m" },
    { id: "rain", label: "Pluie", min: 0, max: 80, step: 5, value: 0, unit: "mm/h" },
    { id: "az", label: "Azimut de la parabole", min: 0, max: 360, step: 0.5, value: 130, unit: "°" },
    { id: "el", label: "Élévation de la parabole", min: 0, max: 90, step: 0.5, value: 63.5, unit: "°" },
  ],
  build(ctx: BuildCtx) {
    const { group, track, label } = ctx;
    const white = ctx.plastic(0xeef2f4, 0.4);
    white.side = THREE.DoubleSide;
    const metal = ctx.metal(0x9aa5ab, 0.4);
    // socle béton, mât, tourelle
    group.add(at(block(ctx, 2.2, 0.3, 2.2, ctx.plastic(0xb9c4cb, 0.9)), 0, 0.15, 0));
    group.add(at(cyl(ctx, 0.12, 0.14, 1.2, metal, 16), 0, 0.9, 0));
    const ring = at(cyl(ctx, 0.22, 0.22, 0.12, ctx.plastic(0x2a3138, 0.5), 20), 0, 0.5, 0);
    group.add(ring);
    // parabole : paraboloïde, bras de l'illuminateur (LNB), articulation d'élévation
    const dish = new THREE.Group();
    const bowl = new THREE.Group();
    dish.add(bowl);
    dish.position.set(0, PIVOT_Y, 0);
    const feedArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 1, 8)), metal);
    feedArm.rotation.z = Math.PI / 2;
    const lnb = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.12, 0.12)), ctx.plastic(0x2a3138, 0.5));
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 12)), metal);
    hub.rotation.z = Math.PI / 2;
    dish.add(feedArm, lnb, hub);
    const joint = at(block(ctx, 0.3, 0.3, 0.3, ctx.plastic(0x2a3138, 0.5)), 0, PIVOT_Y, 0);
    group.add(dish, joint);
    // faisceau (cône du lobe principal, ouverture exagérée pour qu'on la voie) et satellite à l'endroit calculé
    const beamMat = new THREE.MeshBasicMaterial({ color: COLORS.teal, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
    track(beamMat);
    const beam = new THREE.Mesh(track(new THREE.CylinderGeometry(1, 0.02, 1, 28, 1, true)), beamMat);
    group.add(beam);
    const sat = new THREE.Group();
    sat.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.34, 0.34)), ctx.metal(0xd9b44a, 0.35)));
    for (const s of [-1, 1]) sat.add(at(block(ctx, 0.7, 0.28, 0.02, ctx.plastic(0x1f4c9a, 0.3)), s * 0.6, 0, 0), at(block(ctx, 0.3, 0.03, 0.03, metal), s * 0.25, 0, 0));
    const sd = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.02, 0.1, 16)), white);
    sd.position.set(0, -0.24, 0);
    sat.add(sd);
    group.add(sat);
    const satLabel = label("Satellite", 0.3);
    group.add(satLabel);
    // modem : boîtier avec l'écran du débit et deux boutons de réglage fin
    group.add(at(roundedBox(ctx, 3.4, 1.2, 0.9, 0.06, ctx.plastic(0xe3e8eb, 0.5)), 3.0, 0.75, 1.9));
    const lcd = display(ctx, 2.4, 0.5, 400, "#b9c7a4");
    group.add(at(lcd.mesh, 3.0, 1.05, 2.36));
    const kAz = at(knob(ctx, 0.17, 0.1), 2.4, 0.5, 2.36);
    const kEl = at(knob(ctx, 0.17, 0.1), 3.6, 0.5, 2.36);
    group.add(kAz, kEl, at(label("Azimut", 0.16), 2.4, 0.18, 2.42), at(label("Élévation", 0.16), 3.6, 0.18, 2.42));
    const ground = at(block(ctx, 9, 0.1, 6, ctx.plastic(0xc9d6bf, 0.95)), 0, -0.05, 0);
    group.add(ground);
    const dynamic = new THREE.Group();
    group.add(dynamic);
    const fixedBowl: THREE.Mesh[] = [];
    const makeBowl = (r: number) => {
      const f = r * 0.85;
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 20; i++) {
        const x = (i / 20) * r;
        pts.push(new THREE.Vector2(x, (x * x) / (4 * f)));
      }
      const m = new THREE.Mesh(track(new THREE.LatheGeometry(pts, 40)), white);
      m.rotation.z = -Math.PI / 2; // l'ouverture regarde vers +x (axe de la parabole)
      return { m, f };
    };
    let bowlMesh: THREE.Mesh | null = null;
    const track2 = (x: number, y: number, z: number, dx = 1) => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + dx, y, z)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      {
        id: "parabole",
        label: "Parabole : tire vers le haut ou le bas pour régler l'élévation",
        parts: [dish],
        param: "el",
        track: () => [new THREE.Vector3(0, PIVOT_Y + 0.4, 0.8), new THREE.Vector3(0, PIVOT_Y + 2.0, 0.8)] as [THREE.Vector3, THREE.Vector3],
        reach: 0.9,
      },
      { id: "mat", label: "Mât : tourne pour régler l'azimut", parts: [ring], param: "az", track: () => track2(0, 0.5, 0.3, 1.4), reach: 1.1 },
      { id: "bouton-azimut", label: "Azimut : tourne le bouton", parts: [kAz], param: "az", track: () => track2(2.4, 0.5, 2.36), reach: 1.2 },
      { id: "bouton-elevation", label: "Élévation : tourne le bouton", parts: [kEl], param: "el", track: () => track2(3.6, 0.5, 2.36), reach: 1.2 },
    ];
    void fixedBowl;
    let tgt = pointing(15, 17);
    let res = downlink(BANDS[1], tgt.range, tgt.el, 1.2, 0, 0);
    let miss = 0;
    return {
      handles,
      apply(v) {
        tgt = pointing(v.lat, v.dlon);
        miss = sepAngle(v.az, v.el, tgt.az, tgt.el);
        const b = BANDS[v.band];
        res = downlink(b, tgt.range, tgt.el, v.D, v.rain, miss);
        const r = 0.7 + v.D * 0.45;
        // parabole et orientation : l'axe +x de la parabole est tourné vers (azimut, élévation)
        if (bowlMesh) {
          dish.remove(bowlMesh);
          bowlMesh.geometry.dispose();
        }
        const { m, f } = makeBowl(r);
        bowlMesh = m;
        dish.add(m);
        feedArm.scale.y = f * 0.95;
        feedArm.position.set(f * 0.475, 0, 0);
        lnb.position.set(f * 0.95, 0, 0);
        hub.position.set(0.02, 0, 0);
        const d = dirOf(v.az, v.el);
        dish.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d);
        setKnob(kAz, v.az / 360);
        setKnob(kEl, v.el / 90);
        ring.rotation.y = (-v.az * Math.PI) / 180;
        // satellite
        const td = dirOf(tgt.az, Math.max(2, tgt.el));
        sat.position.copy(td.multiplyScalar(SKY)).add(new THREE.Vector3(0, PIVOT_Y, 0));
        satLabel.position.copy(sat.position).add(new THREE.Vector3(0, 0.75, 0));
        // faisceau : cône dans la direction visée, demi-ouverture exagérée ×4
        const half = Math.min(25, (res.beam / 2) * 4) * (Math.PI / 180);
        const L = SKY;
        beam.scale.set(Math.tan(half) * L + 0.02, L, Math.tan(half) * L + 0.02);
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().negate());
        beam.position.copy(d.clone().multiplyScalar(L / 2)).add(new THREE.Vector3(0, PIVOT_Y, 0));
        const locked = res.mbps > 0 && miss < res.beam / 2;
        beamMat.color.setHex(locked ? COLORS.teal : res.mbps > 0 ? COLORS.amber : COLORS.red);
        lcd.draw((g, W, H) => lcdText(g, W, H, res.mbps > 0 ? res.mbps.toFixed(0) : "0", "Mb/s", res.mbps > 0 ? res.modcod ?? "" : tgt.el < 5 ? "SATELLITE INVISIBLE" : "PAS DE SIGNAL"));
        void dynamic;
      },
      readout(v) {
        const b = BANDS[v.band];
        const hidden = tgt.el < 5;
        return [
          { label: "Satellite : direction à viser", value: hidden ? `sous l'horizon (élévation ${tgt.el.toFixed(1)}°) : invisible depuis ce site` : `azimut ${tgt.az.toFixed(1)}°, élévation ${tgt.el.toFixed(1)}°`, warn: hidden },
          { label: "Distance au satellite", value: `${Math.round(tgt.range).toLocaleString("fr-FR")} km (délai aller ≈ ${((tgt.range / 299792.458) * 1000).toFixed(0)} ms)` },
          { label: "Parabole pointée", value: `azimut ${v.az.toFixed(1)}°, élévation ${v.el.toFixed(1)}°` },
          { label: "Dépointage", value: `${miss.toFixed(2)}° pour une ouverture de ${res.beam.toFixed(2)}° (perte ${res.miss.toFixed(1)} dB)`, warn: miss > res.beam / 2 },
          { label: `Gain de la parabole (${b.name.split(" (")[0]})`, value: `${res.gain.toFixed(1)} dBi` },
          { label: "Affaiblissement en espace libre", value: `${res.fspl.toFixed(1)} dB` },
          { label: "Affaiblissement dû à la pluie", value: `${res.rain.toFixed(1)} dB`, warn: res.rain > 3 },
          { label: "Rapport signal/bruit (C/N)", value: `${res.cn.toFixed(1)} dB` },
          { label: "Modulation retenue (DVB-S2)", value: res.modcod ?? "aucune : signal trop faible", warn: !res.modcod },
          { label: "Débit utile", value: `${res.mbps.toFixed(1)} Mbit/s (canal de 27,5 Mbaud)`, warn: res.mbps === 0 },
        ];
      },
    };
  },
};
