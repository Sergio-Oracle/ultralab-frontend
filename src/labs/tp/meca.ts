import { combine, linearFit } from "../sim/metrology";
import {
  BALLS, DELAI_AIMANT, DISQUE, G_LOC, I0, M_CROCHET, M_MASSELOTTE, SPRINGS, TORS_FILS, TORS_R, G_ACIER,
  amplitudeApres, chronoChute, constanteTorsion, dFilLu, hVraie, lectureRegle, periodeTorsion, resDyn, tChute,
  type ChuteSetup, type ResSetup, type TorsSetup,
} from "../sim/meca";
import { nb, step, type Attendu, type TP } from "./types";

const PH = "physique";
const sg = (x: number, d = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${nb(Math.abs(x), d)}`;
const G_TAB = 9.81;

/* ------------------------------------------------------------------ ressort */
const R = (o: Partial<ResSetup>): ResSetup => ({ ressort: 1, m: 100, amort: 0, ...o });
const ressorts: TP[] = [
  {
    id: "res-01-loi-de-hooke",
    lab: PH, niveau: "L1", duree: 45, equipment: "ressort",
    titre: "Loi de Hooke : raideur d'un ressort par la méthode statique",
    objectifs: ["Mesurer un allongement par différence de lectures", "Tracer F = f(x) et en tirer la raideur", "Écrire k avec son incertitude"],
    enonce: "Avec le ressort n° 1 (souple), accroche des masses de 40, 80, 120, 160 et 200 g et lis chaque fois la position du crochet sur la règle. Le zéro de la règle n'est pas au bout du ressort : calcule l'allongement par différence avec la lecture à vide (crochet seul). Trace la force F = m·g (avec g = 9,81 m/s² et la masse du crochet de 10 g comprise dans la lecture à vide) en fonction de l'allongement, ajuste une droite et déduis la raideur k. Que représente l'ordonnée à l'origine ?",
    steps: [
      step("Choisis le ressort n° 1 (souple)", "Réglage « Ressort ».", ["ressort", 0], ["ressort", 0, 0]),
      step("Relève la lecture avec le crochet seul", "Elle est donnée par l'instrument : « crochet seul »."),
      step("Accroche 40 g, puis 80, 120, 160 et 200 g et lis la règle", "Réglage « Masse accrochée »; une lecture par masse.", ["m", 40]),
      step("Calcule les allongements et les forces", "x = lecture − lecture à vide, en mètres ; F = m·g."),
      step("Ajuste la droite et déduis k", "k est la pente de F en fonction de x."),
    ],
    criteres: ["Lecture à vide relevée", "Cinq allongements calculés par différence", "Droite ajustée et k déduit", "Incertitude sur k estimée"],
    solution: { ressort: 0, m: 200 },
    corrige: () => {
      const v = lectureRegle(R({ ressort: 0, m: 0 }));
      const ms = [40, 80, 120, 160, 200];
      const x = ms.map((m) => (lectureRegle(R({ ressort: 0, m })) - v) / 100);
      const F = ms.map((m) => (m / 1000) * G_TAB);
      const f = linearFit(x, F);
      const rows: Attendu[] = ms.map((m, i) => ({ label: `${m} g`, value: `lecture ${nb(lectureRegle(R({ ressort: 0, m })), 4)} cm, allongement ${nb(x[i] * 100, 3)} cm` }));
      rows.push({ label: "Droite F = k·x + b", value: `k = ${nb(f.slope, 3)} N/m, b = ${sg(f.intercept, 2)} N` }, { label: "Raideur réelle du modèle", value: `${nb(SPRINGS[0].k, 3)} N/m` }, { label: "Ordonnée à l'origine", value: "proche de 0 : le poids du crochet est déjà compris dans la lecture à vide" });
      return rows;
    },
  },
  {
    id: "res-02-periode-et-masse",
    lab: PH, niveau: "L2", duree: 60, equipment: "ressort",
    titre: "Oscillateur masse-ressort : T² en fonction de la masse",
    objectifs: ["Chronométrer dix oscillations et estimer la dispersion", "Vérifier T² = 4π²(m + m₀)/k", "Interpréter l'ordonnée à l'origine (masse du ressort)"],
    enonce: "Passe en mode dynamique avec le ressort n° 2. Pour des masses de 50, 100, 150, 200, 250 et 300 g, écarte le ressort de 4 cm, lâche-le et chronomètre dix oscillations (deux lâchers par masse). Calcule la période T de chaque masse, trace T² en fonction de m et ajuste une droite. La pente est 4π²/k : déduis k. L'ordonnée à l'origine n'est pas nulle : à quelle masse correspond-elle ?",
    steps: [
      step("Passe en mode dynamique", "Réglage « Mode ».", ["mode", 1], ["mode", 1, 1]),
      step("Mesure dix oscillations pour 50 g", "Bouton « Lâcher » ; note le temps affiché.", ["m", 50]),
      step("Même chose pour 100, 150, 200, 250 et 300 g", "Réglage « Masse accrochée »."),
      step("Calcule T et T² pour chaque masse", "T = durée / 10."),
      step("Ajuste T² = a·m + b et déduis k et la masse b/a", "k = 4π²/a ; b/a est la masse ajoutée à m."),
    ],
    criteres: ["Six masses mesurées", "T² tracé en fonction de m", "k déduit avec incertitude", "Ordonnée à l'origine interprétée"],
    solution: { mode: 1, m: 200 },
    corrige: () => {
      const ms = [50, 100, 150, 200, 250, 300];
      const x = ms.map((m) => m / 1000), T2 = ms.map((m) => resDyn(R({ m })).T ** 2);
      const f = linearFit(x, T2);
      const rows: Attendu[] = ms.map((m, i) => ({ label: `${m} g`, value: `dix oscillations ${nb(10 * Math.sqrt(T2[i]), 4)} s (valeur moyenne attendue), T² = ${nb(T2[i], 4)} s²` }));
      rows.push(
        { label: "Droite T² = a·m + b", value: `a = ${nb(f.slope, 4)} s²/kg, b = ${nb(f.intercept, 3)} s²` },
        { label: "Raideur dynamique k = 4π²/a", value: `${nb((4 * Math.PI ** 2) / f.slope, 3)} N/m (réelle ${nb(SPRINGS[1].k, 3)} N/m)` },
        { label: "Masse ajoutée b/a", value: `${nb((f.intercept / f.slope) * 1000, 3)} g (crochet ${nb(M_CROCHET * 1000, 3)} g + tiers de la masse du ressort ${nb((SPRINGS[1].ms / 3) * 1000, 3)} g)` },
      );
      return rows;
    },
  },
  {
    id: "res-03-limite-elastique",
    lab: PH, niveau: "L2", duree: 30, equipment: "ressort",
    titre: "Limite élastique : quand la loi de Hooke cesse d'être vraie",
    objectifs: ["Repérer l'écart à la linéarité", "Comparer la raideur apparente dans deux domaines", "Savoir pourquoi on ne dépasse pas la limite élastique"],
    enonce: "Avec le ressort souple n° 1, mesure la position du crochet pour des masses de 0 à 500 g par pas de 100 g. Calcule l'allongement pour chaque masse, puis la raideur apparente k = m·g/x entre 0 et 200 g d'une part, entre 300 et 500 g d'autre part. Où commence l'écart ? Que se passe-t-il physiquement dans le ressort ?",
    steps: [
      step("Choisis le ressort n° 1 (souple)", "Réglage « Ressort ».", ["ressort", 0], ["ressort", 0, 0]),
      step("Mesure de 0 à 200 g par pas de 100 g", "Lecture de la règle pour chaque masse.", ["m", 0]),
      step("Mesure 300, 400 et 500 g", "Le ressort s'allonge de plus en plus."),
      step("Calcule la raideur apparente dans chaque domaine", "k = m·g/x, avec x par différence."),
      step("Conclus sur la limite élastique", "Quelle masse maximale conseilles-tu ?"),
    ],
    criteres: ["Six lectures relevées", "Raideurs apparentes calculées", "Début de l'écart repéré", "Limite de charge conseillée"],
    solution: { ressort: 0, m: 500 },
    corrige: () => {
      const v = lectureRegle(R({ ressort: 0, m: 0 }));
      const x = (m: number) => (lectureRegle(R({ ressort: 0, m })) - v) / 100;
      const k = (m: number) => ((m / 1000) * G_TAB) / x(m);
      const rows: Attendu[] = [0, 100, 200, 300, 400, 500].map((m) => ({ label: `${m} g`, value: `allongement ${nb(x(m) * 100, 3)} cm${m ? `, k apparente ${nb(k(m), 3)} N/m` : ""}` }));
      rows.push({ label: "Conclusion", value: `au-delà d'environ 30 cm d'allongement le ressort est déformé : sa raideur locale chute d'environ 25 % et la raideur apparente de 8 % à 500 g (réelle ${nb(SPRINGS[0].k, 3)} N/m)` });
      return rows;
    },
  },
  {
    id: "res-04-amortissement",
    lab: PH, niveau: "L3", duree: 45, equipment: "ressort",
    titre: "Oscillations amorties : décrément logarithmique",
    objectifs: ["Mesurer la décroissance de l'amplitude", "Calculer le décrément logarithmique et le taux d'amortissement", "Comparer l'air et un amortisseur à huile"],
    enonce: "Avec le ressort n° 2 et 100 g, en mode dynamique, lis l'amplitude après 0, 5, 10 et 20 oscillations (la règle est graduée au millimètre), d'abord dans l'air puis avec le godet d'huile. Calcule le décrément logarithmique δ = ln(Aₙ₋₅/Aₙ)/5 sur chaque intervalle de cinq oscillations, puis le taux d'amortissement ζ = δ/√(4π² + δ²). Dans quel cas la mesure est-elle la moins précise ? Pourquoi ?",
    steps: [
      step("Passe en mode dynamique", "Réglage « Mode ».", ["mode", 1], ["mode", 1, 1]),
      step("Dans l'air : relève les amplitudes après 0, 5, 10 et 20 oscillations", "Données affichées par l'instrument."),
      step("Avec le godet d'huile", "Réglage « Amortissement ».", ["amort", 1], ["amort", 1, 1]),
      step("Relève les mêmes amplitudes", "Elles diminuent beaucoup plus vite."),
      step("Calcule δ et ζ dans les deux cas", "Compare à la précision de lecture de la règle (1 mm)."),
    ],
    criteres: ["Amplitudes relevées dans les deux cas", "δ calculé", "ζ déduit", "Précision comparée"],
    solution: { mode: 1, amort: 1 },
    corrige: () => {
      const rows: Attendu[] = [];
      for (const amort of [0, 1]) {
        const s = R({ amort });
        const A = [0, 5, 10, 20].map((n) => amplitudeApres(s, n));
        const d = resDyn(s);
        const delta = Math.log(A[0] / A[1]) / 5;
        rows.push({ label: amort ? "Avec godet d'huile" : "Dans l'air", value: `amplitudes ${A.map((a) => nb(a, 3)).join(" ; ")} cm, δ(0→5) = ${nb(delta, 3)}, ζ réel = ${nb(d.zeta, 3)}` });
      }
      return rows;
    },
  },
];

