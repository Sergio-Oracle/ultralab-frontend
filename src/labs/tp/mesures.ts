import {
  ALPHA_TRUE, BAL_OBJETS, COND_SOLS, K_CELL, PH_SOLS, THERMO, bainLocal, balance, capteurA, conductivite, lectureVraie, micrometre, ph, phCalibration, pied, thermoRead,
  type BalSetup, type CondSetup, type PhSetup, type ThermoSetup,
} from "../sim/basics";
import { nb, step, type Attendu, type TP } from "./types";

const PH = "physique";
const CH = "chimie";
const mm = (x: number) => `${x.toFixed(2).replace(".", ",")} mm`;
const sg = (x: number, d = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(d).replace(".", ",")}`;

/* ------------------------------------------------------------------ pied à coulisse */
const P = (o: Partial<{ piece: number; serrage: number; oeil: number; zero: number; seed: number }>) => pied({ piece: 0, serrage: 1, oeil: 0, zero: 0, seed: 1, ...o });
const pieds: TP[] = [
  {
    id: "pied-01-lire-le-vernier",
    lab: PH, niveau: "L1", duree: 30, equipment: "pied-a-coulisse",
    titre: "Lire un vernier au 1/20 mm et corriger le défaut de zéro",
    objectifs: ["Lire un vernier : graduation du corps, puis trait en coïncidence", "Mesurer le défaut de zéro mâchoires fermées et le corriger", "Écrire le résultat avec son incertitude"],
    enonce: "Mesure le diamètre de la bille d'acier avec le pied à coulisse. Relève d'abord la lecture mâchoires fermées : si elle n'est pas nulle, l'appareil a un défaut de zéro. Lis ensuite la bille : graduation du corps juste avant le zéro du vernier, puis numéro du trait du vernier qui coïncide avec un trait du corps (0,05 mm par trait). Corrige le défaut de zéro et donne le diamètre sous la forme « valeur ± U mm ».",
    steps: [
      step("Relève la lecture mâchoires fermées", "Elle est affichée en bas de l'écran (« à vide ») : c'est le défaut de zéro de cet exemplaire."),
      step("Lis la bille : corps, trait du vernier, résultat", "Corps en mm entier, puis trait n° × 0,05 mm."),
      step("Corrige le défaut de zéro", "Réglage « Défaut de zéro » : la lecture à vide est soustraite.", ["zero", 1], ["zero", 1, 1]),
      step("Écris le diamètre avec son incertitude", "Dans le cahier, puis dans ta conclusion."),
    ],
    criteres: ["Lecture à vide relevée", "Lecture du vernier décomposée (corps + traits)", "Correction du zéro appliquée", "Résultat écrit avec incertitude"],
    solution: { zero: 1 },
    corrige: () => {
      const a = P({}), b = P({ zero: 1 });
      return [
        { label: "Défaut de zéro de l'exemplaire n° 1", value: `${sg(a.closed)} mm` },
        { label: "Lecture brute de la bille", value: `${mm(a.shown)} : corps ${a.main} mm + trait ${a.vernier} × 0,05 mm` },
        { label: "Lecture corrigée", value: `${mm(b.shown)} ± ${nb(b.U, 2)} mm` },
        { label: "Diamètre de la bille (valeur de référence du modèle)", value: mm(b.truth) },
      ];
    },
  },
  {
    id: "pied-02-exemplaires",
    lab: PH, niveau: "L1", duree: 30, equipment: "pied-a-coulisse",
    titre: "Deux pieds à coulisse, deux défauts de zéro",
    objectifs: ["Constater que chaque exemplaire a son propre défaut", "Comparer mesure brute et mesure corrigée", "Comprendre qu'un défaut de zéro est une erreur systématique"],
    enonce: "Mesure le tube de laiton avec deux exemplaires du pied à coulisse (n° 1 et n° 3). Pour chacun, relève le défaut de zéro, la lecture brute du tube, puis la lecture corrigée. Compare les quatre résultats : les lectures brutes diffèrent-elles ? Et les lectures corrigées ?",
    steps: [
      step("Choisis le tube de laiton", "Réglage « Pièce à mesurer ».", ["piece", 3]),
      step("Exemplaire n° 1 : lecture à vide et lecture brute", "Défaut de zéro non corrigé."),
      step("Passe à l'exemplaire n° 3", "Réglage « Exemplaire n° ».", ["seed", 3], ["seed", 3, 3]),
      step("Exemplaire n° 3 : lecture à vide et lecture brute", ""),
      step("Corrige le zéro et compare", "Réglage « Défaut de zéro ».", ["zero", 1]),
    ],
    criteres: ["Défauts de zéro des deux exemplaires relevés", "Lectures brutes et corrigées comparées", "Erreur systématique expliquée"],
    solution: { seed: 3, piece: 3, zero: 1 },
    corrige: () =>
      [1, 3].map((seed) => {
        const a = P({ piece: 3, seed }), b = P({ piece: 3, seed, zero: 1 });
        return { label: `Exemplaire n° ${seed}`, value: `défaut ${sg(a.closed)} mm, brute ${mm(a.shown)}, corrigée ${mm(b.shown)}` };
      }),
  },
  {
    id: "pied-03-serrage-parallaxe",
    lab: PH, niveau: "L2", duree: 30, equipment: "pied-a-coulisse",
    titre: "Erreurs de manipulation : serrage et parallaxe",
    objectifs: ["Distinguer les erreurs de l'appareil de celles de l'opérateur", "Chiffrer l'effet du serrage et de la lecture de biais", "Choisir un geste de mesure reproductible"],
    enonce: "Mesure le diamètre de la tige filetée avec le zéro corrigé. Refais la mesure avec un serrage léger, un serrage excessif, puis en lisant de biais. Pour chaque cas, calcule l'écart avec la mesure faite avec un serrage normal en lisant de face. Classe les erreurs par ordre d'importance et conclus sur le meilleur geste.",
    steps: [
      step("Choisis la tige filetée", "Réglage « Pièce à mesurer ».", ["piece", 1], ["piece", 1, 1]),
      step("Corrige le zéro", "Réglage « Défaut de zéro ».", ["zero", 1]),
      step("Serrage normal, lecture de face : mesure de référence", ""),
      step("Serrage léger : relève", "Réglage « Force de serrage ».", ["serrage", 0]),
      step("Serrage excessif : relève", "", ["serrage", 2]),
      step("Retour au serrage normal, lecture de biais : relève", "Réglage « Position de l'œil ».", ["oeil", 1]),
      step("Calcule les écarts et conclus", ""),
    ],
    criteres: ["Quatre mesures relevées", "Écarts calculés", "Erreurs classées", "Conseil de manipulation justifié"],
    solution: { piece: 1, zero: 1 },
    corrige: () => {
      const ref = P({ piece: 1, zero: 1 });
      const cas: [string, ReturnType<typeof P>][] = [["Serrage normal, de face", ref], ["Serrage léger", P({ piece: 1, zero: 1, serrage: 0 })], ["Serrage excessif", P({ piece: 1, zero: 1, serrage: 2 })], ["Lecture de biais", P({ piece: 1, zero: 1, oeil: 1 })]];
      return cas.map(([n, r]) => ({ label: n, value: `${mm(r.shown)}, écart ${sg(r.shown - ref.shown)} mm` }));
    },
  },
];

/* ------------------------------------------------------------------ micromètre */
const M = (o: Partial<{ piece: number; cliquet: number; zero: number; seed: number }>) => micrometre({ piece: 3, cliquet: 1, zero: 0, seed: 1, ...o });
const micros: TP[] = [
  {
    id: "micro-01-lire-le-tambour",
    lab: PH, niveau: "L1", duree: 25, equipment: "micrometre",
    titre: "Lire un micromètre : fût et tambour",
    objectifs: ["Lire le fût au demi-millimètre et le tambour au centième", "Corriger le défaut de zéro", "Donner une mesure avec son incertitude"],
    enonce: "Mesure le diamètre de la bille d'acier au micromètre. La lecture est la graduation visible du fût (au demi-millimètre) plus le nombre de centièmes lus en face de la ligne d'index du tambour. Relève la lecture à vide, corrige-la et donne le diamètre sous la forme « valeur ± U mm ».",
    steps: [
      step("Choisis la bille d'acier", "Réglage « Pièce à mesurer ».", ["piece", 2], ["piece", 2, 2]),
      step("Relève la lecture à vide", "Défaut de zéro, affiché en bas de l'écran."),
      step("Corrige le zéro", "Réglage « Défaut de zéro ».", ["zero", 1]),
      step("Lis le fût et le tambour, écris le résultat", "Fût + centièmes du tambour."),
    ],
    criteres: ["Lecture à vide relevée", "Fût et tambour lus séparément", "Zéro corrigé", "Résultat écrit avec incertitude"],
    solution: { piece: 2, zero: 1 },
    corrige: () => {
      const a = M({ piece: 2 }), b = M({ piece: 2, zero: 1 });
      return [
        { label: "Défaut de zéro de l'exemplaire n° 1", value: `${sg(a.closed)} mm` },
        { label: "Lecture brute", value: mm(a.shown) },
        { label: "Lecture corrigée", value: `${mm(b.shown)} : fût ${nb(b.sleeve)} mm + ${b.thimble} × 0,01 mm, U = ${nb(b.U, 2)} mm` },
        { label: "Diamètre de la bille (référence du modèle)", value: mm(b.truth) },
      ];
    },
  },
  {
    id: "micro-02-cale-etalon",
    lab: PH, niveau: "L2", duree: 25, equipment: "micrometre",
    titre: "Contrôler un micromètre avec une cale étalon de 5,000 mm",
    objectifs: ["Vérifier la justesse avec un étalon", "Séparer défaut de zéro et erreur de serrage", "Savoir quand un instrument est utilisable"],
    enonce: "La cale étalon fait 5,000 mm. Relève la lecture à vide, puis la lecture de la cale au cliquet sans corriger le zéro. Compare avec 5,000 mm : l'écart vient-il du défaut de zéro ? Corrige le zéro, refais la lecture. L'écart est-il maintenant dans l'incertitude de l'appareil ?",
    steps: [
      step("Relève la lecture à vide", "En bas de l'écran."),
      step("Mesure la cale étalon, zéro non corrigé", "La cale étalon est déjà en place."),
      step("Corrige le zéro et remesure", "Réglage « Défaut de zéro ».", ["zero", 1], ["zero", 1, 1]),
      step("Compare avec 5,000 mm", "Écart et incertitude U : sont-ils compatibles ?"),
    ],
    criteres: ["Lecture à vide et lecture brute relevées", "Écart à l'étalon calculé", "Compatibilité avec l'incertitude discutée"],
    solution: { zero: 1 },
    corrige: () => {
      const a = M({}), b = M({ zero: 1 });
      return [
        { label: "Défaut de zéro", value: `${sg(a.closed)} mm` },
        { label: "Cale lue sans correction", value: `${mm(a.shown)}, écart ${sg(a.shown - 5)} mm` },
        { label: "Cale lue avec correction", value: `${mm(b.shown)}, écart ${sg(b.shown - 5)} mm, U = ${nb(b.U, 2)} mm` },
      ];
    },
  },
  {
    id: "micro-03-objets-mous",
    lab: PH, niveau: "L2", duree: 30, equipment: "micrometre",
    titre: "Objets mous : le cliquet change le résultat",
    objectifs: ["Comprendre l'écrasement d'un objet par le serrage", "Mesurer un fil et une feuille au cliquet", "Estimer l'erreur due à un serrage à la main"],
    enonce: "Mesure le fil de cuivre puis la feuille de papier, d'abord en serrant à la main, puis au cliquet, avec le zéro corrigé. Calcule pour chaque objet l'écart entre les deux serrages et exprime-le en pourcentage de la mesure. Sur quel objet l'erreur relative est-elle la plus forte, et pourquoi ?",
    steps: [
      step("Corrige le zéro", "Réglage « Défaut de zéro ».", ["zero", 1]),
      step("Fil de cuivre", "Réglage « Pièce à mesurer ».", ["piece", 0], ["piece", 0, 0]),
      step("Serrage à la main : relève", "Réglage « Serrage ».", ["cliquet", 0]),
      step("Serrage au cliquet : relève", "", ["cliquet", 1]),
      step("Feuille de papier : mêmes deux mesures", "", ["piece", 1]),
      step("Calcule les écarts relatifs et conclus", ""),
    ],
    criteres: ["Quatre mesures relevées", "Écarts relatifs calculés", "Objet le plus sensible identifié", "Explication physique"],
    solution: { piece: 0, zero: 1 },
    corrige: () =>
      [0, 1].map((p) => {
        const a = M({ piece: p, zero: 1, cliquet: 0 }), b = M({ piece: p, zero: 1, cliquet: 1 });
        return { label: p === 0 ? "Fil de cuivre" : "Feuille de papier", value: `à la main ${mm(a.shown)}, au cliquet ${mm(b.shown)}, écart ${sg(a.shown - b.shown)} mm (${nb(((a.shown - b.shown) / b.shown) * 100, 2)} %)` };
      }),
  },
];

/* ------------------------------------------------------------------ balance */
const B = (o: Partial<BalSetup>) => balance({ obj: 1, portes: 1, tare: 0, etal: 0, ...o });
const balances: TP[] = [
  {
    id: "bal-01-cinq-pesees",
    lab: PH, niveau: "L1", duree: 25, equipment: "balance",
    titre: "Peser avec incertitude : cinq pesées et courants d'air",
    objectifs: ["Calculer une moyenne et un écart-type sur des pesées répétées", "Voir l'effet des courants d'air", "Écrire une masse avec son incertitude"],
    enonce: "Pèse la pièce de laiton portes ouvertes, puis portes fermées. Pour chaque cas, relève les cinq pesées successives, leur moyenne, leur écart-type et l'incertitude élargie. Comparez : pourquoi les portes comptent-elles ? Donne la masse de la pièce sous la forme « valeur ± U g ».",
    steps: [
      step("Portes ouvertes : relève les cinq pesées", "Réglage « Pare-brise ».", ["portes", 0]),
      step("Calcule moyenne et écart-type", "Dans un tableur, ou dans ta conclusion."),
      step("Portes fermées : relève les cinq pesées", "", ["portes", 1]),
      step("Compare les écarts-types et conclus", ""),
    ],
    criteres: ["Deux séries de cinq pesées relevées", "Moyennes et écarts-types calculés", "Effet des courants d'air chiffré", "Masse écrite avec incertitude"],
    solution: { portes: 0 },
    corrige: () => [
      { label: "Portes ouvertes", value: `moyenne ${B({ portes: 0 }).series.text}, écart-type ${nb(B({ portes: 0 }).series.s, 2)} g` },
      { label: "Portes fermées", value: `moyenne ${B({ portes: 1 }).series.text}, écart-type ${nb(B({ portes: 1 }).series.s, 2)} g` },
      { label: "Masse de la pièce (référence du modèle)", value: `${nb(BAL_OBJETS[1].g)} g` },
    ],
  },
  {
    id: "bal-02-etalonnage",
    lab: PH, niveau: "L2", duree: 25, equipment: "balance",
    titre: "Contrôler et étalonner une balance avec la masse étalon de 100 g",
    objectifs: ["Distinguer fidélité (dispersion) et justesse (écart systématique)", "Étalonner avec une masse étalon", "Vérifier le résultat de l'étalonnage"],
    enonce: "La balance vient d'être déplacée. Pèse la cale étalon de 100 g : l'affichage est-il celui de la cale ? Calcule l'écart relatif. Étalonne la balance avec la cale, puis repèse : que devient l'écart ? Pourquoi un étalonnage à l'aide d'une seule masse ne suffit-il pas toujours ?",
    steps: [
      step("Pèse la cale étalon de 100 g", "Réglage « Objet à peser ».", ["obj", 0], ["obj", 0, 0]),
      step("Relève l'écart à 100,000 g", "Il est affiché sous la mesure."),
      step("Étalonne la balance", "Réglage « Étalonnage ».", ["etal", 1], ["etal", 1, 1]),
      step("Repèse la cale et compare", ""),
    ],
    criteres: ["Écart avant étalonnage relevé", "Écart relatif calculé", "Écart après étalonnage relevé", "Limites d'un étalonnage à un point discutées"],
    solution: { obj: 0, etal: 1 },
    corrige: () => {
      const a = B({ obj: 0 }), b = B({ obj: 0, etal: 1 });
      return [
        { label: "Avant étalonnage", value: `${nb(a.shown, 5)} g, écart ${sg(a.shown - 100)} g (${nb(((a.shown - 100) / 100) * 100, 2)} %)` },
        { label: "Après étalonnage", value: `${nb(b.shown, 5)} g, écart ${sg(b.shown - 100)} g` },
      ];
    },
  },
  {
    id: "bal-03-masse-volumique-eau",
    lab: PH, niveau: "L2", duree: 35, equipment: "balance",
    titre: "Masse volumique de l'eau : pesée par tare",
    objectifs: ["Utiliser la tare pour lire une masse nette", "Calculer une masse volumique avec son incertitude", "Comparer avec la valeur de référence"],
    enonce: "Étalonne la balance, pèse la fiole vide et fais la tare, puis pèse la fiole contenant 25,00 mL d'eau mesurés à la pipette jaugée (±0,03 mL). La balance affiche directement la masse d'eau. Calcule la masse volumique ρ = m / V et son incertitude (composition des incertitudes relatives). L'eau à 25 °C a une masse volumique de 0,9970 g/mL : ton résultat est-il compatible ?",
    steps: [
      step("Étalonne la balance", "Réglage « Étalonnage ».", ["etal", 1], ["etal", 1, 1]),
      step("Pèse la fiole vide", "Réglage « Objet à peser ».", ["obj", 2]),
      step("Fais la tare avec la fiole vide", "Réglage « Tare ».", ["tare", 1], ["tare", 1, 1]),
      step("Pèse la fiole avec l'eau : relève la masse d'eau", "", ["obj", 3], ["obj", 3, 3]),
      step("Calcule ρ avec son incertitude et compare", ""),
    ],
    criteres: ["Étalonnage et tare réalisés", "Masse d'eau relevée avec incertitude", "Masse volumique calculée avec incertitude", "Comparaison avec la valeur de référence (En)"],
    solution: { etal: 1, tare: 1, obj: 3 },
    corrige: () => {
      const b = B({ obj: 3, tare: 1, etal: 1 });
      const rho = b.shown / 25;
      const ur = Math.hypot(b.U / b.shown, 0.03 / 25);
      return [
        { label: "Masse d'eau affichée", value: `${nb(b.shown, 4)} g ± ${nb(b.U, 2)} g` },
        { label: "Masse volumique ρ = m / 25,00 mL", value: `${nb(rho, 4)} g/mL ± ${nb(rho * ur, 2)} g/mL (U relative ${nb(ur * 100, 2)} %)` },
        { label: "Valeur de référence à 25 °C", value: "0,9970 g/mL" },
      ];
    },
  },
];

/* ------------------------------------------------------------------ thermomètres */
const TH = (o: Partial<ThermoSetup>): ThermoSetup => ({ capt: 2, Tb: 60, agit: 1, imm: 1, ...o });
const thermos: TP[] = [
  {
    id: "thermo-01-temps-de-reponse",
    lab: PH, niveau: "L1", duree: 30, equipment: "thermometres",
    titre: "Temps de réponse de trois capteurs de température",
    objectifs: ["Observer la réponse du premier ordre d'un capteur", "Comparer alcool, thermocouple et Pt100", "Savoir quand on peut lire l'équilibre"],
    enonce: "Le bain est à 60 °C et agité. Plonge successivement chaque capteur et relève sa lecture toutes les 5 secondes (temps du modèle, affiché à l'écran) jusqu'à ce qu'elle se stabilise. Pour chaque capteur, estime le temps nécessaire pour atteindre 95 % de l'écart final. Classe les capteurs du plus rapide au plus lent. Le temps du modèle passe 5 fois plus vite que le temps réel.",
    steps: [
      step("Choisis le thermocouple", "Réglage « Capteur ».", ["capt", 1]),
      step("Plonge le capteur dans le bain", "Bouton « Plonger ».", ["go", 1], ["go", 1, 1]),
      step("Relève la température toutes les 5 s jusqu'à l'équilibre", "Le cahier garde chaque relevé."),
      step("Recommence avec le Pt100, puis avec l'alcool", "Réglage « Capteur » puis « Plonger »."),
      step("Compare les temps de réponse", "Temps pour atteindre 95 % de l'écart."),
    ],
    criteres: ["Courbes de montée relevées pour les trois capteurs", "Temps à 95 % estimés", "Classement des capteurs", "Lien avec la constante de temps"],
    solution: { go: 1 },
    corrige: () =>
      THERMO.map((k, i) => {
        const s = TH({ capt: i });
        return { label: k.name, value: `τ = ${k.tau} s, 95 % de l'écart atteint après ${nb(k.tau * Math.log(20), 3)} s ; à t = τ : ${nb(capteurA(s, k.tau), 4)} °C (bain local ${nb(bainLocal(s), 4)} °C)` };
      }),
  },
  {
    id: "thermo-02-immersion-partielle",
    lab: PH, niveau: "L2", duree: 25, equipment: "thermometres",
    titre: "Immersion partielle : un thermomètre à alcool qui lit trop bas",
    objectifs: ["Identifier l'erreur de colonne émergente", "Chiffrer son effet à l'équilibre", "Choisir la bonne immersion"],
    enonce: "Plonge le thermomètre à alcool dans le bain à 60 °C. Attends l'équilibre (au moins 100 s du modèle) et relève la lecture avec l'immersion correcte, puis avec l'immersion partielle (colonne qui dépasse du bain). Calcule l'écart. Pourquoi la lecture est-elle trop basse ?",
    steps: [
      step("Choisis le thermomètre à alcool", "Réglage « Capteur ».", ["capt", 0], ["capt", 0, 0]),
      step("Plonge-le et attends l'équilibre", "Bouton « Plonger », puis 100 s du modèle au moins."),
      step("Immersion correcte : relève la température", "Réglage « Immersion du capteur ».", ["imm", 1]),
      step("Immersion partielle : relève la température", "", ["imm", 0]),
      step("Calcule l'écart et explique", ""),
    ],
    criteres: ["Deux lectures à l'équilibre relevées", "Écart calculé", "Explication par la colonne émergente"],
    solution: { capt: 0, imm: 0 },
    corrige: () => {
      const s0 = TH({ capt: 0, imm: 0 }), s1 = TH({ capt: 0, imm: 1 });
      const tl = bainLocal(s1);
      return [
        { label: "Immersion correcte (vraie température lue avant bruit)", value: `${nb(lectureVraie(s1, tl), 4)} °C` },
        { label: "Immersion partielle", value: `${nb(lectureVraie(s0, tl), 4)} °C, soit ${sg(lectureVraie(s0, tl) - lectureVraie(s1, tl))} °C` },
      ];
    },
  },
  {
    id: "thermo-03-agitation",
    lab: PH, niveau: "L2", duree: 25, equipment: "thermometres",
    titre: "Bain agité ou non : stratification et dispersion",
    objectifs: ["Savoir qu'un bain non agité n'est pas uniforme", "Observer l'effet sur la dispersion des lectures", "Choisir les conditions d'une mesure fiable"],
    enonce: "Avec le Pt100 dans le bain à 80 °C, attends l'équilibre puis relève dix lectures successives, bain agité puis non agité. Compare les moyennes et les écarts-types. La moyenne reflète-t-elle la température réglée ? Que recommandes-tu pour une mesure de température fiable ?",
    steps: [
      step("Règle le bain à 80 °C", "Réglage « Température du bain ».", ["Tb", 80], ["Tb", 80, 80]),
      step("Plonge le Pt100 et attends l'équilibre", "Bouton « Plonger », 60 s du modèle au moins."),
      step("Bain agité : dix lectures", "Réglage « Agitation du bain ».", ["agit", 1]),
      step("Bain non agité : dix lectures", "", ["agit", 0]),
      step("Moyennes, écarts-types, conclusion", ""),
    ],
    criteres: ["Deux séries de dix lectures", "Moyennes et écarts-types", "Écart à la température réglée expliqué"],
    solution: { Tb: 80, agit: 0 },
    corrige: () => {
      const a = TH({ Tb: 80, agit: 1 }), b = TH({ Tb: 80, agit: 0 });
      return [
        { label: "Température du bain autour du capteur, agité", value: `${nb(bainLocal(a), 4)} °C` },
        { label: "Température du bain autour du capteur, non agité", value: `${nb(bainLocal(b), 4)} °C, soit ${sg(bainLocal(b) - bainLocal(a))} °C` },
        { label: "Bruit de lecture", value: "trois fois plus grand sans agitation" },
      ];
    },
  },
  {
    id: "thermo-04-comparer-les-capteurs",
    lab: PH, niveau: "L3", duree: 35, equipment: "thermometres",
    titre: "Comparer trois capteurs à l'équilibre : compatibilité des résultats",
    objectifs: ["Écrire chaque température avec son incertitude", "Comparer deux résultats par l'écart normalisé En", "Reconnaître le capteur le plus exact"],
    enonce: "Bain agité à 90 °C. Pour chacun des trois capteurs, plonge-le, attends l'équilibre et relève la température avec son incertitude élargie. Calcule l'écart normalisé En entre le thermocouple et le Pt100, puis entre l'alcool et le Pt100 (En = |a − b| / √(Ua² + Ub²)). Les résultats sont-ils compatibles ? Quel capteur choisirais-tu pour une mesure de précision ?",
    steps: [
      step("Règle le bain à 90 °C", "Réglage « Température du bain ».", ["Tb", 90], ["Tb", 90, 90]),
      step("Pt100 : plonge, attends, relève", "Réglage « Capteur », « Plonger » et 60 s du modèle."),
      step("Thermocouple : plonge, attends, relève", "", ["capt", 1]),
      step("Alcool : plonge, attends (au moins 150 s), relève", "", ["capt", 0]),
      step("Calcule les En et conclus", ""),
    ],
    criteres: ["Trois températures avec incertitudes", "Écarts normalisés calculés", "Compatibilité discutée", "Choix du capteur justifié"],
    solution: { Tb: 90 },
    corrige: () => {
      const read = (c: number) => thermoRead(TH({ capt: c, Tb: 90 }), capteurA(TH({ capt: c, Tb: 90 }), 600), 600);
      const rows: Attendu[] = THERMO.map((k, i) => ({ label: k.name, value: read(i).text }));
      return [...rows, { label: "Température du bain réglée", value: "90 °C" }];
    },
  },
];

