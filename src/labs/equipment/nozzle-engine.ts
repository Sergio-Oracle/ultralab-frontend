import * as THREE from "three";
import { clearGroup, COLORS, type BuildCtx, type Reading, type Spec } from "../kit";
import { at, block, cyl, display } from "../parts";
import { nozzle } from "../sim/nozzle";

const RT = 0.12; // rayon du col dans le dessin
const BELL = 1.6;

function profile(eps: number): THREE.Vector2[] {
  const re = RT * Math.sqrt(eps);
  const pts = [new THREE.Vector2(0.0, 1.3), new THREE.Vector2(0.3, 1.25), new THREE.Vector2(0.42, 1.05), new THREE.Vector2(0.42, 0.55), new THREE.Vector2(0.3, 0.25), new THREE.Vector2(RT, 0)];
  const n = 24;
  for (let i = 1; i <= n; i++) {
    const s = i / n;
    pts.push(new THREE.Vector2(RT + (re - RT) * (1 - (1 - s) * (1 - s)), -BELL * s));
  }
  return pts.reverse(); // du bas vers le haut
}

export const nozzleEngine: Spec = {
  key: "tuyere",
  name: "Moteur-fusée (tuyère de Laval)",
  lab: "spatial",
  blurb: "Plus le rapport de sections est grand, plus les gaz sont détendus et accélérés : poussée, vitesse et pression de sortie se déduisent du dessin.",
  experiment: "Dans le vide puis au niveau de la mer : trouve le rapport de sections ε qui rend la tuyère « adaptée » (pression de sortie = pression ambiante). Observe pourquoi un grand ε est une bonne idée dans le vide, une mauvaise au sol.",
  size: [4.4, 5.2, 2.6],
  center: [0, -0.55, 0],
  fit: 4.6,
  params: [
    { id: "dt", label: "Diamètre du col", min: 50, max: 400, step: 10, value: 200, unit: "mm" },
    { id: "eps", label: "Rapport de sections ε", min: 4, max: 60, step: 1, value: 20 },
    { id: "pc", label: "Pression chambre", min: 20, max: 250, step: 5, value: 100, unit: "bar" },
    { id: "amb", label: "Milieu", min: 0, max: 1, step: 1, value: 1, options: ["Vide (orbite)", "Niveau de la mer"] },
  ],
  build(ctx: BuildCtx) {
    const { group, mat } = ctx;
    // banc d'essai statique : plaque de base, deux montants, traverse, volant de vanne, manomètre, inverseur vide / mer
    const paint = ctx.plastic(0x2f6fa8, 0.45);
    const steel = ctx.metal(0x8d979d, 0.4);
    group.add(at(block(ctx, 4.2, 0.2, 2.2, ctx.plastic(0x3b4650, 0.6)), 0, -3.1, 0));
    for (const s of [-1, 1]) group.add(at(block(ctx, 0.28, 5.0, 0.4, paint), s * 1.75, -0.6, -0.5));
    group.add(at(block(ctx, 3.8, 0.3, 0.5, paint), 0, 1.95, -0.5));
    group.add(at(cyl(ctx, 0.05, 0.05, 0.7, steel, 12), 0, 1.6, -0.2)); // tirant vers le capteur de poussée
    group.add(at(cyl(ctx, 0.2, 0.2, 0.3, ctx.plastic(0x2a3138, 0.5), 20), 0, 1.45, -0.2));
    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(0.3, 0.035, 10, 32)), ctx.plastic(0xd6362a, 0.4));
    wheel.add(rim);
    for (let i = 0; i < 4; i++) {
      const sp = block(ctx, 0.6, 0.04, 0.04, ctx.plastic(0xd6362a, 0.4));
      sp.rotation.z = (i * Math.PI) / 4;
      wheel.add(sp);
    }
    wheel.position.set(-1.45, -0.4, 0.4);
    group.add(wheel, at(cyl(ctx, 0.05, 0.05, 0.4, steel, 12), -1.45, -0.4, 0.2));
    group.add(at(ctx.label("Vanne", 0.2), -1.45, 0.1, 0.5));
    const dialBody = cyl(ctx, 0.42, 0.42, 0.18, ctx.metal(0x2b3035, 0.4), 36);
    dialBody.rotation.x = Math.PI / 2;
    group.add(at(dialBody, 1.45, 0.5, 0.45));
    const dial = display(ctx, 0.74, 0.74, 256, "#f4f6f4");
    group.add(at(dial.mesh, 1.45, 0.5, 0.545));
    const sw = new THREE.Group();
    sw.add(at(block(ctx, 0.4, 0.5, 0.12, ctx.plastic(0xdfe4e7, 0.5)), 0, 0, 0), at(cyl(ctx, 0.04, 0.04, 0.34, ctx.metal(0xd6362a, 0.3), 10), 0, 0, 0.14));
    sw.children[1].rotation.x = Math.PI / 2;
    sw.position.set(1.45, -1.2, 0.4);
    group.add(sw, at(ctx.label("Milieu", 0.2), 1.45, -0.8, 0.5));
    const wall = mat(COLORS.slate, { metal: 0.6, rough: 0.35, double: true });
    const plumeMat = mat(COLORS.amber, { emissive: COLORS.amber, opacity: 0.3, double: true });
    const holder = new THREE.Group();
    group.add(holder);
    let res = nozzle(200, 20, 100, 1.013);
    const drawDial = (pc: number) =>
      dial.draw((g, W, H) => {
        const cx = W / 2, cy = H / 2, r = W * 0.45;
        g.strokeStyle = "#14212c";
        g.fillStyle = "#14212c";
        g.lineWidth = 3;
        g.font = "600 22px system-ui, sans-serif";
        g.textAlign = "center";
        for (let i = 0; i <= 10; i++) {
          const a = (-225 + 27 * i) * (Math.PI / 180);
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          g.lineTo(cx + Math.cos(a) * (r - (i % 5 === 0 ? 24 : 12)), cy + Math.sin(a) * (r - (i % 5 === 0 ? 24 : 12)));
          g.stroke();
          if (i % 5 === 0) g.fillText(String(i * 25), cx + Math.cos(a) * (r - 44), cy + Math.sin(a) * (r - 44) + 7);
        }
        g.font = "600 20px system-ui, sans-serif";
        g.fillText("bar", cx, cy + 62);
        const a = (-225 + 270 * (pc / 250)) * (Math.PI / 180);
        g.strokeStyle = "#d6362a";
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
        g.stroke();
      });
    const dragH = (x: number, y: number, z: number) => () => [new THREE.Vector3(x, y, z), new THREE.Vector3(x + 1, y, z)] as [THREE.Vector3, THREE.Vector3];
    return {
      handles: [
        { id: "vanne", label: "Volant de vanne : tourne pour régler la pression de la chambre", parts: [wheel], param: "pc", track: dragH(-1.45, -0.4, 0.4), reach: 1.0 },
        { id: "levre", label: "Lèvre de la tuyère : écarte-la pour agrandir le rapport de sections", parts: [holder], param: "eps", track: dragH(0.6, -1.5, 0), reach: 0.9 },
        { id: "milieu", label: "Inverseur : appuie pour passer du vide au niveau de la mer", parts: [sw], param: "amb", track: dragH(1.45, -1.2, 0.4), press: (v) => (v.amb === 1 ? 0 : 1) },
      ],
      apply(v) {
        drawDial(v.pc);
        wheel.rotation.z = (v.pc / 250) * Math.PI * 3;
        sw.children[1].rotation.z = v.amb === 1 ? 0.5 : -0.5;
        clearGroup(holder);
        res = nozzle(v.dt, v.eps, v.pc, v.amb === 1 ? 1.013 : 0);
        const re = RT * Math.sqrt(v.eps);
        holder.add(new THREE.Mesh(new THREE.LatheGeometry(profile(v.eps), 48), wall));
        // jet : s'évase quand la tuyère est sous-détendue (pe > pa), se resserre quand elle est sur-détendue
        const pa = v.amb === 1 ? 1.013 : 0.01;
        const flare = Math.min(1.5, Math.max(0.6, 1 + 0.25 * Math.log(res.pe / pa)));
        const len = 1.2;
        const plume = new THREE.Mesh(new THREE.CylinderGeometry(re, re * flare, len, 32, 1, true), plumeMat);
        plume.position.y = -BELL - len / 2;
        holder.add(plume);
      },
      readout(v) {
        const out: Reading[] = [
          { label: "Mach de sortie", value: res.mach.toFixed(2) },
          { label: "Pression de sortie", value: `${res.pe.toFixed(2)} bar` },
          { label: "Diamètre de sortie", value: `${((v.dt * Math.sqrt(v.eps)) / 1000).toFixed(2)} m` },
          { label: "Coeff. de poussée Cf", value: res.cf.toFixed(3) },
          { label: "Poussée", value: `${res.thrust.toFixed(0)} kN (≈ ${(res.thrust / 9.81).toFixed(0)} t)` },
          { label: "Régime", value: res.adapted, warn: res.adapted !== "adaptée" },
        ];
        if (res.adapted === "sur-détendue" && v.amb === 1) out.push({ label: "Risque", value: "décollement du jet dans la tuyère au sol", warn: true });
        return out;
      },
    };
  },
};