/* ------------------------------------------------------------------ chute libre */
const C = (o: Partial<ChuteSetup>): ChuteSetup => ({ bille: 0, h: 80, ...o });
const gMesure = (h: number, t: number) => (2 * h) / (t * t);
const chutes: TP[] = [
  {
    id: "chute-01-valeur-de-g",
    lab: PH, niveau: "L1", duree: 40, equipment: "chute-libre",
    titre: "Mesurer g avec une bille d'acier : erreurs systématiques",
    objectifs: ["Estimer la dispersion de cinq mesures du compteur", "Calculer g avec ses corrections", "Identifier deux erreurs systématiques (diamètre de la bille, retard de l'aimant)"],
    enonce: "Lâche cinq fois la bille d'acier de 16 mm à la hauteur lue de 80 cm. Calcule la durée moyenne et l'incertitude. Calcule g de trois façons : (1) g = 2h/t² avec h = 80 cm tel quel ; (2) en corrigeant h par le diamètre de la bille (le bas de la bille coupe le faisceau, mais elle part de la hauteur de l'aimant) ; (3) en corrigeant aussi la durée du retard de l'aimant, de 8 ms (donnée du fabricant). Compare à g local de 9,783 m/s². Quelle correction pèse le plus ?",
    steps: [
      step("Choisis la bille d'acier et 80 cm", "Réglages « Bille » et « Hauteur lue ».", ["bille", 0]),
      step("Lâche cinq fois et note les durées", "Bouton « Lâcher ».", ["h", 80]),
      step("Calcule la durée moyenne et l'incertitude de la moyenne", "Écart-type divisé par √5."),
      step("Calcule g sans correction puis avec correction du diamètre", "h vrai = 80 cm − 1,6 cm."),
      step("Corrige aussi le retard de l'aimant et compare à 9,783 m/s²", "t vrai = t affiché − 8 ms."),
    ],
    criteres: ["Cinq durées relevées et dispersion estimée", "g calculé sans correction", "g corrigé du diamètre puis du retard", "Corrections classées"],
    solution: { bille: 0, h: 80 },
    corrige: () => {
      const s = C({});
      const t = chronoChute(s, 1);
      return [
        { label: "Durée affichée (premier lâcher)", value: `${nb(t, 5)} s` },
        { label: "(1) g = 2h/t² sans correction", value: `${nb(gMesure(0.8, t), 4)} m/s²` },
        { label: "(2) avec h − diamètre", value: `${nb(gMesure(hVraie(s), t), 4)} m/s²` },
        { label: "(3) avec aussi t − 8 ms", value: `${nb(gMesure(hVraie(s), t - DELAI_AIMANT), 4)} m/s² (g local du modèle : ${nb(G_LOC, 4)} m/s²)` },
      ];
    },
  },
  {
    id: "chute-02-regression-h-t2",
    lab: PH, niveau: "L2", duree: 50, equipment: "chute-libre",
    titre: "Chute libre : régression de h en fonction de t²",
    objectifs: ["Mesurer pour plusieurs hauteurs", "Ajuster h = ½g·t² + h₀", "Interpréter l'ordonnée à l'origine sans conclure trop vite"],
    enonce: "Mesure la durée de chute de la bille d'acier à 40, 60, 80, 100 et 120 cm de hauteur lue (un lâcher chacune). Trace la hauteur lue en fonction de t² et ajuste une droite. La pente vaut ½g ; l'ordonnée à l'origine devrait être nulle. L'est-elle ? Que vaut-elle ? Peut-on en conclure que g est juste ? Calcule g et compare à 9,783 m/s².",
    steps: [
      step("Mesure à 40 cm", "Réglage « Hauteur lue » puis « Lâcher ».", ["h", 40]),
      step("Mesure à 60, 80, 100 et 120 cm", "Une durée par hauteur."),
      step("Trace h en fonction de t²", "En ordonnée la hauteur lue sur la règle."),
      step("Ajuste une droite : pente et ordonnée", "g = 2 × pente."),
      step("Interprète l'ordonnée à l'origine", "Pense au diamètre de la bille et au retard de l'aimant : leurs effets se compensent-ils ?"),
    ],
    criteres: ["Cinq hauteurs mesurées", "Régression h = f(t²)", "g déduit", "Ordonnée à l'origine interprétée"],
    solution: { h: 120 },
    corrige: () => {
      const hs = [40, 60, 80, 100, 120];
      const t2 = hs.map((h) => chronoChute(C({ h }), 1) ** 2);
      const f = linearFit(t2, hs.map((h) => h / 100));
      return [
        ...hs.map((h, i): Attendu => ({ label: `${h} cm`, value: `t = ${nb(Math.sqrt(t2[i]), 5)} s` })),
        { label: "Droite h = a·t² + b", value: `a = ${nb(f.slope, 4)} m/s², b = ${sg(f.intercept * 100, 2)} cm` },
        { label: "g = 2a", value: `${nb(2 * f.slope, 4)} m/s² (g local du modèle ${nb(G_LOC, 4)} m/s²)` },
        { label: "Interprétation", value: "l'ordonnée est presque zéro, mais par compensation fortuite : le diamètre de la bille ajoute +1,6 cm, le retard de l'aimant retire environ autant ; g reste pourtant environ 2 % trop faible. Une ordonnée proche de zéro ne prouve pas l'absence d'erreur systématique (TP suivant)" },
      ];
    },
  },
  {
    id: "chute-03-retard-de-l-aimant",
    lab: PH, niveau: "L3", duree: 50, equipment: "chute-libre",
    titre: "Mesurer le retard de l'électro-aimant",
    objectifs: ["Linéariser t en fonction de √h", "Déduire g et le retard à partir de la pente et de l'ordonnée", "Séparer deux erreurs systématiques"],
    enonce: "La durée affichée est t = t_chute + δ, où δ est le retard de l'électro-aimant. Avec la bille d'acier, mesure t pour cinq hauteurs lues (40, 60, 80, 100, 120 cm). Corrige chaque hauteur du diamètre de la bille et trace t en fonction de √h. D'après h = ½g(t − δ)², cette courbe est une droite de pente √(2/g) et d'ordonnée à l'origine δ. Déduis g et δ, avec leurs incertitudes, et compare au retard de 8 ms de la fiche.",
    steps: [
      step("Mesure les cinq durées", "Hauteurs lues de 40 à 120 cm, un lâcher chacune.", ["h", 40]),
      step("Corrige les hauteurs du diamètre de la bille", "h vrai = h lu − 1,6 cm."),
      step("Trace t en fonction de √h vrai", "h en mètres."),
      step("Ajuste une droite : pente et ordonnée", "pente = √(2/g), ordonnée = δ."),
      step("Déduis g et δ et compare à la fiche", "δ doit être proche de 8 ms."),
    ],
    criteres: ["Cinq durées relevées", "Hauteurs corrigées du diamètre", "g et δ déduits avec incertitudes", "δ comparé à la fiche"],
    solution: { h: 120 },
    corrige: () => {
      const hs = [40, 60, 80, 100, 120];
      const x = hs.map((h) => Math.sqrt(hVraie(C({ h })))), y = hs.map((h) => chronoChute(C({ h }), 1));
      const f = linearFit(x, y);
      return [
        { label: "Droite t = a·√h + δ", value: `a = ${nb(f.slope, 5)} s/√m, δ = ${nb(f.intercept * 1000, 3)} ms` },
        { label: "g = 2/a²", value: `${nb(2 / f.slope ** 2, 4)} m/s² (g local du modèle ${nb(G_LOC, 4)} m/s²)` },
        { label: "Retard de l'aimant du modèle", value: `${nb(DELAI_AIMANT * 1000, 3)} ms` },
      ];
    },
  },
  {
    id: "chute-04-resistance-de-l-air",
    lab: PH, niveau: "L2", duree: 45, equipment: "chute-libre",
    titre: "Résistance de l'air : trois balles, trois valeurs de g",
    objectifs: ["Voir l'effet de la traînée sur une balle légère", "Calculer un g apparent corrigé des erreurs systématiques", "Relier l'écart à la masse et à la surface"],
    enonce: "À 120 cm de hauteur lue, lâche la bille d'acier, la balle de tennis de table et la balle de mousse (un lâcher chacune). Pour chaque balle, corrige la hauteur du diamètre (en fonction de la balle) et la durée du retard de 8 ms, puis calcule g apparent. Compare à g local (9,783 m/s²) : l'écart relatif dépend de quoi ? Pourquoi la balle de mousse est-elle la plus touchée ?",
    steps: [
      step("Bille d'acier à 120 cm : durée et g corrigé", "Réglages « Bille » et « Hauteur lue ».", ["h", 120]),
      step("Balle de tennis de table : durée et g corrigé", "Réglage « Bille ».", ["bille", 1]),
      step("Balle de mousse : durée et g corrigé", "Réglage « Bille ».", ["bille", 2]),
      step("Compare l'écart relatif de g pour chaque balle", "Calcule (g apparent − 9,783)/9,783."),
      step("Explique l'écart", "Rapport de la surface frontale à la masse."),
    ],
    criteres: ["Trois balles mesurées", "g apparent corrigé de h et de δ", "Écarts relatifs comparés", "Traînée interprétée"],
    solution: { h: 120, bille: 2 },
    corrige: () =>
      [0, 1, 2].map((bille): Attendu => {
        const s = C({ bille, h: 120 });
        const t = chronoChute(s, 1) - DELAI_AIMANT;
        const g = gMesure(hVraie(s), t);
        return { label: BALLS[bille].name, value: `t = ${nb(t, 4)} s, g apparent ${nb(g, 4)} m/s² (écart ${sg(((g - G_LOC) / G_LOC) * 100, 2)} %), vitesse limite attendue ${nb(Math.sqrt(1 / (0.5 * 1.2 * 0.47 * BALLS[bille].A / (BALLS[bille].m / 1000)) * G_LOC), 2)} m/s` };
      }).concat([{ label: "Durée sans air pour la balle de mousse", value: `${nb(Math.sqrt((2 * hVraie(C({ bille: 2, h: 120 }))) / G_LOC), 4)} s (contre ${nb(tChute(2, hVraie(C({ bille: 2, h: 120 }))), 4)} s avec l'air)` }]),
  },
];

