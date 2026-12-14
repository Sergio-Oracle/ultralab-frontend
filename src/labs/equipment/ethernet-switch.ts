import * as THREE from "three";
import { COLORS, rod, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, display, knob, roundedBox, setKnob } from "../parts";
import { forward, newSwitch, type Result, type Switch } from "../sim/switch";

const N = 8;
const PC_X = (k: number) => -3.15 + (k - 1) * 0.9;
const PORT_X = (k: number) => -2.75 + (k - 1) * 0.5;
const DST = ["Tous (diffusion)", ...Array.from({ length: N }, (_, i) => `PC ${i + 1}`)];
const mac = (k: number) => `02:00:00:00:00:0${k}`;

export const ethernetSwitch: Spec = {
  key: "switch-ethernet",
  name: "Commutateur Ethernet 24 ports",
  lab: "informatique",
  blurb: "Huit ordinateurs branchés sur un commutateur. Il apprend l'adresse MAC de chaque émetteur, puis commute les trames vers le bon port ; une adresse inconnue est inondée. Les VLAN cloisonnent les ports.",
  experiment: "Envoie une trame du PC 1 au PC 5 : le commutateur ne connaît pas le PC 5 et inonde tous les ports. Réponds du PC 5 au PC 1, puis renvoie : la trame ne sort plus que sur le port 5. Envoie une diffusion, puis sépare en deux VLAN et recommence : jusqu'où va la diffusion ? Un PC peut-il joindre l'autre VLAN ?",
  size: [8.2, 5.8, 1.4],
  center: [0, 1.35, 0],
  fit: 5.2,
  params: [
    { id: "src", label: "Émetteur", min: 1, max: N, step: 1, value: 1 },
    { id: "dst", label: "Destinataire", min: 0, max: N, step: 1, value: 5, options: DST },
    { id: "vlan", label: "VLAN", min: 0, max: 1, step: 1, value: 0, options: ["Un seul VLAN", "Deux VLAN (PC 1-4 et PC 5-8)"] },
    { id: "send", label: "Envoi (change à chaque envoi)", min: 0, max: 1, step: 1, value: 0, options: ["—", "envoyé"] },
    { id: "raz", label: "Table d'adresses (change à chaque effacement)", min: 0, max: 1, step: 1, value: 0, options: ["—", "effacée"] },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track, label } = ctx;
    const body = ctx.plastic(0xdfe5e9, 0.45);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const offM = mat(0x56636d, { rough: 0.9 });
    const greenM = mat(COLORS.green, { emissive: COLORS.green });
    const amberM = mat(COLORS.amber, { emissive: COLORS.amber });
    const tealM = mat(COLORS.teal, { emissive: COLORS.teal });
    const lampGeo = track(new THREE.SphereGeometry(0.03, 8, 6));
    // commutateur 1U : 24 prises RJ45 sur deux rangées ; les huit de la rangée du bas sont utilisées
    group.add(at(roundedBox(ctx, 6.9, 0.8, 0.9, 0.05, body), 0, 1.5, 0));
    group.add(at(block(ctx, 6.6, 0.04, 0.02, ctx.plastic(0x006fcc, 0.5)), 0, 1.86, 0.46));
    const ports: { led: THREE.Mesh; jack: THREE.Mesh }[] = [];
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < 12; c++) {
        const x = -2.75 + c * 0.5;
        const y = row ? 1.28 : 1.6;
        const jack = at(block(ctx, 0.3, 0.2, 0.05, dark), x, y, 0.46);
        const led = new THREE.Mesh(lampGeo, offM);
        led.position.set(x, y + 0.14, 0.48);
        group.add(jack, led);
        if (row === 1 && c < N) ports.push({ led, jack });
      }
    }
    group.add(at(label("Commutateur 24 ports", 0.26), 2.6, 1.95, 0.5));
    // écran de la table d'adresses
    const scr = display(ctx, 3.4, 1.3, 680, "#101c26");
    group.add(at(block(ctx, 3.6, 1.5, 0.08, dark), -1.9, 3.45, -0.1), at(scr.mesh, -1.9, 3.45, -0.05));
    // pupitre : destinataire, envoi, effacement
    group.add(at(roundedBox(ctx, 3.0, 1.3, 0.3, 0.05, body), 2.2, 3.45, -0.1));
    const kDst = at(knob(ctx, 0.22, 0.1), 1.4, 3.6, 0.05);
    group.add(kDst, at(label("Destinataire", 0.16), 1.4, 3.15, 0.1));
    const btnSend = at(block(ctx, 0.62, 0.34, 0.16, ctx.plastic(0x1f8f5a, 0.4)), 2.4, 3.65, 0.08);
    const btnRaz = at(block(ctx, 0.62, 0.34, 0.16, ctx.plastic(0xc4572e, 0.4)), 3.15, 3.65, 0.08);
    group.add(btnSend, btnRaz, at(label("Envoyer", 0.16), 2.4, 3.3, 0.14), at(label("Effacer", 0.16), 3.15, 3.3, 0.14));
    // ordinateurs et câbles
    const pcs: { g: THREE.Group; scr: THREE.Mesh; cable: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
    const cableBase = new THREE.Vector3();
    for (let k = 1; k <= N; k++) {
      const g = new THREE.Group();
      g.position.set(PC_X(k), -0.55, 0.1);
      g.add(at(block(ctx, 0.7, 0.05, 0.4, ctx.plastic(0xb9c4cb, 0.5)), 0, -0.45, 0));
      g.add(at(block(ctx, 0.14, 0.3, 0.08, ctx.plastic(0x9aa5ab, 0.5)), 0, -0.28, -0.05));
      g.add(at(block(ctx, 0.78, 0.55, 0.06, dark), 0, 0.14, 0));
      const s = at(block(ctx, 0.68, 0.45, 0.02, offM), 0, 0.14, 0.04);
      g.add(s);
      g.add(at(label(`PC ${k}`, 0.2), 0, -0.78, 0.15));
      group.add(g);
      const cm = track(ctx.plastic(0x4a6b82, 0.5));
      const a = cableBase.set(PORT_X(k), 1.28 - 0.1, 0.5).clone();
      const b = new THREE.Vector3(PC_X(k), -0.2, 0.15);
      const cable = rod(a, b, 0.025, cm, new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 1, 8)), cm));
      group.add(cable);
      pcs.push({ g, scr: s, cable, mat: cm });
    }
    const track3 = (x: number, y: number, z: number) => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = [
      ...pcs.map((p, i) => ({
        id: `pc-${i + 1}`,
        label: `PC ${i + 1} : appuie pour en faire l'émetteur`,
        parts: [p.g],
        param: "src",
        track: () => track3(PC_X(i + 1), -0.55, 0.1),
        press: () => i + 1,
      })),
      { id: "bouton-destinataire", label: "Destinataire : tourne le bouton", parts: [kDst], param: "dst", track: () => track3(1.4, 3.6, 0.05), reach: 0.9 },
      { id: "bouton-envoyer", label: "Envoyer la trame", parts: [btnSend], param: "send", track: () => track3(2.4, 3.65, 0.08), press: (v) => 1 - v.send },
      { id: "bouton-effacer", label: "Effacer la table d'adresses", parts: [btnRaz], param: "raz", track: () => track3(3.15, 3.65, 0.08), press: (v) => 1 - v.raz },
    ];
    let sw: Switch = newSwitch(N, false);
    let split = -1;
    let lastSend = 0;
    let lastRaz = 0;
    let last: { src: number; dst: number; r: Result } | null = null;
    let flash = 0;
    const draw = (src: number) => {
      scr.draw((g, _W, H) => {
        g.fillStyle = "#e8f1f7";
        g.font = `600 ${H * 0.115}px system-ui, sans-serif`;
        g.textAlign = "left";
        g.fillText("Table d'adresses MAC", 24, H * 0.14);
        g.font = `500 ${H * 0.09}px ui-monospace, Menlo, monospace`;
        const rows = [...sw.table.keys()].sort((a, b) => a - b);
        if (rows.length === 0) {
          g.fillStyle = "#8fa7b8";
          g.fillText("(vide : le commutateur ne connaît rien)", 24, H * 0.36);
        }
        rows.forEach((h, i) => {
          g.fillStyle = h === src ? "#f0b24a" : "#9fe0b0";
          g.fillText(`${mac(h)}  →  port ${sw.table.get(h)}  (VLAN ${sw.vlan[h - 1]})`, 24, H * 0.3 + i * H * 0.085);
        });
      });
    };
    const paint = () => {
      const out = last?.r.out ?? [];
      pcs.forEach((p, i) => {
        const k = i + 1;
        const live = flash > 0;
        const isSrc = live && last?.src === k;
        const isOut = live && out.includes(k);
        p.mat.color.setHex(isSrc ? COLORS.amber : isOut ? COLORS.teal : 0x4a6b82);
        p.scr.material = isSrc ? amberM : isOut ? tealM : offM;
        ports[i].led.material = isSrc || isOut ? (isSrc ? amberM : tealM) : sw.table.has(k) ? greenM : offM;
      });
    };
    return {
      handles,
      apply(v) {
        const wantSplit = v.vlan === 1 ? 1 : 0;
        if (wantSplit !== split) {
          split = wantSplit;
          sw = newSwitch(N, wantSplit === 1);
          last = null;
        }
        if (v.raz !== lastRaz) {
          lastRaz = v.raz;
          sw = newSwitch(N, wantSplit === 1);
          last = null;
        }
        if (v.send !== lastSend) {
          lastSend = v.send;
          last = { src: v.src, dst: v.dst, r: forward(sw, { src: v.src, dst: v.dst }) };
          flash = 1.6;
        }
        setKnob(kDst, v.dst / N);
        draw(v.src);
        paint();
      },
      tick(dt) {
        if (flash > 0) {
          flash -= dt;
          if (flash <= 0) paint();
        }
      },
      readout(v) {
        const rows: { label: string; value: string; warn?: boolean }[] = [{ label: "Trame à envoyer", value: `PC ${v.src} → ${v.dst === 0 ? "tous (diffusion)" : "PC " + v.dst}` }];
        rows.push({ label: "VLAN du port d'entrée", value: `${sw.vlan[v.src - 1]}` });
        if (last) {
          const r = last.r;
          const txt: Record<string, string> = {
            commutation: `commutation : la trame sort seulement sur le port ${r.out[0]}`,
            inondation: `inondation : destinataire inconnu, la trame sort sur ${r.out.length} port(s)`,
            diffusion: `diffusion : la trame sort sur ${r.out.length} port(s) du VLAN`,
            filtrage: "filtrée : la trame n'est livrée à personne",
          };
          rows.push({ label: `Dernière trame (PC ${last.src} → ${last.dst === 0 ? "tous" : "PC " + last.dst})`, value: txt[r.action], warn: r.action === "inondation" || r.action === "filtrage" });
          rows.push({ label: "Ports qui l'ont reçue", value: r.out.length ? r.out.join(", ") : "aucun" });
          rows.push({ label: "Adresse de l'émetteur", value: r.learned ? "apprise, ajoutée à la table" : "déjà connue" });
        } else rows.push({ label: "Dernière trame", value: "aucune : appuie sur « Envoyer »" });
        rows.push({ label: "Entrées dans la table", value: `${sw.table.size} sur ${N}` });
        return rows;
      },
    };
  },
};
