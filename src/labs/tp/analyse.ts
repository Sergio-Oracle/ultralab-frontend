import { linearFit } from "../sim/metrology";
import {
  CALO_SAMPLES, MU, T_AMB, VISC_BILLES, VISC_FLUIDS, caloAt, caloEq, chute, concAnnoncee, concReelle, etaStokes, etaVraie, lambdaMax, spectro, SPEC_SOLS,
  type CaloSetup, type SpecSetup, type ViscSetup,
} from "../sim/analyse";
import { nb, step, type Attendu, type TP } from "./types";

const CH = "chimie";
const PH = "physique";
const sci = (x: number) => `${nb(x * 1e4, 3)} × 10⁻⁴ mol/L`;
const sg = (x: number, d = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${nb(Math.abs(x), d)}`;

/* ------------------------------------------------------------------ spectrophotomètre */
const S = (o: Partial<SpecSetup>): SpecSetup => ({ sol: 0, dil: 2, lambda: 450, cuve: 0, zero: 0, ...o });
const A = (o: Partial<SpecSetup>) => spectro(S(o)).A;
const a3 = (x: number) => x.toFixed(3).replace(".", ",");
const spectros: TP[] = [
  {
    id: "spec-01-spectre-et-lambda-max",
    lab: CH, niveau: "L1", duree: 40, equipment: "spectrophotometre",
    titre: "Spectre d'absorption et choix de la longueur d'onde de travail",
    objectifs: ["Faire le blanc avant de mesurer", "Tracer un spectre d'absorption par balayage", "Choisir la longueur d'onde du maximum d'absorption pour un dosage"],
    enonce: "Prends la solution de bleu de méthylène diluée 8 fois. Fais d'abord le blanc avec le solvant seul, puis lance le balayage de 380 à 900 nm. Repère la longueur d'onde du maximum d'absorption et note l'absorbance qui y correspond. Passe ensuite en mode mesure et compare l'absorbance à 450 nm et à la longueur d'onde du maximum : pourquoi travaille-t-on au maximum pour un dosage ?",
    steps: [
      step("Choisis le bleu de méthylène dilué 8 fois", "Réglages « Solution dans la cuve » et « Dilution de la fiole ».", ["sol", 1], ["sol", 1, 1]),
      step("Règle la dilution à « Diluée 8 fois »", "Réglage « Dilution de la fiole ».", ["dil", 3], ["dil", 3, 3]),
      step("Fais le blanc", "Réglage « Blanc » : solvant seul.", ["zero", 1], ["zero", 1, 1]),
      step("Lance le balayage du spectre", "Réglage « Mode ».", ["mode", 1], ["mode", 1, 1]),
      step("Place le curseur au maximum d'absorption", "Réglage « Longueur d'onde » : l'absorbance affichée est la plus grande au sommet.", ["lambda", 664]),
      step("Compare A à 450 nm et au maximum", "Quel rapport ? Qu'en conclus-tu pour la sensibilité du dosage ?"),
    ],
    criteres: ["Blanc effectué", "Spectre balayé et longueur d'onde du maximum relevée", "Absorbances comparées à 450 nm et au maximum", "Choix de la longueur d'onde justifié"],
    solution: { sol: 1, dil: 3, zero: 1, mode: 1, lambda: 664 },
    corrige: () => {
      const lm = Math.round(lambdaMax(1));
      const base = { sol: 1, dil: 3, zero: 1 };
      return [
        { label: "Longueur d'onde du maximum", value: `${lm} nm` },
        { label: "Absorbance au maximum", value: a3(A({ ...base, lambda: lm })) },
        { label: "Absorbance à 450 nm", value: a3(A({ ...base, lambda: 450 })) },
        { label: "Rapport maximum / 450 nm", value: nb(A({ ...base, lambda: lm }) / Math.max(0.001, A({ ...base, lambda: 450 })), 3) },
      ];
    },
  },
  {
    id: "spec-02-loi-de-beer-lambert",
    lab: CH, niveau: "L2", duree: 60, equipment: "spectrophotometre",
    titre: "Loi de Beer-Lambert : droite d'étalonnage du permanganate",
    objectifs: ["Préparer une gamme de dilutions", "Vérifier la proportionnalité entre A et c", "Déduire le coefficient d'absorption molaire ε avec son incertitude"],
    enonce: "Avec la solution mère de permanganate (6,0 × 10⁻⁴ mol/L), mesure l'absorbance à 525 nm pour les six fioles de la gamme de dilutions (solution mère puis diluée 2, 4, 8, 16 et 32 fois), après avoir fait le blanc. Calcule les concentrations de chaque fiole, trace A en fonction de c, ajuste une droite et déduis ε avec la cuve de 1 cm. La droite passe-t-elle par l'origine ? Comment écrire le résultat avec son incertitude ?",
    steps: [
      step("Fais le blanc", "Réglage « Blanc ».", ["zero", 1], ["zero", 1, 1]),
      step("Règle la longueur d'onde à 525 nm", "Réglage « Longueur d'onde ».", ["lambda", 525], ["lambda", 525, 525]),
      step("Mesure l'absorbance de la solution mère", "Réglage « Dilution de la fiole » : solution mère.", ["dil", 0]),
      step("Mesure les cinq fioles diluées", "Réglage « Dilution de la fiole » : 2, 4, 8, 16, 32 fois."),
      step("Trace A = f(c), ajuste, déduis ε", "ε est la pente divisée par le trajet optique (1 cm)."),
    ],
    criteres: ["Gamme de six absorbances relevées", "Concentrations calculées", "Droite ajustée avec pente et ordonnée à l'origine", "ε déduit avec incertitude"],
    solution: { zero: 1, lambda: 525, dil: 0 },
    corrige: () => {
      const x: number[] = [], y: number[] = [];
      const rows: Attendu[] = [];
      for (let d = 0; d <= 5; d++) {
        const c = concAnnoncee(0, d)!;
        const a = A({ sol: 0, dil: d, lambda: 525, zero: 1 });
        x.push(c);
        y.push(a);
        rows.push({ label: SPEC_SOLS[0].name.replace("(solution mère)", `(${d === 0 ? "mère" : `÷ ${2 ** d}`})`), value: `c = ${sci(c)}, A = ${a3(a)}` });
      }
      const f = linearFit(x, y);
      rows.push({ label: "Droite A = ε·c + b : pente et ordonnée", value: `pente ${nb(f.slope, 3)} L/mol, ordonnée ${sg(f.intercept, 2)}, R² = ${nb(f.r2, 5)}` }, { label: "ε à 525 nm (cuve de 1 cm)", value: `${nb(f.slope, 3)} L·mol⁻¹·cm⁻¹ (valeur du modèle au maximum : 2400)` });
      return rows;
    },
  },
  {
    id: "spec-03-solution-inconnue",
    lab: CH, niveau: "L2", duree: 50, equipment: "spectrophotometre",
    titre: "Doser une solution de permanganate inconnue",
    objectifs: ["Construire une droite d'étalonnage dans le domaine de linéarité", "Placer une mesure dans la droite sans extrapoler", "Donner une concentration avec son incertitude"],
    enonce: "Construis la droite d'étalonnage du permanganate à 525 nm avec les quatre premières fioles (solution mère, diluée 2, 4 et 8 fois). Mesure ensuite la solution de permanganate de concentration inconnue. Vérifie que son absorbance est bien comprise dans la gamme d'étalonnage, puis déduis sa concentration. Que faire si elle ne l'était pas ?",
    steps: [
      step("Fais le blanc et règle 525 nm", "Réglages « Blanc » et « Longueur d'onde ».", ["zero", 1], ["zero", 1, 1]),
      step("Mesure les quatre fioles étalons", "Solution « Permanganate de potassium », dilutions de 0 à 3.", ["lambda", 525], ["lambda", 525, 525]),
      step("Trace la droite d'étalonnage", "Pente, ordonnée, R²."),
      step("Mesure la solution inconnue", "Réglage « Solution dans la cuve ».", ["sol", 3], ["sol", 3, 3]),
      step("Calcule sa concentration et son incertitude", "c = (A − b) / pente. Vérifie que A est dans la gamme."),
    ],
    criteres: ["Quatre étalons mesurés", "Droite d'étalonnage correcte", "A de l'inconnue dans la gamme vérifiée", "Concentration avec incertitude"],
    solution: { zero: 1, lambda: 525, sol: 3, dil: 0 },
    corrige: () => {
      const x: number[] = [], y: number[] = [];
      for (let d = 0; d <= 3; d++) { x.push(concAnnoncee(0, d)!); y.push(A({ sol: 0, dil: d, lambda: 525, zero: 1 })); }
      const f = linearFit(x, y);
      const a = A({ sol: 3, dil: 0, lambda: 525, zero: 1 });
      const c = (a - f.intercept) / f.slope;
      return [
        { label: "Droite d'étalonnage", value: `pente ${nb(f.slope, 4)} L/mol, ordonnée ${sg(f.intercept, 2)}, R² = ${nb(f.r2, 5)}` },
        { label: "Absorbance de la solution inconnue", value: `${a3(a)} (gamme d'étalonnage : ${a3(y[y.length - 1])} à ${a3(y[0])})` },
        { label: "Concentration trouvée", value: sci(c) },
        { label: "Concentration réelle (valeur du modèle)", value: sci(concReelle(3, 0)) },
      ];
    },
  },
  {
    id: "spec-04-blanc-cuve-longueur-donde",
    lab: CH, niveau: "L2", duree: 40, equipment: "spectrophotometre",
    titre: "Blanc, cuve et longueur d'onde : trois sources d'erreur",
    objectifs: ["Mesurer l'effet d'un blanc oublié", "Mesurer l'effet des traces de doigts sur la cuve", "Voir que mesurer hors du maximum perd en sensibilité"],
    enonce: "Avec la solution de permanganate diluée 16 fois, mesure l'absorbance à 525 nm dans quatre situations : (a) blanc non fait, (b) blanc fait, (c) blanc fait mais cuve portant des traces de doigts, (d) blanc fait, cuve propre, mais à 450 nm. Calcule l'écart de chaque situation avec la mesure (b) en valeur absolue et en pourcentage. Quelle erreur est la plus grave pour cette solution très diluée ?",
    steps: [
      step("Choisis la dilution 16 fois et règle 525 nm", "Réglages « Dilution de la fiole » et « Longueur d'onde ».", ["dil", 4], ["dil", 4, 4]),
      step("(a) Mesure A sans avoir fait le blanc", "Réglage « Blanc » : non fait.", ["lambda", 525]),
      step("(b) Fais le blanc et mesure", "Réglage « Blanc ».", ["zero", 1]),
      step("(c) Passe à la cuve avec traces de doigts et mesure", "Réglage « Cuve ».", ["cuve", 1]),
      step("(d) Reprends la cuve propre et mesure à 450 nm", "Réglages « Cuve » et « Longueur d'onde ».", ["lambda", 450]),
      step("Compare les écarts relatifs", "Lequel est le plus grave ?"),
    ],
    criteres: ["Quatre mesures relevées", "Écarts absolus et relatifs calculés", "Erreurs expliquées physiquement", "Bonnes pratiques énoncées"],
    solution: { dil: 4, lambda: 525, zero: 1 },
    corrige: () => {
      const b = A({ dil: 4, lambda: 525, zero: 1 });
      const lig = (label: string, a: number): Attendu => ({ label, value: `A = ${a3(a)} (écart ${sg(a - b, 3)}, soit ${sg(((a - b) / b) * 100, 3)} %)` });
      return [
        lig("(a) blanc non fait, 525 nm", A({ dil: 4, lambda: 525, zero: 0 })),
        { label: "(b) blanc fait, 525 nm (référence)", value: `A = ${a3(b)}` },
        lig("(c) traces de doigts, 525 nm", A({ dil: 4, lambda: 525, zero: 1, cuve: 1 })),
        lig("(d) cuve propre, 450 nm", A({ dil: 4, lambda: 450, zero: 1 })),
      ];
    },
  },
  {
    id: "spec-05-saturation",
    lab: CH, niveau: "L3", duree: 45, equipment: "spectrophotometre",
    titre: "Limites de la loi de Beer-Lambert : absorbance trop forte",
    objectifs: ["Repérer l'écart à la linéarité aux fortes absorbances", "Relier cet écart à la lumière parasite", "Choisir la dilution qui reste dans le domaine de validité"],
    enonce: "Mesure l'absorbance du bleu de méthylène à 664 nm pour les six fioles (solution mère puis diluée 2, 4, 8, 16, 32 fois), blanc fait. La concentration est divisée par 2 à chaque fiole : si la loi de Beer-Lambert était vraie, l'absorbance serait aussi divisée par 2. Calcule le rapport entre deux fioles successives. À partir de quelle absorbance l'écart devient-il visible ? Que conseilles-tu pour doser la solution mère ?",
    steps: [
      step("Choisis le bleu de méthylène, 664 nm, blanc fait", "Réglages « Solution dans la cuve », « Longueur d'onde » et « Blanc ».", ["sol", 1], ["sol", 1, 1]),
      step("Fais le blanc", "Réglage « Blanc ».", ["zero", 1], ["zero", 1, 1]),
      step("Règle la longueur d'onde à 664 nm", "Réglage « Longueur d'onde ».", ["lambda", 664], ["lambda", 664, 664]),
      step("Mesure les six fioles de la solution mère à la dilution 32", "Réglage « Dilution de la fiole »."),
      step("Calcule le rapport entre fioles successives", "Il devrait valoir 2."),
    ],
    criteres: ["Six absorbances relevées", "Rapports calculés", "Seuil de non-linéarité repéré", "Dilution conseillée justifiée"],
    solution: { sol: 1, zero: 1, lambda: 664 },
    corrige: () => {
      const rows: Attendu[] = [];
      let prev = 0;
      for (let d = 0; d <= 5; d++) {
        const a = A({ sol: 1, dil: d, lambda: 664, zero: 1 });
        rows.push({ label: d === 0 ? "Solution mère" : `Diluée ${2 ** d} fois`, value: `A = ${a3(a)}${d ? `, rapport avec la fiole précédente ${nb(prev / a, 3)}` : ""}` });
        prev = a;
      }
      rows.push({ label: "Conclusion", value: "au-dessus de A ≈ 2 le rapport tombe nettement sous 2 : diluer jusqu'à A < 1,5 avant de doser" });
      return rows;
    },
  },
];

