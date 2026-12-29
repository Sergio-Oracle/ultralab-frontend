import { bench, title, txt } from "../bench";
import type { Reading } from "../kit";
import {
  DIAPH, F_DIV, GON_INCID, GRATINGS, H_OBJ, LENSES, MICH_REGLAGE, MICH_SOURCES, OPT_MODE, SOURCES, dm, goniometre, michelson, optics, uRail, uNetteté,
  type GonResult, type GonSetup, type MichResult, type MichSetup, type OptResult, type OptSetup,
} from "../sim/optbench";
import { gonioProp, michProp, optBenchProp } from "./props-f";

const num = (x: number, d = 3) => String(Number(x.toPrecision(d))).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";

/** Couleur d'une raie spectrale : on évite le violet, la raie de 405 nm est rendue en bleu profond. */
export function nmColor(nm: number): string {
  if (nm < 440) return "#3d5cff";
  if (nm < 490) return "#2f9bff";
  if (nm < 510) return "#22d3c5";
  if (nm < 570) return "#5be05a";
  if (nm < 590) return "#ffd23a";
  if (nm < 650) return "#ff6a3a";
  return "#ff3b30";
}

/* ================================================================== banc d'optique de 2 m */
interface OptS { r: OptResult; setup: OptSetup }
const optSetup = (v: Record<string, number>): OptSetup => ({ lens: v.lens, xl: v.xl, xe: v.xe, diaph: v.diaph, mode: v.mode });
export const bancOptique = bench<OptS>({
  key: "banc-optique",
  name: "Banc d'optique de 2 m",
  lab: "physique",
  blurb: "Un banc d'optique gradué au millimètre : un objet lumineux (une flèche) au zéro, une lentille sur cavalier et un écran. L'image n'est nette que dans une zone de quelques millimètres, dont la largeur dépend de l'ouverture du diaphragme : on ne trouve donc jamais la position exacte, seulement un intervalle. Les focales réelles s'écartent des valeurs marquées de quelques pourcents.",
  experiment:
    "Place la lentille à 35 cm de l'objet et cherche la position de l'écran où l'image est la plus nette : relève p et p′. Referme le diaphragme : la zone de netteté s'élargit. Fixe l'écran à 90 cm de l'objet et cherche les deux positions de la lentille qui donnent une image nette (méthode de Bessel). Passe en autocollimation avec le miroir plan : l'image revient sur l'objet quand la lentille est à une focale. Essaie le doublet convergent-divergent accolé.",
  params: [
    { id: "lens", label: "Lentille", min: 0, max: LENSES.length - 1, step: 1, value: 1, options: LENSES.map((l) => l.name) },
    { id: "xl", label: "Position de la lentille", min: 5, max: 195, step: 0.1, value: 35, unit: "cm" },
    { id: "xe", label: "Position de l'écran", min: 20, max: 200, step: 0.1, value: 80, unit: "cm" },
    { id: "diaph", label: "Diaphragme", min: 0, max: 1, step: 1, value: 0, options: DIAPH.map((d) => d.name) },
    { id: "mode", label: "Montage", min: 0, max: 1, step: 1, value: 0, options: OPT_MODE },
  ],
  short: { lens: "Lentille", xl: "Lentille x", xe: "Écran x", diaph: "Diaph.", mode: "Montage" },
  prop: optBenchProp,
  init: () => ({ r: optics({ lens: 1, xl: 35, xe: 80, diaph: 0, mode: 0 }), setup: { lens: 1, xl: 35, xe: 80, diaph: 0, mode: 0 } }),
  update(s, v) {
    s.setup = optSetup(v);
    s.r = optics(s.setup);
  },
  draw(s, g, W, H) {
    const { r, setup } = s;
    title(g, W, H, "Banc d'optique · graduation au mm");
    const X = (cm: number) => W * 0.04 + (cm / 200) * W * 0.92;
    const yAxis = H * 0.34, k = H * 0.06; // 1 cm de hauteur = 6 % de l'écran (échelle verticale agrandie)
    // rail gradué
    g.fillStyle = "#2a3a46";
    g.fillRect(W * 0.03, yAxis + H * 0.28, W * 0.94, H * 0.05);
    g.strokeStyle = "#8fb3c8";
    g.fillStyle = "#8fb3c8";
    g.lineWidth = 1;
    g.font = `500 ${Math.round(H * 0.04)}px system-ui, sans-serif`;
    g.textAlign = "center";
    for (let c = 0; c <= 200; c += 10) {
      g.beginPath();
      g.moveTo(X(c), yAxis + H * 0.28);
      g.lineTo(X(c), yAxis + H * (c % 50 === 0 ? 0.35 : 0.32));
      g.stroke();
      if (c % 20 === 0) g.fillText(String(c), X(c), yAxis + H * 0.4);
    }
    // axe optique
    g.strokeStyle = "#274456";
    g.beginPath();
    g.moveTo(W * 0.03, yAxis);
    g.lineTo(W * 0.97, yAxis);
    g.stroke();
    // objet : flèche de 2 cm au zéro
    g.strokeStyle = ACC;
    g.fillStyle = ACC;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(X(0), yAxis);
    g.lineTo(X(0), yAxis - H_OBJ * k);
    g.stroke();
    g.beginPath();
    g.moveTo(X(0), yAxis - H_OBJ * k - 8);
    g.lineTo(X(0) - 6, yAxis - H_OBJ * k + 4);
    g.lineTo(X(0) + 6, yAxis - H_OBJ * k + 4);
    g.fill();
    // lentille
    const D = DIAPH[setup.diaph].D;
    g.strokeStyle = "#8fd0ff";
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(X(setup.xl), yAxis, 7, 1.5 * k * 1.5, 0, 0, 7);
    g.stroke();
    g.strokeStyle = "#e8f1f7";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(X(setup.xl), yAxis - (D / 2) * k - 8);
    g.lineTo(X(setup.xl), yAxis - (D / 2) * k);
    g.moveTo(X(setup.xl), yAxis + (D / 2) * k);
    g.lineTo(X(setup.xl), yAxis + (D / 2) * k + 8);
    g.stroke();
    if (setup.mode === 1) {
      g.fillStyle = "#c4ccd1";
      g.fillRect(X(setup.xl) + 8, yAxis - 2.2 * k, 6, 4.4 * k);
    }
    // rayons (deux rayons principaux) et image
    if (r.real && setup.mode === 0) {
      const xi = r.xi, hi = -r.gamma * 0 - r.hImg; // image inversée, vers le bas
      g.lineWidth = 2;
      g.strokeStyle = "rgba(255,213,79,0.7)";
      const tip = (xx: number, hh: number) => [X(xx), yAxis - hh * k] as const;
      const [ox, oy] = tip(0, H_OBJ), [lx, ly1] = tip(setup.xl, H_OBJ), [ix, iy] = tip(xi, hi);
      g.beginPath();
      g.moveTo(ox, oy);
      g.lineTo(lx, ly1);
      g.lineTo(ix, iy);
      g.moveTo(ox, oy);
      g.lineTo(ix, iy);
      g.stroke();
      // écran et tache
      g.fillStyle = "#e8e6dc";
      g.fillRect(X(setup.xe) - 3, yAxis - 3.2 * k, 6, 6.4 * k);
      const dy = (setup.xe - xi) * 0;
      void dy;
      g.save();
      const blurPx = Math.min(30, r.blur * k * 1.2);
      g.shadowColor = "rgba(255,213,79,0.9)";
      g.shadowBlur = blurPx;
      g.strokeStyle = ACC;
      g.lineWidth = Math.max(2, 3 - r.blur * 20);
      const sy = yAxis + r.hImg * k * (r.sharp > 0.02 ? 1 : 0.2);
      g.globalAlpha = 0.25 + 0.75 * r.sharp;
      g.beginPath();
      g.moveTo(X(setup.xe) + 4, yAxis);
      g.lineTo(X(setup.xe) + 4, sy);
      g.stroke();
      g.restore();
    } else if (setup.mode === 0) {
      g.fillStyle = "#e8e6dc";
      g.fillRect(X(setup.xe) - 3, yAxis - 3.2 * k, 6, 6.4 * k);
      txt(g, H, "objet dans la focale : pas d'image réelle", W * 0.5, H * 0.18, 0.05, "#ff8a65", "center", 700);
    }
    txt(g, H, r.real ? (r.net ? "image nette" : `image floue · cercle de flou ${num(r.blur * 10, 2)} mm`) : "pas d'image", W * 0.04, H * 0.87, 0.05, r.net ? "#7ee08b" : "#ffb74d", "left", 700);
    txt(g, H, `lentille à ${num(setup.xl, 4)} cm · écran à ${num(setup.xe, 4)} cm`, W * 0.04, H * 0.95, 0.042, DIM, "left");
  },
  readout(s) {
    const { r, setup } = s;
    const u = 2 * uRail();
    const out: Reading[] = [
      { label: "Position de l'objet", value: "0,0 cm (zéro du rail)" },
      { label: "Distance objet-lentille p", value: `${num(r.p, 4)} ± ${num(u, 2)} cm` },
    ];
    if (setup.mode === 0) out.push({ label: "Distance lentille-écran p′", value: `${num(setup.xe - setup.xl, 4)} ± ${num(u, 2)} cm` });
    else out.push({ label: "Montage", value: "le miroir plan renvoie la lumière : l'image se forme près de l'objet" });
    if (!r.real) out.push({ label: "Image", value: "pas d'image réelle : la lentille est trop près de l'objet", warn: true });
    else {
      out.push({ label: "Image", value: r.net ? "nette" : `floue, cercle de flou de ${num(r.blur * 10, 2)} mm`, warn: !r.net });
      out.push({ label: "Zone où l'image paraît nette", value: `± ${num(r.zone, 2)} cm autour de la position exacte (incertitude-type ${num(uNetteté(r), 2)} cm)` });
      out.push({ label: "Hauteur de l'image (valeur absolue)", value: `${num(r.hImg, 3)} cm pour un objet de ${H_OBJ} cm` });
    }
    out.push({ label: "Lentille", value: setup.lens === 3 ? `doublet convergente 10 cm + divergente de ${num(F_DIV, 3)} cm marqués (distance focale équivalente à mesurer)` : "focale réelle à mesurer (la valeur marquée est approchée)" });
    return out;
  },
});

