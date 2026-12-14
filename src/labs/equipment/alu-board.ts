import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, cyl, display, knob, lcdText, roundedBox, setKnob } from "../parts";
import { alu, asciiOf, bits, hex, OPS } from "../sim/alu";

export const aluBoard: Spec = {
  key: "ual",
  name: "Unité arithmétique et logique 8 bits",
  lab: "informatique",
  blurb: "Deux registres A et B, une opération, un résultat et les indicateurs du processeur (Z, C, N, V). Chaque lampe est un bit.",
  experiment: "Additionne 200 + 100 : le résultat tient sur 8 bits, la retenue C s'allume. Puis 127 + 1 : pourquoi l'indicateur V (débordement signé) s'allume-t-il alors que C reste éteint ? Soustrais 5 − 5, puis 3 − 5.",
  size: [5.4, 4.0, 0.6],
  fit: 3.0,
  params: [
    { id: "a", label: "Registre A", min: 0, max: 255, step: 1, value: 200 },
    { id: "b", label: "Registre B", min: 0, max: 255, step: 1, value: 100 },
    { id: "op", label: "Opération", min: 0, max: OPS.length - 1, step: 1, value: 3, options: OPS },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track, label } = ctx;
    // carte d'étude : boîtier clair, bascules sous chaque lampe (comme sur un banc de logique), bouton d'opération
    group.add(at(roundedBox(ctx, 5.4, 4.0, 0.3, 0.12, ctx.plastic(0xe6ebee, 0.5)), 0, 0, -0.2));
    group.add(at(block(ctx, 4.5, 0.05, 0.04, ctx.plastic(0x006fcc, 0.5)), 0, 1.88, -0.02));
    const lampGeo = track(new THREE.SphereGeometry(0.17, 16, 12));
    const offM = mat(0x56636d, { rough: 0.9 });
    const onAmber = mat(COLORS.amber, { emissive: COLORS.amber });
    const onTeal = mat(COLORS.teal, { emissive: COLORS.teal });
    const onRed = mat(COLORS.red, { emissive: COLORS.red });
    const row = (y: number, name: string, on: THREE.Material) => {
      const t = label(name, 0.34);
      t.position.set(-2.3, y, 0.1);
      group.add(t);
      return Array.from({ length: 8 }, (_, i) => {
        const l = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(lampGeo, offM);
        l.position.set(-1.5 + i * 0.5, y, 0.05);
        group.add(l);
        return { l, on };
      });
    };
    const A = row(1.5, "A", onAmber);
    const B = row(0.45, "B", onAmber);
    const R = row(-0.75, "R", onTeal);
    // bascules : levier incliné vers le haut = bit à 1
    const swBase = ctx.plastic(0x2a3138, 0.5);
    const swLever = ctx.metal(0xb8c2c8, 0.3);
    const levers: THREE.Mesh[][] = [];
    const bank = (y: number) => {
      const out: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const base = at(block(ctx, 0.3, 0.2, 0.12, swBase), -1.5 + i * 0.5, y, 0.02);
        const lever = at(cyl(ctx, 0.05, 0.07, 0.3, swLever, 12), -1.5 + i * 0.5, y, 0.12);
        lever.geometry.translate(0, 0.14, 0);
        group.add(base, lever);
        out.push(lever);
      }
      levers.push(out);
    };
    bank(1.05);
    bank(0);
    const flags = ["Z", "C", "N", "V"].map((n, i) => {
      const t = label(n, 0.28);
      t.position.set(-1.9 + i * 0.95, -1.3, 0.1);
      const l = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(lampGeo, offM);
      l.position.set(-1.9 + i * 0.95 + 0.35, -1.3, 0.05);
      group.add(t, l);
      return l;
    });
    const opKnob = at(knob(ctx, 0.3, 0.14), 2.0, -1.35, 0.02);
    group.add(opKnob, at(label("Opération", 0.2), 2.0, -1.8, 0.08));
    const lcd = display(ctx, 2.2, 0.4, 352, "#b9c7a4");
    group.add(at(lcd.mesh, -0.25, -1.75, 0.04));
    const opLevel = (v: number) => v / (OPS.length - 1);
    const spot = (x: number, y: number) => () => [new THREE.Vector3(x, y, 0.1), new THREE.Vector3(x + 1, y, 0.1)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [];
    (["a", "b"] as const).forEach((reg, k) => {
      levers[k].forEach((lv, i) => {
        handles.push({
          id: `bascule-${reg}${i}`,
          label: `Bascule ${reg.toUpperCase()} bit ${7 - i} : appuie pour inverser`,
          parts: [lv],
          param: reg,
          track: spot(-1.5 + i * 0.5, k ? 0 : 1.05),
          press: (v) => v[reg] ^ (1 << (7 - i)),
        });
      });
    });
    handles.push({ id: "operation", label: "Opération : tourne le bouton", parts: [opKnob], param: "op", track: spot(2.0, -1.35), reach: 0.9 });
    const set = (lamps: typeof A, v: number) => bits(v).forEach((b, i) => (lamps[i].l.material = b ? lamps[i].on : offM));
    let a = 0, b = 0, op = 0;
    return {
      handles,
      apply(v) {
        ({ a, b, op } = v as { a: number; b: number; op: number });
        levers[0].forEach((lv, i) => (lv.rotation.x = bits(a)[i] ? -0.55 : 0.55));
        levers[1].forEach((lv, i) => (lv.rotation.x = bits(b)[i] ? -0.55 : 0.55));
        setKnob(opKnob, opLevel(op));
        lcd.draw((g, W, H) => lcdText(g, W, H, OPS[op], "", "OPÉRATION"));
        const r = alu(a, b, op);
        set(A, a);
        set(B, b);
        set(R, r.result);
        [r.zero, r.carry, r.negative, r.overflow].forEach((f, i) => (flags[i].material = f ? onRed : offM));
      },
      readout() {
        const r = alu(a, b, op);
        const bin = (x: number) => bits(x).join("");
        return [
          { label: "A", value: `${bin(a)} = ${a} (0x${hex(a)})` },
          { label: `B  (${OPS[op]})`, value: `${bin(b)} = ${b} (0x${hex(b)})` },
          { label: "Résultat R", value: `${bin(r.result)} = ${r.result} (0x${hex(r.result)}) · signé ${r.result > 127 ? r.result - 256 : r.result} · « ${asciiOf(r.result)} »` },
          { label: "Indicateurs", value: `Z=${+r.zero} C=${+r.carry} N=${+r.negative} V=${+r.overflow}`, warn: r.carry || r.overflow },
        ];
      },
    };
  },
};
