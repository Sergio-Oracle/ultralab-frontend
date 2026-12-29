import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import {
  CHAMP, DILOD, GELS, GEL_ECH, GEL_LEN, MICRO_ECH, MILIEUX, OBJ, RETICULE, SOUCHES, TEMPS,
  bandes, champUm, colonies, doLue, doVraie, lectureOk, lireDiv, qualite, tailleCellule, traitsLame, umParDiv,
  type Bande, type CroissSetup, type GelSetup, type MicroSetup,
} from "../sim/bio";
import { croissanceProp, gelProp, microscopeProp } from "./props-k";

const fix = (x: number, d: number) => x.toFixed(d).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";

/* ================================================================== électrophorèse sur gel d'agarose */
interface GelS { setup: GelSetup; b: Bande[] }
const gelSetup = (v: Record<string, number>): GelSetup => ({ gel: v.gel, ech: v.ech, U: v.U, t: v.t });
export const electrophorese = bench<GelS>({
  key: "electrophorese",
  name: "Électrophorèse d'ADN sur gel d'agarose",
  lab: "biologie",
  blurb: "Un gel d'agarose baigne dans un tampon entre deux électrodes. L'ADN, chargé négativement, migre vers le pôle positif d'autant plus vite qu'il est court : la distance parcourue est une fonction affine du logarithme de la taille. Une échelle de fragments de taille connue court à côté de l'échantillon et sert d'étalon. Un gel plus concentré sépare mieux les petits fragments et retient les grands ; une tension trop élevée chauffe le gel et déforme les bandes ; une migration trop longue fait sortir les petits fragments.",
  experiment:
    "Lance la migration de l'échelle et du fragment inconnu à 100 V pendant 60 minutes. Mesure à la règle la distance de chaque bande depuis le puits, trace log₁₀(taille) en fonction de la distance pour l'échelle et déduis la taille du fragment. Compare les trois concentrations de gel pour les deux fragments voisins de 1000 et 1150 pb. Essaie 150 V pendant 90 minutes : que deviennent les petits fragments ? Analyse le plasmide digéré et le plasmide non digéré.",
  params: [
    { id: "gel", label: "Gel", min: 0, max: GELS.length - 1, step: 1, value: 1, options: GELS.map((x) => x.name) },
    { id: "ech", label: "Échantillon (piste de droite)", min: 0, max: GEL_ECH.length - 1, step: 1, value: 0, options: GEL_ECH.map((x) => x.name) },
    { id: "U", label: "Tension", min: 50, max: 150, step: 10, value: 100, unit: "V" },
    { id: "t", label: "Durée de migration", min: 0, max: 90, step: 1, value: 60, unit: "min" },
  ],
  short: { gel: "Gel", ech: "Échantillon", U: "Tension", t: "Durée" },
  prop: (ctx, g, s) => {
    const p = gelProp(ctx, g);
    const st = () => ({ bandes: s.b, t: s.setup.t, U: s.setup.U });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { gel: 1, ech: 0, U: 100, t: 60 }, b: bandes({ gel: 1, ech: 0, U: 100, t: 60 }) }),
  update(s, v) { s.setup = gelSetup(v); s.b = bandes(s.setup); },
  draw(s, g, W, H) {
    title(g, W, H, `${GELS[s.setup.gel].name}, ${s.setup.U} V, ${s.setup.t} min`);
    const top = H * 0.14, mmPx = (H * 0.78) / GEL_LEN, x0 = W * 0.12, gw = W * 0.3;
    g.fillStyle = "#10222c";
    g.fillRect(x0, top, gw, GEL_LEN * mmPx + 8);
    g.strokeStyle = "#274456";
    g.fillStyle = DIM;
    g.font = `500 ${Math.round(H * 0.035)}px system-ui, sans-serif`;
    g.textAlign = "right";
    for (let mm = 0; mm <= GEL_LEN; mm += 5) {
      const y = top + mm * mmPx;
      g.beginPath(); g.moveTo(x0 - 10, y); g.lineTo(x0, y); g.stroke();
      if (mm % 10 === 0) g.fillText(String(mm), x0 - 14, y + 4);
    }
    const lx = [x0 + gw * 0.27, x0 + gw * 0.73];
    g.fillStyle = "#07131a";
    for (const x of lx) g.fillRect(x - gw * 0.14, top - 3, gw * 0.28, 8); // puits
    txt(g, H, "échelle", lx[0], top - 8, 0.035, DIM, "center");
    txt(g, H, "échantillon", lx[1], top - 8, 0.035, DIM, "center");
    let lastY = -1e9;
    for (const b of s.b) {
      if (b.sorti || s.setup.t <= 0) continue;
      g.fillStyle = ORANGE;
      g.globalAlpha = 0.9;
      g.fillRect(lx[b.lane] - gw * 0.12, top + b.d * mmPx - (b.w * mmPx) / 2, gw * 0.24, Math.max(2, b.w * mmPx));
      g.globalAlpha = 1;
      if (b.lane === 0 && top + b.d * mmPx - lastY > H * 0.034) { txt(g, H, String(b.L), lx[0] - gw * 0.15, top + b.d * mmPx + 4, 0.03, DIM, "right"); lastY = top + b.d * mmPx; }
    }
    txt(g, H, "distance depuis le puits (mm)", W * 0.04, H * 0.97, 0.035, DIM);
    const X = W * 0.5;
    txt(g, H, GEL_ECH[s.setup.ech].name, X, H * 0.24, 0.036, "#e8f1f7", "left", 600);
    txt(g, H, `tension : ${s.setup.U} V`, X, H * 0.36, 0.05, ACC, "left", 700);
    txt(g, H, `durée : ${s.setup.t} min`, X, H * 0.46, 0.05, ACC, "left", 700);
    if (s.setup.U > 120) txt(g, H, "le gel chauffe", X, H * 0.58, 0.045, ORANGE, "left", 600);
    if (s.b.some((b) => b.sorti)) txt(g, H, "des fragments sont sortis du gel", X, H * 0.66, 0.04, ORANGE, "left", 600);
  },
  readout(s) {
    const { setup, b } = s;
    const out: Reading[] = [
      { label: "Gel et tampon", value: `${GELS[setup.gel].name} dans du tampon TAE ; ${setup.U} V pendant ${setup.t} min` },
    ];
    if (setup.t <= 0) { out.push({ label: "Bandes", value: "la migration n'a pas commencé : tout l'ADN est dans les puits" }); return out; }
    const lad = b.filter((x) => x.lane === 0);
    out.push({ label: "Échelle de taille (distance depuis le puits, règle au 0,5 mm)", value: lad.map((x) => `${x.L} pb : ${x.sorti ? "sortie du gel" : `${fix(x.d, 1)} mm`}`).join(" ; ") });
    for (const x of b.filter((y) => y.lane === 1)) out.push({ label: `Bande de l'échantillon (${x.nom})`, value: x.sorti ? "sortie du gel" : `${fix(x.d, 1)} mm, largeur environ ${fix(x.w, 1)} mm` });
    if (setup.U > 120) out.push({ label: "Tension", value: "élevée : le gel chauffe et les bandes de l'échantillon sont déformées", warn: true });
    if (b.some((x) => x.sorti)) out.push({ label: "Bandes sorties du gel", value: "les fragments les plus courts ont quitté le gel : ils ne peuvent plus être mesurés", warn: true });
    return out;
  },
});