/* ------------------------------------------------------------------ pendule de torsion */
const Tt = (o: Partial<TorsSetup>): TorsSetup => ({ fil: 0, L: 40, charge: 0, ...o });
const torsions: TP[] = [
  {
    id: "tors-01-constante-de-torsion",
    lab: PH, niveau: "L2", duree: 45, equipment: "pendule-torsion",
    titre: "Constante de torsion d'un fil par la période du pendule",
    objectifs: ["Calculer le moment d'inertie d'un disque", "Déduire C = 4π²I/T²", "Estimer l'incertitude de C"],
    enonce: "Avec le fil de 0,50 mm à 40 cm, le disque seul, chronomètre dix oscillations (cinq lâchers). Calcule la période moyenne et son incertitude. Le moment d'inertie du disque d'acier est I = ½MR² : prends M et le diamètre dans la fiche de l'instrument. Déduis la constante de torsion C = 4π²I/T² avec son incertitude. Quelle est la contribution dominante à l'incertitude ?",
    steps: [
      step("Fil de 0,50 mm, 40 cm, disque seul", "Réglages « Fil », « Longueur du fil » et « Charge ».", ["L", 40]),
      step("Chronomètre dix oscillations cinq fois", "Bouton « Lâcher »."),
      step("Calcule T moyenne et son incertitude", "T = durée / 10."),
      step("Calcule I = ½MR²", "M et le diamètre sont dans l'instrument."),
      step("Déduis C et son incertitude", "C = 4π²I/T²."),
    ],
    criteres: ["Cinq durées relevées", "T moyenne et incertitude", "I calculé", "C avec incertitude"],
    solution: { L: 40 },
    corrige: () => {
      const s = Tt({});
      const T = periodeTorsion(s);
      return [
        { label: "Période attendue (moyenne)", value: `${nb(T, 4)} s, soit ${nb(10 * T, 4)} s pour dix oscillations (le chronomètre fluctue de ± 0,1 s)` },
        { label: "Moment d'inertie du disque", value: `${nb(I0 * 1e4, 4)} × 10⁻⁴ kg·m²` },
        { label: "C = 4π²I/T²", value: `${nb((4 * Math.PI ** 2 * I0) / T ** 2 * 1e3, 4)} × 10⁻³ N·m/rad` },
        { label: "Constante réelle du modèle", value: `${nb(constanteTorsion(s) * 1e3, 4)} × 10⁻³ N·m/rad` },
      ];
    },
  },
  {
    id: "tors-02-longueur-du-fil",
    lab: PH, niveau: "L2", duree: 45, equipment: "pendule-torsion",
    titre: "Influence de la longueur du fil : T² proportionnel à L",
    objectifs: ["Montrer que C est inversement proportionnel à L", "Vérifier T² ∝ L", "Déduire la constante de torsion à chaque longueur"],
    enonce: "Avec le fil de 0,50 mm et le disque seul, mesure dix oscillations pour des longueurs de fil de 20, 40, 60 et 80 cm (deux lâchers chacune). Trace T² en fonction de L, ajuste une droite : passe-t-elle par l'origine ? Déduis, à partir de la pente, la constante de torsion par unité de longueur C·L.",
    steps: [
      step("Longueur 20 cm : mesure", "Réglage « Longueur du fil ».", ["L", 20]),
      step("Longueurs 40, 60 et 80 cm : mesures", ""),
      step("Calcule T² pour chaque longueur", "T = durée / 10."),
      step("Ajuste T² = a·L + b", "La droite doit passer par l'origine."),
      step("Déduis C·L = 4π²I/a", "En N·m²/rad."),
    ],
    criteres: ["Quatre longueurs mesurées", "T² tracé en fonction de L", "Passage par l'origine discuté", "C·L déduit"],
    solution: { L: 80 },
    corrige: () => {
      const Ls = [20, 40, 60, 80];
      const x = Ls.map((L) => L / 100), y = Ls.map((L) => periodeTorsion(Tt({ L })) ** 2);
      const f = linearFit(x, y);
      return [
        ...Ls.map((L, i): Attendu => ({ label: `${L} cm`, value: `dix oscillations ${nb(10 * Math.sqrt(y[i]), 4)} s, T² = ${nb(y[i], 4)} s²` })),
        { label: "Droite T² = a·L + b", value: `a = ${nb(f.slope, 4)} s²/m, b = ${sg(f.intercept, 2)} s²` },
        { label: "C·L = 4π²I/a", value: `${nb(((4 * Math.PI ** 2 * I0) / f.slope) * 1e3, 4)} × 10⁻³ N·m²/rad` },
      ];
    },
  },
  {
    id: "tors-03-module-de-cisaillement",
    lab: PH, niveau: "L3", duree: 60, equipment: "pendule-torsion",
    titre: "Module de cisaillement de l'acier et budget d'incertitude",
    objectifs: ["Déduire G = 32·C·L / (π·d⁴)", "Comparer deux fils de diamètres différents", "Montrer que le diamètre domine l'incertitude"],
    enonce: "Pour chacun des deux fils (0,50 mm et 0,80 mm) à 40 cm de longueur, avec le disque seul, mesure dix oscillations, calcule C = 4π²I/T² puis G = 32·C·L/(π·d⁴), le diamètre étant lu au micromètre sur l'instrument. Calcule l'incertitude-type composée de G à partir de celles de T, de I, de L et de d (celle de d compte 4 fois en valeur relative). Compare avec la valeur de table de l'acier (environ 79 GPa). Les deux fils donnent-ils des résultats compatibles ?",
    steps: [
      step("Fil de 0,50 mm : dix oscillations, C et G", "Réglage « Fil ».", ["fil", 0]),
      step("Fil de 0,80 mm : dix oscillations, C et G", "Réglage « Fil ».", ["fil", 1]),
      step("Estime l'incertitude de G pour chaque fil", "u(G)/G = √[(2u(T)/T)² + (u(I)/I)² + (u(L)/L)² + (4u(d)/d)²]."),
      step("Compare les deux valeurs de G", "Sont-elles compatibles entre elles et avec la table ?"),
    ],
    criteres: ["Deux fils mesurés", "C et G calculés", "Incertitude composée détaillée", "Comparaison à la table et conclusion"],
    solution: { fil: 1 },
    corrige: () =>
      [0, 1].map((fil): Attendu => {
        const s = Tt({ fil });
        const T = periodeTorsion(s), d = dFilLu(fil) * 1e-3;
        const C = (4 * Math.PI ** 2 * I0) / T ** 2;
        const G = (32 * C * 0.4) / (Math.PI * d ** 4);
        const ud = 0.005e-3 / Math.sqrt(3);
        const uG = combine((2 * 0.1 / 10 / T) / Math.sqrt(5), 0.001 / DISQUE.M, 0.002 / 0.4, (4 * ud) / d, (2 * 0.1e-3) / (DISQUE.R * 2));
        return { label: TORS_FILS[fil].name, value: `T = ${nb(T, 4)} s, G = ${nb(G / 1e9, 3)} GPa ± ${nb((uG * G) / 1e9, 2)} GPa (incertitude relative ${nb(uG * 100, 2)} %, dont ${nb(((4 * ud) / d) * 100, 2)} % pour le diamètre) ; valeur du modèle ${nb(G_ACIER / 1e9, 3)} GPa` };
      }),
  },
  {
    id: "tors-04-huygens-steiner",
    lab: PH, niveau: "L3", duree: 50, equipment: "pendule-torsion",
    titre: "Théorème de Huygens-Steiner avec deux masselottes",
    objectifs: ["Mesurer l'effet d'une masse écartée de l'axe", "Vérifier I = I₀ + 2m·r²", "Déduire I₀ et la masse des masselottes"],
    enonce: "Avec le fil de 0,50 mm à 40 cm, mesure dix oscillations pour le disque seul puis avec deux masselottes à 3 cm, puis à 5 cm de l'axe. Calcule T² pour chaque cas et trace T² en fonction de r² (r = 0, 0,03 m, 0,05 m). Ajuste une droite : la pente est 8π²m/C et l'ordonnée à l'origine 4π²I₀/C. Déduis C, I₀ et la masse des masselottes et compare à ½MR² et à la valeur marquée de 50 g.",
    steps: [
      step("Disque seul : dix oscillations", "Réglage « Charge ».", ["charge", 0]),
      step("Masselottes à 3 cm : dix oscillations", "Réglage « Charge ».", ["charge", 1]),
      step("Masselottes à 5 cm : dix oscillations", "Réglage « Charge ».", ["charge", 2]),
      step("Trace T² en fonction de r²", "r en mètres."),
      step("Ajuste une droite et déduis I₀ et m", "pente = 8π²m/C ; ordonnée = 4π²I₀/C."),
    ],
    criteres: ["Trois montages mesurés", "T² tracé en fonction de r²", "I₀ comparé à ½MR²", "Masse des masselottes comparée à 50 g"],
    solution: { charge: 2 },
    corrige: () => {
      const x = TORS_R.map((r) => r * r), y = [0, 1, 2].map((charge) => periodeTorsion(Tt({ charge })) ** 2);
      const f = linearFit(x, y);
      const C = constanteTorsion(Tt({}));
      return [
        ...[0, 1, 2].map((c): Attendu => ({ label: ["Disque seul", "Masselottes à 3 cm", "Masselottes à 5 cm"][c], value: `dix oscillations ${nb(10 * Math.sqrt(y[c]), 4)} s, T² = ${nb(y[c], 4)} s²` })),
        { label: "Droite T² = a·r² + b", value: `a = ${nb(f.slope, 4)} s²/m², b = ${nb(f.intercept, 4)} s²` },
        { label: "I₀ = b·C/(4π²) (avec C du TP 1)", value: `${nb(((f.intercept * C) / (4 * Math.PI ** 2)) * 1e4, 4)} × 10⁻⁴ kg·m² (½MR² = ${nb(I0 * 1e4, 4)} × 10⁻⁴)` },
        { label: "Masse d'une masselotte m = a·C/(8π²)", value: `${nb(((f.slope * C) / (8 * Math.PI ** 2)) * 1000, 3)} g (marquée ${nb(M_MASSELOTTE * 1000, 3)} g)` },
      ];
    },
  },
];

export const MECA: TP[] = [...ressorts, ...chutes, ...torsions];