/* ------------------------------------------------------------------ pH-mètre */
const PHM = (o: Partial<PhSetup>) => ph({ sol: 3, cal: 0, T: 25, atc: 1, rinc: 1, ...o });
const phs: TP[] = [
  {
    id: "ph-01-etalonnage",
    lab: CH, niveau: "L1", duree: 30, equipment: "ph-metre",
    titre: "Étalonner un pH-mètre : sans, à un point, à deux points",
    objectifs: ["Comprendre ce que règlent un et deux points d'étalonnage", "Mesurer un pH avec et sans étalonnage", "Vérifier la pente de l'électrode"],
    enonce: "Mesure le pH du vinaigre dilué : (1) sans étalonnage, (2) après étalonnage à un point (tampon 7), (3) après étalonnage à deux points (tampons 7 et 4). Note aussi la pente de l'électrode en pourcentage de 59,16 mV/pH. Que corrige le premier point ? Le second ? L'électrode est-elle en bon état (pente de 95 à 105 %) ?",
    steps: [
      step("Sans étalonnage : relève le pH du vinaigre", "C'est le réglage d'usine."),
      step("Étalonnage à un point (tampon 7) : relève", "Réglage « Étalonnage de l'appareil ».", ["cal", 1]),
      step("Étalonnage à deux points (7 et 4)", "", ["cal", 2], ["cal", 2, 2]),
      step("Relève pH et pente de l'électrode", "La pente est affichée dans les mesures."),
      step("Conclus sur le rôle de chaque point", ""),
    ],
    criteres: ["Trois mesures relevées", "Rôle du décalage et de la pente expliqué", "Pente de l'électrode jugée", "pH final écrit avec incertitude"],
    solution: { cal: 2 },
    corrige: () => [0, 1, 2].map((c) => ({ label: ["Sans étalonnage", "Un point (7)", "Deux points (7 et 4)"][c], value: `pH ${PHM({ cal: c }).text}, pente ${c === 0 ? "d'usine (100 %)" : `${nb(PHM({ cal: c }).slopePct, 3)} %`}` })).concat([{ label: "pH du vinaigre dilué (référence du modèle)", value: nb(PH_SOLS[3].pH) }]),
  },
  {
    id: "ph-02-intervalle",
    lab: CH, niveau: "L2", duree: 30, equipment: "ph-metre",
    titre: "Choisir ses tampons : l'intervalle d'étalonnage",
    objectifs: ["Savoir que la réponse de l'électrode n'est pas la même en milieu acide et basique", "Encadrer l'échantillon avec les tampons", "Chiffrer l'erreur d'un mauvais choix"],
    enonce: "Mesure l'ammoniaque diluée avec un étalonnage à deux points 7 et 4, puis avec 7 et 10. Calcule les écarts avec la valeur de référence (10,64). Pourquoi un étalonnage 7 et 4 est-il moins juste pour une solution basique ? Que recommandes-tu à un technicien qui mesure du pH basique ?",
    steps: [
      step("Choisis l'ammoniaque diluée", "Réglage « Solution à mesurer ».", ["sol", 5], ["sol", 5, 5]),
      step("Étalonnage 7 et 4 : relève le pH", "Réglage « Étalonnage de l'appareil ».", ["cal", 2]),
      step("Étalonnage 7 et 10 : relève le pH", "", ["cal", 3]),
      step("Calcule les écarts et conclus", ""),
    ],
    criteres: ["Deux mesures relevées", "Écarts à la référence calculés", "Lien avec l'intervalle d'étalonnage", "Recommandation justifiée"],
    solution: { sol: 5, cal: 3 },
    corrige: () => [2, 3].map((c) => ({ label: ["", "", "Tampons 7 et 4", "Tampons 7 et 10"][c], value: `pH ${PHM({ sol: 5, cal: c }).text}, écart ${sg(PHM({ sol: 5, cal: c }).value - PH_SOLS[5].pH)} avec ${nb(PH_SOLS[5].pH)}` })),
  },
  {
    id: "ph-03-temperature",
    lab: CH, niveau: "L3", duree: 35, equipment: "ph-metre",
    titre: "Température et compensation automatique",
    objectifs: ["Relier pente de l'électrode et température (loi de Nernst)", "Mesurer l'effet d'une température élevée", "Justifier la compensation automatique"],
    enonce: "Étalonne l'appareil à 25 °C (tampons 7 et 4), puis mesure le vinaigre dilué à 60 °C, d'abord sans compensation de température, ensuite avec. Calcule les écarts avec le pH de référence. Calcule aussi la pente de Nernst à 60 °C (0,1984 mV·K⁻¹ × T) et compare-la à 59,16 mV/pH. Pourquoi l'erreur grandit-elle quand on s'éloigne de pH 7 ?",
    steps: [
      step("Étalonne à deux points (7 et 4)", "Réglage « Étalonnage de l'appareil ».", ["cal", 2]),
      step("Passe la solution à 60 °C", "Réglage « Température de la solution ».", ["T", 60], ["T", 60, 60]),
      step("Sans compensation : relève le pH", "Réglage « Compensation de température ».", ["atc", 0]),
      step("Avec compensation : relève le pH", "", ["atc", 1]),
      step("Calcule les écarts et la pente à 60 °C", ""),
    ],
    criteres: ["Deux mesures à 60 °C relevées", "Écarts calculés", "Pente de Nernst à 60 °C calculée", "Explication du lien avec l'écart au pH 7"],
    solution: { cal: 2, T: 60 },
    corrige: () => [
      { label: "Sans compensation à 60 °C", value: `pH ${PHM({ cal: 2, T: 60, atc: 0 }).text}, écart ${sg(PHM({ cal: 2, T: 60, atc: 0 }).value - PH_SOLS[3].pH)}` },
      { label: "Avec compensation à 60 °C", value: `pH ${PHM({ cal: 2, T: 60, atc: 1 }).text}, écart ${sg(PHM({ cal: 2, T: 60, atc: 1 }).value - PH_SOLS[3].pH)}` },
      { label: "Pente de Nernst à 60 °C", value: `${nb(0.1984 * 333.15, 4)} mV/pH (59,16 mV/pH à 25 °C)` },
      { label: "Décalage de l'étalonnage 7 et 4", value: `${nb(phCalibration(2).offset, 3)} mV` },
    ],
  },
];

