import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import { CAPACITES, capaciteNom, simuler as simulerFile, type Mesures, type QSetup } from "../sim/queue";
import { CODES, ERREURS_DEMO, VOLUMES, binaire, demo, simuler as simulerCode, type ResultatSim } from "../sim/codage";
import { BLANC, MACHINES, apres, lu, machine, nbUns, texte, type Etat } from "../sim/turing";
import { filePaquetsProp, motCodeProp, rubanProp } from "./props-l";

const fix = (x: number, d: number) => x.toFixed(d).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";
const GREEN = "#6fdc8c";

/* ================================================================== file d'attente d'un routeur */
interface FileS { setup: QSetup; m: Mesures; key: string }
const fileSetup = (v: Record<string, number>): QSetup => ({ lam: v.lam, mu: v.mu, K: CAPACITES[v.K], T: v.T, graine: v.graine });
export const fileAttente = bench<FileS>({
  key: "file-attente",
  name: "File d'attente d'un routeur (M/M/1)",
  lab: "reseaux",
  blurb: "Des paquets arrivent au hasard (en moyenne λ par seconde) devant l'interface de sortie d'un routeur qui en traite μ par seconde, un à la fois, dans l'ordre d'arrivée. Quand ils arrivent plus vite qu'il ne les évacue, ils patientent dans un tampon ; si le tampon est plein, le paquet est perdu. L'instrument fait tourner une vraie simulation à événements discrets pendant la durée choisie : les mesures fluctuent d'une graine à l'autre, et d'autant plus que la durée est courte. Le démarrage se fait à vide.",
  experiment:
    "Avec un tampon illimité et μ = 100 paquets/s, fais varier λ de 10 à 90 et relève le nombre moyen de paquets dans le routeur et le temps de séjour moyen. Comment varient-ils quand le routeur approche de la saturation ? Vérifie la loi de Little (L = débit × séjour). Passe λ au-dessus de μ : que devient la file ? Avec un tampon fini, mesure la proportion de paquets perdus. Compare plusieurs graines pour une durée de 20 s, puis de 500 s.",
  params: [
    { id: "lam", label: "Arrivées λ", min: 10, max: 150, step: 5, value: 60, unit: "paquets/s" },
    { id: "mu", label: "Service μ", min: 50, max: 200, step: 10, value: 100, unit: "paquets/s" },
    { id: "K", label: "Tampon", min: 0, max: CAPACITES.length - 1, step: 1, value: 4, options: CAPACITES.map(capaciteNom) },
    { id: "T", label: "Durée simulée", min: 10, max: 1000, step: 10, value: 200, unit: "s" },
    { id: "graine", label: "Graine du hasard", min: 1, max: 20, step: 1, value: 1 },
  ],
  short: { lam: "Arrivées", mu: "Service", K: "Tampon", T: "Durée", graine: "Graine" },
  prop: (ctx, g, s) => {
    const p = filePaquetsProp(ctx, g);
    const st = () => ({ trace: s.m.trace, K: s.setup.K });
    return { update: () => p.update?.(st(), {}), tick: (dt) => p.tick?.(dt, st(), {}) };
  },
  init: () => { const setup = { lam: 60, mu: 100, K: 0, T: 200, graine: 1 }; return { setup, m: simulerFile(setup), key: "" }; },
  update(s, v) {
    s.setup = fileSetup(v);
    const key = JSON.stringify(s.setup);
    if (key !== s.key) { s.key = key; s.m = simulerFile(s.setup); }
  },
  draw(s, g, W, H) {
    const { setup, m } = s;
    title(g, W, H, `λ = ${setup.lam} /s, μ = ${setup.mu} /s, ${setup.K === 0 ? "tampon illimité" : `tampon de ${setup.K}`}`);
    // nombre de paquets dans le routeur pendant les 20 premières secondes
    const nmax = Math.max(5, ...m.trace.map((p) => p.n));
    const ymax = Math.min(60, Math.ceil(nmax / 5) * 5);
    const tmax = Math.min(20, setup.T);
    const p = plot(g, { x: W * 0.09, y: H * 0.16, w: W * 0.42, h: H * 0.55 }, [0, tmax], [0, ymax], { xLabel: "temps (s)", yLabel: "paquets dans le routeur", nx: 4, ny: 5, fmtX: (v) => String(Math.round(v)), fmtY: (v) => String(Math.round(v)) });
    g.strokeStyle = CYAN;
    g.lineWidth = 2;
    g.beginPath();
    let prev = 0;
    m.trace.forEach((pt, i) => {
      if (pt.t > tmax) return;
      if (i === 0) g.moveTo(p.px(0), p.py(0));
      else { g.lineTo(p.px(pt.t), p.py(prev)); g.lineTo(p.px(pt.t), p.py(pt.n)); }
      prev = pt.n;
    });
    g.lineTo(p.px(tmax), p.py(prev));
    g.stroke();
    // histogramme : fraction du temps passée avec n paquets dans le routeur
    const nb = Math.min(16, Math.max(6, m.hist.length));
    const hmax = Math.max(0.1, ...m.hist.slice(0, nb));
    const hx = W * 0.6, hy = H * 0.16, hw = W * 0.36, hh = H * 0.55;
    txt(g, H, "fraction du temps avec n paquets", hx, hy - H * 0.02, 0.036, DIM);
    g.fillStyle = "#274456";
    g.fillRect(hx, hy, hw, hh);
    for (let n = 0; n < nb; n++) {
      const f = m.hist[n] ?? 0, bh = (f / hmax) * hh * 0.92;
      g.fillStyle = ORANGE;
      g.fillRect(hx + (n * hw) / nb + 2, hy + hh - bh, hw / nb - 4, bh);
      if (nb <= 12 || n % 2 === 0) txt(g, H, String(n), hx + (n + 0.5) * (hw / nb), hy + hh + H * 0.06, 0.036, DIM, "center");
    }
    txt(g, H, `n = 0 : ${fix((m.hist[0] ?? 0) * 100, 1)} %`, hx + hw, hy + H * 0.06, 0.04, ACC, "right", 600);
    const bas = H * 0.9;
    txt(g, H, `${m.arrives} arrivés, ${m.perdus} perdus, ${m.servis} servis en ${setup.T} s`, W * 0.04, bas, 0.042, "#e8f1f7", "left", 600);
    if (setup.K === 0 && setup.lam >= setup.mu) txt(g, H, "λ ≥ μ : la file grossit sans fin", W * 0.6, bas, 0.042, ORANGE, "left", 700);
  },
  readout(s) {
    const { setup, m } = s;
    const ms = m.W * 1000;
    const out: Reading[] = [
      { label: "Réglages", value: `arrivées λ = ${setup.lam} paquets/s, service μ = ${setup.mu} paquets/s, ${capaciteNom(CAPACITES.indexOf(setup.K as 0)).toLowerCase()}, ${setup.T} s simulées (graine ${setup.graine})` },
      { label: "Paquets", value: `${m.arrives} arrivés, ${m.perdus} perdus, ${m.servis} servis` },
      { label: "Nombre moyen de paquets dans le routeur", value: `${fix(m.L, 3)} (moyenne sur le temps)` },
      { label: "Temps de séjour moyen", value: m.servis ? `${fix(ms, 1)} ms (attente + service, paquets servis)` : "aucun paquet servi" },
      { label: "Routeur occupé", value: `${fix(m.util * 100, 1)} % du temps` },
      { label: "Paquets perdus", value: m.arrives ? `${fix((m.perdus / m.arrives) * 100, 2)} % des paquets arrivés` : "aucun paquet arrivé" },
      { label: "Paquets restant dans le routeur à la fin", value: String(m.restant) },
    ];
    if (setup.K === 0 && setup.lam >= setup.mu) out.push({ label: "Saturation", value: "λ ≥ μ avec un tampon illimité : la file ne se stabilise pas, les mesures dépendent de la durée", warn: true });
    if (setup.T * setup.lam < 3000) out.push({ label: "Durée courte", value: "peu de paquets observés : les mesures sont très dispersées d'une graine à l'autre", warn: true });
    return out;
  },
});

