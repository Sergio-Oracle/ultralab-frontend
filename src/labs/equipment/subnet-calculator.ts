import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Spec, type Values } from "../kit";
import { at, block, knob, roundedBox, setKnob } from "../parts";
import { category, subnet, subnetCount, toDotted, toInt } from "../sim/subnet";

const GAP = 0.17;
const OG = 0.15;
const BASE = -2.55;
const xOf = (bit: number) => BASE + bit * GAP + Math.floor(bit / 8) * OG;
const ROWS = [1.3, 0.45, -0.4, -1.25];

export const subnetCalculator: Spec = {
  key: "cidr",
  name: "Adressage IPv4 et sous-réseaux (CIDR)",
  lab: "reseaux",
  blurb: "Une adresse IPv4 et un masque en notation /n, en 32 lampes (une par bit). Turquoise : bits du réseau ; jaune : bits des machines. La ligne jaune est la frontière fixée par le préfixe.",
  experiment:
    "Pour 192.168.1.130/26, retrouve l'adresse du réseau (.128) et de diffusion (.191). Combien de machines tiennent dans un /26, un /27 ? Quel préfixe faut-il au minimum pour 100 machines ? Pourquoi deux machines ne peuvent-elles pas porter l'adresse du réseau et de diffusion ?",
  size: [8.0, 4.5, 0.6],
  center: [0, -0.4, 0],
  fit: 4.0,
  params: [
    { id: "o1", label: "Octet 1", min: 0, max: 255, step: 1, value: 192 },
    { id: "o2", label: "Octet 2", min: 0, max: 255, step: 1, value: 168 },
    { id: "o3", label: "Octet 3", min: 0, max: 255, step: 1, value: 1 },
    { id: "o4", label: "Octet 4", min: 0, max: 255, step: 1, value: 130 },
    { id: "prefix", label: "Préfixe /n", min: 0, max: 32, step: 1, value: 26 },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label, track } = ctx;
    // tableau de bits : boîtier clair, une lampe par bit, bascules sur la ligne d'adresse, règle de masque, boutons d'octet
    group.add(at(roundedBox(ctx, 8.0, 4.5, 0.3, 0.12, ctx.plastic(0xe6ebee, 0.5)), 0, -0.4, -0.2));
    group.add(at(block(ctx, 7.6, 3.0, 0.02, ctx.plastic(0xf8fafb, 0.9)), 0.1, 0.0, -0.04));
    const lampGeo = track(new THREE.SphereGeometry(0.068, 12, 10));
    const m = {
      netOn: mat(COLORS.teal, { emissive: COLORS.teal }),
      netOff: mat(0x6b8f8a, { rough: 0.9 }),
      hostOn: mat(COLORS.amber, { emissive: COLORS.amber }),
      hostOff: mat(0xa89468, { rough: 0.9 }),
    };
    const names = ["Adresse IP", "Masque", "Réseau", "Diffusion"];
    const rows = ROWS.map((y, r) => {
      const t = label(names[r], 0.3);
      t.position.set(-3.3, y, 0.1);
      group.add(t);
      return Array.from({ length: 32 }, (_, i) => {
        const l = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(lampGeo, m.netOff);
        l.position.set(xOf(i), y, 0.05);
        group.add(l);
        return l;
      });
    });
    const border = at(block(ctx, 0.07, 3.3, 0.06, mat(COLORS.amber, { emissive: 0x7a5200 })), xOf(26), 0, 0.08);
    group.add(border);
    const swBase = ctx.plastic(0x2a3138, 0.5);
    const swTab = ctx.metal(0xb8c2c8, 0.3);
    const tabs = Array.from({ length: 32 }, (_, i) => {
      const t = at(block(ctx, 0.11, 0.22, 0.1, swTab), xOf(i), ROWS[0] + 0.36, 0.04);
      group.add(at(block(ctx, 0.14, 0.12, 0.04, swBase), xOf(i), ROWS[0] + 0.36, 0.0), t);
      return t;
    });
    const OC = [0, 1, 2, 3].map((k) => ({ id: `o${k + 1}`, x: xOf(8 * k + 3.5) }));
    const knobs = OC.map((q) => at(knob(ctx, 0.22, 0.12), q.x, -2.0, -0.04));
    group.add(...knobs);
    OC.forEach((q, k) => group.add(at(label(`Octet ${k + 1}`, 0.18), q.x, -2.45, 0.06)));
    const P = (x: number, y: number) => new THREE.Vector3(x, y, 0.1);
    const handles: HandleSpec[] = [
      { id: "masque", label: "Règle de masque : glisse la frontière réseau / machines", parts: [border], param: "prefix", track: () => [P(xOf(0) - 0.1, 0), P(xOf(31) + 0.1, 0)], ends: [0, 32], reach: 1.3 },
      ...tabs.map((t, i) => {
        const k = `o${Math.floor(i / 8) + 1}`;
        return { id: `bit-${i}`, label: `Bit ${i + 1} de l'adresse : touche pour l'inverser`, parts: [t], param: k, track: () => [P(xOf(i), 0), P(xOf(i) + 1, 0)] as [THREE.Vector3, THREE.Vector3], press: (v: Values) => v[k] ^ (1 << (7 - (i % 8))) };
      }),
      ...OC.map((q, k) => ({ id: `octet-${k + 1}`, label: `Bouton « Octet ${k + 1} » : tourne pour régler`, parts: [knobs[k]], param: q.id, track: () => [P(q.x, -2.0), P(q.x + 1, -2.0)] as [THREE.Vector3, THREE.Vector3], reach: 0.8 })),
    ];
    let octets = [192, 168, 1, 130], prefix = 26;
    const paint = (r: number, value: number) => {
      for (let i = 0; i < 32; i++) {
        const bit = (value >>> (31 - i)) & 1;
        const net = i < prefix;
        rows[r][i].material = net ? (bit ? m.netOn : m.netOff) : bit ? m.hostOn : m.hostOff;
      }
    };
    return {
      handles,
      apply(v: Values) {
        octets = [v.o1, v.o2, v.o3, v.o4];
        octets.forEach((o, k) => setKnob(knobs[k], o / 255));
        tabs.forEach((t, i) => (t.rotation.x = (octets[Math.floor(i / 8)] >> (7 - (i % 8))) & 1 ? -0.5 : 0.5));
        prefix = v.prefix;
        const s = subnet(octets, prefix);
        paint(0, toInt(octets));
        paint(1, s.mask);
        paint(2, s.network);
        paint(3, s.broadcast);
        const xb = prefix === 0 ? xOf(0) - 0.1 : prefix === 32 ? xOf(31) + 0.1 : (xOf(prefix - 1) + xOf(prefix)) / 2;
        border.position.x = xb;
      },
      readout() {
        const s = subnet(octets, prefix);
        const ip = toInt(octets);
        const reserved = prefix <= 30 && (ip === s.network || ip === s.broadcast);
        return [
          { label: "Adresse / masque", value: `${octets.join(".")}/${prefix} — ${toDotted(s.mask)}` },
          { label: "Adresse du réseau", value: toDotted(s.network) },
          { label: "Adresse de diffusion", value: toDotted(s.broadcast) },
          { label: "Plage utilisable", value: `${toDotted(s.first)} → ${toDotted(s.last)}` },
          { label: "Machines adressables", value: `${s.hosts.toLocaleString("fr-FR")}${prefix === 31 ? " (liaison point à point, RFC 3021)" : prefix === 32 ? " (une seule machine)" : ""}` },
          { label: "Nature de l'adresse", value: category(ip) },
          { label: "Cette adresse sur une machine", value: reserved ? `interdite : c'est l'adresse ${ip === s.network ? "du réseau" : "de diffusion"}` : "possible", warn: reserved },
          { label: "Découpe d'un /24 à ce préfixe", value: prefix >= 24 ? `${subnetCount(24, prefix)} sous-réseaux de ${s.hosts} machines` : "préfixe plus court qu'un /24" },
        ];
      },
    };
  },
};