/* ------------------------------------------------------------------ viscosimètre */
const V = (o: Partial<ViscSetup>): ViscSetup => ({ fluid: 0, bille: 1, T: 20, ...o });
const etaM = (x: number) => `${nb(x, 3)} Pa·s`;
const viscos: TP[] = [
  {
    id: "visc-01-viscosite-glycerine",
    lab: PH, niveau: "L1", duree: 45, equipment: "viscosimetre",
    titre: "Viscosité de la glycérine par la loi de Stokes",
    objectifs: ["Chronométrer une chute entre deux repères et estimer la dispersion", "Appliquer la loi de Stokes", "Donner η avec son incertitude"],
    enonce: "Dans la glycérine à 20 °C, lâche cinq fois la bille d'acier de 4 mm et chronomètre sa chute entre les deux repères distants de 20 cm. Calcule la moyenne des temps, la vitesse limite v et la viscosité η = (ρbille − ρfluide)·g·d² / (18·v). Estime l'incertitude de la moyenne des temps (écart-type divisé par √5). Vérifie que le nombre de Reynolds Re = ρ·v·d/η est bien petit devant 1.",
    steps: [
      step("Choisis la glycérine et la bille d'acier de 4 mm", "Réglages « Fluide » et « Bille ».", ["fluid", 0]),
      step("Lâche la bille cinq fois et note les temps", "Bouton « Lâcher la bille et chronométrer »."),
      step("Calcule le temps moyen et son incertitude", "Écart-type des cinq temps divisé par √5."),
      step("Calcule v puis η par la loi de Stokes", "Masses volumiques de la fiche : bille 7 800, glycérine 1 260 kg/m³."),
      step("Vérifie Re ≪ 1", "Re = ρ·v·d/η avec la viscosité obtenue."),
    ],
    criteres: ["Cinq temps relevés", "Moyenne et incertitude calculées", "η calculée par Stokes", "Re vérifié"],
    solution: { fluid: 0, bille: 1 },
    corrige: () => {
      const r = chute(V({}));
      const eta = etaStokes(1, 0, r.t);
      return [
        { label: "Temps de chute moyen attendu", value: `${nb(r.t, 3)} s (le chronomètre à main fluctue de ± 0,1 s environ)` },
        { label: "Vitesse limite", value: `${nb(r.v * 1000, 3)} mm/s` },
        { label: "η de Stokes sans correction de paroi", value: etaM(eta) },
        { label: "η de Stokes avec correction de paroi", value: etaM(etaStokes(1, 0, r.t, true)) },
        { label: "Valeur du modèle à 20 °C", value: etaM(r.eta) },
        { label: "Nombre de Reynolds", value: nb(r.Re, 2) },
      ];
    },
  },
  {
    id: "visc-02-effet-de-la-temperature",
    lab: PH, niveau: "L2", duree: 50, equipment: "viscosimetre",
    titre: "Viscosité de la glycérine en fonction de la température",
    objectifs: ["Mesurer η à plusieurs températures", "Constater une variation de plus d'un facteur dix", "Linéariser la loi d'Arrhenius ln η = f(1/T)"],
    enonce: "Pour la bille d'acier de 4 mm dans la glycérine, mesure le temps de chute à 10, 20, 30 et 40 °C (trois lâchers chacun). Déduis η à chaque température. Trace η en fonction de T puis ln η en fonction de 1/T (en kelvins). La loi η = η₀·exp(B/T) est-elle suivie ? Quelle valeur de B ? Quelle précision sur la température du fluide est nécessaire pour mesurer η à 5 % près ?",
    steps: [
      step("Fixe la température à 10 °C et mesure", "Réglage « Température du fluide » ; trois lâchers.", ["T", 10]),
      step("Passe à 20 °C et mesure", "", ["T", 20]),
      step("Passe à 30 °C et mesure", "", ["T", 30]),
      step("Passe à 40 °C et mesure", "", ["T", 40]),
      step("Trace ln η en fonction de 1/T et déduis B", "T en kelvins."),
    ],
    criteres: ["Quatre températures mesurées", "η calculée à chaque température", "Linéarisation ln η = f(1/T)", "B estimé avec incertitude"],
    solution: { T: 30 },
    corrige: () => {
      const Ts = [10, 20, 30, 40];
      const rows: Attendu[] = Ts.map((T) => {
        const r = chute(V({ T }));
        return { label: `${T} °C`, value: `temps de chute ${nb(r.t, 3)} s, η de Stokes corrigée ${etaM(etaStokes(1, 0, r.t, true))}, valeur du modèle ${etaM(r.eta)}, Re = ${nb(r.Re, 2)}` };
      });
      const x = Ts.map((T) => 1 / (T + 273.15)), y = Ts.map((T) => Math.log(etaVraie(0, T)));
      rows.push({ label: "Pente de ln η en fonction de 1/T (B)", value: `${nb(linearFit(x, y).slope, 4)} K` });
      rows.push({ label: "Rapport η(10 °C) / η(40 °C) du modèle", value: nb(etaVraie(0, 10) / etaVraie(0, 40), 3) });
      rows.push({ label: "Limite", value: "à 40 °C le nombre de Reynolds approche 2 : la loi de Stokes surestime alors η (la pente de ln η mesurée est un peu plus faible que B)" });
      return rows;
    },
  },
  {
    id: "visc-03-correction-de-paroi",
    lab: PH, niveau: "L2", duree: 50, equipment: "viscosimetre",
    titre: "Effet de paroi : trois billes, une seule viscosité",
    objectifs: ["Constater que la viscosité apparente dépend du diamètre de la bille", "Appliquer la correction de paroi de Faxén", "Choisir la bille la plus adaptée au tube"],
    enonce: "Dans la glycérine à 20 °C, mesure le temps de chute des billes d'acier de 2, 4 et 6 mm (trois lâchers chacune). Calcule η par la loi de Stokes pour chaque bille. Les trois valeurs sont-elles égales ? Applique ensuite le facteur de correction 1 − 2,104·k + 2,09·k³ − 0,95·k⁵ avec k = d/D (D est le diamètre du tube). Que deviennent les écarts ? Quelle bille conseilles-tu ?",
    steps: [
      step("Bille de 2 mm : mesure les temps", "Réglage « Bille ».", ["bille", 0]),
      step("Bille de 4 mm : mesure les temps", "", ["bille", 1]),
      step("Bille de 6 mm : mesure les temps", "", ["bille", 2]),
      step("Calcule η sans correction pour chaque bille", "Les trois valeurs diffèrent-elles ?"),
      step("Applique la correction de paroi et compare", "k = d/D."),
    ],
    criteres: ["Trois billes mesurées", "η sans correction comparées", "Correction de paroi appliquée", "Bille conseillée et justification"],
    solution: { bille: 2 },
    corrige: () =>
      [0, 1, 2].map((b) => {
        const r = chute(V({ bille: b }));
        return {
          label: VISC_BILLES[b].name,
          value: `temps ${nb(r.t, 3)} s, η brute ${etaM(etaStokes(b, 0, r.t))}, corrigée ${etaM(etaStokes(b, 0, r.t, true))} (modèle ${etaM(r.eta)}), Re = ${nb(r.Re, 2)}`,
        };
      }),
  },
  {
    id: "visc-04-limite-de-stokes",
    lab: PH, niveau: "L3", duree: 45, equipment: "viscosimetre",
    titre: "Quand la loi de Stokes ne s'applique plus",
    objectifs: ["Calculer le nombre de Reynolds d'une chute", "Constater l'erreur quand Re n'est plus petit", "Constater qu'un chronomètre à main ne convient pas aux chutes très rapides"],
    enonce: "Passe à l'huile végétale à 20 °C. Pour les billes d'acier de 2, 4 et 6 mm, mesure le temps de chute (trois lâchers), calcule η avec Stokes corrigée de la paroi, puis le nombre de Reynolds. Compare à la viscosité réelle (0,065 Pa·s à 20 °C, d'après la fiche). Dans quel domaine de Reynolds la loi est-elle valable ? Quelle autre limite apparaît pour la bille de 6 mm ?",
    steps: [
      step("Choisis l'huile végétale", "Réglage « Fluide ».", ["fluid", 1], ["fluid", 1, 1]),
      step("Bille de 2 mm : mesure les temps et calcule η et Re", "Réglage « Bille ».", ["bille", 0]),
      step("Bille de 4 mm : même démarche", "", ["bille", 1]),
      step("Bille de 6 mm : même démarche", "", ["bille", 2]),
      step("Conclus sur la validité de Stokes", "Compare η mesurée à η de la fiche en fonction de Re."),
    ],
    criteres: ["Trois billes étudiées", "Re calculé pour chacune", "Écart à la viscosité de la fiche chiffré", "Limites de la méthode énoncées"],
    solution: { fluid: 1, bille: 1 },
    corrige: () =>
      [0, 1, 2].map((b): Attendu => {
        const r = chute(V({ fluid: 1, bille: b }));
        const e = etaStokes(b, 1, r.t, true);
        return { label: VISC_BILLES[b].name, value: `temps ${nb(r.t, 2)} s, Re = ${nb(r.Re, 3)}, η de Stokes corrigée ${etaM(e)} (réelle ${etaM(r.eta)}, écart ${sg(((e - r.eta) / r.eta) * 100, 3)} %)` };
      }).concat([{ label: "Domaine de validité", value: `la loi de Stokes est valable pour Re < 0,5 environ (${VISC_FLUIDS[1].name} avec la bille de 2 mm : Re = ${nb(chute(V({ fluid: 1, bille: 0 })).Re, 2)})` }]),
  },
];

