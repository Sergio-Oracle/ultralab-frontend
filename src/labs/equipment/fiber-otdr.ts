import * as THREE from "three";
import { COLORS, rod, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, cyl, display, lcdText, roundedBox } from "../parts";
import { budget, otdr, TRANSCEIVERS } from "../sim/fiber";

const X0 = -3.6;
const X1 = 3.6;
const CABLE_Y = -1.3;

export const fiberOtdr: Spec = {
  key: "fibre-otdr",
  name: "Liaison en fibre optique et réflectomètre OTDR",
  lab: "telecoms",
  blurb: "Deux modules optiques 10 Gbit/s reliés par une fibre, avec ses soudures et ses connecteurs. Le budget de puissance donne la marge ; l'OTDR dessine la fibre et montre chaque événement, jusqu'à la cassure.",
  experiment: "Choisis le module 10GBASE-LR (1310 nm) et allonge la fibre à 30 km : la marge devient négative. Passe en 1550 nm : pourquoi la fibre atténue-t-elle moins ? Ajoute des soudures et des connecteurs, repère-les sur la trace de l'OTDR. Casse la fibre : où et comment l'OTDR la montre-t-il ?",
  size: [9.2, 5.8, 2.2],
  center: [0, 1.0, 0],
  fit: 5.0,
  params: [
    { id: "trx", label: "Module optique", min: 0, max: TRANSCEIVERS.length - 1, step: 1, value: 1, options: TRANSCEIVERS.map((t) => t.name) },
    { id: "L", label: "Longueur de la fibre", min: 0.1, max: 80, step: 0.1, value: 10, unit: "km" },
    { id: "sp", label: "Soudures par fusion", min: 0, max: 40, step: 1, value: 2 },
    { id: "co", label: "Paires de connecteurs", min: 0, max: 10, step: 1, value: 2 },
    { id: "cut", label: "Cassure à (0 = fibre intacte)", min: 0, max: 80, step: 0.5, value: 0, unit: "km" },
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track, label } = ctx;
    const body = ctx.plastic(0xe3e8eb, 0.5);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const yellow = ctx.plastic(0xf2c230, 0.5);
    const bright = ctx.metal(0xc4ccd1, 0.28);
    // OTDR : boîtier orange et gris, grand écran, sortie de fibre à droite
    group.add(at(roundedBox(ctx, 4.6, 2.9, 0.7, 0.1, ctx.plastic(0xe9eef1, 0.5)), -2.2, 2.0, -0.1));
    group.add(at(block(ctx, 4.7, 0.1, 0.5, ctx.plastic(0xe0702a, 0.5)), -2.2, 3.5, -0.05));
    const scr = display(ctx, 3.7, 2.2, 740, "#0e1a24");
    group.add(at(scr.mesh, -2.5, 2.05, 0.27));
    group.add(at(label("Réflectomètre OTDR", 0.28), -2.2, 3.85, 0.1));
    for (let i = 0; i < 4; i++) group.add(at(block(ctx, 0.3, 0.2, 0.06, dark), -0.1, 2.9 - i * 0.45, 0.3));
    // module de puissance mesurée (côté réception)
    group.add(at(roundedBox(ctx, 2.1, 1.3, 0.6, 0.08, body), 3.0, 2.3, -0.05));
    const pm = display(ctx, 1.7, 0.6, 340, "#b9c7a4");
    group.add(at(pm.mesh, 3.0, 2.4, 0.27), at(label("Puissance reçue", 0.2), 3.0, 1.8, 0.3));
    const lampOn = mat(COLORS.green, { emissive: COLORS.green });
    const lampRed = mat(COLORS.red, { emissive: COLORS.red });
    const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.07, 12, 8)), lampOn);
    lamp.position.set(3.6, 2.78, 0.3);
    group.add(lamp);
    // modules SFP à chaque bout : boîtier métallique, levier de verrouillage, deux ports LC
    const sfp = (x: number, name: string) => {
      const g = new THREE.Group();
      g.position.set(x, CABLE_Y, 0.2);
      g.add(at(block(ctx, 0.9, 0.55, 1.0, ctx.plastic(0x4a565f, 0.45)), 0, 0, 0), at(block(ctx, 0.8, 0.45, 0.9, bright), 0, 0, 0.1), at(block(ctx, 0.5, 0.06, 0.4, ctx.plastic(0x1f8fdc, 0.4)), 0, 0.3, 0.4));
      g.add(at(block(ctx, 0.16, 0.12, 0.12, dark), -0.18, 0, 0.55), at(block(ctx, 0.16, 0.12, 0.12, dark), 0.18, 0, 0.55));
      g.add(at(label(name, 0.22), 0, 0.65, 0.2));
      group.add(g);
      return g;
    };
    const tx = sfp(X0 - 0.5, "Émetteur");
    const rx = sfp(X1 + 0.5, "Récepteur");
    // bobine de fibre au milieu : la longueur de câble enroulé grandit avec la longueur
    const spoolR = 0.8;
    const spool = new THREE.Group();
    spool.position.set(0, CABLE_Y + 0.55, 0.2);
    for (const z of [-0.45, 0.45]) {
      const fl = new THREE.Mesh(track(new THREE.CylinderGeometry(spoolR, spoolR, 0.08, 32)), z > 0 ? ctx.glass(0.3, 0xcfd8de) : ctx.plastic(0x3a444c, 0.5));
      fl.rotation.x = Math.PI / 2;
      fl.position.z = z;
      spool.add(fl);
    }
    const core = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 24)), ctx.plastic(0x8a959c, 0.5));
    core.rotation.x = Math.PI / 2;
    spool.add(core);
    const wound = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 32)), yellow);
    wound.rotation.x = Math.PI / 2;
    spool.add(wound);
    group.add(spool);
    const dyn = new THREE.Group();
    group.add(dyn);
    const cableMats = { ok: track(ctx.plastic(0xf2c230, 0.5)), cut: track(ctx.plastic(0x8a959c, 0.5)) };
    const spark = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 8)), lampRed);
    spark.visible = false;
    group.add(spark);
    const spot = (x: number, y: number, z = 0.3) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    const scissors = at(cyl(ctx, 0.12, 0.12, 0.5, ctx.plastic(0xc4572e, 0.4), 12), 0, CABLE_Y + 1.4, 0.7);
    scissors.rotation.z = Math.PI / 2;
    group.add(scissors, at(label("Couper la fibre", 0.2), 0, CABLE_Y + 1.8, 0.7));
    const handles: HandleSpec[] = [
      { id: "bobine", label: "Bobine : tire à droite pour allonger la fibre", parts: [spool], param: "L", track: spot(0, CABLE_Y + 0.55, 0.2), reach: 1.4 },
      { id: "module-emetteur", label: "Module optique : appuie pour changer de modèle", parts: [tx, rx], param: "trx", track: spot(X0 - 0.5, CABLE_Y, 0.2), press: (v) => (v.trx + 1) % TRANSCEIVERS.length },
      { id: "ciseaux", label: "Appuie pour casser la fibre (ou la réparer)", parts: [scissors], param: "cut", track: spot(0, CABLE_Y + 1.4, 0.7), press: (v) => (v.cut > 0 ? 0 : Math.max(0.5, Math.round(v.L) / 2)) },
    ];
    let v0 = { trx: 1, L: 10, sp: 2, co: 2, cut: 0 } as Record<string, number>;
    const bud = () => budget(TRANSCEIVERS[v0.trx], v0.L, v0.sp, v0.co, v0.cut);
    return {
      handles,
      apply(v) {
        v0 = v;
        const t = TRANSCEIVERS[v.trx];
        const b = bud();
        // câble : tronçon jaune de l'émetteur à la bobine, puis de la bobine au récepteur ; gris après la cassure
        clearDyn();
        const a1 = new THREE.Vector3(X0 - 0.5, CABLE_Y, 0.75);
        const a2 = new THREE.Vector3(-spoolR, CABLE_Y, 0.75);
        const b1 = new THREE.Vector3(spoolR, CABLE_Y, 0.75);
        const b2 = new THREE.Vector3(X1 + 0.5, CABLE_Y, 0.75);
        const frac = b.cut ? v.cut / v.L : 1;
        const cx = X0 + (X1 - X0) * frac;
        const seg = (p: THREE.Vector3, q: THREE.Vector3, m: THREE.Material) => dyn.add(rod(p, q, 0.04, m, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8), m)));
        const cutPt = (x: number) => new THREE.Vector3(x, CABLE_Y, 0.75);
        const parts: [THREE.Vector3, THREE.Vector3][] = [[a1, a2], [b1, b2]];
        for (const [p, q] of parts) {
          if (!b.cut) seg(p, q, cableMats.ok);
          else if (cx >= q.x) seg(p, q, cableMats.ok);
          else if (cx <= p.x) seg(p, q, cableMats.cut);
          else {
            seg(p, cutPt(cx - 0.05), cableMats.ok);
            seg(cutPt(cx + 0.05), q, cableMats.cut);
          }
        }
        spark.visible = b.cut;
        spark.position.set(cx, CABLE_Y, 0.8);
        // soudures (manchons) et connecteurs le long du câble
        const nS = Math.min(v.sp, 14);
        for (let i = 1; i <= nS; i++) {
          const x = X0 + ((X1 - X0) * i) / (nS + 1);
          if (Math.abs(x) < spoolR + 0.1) continue;
          dyn.add(at(block(ctx, 0.12, 0.1, 0.1, ctx.plastic(0x4a9ae0, 0.4)), x, CABLE_Y, 0.75));
        }
        const nC = Math.min(v.co, 10);
        for (let i = 1; i < nC; i++) {
          const x = X0 + ((X1 - X0) * i) / nC;
          if (Math.abs(x) < spoolR + 0.1) continue;
          dyn.add(at(block(ctx, 0.2, 0.18, 0.16, dark), x, CABLE_Y, 0.75));
        }
        wound.scale.set(1 + Math.min(0.5, v.L / 160), 1, 1 + Math.min(0.5, v.L / 160));
        // écran OTDR
        const tr = otdr(t, v.L, v.sp, v.co, v.cut);
        const endX = tr[tr.length - 1].x;
        scr.draw((g, W, H) => {
          const L = 70;
          const R = W - 24;
          const T = 60;
          const B = H - 80;
          g.strokeStyle = "#274456";
          g.lineWidth = 1;
          for (let i = 0; i <= 10; i++) {
            g.beginPath();
            g.moveTo(L + ((R - L) * i) / 10, T);
            g.lineTo(L + ((R - L) * i) / 10, B);
            g.stroke();
          }
          for (let j = 0; j <= 6; j++) {
            g.beginPath();
            g.moveTo(L, T + ((B - T) * j) / 6);
            g.lineTo(R, T + ((B - T) * j) / 6);
            g.stroke();
          }
          g.fillStyle = "#8fb3c8";
          g.font = `500 ${H * 0.045}px system-ui, sans-serif`;
          g.textAlign = "right";
          for (let j = 0; j <= 6; j += 2) g.fillText(`${-5 * j} dB`, L - 6, T + ((B - T) * j) / 6 + 5);
          g.textAlign = "center";
          for (let i = 0; i <= 10; i += 2) g.fillText(`${((endX * i) / 10).toFixed(endX < 2 ? 2 : 0)} km`, L + ((R - L) * i) / 10, B + H * 0.06);
          g.strokeStyle = "#6fe08a";
          g.lineWidth = 3;
          g.beginPath();
          tr.forEach((p, i) => {
            const x = L + ((R - L) * p.x) / endX;
            const y = T + ((B - T) * -p.y) / 30;
            if (i) g.lineTo(x, y);
            else g.moveTo(x, y);
          });
          g.stroke();
          g.fillStyle = "#e8f1f7";
          g.textAlign = "left";
          g.font = `600 ${H * 0.055}px system-ui, sans-serif`;
          g.fillText(`${t.nm} nm · ${v.L.toFixed(1)} km${b.cut ? " · CASSURE à " + v.cut + " km" : ""}`, L, 36);
          g.font = `500 ${H * 0.05}px system-ui, sans-serif`;
          g.fillStyle = "#8fb3c8";
          g.fillText(`${t.alpha} dB/km · ${v.sp} soudure(s) · ${v.co} paire(s) de connecteurs`, L, H - 24);
        });
        pm.draw((g, W, H) => lcdText(g, W, H, b.cut ? "—" : b.rx.toFixed(1), b.cut ? "" : "dBm", b.cut ? "AUCUNE LUMIÈRE" : b.margin >= 0 ? "LIAISON OK" : "SIGNAL TROP FAIBLE"));
        lamp.material = !b.cut && b.margin >= 0 ? lampOn : lampRed;
      },
      readout() {
        const t = TRANSCEIVERS[v0.trx];
        const b = bud();
        const out: { label: string; value: string; warn?: boolean }[] = [
          { label: "Module", value: `${t.name} : émission ${t.txDbm} dBm, sensibilité ${t.rxSens} dBm` },
          { label: `Fibre (${t.alpha} dB/km)`, value: `${b.fiber.toFixed(2)} dB` },
          { label: "Soudures (0,1 dB chacune)", value: `${b.splices.toFixed(1)} dB` },
          { label: "Connecteurs (0,5 dB par paire)", value: `${b.connectors.toFixed(1)} dB` },
          { label: "Perte totale", value: `${b.total.toFixed(2)} dB` },
        ];
        if (b.cut) out.push({ label: "Puissance reçue", value: `aucune lumière : la fibre est cassée à ${v0.cut} km`, warn: true });
        else {
          out.push({ label: "Puissance reçue", value: `${b.rx.toFixed(1)} dBm` });
          out.push({ label: "Marge avant coupure", value: `${b.margin >= 0 ? "+" : ""}${b.margin.toFixed(1)} dB`, warn: b.margin < 3 });
        }
        if (b.overReach) out.push({ label: "Portée normalisée", value: `dépassée (${t.reach} km) : la dispersion dégrade le signal même avec une marge positive`, warn: true });
        return out;
      },
    };
    function clearDyn() {
      for (const c of [...dyn.children]) {
        (c as THREE.Mesh).geometry?.dispose();
        dyn.remove(c);
      }
    }
  },
};
