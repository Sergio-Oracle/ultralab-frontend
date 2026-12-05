import * as THREE from "three";
import { COLORS, type BuildCtx, type Spec, type Values } from "../kit";
import { dynLine } from "../plot";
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
  size: [8.0, 3.6, 0.6],
  fit: 3.6,
  params: [
    { id: "o1", label: "Octet 1", min: 0, max: 255, step: 1, value: 192 },
    { id: "o2", label: "Octet 2", min: 0, max: 255, step: 1, value: 168 },
    { id: "o3", label: "Octet 3", min: 0, max: 255, step: 1, value: 1 },
    { id: "o4", label: "Octet 4", min: 0, max: 255, step: 1, value: 130 },
    { id: "prefix", label: "Préfixe /n", min: 0, max: 32, step: 1, value: 26 },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, label, track } = ctx;
    const panel = new THREE.Mesh(track(new THREE.BoxGeometry(8.0, 3.6, 0.2)), mat(COLORS.dark, { metal: 0.5 }));
    panel.position.z = -0.2;
    group.add(panel);
    const lampGeo = track(new THREE.SphereGeometry(0.068, 12, 10));
    const m = {
      netOn: mat(COLORS.teal, { emissive: COLORS.teal }),
      netOff: mat(0x0d3a36, { rough: 0.9 }),
      hostOn: mat(COLORS.amber, { emissive: COLORS.amber }),
      hostOff: mat(0x4a3817, { rough: 0.9 }),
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
    const border = dynLine(ctx, 2, COLORS.amber, 0.9);
    group.add(border.line);

    let octets = [192, 168, 1, 130], prefix = 26;
    const paint = (r: number, value: number) => {
      for (let i = 0; i < 32; i++) {
        const bit = (value >>> (31 - i)) & 1;
        const net = i < prefix;
        rows[r][i].material = net ? (bit ? m.netOn : m.netOff) : bit ? m.hostOn : m.hostOff;
      }
    };
    return {
      apply(v: Values) {
        octets = [v.o1, v.o2, v.o3, v.o4];
        prefix = v.prefix;
        const s = subnet(octets, prefix);
        paint(0, toInt(octets));
        paint(1, s.mask);
        paint(2, s.network);
        paint(3, s.broadcast);
        const xb = prefix === 0 ? xOf(0) - 0.1 : prefix === 32 ? xOf(31) + 0.1 : (xOf(prefix - 1) + xOf(prefix)) / 2;
        border.set([[xb, 1.7], [xb, -1.65]], 0.06);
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