/* ================================================================== codage de canal */
interface CodeS { code: number; eb: number; vol: number; graine: number; mot: number; err: number; r: ResultatSim; key: string; pts: Map<number, { eb: number; ber: number; nul: boolean }[]> }
export const codageCanal = bench<CodeS>({
  key: "codage-canal",
  name: "Codage de canal : répétition et Hamming (7,4)",
  lab: "telecoms",
  blurb: "Une suite de bits est émise en BPSK sur un canal à bruit gaussien et décidée bit par bit au récepteur. Un code correcteur ajoute de la redondance : répétition de chaque bit (vote majoritaire) ou code de Hamming (7,4), qui protège quatre bits avec trois bits de parité et corrige une erreur grâce au syndrome. Comme la redondance coûte de l'énergie, on compare les codes à énergie par bit d'information Eb/N0 égale : chaque symbole du canal reçoit alors une énergie plus faible. L'instrument compte les erreurs avant et après décodage sur le nombre de bits choisi (simulation de Monte-Carlo).",
  experiment:
    "Sans codage, relève le taux d'erreur pour Eb/N0 de 0 à 10 dB (au moins 100 erreurs comptées pour chaque point : augmente le nombre de bits quand les erreurs se font rares). Trace-le en échelle logarithmique. Refais avec la répétition ×3 et le code de Hamming. À quelle énergie le codage devient-il utile ? Lequel gagne ? Dans la démonstration de Hamming, fais varier le quartet et la position de l'erreur : lis le syndrome. Que se passe-t-il avec deux erreurs ?",
  params: [
    { id: "code", label: "Code", min: 0, max: CODES.length - 1, step: 1, value: 0, options: CODES.map((c) => c.name) },
    { id: "eb", label: "Eb/N0", min: 0, max: 10, step: 0.5, value: 6, unit: "dB" },
    { id: "vol", label: "Bits d'information émis", min: 0, max: VOLUMES.length - 1, step: 1, value: 2, options: VOLUMES.map((x) => `${x.toLocaleString("fr-FR").replace(/\s/g, " ")} bits`) },
    { id: "graine", label: "Graine du bruit", min: 1, max: 20, step: 1, value: 1 },
    { id: "mot", label: "Quartet de la démonstration", min: 0, max: 15, step: 1, value: 11 },
    { id: "err", label: "Erreurs injectées (démonstration)", min: 0, max: ERREURS_DEMO.length - 1, step: 1, value: 0, options: [...ERREURS_DEMO] },
  ],
  short: { code: "Code", eb: "Eb/N0", vol: "Volume", graine: "Graine", mot: "Quartet", err: "Erreurs" },
  prop: (ctx, g, s) => {
    const p = motCodeProp(ctx, g);
    const st = () => { const d = demo(s.mot, s.err); return { emis: d.emis, recu: d.recu, corrige: d.corrige }; };
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ code: 0, eb: 6, vol: 2, graine: 1, mot: 11, err: 0, r: simulerCode(CODES[0], 6, VOLUMES[2], 1), key: "", pts: new Map() }),
  update(s, v) {
    s.code = v.code; s.eb = v.eb; s.vol = v.vol; s.graine = v.graine; s.mot = v.mot; s.err = v.err;
    const key = `${v.code}-${v.eb}-${v.vol}-${v.graine}`;
    if (key !== s.key) {
      s.key = key;
      s.r = simulerCode(CODES[v.code], v.eb, VOLUMES[v.vol], v.graine);
      const list = s.pts.get(v.code) ?? [];
      const i = list.findIndex((p) => p.eb === v.eb);
      const pt = { eb: v.eb, ber: s.r.erreursInfo / s.r.bitsInfo, nul: s.r.erreursInfo === 0 };
      if (i >= 0) list[i] = pt; else list.push(pt);
      s.pts.set(v.code, list);
    }
  },
  draw(s, g, W, H) {
    const c = CODES[s.code];
    title(g, W, H, `${c.name}, Eb/N0 = ${fix(s.eb, 1)} dB`);
    const p = plot(g, { x: W * 0.09, y: H * 0.16, w: W * 0.42, h: H * 0.58 }, [0, 10], [-6, 0], { xLabel: "Eb/N0 (dB)", yLabel: "taux d'erreur", nx: 5, ny: 6, fmtX: (v) => String(Math.round(v)), fmtY: (v) => (v === 0 ? "1" : `10^${Math.round(v)}`) });
    const couleurs = [CYAN, ORANGE, "#e57373", GREEN];
    s.pts.forEach((list, k) => {
      const l = [...list].sort((a, b) => a.eb - b.eb);
      g.fillStyle = couleurs[k];
      for (const pt of l) {
        const y = p.py(pt.nul ? -6 : Math.log10(pt.ber));
        g.beginPath();
        if (pt.nul) { g.moveTo(p.px(pt.eb), y); g.lineTo(p.px(pt.eb) - 5, y - 9); g.lineTo(p.px(pt.eb) + 5, y - 9); g.fill(); } else g.arc(p.px(pt.eb), y, Math.max(3.5, H * 0.012), 0, Math.PI * 2);
        if (!pt.nul) g.fill();
      }
      txt(g, H, CODES[k].name, W * (0.1 + (k % 2) * 0.22), H * (0.9 + Math.floor(k / 2) * 0.06), 0.034, couleurs[k], "left", s.code === k ? 700 : 500);
    });
    // démonstration de Hamming
    const d = demo(s.mot, s.err);
    const X = W * 0.58;
    txt(g, H, "Démonstration Hamming (7,4)", X, H * 0.17, 0.04, "#e8f1f7", "left", 600);
    const cell = W * 0.052;
    const rang = (y: number, nom: string, w: number, ref?: number) => {
      txt(g, H, nom, X, y - H * 0.012, 0.032, DIM);
      for (let i = 0; i < 7; i++) {
        const one = (w >> i) & 1, faux = ref !== undefined && ((w ^ ref) >> i) & 1;
        g.fillStyle = faux ? "#8a2a24" : [0, 1, 3].includes(i) ? "#1d4f80" : "#274456";
        g.fillRect(X + i * (cell + 4), y, cell, cell * 0.8);
        txt(g, H, String(one), X + i * (cell + 4) + cell / 2, y + cell * 0.58, 0.05, faux ? "#ffb4ab" : "#e8f1f7", "center", 700);
      }
    };
    for (let i = 0; i < 7; i++) txt(g, H, String(i + 1), X + i * (cell + 4) + cell / 2, H * 0.245, 0.03, DIM, "center");
    rang(H * 0.31, "mot émis (parité en 1, 2, 4)", d.emis);
    rang(H * 0.46, "mot reçu", d.recu, d.emis);
    rang(H * 0.61, "mot corrigé", d.corrige, d.emis);
    txt(g, H, `syndrome : ${d.syndrome} (${binaire(d.syndrome, 3).split("").reverse().join("")})`, X, H * 0.78, 0.04, ACC, "left", 700);
    txt(g, H, d.juste ? "quartet décodé juste" : "quartet décodé FAUX", X, H * 0.86, 0.04, d.juste ? GREEN : "#ffb4ab", "left", 700);
  },
  readout(s) {
    const c = CODES[s.code], r = s.r, d = demo(s.mot, s.err);
    const pos = (w: number) => binaire(w, 7);
    const out: Reading[] = [
      { label: "Code et canal", value: `${c.name}${c.n > 1 ? `, rendement ${c.k}/${c.n}` : ""} ; Eb/N0 = ${fix(s.eb, 1)} dB` },
      { label: "Erreurs sur le canal (avant décodage)", value: `${r.erreursCanal} erreurs sur ${r.bitsCanal} bits transmis` },
      { label: "Erreurs sur les bits d'information (après décodage)", value: `${r.erreursInfo} erreurs sur ${r.bitsInfo} bits d'information` },
      { label: "Blocs décodés faux", value: `${r.blocsFaux} sur ${r.blocs}` },
      { label: "Mot de code émis (positions 1 à 7)", value: pos(d.emis) },
      { label: "Mot reçu (positions 1 à 7)", value: `${pos(d.recu)} — ${ERREURS_DEMO[s.err].toLowerCase()}` },
      { label: "Syndrome", value: `${d.syndrome}${d.syndrome ? ` : le décodeur corrige la position ${d.syndrome}` : " : aucune erreur détectée"}` },
      { label: "Mot corrigé", value: pos(d.corrige) },
      { label: "Quartet décodé", value: `${binaire(d.decode, 4).split("").reverse().join("")} (émis : ${binaire(s.mot, 4).split("").reverse().join("")}) — ${d.juste ? "juste" : "FAUX"}` },
    ];
    if (r.erreursInfo < 30) out.push({ label: "Peu d'erreurs comptées", value: r.erreursInfo === 0 ? "aucune erreur : le taux est seulement majoré (augmente le nombre de bits)" : "moins de 30 erreurs : le taux mesuré est très incertain (augmente le nombre de bits)", warn: true });
    return out;
  },
});

