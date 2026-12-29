import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import {
  CALO_AGIT, CALO_SAMPLES, CALO_SPEED, LAMBDA_MAX, LAMBDA_MIN, SPEC_CUVE, SPEC_DIL, SPEC_MODE, SPEC_SOLS, SPEC_ZERO, T_AMB, VISC_BILLES, VISC_FLUIDS, D_TUBE, H_MARQUES,
  balayage, caloAt, caloRead, chrono, chute, concAnnoncee, spectro, uThermo, type CaloSetup, type SpecReading, type SpecSetup, type ViscSetup,
} from "../sim/analyse";
import { caloProp, spectroProp, viscProp, waveColor } from "./props-g";

const num = (x: number, d = 3) => String(Number(x.toPrecision(d))).replace(".", ",");
const sci = (x: number) => {
  const e = Math.floor(Math.log10(Math.abs(x)));
  const m = x / 10 ** e;
  return `${num(m, 3)} × 10${String(e).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)])} mol/L`;
};
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

/* ================================================================== spectrophotomètre UV-visible */
interface SpecS { setup: SpecSetup; r: SpecReading }
const specSetup = (v: Record<string, number>): SpecSetup => ({ sol: v.sol, dil: v.dil, lambda: v.lambda, cuve: v.cuve, zero: v.zero });
export const spectrophotometre = bench<SpecS>({
  key: "spectrophotometre",
  name: "Spectrophotomètre UV-visible",
  lab: "chimie",
  blurb: "Un spectrophotomètre monofaisceau : un monochromateur choisit la longueur d'onde, la lumière traverse une cuve, un détecteur donne l'absorbance A = −log₁₀(T). La loi de Beer-Lambert A = ε·c·l n'est vraie que pour les solutions diluées : au-dessus de A = 2, la lumière parasite écrase la mesure. Le blanc (solvant seul) soustrait la ligne de base, mais pas les traces de doigts sur la cuve. Les fioles ont chacune une petite erreur de dilution.",
  experiment:
    "Fais le blanc, puis balaye le spectre du bleu de méthylène dilué : repère la longueur d'onde du maximum. Prépare la série des dilutions de permanganate, mesure A à 525 nm et trace A en fonction de c : est-ce une droite ? Passe à la solution mère de bleu de méthylène : l'absorbance dépasse 2, la droite se courbe. Mesure la solution de permanganate inconnue et déduis sa concentration. Compare cuve propre et cuve avec traces de doigts.",
  params: [
    { id: "sol", label: "Solution dans la cuve", min: 0, max: SPEC_SOLS.length - 1, step: 1, value: 0, options: SPEC_SOLS.map((x) => x.name) },
    { id: "dil", label: "Dilution de la fiole", min: 0, max: SPEC_DIL.length - 1, step: 1, value: 2, options: SPEC_DIL },
    { id: "lambda", label: "Longueur d'onde", min: LAMBDA_MIN, max: LAMBDA_MAX, step: 1, value: 450, unit: "nm" },
    { id: "cuve", label: "Cuve", min: 0, max: SPEC_CUVE.length - 1, step: 1, value: 0, options: SPEC_CUVE },
    { id: "zero", label: "Blanc (zéro d'absorbance)", min: 0, max: 1, step: 1, value: 0, options: SPEC_ZERO },
    { id: "mode", label: "Mode", min: 0, max: 1, step: 1, value: 0, options: SPEC_MODE },
  ],
  short: { sol: "Solution", dil: "Dilution", lambda: "λ", cuve: "Cuve", zero: "Blanc", mode: "Mode" },
  prop: spectroProp,
  init: () => ({ setup: { sol: 0, dil: 2, lambda: 450, cuve: 0, zero: 0 }, r: spectro({ sol: 0, dil: 2, lambda: 450, cuve: 0, zero: 0 }) }),
  update(s, v) {
    s.setup = specSetup(v);
    s.r = spectro(s.setup);
  },
  draw(s, g, W, H, v) {
    const { r, setup } = s;
    title(g, W, H, "Spectrophotomètre UV-visible");
    if (v.mode === 0) {
      g.fillStyle = "#cfe8c8";
      g.fillRect(W * 0.06, H * 0.14, W * 0.88, H * 0.34);
      g.fillStyle = "#1e2a1a";
      g.textAlign = "left";
      g.font = `700 ${Math.round(H * 0.22)}px ui-monospace, Menlo, monospace`;
      g.fillText(`A ${r.A.toFixed(3)}`, W * 0.1, H * 0.4);
      txt(g, H, `λ = ${setup.lambda} nm`, W * 0.1, H * 0.58, 0.06, "#e8f1f7", "left", 600);
      txt(g, H, `T = ${num(r.T * 100, 3)} %`, W * 0.1, H * 0.7, 0.06, "#e8f1f7", "left", 600);
      g.fillStyle = hex(waveColor(setup.lambda));
      g.fillRect(W * 0.55, H * 0.55, W * 0.4 * Math.max(0.02, Math.min(1, r.T)), H * 0.1);
      txt(g, H, "lumière transmise", W * 0.55, H * 0.72, 0.04, DIM);
      if (r.warn) txt(g, H, r.A > 2 ? "A > 2 : mesure peu fiable" : "A très faible", W * 0.1, H * 0.88, 0.05, "#ff8a65", "left", 700);
    } else {
      const b = balayage(setup);
      const ymax = Math.max(1, Math.ceil(Math.max(...b.A) * 1.15 * 2) / 2);
      const p = plot(g, { x: W * 0.12, y: H * 0.14, w: W * 0.82, h: H * 0.62 }, [LAMBDA_MIN, LAMBDA_MAX], [0, ymax], { xLabel: "longueur d'onde (nm)", yLabel: "A", nx: 5, ny: 4, fmtY: (x) => x.toFixed(2) });
      p.line(b.l, b.A, "#ffb74d", 3);
      g.strokeStyle = hex(waveColor(setup.lambda));
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(p.px(setup.lambda), H * 0.14);
      g.lineTo(p.px(setup.lambda), H * 0.76);
      g.stroke();
      txt(g, H, `A = ${r.A.toFixed(3)} à ${setup.lambda} nm`, W * 0.12, H * 0.95, 0.05, ACC, "left", 700);
    }
  },
  readout(s) {
    const { r, setup } = s;
    const ann = concAnnoncee(setup.sol, setup.dil);
    const out: Reading[] = [
      { label: "Absorbance A", value: `${r.A.toFixed(3).replace(".", ",")} ± ${num(r.U, 2)}`, warn: r.warn !== null },
      { label: "Transmittance T", value: `${num(r.T * 100, 3)} %` },
      { label: "Longueur d'onde", value: `${setup.lambda} nm (monochromateur à ± 1 nm)` },
      { label: "Trajet optique l", value: `${num(r.l, 2)} cm` },
      { label: "Concentration annoncée de la fiole", value: ann === null ? "inconnue : à déterminer" : `${sci(ann)} (préparée par dilution : ± 1 % environ)` },
      { label: "Blanc", value: setup.zero === 1 ? "fait avec le solvant seul" : "non fait : une ligne de base s'ajoute à l'absorbance", warn: setup.zero === 0 },
    ];
    if (r.warn) out.push({ label: "Attention", value: r.warn, warn: true });
    if (setup.cuve === 1) out.push({ label: "Cuve", value: "des traces de doigts sur les faces polies ajoutent environ 0,02 d'absorbance", warn: true });
    return out;
  },
});

