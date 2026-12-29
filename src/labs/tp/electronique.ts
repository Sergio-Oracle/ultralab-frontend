import {
  COIL_SRF, CS, FREQS, LCR_FREQS, MM_RANGES, MM_RS, R_IN, RS, TDIVS, VDIVS, cutoff, dividerTruth, gbfOutput, gbfRms, highPass, lampCurrent, lcr, lowPass, lowPass2, probeScale, psu,
  type Complex, type MmSetup,
} from "../sim/benchtop";
import { idx, nb, step, type TP } from "./types";

const LAB = "physique";
const abs = (z: Complex) => Math.hypot(z[0], z[1]);
const db = (x: number) => 20 * Math.log10(x);
const hz = (f: number) => (f >= 1e3 ? `${nb(f / 1e3)} kHz` : `${nb(f)} Hz`);

// Montage par défaut du banc de l'oscilloscope : R = 1 kΩ, C = 100 nF.
const R0 = RS[3];
const C0 = CS[2];
const TAU = R0 * C0;
const FC = cutoff(R0, C0);
const KIND_SIN = 0, KIND_SQ = 1;
const STD_AMP = 2; // amplitude crête du signal d'essai (V)
const STD_DC = 1; // composante continue du signal d'essai (V)

/* ------------------------------------------------------------------ oscilloscope */
const oscilloscope: TP[] = [
  {
    id: "osc-01-premier-signal",
    lab: LAB, niveau: "L1", duree: 30, equipment: "oscilloscope",
    titre: "Premier signal : amplitude, période et valeur moyenne",
    objectifs: ["Régler base de temps et calibre pour voir deux périodes sans écrêtage", "Lire une amplitude crête à crête, une période et une valeur moyenne", "Donner chaque résultat avec son incertitude"],
    enonce: "Le générateur envoie un signal sinusoïdal de 1 kHz sur la voie 1. Règle l'oscilloscope pour voir environ deux périodes en entier, sans que le signal sorte de l'écran. Relève dans le cahier l'amplitude crête à crête, la fréquence mesurée et la valeur moyenne de la voie 1, puis calcule la période. Donne chaque valeur sous la forme « valeur ± U unité ».",
    steps: [
      step("Vérifie que le signal est sinusoïdal", "Le réglage « Forme du signal » doit être sur Sinus.", ["kind", KIND_SIN]),
      step("Vérifie que le générateur est sur 1 kHz", "Le réglage « Fréquence du signal ».", ["f", idx(FREQS, 1e3)]),
      step("Base de temps : environ deux périodes à l'écran", "Il y a 12 divisions : à 1 kHz, 200 µs par division donnent 2,4 périodes (la fenêtre dure 2,4 ms).", ["tdiv", idx(TDIVS, 2e-4)], ["tdiv", idx(TDIVS, 2e-4), idx(TDIVS, 2e-4)]),
      step("Vérifie le calibre vertical : le signal tient dans l'écran", "Le signal va de −1 V à +3 V : 1 V par division suffit, 0,5 V l'écrête.", ["vdiv", idx(VDIVS, 1)]),
      step("Relève les mesures dans le cahier", "Bouton « Relever les mesures » du cahier."),
    ],
    criteres: ["Réglages corrects (base de temps, calibre)", "Mesures relevées avec leurs incertitudes", "Période déduite de la fréquence", "Valeur moyenne interprétée (composante continue)"],
    solution: { kind: KIND_SIN, f: idx(FREQS, 1e3), tdiv: idx(TDIVS, 2e-4), vdiv: idx(VDIVS, 1) },
    corrige: () => [
      { label: "Amplitude crête à crête (CH1)", value: `${nb(2 * STD_AMP)} V` },
      { label: "Fréquence (CH1)", value: "1 kHz" },
      { label: "Période", value: "1,00 ms" },
      { label: "Valeur moyenne (CH1, couplage DC)", value: `${nb(STD_DC)} V` },
    ],
  },
  {
    id: "osc-02-couplage",
    lab: LAB, niveau: "L1", duree: 20, equipment: "oscilloscope",
    titre: "Couplage DC et AC : où est passée la composante continue ?",
    objectifs: ["Distinguer valeur moyenne et amplitude", "Savoir ce que fait le couplage AC", "Prévoir la valeur moyenne avant de mesurer"],
    enonce: "Le signal d'essai est un sinus de 1 kHz posé sur une composante continue. Mesure la valeur moyenne de la voie 1 en couplage DC, puis en couplage AC. Compare l'amplitude crête à crête dans les deux cas. Explique ce que le couplage AC fait au signal.",
    steps: [
      step("Couplage DC : relève valeur moyenne et amplitude", "Le réglage « Couplage d'entrée » sur DC, puis « Relever les mesures ».", ["cpl", 0]),
      step("Passe en couplage AC", "Le même réglage, sur AC.", ["cpl", 1], ["cpl", 1, 1]),
      step("Relève de nouveau valeur moyenne et amplitude", "Compare avec la relève précédente."),
    ],
    criteres: ["Valeur moyenne en DC et en AC relevées", "Amplitude crête à crête comparée", "Explication du couplage AC"],
    solution: { cpl: 1 },
    corrige: () => [
      { label: "Valeur moyenne en couplage DC", value: `${nb(STD_DC)} V` },
      { label: "Valeur moyenne en couplage AC", value: "0 V" },
      { label: "Amplitude crête à crête (identique)", value: `${nb(2 * STD_AMP)} V` },
    ],
  },
  {
    id: "osc-03-sonde",
    lab: LAB, niveau: "L1", duree: 20, equipment: "oscilloscope",
    titre: "Sonde ×10 : l'erreur de déclaration d'atténuation",
    objectifs: ["Connaître l'effet d'une sonde atténuatrice", "Repérer une erreur de facteur 10 sur une mesure", "Corriger la déclaration de la voie"],
    enonce: "Mesure l'amplitude crête à crête de la voie 1 avec la sonde ×1. Passe à « sonde ×10 · voie ×1 » : l'oscilloscope ignore l'atténuation de la sonde. Relève la nouvelle lecture, calcule le facteur d'erreur, puis corrige la déclaration de la voie (« sonde ×10 · voie ×10 ») et vérifie le retour à la bonne valeur.",
    steps: [
      step("Sonde ×1 : relève l'amplitude de CH1", "Réglage « Sonde et atténuation déclarée » sur la première option.", ["probe", 0]),
      step("Sonde ×10 déclarée ×1 : relève de nouveau", "Que devient l'amplitude lue ?", ["probe", 1]),
      step("Déclare la voie ×10", "Troisième option : la voie rétablit le facteur 10.", ["probe", 2], ["probe", 2, 2]),
      step("Conclus sur le facteur d'erreur", "Dans la zone de conclusion, indique le facteur et la cause."),
    ],
    criteres: ["Trois lectures relevées", "Facteur d'erreur calculé", "Correction de la déclaration"],
    solution: { probe: 2 },
    corrige: () => [
      { label: "Amplitude exacte de CH1", value: `${nb(2 * STD_AMP)} V` },
      { label: "Lecture avec sonde ×10 déclarée ×1", value: `${nb(2 * STD_AMP * probeScale(1))} V (facteur ${nb(probeScale(1))})` },
      { label: "Lecture avec sonde ×10 déclarée ×10", value: `${nb(2 * STD_AMP * probeScale(2))} V` },
    ],
  },
  {
    id: "osc-04-bode-passe-bas",
    lab: LAB, niveau: "L2", duree: 45, equipment: "oscilloscope",
    titre: "Filtre RC passe-bas : gain en fonction de la fréquence",
    objectifs: ["Mesurer un gain en tension avec ses incertitudes", "Repérer la fréquence de coupure à −3 dB", "Confronter mesure et modèle H = 1 / √(1 + (f/fc)²)"],
    enonce: `Le montage est un filtre RC passe-bas (R = 1 kΩ, C = 100 nF) : la voie 2 est sa sortie, la voie 1 son entrée. Pour les fréquences 100 Hz, 500 Hz, 1 kHz, 2 kHz, 5 kHz et 10 kHz, relève dans le cahier les amplitudes des voies 1 et 2. Calcule le gain G = V2/V1 et sa valeur en dB. Trace G en fonction de f (échelle logarithmique), repère la fréquence où G = 0,707 et compare avec fc = 1/(2πRC) calculée.`,
    steps: [
      step("Vérifie le filtre : R = 1 kΩ", "Réglages « Résistance du filtre » et « Condensateur du filtre ».", ["R", idx(RS, R0)]),
      step("Vérifie le condensateur : 100 nF", "Réglage « Condensateur du filtre ».", ["C", idx(CS, C0)]),
      step("100 Hz : relève CH1 et CH2", "Choisis la fréquence puis « Relever les mesures ».", ["f", idx(FREQS, 100)]),
      step("500 Hz : relève CH1 et CH2", "Adapte la base de temps pour voir au moins une période.", ["f", idx(FREQS, 500)]),
      step("1 kHz : relève CH1 et CH2", "", ["f", idx(FREQS, 1e3)]),
      step("2 kHz : relève CH1 et CH2", "", ["f", idx(FREQS, 2e3)]),
      step("5 kHz : relève CH1 et CH2", "", ["f", idx(FREQS, 5e3)]),
      step("10 kHz : relève CH1 et CH2", "", ["f", idx(FREQS, 1e4)]),
      step("Trace le gain et repère la coupure", "Exporte le cahier en CSV pour le tableur."),
    ],
    criteres: ["Six fréquences relevées avec incertitudes", "Gain et gain en dB calculés", "Fréquence de coupure repérée sur le tracé", "Comparaison avec fc théorique, écart expliqué"],
    solution: { R: idx(RS, R0), C: idx(CS, C0), f: idx(FREQS, 2e3) },
    corrige: () => [
      { label: "Fréquence de coupure fc = 1/(2πRC)", value: `${nb(FC)} Hz` },
      ...[100, 500, 1e3, 2e3, 5e3, 1e4].map((f) => {
        const h = lowPass(TAU)(2 * Math.PI * f);
        return { label: `Gain à ${hz(f)}`, value: `${nb(abs(h))} (${nb(db(abs(h)))} dB), déphasage ${nb((Math.atan2(h[1], h[0]) * 180) / Math.PI)}°` };
      }),
    ],
  },
  {
    id: "osc-05-passe-haut",
    lab: LAB, niveau: "L2", duree: 30, equipment: "oscilloscope",
    titre: "Passe-bas et passe-haut : deux filtres complémentaires",
    objectifs: ["Comparer les voies 2 (passe-bas) et 3 (passe-haut)", "Vérifier |H_bas|² + |H_haut|² = 1 pour des cellules du premier ordre", "Interpréter le comportement aux basses et hautes fréquences"],
    enonce: "Les voies 2 et 3 sont les sorties passe-bas et passe-haut de la même cellule RC (R = 1 kΩ, C = 100 nF). À 200 Hz, 1 kHz et 5 kHz, relève les amplitudes des voies 1, 2 et 3. Calcule les gains G_bas et G_haut, puis G_bas² + G_haut². Que trouves-tu ? Pourquoi ?",
    steps: [
      step("200 Hz : relève CH1, CH2, CH3", "Réglage « Fréquence du signal ».", ["f", idx(FREQS, 200)]),
      step("1 kHz : relève CH1, CH2, CH3", "", ["f", idx(FREQS, 1e3)]),
      step("5 kHz : relève CH1, CH2, CH3", "", ["f", idx(FREQS, 5e3)]),
      step("Calcule G_bas² + G_haut² à chaque fréquence", "Les deux gains sont des rapports d'amplitudes crête à crête."),
    ],
    criteres: ["Trois fréquences, trois voies relevées", "Somme des carrés calculée", "Explication de la complémentarité"],
    solution: { f: idx(FREQS, 1e3) },
    corrige: () =>
      [200, 1e3, 5e3].map((f) => {
        const w = 2 * Math.PI * f;
        const gb = abs(lowPass(TAU)(w)), gh = abs(highPass(TAU)(w));
        return { label: `À ${hz(f)}`, value: `G_bas = ${nb(gb)}, G_haut = ${nb(gh)}, somme des carrés = ${nb(gb * gb + gh * gh)}` };
      }),
  },
  {
    id: "osc-06-carre-triangle",
    lab: LAB, niveau: "L2", duree: 25, equipment: "oscilloscope",
    titre: "Signal carré à travers un passe-bas : un triangle",
    objectifs: ["Relier la forme de sortie à la constante de temps", "Mesurer l'amplitude de l'ondulation", "Comparer à la formule 2A·tanh(T/4τ)"],
    enonce: "Envoie un signal carré de 10 kHz dans le filtre RC (R = 1 kΩ, C = 100 nF, τ = 100 µs). Observe la voie 2 : elle ressemble à un triangle. Relève son amplitude crête à crête. Pour un carré symétrique d'amplitude A, le régime établi donne 2A·tanh(T/4τ) : calcule-la et compare.",
    steps: [
      step("Choisis un signal carré", "Réglage « Forme du signal ».", ["kind", KIND_SQ], ["kind", KIND_SQ, KIND_SQ]),
      step("Fréquence de 10 kHz", "Réglage « Fréquence du signal ».", ["f", idx(FREQS, 1e4)], ["f", idx(FREQS, 1e4), idx(FREQS, 1e4)]),
      step("Base de temps : 3 à 4 périodes à l'écran", "100 µs de période : 50 µs par division donnent 6 périodes, 20 µs donnent 2,4.", ["tdiv", idx(TDIVS, 2e-5)], ["tdiv", idx(TDIVS, 1e-5), idx(TDIVS, 5e-5)]),
      step("Relève l'amplitude de CH2", "Calibre vertical de 0,5 V par division : l'ondulation fait environ 1 V crête à crête, posée sur la composante continue de 1 V.", ["vdiv", idx(VDIVS, 0.5)]),
    ],
    criteres: ["Forme et fréquence réglées", "Amplitude de CH2 relevée avec incertitude", "Calcul 2A·tanh(T/4τ)", "Comparaison et écart expliqué"],
    solution: { kind: KIND_SQ, f: idx(FREQS, 1e4), tdiv: idx(TDIVS, 2e-5), vdiv: idx(VDIVS, 0.5) },
    corrige: () => {
      const T = 1 / 1e4;
      return [
        { label: "Amplitude crête à crête de CH2 : 2A·tanh(T/4τ)", value: `${nb(2 * STD_AMP * Math.tanh(T / (4 * TAU)))} V` },
        { label: "τ = RC", value: `${nb(TAU * 1e6)} µs` },
      ];
    },
  },
  {
    id: "osc-07-pente",
    lab: LAB, niveau: "L3", duree: 35, equipment: "oscilloscope",
    titre: "Pente de coupure : filtres du 1er et du 2ᵉ ordre sur une décade",
    objectifs: ["Mesurer une atténuation sur une décade", "Distinguer les filtres de 1er et 2ᵉ ordre", "Exprimer un gain en dB avec incertitude", "Savoir pourquoi la pente asymptotique n'est pas encore atteinte près de la coupure"],
    enonce: "Les voies 2 et 4 sont les sorties d'un filtre passe-bas du premier et du deuxième ordre (R = 1 kΩ, C = 100 nF, fc ≈ 1,6 kHz). Mesure leurs gains à 2 kHz et à 20 kHz (une décade d'écart). Calcule la perte en dB entre les deux fréquences pour chaque voie et compare-la aux pentes asymptotiques de −20 et −40 dB/décade. À 20 kHz les amplitudes sont petites : choisis un calibre sensible et tiens compte de la résolution de lecture dans l'incertitude. Pourquoi les pentes mesurées sont-elles plus faibles que les pentes asymptotiques ?",
    steps: [
      step("2 kHz : relève CH1, CH2 et CH4", "Réglage « Fréquence du signal ».", ["f", idx(FREQS, 2e3)]),
      step("20 kHz : couplage AC", "La composante continue de 1 V sortirait de l'écran au calibre sensible : le couplage AC la supprime.", ["cpl", 1]),
      step("Passe à 20 kHz", "Réglage « Fréquence du signal ».", ["f", idx(FREQS, 2e4)]),
      step("Calibre sensible : 0,1 V par division", "Pour lire CH2 et CH4 (CH1 sort alors de l'écran : relève-la au calibre précédent).", ["vdiv", idx(VDIVS, 0.1)]),
      step("20 kHz : relève CH1, CH2 et CH4", ""),
      step("Calcule les gains en dB et les pentes", "Pente = G(20 kHz) − G(2 kHz), en dB."),
    ],
    criteres: ["Mesures aux deux fréquences, avec calibre adapté", "Gains en dB et pentes calculés", "Distinction 1er / 2ᵉ ordre", "Écart avec la pente asymptotique expliqué"],
    solution: { f: idx(FREQS, 2e4), cpl: 1, vdiv: idx(VDIVS, 0.1) },
    corrige: () => {
      const g = (fn: (w: number) => Complex, f: number) => abs(fn(2 * Math.PI * f));
      const l1 = lowPass(TAU), l2 = lowPass2(TAU);
      const line = (fn: (w: number) => Complex) => `${nb(db(g(fn, 2e3)))} dB à 2 kHz, ${nb(db(g(fn, 2e4)))} dB à 20 kHz, pente ${nb(db(g(fn, 2e4)) - db(g(fn, 2e3)))} dB/décade`;
      return [
        { label: "CH2 (1er ordre)", value: line(l1) },
        { label: "CH4 (2ᵉ ordre)", value: line(l2) },
      ];
    },
  },
];