/* ================================================================== machine de Turing */
interface TurS { prog: number; entree: number; n: number; e: Etat }
export const machineTuring = bench<TurS>({
  key: "machine-turing",
  name: "Machine de Turing",
  lab: "informatique",
  blurb: "Une tête de lecture parcourt un ruban infini de cases. À chaque pas, selon l'état où elle est et le symbole qu'elle lit, elle écrit un symbole, se déplace d'une case à gauche ou à droite et change d'état. Cinq machines sont fournies : incrément binaire, reconnaissance de palindromes, addition unaire et deux « castors affairés ». Le bouton de pas fait avancer l'exécution depuis le début : la machine est exacte, sans aucune part de hasard.",
  experiment:
    "Choisis l'incrément binaire et suis les pas un à un : que fait la machine dans l'état D, puis dans l'état R ? Compte les pas nécessaires pour 111 et pour 1111111. Avec les palindromes, compare le nombre de pas pour des mots de 4, 6 et 8 lettres. Que vaut l'addition unaire pour 111+11 ? Enfin, laisse tourner le castor affairé à 3 états jusqu'à son arrêt : combien de 1 a-t-il écrits, en combien de pas ?",
  params: [
    { id: "prog", label: "Machine", min: 0, max: MACHINES.length - 1, step: 1, value: 0, options: MACHINES.map((m) => m.nom) },
    { id: "entree", label: "Entrée", min: 0, max: 3, step: 1, value: 0, options: ["Entrée n°1", "Entrée n°2", "Entrée n°3", "Entrée n°4"] },
    { id: "pas", label: "Pas exécutés", min: 0, max: 250, step: 1, value: 0 },
  ],
  short: { prog: "Machine", entree: "Entrée", pas: "Pas" },
  prop: (ctx, g, s) => {
    const p = rubanProp(ctx, g);
    const st = () => ({ fenetre: fenetre(s.e, 9), etat: s.e.etat });
    return { update: () => p.update?.(st(), {}), tick: () => p.tick?.(0, st(), {}) };
  },
  init: () => ({ prog: 0, entree: 0, n: 0, e: apres(machine(0), 0, 0) }),
  update(s, v) { s.prog = v.prog; s.entree = v.entree; s.n = v.pas; s.e = apres(machine(v.prog), v.entree, v.pas); },
  draw(s, g, W, H) {
    const m = machine(s.prog), e = s.e;
    title(g, W, H, m.nom);
    // ruban : 13 cases centrées sur la tête
    const N = 13, cw = (W * 0.92) / N, x0 = W * 0.04, y0 = H * 0.18;
    const win = fenetre(e, N);
    for (let i = 0; i < N; i++) {
      g.fillStyle = i === (N - 1) / 2 ? "#3a3a1c" : "#10222c";
      g.fillRect(x0 + i * cw + 2, y0, cw - 4, cw * 0.9);
      g.strokeStyle = i === (N - 1) / 2 ? ACC : "#274456";
      g.lineWidth = i === (N - 1) / 2 ? 3 : 1;
      g.strokeRect(x0 + i * cw + 2, y0, cw - 4, cw * 0.9);
      const c = win[i];
      txt(g, H, c === BLANC ? "" : c, x0 + i * cw + cw / 2, y0 + cw * 0.64, 0.085, c === "1" ? ACC : "#e8f1f7", "center", 700);
    }
    g.fillStyle = ACC;
    const hx = x0 + ((N - 1) / 2) * cw + cw / 2, hy = y0 + cw * 0.95;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx - cw * 0.2, hy + cw * 0.35); g.lineTo(hx + cw * 0.2, hy + cw * 0.35); g.fill();
    txt(g, H, `état ${e.etat}`, hx, hy + cw * 0.75, 0.05, ACC, "center", 700);
    // table de transitions
    const ty = H * 0.55, lh = H * 0.075;
    txt(g, H, "état : symbole lu → symbole écrit, déplacement (D ou G), nouvel état", W * 0.04, ty - H * 0.01, 0.034, DIM);
    const etats = Object.keys(m.regles);
    const colW = W * 0.47, fs = etats.length > 4 ? 0.036 : 0.044, sp = etats.length > 4 ? 0.12 : 0.125;
    etats.forEach((q, i) => {
      const col = Math.floor(i / 4), row = i % 4;
      const rules = Object.entries(m.regles[q]).map(([sym, r]) => {
        const actif = e.statut === "marche" && e.etat === q && lu(e) === sym;
        return { txt: `${sym === BLANC ? "□" : sym}→${r.ecrit === BLANC ? "□" : r.ecrit}${r.dir > 0 ? "D" : "G"}${r.suivant}`, actif };
      });
      txt(g, H, q, W * 0.04 + col * colW, ty + (row + 1) * lh, 0.046, e.etat === q ? ACC : "#e8f1f7", "left", 700);
      let x = W * 0.04 + col * colW + W * 0.075;
      for (const rl of rules) {
        txt(g, H, rl.txt, x, ty + (row + 1) * lh, fs, rl.actif ? ACC : DIM, "left", rl.actif ? 700 : 500);
        x += W * sp;
      }
    });
    const statut = e.statut === "marche" ? "en marche" : e.statut === "arret" ? `arrêtée dans l'état ${e.etat}` : "bloquée : aucune règle applicable";
    txt(g, H, `pas : ${e.pas}   ${statut}`, W * 0.04, H * 0.95, 0.045, e.statut === "marche" ? "#e8f1f7" : GREEN, "left", 700);
  },
  readout(s) {
    const m = machine(s.prog), e = s.e;
    const en = m.entrees[Math.min(s.entree, m.entrees.length - 1)];
    const out: Reading[] = [
      { label: "Machine", value: `${m.nom} — ${m.role}` },
      { label: "Entrée", value: `n°${Math.min(s.entree, m.entrees.length - 1) + 1} : ${en.label} (écrite à partir de la case 0, tête sur la première case)` },
      { label: "Pas exécutés", value: `${e.pas}${e.pas < s.n ? " (l'exécution s'est arrêtée avant le nombre demandé)" : ""}` },
      { label: "État courant", value: e.etat },
      { label: "Symbole lu sous la tête", value: lu(e) === BLANC ? "case blanche" : lu(e) },
      { label: "Position de la tête", value: `case ${e.tete}` },
      { label: "Ruban", value: texte(e) },
      { label: "Nombre de 1 sur le ruban", value: String(nbUns(e)) },
      { label: "Statut", value: e.statut === "marche" ? "en marche" : e.statut === "arret" ? `arrêtée dans l'état ${e.etat} après ${e.pas} pas` : `bloquée après ${e.pas} pas : aucune règle pour l'état ${e.etat} et ce symbole`, warn: e.statut === "bloquee" },
    ];
    return out;
  },
});

/** `n` cases du ruban centrées sur la tête. */
function fenetre(e: Etat, n: number): string[] {
  const h = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => e.ruban.get(e.tete - h + i) ?? BLANC);
}