/* ------------------------------------------------------------------ conductimètre */
const CD = (o: Partial<CondSetup>) => conductivite({ sol: 3, T: 25, comp: 0, cell: 0, ...o });
const conds: TP[] = [
  {
    id: "cond-01-etalonner-la-cellule",
    lab: CH, niveau: "L1", duree: 25, equipment: "conductimetre",
    titre: "Étalonner la cellule de conductivité",
    objectifs: ["Comprendre la constante de cellule", "Étalonner avec une solution de KCl connue", "Chiffrer l'erreur d'une cellule non étalonnée"],
    enonce: "La solution étalon de KCl à 0,010 mol/L a une conductivité de 1 413 µS/cm à 25 °C. Mesure-la avec la cellule non étalonnée (constante annoncée 1,00 cm⁻¹) : calcule l'écart relatif. Étalonne la cellule, remesure. Déduis la constante réelle de la cellule : K = κ_étalon / G, avec G = κ_lue / 1,00.",
    steps: [
      step("Mesure l'étalon avec la cellule non étalonnée", "La solution étalon est déjà en place."),
      step("Calcule l'écart relatif avec 1 413 µS/cm", ""),
      step("Étalonne la cellule dans l'étalon", "Réglage « Étalonnage de la cellule ».", ["cell", 1], ["cell", 1, 1]),
      step("Remesure l'étalon", "La lecture doit retrouver 1 413 µS/cm."),
    ],
    criteres: ["Lecture avant étalonnage relevée", "Écart relatif calculé", "Constante de cellule déduite", "Lecture après étalonnage commentée"],
    solution: { cell: 1 },
    corrige: () => {
      const a = CD({}), b = CD({ cell: 1 });
      return [
        { label: "Avant étalonnage", value: `${a.text}, écart ${nb(((a.value - 1414.2) / 1414.2) * 100, 3)} % avec 1 414 µS/cm (étalon et fond d'eau)` },
        { label: "Après étalonnage", value: b.text },
        { label: "Constante réelle de la cellule", value: `${nb(K_CELL, 3)} cm⁻¹ (annoncée 1,00)` },
      ];
    },
  },
  {
    id: "cond-02-temperature",
    lab: CH, niveau: "L2", duree: 25, equipment: "conductimetre",
    titre: "La conductivité dépend de la température (+2 %/°C)",
    objectifs: ["Mesurer l'effet de la température", "Ramener une mesure à 25 °C", "Comprendre la limite de la compensation"],
    enonce: "Cellule étalonnée. Mesure la solution de KCl à 0,010 mol/L à 25 °C, puis à 35 °C sans compensation : calcule l'augmentation relative et le coefficient de température α. Active la compensation à 25 °C : la valeur redevient-elle exactement celle de 25 °C ? Pourquoi un petit écart subsiste-t-il ?",
    steps: [
      step("Étalonne la cellule", "Réglage « Étalonnage de la cellule ».", ["cell", 1]),
      step("25 °C : relève la conductivité", ""),
      step("Passe à 35 °C sans compensation : relève", "Réglage « Température de la solution ».", ["T", 35], ["T", 35, 35]),
      step("Active la compensation : relève", "Réglage « Compensation de température ».", ["comp", 1]),
      step("Calcule α et l'écart résiduel", ""),
    ],
    criteres: ["Trois mesures relevées", "Coefficient α calculé", "Compensation évaluée", "Écart résiduel expliqué"],
    solution: { cell: 1, T: 35, comp: 1 },
    corrige: () => {
      const a = CD({ cell: 1 }), b = CD({ cell: 1, T: 35 }), c = CD({ cell: 1, T: 35, comp: 1 });
      return [
        { label: "25 °C", value: a.text },
        { label: "35 °C sans compensation", value: `${b.text}, coefficient ${nb(((b.value / a.value - 1) / 10) * 100, 3)} %/°C` },
        { label: "35 °C compensée à 25 °C", value: `${c.text} : le coefficient supposé par l'appareil (2,00 %/°C) diffère un peu de celui du KCl (${nb(ALPHA_TRUE * 100, 3)} %/°C)` },
      ];
    },
  },
  {
    id: "cond-03-courbe-inconnue",
    lab: CH, niveau: "L2", duree: 40, equipment: "conductimetre",
    titre: "Conductivité en fonction de la concentration : solution inconnue",
    objectifs: ["Tracer κ(c) pour des solutions de KCl", "Observer que κ n'est pas proportionnelle à c", "Déterminer une concentration inconnue par interpolation"],
    enonce: "Cellule étalonnée, mesures ramenées à 25 °C. Mesure les solutions de KCl de 0,001 à 0,100 mol/L, trace κ en fonction de c et observe la courbe : la conductivité molaire κ/c diminue-t-elle quand c augmente ? Mesure enfin la solution inconnue et déduis sa concentration par lecture sur la courbe ou interpolation, avec une incertitude.",
    steps: [
      step("Étalonne la cellule", "Réglage « Étalonnage de la cellule ».", ["cell", 1], ["cell", 1, 1]),
      step("Ramène les mesures à 25 °C", "Réglage « Compensation de température ».", ["comp", 1], ["comp", 1, 1]),
      step("Mesure les cinq solutions de KCl", "Réglage « Solution à mesurer » : 0,001 ; 0,005 ; 0,010 ; 0,050 ; 0,100 mol/L."),
      step("Trace κ en fonction de c, calcule κ/c", "Exporte le cahier en CSV."),
      step("Mesure la solution inconnue et déduis c", "Dernière option de la liste.", ["sol", 6]),
    ],
    criteres: ["Cinq solutions mesurées", "Courbe tracée et commentée", "Conductivité molaire κ/c calculée", "Concentration inconnue déduite avec incertitude"],
    solution: { cell: 1, comp: 1, sol: 6 },
    corrige: () => [
      ...COND_SOLS.filter((x) => x.c > 0 && x.c !== 0.0273).map((x) => ({ label: x.name, value: CD({ cell: 1, comp: 1, sol: COND_SOLS.indexOf(x) }).text })),
      { label: "Solution inconnue", value: `${CD({ cell: 1, comp: 1, sol: 6 }).text} : concentration de ${nb(COND_SOLS[6].c, 3)} mol/L (référence du modèle)` },
    ],
  },
];

export const MESURES: TP[] = [...pieds, ...micros, ...balances, ...thermos, ...phs, ...conds];