/* ================================================================== croissance bactérienne */
interface BactS { setup: CroissSetup; key: string; pts: { t: number; od: number }[] }
const croissSetup = (v: Record<string, number>): CroissSetup => ({ souche: v.souche, milieu: v.milieu, T: TEMPS[v.T], t: v.t, dilod: v.dilod, blanc: v.blanc, dil: v.dil });
export const croissance = bench<BactS>({
  key: "croissance-bacterienne",
  name: "Croissance bactérienne : DO600 et dénombrement",
  lab: "biologie",
  blurb: "Une culture est suivie dans un erlenmeyer agité à température constante. Le spectrophotomètre lit la densité optique à 600 nm : proportionnelle au nombre de cellules aux faibles valeurs, elle sature quand la solution est trop trouble, d'où la dilution avant lecture. Un étalement de 0,1 mL d'une dilution décimale sur gélose donne un dénombrement en colonies (fiable entre 30 et 300). Le taux de croissance dépend de la souche, du milieu et de la température : latence, phase exponentielle, plateau.",
  experiment:
    "Pour Escherichia coli dans le bouillon LB à 37 °C, fais le blanc avec le milieu seul puis relève la DO toutes les 20 minutes pendant six heures (dilue l'échantillon quand la DO dépasse 0,4). Trace ln(DO) en fonction du temps : repère la latence, la phase exponentielle, le plateau. Déduis le taux de croissance et le temps de génération. Refais à 25 °C et dans le milieu minimum. Dénombre les colonies pour relier la DO au nombre de bactéries par millilitre.",
  params: [
    { id: "souche", label: "Souche", min: 0, max: SOUCHES.length - 1, step: 1, value: 0, options: SOUCHES.map((x) => x.name) },
    { id: "milieu", label: "Milieu de culture", min: 0, max: MILIEUX.length - 1, step: 1, value: 0, options: MILIEUX.map((x) => x.name) },
    { id: "T", label: "Température de culture", min: 0, max: TEMPS.length - 1, step: 1, value: 2, options: TEMPS.map((x) => `${x} °C`) },
    { id: "t", label: "Temps depuis l'inoculation", min: 0, max: 720, step: 10, value: 120, unit: "min" },
    { id: "dilod", label: "Dilution avant lecture", min: 0, max: DILOD.length - 1, step: 1, value: 0, options: DILOD.map((d) => (d === 1 ? "Échantillon pur" : `Dilué au 1/${d}`)) },
    { id: "blanc", label: "Blanc du spectrophotomètre", min: 0, max: 1, step: 1, value: 0, options: ["Blanc non fait", "Blanc fait (milieu seul)"] },
    { id: "dil", label: "Dilution décimale étalée, 10⁻ⁿ", min: 2, max: 8, step: 1, value: 6, unit: "n" },
  ],
  short: { souche: "Souche", milieu: "Milieu", T: "Temp.", t: "Temps", dilod: "Dilution", blanc: "Blanc", dil: "Étalement" },
  prop: (ctx, g, s) => {
    const p = croissanceProp(ctx, g);
    const st = () => ({ od: doVraie(s.setup), milieu: s.setup.milieu, n: colonies(s.setup) });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { souche: 0, milieu: 0, T: 37, t: 120, dilod: 0, blanc: 0, dil: 6 }, key: "", pts: [] }),
  update(s, v) {
    s.setup = croissSetup(v);
    const key = `${v.souche}-${v.milieu}-${v.T}-${v.dilod}-${v.blanc}`;
    if (key !== s.key) { s.key = key; s.pts = []; }
    const t = s.setup.t, od = doLue(s.setup);
    const i = s.pts.findIndex((p) => p.t === t);
    if (i >= 0) s.pts[i] = { t, od };
    else { s.pts.push({ t, od }); s.pts.sort((a, b) => a.t - b.t); }
  },
  draw(s, g, W, H) {
    title(g, W, H, `${SOUCHES[s.setup.souche].name}, ${s.setup.T} °C`);
    const od = doLue(s.setup);
    txt(g, H, `${fix(od, 3)}`, W * 0.04, H * 0.26, 0.12, ACC, "left", 700);
    txt(g, H, "DO à 600 nm", W * 0.04, H * 0.34, 0.045, DIM);
    txt(g, H, `${Math.floor(s.setup.t / 60)} h ${String(s.setup.t % 60).padStart(2, "0")} min`, W * 0.04, H * 0.46, 0.06, "#e8f1f7", "left", 600);
    txt(g, H, DILOD[s.setup.dilod] === 1 ? "échantillon pur" : `dilué au 1/${DILOD[s.setup.dilod]}`, W * 0.04, H * 0.54, 0.045, DIM);
    txt(g, H, s.setup.blanc ? "blanc fait" : "blanc non fait", W * 0.04, H * 0.61, 0.045, DIM);
    txt(g, H, MILIEUX[s.setup.milieu].name, W * 0.04, H * 0.7, 0.04, DIM);
    const p = plot(g, { x: W * 0.45, y: H * 0.14, w: W * 0.5, h: H * 0.66 }, [0, 720], [0, 2.2], { xLabel: "temps (min)", yLabel: "DO lue", nx: 6, ny: 4, fmtX: (v) => String(Math.round(v)), fmtY: (v) => fix(v, 1) });
    p.line(s.pts.map((x) => x.t), s.pts.map((x) => x.od), CYAN, 2);
    g.fillStyle = ACC;
    for (const x of s.pts) { g.beginPath(); g.arc(p.px(x.t), p.py(x.od), Math.max(3, H * 0.011), 0, Math.PI * 2); g.fill(); }
  },
  readout(s) {
    const { setup } = s;
    const n = colonies(setup);
    const out: Reading[] = [
      { label: "Culture", value: `${SOUCHES[setup.souche].name} dans ${MILIEUX[setup.milieu].name}, ${setup.T} °C, ${setup.t} min après l'inoculation` },
      { label: "DO600 lue (résolution 0,001)", value: `${fix(doLue(setup), 3)}${DILOD[setup.dilod] > 1 ? `, échantillon dilué au 1/${DILOD[setup.dilod]}` : ", échantillon pur"}` },
      { label: `Boîte étalée avec 0,1 mL de la dilution 10⁻${setup.dil}`, value: n > 300 ? "incomptable (plus de 300 colonies)" : `${n} colonie${n > 1 ? "s" : ""}`, warn: n > 300 || n < 30 },
    ];
    if (!setup.blanc) out.push({ label: "Blanc", value: "non fait : la DO lue comprend la couleur du milieu", warn: true });
    if (doLue(setup) > 0.45 && setup.dilod === 0) out.push({ label: "DO élevée", value: "au-dessus de 0,4 la mesure n'est plus proportionnelle : dilue l'échantillon", warn: true });
    return out;
  },
});