/* ------------------------------------------------------------------ calorimètre */
const C = (o: Partial<CaloSetup>): CaloSetup => ({ ech: 1, me: 200, Tech: 80, agit: 1, ...o });
const sample = (s: CaloSetup) => Array.from({ length: 901 }, (_, t) => caloAt(s, t));
const maxi = (xs: number[]) => xs.reduce((m, v, i) => (v > xs[m] ? i : m), 0);
const mini = (xs: number[]) => xs.reduce((m, v, i) => (v < xs[m] ? i : m), 0);
const cal = (x: number) => `${nb(x, 4)} J/(g·K)`;
const calos: TP[] = [
  {
    id: "calo-01-valeur-en-eau",
    lab: PH, niveau: "L2", duree: 50, equipment: "calorimetre",
    titre: "Valeur en eau d'un calorimètre par la méthode des mélanges",
    objectifs: ["Écrire le bilan thermique d'un mélange", "Repérer la température d'équilibre sur une courbe T(t)", "Déduire la valeur en eau μ du vase"],
    enonce: "Le vase contient 200 g d'eau à la température de la salle. Plonge 100 g d'eau chaude à 70 °C. Observe la courbe de température et relève le maximum : c'est la température d'équilibre Tf. Écris le bilan : (m + μ)·c·(Tf − T₀) + m′·c·(Tf − T′) = 0 et déduis μ, la masse d'eau équivalente au vase, à l'agitateur et au thermomètre. Estime l'incertitude. Pourquoi le résultat est-il sensible aux erreurs de température ?",
    steps: [
      step("Choisis l'eau chaude comme échantillon", "Réglage « Échantillon ».", ["ech", 0], ["ech", 0, 0]),
      step("Règle le bain à 70 °C", "Réglage « Température du bain de chauffage ».", ["Tech", 70], ["Tech", 70, 70]),
      step("Relève T₀ (eau du vase) avant le plongeon", "Température de l'eau, avant de plonger."),
      step("Plonge l'échantillon et relève le maximum de température", "Bouton « Plonger ». Attends l'équilibre : la température passe par un maximum."),
      step("Calcule μ et son incertitude", "μ = m′·(T′ − Tf)/(Tf − T₀) − m, avec les capacités massiques de l'eau identiques."),
    ],
    criteres: ["T₀, T′ et Tf relevées", "Bilan thermique écrit correctement", "μ calculée avec incertitude", "Sensibilité aux températures discutée"],
    solution: { ech: 0, Tech: 70 },
    corrige: () => {
      const s = C({ ech: 0, Tech: 70 });
      const xs = sample(s);
      const i = maxi(xs);
      const Tf = xs[i];
      const mu = (100 * (70 - Tf)) / (Tf - T_AMB) - 200;
      return [
        { label: "Température de l'eau avant le plongeon", value: `${nb(T_AMB, 3)} °C` },
        { label: "Maximum de température (équilibre)", value: `${nb(Tf, 4)} °C vers ${i} s du modèle` },
        { label: "Valeur en eau μ déduite (avec T′ = 70 °C)", value: `${nb(mu, 3)} g (valeur du modèle : ${nb(MU, 3)} g : l'écart vient des pertes avant le maximum et des 0,5 °C perdus par l'échantillon pendant le transfert)` },
        { label: "μ avec la température d'équilibre extrapolée sans pertes", value: `${nb((100 * (70 - caloEq(s))) / (caloEq(s) - T_AMB) - 200, 3)} g` },
        { label: "Température d'équilibre sans pertes", value: `${nb(caloEq(s), 4)} °C` },
      ];
    },
  },
  {
    id: "calo-02-capacite-du-cuivre",
    lab: PH, niveau: "L2", duree: 60, equipment: "calorimetre",
    titre: "Capacité thermique massique du cuivre",
    objectifs: ["Utiliser la valeur en eau du calorimètre", "Déduire la capacité thermique massique d'un solide", "Comparer à une valeur tabulée avec son incertitude"],
    enonce: "Chauffe le bloc de cuivre de 150 g à 90 °C, puis plonge-le dans le vase contenant 200 g d'eau. Relève la température d'équilibre Tf. Avec la valeur en eau μ de ton premier TP, calcule la capacité thermique massique du cuivre c = (m + μ)·ce·(Tf − T₀) / (m′·(T′ − Tf)). Compare avec la valeur tabulée (0,385 J/(g·K)) et exprime l'écart en nombre d'incertitudes. Refais avec l'aluminium : le résultat est-il aussi bon ?",
    steps: [
      step("Règle le bain à 90 °C", "Réglage « Température du bain de chauffage ».", ["Tech", 90], ["Tech", 90, 90]),
      step("Plonge le cuivre dans 200 g d'eau", "Échantillon « Cuivre ». Bouton « Plonger ».", ["ech", 1]),
      step("Relève le maximum de température", "Attends l'équilibre sans trop tarder : le vase perd de la chaleur."),
      step("Calcule c du cuivre avec μ", "c = (m + μ)·ce·(Tf − T₀) / (m′·(T′ − Tf))."),
      step("Refais avec l'aluminium", "Échantillon « Aluminium », même bain.", ["ech", 2]),
    ],
    criteres: ["Température d'équilibre relevée au maximum", "Capacité du cuivre calculée avec μ", "Incertitude estimée", "Comparaison à la valeur tabulée et à l'aluminium"],
    solution: { Tech: 90 },
    corrige: () =>
      [1, 2].map((ech) => {
        const s = C({ ech, Tech: 90 });
        const xs = sample(s);
        const Tf = xs[maxi(xs)];
        const p = CALO_SAMPLES[ech];
        const c = ((200 + MU) * 4.186 * (Tf - T_AMB)) / (p.m * (90 - Tf));
        return { label: p.name, value: `Tf = ${nb(Tf, 4)} °C (maximum lu), c = ${cal(c)} (valeur du modèle ${cal(p.c)} : l'écart vient des pertes et du transfert)` };
      }),
  },
  {
    id: "calo-03-chaleur-de-fusion",
    lab: PH, niveau: "L3", duree: 60, equipment: "calorimetre",
    titre: "Chaleur latente de fusion de la glace",
    objectifs: ["Faire le bilan d'un changement d'état", "Prendre la température minimale", "Comprendre l'erreur systématique de la glace humide"],
    enonce: "Plonge 30 g de glace fondante dans le vase contenant 200 g d'eau. Relève la température minimale Tf. Le bilan thermique est : (m + μ)·ce·(T₀ − Tf) = mg·(L + ce·Tf). Déduis la chaleur latente de fusion L avec la valeur en eau de ton premier TP. Compare à la valeur de référence 334 J/g. Pourquoi trouves-tu systématiquement un peu moins ?",
    steps: [
      step("Choisis la glace fondante", "Réglage « Échantillon ».", ["ech", 5], ["ech", 5, 5]),
      step("Relève T₀ puis plonge la glace", "Bouton « Plonger »."),
      step("Relève le minimum de température", "La température passe par un minimum avant de remonter."),
      step("Calcule L avec μ", "L = [(m + μ)·ce·(T₀ − Tf) − mg·ce·Tf] / mg."),
      step("Compare à 334 J/g et explique l'écart", "Que contient la glace fondante pesée ?"),
    ],
    criteres: ["Température minimale relevée", "Bilan avec changement d'état écrit", "L calculée avec incertitude", "Écart à 334 J/g expliqué"],
    solution: { ech: 5 },
    corrige: () => {
      const s = C({ ech: 5 });
      const xs = sample(s);
      const i = mini(xs);
      const Tf = xs[i];
      const L = ((200 + MU) * 4.186 * (T_AMB - Tf) - 30 * 4.186 * Tf) / 30;
      return [
        { label: "Température minimale", value: `${nb(Tf, 4)} °C vers ${i} s du modèle` },
        { label: "L déduite avec μ", value: `${nb(L, 4)} J/g` },
        { label: "L avec la température d'équilibre sans pertes", value: `${nb(((200 + MU) * 4.186 * (T_AMB - caloEq(s)) - 30 * 4.186 * caloEq(s)) / 30, 4)} J/g` },
        { label: "Valeur de référence", value: "334 J/g : la glace fondante pesée contient environ 5 % d'eau liquide, et la salle réchauffe le vase pendant que la glace fond" },
      ];
    },
  },
  {
    id: "calo-04-pertes-et-agitation",
    lab: PH, niveau: "L2", duree: 45, equipment: "calorimetre",
    titre: "Pertes thermiques, agitation et extrapolation",
    objectifs: ["Comparer l'équilibre avec et sans agitation", "Mesurer la pente des pertes", "Extrapoler la température d'équilibre à l'instant du plongeon"],
    enonce: "Plonge le cuivre chauffé à 80 °C dans 200 g d'eau, d'abord sans agitation puis avec agitation. Compare le temps nécessaire pour atteindre le maximum et la valeur du maximum. Mesure ensuite la pente de la courbe pendant la décroissance (entre 300 et 600 s) et extrapole la droite jusqu'à l'instant du plongeon : cette valeur est-elle plus proche de la température d'équilibre théorique que le maximum lu ? Pourquoi ?",
    steps: [
      step("Sans agitation : plonge le cuivre et observe la courbe", "Réglage « Agitation ».", ["agit", 0]),
      step("Relève le temps du maximum et sa valeur", "La température n'est pas uniforme : les lectures fluctuent."),
      step("Avec agitation : plonge de nouveau", "Réglage « Agitation ».", ["agit", 1]),
      step("Mesure la pente de décroissance entre 300 et 600 s", "Deux lectures de température suffisent."),
      step("Extrapole à l'instant du plongeon", "Droite T = T₀' + pente × t, évaluée à t = 0."),
    ],
    criteres: ["Maxima comparés avec et sans agitation", "Pente des pertes mesurée", "Extrapolation à t = 0 faite", "Comparaison à la température d'équilibre théorique"],
    solution: { agit: 0 },
    corrige: () => {
      const rows: Attendu[] = [];
      for (const agit of [0, 1]) {
        const s = C({ agit });
        const xs = sample(s);
        const i = maxi(xs);
        rows.push({ label: agit ? "Avec agitation" : "Sans agitation", value: `maximum ${nb(xs[i], 4)} °C à ${i} s` });
      }
      const s = C({});
      const t1 = caloAt(s, 300), t2 = caloAt(s, 600);
      const pente = (t2 - t1) / 300;
      rows.push({ label: "Pente des pertes (300 à 600 s), avec agitation", value: `${nb(pente * 100, 3)} °C par 100 s` });
      rows.push({ label: "Extrapolation de la droite à t = 0", value: `${nb(t1 - pente * 300, 4)} °C (température d'équilibre sans pertes : ${nb(caloEq(s), 4)} °C)` });
      return rows;
    },
  },
];

export const ANALYSE: TP[] = [...spectros, ...viscos, ...calos];