/* ================================================================== goniomètre à réseau */
interface GonS { r: GonResult; setup: GonSetup }
const gonSetup = (v: Record<string, number>): GonSetup => ({ src: v.src, raie: v.raie, ordre: v.ordre + 1, reseau: v.reseau, incid: v.incid });
export const goniometreReseau = bench<GonS>({
  key: "goniometre",
  name: "Goniomètre à réseau",
  lab: "physique",
  blurb: "Un goniomètre à vernier d'une minute d'arc : une lampe spectrale éclaire un réseau par un collimateur, et une lunette mobile vise chaque raie dans un ordre de diffraction. On lit l'angle du cercle à droite et à gauche du faisceau direct. L'angle de diffraction est la moitié de l'écart des deux lectures, ce qui élimine le zéro du cercle. Le pas réel du réseau diffère un peu de la valeur marquée.",
  experiment:
    "Vise la raie verte du mercure (546,1 nm) à l'ordre 1 avec le réseau marqué 600 traits/mm : relève les lectures à droite et à gauche et déduis le pas réel. Avec ce pas, vise les raies de la lampe à cadmium et calcule leurs longueurs d'onde. Passe au réseau mal réglé : les deux lectures ne sont plus symétriques et la moyenne se décale. Vise le doublet jaune du mercure à l'ordre 2 : les deux raies sont-elles séparées ?",
  params: [
    { id: "src", label: "Lampe spectrale", min: 0, max: SOURCES.length - 1, step: 1, value: 0, options: SOURCES.map((x) => x.name) },
    { id: "raie", label: "Raie visée (par ordre de longueur d'onde croissante)", min: 0, max: 4, step: 1, value: 2, options: ["Raie n° 1", "Raie n° 2", "Raie n° 3", "Raie n° 4", "Raie n° 5"] },
    { id: "ordre", label: "Ordre de diffraction", min: 0, max: 2, step: 1, value: 0, options: ["Ordre 1", "Ordre 2", "Ordre 3"] },
    { id: "reseau", label: "Réseau", min: 0, max: GRATINGS.length - 1, step: 1, value: 1, options: GRATINGS.map((x) => x.name) },
    { id: "incid", label: "Réglage du réseau", min: 0, max: 1, step: 1, value: 0, options: GON_INCID },
  ],
  short: { src: "Lampe", raie: "Raie", ordre: "Ordre", reseau: "Réseau", incid: "Réglage" },
  prop: gonioProp,
  init: () => ({ r: goniometre({ src: 0, raie: 2, ordre: 1, reseau: 1, incid: 0 }), setup: { src: 0, raie: 2, ordre: 1, reseau: 1, incid: 0 } }),
  update(s, v) {
    s.setup = gonSetup(v);
    s.r = goniometre(s.setup);
  },
  draw(s, g, W, H) {
    const { r, setup } = s;
    title(g, W, H, "Goniomètre à réseau · vernier 1′");
    const cx = W * 0.3, cy = H * 0.62, R = H * 0.42;
    g.strokeStyle = "#274456";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, R, Math.PI, 2 * Math.PI);
    g.stroke();
    for (let a = -90; a <= 90; a += 10) {
      const t = (a * Math.PI) / 180;
      g.beginPath();
      g.moveTo(cx + R * Math.sin(t), cy - R * Math.cos(t));
      g.lineTo(cx + (R - H * 0.03) * Math.sin(t), cy - (R - H * 0.03) * Math.cos(t));
      g.stroke();
    }
    // faisceau direct et raies de la lampe, à l'ordre choisi
    g.strokeStyle = "#e8f1f7";
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx, cy - R);
    g.stroke();
    txt(g, H, "ordre 0", cx, cy - R - 8, 0.04, DIM, "center");
    const lines = SOURCES[setup.src].lines;
    lines.forEach((ln, i) => {
      const gg = goniometre({ ...setup, raie: i });
      if (!gg.exists) return;
      for (const [d, sgn] of [[gg.devPlus, 1], [gg.devMoins, -1]] as const) {
        const t = (d * Math.PI) / 180;
        g.strokeStyle = nmColor(ln.nm);
        g.lineWidth = i === setup.raie ? 5 : 2;
        g.globalAlpha = i === setup.raie ? 1 : 0.55;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + sgn * R * 0.95 * Math.sin(t), cy - R * 0.95 * Math.cos(t));
        g.stroke();
        g.globalAlpha = 1;
      }
    });
    // lectures du cercle
    const X = W * 0.58;
    if (r.exists) {
      txt(g, H, `raie ${r.name}`, X, H * 0.2, 0.06, nmColor(r.nm), "left", 700);
      txt(g, H, `ordre 0 : ${dm(r.zero)}`, X, H * 0.34, 0.055, "#e8f1f7", "left", 600);
      txt(g, H, `ordre −${setup.ordre} : ${dm(r.lecGauche)}`, X, H * 0.46, 0.055, "#e8f1f7", "left", 600);
      txt(g, H, `ordre +${setup.ordre} : ${dm(r.lecDroite)}`, X, H * 0.58, 0.055, "#e8f1f7", "left", 600);
      txt(g, H, `θ = (droite − gauche) / 2`, X, H * 0.72, 0.05, ACC, "left", 600);
      if (r.doublet !== null) txt(g, H, `écart du doublet : ${num(r.doublet, 3)}′`, X, H * 0.84, 0.05, DIM, "left");
    } else txt(g, H, SOURCES[setup.src].lines[setup.raie] ? "cet ordre n'existe pas pour cette raie" : "pas de cinquième raie", X, H * 0.4, 0.055, "#ff8a65", "left", 700);
  },
  readout(s) {
    const { r, setup } = s;
    const line = SOURCES[setup.src].lines[setup.raie];
    if (!line) return [{ label: "Raie", value: "cette lampe n'a pas autant de raies : choisis une raie plus petite", warn: true }];
    if (!r.exists) return [{ label: "Ordre", value: `l'ordre ${setup.ordre} n'existe pas pour cette raie avec ce réseau (mλ/a ≥ 1) : choisis un ordre plus petit ou un réseau plus fin`, warn: true }];
    const out: Reading[] = [
      { label: `Raie ${r.name}`, value: setup.src === 0 ? `longueur d'onde ${num(r.nm, 4)} nm (raie connue)` : "longueur d'onde à déterminer" },
      { label: "Lecture du faisceau direct (ordre 0)", value: `${dm(r.zero)} (${num(r.zero, 5)}°)` },
      { label: `Lecture de l'ordre −${setup.ordre} (gauche)`, value: `${dm(r.lecGauche)} (${num(r.lecGauche, 5)}°)` },
      { label: `Lecture de l'ordre +${setup.ordre} (droite)`, value: `${dm(r.lecDroite)} (${num(r.lecDroite, 5)}°)` },
      { label: "Incertitude élargie sur une lecture du cercle (k = 2)", value: `± ${num(r.U * 60, 2)}′` },
      { label: "Pas annoncé du réseau", value: `${GRATINGS[setup.reseau].name.split("marqué ")[1]}` },
    ];
    if (r.doublet !== null) out.push({ label: "Écart angulaire entre les deux raies du doublet jaune à cet ordre", value: `${num(r.doublet, 3)}′ (le vernier lit 1′)`, warn: r.doublet < 2 });
    if (setup.incid === 1) out.push({ label: "Réglage", value: "le réseau est tourné de 5° : les deux lectures ne sont plus symétriques, la moyenne est faussée", warn: true });
    return out;
  },
});

