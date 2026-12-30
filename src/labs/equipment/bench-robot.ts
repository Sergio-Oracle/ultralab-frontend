import { bench, title, txt } from "../bench";
import type { Reading } from "../kit";
import { BRAS, BUTEES_DEG, PORTEE, directe, inverse, orientation, singularites, type Q6, type Solution, type Vec } from "../sim/bras6";
import { CARTES, cibleMinimale, deuxBalayages, droitesEtMur, icp, rayonsParCercle, rayonsSurObjet, resumeBruit } from "../sim/lidar";
import { bras6Prop, lidarProp } from "./props-p";

const fix = (x: number, d: number) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";
const GREEN = "#6fdc8c";
const RED = "#ff6b6b";
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

type Box = { x: number; y: number; w: number; h: number };
/** Vue de côté : abscisse = distance signée dans le plan de projection (cap `cap`), ordonnée = hauteur. */
function vueCote(g: CanvasRenderingContext2D, b: Box, cap: number) {
  const r0 = -0.75, r1 = 0.95, z0 = -0.05, z1 = 1.15;
  const k = Math.min(b.w / (r1 - r0), b.h / (z1 - z0));
  const ox = b.x + (b.w - k * (r1 - r0)) / 2, oy = b.y + (b.h - k * (z1 - z0)) / 2;
  const X = (r: number) => ox + (r - r0) * k, Y = (z: number) => oy + (z1 - z) * k;
  g.fillStyle = "#10222c"; g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = "#274456"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(X(r0), Y(0)); g.lineTo(X(r1), Y(0)); g.stroke();
  g.beginPath(); g.moveTo(X(0), Y(z0)); g.lineTo(X(0), Y(z1)); g.stroke();
  // zone atteinte par le centre du poignet : couronne autour de l'épaule
  g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
  g.setLineDash([5, 5]); g.strokeStyle = "#35586c";
  for (const R of [PORTEE.max, PORTEE.min]) { g.beginPath(); g.arc(X(0), Y(BRAS.d1), R * k, 0, Math.PI * 2); g.stroke(); }
  g.setLineDash([]); g.restore();
  g.strokeStyle = DIM; g.strokeRect(b.x, b.y, b.w, b.h);
  const proj = (p: Vec): [number, number] => [X(p[0] * Math.cos(cap) + p[1] * Math.sin(cap)), Y(p[2])];
  return { proj, k };
}
function bras2d(g: CanvasRenderingContext2D, pts: [number, number][], couleur: string, lw: number, tool = true) {
  g.strokeStyle = couleur; g.lineWidth = lw; g.lineCap = "round";
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.fillStyle = couleur;
  for (const [x, y] of pts.slice(0, 4)) { g.beginPath(); g.arc(x, y, lw + 2, 0, Math.PI * 2); g.fill(); }
  if (tool) { g.fillStyle = ACC; const [x, y] = pts[pts.length - 1]; g.beginPath(); g.arc(x, y, lw + 2, 0, Math.PI * 2); g.fill(); }
}
function vueDessus(g: CanvasRenderingContext2D, b: Box) {
  const k = Math.min(b.w, b.h) / 2.0;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  g.fillStyle = "#10222c"; g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = "#274456"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(b.x, cy); g.lineTo(b.x + b.w, cy); g.moveTo(cx, b.y); g.lineTo(cx, b.y + b.h); g.stroke();
  g.setLineDash([5, 5]); g.strokeStyle = "#35586c";
  g.beginPath(); g.arc(cx, cy, PORTEE.max * k, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = DIM; g.strokeRect(b.x, b.y, b.w, b.h);
  return (p: Vec): [number, number] => [cx + p[0] * k, cy - p[1] * k];
}

/* ================================================================== bras à six axes : cinématique directe et singularités */
interface BrasS { q: Q6 }
export const bras6Axes = bench<BrasS>({
  key: "bras-6-axes",
  name: "Bras à 6 axes : cinématique directe et singularités",
  lab: "robotique",
  blurb: "Un bras industriel à six articulations de type anthropomorphe : la base tourne autour de la verticale, l'épaule et le coude placent le centre du poignet (bras de 45 cm et avant-bras de 40 cm), puis un poignet sphérique à trois axes concourants oriente l'outil de 10 cm. À partir des six angles, le calcul donne la position et l'orientation de l'outil par produit de rotations (cinématique directe, exacte). L'instrument calcule aussi le déterminant de la jacobienne : il s'annule quand le bras est tendu (singularité de coude), quand le poignet est sur l'axe de la base (singularité d'épaule) ou quand les axes 4 et 6 sont alignés (singularité de poignet, sin q5 = 0). Près d'une singularité, une petite vitesse de l'outil exige une très grande vitesse articulaire. Pas de dynamique, ni de collision avec le bras lui-même.",
  experiment:
    "Pose les angles à 0 : où est l'outil ? Mesure sa position pour q2 = 90° puis q3 = 90° et vérifie-la par le calcul. Fais varier q5 vers 0 : que deviennent l'orientation de l'outil quand tu tournes q4, puis q6 ? Étends le coude (q3 → 0) : quelle est la portée maximale et que devient l'indice de manipulabilité ? Amène le poignet au-dessus de la base : quelle singularité apparaît ?",
  params: [
    { id: "q1", label: "Axe 1 : base", min: -170, max: 170, step: 5, value: 30, unit: "°" },
    { id: "q2", label: "Axe 2 : épaule", min: -120, max: 120, step: 5, value: 30, unit: "°" },
    { id: "q3", label: "Axe 3 : coude", min: -140, max: 140, step: 5, value: 60, unit: "°" },
    { id: "q4", label: "Axe 4 : roulis du poignet", min: -180, max: 180, step: 5, value: 0, unit: "°" },
    { id: "q5", label: "Axe 5 : tangage du poignet", min: -120, max: 120, step: 5, value: 45, unit: "°" },
    { id: "q6", label: "Axe 6 : roulis de l'outil", min: -180, max: 180, step: 5, value: 0, unit: "°" },
  ],
  short: { q1: "Axe 1", q2: "Axe 2", q3: "Axe 3", q4: "Axe 4", q5: "Axe 5", q6: "Axe 6" },
  prop: (ctx, g, s) => {
    const p = bras6Prop(ctx, g);
    return { update: () => p.update?.({ q: s.q }, {}), tick: () => undefined };
  },
  init: () => ({ q: [rad(30), rad(30), rad(60), 0, rad(45), 0] }),
  update(s, v) { s.q = [rad(v.q1), rad(v.q2), rad(v.q3), rad(v.q4), rad(v.q5), rad(v.q6)]; },
  draw(s, g, W, H) {
    const f = directe(s.q), sg = singularites(s.q);
    title(g, W, H, `outil à (${fix(f.p[0], 2)} ; ${fix(f.p[1], 2)} ; ${fix(f.p[2], 2)}) m`);
    const side = vueCote(g, { x: W * 0.04, y: H * 0.13, w: W * 0.52, h: H * 0.66 }, s.q[0]);
    bras2d(g, f.pts.map(side.proj), ORANGE, 5);
    const a = f.R[0][2], b = f.R[1][2], c = f.R[2][2];
    const t0 = side.proj(f.p), t1 = side.proj([f.p[0] + 0.12 * a, f.p[1] + 0.12 * b, f.p[2] + 0.12 * c]);
    g.strokeStyle = ACC; g.lineWidth = 2; g.beginPath(); g.moveTo(t0[0], t0[1]); g.lineTo(t1[0], t1[1]); g.stroke();
    txt(g, H, "vue de côté, dans le plan de l'axe 1", W * 0.045, H * 0.165, 0.03, DIM);
    const top = vueDessus(g, { x: W * 0.6, y: H * 0.13, w: W * 0.36, h: H * 0.36 });
    bras2d(g, f.pts.map(top), ORANGE, 4);
    txt(g, H, "vue de dessus", W * 0.605, H * 0.165, 0.03, DIM);
    // indices de singularité
    const barres: [string, number, number, boolean][] = [
      ["coude  |sin q3|", Math.abs(sg.s3), 1, Math.abs(sg.s3) < 0.17],
      ["épaule  |ρ|", Math.abs(sg.rho), PORTEE.max, Math.abs(sg.rho) < 0.05],
      ["poignet  |sin q5|", Math.abs(sg.s5), 1, Math.abs(sg.s5) < 0.17],
    ];
    barres.forEach(([nom, val, max, bad], i) => {
      const y = H * (0.56 + i * 0.075), x = W * 0.74, w = W * 0.22;
      txt(g, H, nom, W * 0.6, y + H * 0.032, 0.03, DIM);
      g.fillStyle = "#10222c"; g.fillRect(x, y, w, H * 0.04);
      g.fillStyle = bad ? RED : GREEN; g.fillRect(x, y, w * Math.min(1, val / max), H * 0.04);
      g.strokeStyle = DIM; g.strokeRect(x, y, w, H * 0.04);
    });
    txt(g, H, `manipulabilité ${fix(sg.w * 100, 0)} %`, W * 0.04, H * 0.88, 0.044, sg.w < 0.05 ? RED : "#e8f1f7", "left", 700);
    txt(g, H, `centre du poignet à ${fix(Math.hypot(f.pw[0], f.pw[1], f.pw[2] - BRAS.d1) * 100, 0)} cm de l'épaule (portée ${fix(PORTEE.max * 100, 0)} cm)`, W * 0.04, H * 0.945, 0.034, DIM);
  },
  readout(s) {
    const f = directe(s.q), sg = singularites(s.q);
    const dEp = Math.hypot(f.pw[0], f.pw[1], f.pw[2] - BRAS.d1);
    const ap = [f.R[0][2], f.R[1][2], f.R[2][2]];
    const out: Reading[] = [
      { label: "Angles", value: s.q.map((x, i) => `q${i + 1} = ${fix(deg(x), 0)}°`).join(", ") },
      { label: "Position de l'outil", value: `x = ${fix(f.p[0], 3)} m, y = ${fix(f.p[1], 3)} m, z = ${fix(f.p[2], 3)} m` },
      { label: "Centre du poignet", value: `x = ${fix(f.pw[0], 3)} m, y = ${fix(f.pw[1], 3)} m, z = ${fix(f.pw[2], 3)} m ; à ${fix(dEp, 3)} m de l'épaule` },
      { label: "Axe d'approche de l'outil", value: `(${fix(ap[0], 3)} ; ${fix(ap[1], 3)} ; ${fix(ap[2], 3)}) : cap ${fix(deg(Math.atan2(ap[1], ap[0])), 1)}°, élévation ${fix(deg(Math.asin(Math.max(-1, Math.min(1, ap[2])))), 1)}°` },
      { label: "Axe x de l'outil", value: `(${fix(f.R[0][0], 3)} ; ${fix(f.R[1][0], 3)} ; ${fix(f.R[2][0], 3)})` },
      { label: "Singularité de coude", value: `sin q3 = ${fix(sg.s3, 3)}` },
      { label: "Singularité d'épaule", value: `distance du poignet à l'axe 1 : ρ = ${fix(sg.rho, 3)} m` },
      { label: "Singularité de poignet", value: `sin q5 = ${fix(sg.s5, 3)}` },
      { label: "Déterminant de la jacobienne", value: `${fix(sg.det * 1000, 2)} × 10⁻³ m² (= a2·a3·|sin q3|·|ρ|·|sin q5|)` },
      { label: "Indice de manipulabilité", value: `${fix(sg.w * 100, 1)} % du maximum` },
    ];
    if (Math.abs(sg.s3) < 0.17) out.push({ label: "Près d'une singularité de coude", value: "bras presque tendu ou replié : l'outil ne peut plus avancer ou reculer dans la direction du bras sans que les angles bougent très vite", warn: true });
    if (Math.abs(sg.rho) < 0.05) out.push({ label: "Près d'une singularité d'épaule", value: "centre du poignet presque sur l'axe de la base : un petit déplacement latéral exige une rotation rapide de l'axe 1", warn: true });
    if (Math.abs(sg.s5) < 0.17) out.push({ label: "Près d'une singularité de poignet", value: "les axes 4 et 6 sont presque alignés : l'orientation de l'outil ne dépend plus que de q4 + q6, un degré de liberté est perdu", warn: true });
    if (f.p[2] < 0 || f.pw[2] < 0) out.push({ label: "Sol", value: "l'outil ou le poignet traverse le plan du sol (z < 0)", warn: true });
    return out;
  },
});

/* ================================================================== bras à six axes : cinématique inverse */
const NOMS_CFG = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `${i & 4 ? "épaule derrière" : "épaule devant"}, ${i & 2 ? "coude bas" : "coude haut"}, ${i & 1 ? "poignet retourné" : "poignet normal"}`);
const indexCfg = (x: Solution) => (x.epaule < 0 ? 4 : 0) + (x.coude < 0 ? 2 : 0) + (x.poignet < 0 ? 1 : 0);
interface IkS { p: Vec; az: number; el: number; cfg: number; sols: (Solution | null)[]; ok: boolean }
const resoudre = (s: IkS) => {
  const all = inverse(s.p, orientation(s.az, s.el));
  s.ok = all.length > 0;
  s.sols = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => all.find((x) => indexCfg(x) === i) ?? null);
};
export const bras6Inverse = bench<IkS>({
  key: "bras-6-axes-inverse",
  name: "Bras à 6 axes : cinématique inverse, huit configurations",
  lab: "robotique",
  blurb: "On donne la position et l'orientation voulues de l'outil, on cherche les six angles. Comme le poignet est sphérique, le problème se découpe : le centre du poignet est à une distance connue de l'outil (10 cm le long de l'axe d'approche) ; la base, l'épaule et le coude se déduisent alors par la loi des cosinus, et les trois angles du poignet de la rotation restante. Cela donne en général huit solutions : épaule devant ou derrière, coude haut ou bas, poignet normal ou retourné. Chacune est vérifiée contre les butées des articulations (±170°, ±120°, ±140°, ±180°, ±120°, ±180°). La cible n'a pas de roulis imposé. Les collisions avec le sol, le socle ou le bras lui-même ne sont pas testées.",
  experiment:
    "Choisis une cible bien à portée : combien de configurations sont valides ? Pour chacune, quelle butée limite les autres ? Éloigne la cible jusqu'à ce qu'elle devienne inatteignable : à quelle distance du centre du poignet ? Place l'outil verticalement (élévation 90°) puis à la verticale de la base : que remarques-tu ? Retourne le poignet : l'outil est-il au même endroit, avec la même orientation ?",
  params: [
    { id: "x", label: "Cible x", min: -1, max: 1, step: 0.05, value: 0.4, unit: "m" },
    { id: "y", label: "Cible y", min: -1, max: 1, step: 0.05, value: 0.2, unit: "m" },
    { id: "z", label: "Cible z", min: 0, max: 1.2, step: 0.05, value: 0.5, unit: "m" },
    { id: "az", label: "Cap de l'axe d'approche", min: -180, max: 180, step: 15, value: 30, unit: "°" },
    { id: "el", label: "Élévation de l'axe d'approche", min: -90, max: 90, step: 15, value: -45, unit: "°" },
    { id: "cfg", label: "Configuration affichée", min: 0, max: 7, step: 1, value: 0, options: NOMS_CFG },
  ],
  short: { x: "x", y: "y", z: "z", az: "Cap", el: "Élévation", cfg: "Config." },
  prop: (ctx, g, s) => {
    const p = bras6Prop(ctx, g);
    return {
      update: () => {
        const sol = s.sols[s.cfg] ?? s.sols.find((x) => x?.valide) ?? s.sols.find((x) => x) ?? null;
        p.update?.({ q: sol ? sol.q : [0, 0, 0, 0, 0, 0], cible: s.p }, {});
      },
      tick: () => undefined,
    };
  },
  init: () => { const s: IkS = { p: [0.4, 0.2, 0.5], az: rad(30), el: rad(-45), cfg: 0, sols: [], ok: false }; resoudre(s); return s; },
  update(s, v) { s.p = [v.x, v.y, v.z]; s.az = rad(v.az); s.el = rad(v.el); s.cfg = v.cfg; resoudre(s); },
  draw(s, g, W, H) {
    title(g, W, H, `cible à (${fix(s.p[0], 2)} ; ${fix(s.p[1], 2)} ; ${fix(s.p[2], 2)}) m`);
    const cap = Math.atan2(s.p[1], s.p[0]);
    const side = vueCote(g, { x: W * 0.04, y: H * 0.13, w: W * 0.42, h: H * 0.62 }, cap);
    const sel = s.sols[s.cfg];
    s.sols.forEach((x, i) => {
      if (!x || i === s.cfg) return;
      bras2d(g, directe(x.q).pts.map(side.proj), x.valide ? "rgba(255,157,58,0.35)" : "rgba(255,107,107,0.2)", 3, false);
    });
    if (sel) bras2d(g, directe(sel.q).pts.map(side.proj), sel.valide ? ORANGE : RED, 5);
    const cb = side.proj(s.p);
    g.strokeStyle = GREEN; g.lineWidth = 2; g.beginPath(); g.arc(cb[0], cb[1], 9, 0, Math.PI * 2); g.stroke();
    txt(g, H, "vue de côté, dans le plan de la cible", W * 0.045, H * 0.165, 0.03, DIM);
    // tableau des huit configurations
    const x0 = W * 0.48, y0 = H * 0.14;
    txt(g, H, "configuration", x0, y0, 0.03, DIM);
    ["q1", "q2", "q3", "q4", "q5", "q6"].forEach((n, k) => txt(g, H, n, x0 + W * (0.262 + k * 0.044), y0, 0.03, DIM, "right"));
    s.sols.forEach((x, i) => {
      const y = y0 + H * (0.062 + i * 0.062);
      if (i === s.cfg) { g.fillStyle = "rgba(77,208,225,0.16)"; g.fillRect(x0 - 6, y - H * 0.04, W * 0.5, H * 0.055); }
      const nom = `${i + 1}  ${i & 4 ? "derrière" : "devant"} ${i & 2 ? "bas" : "haut"} ${i & 1 ? "retourné" : "normal"}`;
      const col = !x ? "#4f6575" : x.valide ? "#e8f1f7" : RED;
      txt(g, H, nom, x0, y, 0.03, col, "left", i === s.cfg ? 700 : 400);
      if (x) x.q.forEach((a, k) => txt(g, H, fix(deg(a), 0), x0 + W * (0.262 + k * 0.044), y, 0.03, x.butee === k ? RED : col, "right"));
    });
    const nv = s.sols.filter((x) => x?.valide).length;
    txt(g, H, s.ok ? `${nv} configuration${nv > 1 ? "s" : ""} valide${nv > 1 ? "s" : ""} sur 8` : "cible hors d'atteinte", W * 0.04, H * 0.88, 0.044, s.ok ? (nv ? "#e8f1f7" : ORANGE) : RED, "left", 700);
    txt(g, H, "rouge : butée articulaire dépassée", W * 0.04, H * 0.945, 0.034, DIM);
  },
  readout(s) {
    const R = orientation(s.az, s.el), z = [R[0][2], R[1][2], R[2][2]];
    const w: Vec = [s.p[0] - BRAS.d6 * z[0], s.p[1] - BRAS.d6 * z[1], s.p[2] - BRAS.d6 * z[2]];
    const dEp = Math.hypot(w[0], w[1], w[2] - BRAS.d1);
    const out: Reading[] = [
      { label: "Cible", value: `x = ${fix(s.p[0], 2)} m, y = ${fix(s.p[1], 2)} m, z = ${fix(s.p[2], 2)} m ; axe d'approche : cap ${fix(deg(s.az), 0)}°, élévation ${fix(deg(s.el), 0)}°` },
      { label: "Centre du poignet à atteindre", value: `x = ${fix(w[0], 3)} m, y = ${fix(w[1], 3)} m, z = ${fix(w[2], 3)} m ; à ${fix(dEp, 3)} m de l'épaule (possible entre ${fix(PORTEE.min, 2)} et ${fix(PORTEE.max, 2)} m)` },
    ];
    if (!s.ok) {
      out.push({ label: "Solutions", value: dEp > PORTEE.max ? `aucune : le centre du poignet est ${fix((dEp - PORTEE.max) * 100, 1)} cm trop loin` : `aucune : le centre du poignet est ${fix((PORTEE.min - dEp) * 100, 1)} cm trop près de l'épaule`, warn: true });
      return out;
    }
    const nv = s.sols.filter((x) => x?.valide).length;
    out.push({ label: "Solutions mathématiques", value: `${s.sols.filter((x) => x).length} ; valides (dans les butées) : ${nv}` });
    s.sols.forEach((x, i) => {
      if (!x) return;
      out.push({ label: `Configuration ${i + 1} : ${NOMS_CFG[i]}`, value: `${x.q.map((a, k) => `q${k + 1} = ${fix(deg(a), 0)}°`).join(", ")} — ${x.valide ? "valide" : `butée dépassée sur l'axe ${x.butee + 1} (limite ±${BUTEES_DEG[x.butee][1]}°)`}`, warn: !x.valide });
    });
    const sel = s.sols[s.cfg];
    if (sel) {
      const f = directe(sel.q);
      const err = Math.hypot(f.p[0] - s.p[0], f.p[1] - s.p[1], f.p[2] - s.p[2]);
      out.push({ label: "Contrôle par la cinématique directe", value: `position retrouvée à ${fix(err * 1e6, 1)} µm de la cible (configuration ${s.cfg + 1})` });
      if (Math.abs(Math.sin(sel.q[4])) < 0.01) out.push({ label: "Poignet singulier", value: "q5 ≈ 0 ou 180° : seuls q4 + q6 comptent, la solution n'est pas unique (q4 posé à 0)", warn: true });
    } else out.push({ label: "Configuration choisie", value: "non disponible pour cette cible (poignet singulier)", warn: true });
    return out;
  },
});

/* ================================================================== lidar 2D */
interface LidS { carte: number; res: number; portee: number; sigma: number; dep: number; tirage: number }
const analyseLidar = (s: LidS) => {
  const { c, p0, p1, A, B } = deuxBalayages(s);
  const { droites, face } = droitesEtMur(A, s.sigma);
  const icpR = icp(A, B);
  const { echos, sd } = resumeBruit(A);
  const poteaux = rayonsParCercle(c, p0, s.res, s.portee);
  return { c, p0, p1, A, B, droites, face, icpR, echos, sd, poteaux };
};
type LidA = ReturnType<typeof analyseLidar>;
export const lidar2D = bench<LidS & { a: LidA; key: string }>({
  key: "lidar-2d",
  name: "Lidar 2D : balayage, résolution, bruit et recalage",
  lab: "robotique",
  blurb: "Un télémètre laser tournant mesure la distance à l'obstacle sur 360° : un rayon tous les 0,5° à 5°, avec une portée maximale (au-delà, pas d'écho) et un bruit gaussien sur la distance. Trois cartes : une salle avec une table et un pilier, un couloir de 40 m, une salle à quatre poteaux de 10 cm. L'instrument extrait les droites (murs) par séparation et fusion, compte les rayons qui touchent chaque poteau, puis déplace le capteur et recale les deux balayages par l'algorithme ICP (point à point), comme en odométrie lidar. Dans le couloir, rien ne permet de savoir où l'on est le long de l'axe : l'estimation reste bloquée. Pas de verre ni de surface noire, pas d'inclinaison, pas de mouvement pendant le balayage.",
  experiment:
    "Dans la salle à poteaux, réduis la résolution angulaire (0,5° puis 5°) : combien de rayons touchent chaque poteau à 2, 4, 6 et 8 m ? Compare à la formule w/(d·Δθ). Augmente le bruit : comment varie l'écart-type mesuré et l'écart des points au mur d'en face ? Réduis la portée : quels murs disparaissent ? Déplace le capteur de 0,5 m et compare le déplacement estimé par ICP au déplacement réel : dans la salle, puis dans le couloir. Pourquoi diffère-t-il ?",
  params: [
    { id: "carte", label: "Carte", min: 0, max: CARTES.length - 1, step: 1, value: 0, options: CARTES.map((c) => c.nom) },
    { id: "res", label: "Résolution angulaire", min: 0.5, max: 5, step: 0.5, value: 1, unit: "°" },
    { id: "portee", label: "Portée maximale", min: 2, max: 30, step: 1, value: 10, unit: "m" },
    { id: "sigma", label: "Bruit sur la distance", min: 0, max: 5, step: 0.5, value: 2, unit: "cm" },
    { id: "dep", label: "Déplacement du capteur", min: 0, max: 1.5, step: 0.1, value: 0.5, unit: "m" },
    { id: "tirage", label: "Tirage du bruit", min: 1, max: 9, step: 1, value: 1 },
  ],
  short: { carte: "Carte", res: "Résolution", portee: "Portée", sigma: "Bruit", dep: "Déplacement", tirage: "Tirage" },
  prop: (ctx, g, s) => {
    const p = lidarProp(ctx, g);
    return {
      update: () => {
        const { c, p0, A } = s.a;
        const vue: [number, number, number, number] = c.cadre[2] - c.cadre[0] > 20 ? [p0.x - 6, c.cadre[1], p0.x + 6, c.cadre[3]] : c.cadre;
        p.update?.({ murs: c.murs, cercles: c.cercles, vue, pose: p0, pts: A.filter((q) => q.x !== null).map((q) => [p0.x + q.x! * Math.cos(p0.th) - q.y! * Math.sin(p0.th), p0.y + q.x! * Math.sin(p0.th) + q.y! * Math.cos(p0.th)] as [number, number]), portee: s.portee }, {});
      },
      tick: (dt) => p.tick?.(dt, {} as never, {}),
    };
  },
  init: () => { const s = { carte: 0, res: 1, portee: 10, sigma: 2, dep: 0.5, tirage: 1, key: "" } as LidS & { a: LidA; key: string }; s.key = JSON.stringify([0, 1, 10, 2, 0.5, 1]); s.a = analyseLidar(s); return s; },
  update(s, v) {
    s.carte = v.carte; s.res = v.res; s.portee = v.portee; s.sigma = v.sigma; s.dep = v.dep; s.tirage = v.tirage;
    const k = JSON.stringify([v.carte, v.res, v.portee, v.sigma, v.dep, v.tirage]);
    if (k !== s.key) { s.key = k; s.a = analyseLidar(s); }
  },
  draw(s, g, W, H) {
    const { c, p0, p1, A, B, icpR } = s.a;
    title(g, W, H, `${c.nom}, ${A.length} rayons`);
    const b = { x: W * 0.04, y: H * 0.13, w: W * 0.92, h: H * 0.62 };
    const wide = c.cadre[2] - c.cadre[0] > 20;
    const vue = wide ? [p0.x - 11, c.cadre[1], p0.x + 11, c.cadre[3]] : c.cadre;
    const k = Math.min(b.w / (vue[2] - vue[0]), b.h / (vue[3] - vue[1]));
    const ox = b.x + (b.w - k * (vue[2] - vue[0])) / 2, oy = b.y + (b.h - k * (vue[3] - vue[1])) / 2;
    const X = (x: number) => ox + (x - vue[0]) * k, Y = (y: number) => oy + (vue[3] - y) * k;
    g.fillStyle = "#10222c"; g.fillRect(b.x, b.y, b.w, b.h);
    g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
    g.strokeStyle = "#5d7f93"; g.lineWidth = 2;
    for (const m of c.murs) { g.beginPath(); g.moveTo(X(m.a[0]), Y(m.a[1])); g.lineTo(X(m.b[0]), Y(m.b[1])); g.stroke(); }
    g.fillStyle = "#5d7f93";
    for (const o of c.cercles) { g.beginPath(); g.arc(X(o.x), Y(o.y), Math.max(2, o.r * k), 0, Math.PI * 2); g.fill(); }
    // portée
    g.setLineDash([4, 6]); g.strokeStyle = "#35586c"; g.lineWidth = 1;
    g.beginPath(); g.arc(X(p0.x), Y(p0.y), s.portee * k, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    // balayage A (cyan), balayage B ramené dans le repère de A par l'estimation ICP (orange)
    g.fillStyle = CYAN;
    for (const p of A) if (p.x !== null) { const wx = p0.x + p.x * Math.cos(p0.th) - p.y! * Math.sin(p0.th), wy = p0.y + p.x * Math.sin(p0.th) + p.y! * Math.cos(p0.th); g.fillRect(X(wx) - 1.5, Y(wy) - 1.5, 3, 3); }
    g.fillStyle = ORANGE;
    const ce = Math.cos(icpR.th), se = Math.sin(icpR.th);
    for (const p of B) if (p.x !== null) { const ax = ce * p.x - se * p.y! + icpR.tx, ay = se * p.x + ce * p.y! + icpR.ty; const wx = p0.x + ax * Math.cos(p0.th) - ay * Math.sin(p0.th), wy = p0.y + ax * Math.sin(p0.th) + ay * Math.cos(p0.th); g.fillRect(X(wx) - 1, Y(wy) - 1, 2, 2); }
    g.restore();
    g.fillStyle = ACC; g.beginPath(); g.arc(X(p0.x), Y(p0.y), 6, 0, Math.PI * 2); g.fill();
    if (s.dep > 0) { g.strokeStyle = ACC; g.lineWidth = 2; g.beginPath(); g.arc(X(p1.x), Y(p1.y), 6, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = DIM; g.lineWidth = 1; g.strokeRect(b.x, b.y, b.w, b.h);
    txt(g, H, "cyan : balayage depuis le point jaune — orange : second balayage (après déplacement) recalé par ICP", W * 0.045, H * 0.165, 0.03, DIM);
    const err = Math.hypot(icpR.tx - s.dep, icpR.ty);
    txt(g, H, `déplacement réel ${fix(s.dep * 100, 0)} cm — estimé par ICP ${fix(icpR.tx * 100, 0)} cm`, W * 0.04, H * 0.84, 0.044, err > 0.1 ? ORANGE : "#e8f1f7", "left", 700);
    txt(g, H, `erreur ${fix(err * 100, 1)} cm, ${s.a.echos} échos sur ${A.length}, ${s.a.droites.length} droites extraites`, W * 0.04, H * 0.93, 0.036, DIM);
  },
  readout(s) {
    const { c, A, droites, face, icpR, echos, sd, poteaux } = s.a;
    const err = Math.hypot(icpR.tx - s.dep, icpR.ty);
    const out: Reading[] = [
      { label: "Réglages", value: `${c.nom} ; un rayon tous les ${fix(s.res, 1)}° (${A.length} rayons) ; portée ${s.portee} m ; bruit ${fix(s.sigma, 1)} cm ; déplacement ${fix(s.dep, 1)} m ; tirage ${s.tirage}` },
      { label: "Échos reçus", value: `${echos} sur ${A.length} rayons (${fix((echos / A.length) * 100, 0)} %) ; les autres dépassent la portée` },
      { label: "Bruit mesuré sur la distance", value: echos > 1 ? `écart-type ${fix(sd * 100, 2)} cm (consigne ${fix(s.sigma, 1)} cm)` : "pas assez d'échos" },
      { label: "Écart entre deux rayons voisins", value: `à 2 m : ${fix(cibleMinimale(2, s.res) * 100, 1)} cm ; à 5 m : ${fix(cibleMinimale(5, s.res) * 100, 1)} cm ; à 10 m : ${fix(cibleMinimale(10, s.res) * 100, 1)} cm` },
      { label: "Droites extraites", value: droites.length ? `${droites.length} ; la plus longue : ${fix(droites[0].longueur, 2)} m (${droites[0].n} points)` : "aucune" },
    ];
    if (face) out.push({ label: "Mur le plus net de face", value: `à ${fix(face.dist, 3)} m ; écart quadratique des points à la droite ${fix(face.rms * 100, 2)} cm sur ${face.n} points` });
    if (c.cercles.length) {
      poteaux.forEach((n, i) => {
        const o = c.cercles[i], d = Math.hypot(o.x - c.depart.x, o.y - c.depart.y);
        out.push({ label: `Poteau ${i + 1} (diamètre ${fix(o.r * 200, 0)} cm à ${fix(d, 1)} m)`, value: `${n} rayon${n > 1 ? "s" : ""} (formule : ${fix(rayonsSurObjet(o.r * 2, d, s.res), 1)})`, warn: n === 0 });
      });
    }
    out.push({ label: "Recalage ICP", value: `déplacement estimé : tx = ${fix(icpR.tx * 100, 1)} cm, ty = ${fix(icpR.ty * 100, 1)} cm, rotation ${fix(deg(icpR.th), 2)}° (${icpR.iterations} itérations, ${icpR.appariements} appariements, résidu ${fix(icpR.residu * 100, 1)} cm)` });
    out.push({ label: "Erreur de localisation", value: `${fix(err * 100, 1)} cm pour un déplacement réel de ${fix(s.dep * 100, 0)} cm`, warn: err > 0.1 });
    if (s.carte === 1 && s.dep > 0.2 && err > 0.1) out.push({ label: "Couloir : position non observable", value: "les murs parallèles ne donnent aucune information le long de l'axe : l'ICP ne voit pas le déplacement (il ne mesure que ce qui est perpendiculaire aux murs)", warn: true });
    if (poteaux.some((n) => n === 0)) out.push({ label: "Poteau manqué", value: "aucun rayon ne touche un poteau : trop loin ou résolution trop grossière", warn: true });
    return out;
  },
});