/* ------------------------------------------------------------------ générateur de fonctions */
const gbf: TP[] = [
  {
    id: "gbf-01-charge-50",
    lab: LAB, niveau: "L1", duree: 25, equipment: "gbf",
    titre: "Générateur 50 Ω : pourquoi l'amplitude affichée n'est pas celle du circuit",
    objectifs: ["Connaître l'impédance de sortie de 50 Ω", "Régler « 50 Ω » ou « haute impédance » selon la charge réelle", "Prévoir le rapport amplitude réelle / affichée"],
    enonce: "Le générateur affiche 4 Vpp. Relève l'amplitude réellement présente sur la charge dans trois cas : réglage 50 Ω avec une charge de 50 Ω ; réglage 50 Ω avec la sortie à vide ; réglage haute impédance avec une charge de 50 Ω. Calcule à chaque fois le rapport réel/affiché et explique-le avec le pont diviseur formé par les 50 Ω de sortie.",
    steps: [
      step("Réglage 50 Ω, charge de 50 Ω : relève", "C'est le cas où l'affichage dit vrai.", ["setting", 0]),
      step("Réglage 50 Ω, sortie à vide", "Réglage « Charge réellement branchée ».", ["load", 2], ["load", 2, 2]),
      step("Relève l'amplitude réelle", "Le rapport réel/affiché vaut presque 2."),
      step("Réglage haute impédance, charge de 50 Ω", "Réglages « Réglage de charge » et « Charge réellement branchée ».", ["setting", 1]),
      step("Conclus", "Explique avec le pont diviseur 50 Ω / charge."),
    ],
    criteres: ["Trois cas relevés", "Rapports calculés", "Explication par le pont diviseur"],
    solution: { setting: 0, load: 2 },
    corrige: () => [
      { label: "50 Ω réglé, charge 50 Ω", value: `${nb(gbfOutput({ kind: 0, vpp: 4, offset: 0, duty: 0.5, setting: 0, load: 0 }).vpp)} Vpp` },
      { label: "50 Ω réglé, à vide", value: `${nb(gbfOutput({ kind: 0, vpp: 4, offset: 0, duty: 0.5, setting: 0, load: 2 }).vpp)} Vpp (rapport 2)` },
      { label: "Hi-Z réglé, charge 50 Ω", value: `${nb(gbfOutput({ kind: 0, vpp: 4, offset: 0, duty: 0.5, setting: 1, load: 0 }).vpp)} Vpp (rapport 0,5)` },
    ],
  },
  {
    id: "gbf-02-valeur-efficace",
    lab: LAB, niveau: "L1", duree: 20, equipment: "gbf",
    titre: "Valeur efficace d'un sinus, d'un carré et d'un triangle",
    objectifs: ["Calculer la valeur efficace selon la forme du signal", "Comparer les trois formes à amplitude égale"],
    enonce: "Pour une même amplitude de 4 Vpp, relève la valeur efficace affichée pour un sinus, un carré et un triangle. Compare avec les formules Vpp/(2√2), Vpp/2 et Vpp/(2√3).",
    steps: [
      step("Forme sinus : relève la valeur efficace", "Réglage « Forme d'onde ».", ["kind", 0]),
      step("Forme carré : relève la valeur efficace", "", ["kind", 1]),
      step("Forme triangle : relève la valeur efficace", "", ["kind", 2]),
      step("Compare aux formules", "Calcule les trois valeurs théoriques."),
    ],
    criteres: ["Trois valeurs relevées", "Formules appliquées", "Écarts discutés"],
    solution: { kind: 2 },
    corrige: () =>
      [["Sinus", 0], ["Carré", 1], ["Triangle", 2]].map(([n, k]) => ({ label: String(n), value: `${nb(gbfRms(Number(k), gbfOutput({ kind: Number(k), vpp: 4, offset: 0, duty: 0.5, setting: 0, load: 0 }).vpp, 0, 0.5))} V` })),
  },
  {
    id: "gbf-03-rapport-cyclique",
    lab: LAB, niveau: "L2", duree: 25, equipment: "gbf",
    titre: "Impulsions : rapport cyclique, composante continue et valeur efficace",
    objectifs: ["Relier valeur moyenne et rapport cyclique", "Calculer la valeur efficace d'un signal rectangulaire", "Voir l'effet d'un décalage"],
    enonce: "Le générateur produit des impulsions de 4 Vpp. Pour des rapports cycliques de 25 %, 50 % et 75 %, relève la valeur efficace affichée. La valeur moyenne vaut offset + (A)(2α − 1) avec A = Vpp/2 : calcule-la, puis déduis la valeur efficace (√(A²·(1−(2α−1)²) + moyenne²)) et compare.",
    steps: [
      step("Choisis des impulsions", "Réglage « Forme d'onde » sur Impulsions.", ["kind", 3], ["kind", 3, 3]),
      step("Rapport cyclique de 25 %", "", ["duty", 25]),
      step("Rapport cyclique de 50 %", "", ["duty", 50]),
      step("Rapport cyclique de 75 %", "", ["duty", 75]),
      step("Calcule moyenne et valeur efficace", "Compare avec l'affichage."),
    ],
    criteres: ["Trois rapports cycliques relevés", "Valeur moyenne calculée", "Valeur efficace comparée"],
    solution: { kind: 3, duty: 25 },
    corrige: () =>
      [25, 50, 75].map((d) => {
        const a = 2;
        const mean = a * (2 * (d / 100) - 1);
        return { label: `Rapport ${d} %`, value: `moyenne ${nb(mean)} V, valeur efficace ${nb(gbfRms(3, 4, 0, d / 100))} V` };
      }),
  },
];