/* ================================================================== microscope optique */
interface MicS { setup: MicroSetup }
const microSetup = (v: Record<string, number>): MicroSetup => ({ obj: v.obj, ech: v.ech, mp: v.mp, ouv: v.ouv, huile: v.huile, cell: v.cell });
const POS = Array.from({ length: 10 }, (_, i) => ({ x: ((i % 5) - 2) * 0.3 + (((i * 37) % 11) - 5) * 0.01, y: (Math.floor(i / 5) - 0.5) * 0.45 - 0.08 + (((i * 53) % 7) - 3) * 0.01 }));
export const microscope = bench<MicS>({
  key: "microscope",
  name: "Microscope optique et réticule oculaire",
  lab: "biologie",
  blurb: "Un microscope à quatre objectifs et un oculaire ×10 muni d'un réticule gradué en 100 divisions. La valeur d'une division dépend de l'objectif et ne se connaît qu'en étalonnant le réticule avec une lame étalon dont les traits sont distants de 0,01 mm. L'image doit être mise au point (la profondeur de champ diminue avec le grandissement), le diaphragme réglé (contraste), et l'objectif ×100 exige de l'huile d'immersion. Le grandissement réel de chaque objectif diffère un peu du grandissement marqué.",
  experiment:
    "Observe la lame étalon avec chaque objectif et compte combien de divisions du réticule couvrent un nombre donné de traits : déduis la valeur d'une division. Mesure ensuite des levures et des globules rouges : combien de divisions pour chaque cellule ? Compare la précision avec l'objectif ×40 et avec l'objectif ×100 à huile. Passe à l'épiderme d'oignon et à la paramécie avec les petits objectifs : le champ est-il assez grand pour voir la cellule en entier ?",
  params: [
    { id: "obj", label: "Objectif", min: 0, max: OBJ.length - 1, step: 1, value: 1, options: OBJ.map((o) => o.name) },
    { id: "ech", label: "Préparation", min: 0, max: MICRO_ECH.length - 1, step: 1, value: 0, options: MICRO_ECH.map((x) => x.name) },
    { id: "mp", label: "Mise au point", min: 0, max: 100, step: 1, value: 54 },
    { id: "ouv", label: "Ouverture du diaphragme", min: 0, max: 10, step: 0.5, value: 5 },
    { id: "huile", label: "Huile d'immersion", min: 0, max: 1, step: 1, value: 0, options: ["Sans huile", "Avec huile"] },
    { id: "cell", label: "Cellule repérée (n°)", min: 1, max: 10, step: 1, value: 1 },
  ],
  short: { obj: "Objectif", ech: "Lame", mp: "Mise au pt", ouv: "Diaphr.", huile: "Huile", cell: "Cellule" },
  prop: (ctx, g, s) => {
    const p = microscopeProp(ctx, g);
    const st = () => ({ obj: s.setup.obj, mp: s.setup.mp });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ setup: { obj: 1, ech: 0, mp: 54, ouv: 5, huile: 0, cell: 1 } }),
  update(s, v) { s.setup = microSetup(v); },
  draw(s, g, W, H) {
    const { setup } = s;
    const cx = W * 0.27, cy = H * 0.52, R = H * 0.4;
    const ql = qualite(setup);
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#ece9da";
    g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    const pxUm = (2 * R) / champUm(setup.obj);
    const alpha = Math.max(0.12, Math.min(1, ql.net * 0.5 + ql.contraste * 0.5));
    const halo = (1 - ql.net) * 7;
    g.lineWidth = 1.5 + halo;
    g.globalAlpha = alpha;
    if (setup.ech === 0) {
      g.strokeStyle = "#2b2b2b";
      const pitch = 10 * pxUm >= 3 ? 10 : 100;
      for (let um = -champUm(setup.obj) / 2; um <= champUm(setup.obj) / 2; um += pitch) {
        const x = cx + um * pxUm, long = Math.abs(Math.round(um / 100) * 100 - um) < pitch / 2;
        g.beginPath(); g.moveTo(x, cy - R * (long ? 0.35 : 0.18)); g.lineTo(x, cy - R * 0.02); g.stroke();
      }
      g.beginPath(); g.moveTo(cx - R, cy - R * 0.02); g.lineTo(cx + R, cy - R * 0.02); g.stroke();
    } else {
      for (let k = 1; k <= 10; k++) {
        const t = tailleCellule(setup.ech, k), p = POS[k - 1];
        const x = cx + p.x * R * 1.6, y = cy + p.y * R * 1.6;
        const a = (t.L * pxUm) / 2, b = (t.l * pxUm) / 2;
        g.strokeStyle = k === setup.cell ? "#d0342c" : "#3a5f3a";
        g.fillStyle = setup.ech === 2 ? "rgba(214,120,120,0.55)" : setup.ech === 1 ? "rgba(120,150,110,0.45)" : "rgba(140,170,120,0.25)";
        if (setup.ech === 3) { g.fillRect(x - a, y - b, 2 * a, 2 * b); g.strokeRect(x - a, y - b, 2 * a, 2 * b); }
        else { g.beginPath(); g.ellipse(x, y, Math.max(0.6, a), Math.max(0.6, b), 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
        if (setup.ech === 2 && a > 4) { g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.ellipse(x, y, a * 0.4, b * 0.4, 0, 0, Math.PI * 2); g.fill(); }
      }
    }
    g.globalAlpha = 1;
    g.restore();
    g.strokeStyle = "#0a0f12";
    g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    // réticule : 100 divisions couvrant 10 des 18 mm du champ
    const half = (R * 2 * (10 / CHAMP)) / 2, ry = cy + R * 0.62;
    g.strokeStyle = "#c0262c";
    g.fillStyle = "#c0262c";
    g.lineWidth = 1;
    g.font = `600 ${Math.round(H * 0.028)}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.beginPath(); g.moveTo(cx - half, ry); g.lineTo(cx + half, ry); g.stroke();
    for (let d = 0; d <= RETICULE; d++) {
      const x = cx - half + (2 * half * d) / RETICULE, len = d % 10 === 0 ? 11 : d % 5 === 0 ? 8 : 5;
      g.beginPath(); g.moveTo(x, ry); g.lineTo(x, ry - len); g.stroke();
      if (d % 20 === 0) g.fillText(String(d), x, ry + 15);
    }
    // numéros des cellules
    if (setup.ech > 0) {
      g.font = `600 ${Math.round(H * 0.03)}px system-ui, sans-serif`;
      g.fillStyle = "#d0342c";
      g.textAlign = "left";
      g.fillText(`repérée : n° ${setup.cell}`, cx - R * 0.9, cy - R * 0.9);
    }
    const X = W * 0.56;
    txt(g, H, OBJ[setup.obj].name, X, H * 0.16, 0.045, "#e8f1f7", "left", 700);
    txt(g, H, setup.ech === 0 ? "Lame étalon" : MICRO_ECH[setup.ech].name, X, H * 0.24, 0.04, DIM);
    txt(g, H, `marqué : ×${OBJ[setup.obj].nom * 10}`, X, H * 0.36, 0.05, ACC, "left", 600);
    txt(g, H, `ouverture : ${fix(OBJ[setup.obj].NA, 2)}`, X, H * 0.44, 0.04, DIM);
    txt(g, H, lectureOk(setup) ? "image nette" : ql.net <= 0.5 ? "image floue" : "contraste insuffisant", X, H * 0.56, 0.05, lectureOk(setup) ? "#7ee081" : ORANGE, "left", 700);
  },
  readout(s) {
    const { setup } = s;
    const o = OBJ[setup.obj], ql = qualite(setup);
    const out: Reading[] = [
      { label: "Objectif et oculaire", value: `${o.name}, ouverture numérique ${fix(o.NA, 2)}, oculaire ×10 : grandissement marqué ×${o.nom * 10}` },
      { label: "Réticule", value: `${RETICULE} divisions, qui couvrent 55,6 % du diamètre du champ ; la valeur d'une division dépend de l'objectif` },
    ];
    if (!lectureOk(setup)) {
      out.push({
        label: "Image",
        value: ql.net <= 0.5 ? (setup.obj === 3 && !setup.huile ? "floue : l'objectif ×100 doit être utilisé avec de l'huile d'immersion, puis remise au point" : setup.obj !== 3 && setup.huile ? "floue : l'huile d'immersion ne s'utilise qu'avec l'objectif ×100" : "floue : fais la mise au point (la zone de netteté est étroite)") : "contraste insuffisant : règle l'ouverture du diaphragme",
        warn: true,
      });
      return out;
    }
    if (setup.ech === 0) {
      const t = traitsLame(setup.obj);
      out.push({ label: "Lame étalon (traits distants de 0,01 mm)", value: `${t.n} traits couvrent ${fix(t.div, 1)} divisions du réticule` });
    } else {
      const t = tailleCellule(setup.ech, setup.cell), fov = champUm(setup.obj);
      const dim = (um: number, seed: number) => (um > fov * 0.9 ? "dépasse le champ" : um / umParDiv(setup.obj) < 0.6 ? "trop petit pour ce grandissement" : `${fix(lireDiv(um, setup.obj, seed), 1)} divisions`);
      out.push({ label: `Cellule n° ${setup.cell} : longueur (réticule, lecture au 0,1)`, value: dim(t.L, setup.cell * 2) });
      out.push({ label: `Cellule n° ${setup.cell} : largeur (réticule, lecture au 0,1)`, value: dim(t.l, setup.cell * 2 + 1) });
    }
    return out;
  },
});
