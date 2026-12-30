import { bench, title, txt } from "../bench";
import type { Reading } from "../kit";
import { EPS0, FENETRE, K_COULOMB, NIVEAUX, champ, charges, energieMutuelle, equipotentielle, forceEntre, lignes, pointNeutre, potentiel, surUneCharge } from "../sim/champ";
import { PUISSANCE_MAX_RESISTANCE, mailles, puissances, resoudre, superposition, thevenin } from "../sim/kirchhoff";
import { champProp, kirchhoffProp } from "./props-q";

const fix = (x: number, d: number) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";
const RED = "#ff6b6b";
const WIRE = "#9ec3d6";
const signe = (x: number) => (x > 0 ? "+" : x < 0 ? "−" : "");

function fleche(g: CanvasRenderingContext2D, x: number, y: number, ang: number, color: string, s = 10) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x + Math.cos(ang) * s, y + Math.sin(ang) * s);
  g.lineTo(x + Math.cos(ang + 2.5) * s, y + Math.sin(ang + 2.5) * s);
  g.lineTo(x + Math.cos(ang - 2.5) * s, y + Math.sin(ang - 2.5) * s);
  g.closePath(); g.fill();
}

/* ================================================================== circuit de Kirchhoff */
interface KirS { E1: number; E2: number; R1: number; R2: number; R3: number; mode: number }
const NOMS_MODE = ["Les deux sources", "E1 seule (E2 remplacée par un fil)", "E2 seule (E1 remplacée par un fil)"];
export const circuitKirchhoff = bench<KirS>({
  key: "circuit-kirchhoff",
  name: "Circuit à deux mailles : lois de Kirchhoff",
  lab: "physique",
  blurb: "Deux sources de tension continue E1 et E2 alimentent trois résistances : R1 en série avec E1, R2 en série avec E2, et R3 commune aux deux mailles, reliée à la masse. L'instrument résout le circuit par la loi des nœuds (au nœud A, I1 + I2 = I3) et par la loi des mailles (la somme des tensions sur chaque maille est nulle), puis calcule les tensions, les puissances et le bilan d'énergie. Le poussoir « mode » éteint l'une des sources (remplacée par un fil) pour vérifier la superposition. Le dipôle de Thévenin vu par R3 donne la valeur de R3 qui reçoit le maximum de puissance. Les sources sont idéales (aucune résistance interne), les résistances sont parfaites ; la limite de 0,25 W d'une résistance de paillasse est signalée.",
  experiment:
    "Relève I1, I2, I3 pour les réglages de départ et vérifie la loi des nœuds. Écris la loi des mailles de gauche (E1 − R1·I1 − R3·I3) et vérifie qu'elle donne zéro. Éteins E2 puis E1 : additionne les deux courants dans R3 et compare à celui des deux sources ensemble. Mets E2 en négatif : que devient le sens de I2 et que fait la source E2 ? Fais varier R3 : pour quelle valeur la puissance dans R3 est-elle maximale, et que vaut alors Rth ?",
  params: [
    { id: "E1", label: "Source E1", min: 0, max: 24, step: 1, value: 12, unit: "V" },
    { id: "E2", label: "Source E2", min: -24, max: 24, step: 1, value: 6, unit: "V" },
    { id: "R1", label: "Résistance R1", min: 10, max: 1000, step: 10, value: 100, unit: "Ω" },
    { id: "R2", label: "Résistance R2", min: 10, max: 1000, step: 10, value: 220, unit: "Ω" },
    { id: "R3", label: "Résistance R3", min: 10, max: 1000, step: 10, value: 330, unit: "Ω" },
    { id: "mode", label: "Sources allumées", min: 0, max: 2, step: 1, value: 0, options: NOMS_MODE },
  ],
  short: { E1: "E1", E2: "E2", R1: "R1", R2: "R2", R3: "R3", mode: "Mode" },
  prop: (ctx, g, s) => {
    const p = kirchhoffProp(ctx, g);
    return {
      update: () => {
        const e = resoudre(s), w = puissances(e, s);
        p.update?.({ i1: e.i1, i2: e.i2, i3: e.i3, surchauffe: [w.r1 > PUISSANCE_MAX_RESISTANCE, w.r2 > PUISSANCE_MAX_RESISTANCE, w.r3 > PUISSANCE_MAX_RESISTANCE] }, {});
      },
    };
  },
  init: () => ({ E1: 12, E2: 6, R1: 100, R2: 220, R3: 330, mode: 0 }),
  update(s, v) { s.E1 = v.E1; s.E2 = v.E2; s.R1 = v.R1; s.R2 = v.R2; s.R3 = v.R3; s.mode = v.mode; },
  draw(s, g, W, H) {
    const e = resoudre(s), w = puissances(e, s);
    title(g, W, H, `Kirchhoff : V_A = ${fix(e.va, 2)} V`);
    const xL = W * 0.13, xA = W * 0.5, xR = W * 0.87, yT = H * 0.28, yB = H * 0.7, yM = (yT + yB) / 2;
    const c1 = (xL + xA) / 2, c2 = (xA + xR) / 2;
    g.strokeStyle = WIRE; g.lineWidth = 3; g.lineCap = "round";
    const L = (x1: number, y1: number, x2: number, y2: number) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    // fils
    L(xL, yT, c1 - 46, yT); L(c1 + 46, yT, xA, yT); L(xA, yT, c2 - 46, yT); L(c2 + 46, yT, xR, yT);
    L(xA, yT, xA, yM - 46); L(xA, yM + 46, xA, yB);
    L(xL, yB, xR, yB);
    // résistances
    const res = (cx: number, cy: number, vert: boolean, nom: string, val: number, u: number, p: number) => {
      const bw = vert ? 26 : 92, bh = vert ? 92 : 26;
      g.fillStyle = "#10222c"; g.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
      g.strokeStyle = p > PUISSANCE_MAX_RESISTANCE ? RED : ACC; g.lineWidth = 3; g.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
      if (vert) {
        txt(g, H, `${nom} = ${val} Ω`, cx + 24, cy - 6, 0.04, "#e8f1f7");
        txt(g, H, `U = ${fix(Math.abs(u), 2)} V`, cx + 24, cy + 20, 0.034, DIM);
        txt(g, H, `${fix(p, 3)} W`, cx + 24, cy + 44, 0.034, p > PUISSANCE_MAX_RESISTANCE ? RED : DIM);
      } else {
        txt(g, H, `${nom} = ${val} Ω`, cx, cy - 24, 0.04, "#e8f1f7", "center");
        txt(g, H, `U = ${fix(Math.abs(u), 2)} V`, cx, cy + 40, 0.034, DIM, "center");
        txt(g, H, `${fix(p, 3)} W`, cx, cy + 66, 0.034, p > PUISSANCE_MAX_RESISTANCE ? RED : DIM, "center");
      }
    };
    res(c1, yT, false, "R1", s.R1, s.R1 * e.i1, w.r1);
    res(c2, yT, false, "R2", s.R2, s.R2 * e.i2, w.r2);
    res(xA, yM, true, "R3", s.R3, s.R3 * e.i3, w.r3);
    // sources
    const pile = (x: number, off: boolean, E: number, nom: string, cote: 1 | -1 = 1) => {
      g.strokeStyle = WIRE; g.lineWidth = 3;
      if (off) { L(x, yT, x, yB); txt(g, H, `${nom} éteinte : fil`, x + 14 * cote, yM, 0.034, ORANGE, cote > 0 ? "left" : "right"); return; }
      L(x, yT, x, yM - 14); L(x, yM + 14, x, yB);
      const haut = E >= 0; // la plaque longue (+) est en haut quand E > 0
      g.strokeStyle = "#e8f1f7"; g.lineWidth = 4;
      L(x - 22, haut ? yM - 14 : yM + 14, x + 22, haut ? yM - 14 : yM + 14);
      g.lineWidth = 7;
      L(x - 12, haut ? yM + 14 : yM - 14, x + 12, haut ? yM + 14 : yM - 14);
      txt(g, H, "+", x + 30 * cote, (haut ? yM - 14 : yM + 14) + 6, 0.05, ORANGE, cote > 0 ? "left" : "right");
      txt(g, H, `${nom} = ${fix(E, 0)} V`, x + 30 * cote, yM + 64, 0.04, "#e8f1f7", cote > 0 ? "left" : "right");
    };
    pile(xL, s.mode === 2, s.E1, "E1");
    pile(xR, s.mode === 1, s.E2, "E2", -1);
    // nœud A et masse
    g.fillStyle = CYAN; g.beginPath(); g.arc(xA, yT, 8, 0, Math.PI * 2); g.fill();
    txt(g, H, `A : ${fix(e.va, 2)} V`, xA, yT - 28, 0.042, CYAN, "center", 700);
    g.strokeStyle = WIRE; g.lineWidth = 3;
    L(xA, yB, xA, yB + 12); L(xA - 20, yB + 12, xA + 20, yB + 12); L(xA - 13, yB + 20, xA + 13, yB + 20); L(xA - 6, yB + 28, xA + 6, yB + 28);
    // courants (flèches et valeurs)
    const mA = (x: number) => `${fix(x * 1000, 2)} mA`;
    const sens = (x: number) => (x >= 0 ? 1 : -1);
    const xi1 = (xL + c1 - 46) / 2, xi2 = (c2 + 46 + xR) / 2, yi3 = (yM + 46 + yB) / 2;
    fleche(g, xi1, yT, sens(e.i1) > 0 ? 0 : Math.PI, ACC);
    txt(g, H, `I1 = ${mA(e.i1)}`, xi1 - 22, yT + 34, 0.032, ACC, "center", 700);
    fleche(g, xi2, yT, sens(e.i2) > 0 ? Math.PI : 0, ACC);
    txt(g, H, `I2 = ${mA(e.i2)}`, xi2 + 22, yT + 34, 0.032, ACC, "center", 700);
    fleche(g, xA, yi3, sens(e.i3) > 0 ? Math.PI / 2 : -Math.PI / 2, ACC);
    txt(g, H, `I3 = ${mA(e.i3)}`, xA + 22, yi3 + 6, 0.04, ACC, "left", 700);
    // lois
    txt(g, H, `nœud A : I1 + I2 = ${fix(e.i1 * 1000, 2)} ${signe(e.i2) === "−" ? "−" : "+"} ${fix(Math.abs(e.i2) * 1000, 2)} = ${fix((e.i1 + e.i2) * 1000, 2)} mA = I3`, W * 0.04, H * 0.885, 0.04, "#e8f1f7", "left", 700);
    txt(g, H, `maille de gauche : E1 − R1·I1 − R3·I3 = ${fix(e.e1, 2)} − ${fix(s.R1 * e.i1, 2)} − ${fix(s.R3 * e.i3, 2)} = ${fix(e.e1 - s.R1 * e.i1 - s.R3 * e.i3, 2)} V`, W * 0.04, H * 0.95, 0.034, DIM);
  },
  readout(s) {
    const e = resoudre(s), w = puissances(e, s), m = mailles(s), t = thevenin(s), sp = superposition(s);
    const mA = (x: number) => `${fix(x * 1000, 3)} mA`;
    const out: Reading[] = [
      { label: "Réglages", value: `E1 = ${fix(s.E1, 0)} V, E2 = ${fix(s.E2, 0)} V, R1 = ${s.R1} Ω, R2 = ${s.R2} Ω, R3 = ${s.R3} Ω ; ${NOMS_MODE[s.mode].toLowerCase()}` },
      { label: "Potentiel du nœud A", value: `V_A = ${fix(e.va, 3)} V par rapport à la masse` },
      { label: "Courant I1 (de E1 vers A)", value: `${mA(e.i1)}${e.i1 < 0 ? " : en réalité de A vers E1" : ""}` },
      { label: "Courant I2 (de E2 vers A)", value: `${mA(e.i2)}${e.i2 < 0 ? " : en réalité de A vers E2" : ""}` },
      { label: "Courant I3 (de A vers la masse)", value: mA(e.i3) },
      { label: "Loi des nœuds au point A", value: `I1 + I2 = ${mA(e.i1 + e.i2)} ; I3 = ${mA(e.i3)}` },
      { label: "Loi des mailles, maille de gauche", value: `E1 − R1·I1 − R3·I3 = ${fix(e.e1, 3)} − ${fix(s.R1 * e.i1, 3)} − ${fix(s.R3 * e.i3, 3)} = ${fix(e.e1 - s.R1 * e.i1 - s.R3 * e.i3, 3)} V` },
      { label: "Loi des mailles, maille de droite", value: `E2 − R2·I2 − R3·I3 = ${fix(e.e2, 3)} − ${fix(s.R2 * e.i2, 3)} − ${fix(s.R3 * e.i3, 3)} = ${fix(e.e2 - s.R2 * e.i2 - s.R3 * e.i3, 3)} V` },
      { label: "Courants de maille (méthode de Cramer)", value: `i_a = ${mA(m.i1)}, i_b = ${mA(m.i2)} ; déterminant ${fix(m.det, 0)} Ω²` },
      { label: "Tensions aux bornes", value: `U1 = ${fix(s.R1 * e.i1, 3)} V, U2 = ${fix(s.R2 * e.i2, 3)} V, U3 = ${fix(s.R3 * e.i3, 3)} V` },
      { label: "Puissance dissipée", value: `R1 : ${fix(w.r1 * 1000, 2)} mW, R2 : ${fix(w.r2 * 1000, 2)} mW, R3 : ${fix(w.r3 * 1000, 2)} mW ; total ${fix(w.dissipee * 1000, 2)} mW` },
      { label: "Puissance fournie par les sources", value: `E1 : ${fix(w.s1 * 1000, 2)} mW, E2 : ${fix(w.s2 * 1000, 2)} mW ; total ${fix(w.fournie * 1000, 2)} mW` },
      { label: "Bilan d'énergie", value: `fournie − dissipée = ${fix((w.fournie - w.dissipee) * 1e6, 3)} µW (conservation)` },
      { label: "Superposition (E1 seule + E2 seule)", value: `I3 = ${mA(sp.seul1.i3)} + ${mA(sp.seul2.i3)} = ${mA(sp.somme.i3)}` },
      { label: "Dipôle de Thévenin vu par R3", value: `E_th = ${fix(t.eth, 3)} V, R_th = ${fix(t.rth, 2)} Ω ; puissance maximale transmissible ${fix(t.pmax * 1000, 2)} mW quand R3 = R_th` },
      { label: "Puissance dans R3 / maximum possible", value: s.mode === 0 ? `${fix(w.r3 * 1000, 2)} mW sur ${fix(t.pmax * 1000, 2)} mW${t.pmax > 1e-12 ? ` (${fix((100 * w.r3) / t.pmax, 0)} %)` : ""}` : "sans objet : une seule source est allumée (le maximum se calcule avec les deux)" },
    ];
    if (s.mode !== 0) out.push({ label: s.mode === 1 ? "E2 éteinte" : "E1 éteinte", value: "la source éteinte est remplacée par un fil (tension de zéro volt) : le courant qu'elle impose est libre" });
    ([["R1", w.r1], ["R2", w.r2], ["R3", w.r3]] as const).forEach(([n, p]) => {
      if (p > PUISSANCE_MAX_RESISTANCE) out.push({ label: `${n} en surchauffe`, value: `${fix(p, 2)} W dissipés : une résistance de paillasse de 1/4 W (0,25 W) brûlerait`, warn: true });
    });
    if (w.s1 < -1e-9 || w.s2 < -1e-9) out.push({ label: "Source qui reçoit de l'énergie", value: `${w.s1 < -1e-9 ? "E1" : "E2"} absorbe de la puissance (courant qui entre par le + : comme une batterie en charge)`, warn: true });
    return out;
  },
});

