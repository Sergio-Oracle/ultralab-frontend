import * as THREE from "three";
import type { BuildCtx, Values } from "../kit";
import { at, block, cyl, roundedBox } from "../parts";

type Prop<S> = { update?(s: S, v: Values): void; tick?(dt: number, s: S, v: Values): void };
const base = (ctx: BuildCtx, g: THREE.Group) => g.add(at(roundedBox(ctx, 3.8, 0.1, 2.0, 0.04, ctx.plastic(0xc9d1d6, 0.6)), 0, 0.05, 0));

/* ------------------------------------------------------------------ routeur : file de paquets devant l'interface de sortie */
interface FileS { trace: { t: number; n: number }[]; K: number }
export function filePaquetsProp(ctx: BuildCtx, g: THREE.Group): Prop<FileS> {
  base(ctx, g);
  const dark = ctx.plastic(0x2a3138, 0.5), body = ctx.plastic(0xe4e8ea, 0.45);
  g.add(at(roundedBox(ctx, 1.1, 0.9, 1.2, 0.06, body), 1.3, 0.55, 0), at(block(ctx, 0.9, 0.12, 0.05, ctx.mat(0x2fbf71, { emissive: 0x2fbf71 })), 1.3, 0.8, 0.62));
  g.add(at(block(ctx, 2.5, 0.12, 0.7, dark), -0.5, 0.16, 0)); // tapis : le tampon
  const cubes = Array.from({ length: 20 }, (_, i) => {
    const m = at(block(ctx, 0.1, 0.1, 0.1, ctx.mat(i % 3 ? 0x2c7be5 : 0xff9d3a)), 0.65 - i * 0.12, 0.27, 0);
    m.scale.set(1.8, 1.2, 4);
    m.visible = false;
    g.add(m);
    return m;
  });
  const lampe = at(cyl(ctx, 0.09, 0.09, 0.05, ctx.mat(0xd0342c, { emissive: 0xd0342c }), 16), 1.3, 1.05, 0.62);
  lampe.rotation.x = Math.PI / 2;
  lampe.visible = false;
  g.add(lampe);
  let clock = 0;
  const show = (s: FileS, t: number) => {
    // relecture en boucle des 20 premières secondes de la simulation (trace réelle)
    let n = 0;
    for (const p of s.trace) { if (p.t > t) break; n = p.n; }
    cubes.forEach((m, i) => (m.visible = i < n));
    lampe.visible = s.K > 0 && n >= s.K;
  };
  return { update: (s) => { clock = 0; show(s, 0); }, tick: (dt, s) => { clock = (clock + dt * 2) % 20; show(s, clock); } };
}

/* ------------------------------------------------------------------ codage : mot de 7 bits, un cube par position */
interface CodeS { emis: number; recu: number; corrige: number }
export function motCodeProp(ctx: BuildCtx, g: THREE.Group): Prop<CodeS> {
  base(ctx, g);
  const bleu = ctx.mat(0x2c7be5), blanc = ctx.mat(0xeceff1), rouge = ctx.mat(0xd0342c, { emissive: 0xd0342c }), vert = ctx.mat(0x2fbf71, { emissive: 0x2fbf71 });
  const rangs = [0.9, 0.5, 0.1].map((z) => z * 1.0);
  const cubes = rangs.map((z) => Array.from({ length: 7 }, (_, i) => {
    const m = at(block(ctx, 0.36, 0.2, 0.3, blanc), -1.3 + i * 0.43, 0.25, z - 0.45);
    g.add(m);
    return m;
  }));
  const pins = [0, 1, 3];
  const set = (s: CodeS) => {
    const ws = [s.emis, s.recu, s.corrige];
    ws.forEach((w, r) => cubes[r].forEach((m, i) => {
      const one = (w >> i) & 1;
      m.scale.y = one ? 2.2 : 0.6;
      m.position.y = 0.15 + (one ? 0.11 : 0.03);
      const faux = r > 0 && ((w ^ s.emis) >> i) & 1;
      m.material = faux ? rouge : r === 2 && one ? vert : pins.includes(i) ? bleu : blanc;
    }));
  };
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}

/* ------------------------------------------------------------------ machine de Turing : ruban de 9 cases et tête de lecture */
interface TurS { fenetre: string[]; etat: string }
export function rubanProp(ctx: BuildCtx, g: THREE.Group): Prop<TurS> {
  base(ctx, g);
  const dark = ctx.plastic(0x2a3138, 0.5), jaune = ctx.mat(0xffd54f, { emissive: 0x6a5410});
  const cases = Array.from({ length: 9 }, (_, i) => {
    const m = at(block(ctx, 0.36, 0.14, 0.5, ctx.mat(0xeceff1)), -1.45 + i * 0.36, 0.2, 0.2);
    g.add(m);
    const bar = at(block(ctx, 0.08, 0.22, 0.3, dark), -1.45 + i * 0.36, 0.3, 0.2);
    g.add(bar);
    return { m, bar };
  });
  const tete = at(block(ctx, 0.46, 0.5, 0.7, jaune), 0, 0.55, 0.2);
  g.add(tete, at(block(ctx, 3.4, 0.08, 0.14, dark), 0, 0.14, -0.15), at(roundedBox(ctx, 1.2, 0.7, 0.7, 0.05, ctx.plastic(0xe4e8ea, 0.45)), 0, 0.6, -0.6));
  const set = (s: TurS) => cases.forEach((c, i) => { const un = s.fenetre[i] === "1"; c.bar.visible = s.fenetre[i] !== "_" && s.fenetre[i] !== undefined; c.bar.scale.y = un ? 1.6 : 0.8; });
  return { update: (s) => set(s), tick: (_d, s) => set(s) };
}