/* ------------------------------------------------------------------ multimètre */
const mm = (p: Partial<MmSetup>): MmSetup => ({ mode: 0, range: 2, wiring: 0, powered: true, source: 0, E: 10, R1: 1e3, R2: 1e3, ...p });
const multimetre: TP[] = [
  {
    id: "mm-01-effet-de-charge",
    lab: LAB, niveau: "L2", duree: 30, equipment: "multimetre",
    titre: "Pont diviseur de grandes résistances : l'effet de charge du voltmètre",
    objectifs: ["Connaître l'impédance d'entrée de 10 MΩ", "Prévoir l'erreur systématique d'une mesure de tension", "Choisir des résistances compatibles avec l'appareil"],
    enonce: "Deux résistances de 1 MΩ forment un diviseur alimenté en 10 V continu. Mesure la tension aux bornes de R2 avec le voltmètre en parallèle. Calcule la valeur attendue sans appareil, puis celle que lit l'appareil en tenant compte de son impédance d'entrée de 10 MΩ (en parallèle sur R2). Reprends avec deux résistances de 1 kΩ : que constates-tu ?",
    steps: [
      step("Vérifie : tension continue, voltmètre en parallèle sur R2", "Fonction V=, branchement « En parallèle sur R2 », source continue.", ["mode", 0]),
      step("R1 = R2 = 1 MΩ", "Réglages R1 et R2.", ["R1", idx(MM_RS, 1e6)], ["R1", idx(MM_RS, 1e6), idx(MM_RS, 1e6)]),
      step("R2 = 1 MΩ", "", ["R2", idx(MM_RS, 1e6)], ["R2", idx(MM_RS, 1e6), idx(MM_RS, 1e6)]),
      step("Relève la lecture et son incertitude", "Calibre 40 V : le résultat est de l'ordre de 5 V."),
      step("Reprends avec 1 kΩ et 1 kΩ", "L'effet de charge devient négligeable.", ["R1", idx(MM_RS, 1e3)]),
    ],
    criteres: ["Lecture avec incertitude", "Valeur sans appareil calculée", "Effet de charge calculé et comparé", "Conclusion sur le choix des résistances"],
    solution: { mode: 0, R1: idx(MM_RS, 1e6), R2: idx(MM_RS, 1e6) },
    corrige: () => {
      const s = mm({ R1: 1e6, R2: 1e6 });
      const rp = (s.R2 * R_IN) / (s.R2 + R_IN);
      const loaded = (s.E * rp) / (s.R1 + rp);
      const s2 = mm({});
      const rp2 = (s2.R2 * R_IN) / (s2.R2 + R_IN);
      return [
        { label: "Tension exacte sans appareil (1 MΩ, 1 MΩ)", value: `${nb(dividerTruth(s).v2)} V` },
        { label: "Tension lue avec l'impédance d'entrée de 10 MΩ", value: `${nb(loaded)} V, soit ${nb(((loaded - dividerTruth(s).v2) / dividerTruth(s).v2) * 100)} %` },
        { label: "Avec 1 kΩ et 1 kΩ", value: `exacte ${nb(dividerTruth(s2).v2)} V, lue ${nb((s2.E * rp2) / (s2.R1 + rp2))} V` },
      ];
    },
  },
  {
    id: "mm-02-courant-serie",
    lab: LAB, niveau: "L1", duree: 25, equipment: "multimetre",
    titre: "Mesure d'un courant : l'ampèremètre se branche en série",
    objectifs: ["Brancher un ampèremètre correctement", "Choisir le plus petit calibre qui ne sature pas", "Estimer l'effet de la résistance interne de l'appareil"],
    enonce: "Le circuit est une source de 10 V avec deux résistances de 1 kΩ en série. Calcule le courant attendu. Mesure-le avec l'ampèremètre : choisis le branchement et le plus petit calibre possible. Compare avec la valeur calculée en tenant compte de la résistance de shunt de l'appareil sur ce calibre.",
    steps: [
      step("Fonction courant (A)", "Réglage « Fonction ».", ["mode", 3], ["mode", 3, 3]),
      step("Branche l'appareil en série", "Réglage « Branchement de l'appareil » sur « En série (circuit coupé) ».", ["wiring", 1], ["wiring", 1, 1]),
      step("Calibre 40 mA", "Le plus petit calibre qui ne dépasse pas : 4 mA sature, 40 mA convient.", ["range", 1], ["range", 1, 1]),
      step("Relève la lecture avec son incertitude", ""),
    ],
    criteres: ["Branchement correct", "Calibre justifié", "Courant attendu calculé", "Écart expliqué par le shunt"],
    solution: { mode: 3, wiring: 1, range: 1 },
    corrige: () => {
      const rb = 0.4 / MM_RANGES[3][1];
      return [
        { label: "Courant exact E/(R1+R2)", value: `${nb(dividerTruth(mm({})).i * 1e3)} mA` },
        { label: `Résistance du shunt au calibre ${nb(MM_RANGES[3][1] * 1e3)} mA`, value: `${nb(rb)} Ω` },
        { label: "Courant avec le shunt", value: `${nb((10 / (2000 + rb)) * 1e3, 4)} mA` },
      ];
    },
  },
  {
    id: "mm-03-ohmmetre",
    lab: LAB, niveau: "L1", duree: 20, equipment: "multimetre",
    titre: "Mesurer une résistance : hors tension, composant isolé",
    objectifs: ["Savoir qu'on ne mesure jamais une résistance sous tension", "Voir l'effet des autres éléments restés dans le circuit", "Retrouver série et parallèle"],
    enonce: "Coupe l'alimentation du montage, puis mesure les résistances. Avec le branchement « en série », tu lis R1 + R2. Avec le branchement « en parallèle sur R2 », R1 reste connectée : tu lis R1 // R2. Relève les deux valeurs et vérifie les formules. Que se passe-t-il si tu essaies sous tension ?",
    steps: [
      step("Éteins l'alimentation du montage", "Réglage « Alimentation du montage ».", ["powered", 0], ["powered", 0, 0]),
      step("Fonction résistance (Ω)", "Réglage « Fonction ».", ["mode", 2], ["mode", 2, 2]),
      step("Calibre 4 kΩ", "Le deuxième calibre.", ["range", 1], ["range", 1, 1]),
      step("Branchement en série : relève R1 + R2", "", ["wiring", 1]),
      step("Branchement en parallèle : relève R1 // R2", "", ["wiring", 0]),
      step("Rallume et réessaie", "Qu'affiche l'appareil ? Conclus."),
    ],
    criteres: ["Deux lectures avec incertitudes", "Formules série et parallèle vérifiées", "Danger de la mesure sous tension expliqué"],
    solution: { powered: 0, mode: 2, range: 1, wiring: 1 },
    corrige: () => [
      { label: "En série : R1 + R2", value: `${nb(2000)} Ω` },
      { label: "En parallèle : R1 // R2", value: `${nb(500)} Ω` },
      { label: "Sous tension", value: "l'appareil affiche OL et signale l'erreur" },
    ],
  },
  {
    id: "mm-04-tension-alternative",
    lab: LAB, niveau: "L1", duree: 20, equipment: "multimetre",
    titre: "Tension alternative : choisir la bonne fonction",
    objectifs: ["Mesurer une valeur efficace", "Comprendre pourquoi V= ne convient pas à une tension alternative", "Lire les messages d'erreur de l'appareil"],
    enonce: "La source est maintenant alternative (50 Hz, valeur efficace 10 V) sur un diviseur de deux résistances de 1 kΩ. Mesure la tension sur R2 avec la fonction V= : relève et explique. Reprends avec V~ : compare avec la valeur attendue E/2.",
    steps: [
      step("Source alternative 50 Hz", "Réglage « Nature de la source ».", ["source", 1], ["source", 1, 1]),
      step("Fonction V= (erreur à constater)", "Relève la lecture et le message.", ["mode", 0]),
      step("Fonction V~", "Réglage « Fonction ».", ["mode", 1], ["mode", 1, 1]),
      step("Relève la lecture et compare à E/2", ""),
    ],
    criteres: ["Les deux lectures relevées", "Erreur de fonction expliquée", "Comparaison avec E/2"],
    solution: { source: 1, mode: 1 },
    corrige: () => [
      { label: "Tension efficace attendue sur R2", value: `${nb(dividerTruth(mm({ source: 1 })).v2)} V` },
      { label: "Avec V= sur une source alternative", value: "valeur moyenne, presque zéro, avec avertissement" },
    ],
  },
];