/* ================================================================== viscosimètre à chute de bille */
interface ViscS { setup: ViscSetup; n: number; falling: boolean; el: number; prog: number; last: number | null; hist: number[] }
const viscSetup = (v: Record<string, number>): ViscSetup => ({ fluid: v.fluid, bille: v.bille, T: v.T });
export const viscosimetre = bench<ViscS>({
  key: "viscosimetre",
  name: "Viscosimètre à chute de bille",
  lab: "physique",
  blurb: "Une bille tombe dans un tube rempli de fluide. Entre deux repères distants de 20 cm, la vitesse est constante : la loi de Stokes donne la viscosité, η = 2r²(ρbille − ρfluide)g / 9v, mais seulement si le nombre de Reynolds est très petit. Le tube est étroit : la paroi ralentit la bille et fausse le résultat d'autant plus que la bille est grosse. La viscosité baisse beaucoup avec la température. Le chronomètre est tenu à la main.",
  experiment:
    "Lâche plusieurs fois la même bille dans la glycérine à 20 °C et chronomètre la chute entre les repères : les durées fluctuent. Calcule η par la loi de Stokes. Change la taille de la bille : la valeur de η change-t-elle ? Chauffe ou refroidis le fluide et trace η en fonction de T. Passe à l'huile avec la grosse bille : la chute est si rapide que Stokes ne s'applique plus.",
  params: [
    { id: "fluid", label: "Fluide", min: 0, max: VISC_FLUIDS.length - 1, step: 1, value: 0, options: VISC_FLUIDS.map((f) => f.name) },
    { id: "bille", label: "Bille", min: 0, max: VISC_BILLES.length - 1, step: 1, value: 1, options: VISC_BILLES.map((b) => b.name) },
    { id: "T", label: "Température du fluide", min: 10, max: 40, step: 1, value: 20, unit: "°C" },
    { id: "go", label: "Lâcher la bille et chronométrer", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { fluid: "Fluide", bille: "Bille", T: "Temp.", go: "Lâcher" },
  prop: (ctx, g, s) => {
    const p = viscProp(ctx, g);
    const st = (v: Record<string, number>) => ({ prog: s.prog, fluid: v.fluid, bille: v.bille });
    return { update: (_s, v) => p.update?.(st(v), v), tick: (dt, _s, v) => (p.update?.(st(v), v), p.tick?.(dt, st(v), v)) };
  },
  init: () => ({ setup: { fluid: 0, bille: 1, T: 20 }, n: 0, falling: false, el: 0, prog: 0, last: null, hist: [] }),
  update(s, v, go) {
    s.setup = viscSetup(v);
    if (go) {
      s.n += 1;
      s.falling = true;
      s.el = 0;
      s.prog = 0.001;
    }
  },
  step(s, dt) {
    if (!s.falling) return false;
    s.el += dt;
    const tv = Math.min(5, Math.max(1.2, chute(s.setup).t));
    s.prog = Math.min(1, s.el / tv);
    if (s.prog >= 1) {
      s.falling = false;
      s.last = chrono(s.setup, s.n);
      s.hist = [...s.hist, s.last].slice(-8);
    }
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, "Viscosimètre à chute de bille");
    const x0 = W * 0.2, top = H * 0.14, bot = H * 0.9;
    g.fillStyle = "#16303f";
    g.fillRect(x0 - W * 0.07, top, W * 0.14, bot - top);
    g.strokeStyle = "#8fb3c8";
    g.strokeRect(x0 - W * 0.07, top, W * 0.14, bot - top);
    const y1 = top + (bot - top) * 0.2, y2 = top + (bot - top) * 0.78;
    g.strokeStyle = "#ff8a65";
    g.lineWidth = 2;
    for (const y of [y1, y2]) {
      g.beginPath();
      g.moveTo(x0 - W * 0.09, y);
      g.lineTo(x0 + W * 0.09, y);
      g.stroke();
    }
    txt(g, H, "repère haut", x0 + W * 0.1, y1 + 4, 0.04, "#ff8a65");
    txt(g, H, "repère bas", x0 + W * 0.1, y2 + 4, 0.04, "#ff8a65");
    txt(g, H, "20 cm", x0 - W * 0.09, (y1 + y2) / 2, 0.04, DIM, "right");
    if (s.prog > 0) {
      const y = top + (bot - top) * (0.04 + 0.9 * s.prog);
      g.fillStyle = "#dfe6ea";
      g.beginPath();
      g.arc(x0, y, [3, 5, 7, 5][s.setup.bille], 0, 7);
      g.fill();
    }
    const X = W * 0.52;
    txt(g, H, s.falling ? "chute en cours…" : s.last === null ? "lâche une bille" : `dernier temps : ${num(s.last, 3)} s`, X, H * 0.22, 0.07, s.falling ? DIM : ACC, "left", 700);
    txt(g, H, `lâchers : ${s.n}`, X, H * 0.34, 0.05, DIM);
    s.hist.forEach((t, i) => txt(g, H, `${i + 1}.  ${num(t, 3)} s`, X, H * (0.46 + i * 0.058), 0.045, "#e8f1f7"));
  },
  readout(s) {
    const { setup } = s;
    const f = VISC_FLUIDS[setup.fluid], b = VISC_BILLES[setup.bille];
    const out: Reading[] = [
      { label: "Fluide", value: `${f.name}, masse volumique ${f.rho} kg/m³ (fiche du fabricant)` },
      { label: "Bille", value: `${b.name}, diamètre ${num(b.d, 3)} ± 0,01 mm (micromètre), masse volumique ${b.rho} kg/m³ (fiche)` },
      { label: "Température du fluide", value: `${setup.T} ± ${String(uThermo).replace(".", ",")} °C` },
      { label: "Diamètre intérieur du tube", value: `${num(D_TUBE * 1000, 3)} mm` },
      { label: "Distance entre les deux repères", value: `${H_MARQUES * 100} cm ± 1 mm` },
      { label: "Lâchers effectués", value: String(s.n) },
    ];
    if (s.last !== null) out.push({ label: "Dernier temps chronométré (main, résolution 0,01 s)", value: `${num(s.last, 3)} s` });
    if (s.hist.length) out.push({ label: "Derniers temps", value: s.hist.map((t) => num(t, 3)).join(" ; ") + " s" });
    return out;
  },
});

/* ================================================================== calorimètre */
interface CaloS { setup: CaloSetup; T: number; t: number; plunged: boolean; hist: [number, number][]; sample: number }
const caloSetup = (v: Record<string, number>): CaloSetup => ({ ech: v.ech, me: v.me, Tech: v.Tech, agit: v.agit });
export const calorimetre = bench<CaloS>({
  key: "calorimetre",
  name: "Calorimètre et méthode des mélanges",
  lab: "physique",
  blurb: "Un vase calorimétrique contient de l'eau à la température de la salle. On y plonge un échantillon chauffé (ou de la glace fondante) : la température de l'eau monte (ou baisse) puis se met à fuir lentement vers l'ambiante. Le vase, l'agitateur et le thermomètre absorbent aussi de la chaleur : leur valeur en eau est inconnue. Les pertes sont faibles mais pas nulles : on ne doit pas lire la température trop tard. Le temps du modèle va 10 fois plus vite que le temps réel.",
  experiment:
    "Plonge de l'eau chaude de 100 g à 70 °C dans 200 g d'eau : la température d'équilibre ne correspond pas à celle d'un calorimètre parfait. Déduis la valeur en eau du vase. Plonge le cuivre chauffé à 90 °C : calcule sa capacité thermique massique. Plonge la glace fondante : calcule la chaleur latente de fusion. Compare avec et sans agitation, et observe la lente décroissance de la température.",
  params: [
    { id: "ech", label: "Échantillon", min: 0, max: CALO_SAMPLES.length - 1, step: 1, value: 1, options: CALO_SAMPLES.map((x) => x.name) },
    { id: "me", label: "Masse d'eau dans le vase", min: 100, max: 300, step: 10, value: 200, unit: "g" },
    { id: "Tech", label: "Température du bain de chauffage", min: 50, max: 95, step: 5, value: 80, unit: "°C" },
    { id: "agit", label: "Agitation", min: 0, max: 1, step: 1, value: 1, options: CALO_AGIT },
    { id: "go", label: "Plonger l'échantillon dans le vase", min: 0, max: 1, step: 1, value: 0 },
  ],
  short: { ech: "Échant.", me: "Eau", Tech: "Chauffage", agit: "Agiter", go: "Plonger" },
  prop: (ctx, g, s) => {
    const p = caloProp(ctx, g);
    const st = () => ({ T: s.T, ech: s.setup.ech, plunged: s.plunged });
    return { update: () => p.update?.(st(), {}), tick: () => p.update?.(st(), {}) };
  },
  init: () => ({ setup: { ech: 1, me: 200, Tech: 80, agit: 1 }, T: T_AMB, t: 0, plunged: false, hist: [], sample: 0 }),
  update(s, v, go) {
    const n = caloSetup(v);
    const changed = n.ech !== s.setup.ech || n.me !== s.setup.me || n.Tech !== s.setup.Tech || n.agit !== s.setup.agit;
    s.setup = n;
    if (go || changed) {
      s.plunged = go;
      s.T = T_AMB;
      s.t = 0;
      s.hist = [];
      s.sample = 0;
    }
  },
  step(s, dt) {
    if (!s.plunged || s.t >= 1800) return false;
    s.t = Math.min(1800, s.t + dt * CALO_SPEED);
    s.T = caloAt(s.setup, s.t);
    if (s.t - s.sample >= 5 && s.hist.length < 400) {
      s.sample = s.t;
      s.hist.push([s.t, caloRead(s.setup, s.T, s.t)]);
    }
    return true;
  },
  draw(s, g, W, H) {
    title(g, W, H, "Calorimètre · thermomètre au 1/10 de degré");
    const shown = caloRead(s.setup, s.T, s.t);
    g.fillStyle = "#cfe8c8";
    g.fillRect(W * 0.04, H * 0.12, W * 0.5, H * 0.2);
    g.fillStyle = "#1e2a1a";
    g.font = `700 ${Math.round(H * 0.12)}px ui-monospace, Menlo, monospace`;
    g.textAlign = "left";
    g.fillText(`${shown.toFixed(1)} °C`, W * 0.07, H * 0.27);
    txt(g, H, s.plunged ? `t = ${Math.round(s.t)} s (modèle)` : "pas encore plongé", W * 0.58, H * 0.2, 0.05, "#e8f1f7", "left", 600);
    const p = plot(g, { x: W * 0.1, y: H * 0.42, w: W * 0.86, h: H * 0.42 }, [0, 1800], [10, 50], { xLabel: "temps (s, temps du modèle)", yLabel: "°C", nx: 6, ny: 4 });
    if (s.hist.length > 1) p.line(s.hist.map((h) => h[0]), s.hist.map((h) => h[1]), "#ffb74d", 3);
    p.line([0, 1800], [T_AMB, T_AMB], "#274456", 1);
  },
  readout(s) {
    const { setup } = s;
    const p = CALO_SAMPLES[setup.ech];
    const out: Reading[] = [
      { label: "Température de l'eau", value: `${caloRead(setup, s.T, s.t).toFixed(1).replace(".", ",")} °C (résolution 0,1 °C)` },
      { label: "Masse d'eau dans le vase", value: `${setup.me} g (balance au 0,1 g)` },
      { label: "Échantillon", value: `${p.name}, masse ${p.m} g` },
      { label: "Température de départ de l'échantillon", value: p.ice ? "0 °C (glace fondante)" : `${setup.Tech} ± ${String(uThermo).replace(".", ",")} °C (bain de chauffage)` },
      { label: "Température de la salle", value: `${T_AMB} °C` },
    ];
    if (s.plunged) out.push({ label: "Temps depuis le plongeon (temps du modèle)", value: `${Math.round(s.t)} s` });
    else out.push({ label: "Échantillon", value: "pas encore plongé : appuie sur « Plonger »", warn: true });
    if (setup.agit === 0) out.push({ label: "Agitation", value: "absente : l'équilibre est lent et la température n'est pas uniforme", warn: true });
    out.push({ label: "Vase", value: `valeur en eau inconnue (à mesurer), de l'ordre de quelques dizaines de grammes` });
    return out;
  },
});
