import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Spec, type Values } from "../kit";
import { at, block, cyl, knob, roundedBox, setKnob } from "../parts";
import { dynLine, plotFrame, sci, sphere } from "../plot";
import { ber, constellation, dbToLin, SCHEMES, ser, shannonLimitDb, simulate } from "../sim/modulation";

const NS = 600;
const CX = -1.9, CR = 1.5;
const BX0 = 0.4, BX1 = 3.5, BY0 = -1.5, BY1 = 1.5;
const bx = (db: number) => BX0 + (Math.min(20, Math.max(0, db)) / 20) * (BX1 - BX0);
const by = (b: number) => BY0 + ((Math.min(0, Math.max(-8, Math.log10(Math.max(b, 1e-12)))) + 8) / 8) * (BY1 - BY0);
const clamp = (x: number) => Math.min(CR - 0.05, Math.max(-CR + 0.05, x));
const SC = 1.2;

export const modulationLab: Spec = {
  key: "modulation",
  name: "Modulation numérique et bruit",
  lab: "telecoms",
  blurb: "Des symboles BPSK, QPSK, 16-QAM ou 64-QAM traversent un canal bruité. À gauche, ce que le récepteur reçoit (rouge : symbole mal décidé) ; à droite, le taux d'erreur théorique selon le rapport signal/bruit.",
  experiment:
    "Monte le rapport Eb/N0 : le nuage se resserre et les points rouges disparaissent. Pour un même taux d'erreur, de combien de dB la 64-QAM exige-t-elle plus que la BPSK ? Compare le débit gagné à la limite de Shannon : quelle marge reste-t-il ?",
  size: [7.6, 4.9, 0.8],
  center: [0.1, -0.3, 0],
  fit: 4.0,
  params: [
    { id: "scheme", label: "Modulation", min: 0, max: SCHEMES.length - 1, step: 1, value: 2, options: SCHEMES.map((s) => s.name) },
    { id: "snr", label: "Rapport Eb/N0", min: 0, max: 20, step: 0.5, value: 12, unit: "dB" },
    { id: "draw", label: "Tirage du bruit", min: 1, max: 99, step: 1, value: 1 },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label } = ctx;
    // analyseur de signaux de paillasse : boîtier, écran clair, commandes en bas
    group.add(at(roundedBox(ctx, 7.6, 4.9, 0.4, 0.14, ctx.plastic(0xdde3e7, 0.5)), 0.1, -0.3, -0.27));
    group.add(at(block(ctx, 7.3, 3.85, 0.02, ctx.plastic(0xf8fafb, 0.9)), 0.1, 0.08, -0.04));
    group.add(at(block(ctx, 7.3, 0.04, 0.03, ctx.plastic(0x006fcc, 0.6)), 0.1, -2.0, -0.03));
    const CTL = [
      { id: "scheme", label: "Modulation", x: -2.4, y: -2.4 },
      { id: "snr", label: "Eb/N0", x: -0.8, y: -2.4 },
    ];
    const knobs = CTL.map((q) => at(knob(ctx, 0.24, 0.14), q.x, q.y, -0.05));
    group.add(...knobs);
    CTL.forEach((q) => group.add(at(label(q.label, 0.2), q.x + 1.0, q.y, 0.03)));
    const btn = at(cyl(ctx, 0.2, 0.22, 0.12, ctx.plastic(0x006fcc, 0.4)), 1.2, -2.4, 0.0);
    btn.rotation.x = Math.PI / 2;
    group.add(btn, at(label("Nouveau tirage", 0.2), 2.45, -2.4, 0.08));
    group.add(plotFrame(ctx, CX - CR, -CR, CX + CR, CR, 2, 2));
    group.add(plotFrame(ctx, BX0, BY0, BX1, BY1, 4, 4));
    const ideal = Array.from({ length: 64 }, () => sphere(ctx, 0.035, mat(COLORS.white, { emissive: 0x666666 })));
    for (const s of ideal) group.add(s);
    const geo = ctx.track(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
    const cloud = new THREE.Points(geo, ctx.track(new THREE.PointsMaterial({ size: 0.055, vertexColors: true, sizeAttenuation: true })));
    cloud.frustumCulled = false;
    group.add(cloud);
    const curves = SCHEMES.map((s, i) => {
      const l = dynLine(ctx, 41, [COLORS.slate, COLORS.blue, COLORS.green, COLORS.amber][i], 0.3);
      l.set(Array.from({ length: 41 }, (_, k) => [bx(k * 0.5), by(ber(s.M, dbToLin(k * 0.5)))] as [number, number]), 0.01);
      group.add(l.line);
      return l;
    });
    const shannon = dynLine(ctx, 2, COLORS.red, 0.7);
    const dot = sphere(ctx, 0.08, mat(COLORS.white, { emissive: COLORS.white }));
    group.add(shannon.line, dot);
    const tag = (t: string, x: number, y: number, h = 0.2) => {
      const s = label(t, h);
      s.position.set(x, y, 0.1);
      group.add(s);
    };
    tag("symboles reçus", CX, CR + 0.2);
    tag("taux d'erreur par bit", 1.95, BY1 + 0.2);
    tag("0 dB", BX0, BY0 - 0.18);
    tag("20 dB", BX1, BY0 - 0.18);
    tag("1", BX0 - 0.15, BY1);
    tag("10⁻⁸", BX0 - 0.3, BY0);
    const sTag = label("Shannon", 0.17, "#e5604d");
    group.add(sTag);

    const P = (x: number, y: number) => new THREE.Vector3(x, y, 0.03);
    const handles: HandleSpec[] = [
      { id: "modulation", label: "Bouton « Modulation » : tourne pour changer de schéma", parts: [knobs[0]], param: "scheme", track: () => [P(CTL[0].x, CTL[0].y), P(CTL[0].x + 1, CTL[0].y)], reach: 0.8 },
      { id: "snr", label: "Bouton « Eb/N0 » : tourne pour régler le bruit", parts: [knobs[1]], param: "snr", track: () => [P(CTL[1].x, CTL[1].y), P(CTL[1].x + 1, CTL[1].y)], reach: 0.8 },
      { id: "point-de-fonctionnement", label: "Point de fonctionnement : glisse-le le long de l'axe en dB", parts: [dot], param: "snr", track: () => [P(bx(0), 0), P(bx(20), 0)], reach: 0.9 },
      { id: "tirage", label: "Bouton : un nouveau tirage de bruit", parts: [btn], param: "draw", track: () => [P(1.2, -2.4), P(2.2, -2.4)], press: (v) => (v.draw % 99) + 1 },
    ];
    let M = 16, snr = 12, draw = 1, received = simulate(16, dbToLin(12), NS, 1);
    return {
      handles,
      apply(v: Values) {
        const s = SCHEMES[v.scheme];
        setKnob(knobs[0], v.scheme / (SCHEMES.length - 1));
        setKnob(knobs[1], v.snr / 20);
        M = s.M;
        snr = v.snr;
        draw = v.draw;
        const pts = constellation(M);
        ideal.forEach((o, i) => {
          o.visible = i < pts.length;
          if (i < pts.length) o.position.set(CX + pts[i].x * SC, pts[i].y * SC, 0.01);
        });
        received = simulate(M, dbToLin(snr), NS, draw * 7919 + M);
        const pos = geo.getAttribute("position") as THREE.BufferAttribute;
        const col = geo.getAttribute("color") as THREE.BufferAttribute;
        received.forEach((r, i) => {
          pos.setXYZ(i, CX + clamp(r.got.x * SC), clamp(r.got.y * SC), 0.02);
          if (r.wrong) col.setXYZ(i, 0.9, 0.3, 0.24);
          else col.setXYZ(i, 0.09, 0.7, 0.64);
        });
        pos.needsUpdate = true;
        col.needsUpdate = true;
        curves.forEach((l, i) => ((l.line.material as THREE.LineBasicMaterial).opacity = i === v.scheme ? 1 : 0.3));
        dot.position.set(bx(snr), by(ber(M, dbToLin(snr))), 0.03);
        const k = Math.log2(M);
        const sh = shannonLimitDb(k);
        shannon.set([[bx(sh), BY0], [bx(sh), BY1]], 0.01);
        sTag.position.set(bx(sh) + 0.02, BY1 - 0.15, 0.1);
      },
      readout() {
        const k = Math.log2(M);
        const g = dbToLin(snr);
        const wrong = received.filter((r) => r.wrong).length;
        const sh = shannonLimitDb(k);
        const name = SCHEMES.find((s) => s.M === M)!.name;
        return [
          { label: "Modulation", value: `${name} : ${k} bit par symbole` },
          { label: "Taux d'erreur par bit (théorie)", value: sci(ber(M, g)), warn: ber(M, g) > 1e-3 },
          { label: "Taux d'erreur par symbole (théorie)", value: sci(ser(M, g)) },
          { label: `Symboles mal décidés sur ${NS} tirés`, value: `${wrong} (${((wrong / NS) * 100).toFixed(1)} %)`, warn: wrong > 0 },
          { label: "Débit idéal pour 1 MHz de bande", value: `${k} Mbit/s (${k} bit/s/Hz)` },
          { label: "Limite de Shannon à ce débit", value: `Eb/N0 ≥ ${sh.toFixed(2)} dB — marge de ${(snr - sh).toFixed(1)} dB` },
        ];
      },
    };
  },
};