/* ================================================================== champ électrique de deux charges */
interface ChampS { q1: number; q2: number; d: number; px: number; py: number; vue: number; key: string; a: ChampA }
const analyseChamp = (q1: number, q2: number, d: number, px: number, py: number) => {
  const cs = charges(q1, q2, d);
  const p = { x: px / 100, y: py / 100 };
  const vp = potentiel(cs, p.x, p.y);
  return { cs, p, vp, f: champ(cs, p.x, p.y), lignes: lignes(cs), niveaux: NIVEAUX.map((n) => ({ n, segs: equipotentielle(cs, n) })), sonde: equipotentielle(cs, vp) };
};
type ChampA = ReturnType<typeof analyseChamp>;
const NOMS_VUE = ["Lignes de champ et équipotentielles", "Lignes de champ seules", "Équipotentielles seules"];
export const champElectrique = bench<ChampS>({
  key: "champ-electrique",
  name: "Champ électrique de deux charges : lignes de champ et équipotentielles",
  lab: "physique",
  blurb: "Deux charges ponctuelles de −10 à +10 nC, placées sur l'axe horizontal à la distance choisie l'une de l'autre, dans le vide. L'instrument calcule exactement (loi de Coulomb et superposition) le champ et le potentiel en tout point du plan, trace les lignes de champ (leur nombre est proportionnel à la charge) et les équipotentielles à des valeurs fixes de 25 V à 800 V, plus celle qui passe par la sonde. Une sonde jaune se déplace au pas de 1 cm : le champ y est donné par ses composantes et sa norme, avec la contribution de chaque charge. On y lit aussi la force entre les charges, le point où le champ s'annule, le moment dipolaire et le flux total de Gauss. Calcul en deux dimensions pour des charges ponctuelles : pas de conducteur, pas de diélectrique.",
  experiment:
    "Avec une seule charge (q2 = 0), mesure le champ à 5, 10 et 20 cm : E × r² est-il constant ? Mets deux charges égales : où le champ s'annule-t-il, et que vaut le potentiel à cet endroit ? Passe à des charges opposées : sur quelle ligne le potentiel est-il nul ? Compare le champ du dipôle sur l'axe à 2kp/r³. Vérifie que la ligne de champ coupe l'équipotentielle de la sonde à angle droit. Sépare les charges de 10 à 30 cm : que deviennent la force et l'énergie ?",
  params: [
    { id: "q1", label: "Charge q1 (à gauche)", min: -10, max: 10, step: 1, value: 5, unit: "nC" },
    { id: "q2", label: "Charge q2 (à droite)", min: -10, max: 10, step: 1, value: -5, unit: "nC" },
    { id: "d", label: "Distance entre les charges", min: 4, max: 30, step: 2, value: 10, unit: "cm" },
    { id: "px", label: "Sonde : abscisse", min: -18, max: 18, step: 1, value: 6, unit: "cm" },
    { id: "py", label: "Sonde : ordonnée", min: -10, max: 10, step: 1, value: 4, unit: "cm" },
    { id: "vue", label: "Affichage", min: 0, max: 2, step: 1, value: 0, options: NOMS_VUE },
  ],
  short: { q1: "q1", q2: "q2", d: "Distance", px: "Sonde x", py: "Sonde y", vue: "Affichage" },
  prop: (ctx, g, s) => {
    const p = champProp(ctx, g);
    return { update: () => p.update?.({ q1: s.q1, q2: s.q2, x1: -s.d / 200, x2: s.d / 200, px: s.px, py: s.py, ex: s.a.f.ex, ey: s.a.f.ey }, {}) };
  },
  init: () => ({ q1: 5, q2: -5, d: 10, px: 6, py: 4, vue: 0, key: JSON.stringify([5, -5, 10, 6, 4]), a: analyseChamp(5, -5, 10, 6, 4) }),
  update(s, v) {
    s.q1 = v.q1; s.q2 = v.q2; s.d = v.d; s.px = v.px; s.py = v.py; s.vue = v.vue;
    const k = JSON.stringify([v.q1, v.q2, v.d, v.px, v.py]);
    if (k !== s.key) { s.key = k; s.a = analyseChamp(v.q1, v.q2, v.d, v.px, v.py); }
  },
  draw(s, g, W, H) {
    const a = s.a;
    title(g, W, H, `champ de deux charges : q1 = ${signe(s.q1)}${Math.abs(s.q1)} nC, q2 = ${signe(s.q2)}${Math.abs(s.q2)} nC`);
    const b = { x: W * 0.04, y: H * 0.13, w: W * 0.6, h: H * 0.62 };
    const sc = Math.min(b.w / (FENETRE.x1 - FENETRE.x0), b.h / (FENETRE.y1 - FENETRE.y0));
    const ox = b.x + (b.w - sc * (FENETRE.x1 - FENETRE.x0)) / 2, oy = b.y + (b.h - sc * (FENETRE.y1 - FENETRE.y0)) / 2;
    const X = (x: number) => ox + (x - FENETRE.x0) * sc, Y = (y: number) => oy + (FENETRE.y1 - y) * sc;
    g.fillStyle = "#10222c"; g.fillRect(b.x, b.y, b.w, b.h);
    g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
    // axes gradués tous les 10 cm
    g.strokeStyle = "#1d3544"; g.lineWidth = 1;
    for (let x = -0.2; x <= 0.2001; x += 0.1) { g.beginPath(); g.moveTo(X(x), b.y); g.lineTo(X(x), b.y + b.h); g.stroke(); }
    for (let y = -0.1; y <= 0.1001; y += 0.1) { g.beginPath(); g.moveTo(b.x, Y(y)); g.lineTo(b.x + b.w, Y(y)); g.stroke(); }
    const trace = (segs: [number, number, number, number][], color: string, lw: number) => {
      g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
      for (const q of segs) { g.moveTo(X(q[0]), Y(q[1])); g.lineTo(X(q[2]), Y(q[3])); }
      g.stroke();
    };
    if (s.vue !== 1) {
      for (const n of a.niveaux) trace(n.segs, n.n > 0 ? "rgba(255,157,58,0.55)" : n.n < 0 ? "rgba(77,208,225,0.55)" : "rgba(232,241,247,0.8)", n.n === 0 ? 2 : 1.2);
      trace(a.sonde, ACC, 2.5);
    }
    if (s.vue !== 2) {
      g.strokeStyle = "#b9d2e0"; g.lineWidth = 1.6;
      for (const l of a.lignes) {
        g.beginPath();
        l.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
        g.stroke();
        if (l.length > 8) { // petite flèche au milieu de chaque ligne
          const m = Math.floor(l.length / 2), p0 = l[m - 1], p1 = l[m];
          const sens = a.cs.reduce((t, c) => t + c.q, 0) >= 0 ? 1 : -1;
          fleche(g, X(p1[0]), Y(p1[1]), Math.atan2(-(p1[1] - p0[1]) * sens, (p1[0] - p0[0]) * sens), "#b9d2e0", 6);
        }
      }
    }
    // charges
    a.cs.forEach((c, i) => {
      const q = i === 0 ? s.q1 : s.q2;
      const r = 8 + 2.2 * Math.sqrt(Math.abs(q));
      g.fillStyle = q > 0 ? ORANGE : q < 0 ? CYAN : "#7a8c97";
      g.beginPath(); g.arc(X(c.x), Y(c.y), r, 0, Math.PI * 2); g.fill();
      txt(g, H, q > 0 ? "+" : q < 0 ? "−" : "0", X(c.x), Y(c.y) + H * 0.017, 0.05, "#0e1a24", "center", 700);
    });
    // sonde et flèche du champ
    const sx = X(a.p.x), sy = Y(a.p.y);
    if (a.f.e > 1e-9) {
      const ang = Math.atan2(-a.f.ey, a.f.ex), L = 44;
      g.strokeStyle = ACC; g.lineWidth = 3; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(ang) * L, sy + Math.sin(ang) * L); g.stroke();
      fleche(g, sx + Math.cos(ang) * L, sy + Math.sin(ang) * L, ang, ACC, 10);
    }
    g.fillStyle = ACC; g.beginPath(); g.arc(sx, sy, 6, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = DIM; g.lineWidth = 1; g.strokeRect(b.x, b.y, b.w, b.h);
    txt(g, H, "grille : 10 cm", b.x + 8, b.y + b.h - 8, 0.028, DIM);
    // colonne de droite
    const x0 = W * 0.67;
    txt(g, H, "sonde", x0, H * 0.17, 0.034, DIM);
    txt(g, H, `(${s.px} ; ${s.py}) cm`, x0, H * 0.225, 0.042, ACC, "left", 700);
    txt(g, H, "champ E", x0, H * 0.31, 0.034, DIM);
    txt(g, H, `${fix(a.f.e, 0)} V/m`, x0, H * 0.365, 0.05, "#e8f1f7", "left", 700);
    txt(g, H, "potentiel V", x0, H * 0.45, 0.034, DIM);
    txt(g, H, `${fix(a.vp, 0)} V`, x0, H * 0.505, 0.05, a.vp >= 0 ? ORANGE : CYAN, "left", 700);
    txt(g, H, "orange : V > 0, cyan : V < 0", x0, H * 0.6, 0.028, DIM);
    txt(g, H, "blanc : V = 0 ; jaune : V de la sonde", x0, H * 0.645, 0.028, DIM);
    txt(g, H, "niveaux : 25, 50, 100, 200, 400, 800 V", x0, H * 0.69, 0.028, DIM);
    const F = forceEntre(a.cs);
    txt(g, H, `force entre les charges : ${fix(Math.abs(F) * 1e6, 1)} µN, ${F > 0 ? "répulsion" : F < 0 ? "attraction" : "aucune"}`, W * 0.04, H * 0.85, 0.04, "#e8f1f7", "left", 700);
    txt(g, H, surUneCharge(a.cs, a.p.x, a.p.y) ? "la sonde est sur une charge : champ non défini" : `E = (${fix(a.f.ex, 0)} ; ${fix(a.f.ey, 0)}) V/m`, W * 0.04, H * 0.93, 0.036, surUneCharge(a.cs, a.p.x, a.p.y) ? RED : DIM);
  },
  readout(s) {
    const a = s.a, [c1, c2] = a.cs, p = a.p;
    const e1 = champ([c1], p.x, p.y), e2 = champ([c2], p.x, p.y);
    const r1 = Math.hypot(p.x - c1.x, p.y - c1.y), r2 = Math.hypot(p.x - c2.x, p.y - c2.y);
    const Q = (s.q1 + s.q2) * 1e-9;
    const out: Reading[] = [
      { label: "Charges", value: `q1 = ${fix(s.q1, 0)} nC en x = ${fix(-s.d / 2, 1)} cm ; q2 = ${fix(s.q2, 0)} nC en x = ${fix(s.d / 2, 1)} cm ; distance ${s.d} cm` },
    ];
    if (s.q1 !== 0 && s.q2 !== 0) {
      const F = forceEntre(a.cs);
      out.push({ label: "Force entre les charges (loi de Coulomb)", value: `F = k·|q1·q2| / d² = ${fix(Math.abs(F) * 1e6, 3)} µN, ${F > 0 ? "répulsive (charges de même signe)" : "attractive (charges de signes opposés)"}` });
      out.push({ label: "Énergie potentielle des deux charges", value: `U = k·q1·q2 / d = ${fix(energieMutuelle(a.cs) * 1e6, 3)} µJ` });
    }
    out.push({ label: "Sonde", value: `x = ${s.px} cm, y = ${s.py} cm ; à ${fix(r1 * 100, 2)} cm de q1 et ${fix(r2 * 100, 2)} cm de q2` });
    if (surUneCharge(a.cs, p.x, p.y)) { out.push({ label: "Sonde sur une charge", value: "le champ d'une charge ponctuelle diverge à son emplacement : écarte la sonde", warn: true }); return out; }
    const ang = Math.atan2(a.f.ey, a.f.ex) * 180 / Math.PI;
    out.push({ label: "Champ à la sonde", value: `E_x = ${fix(a.f.ex, 1)} V/m, E_y = ${fix(a.f.ey, 1)} V/m ; E = ${fix(a.f.e, 1)} V/m, direction ${fix(ang, 1)}°` });
    out.push({ label: "Contribution de q1 au champ", value: `E1 = ${fix(e1.e, 1)} V/m (E1x = ${fix(e1.ex, 1)}, E1y = ${fix(e1.ey, 1)})` });
    out.push({ label: "Contribution de q2 au champ", value: `E2 = ${fix(e2.e, 1)} V/m (E2x = ${fix(e2.ex, 1)}, E2y = ${fix(e2.ey, 1)})` });
    out.push({ label: "Potentiel à la sonde", value: `V = ${fix(a.vp, 2)} V (V1 = ${fix(potentiel([c1], p.x, p.y), 2)} V, V2 = ${fix(potentiel([c2], p.x, p.y), 2)} V)` });
    out.push({ label: "Force sur une charge d'essai de +1 nC", value: `F = q·E = ${fix(a.f.e * 1e-9 * 1e6, 3)} µN dans la direction du champ` });
    out.push({ label: "Potentiel au milieu des deux charges", value: `${fix(potentiel(a.cs, 0, 0), 2)} V ; champ ${fix(champ(a.cs, 0, 0).e, 1)} V/m` });
    const pn = pointNeutre(a.cs);
    out.push({ label: "Point où le champ s'annule (sur l'axe)", value: pn === null ? "aucun" : `x = ${fix(pn * 100, 2)} cm (champ résultant ${fix(champ(a.cs, pn, 0).e, 2)} V/m)` });
    out.push({ label: "Flux total à travers une surface fermée entourant les deux charges (Gauss)", value: `Φ = Q / ε₀ = ${fix(Q / EPS0, 1)} V·m (Q = ${fix(Q * 1e9, 0)} nC)` });
    if (s.q1 === -s.q2 && s.q1 !== 0) {
      const pm = Math.abs(c1.q) * (s.d / 100);
      const r = Math.hypot(p.x, p.y), cosT = r > 0 ? p.x / r : 0;
      const approx = (K_COULOMB * pm / r ** 3) * Math.sqrt(1 + 3 * cosT * cosT);
      out.push({ label: "Dipôle : moment dipolaire", value: `p = |q|·d = ${fix(pm * 1e9, 3)} nC·m` });
      out.push({ label: "Dipôle : approximation loin des charges", value: `E ≈ k·p·√(1 + 3cos²θ) / r³ = ${fix(approx, 1)} V/m à r = ${fix(r * 100, 1)} cm (valeur exacte ${fix(a.f.e, 1)} V/m, écart ${fix((100 * Math.abs(approx - a.f.e)) / a.f.e, 1)} %)` });
    }
    return out;
  },
});
