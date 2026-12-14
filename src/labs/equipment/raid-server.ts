import * as THREE from "three";
import { COLORS, type BuildCtx, type HandleSpec, type Spec } from "../kit";
import { at, block, display, knob, lcdText, roundedBox, setKnob } from "../parts";
import { guaranteed, iops, minDisks, rebuildHours, rebuildRisk, RAID_LEVELS, state, usable, valid, type RaidLevel } from "../sim/raid";

const LEVELS = RAID_LEVELS.map((l) => `RAID ${l}`);
const DISK_PARAMS = Array.from({ length: 8 }, (_, i) => ({
  id: `d${i}`,
  label: `Disque ${i + 1}`,
  min: 0,
  max: 1,
  step: 1,
  value: 0,
  options: ["en service", "en panne"] as readonly string[],
}));
const BAY_X = [-1.95, -0.65, 0.65, 1.95];
const bayPos = (i: number): [number, number] => [BAY_X[i % 4], i < 4 ? 0.5 : -0.5];
const REBUILD_MBPS = 150; // reconstruction d'un disque à 7 200 tr/min, hors charge
const DISK_IOPS = 100; // accès aléatoires d'un disque à 7 200 tr/min

export const raidServer: Spec = {
  key: "serveur-raid",
  name: "Serveur rack 2U et grappe RAID",
  lab: "informatique",
  blurb: "Un serveur de baie avec huit emplacements de disques à extraire à chaud. Choisis le niveau RAID, retire des disques : la grappe reste en service, se dégrade ou perd ses données.",
  experiment: "Passe en RAID 5 avec 4 disques de 4 To : quelle capacité reste-t-il ? Retire un disque, puis un second : à quel moment les données sont-elles perdues ? Refais l'essai en RAID 6 et en RAID 10 (retire les disques 1 et 2, puis 1 et 3). Compare les accès aléatoires en écriture.",
  size: [7.6, 4.6, 1.6],
  center: [0.6, -0.3, 0.3],
  fit: 4.2,
  params: [
    { id: "lvl", label: "Niveau RAID", min: 0, max: LEVELS.length - 1, step: 1, value: 2, options: LEVELS },
    { id: "n", label: "Disques installés", min: 2, max: 8, step: 1, value: 4, unit: "disques" },
    { id: "size", label: "Capacité d'un disque", min: 1, max: 20, step: 1, value: 4, unit: "To" },
    { id: "read", label: "Part de lectures", min: 0, max: 100, step: 10, value: 70, unit: "%" },
    ...DISK_PARAMS,
  ],
  build(ctx: BuildCtx) {
    const { group, mat, track, label } = ctx;
    const steel = ctx.plastic(0xdfe5e9, 0.4);
    const dark = ctx.plastic(0x2a3138, 0.5);
    const tray = ctx.plastic(0x3a444c, 0.45);
    const metal = ctx.metal(0xb8c2c8, 0.3);
    const lampOff = mat(0x56636d, { rough: 0.9 });
    const lampGreen = mat(COLORS.green, { emissive: COLORS.green });
    const lampRed = mat(COLORS.red, { emissive: COLORS.red });
    const lampAmber = mat(COLORS.amber, { emissive: COLORS.amber });
    const lampGeo = track(new THREE.SphereGeometry(0.035, 10, 8));
    // châssis 2U : face avant gris clair, oreilles de fixation à la baie, huit baies
    group.add(at(roundedBox(ctx, 6.4, 2.1, 1.4, 0.06, steel), 0, 0, 0));
    for (const x of [-3.35, 3.35]) group.add(at(block(ctx, 0.3, 2.1, 0.06, ctx.metal(0xaab4ba, 0.4)), x, 0, 0.66));
    group.add(at(block(ctx, 5.6, 0.04, 0.02, ctx.plastic(0x006fcc, 0.5)), 0, 0.98, 0.71));
    const bays: { g: THREE.Group; act: THREE.Mesh; fault: THREE.Mesh; void: THREE.Mesh }[] = [];
    for (let i = 0; i < 8; i++) {
      const [x, y] = bayPos(i);
      group.add(at(block(ctx, 1.2, 0.86, 0.04, dark), x, y, 0.69)); // cadre de la baie
      const hole = at(block(ctx, 1.1, 0.76, 0.02, ctx.plastic(0x0e1418, 0.9)), x, y, 0.705);
      group.add(hole);
      const g = new THREE.Group();
      g.position.set(x, y, 0.7);
      g.add(at(block(ctx, 1.08, 0.74, 0.5, tray), 0, 0, 0.18), at(block(ctx, 1.08, 0.74, 0.04, ctx.plastic(0x4a565f, 0.4)), 0, 0, 0.45));
      for (let k = 0; k < 7; k++) g.add(at(block(ctx, 0.66, 0.02, 0.02, dark), -0.12, 0.26 - k * 0.075, 0.475)); // grille de ventilation
      g.add(at(block(ctx, 0.2, 0.62, 0.07, metal), 0.4, 0, 0.47)); // poignée de verrouillage
      const act = new THREE.Mesh(lampGeo, lampGreen);
      const fault = new THREE.Mesh(lampGeo, lampOff);
      act.position.set(0.4, 0.33, 0.52);
      fault.position.set(0.4, -0.33, 0.52);
      g.add(act, fault);
      group.add(g);
      bays.push({ g, act, fault, void: hole });
    }
    // module de commande : un tiroir 1U sous le serveur
    group.add(at(roundedBox(ctx, 6.4, 0.7, 1.0, 0.05, steel), 0, -1.65, -0.2));
    const lcd = display(ctx, 3.0, 0.46, 480, "#b9c7a4");
    group.add(at(lcd.mesh, -1.5, -1.65, 0.31));
    const kLvl = at(knob(ctx, 0.2, 0.1), 0.8, -1.65, 0.3);
    const kN = at(knob(ctx, 0.2, 0.1), 1.9, -1.65, 0.3);
    group.add(kLvl, kN, at(label("Niveau", 0.18), 0.8, -2.0, 0.34), at(label("Disques", 0.18), 1.9, -2.0, 0.34));
    group.add(at(label("Serveur de baie 2U", 0.3), -1.6, 1.4, 0.4));
    // jauge de capacité : brut (gris) et utile (vert), à droite du serveur
    const barOut = at(block(ctx, 0.5, 2.0, 0.3, ctx.plastic(0xc8d2d8, 0.6)), 4.1, 0, 0.3);
    const barIn = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 1, 0.34)), ctx.plastic(0x2fb8a5, 0.5));
    group.add(barOut, barIn, at(label("Capacité utile", 0.22), 4.1, 1.35, 0.3));
    const spot = (x: number, y: number) => () => [new THREE.Vector3(x, y, 0.7), new THREE.Vector3(x + 1, y, 0.7)] as [THREE.Vector3, THREE.Vector3];
    const handles: HandleSpec[] = bays.map((b, i) => {
      const [x, y] = bayPos(i);
      return {
        id: `disque-${i + 1}`,
        label: `Disque ${i + 1} : appuie pour le retirer ou le remettre`,
        parts: [b.g],
        param: `d${i}`,
        track: spot(x, y),
        press: (v) => (i < v.n ? 1 - v[`d${i}`] : v[`d${i}`]), // baie vide : rien à retirer
      };
    });
    handles.push(
      { id: "bouton-niveau", label: "Niveau RAID : tourne le bouton", parts: [kLvl], param: "lvl", track: spot(0.8, -1.65), reach: 0.9 },
      { id: "bouton-disques", label: "Nombre de disques : tourne le bouton", parts: [kN], param: "n", track: spot(1.9, -1.65), reach: 0.9 },
    );
    let v0 = { lvl: 2, n: 4, size: 4, read: 70 } as Record<string, number>;
    let failed: number[] = [];
    let time = 0;
    const lvlOf = () => RAID_LEVELS[v0.lvl] as RaidLevel;
    return {
      handles,
      apply(v) {
        v0 = v;
        const lvl = lvlOf();
        const n = v.n;
        failed = Array.from({ length: 8 }, (_, i) => i).filter((i) => i < n && v[`d${i}`] === 1);
        const ok = valid(lvl, n);
        const st = ok ? state(lvl, n, failed) : "optimal";
        setKnob(kLvl, v.lvl / (LEVELS.length - 1));
        setKnob(kN, (n - 2) / 6);
        bays.forEach((b, i) => {
          const present = i < n;
          b.g.visible = present;
          const down = failed.includes(i);
          b.g.position.z = 0.7 + (down ? 0.32 : 0); // un disque en panne est à moitié sorti de sa baie
          b.fault.material = down ? lampRed : lampOff;
          b.act.material = !present ? lampOff : down ? lampOff : st === "perdu" ? lampAmber : lampGreen;
        });
        const u = ok ? usable(lvl, n, v.size) : 0;
        const raw = n * v.size;
        const h = Math.max(0.02, 2 * (u / raw));
        barIn.scale.y = h;
        barIn.position.set(4.1, -1 + h / 2, 0.3);
        lcd.draw((g, W, H) => lcdText(g, W, H, ok ? `${u}` : "—", ok ? "To" : "", ok ? `${LEVELS[v.lvl]} · ${st === "optimal" ? "OPTIMAL" : st === "degrade" ? "DÉGRADÉ" : "DONNÉES PERDUES"}` : `${LEVELS[v.lvl]} : IMPOSSIBLE`));
      },
      tick(dt) {
        time += dt;
        if (Math.floor(time * 6) % 2) return; // activité des disques : clignotement irrégulier
        bays.forEach((b, i) => {
          if (i < v0.n && !failed.includes(i) && b.act.material === lampGreen && Math.sin(time * 9 + i * 2.1) > 0.7) b.act.material = lampOff;
        });
      },
      readout(v) {
        const lvl = RAID_LEVELS[v.lvl] as RaidLevel;
        const n = v.n;
        if (!valid(lvl, n)) {
          return [{ label: LEVELS[v.lvl], value: `impossible avec ${n} disques : il en faut au moins ${minDisks(lvl)}${lvl === 10 ? ", en nombre pair" : ""}`, warn: true }];
        }
        const f = Array.from({ length: 8 }, (_, i) => i).filter((i) => i < n && v[`d${i}`] === 1);
        const st = state(lvl, n, f);
        const u = usable(lvl, n, v.size);
        const raw = n * v.size;
        const ww = iops(lvl, n, DISK_IOPS, v.read / 100);
        const out = [
          { label: "Capacité brute → utile", value: `${raw} To → ${u} To (${Math.round((100 * u) / raw)} %)` },
          { label: "Pannes de disques garanties", value: `${guaranteed(lvl, n)}${lvl === 10 ? " (jusqu'à " + n / 2 + " si elles sont dans des paires différentes)" : ""}` },
          { label: "État de la grappe", value: st === "optimal" ? "optimale ✓" : st === "degrade" ? `dégradée : ${f.length} disque(s) en panne, données encore lisibles` : "DONNÉES PERDUES", warn: st !== "optimal" },
          { label: "Accès aléatoires (disques à 7 200 tr/min)", value: `${Math.round(ww).toLocaleString("fr-FR")} IOPS pour ${v.read} % de lectures` },
        ];
        if (st === "degrade") {
          out.push({ label: "Reconstruction d'un disque", value: `≈ ${rebuildHours(v.size, REBUILD_MBPS).toFixed(1)} h à ${REBUILD_MBPS} Mo/s`, warn: true });
          if (lvl === 5) out.push({ label: "Risque d'erreur de lecture pendant la reconstruction", value: `${(100 * rebuildRisk(n, v.size)).toFixed(1)} % (taux d'erreur 10⁻¹⁵ par bit)`, warn: rebuildRisk(n, v.size) > 0.05 });
        }
        return out;
      },
    };
  },
};