/* ================================================================== interféromètre de Michelson */
interface MichS { r: MichResult; setup: MichSetup; zeroRead: number }
const michSetup = (v: Record<string, number>, ref: number): MichSetup => ({ src: v.src, x: v.x, reglage: v.reglage, ref });
export const michelsonBench = bench<MichS>({
  key: "michelson",
  name: "Interféromètre de Michelson",
  lab: "physique",
  blurb: "Une lame semi-réfléchissante sépare la lumière en deux faisceaux qui reviennent sur deux miroirs ; l'un des miroirs est déplacé par une vis micrométrique. À chaque déplacement du miroir de λ/2, un anneau défile au centre. La vis micrométrique de cet exemplaire a une petite erreur de gain. Avec la lampe au sodium, deux longueurs d'onde très proches font périodiquement disparaître les anneaux.",
  experiment:
    "Remets le compteur à zéro, tourne la vis de 100 µm avec le laser rouge de 632,8 nm : le compteur affiche le nombre d'anneaux défilés N. La longueur d'onde est λ = 2Δd/N. Refais avec le laser vert. Passe à la lampe au sodium et avance lentement : le contraste des anneaux s'annule puis revient. L'écart entre deux brouillages successifs donne l'écart des deux raies du doublet. Passe en coin d'air : les franges sont rectilignes et défilent aussi.",
  params: [
    { id: "src", label: "Source lumineuse", min: 0, max: MICH_SOURCES.length - 1, step: 1, value: 0, options: MICH_SOURCES.map((x) => x.name) },
    { id: "x", label: "Vis micrométrique (déplacement du miroir mobile)", min: 0, max: 400, step: 0.5, value: 0, unit: "µm" },
    { id: "reglage", label: "Réglage des miroirs", min: 0, max: 1, step: 1, value: 0, options: MICH_REGLAGE },
    { id: "go", label: "Remettre le compteur d'anneaux à zéro", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { src: "Source", x: "Vis", reglage: "Réglage", go: "Zéro" },
  prop: michProp,
  init: () => ({ r: michelson({ src: 0, x: 0, reglage: 0, ref: 0 }), setup: { src: 0, x: 0, reglage: 0, ref: 0 }, zeroRead: 0 }),
  update(s, v, go) {
    if (go) s.setup = { ...s.setup, ref: v.x };
    s.setup = michSetup(v, s.setup.ref);
    s.r = michelson(s.setup);
    s.zeroRead = michelson({ ...s.setup, x: s.setup.ref }).lecture;
  },
  draw(s, g, W, H, v) {
    const { r, setup } = s;
    title(g, W, H, "Interféromètre de Michelson");
    const lines = MICH_SOURCES[setup.src].lines;
    const col = setup.src === 0 ? [255, 70, 55] : setup.src === 1 ? [70, 235, 110] : [255, 205, 60];
    const cx = W * 0.27, cy = H * 0.52, R = H * 0.38;
    // champ d'interférence : anneaux (miroirs parallèles) ou franges rectilignes (coin d'air)
    const intensity = (rr: number, xx: number) => {
      let sum = 0;
      for (const lam of lines) {
        const e = (40 + setup.x) * 1000; // nm
        const phase = setup.reglage === 0 ? (4 * Math.PI * e * (1 - (0.12 * rr) ** 2 / 2)) / lam : (4 * Math.PI * e) / lam + xx * 14;
        sum += (1 + Math.cos(phase)) / 2;
      }
      return sum / lines.length;
    };
    if (setup.reglage === 0) {
      for (let i = 130; i >= 1; i--) {
        const rr = i / 130;
        const I = intensity(rr, 0);
        g.fillStyle = `rgb(${Math.round(col[0] * I)},${Math.round(col[1] * I)},${Math.round(col[2] * I)})`;
        g.beginPath();
        g.arc(cx, cy, R * rr, 0, 7);
        g.fill();
      }
    } else {
      g.save();
      g.beginPath();
      g.arc(cx, cy, R, 0, 7);
      g.clip();
      for (let i = 0; i < 160; i++) {
        const xx = (i / 160) * 2 - 1;
        const I = intensity(0, xx);
        g.fillStyle = `rgb(${Math.round(col[0] * I)},${Math.round(col[1] * I)},${Math.round(col[2] * I)})`;
        g.fillRect(cx + xx * R, cy - R, (R * 2) / 160 + 1, R * 2);
      }
      g.restore();
    }
    g.strokeStyle = "#274456";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, R, 0, 7);
    g.stroke();
    const X = W * 0.58;
    txt(g, H, `vis : ${num(r.lecture, 5)} µm`, X, H * 0.24, 0.058, "#e8f1f7", "left", 700);
    txt(g, H, `compteur : ${num(r.N, 4)}`, X, H * 0.38, 0.06, ACC, "left", 700);
    txt(g, H, `zéro du compteur à ${num(s.zeroRead, 5)} µm`, X, H * 0.5, 0.045, DIM, "left");
    if (lines.length === 2) txt(g, H, `contraste : ${Math.round(r.contraste * 100)} %`, X, H * 0.64, 0.055, r.contraste < 0.15 ? "#ff8a65" : "#7ee08b", "left", 700);
    txt(g, H, v.reglage === 0 ? "anneaux d'égale inclinaison" : "franges d'égale épaisseur", X, H * 0.9, 0.04, DIM, "left");
  },
  readout(s) {
    const { r, setup } = s;
    const lines = MICH_SOURCES[setup.src].lines;
    const out: Reading[] = [
      { label: "Lecture de la vis micrométrique", value: `${num(r.lecture, 5)} ± ${num(r.U, 2)} µm` },
      { label: "Zéro du compteur à la vis", value: `${num(s.zeroRead, 5)} µm` },
      { label: "Compteur : anneaux défilés depuis le zéro", value: `${num(r.N, 4)} (à 0,1 près)` },
    ];
    if (lines.length === 2) out.push({ label: "Contraste des anneaux", value: `${Math.round(r.contraste * 100)} %`, warn: r.contraste < 0.15 });
    else out.push({ label: "Source", value: `monochromatique, longueur d'onde à déterminer par le comptage` });
    out.push({ label: "Vis", value: "graduée à 1 µm, lue à 0,5 µm près ; son étalonnage n'est pas garanti" });
    return out;
  },
});