/* ------------------------------------------------------------------ alimentation */
const alimentation: TP[] = [
  {
    id: "alim-01-limitation",
    lab: LAB, niveau: "L1", duree: 25, equipment: "alimentation",
    titre: "Alimentation stabilisée : tension constante ou courant limité",
    objectifs: ["Distinguer les modes CV et CC", "Prévoir le point de fonctionnement", "Régler une limite de courant pour protéger un montage"],
    enonce: "Une résistance de 10 Ω est branchée à l'alimentation réglée sur 10 V. Avec une limite de 3 A, relève tension et courant. Abaisse ensuite la limite à 0,5 A. Prévois d'abord la tension et le courant de sortie, puis vérifie. Quel est le mode de fonctionnement dans chaque cas ?",
    steps: [
      step("Charge de 10 Ω, tension de 10 V", "Réglages « Charge branchée » et « Tension réglée ».", ["load", 1], ["load", 1, 1]),
      step("Limite de courant de 3 A : relève", "Mode CV attendu.", ["ilim", 3]),
      step("Limite de courant de 0,5 A", "Réglage « Limite de courant ».", ["ilim", 0.5], ["ilim", 0.5, 0.5]),
      step("Relève : mode, tension, courant, puissance", "Compare à ta prévision."),
    ],
    criteres: ["Prévision écrite avant la mesure", "Les deux points de fonctionnement relevés", "Mode CV / CC identifié", "Puissance calculée"],
    solution: { load: 1, ilim: 0.5 },
    corrige: () => {
      const a = psu({ vset: 10, ilim: 3, load: 1, on: true });
      const b = psu({ vset: 10, ilim: 0.5, load: 1, on: true });
      return [
        { label: "Limite 3 A", value: `${a.mode} : ${nb(a.v)} V, ${nb(a.i)} A, ${nb(a.p)} W` },
        { label: "Limite 0,5 A", value: `${b.mode} : ${nb(b.v)} V, ${nb(b.i)} A, ${nb(b.p)} W` },
      ];
    },
  },
  {
    id: "alim-02-lampe",
    lab: LAB, niveau: "L2", duree: 40, equipment: "alimentation",
    titre: "Lampe à filament : un dipôle non linéaire",
    objectifs: ["Tracer une caractéristique I(V) point par point", "Constater que la résistance augmente avec la tension", "Ajuster une loi de puissance I = k·V^n par régression log-log"],
    enonce: "Branche la lampe 12 V · 5 W. Pour six tensions de 2 V à 12 V, relève le courant dans le cahier. Calcule la résistance V/I à chaque point. Trace I en fonction de V, puis ln I en fonction de ln V : la pente est l'exposant n de la loi I = k·V^n. Donne n avec son incertitude.",
    steps: [
      step("Branche la lampe", "Réglage « Charge branchée ».", ["load", 5], ["load", 5, 5]),
      step("Limite de courant à 1 A", "Pour rester en mode tension constante.", ["ilim", 1]),
      step("Relève I à 2, 4, 6, 8, 10 et 12 V", "Un point par tension, « Relever les mesures » à chaque fois.", ["vset", 12]),
      step("Calcule R = V/I et trace I(V)", "Exporte le cahier en CSV."),
      step("Régression sur ln I en fonction de ln V", "La pente donne l'exposant."),
    ],
    criteres: ["Six points relevés", "Résistance calculée et son évolution commentée", "Exposant obtenu avec incertitude", "Comparaison à la loi usuelle du tungstène"],
    solution: { load: 5, ilim: 1, vset: 12 },
    corrige: () => [
      ...[2, 4, 6, 8, 10, 12].map((v) => {
        const s = psu({ vset: v, ilim: 3, load: 5, on: true });
        return { label: `${v} V`, value: `${nb(s.i * 1e3)} mA, R = ${nb(s.v / s.i)} Ω` };
      }),
      { label: "Exposant de la loi I = k·V^n", value: `${nb(Math.log(lampCurrent(12) / lampCurrent(2)) / Math.log(12 / 2))}` },
    ],
  },
];

