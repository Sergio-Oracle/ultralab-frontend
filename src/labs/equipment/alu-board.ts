import * as THREE from "three";
import { COLORS, type Spec } from "../kit";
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
  build({ group, mat, track, label }) {
    const panel = new THREE.Mesh(track(new THREE.BoxGeometry(5.4, 4.0, 0.2)), mat(COLORS.dark, { metal: 0.5 }));
    panel.position.z = -0.2;
    group.add(panel);
    const lampGeo = track(new THREE.SphereGeometry(0.17, 16, 12));
    const offM = mat(0x16222c, { rough: 0.9 });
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
    const A = row(1.4, "A", onAmber);
    const B = row(0.5, "B", onAmber);
    const R = row(-0.6, "R", onTeal);
    const flags = ["Z", "C", "N", "V"].map((n, i) => {
      const t = label(n, 0.28);
      t.position.set(-1.5 + i * 1.1, -1.5, 0.1);
      const l = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(lampGeo, offM);
      l.position.set(-1.5 + i * 1.1 + 0.4, -1.5, 0.05);
      group.add(t, l);
      return l;
    });
    const set = (lamps: typeof A, v: number) => bits(v).forEach((b, i) => (lamps[i].l.material = b ? lamps[i].on : offM));
    let a = 0, b = 0, op = 0;
    return {
      apply(v) {
        ({ a, b, op } = v as { a: number; b: number; op: number });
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
