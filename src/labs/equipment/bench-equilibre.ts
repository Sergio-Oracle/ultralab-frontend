import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import { REACTIONS, T0, constante, courbeTau, equilibre, type Conditions } from "../sim/equilibre";
import { equilibreProp } from "./props-q";

const fix = (x: number, d: number) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
/** Constante : notation scientifique française quand elle est très grande ou très petite. */
const sci = (x: number) => {
  if (x <= 0) return "0";
  if (x >= 0.01 && x < 1000) return fix(x, x < 1 ? 3 : 2);
  const e = Math.floor(Math.log10(x));
  return `${fix(x / 10 ** e, 2)} × 10${String(e).replace("-", "⁻").replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)])}`;
};
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";

interface EqS { reaction: number; tC: number; V: number; n0: number; exces: number; produit: number }
const cond = (s: EqS): Conditions => ({ tC: s.tC, V: s.V, n0: s.n0, exces: s.exces, produit: s.produit });
export const equilibreChimique = bench<EqS>({
  key: "equilibre-chimique",
  name: "Équilibre chimique : constante, taux d'avancement et loi de Le Chatelier",
  lab: "chimie",
  blurb: "Trois réactions réversibles en système fermé : l'estérification (liquide, K° = 4 à 25 °C, presque insensible à la température), la dimérisation du dioxyde d'azote N₂O₄ ⇌ 2 NO₂ (gaz, endothermique, brun quand NO₂ domine) et la synthèse de l'ammoniac N₂ + 3 H₂ ⇌ 2 NH₃ (gaz, exothermique, favorisée par la pression). On règle la température, le volume, la quantité de réactifs, un excès du premier réactif et une quantité de produits présente au départ. L'instrument trouve l'état d'équilibre en résolvant Q = K°(T), avec K°(T) donnée par la loi de van't Hoff (ΔH° constante), et compare avec l'état initial. Il n'y a aucune cinétique : on ne regarde que l'état final, pas le temps qu'il faut pour l'atteindre (l'ammoniac, par exemple, ne se forme pratiquement pas à 25 °C sans catalyseur).",
  experiment:
    "Pour l'estérification avec un mélange stœchiométrique, relève les quantités à l'équilibre et calcule K° : trouves-tu 4 ? Ajoute un excès d'acide : que devient le rendement ? Pour N₂O₄ ⇌ 2 NO₂, augmente la température puis le volume : dans quel sens se déplace l'équilibre, et pourquoi ? Pour l'ammoniac, compare 200 °C et 400 °C, puis 2 L et 20 L. Vérifie que Q = K° à l'équilibre, et que l'estérification n'est pas sensible au volume.",
  params: [
    { id: "reaction", label: "Réaction", min: 0, max: REACTIONS.length - 1, step: 1, value: 0, options: REACTIONS.map((r) => r.nom) },
    { id: "tC", label: "Température", min: 0, max: 500, step: 25, value: 25, unit: "°C" },
    { id: "V", label: "Volume", min: 1, max: 20, step: 1, value: 10, unit: "L" },
    { id: "n0", label: "Quantité de chaque réactif", min: 0.5, max: 5, step: 0.5, value: 1, unit: "mol" },
    { id: "exces", label: "Excès du premier réactif", min: 0, max: 4, step: 0.5, value: 0, unit: "mol" },
    { id: "produit", label: "Produits présents au départ", min: 0, max: 2, step: 0.5, value: 0, unit: "mol" },
  ],
  short: { reaction: "Réaction", tC: "Température", V: "Volume", n0: "Réactifs", exces: "Excès", produit: "Produits" },
  prop: (ctx, g, s) => {
    const p = equilibreProp(ctx, g);
    return {
      update: () => {
        const r = REACTIONS[s.reaction], e = equilibre(r, cond(s));
        const iNO2 = r.especes.findIndex((x) => x.court === "NO₂");
        p.update?.({ reaction: s.reaction, V: s.V, tC: s.tC, teinte: iNO2 >= 0 ? e.n[iNO2] / e.n.reduce((a, b) => a + b, 0) : 0 }, {});
      },
    };
  },
  init: () => ({ reaction: 0, tC: 25, V: 10, n0: 1, exces: 0, produit: 0 }),
  update(s, v) { s.reaction = v.reaction; s.tC = v.tC; s.V = v.V; s.n0 = v.n0; s.exces = v.exces; s.produit = v.produit; },
  draw(s, g, W, H) {
    const r = REACTIONS[s.reaction], e = equilibre(r, cond(s));
    title(g, W, H, `équilibre à ${s.tC} °C, ${s.V} L`);
    txt(g, H, r.equation, W * 0.04, H * 0.125, 0.045, "#e8f1f7", "left", 700);
    // barres : état initial (gris) et équilibre (couleur)
    const nmax = Math.max(...e.n, ...e.n0, 0.1) * 1.12;
    const bx = W * 0.04, bw = W * 0.55, y0 = H * 0.72, hmax = H * 0.46;
    const gw = bw / r.especes.length;
    r.especes.forEach((sp, i) => {
      const x = bx + i * gw + gw * 0.12, w = gw * 0.34;
      const hi = (e.n0[i] / nmax) * hmax, he = (e.n[i] / nmax) * hmax;
      g.fillStyle = "#5d7f93"; g.fillRect(x, y0 - hi, w, hi);
      g.fillStyle = sp.nu < 0 ? CYAN : ORANGE; g.fillRect(x + w + 4, y0 - he, w, he);
      txt(g, H, fix(e.n0[i], 2), x + w / 2, y0 - hi - 6, 0.028, DIM, "center");
      txt(g, H, fix(e.n[i], 2), x + w + 4 + w / 2, y0 - he - 6, 0.028, "#e8f1f7", "center", 700);
      txt(g, H, sp.court, x + w + 2, y0 + H * 0.05, 0.034, "#e8f1f7", "center");
      txt(g, H, `ν = ${sp.nu > 0 ? "+" : "−"}${Math.abs(sp.nu)}`, x + w + 2, y0 + H * 0.095, 0.026, DIM, "center");
    });
    g.strokeStyle = DIM; g.lineWidth = 1; g.beginPath(); g.moveTo(bx, y0); g.lineTo(bx + bw, y0); g.stroke();
    txt(g, H, "gris : état initial ; couleur : équilibre (mol)", bx, H * 0.185, 0.03, DIM);
    // courbe du taux d'avancement selon la température
    const c = courbeTau(r, cond(s), 10);
    const box = { x: W * 0.69, y: H * 0.24, w: W * 0.26, h: H * 0.4 };
    txt(g, H, "taux d'avancement selon T", box.x - W * 0.02, H * 0.17, 0.034, DIM);
    const pl = plot(g, box, [0, 500], [0, 1], { nx: 5, ny: 4, xLabel: "T (°C)", fmtY: (v) => fix(v, 2) });
    pl.line(c.t, c.tau, CYAN, 3);
    g.fillStyle = ACC; g.beginPath(); g.arc(pl.px(s.tC), pl.py(e.tau), 6, 0, Math.PI * 2); g.fill();
    const sens = e.sens === "direct" ? "sens direct (→)" : e.sens === "inverse" ? "sens inverse (←)" : "déjà à l'équilibre";
    txt(g, H, `K° = ${sci(e.K)} ; Q initial = ${e.q0 === null ? "indéfini" : sci(e.q0)} ; ${sens}`, W * 0.04, H * 0.865, 0.04, "#e8f1f7", "left", 700);
    txt(g, H, `τ = ${fix(e.tau * 100, 1)} % ; ξ = ${fix(e.xi, 3)} mol${r.phase === "gaz" ? ` ; P = ${fix(e.pTot, 2)} bar` : ""}`, W * 0.04, H * 0.945, 0.04, ACC, "left", 700);
  },
  readout(s) {
    const r = REACTIONS[s.reaction], e = equilibre(r, cond(s));
    const out: Reading[] = [
      { label: "Réaction", value: `${r.equation} (${r.phase === "gaz" ? "phase gazeuse, gaz parfaits" : "en solution, activités = concentrations"}) ; ΔH° = ${fix(r.dH / 1000, 1)} kJ/mol (${r.dH > 0 ? "endothermique" : "exothermique"})` },
      { label: "Conditions", value: `${s.tC} °C (${fix(s.tC + 273.15, 2)} K), ${s.V} L, ${fix(s.n0, 1)} mol de chaque jeu de réactifs, excès du premier réactif ${fix(s.exces, 1)} mol, produits présents au départ ${fix(s.produit, 1)} mol` },
      { label: "Constante d'équilibre K°(T)", value: `${sci(e.K)} (à 25 °C : ${sci(constante(r, T0))}) ; ln K° = ${fix(Math.log(e.K), 3)}` },
      { label: "État initial", value: r.especes.map((x, i) => `${x.nom} ${fix(e.n0[i], 2)} mol`).join(", ") },
      { label: "Quotient de réaction initial Q", value: e.q0 === null ? "indéfini (un réactif manque)" : `${sci(e.q0)} ; ${e.sens === "direct" ? "Q < K° : évolution dans le sens direct" : e.sens === "inverse" ? "Q > K° : évolution dans le sens inverse" : "Q = K° : le système est déjà à l'équilibre"}` },
      { label: "État d'équilibre", value: r.especes.map((x, i) => `${x.nom} ${fix(e.n[i], 3)} mol`).join(", ") },
      { label: "Concentrations à l'équilibre", value: r.especes.map((x, i) => `[${x.court}] = ${fix(e.conc[i], 4)} mol/L`).join(", ") },
      { label: "Avancement à l'équilibre", value: `ξ = ${fix(e.xi, 4)} mol (ξmax = ${fix(e.xiMax, 3)} mol)` },
      { label: "Taux d'avancement", value: `τ = ξ / ξmax = ${fix(e.tau * 100, 2)} %` },
    ];
    if (r.phase === "gaz") out.push({ label: "Pression totale à l'équilibre", value: `${fix(e.pTot, 3)} bar (loi des gaz parfaits, n_total·R·T / V)` });
    if (r.especes.some((x) => x.court === "NO₂")) {
      const i = r.especes.findIndex((x) => x.court === "NO₂");
      out.push({ label: "Couleur du gaz", value: `${fix((100 * e.n[i]) / e.n.reduce((a, b) => a + b, 0), 1)} % des molécules sont du NO₂ (brun) ; le reste est N₂O₄ (incolore)` });
    }
    if (s.reaction === 2 && s.tC < 150) out.push({ label: "Limite du modèle", value: "à cette température la réaction réelle est pratiquement bloquée (cinétique) : sans catalyseur ni chauffage, l'équilibre calculé n'est pas atteint en pratique", warn: true });
    if (s.reaction === 2 && s.tC > 300) out.push({ label: "Limite du modèle", value: "ΔH° est supposée constante : loin de 25 °C la constante calculée peut s'écarter fortement des valeurs tabulées (jusqu'à un facteur 10)", warn: true });
    return out;
  },
});