/* ------------------------------------------------------------------ RLC-mètre */
const rlcmetre: TP[] = [
  {
    id: "lcr-01-identifier",
    lab: LAB, niveau: "L1", duree: 25, equipment: "rlc-metre",
    titre: "Identifier un composant avec le RLC-mètre",
    objectifs: ["Distinguer résistance, bobine et condensateur par la phase", "Comparer valeur mesurée, valeur nominale et tolérance"],
    enonce: "Pour chacun des quatre composants, mesure à 1 kHz la grandeur principale et la phase. Indique de quoi il s'agit, compare à la valeur nominale marquée et dis si la mesure respecte la tolérance annoncée (1 %, 10 %, 10 %, 20 %).",
    steps: [
      step("Vérifie que la fréquence de test est 1 kHz", "Réglage « Fréquence de test ».", ["freq", 1]),
      step("Résistance 1 kΩ : relève", "Réglage « Composant à mesurer ».", ["part", 0]),
      step("Bobine 10 mH : relève", "", ["part", 1]),
      step("Condensateur 100 nF : relève", "", ["part", 2]),
      step("Électrolytique 100 µF : relève", "", ["part", 3]),
      step("Conclus pour chaque composant", "Écart à la valeur nominale et tolérance."),
    ],
    criteres: ["Quatre composants relevés", "Nature identifiée", "Tolérance vérifiée", "Incertitude de l'appareil prise en compte"],
    solution: { freq: 1, part: 3 },
    corrige: () => [0, 1, 2, 3].map((p) => ({ label: ["Résistance 1 kΩ", "Bobine 10 mH", "Condensateur 100 nF", "Électrolytique 100 µF"][p], value: lcr(p, LCR_FREQS[1], false, 1).text })),
  },
  {
    id: "lcr-02-autoresonance",
    lab: LAB, niveau: "L3", duree: 35, equipment: "rlc-metre",
    titre: "Bobine réelle : l'inductance dépend de la fréquence",
    objectifs: ["Mesurer une inductance à plusieurs fréquences", "Observer l'effet de la capacité parasite", "Retrouver la fréquence d'autorésonance"],
    enonce: "Mesure la bobine de 10 mH à 100 Hz, 1 kHz, 10 kHz et 100 kHz. Note l'inductance apparente, la résistance série et le facteur de qualité. L'inductance paraît changer : explique-le avec la capacité parasite de la bobine (15 pF). Calcule la fréquence d'autorésonance 1/(2π√(LC)) et situe-la par rapport à tes mesures.",
    steps: [
      step("Vérifie que la bobine est choisie", "Réglage « Composant à mesurer ».", ["part", 1]),
      step("100 Hz : relève", "Réglage « Fréquence de test ».", ["freq", 0]),
      step("1 kHz : relève", "", ["freq", 1]),
      step("10 kHz : relève", "", ["freq", 2]),
      step("100 kHz : relève", "", ["freq", 3]),
      step("Calcule la fréquence d'autorésonance", "Compare avec la tendance de tes mesures."),
    ],
    criteres: ["Quatre fréquences relevées", "Évolution de L et Rs décrite", "Autorésonance calculée", "Explication par la capacité parasite"],
    solution: { part: 1, freq: 3 },
    corrige: () => [
      ...LCR_FREQS.map((f, i) => ({ label: `${hz(f)}`, value: lcr(1, LCR_FREQS[i], false, 1).text })),
      { label: "Fréquence d'autorésonance", value: `${nb(COIL_SRF / 1e3)} kHz` },
    ],
  },
  {
    id: "lcr-03-electrolytique",
    lab: LAB, niveau: "L3", duree: 30, equipment: "rlc-metre",
    titre: "Condensateur électrolytique : résistance série et limites en fréquence",
    objectifs: ["Mesurer capacité et pertes à plusieurs fréquences", "Comparer les modèles série et parallèle", "Savoir qu'un électrolytique n'est pas un condensateur idéal"],
    enonce: "Mesure le condensateur de 100 µF à 100 Hz, 1 kHz, 10 kHz et 100 kHz, en modèle série. Relève la grandeur lue, Rs et D. Repasse en modèle parallèle à 1 kHz : compare. Explique pourquoi la capacité lue s'éloigne de 100 µF quand la fréquence augmente.",
    steps: [
      step("Choisis l'électrolytique", "Réglage « Composant à mesurer ».", ["part", 3], ["part", 3, 3]),
      step("Modèle série, 100 Hz puis 1 kHz, 10 kHz, 100 kHz", "Relève à chaque fréquence.", ["mode", 0]),
      step("Modèle parallèle à 1 kHz : relève", "", ["mode", 1]),
      step("Conclus", "Rôle de la résistance série et de l'inductance de connexion."),
    ],
    criteres: ["Quatre fréquences relevées", "Deux modèles comparés", "Écart à la valeur nominale expliqué"],
    solution: { part: 3, mode: 1 },
    corrige: () => [
      ...LCR_FREQS.map((f, i) => ({ label: `${hz(f)} (série)`, value: `${lcr(3, LCR_FREQS[i], false, 1).text}, ${lcr(3, LCR_FREQS[i], false, 1).second}` })),
      { label: "1 kHz (parallèle)", value: `${lcr(3, 1e3, true, 1).text}, ${lcr(3, 1e3, true, 1).second}` },
    ],
  },
];

export const ELECTRONIQUE: TP[] = [...oscilloscope, ...gbf, ...multimetre, ...alimentation, ...rlcmetre];
