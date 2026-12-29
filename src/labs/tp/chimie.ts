import { combine, linearFit } from "../sim/metrology";
import {
  C_CE, C_CE_NOM, CCM_ELUANTS, CCM_PIGMENTS, E_CE, E_ECS, E_FE, K_INV, POLAR_SOLS, RAPPORT_INV, REDOX_PRISE, REDOX_SOLS,
  front, plaque, potentielLu, resolution, rfVrai, rotationLue, rotationVraie, veqVrai,
  type CcmSetup, type PolarSetup, type RedoxSetup,
} from "../sim/chimie";
import { nb, step, type Attendu, type TP } from "./types";

const CH = "chimie";
const g5 = (x: number) => Math.round(x * 20) / 20; // sur le pas de 0,05 mL de la burette
const mv = (e: number) => `${Math.round(e * 1000)} mV`;
const sg = (x: number, d = 2) => `${x >= 0 ? "+" : "−"}${nb(Math.abs(x), d)}`;
const RX = (o: Partial<RedoxSetup>): RedoxSetup => ({ sol: 0, V: 0, prise: 1, agit: 1, ...o });
const PS = (o: Partial<PolarSetup>): PolarSetup => ({ sol: 0, c: 20, tube: 1, zero: 1, mode: 0, ...o });
const CS = (o: Partial<CcmSetup>): CcmSetup => ({ eluant: 1, ech: 0, t: 30, vol: 1, ...o });

/** Volume équivalent lu par la dérivée, avec des points tous les 0,1 mL autour du saut. */
function veqDeriv(sol: number, prise: number, agit: number): { veq: number; saut: number } {
  const vt = veqVrai(sol, prise);
  let best = -1, mid = vt, saut = 0;
  for (let V = g5(vt) - 1; V < g5(vt) + 1; V += 0.1) {
    const d = potentielLu(RX({ sol, prise, agit, V: g5(V + 0.1) })) - potentielLu(RX({ sol, prise, agit, V: g5(V) }));
    if (d > best) { best = d; mid = V + 0.05; saut = d; }
  }
  return { veq: mid, saut };
}
const veqC = (sol: number, prise: number) => g5(veqVrai(sol, prise));

/* ------------------------------------------------------------------ dosage potentiométrique redox */
const redox: TP[] = [
  {
    id: "redox-01-courbe-et-equivalence",
    lab: CH, niveau: "L2", duree: 70, equipment: "dosage-redox",
    titre: "Dosage potentiométrique du fer(II) : courbe et volume équivalent",
    objectifs: ["Tracer une courbe E = f(V) point par point", "Repérer l'équivalence par la dérivée", "Déduire la concentration du fer(II) de la réaction Ce⁴⁺ + Fe²⁺ → Ce³⁺ + Fe³⁺"],
    enonce: "Dose 20 mL de la solution A de fer(II) avec la solution de cérium(IV) à 0,100 mol/L. Verse le titrant par pas de 1 mL jusqu'à 6 mL, puis resserre les points (0,1 mL) de part et d'autre du saut, et termine par quelques points au-delà. Relève le potentiel à chaque ajout, trace la courbe, puis trace la dérivée ΔE/ΔV : son maximum donne le volume équivalent. Déduis la concentration du fer(II). Quelle précision peux-tu espérer sur le volume équivalent ?",
    steps: [
      step("Garde la solution A et la prise de 20 mL, avec agitation", "Réglages « Solution », « Prise » et « Agitation »."),
      step("Relève le potentiel pour 0, 1, 2, … 6 mL", "Réglage « Volume » ; un point par ajout.", ["V", 2]),
      step("Resserre les points près du saut (tous les 0,1 mL)", "Le potentiel s'emballe : le saut est visible à l'écran."),
      step("Place l'équivalence avec la dérivée", "ΔE/ΔV est maximal à l'équivalence ; prends le milieu du dernier intervalle."),
      step("Déduis la concentration du fer(II)", "c = c(Ce⁴⁺)·V_éq / V(Fe²⁺), la stœchiométrie est 1 pour 1.", ["V", veqC(0, 1)], ["V", veqC(0, 1) - 0.3, veqC(0, 1) + 0.3]),
    ],
    criteres: ["Courbe E = f(V) tracée avec points resserrés", "Volume équivalent placé par la dérivée", "Concentration déduite avec la bonne stœchiométrie", "Précision du volume équivalent discutée"],
    solution: { V: veqC(0, 1) },
    corrige: () => {
      const d = veqDeriv(0, 1, 1);
      const c = (d.veq * C_CE_NOM) / 20;
      const rows: Attendu[] = [0, 1, 2, 3, 4, 5, 6].map((V) => ({ label: `${V} mL`, value: `${mv(potentielLu(RX({ V })))} (contre l'ECS)` }));
      rows.push(
        { label: "Volume équivalent par la dérivée", value: `${nb(d.veq, 4)} mL (saut de ${Math.round(d.saut * 1000)} mV sur 0,1 mL)` },
        { label: "Concentration du fer(II)", value: `${nb(c, 3)} mol/L avec 0,100 mol/L de titrant ; valeur du modèle ${nb(REDOX_SOLS[0].c0, 3)} mol/L, écart ${nb(((c - REDOX_SOLS[0].c0) / REDOX_SOLS[0].c0) * 100, 2)} %` },
        { label: "D'où vient l'écart", value: `le pointé au milieu de l'intervalle de 0,1 mL laisse ± 0,05 mL ; de plus le cérium est en réalité à ${nb(C_CE, 4)} mol/L (préparation à ± 0,5 % près) et le fer(II) s'est un peu oxydé à l'air, donc le volume équivalent est un peu plus faible` },
      );
      return rows;
    },
  },
  {
    id: "redox-02-potentiels-formels",
    lab: CH, niveau: "L2", duree: 55, equipment: "dosage-redox",
    titre: "Quel couple fixe le potentiel ? Demi-équivalence, équivalence et double équivalence",
    objectifs: ["Relier le potentiel lu à la loi de Nernst", "Reconnaître le potentiel formel Fe³⁺/Fe²⁺ à la demi-équivalence", "Passer du potentiel lu contre l'ECS au potentiel contre l'ENH"],
    enonce: "Dose la solution B (20 mL). Après avoir placé le volume équivalent, lis le potentiel à la demi-équivalence et à deux fois l'équivalence. À l'équivalence, le potentiel saute de plus de 400 mV en 0,05 mL : lis-le juste avant et juste après le volume équivalent et prends le milieu du saut. L'électrode de référence est au calomel saturé : ajoute 0,241 V pour exprimer chaque potentiel par rapport à l'électrode normale à hydrogène. À la demi-équivalence, il y a autant de Fe²⁺ que de Fe³⁺ : à quel potentiel s'attend-on ? Et à deux fois l'équivalence, avec autant de Ce⁴⁺ que de Ce³⁺ ? Que vaut le milieu du saut, et pourquoi n'est-ce pas un des deux potentiels formels ?",
    steps: [
      step("Choisis la solution B, prise de 20 mL", "Réglages « Solution » et « Prise ».", ["sol", 1], ["sol", 1, 1]),
      step("Trouve le volume équivalent", "Verse par pas de 1 mL, resserre près du saut, repère le maximum de ΔE/ΔV."),
      step("Lis le potentiel à la demi-équivalence", "Réglage « Volume » : la moitié du volume équivalent.", ["V", g5(veqVrai(1, 1) / 2)], ["V", g5(veqVrai(1, 1) / 2) - 0.3, g5(veqVrai(1, 1) / 2) + 0.3]),
      step("Lis le potentiel juste avant et juste après l'équivalence, puis à deux fois l'équivalence", "Ajoute 0,241 V pour passer à l'ENH ; fais la moyenne des deux valeurs autour du saut."),
      step("Compare à E°'(Fe³⁺/Fe²⁺) = 0,68 V et E°'(Ce⁴⁺/Ce³⁺) = 1,44 V", "Quelle moyenne trouves-tu au milieu du saut ?"),
    ],
    criteres: ["Potentiels lus aux bons volumes", "Conversion ECS vers ENH correcte", "Demi-équivalence reliée à E°'(Fe)", "Milieu du saut expliqué"],
    solution: { sol: 1, V: g5(veqVrai(1, 1) / 2) },
    corrige: () => {
      const v = veqDeriv(1, 1, 1).veq;
      const E = (V: number) => potentielLu(RX({ sol: 1, V: g5(V) })) + E_ECS;
      const dem = E(v / 2), avant = E(v - 0.05), apres = E(v + 0.05), dbl = E(2 * v);
      return [
        { label: "Volume équivalent (dérivée)", value: `${nb(v, 4)} mL` },
        { label: "Demi-équivalence", value: `${nb(g5(v / 2), 4)} mL : ${mv(dem - E_ECS)} contre l'ECS, soit ${nb(dem, 3)} V contre l'ENH ; E°'(Fe³⁺/Fe²⁺) = ${nb(E_FE, 3)} V` },
        { label: "Autour de l'équivalence", value: `${nb(g5(v - 0.05), 4)} mL : ${nb(avant, 3)} V ; ${nb(g5(v + 0.05), 4)} mL : ${nb(apres, 3)} V contre l'ENH ; milieu du saut ${nb((avant + apres) / 2, 3)} V, proche de (E°'(Fe) + E°'(Ce))/2 = ${nb((E_FE + E_CE) / 2, 3)} V` },
        { label: "Double équivalence", value: `${nb(dbl, 3)} V contre l'ENH ; E°'(Ce⁴⁺/Ce³⁺) = ${nb(E_CE, 3)} V` },
        { label: "Interprétation", value: "à la demi-équivalence et à la double équivalence, un seul couple est présent en quantités comparables : la loi de Nernst donne directement son potentiel formel. Au milieu du saut, les deux couples sont à l'équilibre et leurs potentiels sont égaux : en additionnant les deux lois de Nernst, on trouve la moyenne des potentiels formels, car il y a autant de Fe³⁺ que de Ce³⁺ et autant de Fe²⁺ que de Ce⁴⁺. Le potentiel exact à l'équivalence ne se lit pas : il varie trop vite." },
      ];
    },
  },
  {
    id: "redox-03-agitation-et-points",
    lab: CH, niveau: "L2", duree: 45, equipment: "dosage-redox",
    titre: "Agitation et resserrement des points : fiabiliser le volume équivalent",
    objectifs: ["Mesurer le bruit de la mesure avec et sans agitation", "Choisir le pas d'ajout selon la zone de la courbe", "Estimer l'effet du bruit sur le volume équivalent"],
    enonce: "Avec la solution A (20 mL), arrête l'agitation et relève le potentiel tous les 0,05 mL entre 3,00 mL et 3,50 mL (onze points) : la courbe est dans une zone presque plate. Ajuste une droite sur ces points et calcule l'écart-type des écarts à la droite. Recommence avec l'agitation. Ensuite, repère le volume équivalent par la dérivée avec des points tous les 0,1 mL autour du saut, avec et sans agitation, et compare. Pourquoi resserre-t-on les points seulement près du saut ?",
    steps: [
      step("Arrête l'agitation", "Réglage « Agitation ».", ["agit", 0], ["agit", 0, 0]),
      step("Relève le potentiel tous les 0,05 mL de 3,00 à 3,50 mL", "Réglage « Volume ».", ["V", 3]),
      step("Ajuste une droite et calcule l'écart-type des écarts", "Dans cette zone la courbe est presque une droite."),
      step("Remets l'agitation et refais la série", "Même plage de volume."),
      step("Place l'équivalence avec les points à 0,1 mL, avec puis sans agitation", "Dérivée ΔE/ΔV."),
    ],
    criteres: ["Deux séries de onze points relevées", "Écart-type des écarts calculé", "Équivalence placée dans les deux cas", "Choix du pas discuté"],
    solution: { agit: 0, V: 3.5 },
    corrige: () => {
      const sd = (agit: number) => {
        const x: number[] = [], y: number[] = [];
        for (let i = 0; i <= 10; i++) { x.push(3 + i * 0.05); y.push(potentielLu(RX({ agit, V: g5(3 + i * 0.05) })) * 1000); }
        const f = linearFit(x, y);
        const res = x.map((xi, i) => y[i] - (f.slope * xi + f.intercept));
        return Math.sqrt(res.reduce((a, r) => a + r * r, 0) / (x.length - 2));
      };
      const a = veqDeriv(0, 1, 0), b = veqDeriv(0, 1, 1);
      return [
        { label: "Sans agitation : écart-type autour de la droite", value: `${nb(sd(0), 2)} mV (le bruit est de l'ordre de ± 7 mV)` },
        { label: "Avec agitation : écart-type autour de la droite", value: `${nb(sd(1), 2)} mV (de l'ordre de ± 1 mV, c'est la résolution de l'appareil)` },
        { label: "Équivalence par la dérivée, avec agitation", value: `${nb(b.veq, 4)} mL (saut de ${Math.round(b.saut * 1000)} mV sur 0,1 mL)` },
        { label: "Équivalence par la dérivée, sans agitation", value: `${nb(a.veq, 4)} mL (saut de ${Math.round(a.saut * 1000)} mV) : le saut est si grand devant le bruit que l'équivalence est peu déplacée ; le bruit gêne surtout la lecture des plateaux` },
        { label: "Pourquoi resserrer seulement près du saut", value: "la dérivée est quasi constante sur les plateaux : des points espacés suffisent. Près de l'équivalence elle varie de plusieurs ordres de grandeur sur 0,1 mL, il faut des points rapprochés pour placer le maximum." },
      ];
    },
  },
  {
    id: "redox-04-prise-et-incertitude",
    lab: CH, niveau: "L3", duree: 60, equipment: "dosage-redox",
    titre: "Prise d'essai et incertitude sur la concentration d'une solution diluée",
    objectifs: ["Doser la même solution avec deux prises d'essai", "Construire un bilan d'incertitude sur c = c_Ce·V_éq/V₀", "Choisir la prise d'essai qui limite l'incertitude relative"],
    enonce: "La solution C est peu concentrée. Dose-la avec une prise de 10 mL, puis avec une prise de 20 mL, avec agitation et des points tous les 0,1 mL autour du saut. Calcule la concentration dans les deux cas et son incertitude : lecture de burette (0,05 mL, loi uniforme), pointé de l'équivalence (pas de 0,1 mL), concentration du titrant (± 0,5 %) et prise d'essai (± 0,02 mL à la pipette). Quelle prise vaut mieux, et pourquoi ?",
    steps: [
      step("Choisis la solution C", "Réglage « Solution ».", ["sol", 2], ["sol", 2, 2]),
      step("Dose la prise de 10 mL, points tous les 0,1 mL près du saut", "Réglage « Prise ».", ["prise", 0], ["prise", 0, 0]),
      step("Dose la prise de 20 mL", "Réglage « Prise ».", ["prise", 1]),
      step("Calcule c et u(c) pour chaque prise", "Combine les contributions relatives en quadrature."),
      step("Conclus sur la prise d'essai à choisir", "Compare les incertitudes relatives."),
    ],
    criteres: ["Deux volumes équivalents mesurés", "Concentration et incertitude pour chaque prise", "Bilan d'incertitude complet", "Choix de la prise justifié"],
    solution: { sol: 2, prise: 0 },
    corrige: () => [0, 1].map((p): Attendu => {
      const V0 = REDOX_PRISE[p], d = veqDeriv(2, p, 1), c = (d.veq * C_CE_NOM) / V0;
      const uV = combine(0.05 / Math.sqrt(3), 0.1 / Math.sqrt(12));
      const u = combine(uV / d.veq, 0.005 / Math.sqrt(3), 0.02 / Math.sqrt(3) / V0);
      return { label: `Prise de ${V0} mL`, value: `V_éq = ${nb(d.veq, 4)} mL, c = ${nb(c, 3)} mol/L ± ${nb(c * u, 2)} mol/L (incertitude relative ${nb(u * 100, 2)} %, dont ${nb((uV / d.veq) * 100, 2)} % pour le volume équivalent) ; valeur du modèle ${nb(REDOX_SOLS[2].c0, 3)} mol/L` };
    }).concat([{ label: "Conclusion", value: "la prise de 20 mL double le volume équivalent : l'incertitude relative sur le volume équivalent est divisée par deux, et reste dominante devant celle du titrant (0,5 %). Le choix de la prise dépend de la quantité de solution disponible." }]),
  },
];

/* ------------------------------------------------------------------ polarimètre */
const POL_C = [5, 10, 15, 20, 25, 30];
const polarimetres: TP[] = [
  {
    id: "polar-01-loi-de-biot",
    lab: CH, niveau: "L1", duree: 60, equipment: "polarimetre",
    titre: "Loi de Biot : pouvoir rotatoire spécifique du saccharose",
    objectifs: ["Faire le zéro d'un polarimètre", "Vérifier la proportionnalité α = f(c)", "Déduire le pouvoir rotatoire spécifique"],
    enonce: "Fais d'abord le zéro avec le tube d'eau. Avec le tube de 20 cm (2 dm), mesure la rotation du saccharose pour des concentrations de 5, 10, 15, 20, 25 et 30 g pour 100 mL. Trace α en fonction de c et ajuste une droite. La loi de Biot s'écrit α = [α]·l·c/100 (l en dm, c en g pour 100 mL). Déduis [α] à 20 °C pour la raie du sodium et compare à la valeur de 66,5 °·dm⁻¹·(g/mL)⁻¹ des tables. La droite passe-t-elle par l'origine ?",
    steps: [
      step("Fais le zéro avec le tube d'eau", "Réglage « Zéro ».", ["zero", 1], ["zero", 1, 1]),
      step("Garde le saccharose et le tube de 20 cm", "Réglages « Solution » et « Tube »."),
      step("Mesure α pour 5, 10, 15, 20 et 25 g/100 mL", "Réglage « Concentration » ; une lecture par valeur.", ["c", 5]),
      step("Mesure α pour 30 g/100 mL", "Réglage « Concentration ».", ["c", 30], ["c", 30, 30]),
      step("Ajuste une droite et déduis [α]", "[α] = pente × 100 / l (l = 2 dm)."),
    ],
    criteres: ["Zéro fait avant la série", "Six rotations relevées", "Droite ajustée, ordonnée discutée", "Pouvoir rotatoire spécifique comparé à la table"],
    solution: { zero: 1, c: 30 },
    corrige: () => {
      const a = POL_C.map((c) => rotationLue(PS({ c }), 0));
      const f = linearFit(POL_C, a);
      const rows: Attendu[] = POL_C.map((c, i) => ({ label: `${c} g/100 mL`, value: `α = ${sg(a[i], 4)} °` }));
      rows.push(
        { label: "Droite α = p·c + b", value: `p = ${nb(f.slope, 4)} °/(g/100 mL), b = ${sg(f.intercept, 2)} °, r² = ${nb(f.r2, 5)}` },
        { label: "Pouvoir rotatoire spécifique [α] = 100·p/l", value: `${nb((100 * f.slope) / 2, 4)} °·dm⁻¹·(g/mL)⁻¹ pour l = 2 dm (table : ${nb(POLAR_SOLS[0].alpha, 3)})` },
        { label: "À propos du tube", value: "le tube réel mesure 19,97 cm et non 20,00 cm : [α] est lu environ 0,1 % plus faible que la table, ce qui est négligeable devant la résolution de 0,05°" },
      );
      return rows;
    },
  },
  {
    id: "polar-02-concentration-inconnue",
    lab: CH, niveau: "L1", duree: 40, equipment: "polarimetre",
    titre: "Concentration d'une solution de saccharose inconnue : zéro et longueur du tube",
    objectifs: ["Doser par polarimétrie une solution de saccharose", "Mesurer l'erreur causée par un zéro non corrigé", "Comparer l'incertitude avec deux longueurs de tube"],
    enonce: "Mesure la rotation de la solution de saccharose de concentration inconnue : d'abord avec le tube de 20 cm sans avoir fait le zéro, puis après l'avoir fait, puis avec le tube de 10 cm (zéro fait). Pour chaque cas, calcule c = 100·α/([α]·l) avec [α] = 66,5 °·dm⁻¹·(g/mL)⁻¹. Compare les trois valeurs. Quelle erreur relative provoque l'oubli du zéro ? Pourquoi le tube de 20 cm donne-t-il une mesure plus précise ?",
    steps: [
      step("Choisis la solution inconnue", "Réglage « Solution ».", ["sol", 3], ["sol", 3, 3]),
      step("Mesure α avec le tube de 20 cm, zéro non fait", "Garde les réglages de départ pour le zéro et le tube."),
      step("Fais le zéro et mesure de nouveau", "Réglage « Zéro ».", ["zero", 1], ["zero", 1, 1]),
      step("Passe au tube de 10 cm et mesure encore", "Réglage « Tube ».", ["tube", 0], ["tube", 0, 0]),
      step("Calcule la concentration dans les trois cas", "c = 100·α / ([α]·l)."),
    ],
    criteres: ["Trois lectures relevées", "Concentration calculée dans chaque cas", "Erreur due au zéro estimée", "Effet de la longueur du tube expliqué"],
    solution: { sol: 3, zero: 1, tube: 0 },
    corrige: () => {
      const cas = (o: Partial<PolarSetup>, l: number) => {
        const a = rotationLue(PS({ sol: 3, ...o }), 0), c = (100 * a) / (66.5 * l);
        return { a, c };
      };
      const x = cas({ zero: 0 }, 2), y = cas({ zero: 1 }, 2), z = cas({ zero: 1, tube: 0 }, 1);
      const u = (l: number) => (100 * (0.05 / Math.sqrt(12))) / (66.5 * l);
      return [
        { label: "Tube de 20 cm, zéro non fait", value: `α = ${sg(x.a, 4)} °, c = ${nb(x.c, 4)} g/100 mL` },
        { label: "Tube de 20 cm, zéro fait", value: `α = ${sg(y.a, 4)} °, c = ${nb(y.c, 4)} g/100 mL ± ${nb(u(2), 2)} g/100 mL (valeur du modèle 12,4 g/100 mL)` },
        { label: "Tube de 10 cm, zéro fait", value: `α = ${sg(z.a, 4)} °, c = ${nb(z.c, 4)} g/100 mL ± ${nb(u(1), 2)} g/100 mL` },
        { label: "Erreur due au zéro oublié", value: `${nb(x.c - y.c, 2)} g/100 mL, soit ${nb(((x.c - y.c) / y.c) * 100, 2)} % : un défaut constant de 0,14° s'ajoute à toutes les mesures` },
        { label: "Pourquoi le tube long est meilleur", value: "α est proportionnel à l : avec un tube deux fois plus long, la rotation est deux fois plus grande pour la même résolution de 0,05°, donc l'incertitude relative est divisée par deux." },
      ];
    },
  },
  {
    id: "polar-03-inversion-cinetique",
    lab: CH, niveau: "L3", duree: 80, equipment: "polarimetre",
    titre: "Cinétique de l'inversion du saccharose : constante de vitesse et temps de demi-réaction",
    objectifs: ["Suivre une réaction par une grandeur physique (la rotation)", "Linéariser une loi exponentielle", "Déduire k et t½ d'une cinétique d'ordre 1 apparent"],
    enonce: "Passe en mode inversion (saccharose à 20 g/100 mL, acide chlorhydrique, tube de 20 cm, zéro fait) et lance la réaction. Une seconde réelle vaut une minute. Relève α toutes les cinq minutes pendant deux heures, puis attends la fin du suivi pour lire la valeur finale α∞ (le saccharose est alors entièrement hydrolysé). La rotation décroît de α₀ à α∞ selon α(t) − α∞ = (α₀ − α∞)·exp(−k·t). Trace ln(α − α∞) en fonction de t, déduis k et t½ = ln 2 / k. Le signe de α change : à quel instant ? Quel sucre domine alors ?",
    steps: [
      step("Fais le zéro et passe en mode inversion", "Réglages « Zéro » et « Mode ».", ["mode", 1], ["mode", 1, 1]),
      step("Lance le suivi et note α0", "Bouton « Lancer » ; la lecture à t = 0 est α₀.", ["go", 1]),
      step("Relève α toutes les cinq minutes pendant deux heures", "Les relevés sont aussi dans le tableau de l'appareil."),
      step("Lis α∞ à la fin du suivi (600 min)", "Attends que le suivi se termine."),
      step("Trace ln(α − α∞) en fonction de t et déduis k et t½", "La pente est −k."),
    ],
    criteres: ["Relevés toutes les cinq minutes", "α∞ lu en fin de suivi", "ln(α − α∞) tracé et ajusté", "k et t½ déduits ; instant d'annulation discuté"],
    solution: { zero: 1, mode: 1 },
    corrige: () => {
      const s = PS({ mode: 1, c: 20 });
      const ts = Array.from({ length: 25 }, (_, i) => i * 5);
      const inf = rotationLue(s, 600);
      const y = ts.map((t) => Math.log(rotationLue(s, t) - inf));
      const f = linearFit(ts, y);
      const k = -f.slope;
      const a0 = rotationVraie(s, 0);
      const aInf = RAPPORT_INV * a0;
      const t0 = -Math.log((0 - aInf) / (a0 - aInf)) / K_INV;
      return [
        { label: "α₀ et α∞", value: `α₀ = ${sg(rotationLue(s, 0), 4)} °, α∞ lu à 600 min = ${sg(inf, 4)} °` },
        { label: "Relevés (t en min : α en °)", value: [0, 20, 40, 60, 80, 100, 120].map((t) => `${t} : ${sg(rotationLue(s, t), 4)}`).join(" ; ") },
        { label: "Droite ln(α − α∞) = −k·t + b", value: `k = ${nb(k, 4)} min⁻¹ (valeur du modèle ${nb(K_INV, 4)} min⁻¹), r² = ${nb(f.r2, 4)}` },
        { label: "Temps de demi-réaction", value: `t½ = ln 2 / k = ${nb(Math.LN2 / k, 3)} min (valeur du modèle ${nb(Math.LN2 / K_INV, 3)} min)` },
        { label: "Changement de signe", value: `α s'annule vers ${nb(t0, 3)} min : le fructose, lévogyre et plus fort que le glucose, domine ensuite ; le mélange est le « sucre inverti »` },
      ];
    },
  },
  {
    id: "polar-04-sucres",
    lab: CH, niveau: "L2", duree: 40, equipment: "polarimetre",
    titre: "Glucose, fructose, saccharose : signe et pouvoirs rotatoires",
    objectifs: ["Comparer des sucres par leur pouvoir rotatoire spécifique", "Prévoir la rotation d'un mélange par additivité", "Comprendre pourquoi on parle de sucre « inverti »"],
    enonce: "Mesure la rotation du saccharose, du D-glucose et du D-fructose, chacun à 10 g pour 100 mL, avec le tube de 20 cm et le zéro fait. Déduis le pouvoir rotatoire spécifique de chaque sucre. Prévois ensuite la rotation d'un mélange à parts égales de glucose et de fructose (5 g de chacun pour 100 mL) en additionnant les contributions, et compare à la valeur de la solution inversée qui apparaît à la fin du suivi de l'inversion. Quel signe a chaque sucre ? Pourquoi l'inversion change-t-elle le signe de la rotation ?",
    steps: [
      step("Fais le zéro, saccharose à 10 g/100 mL, tube de 20 cm", "Réglages « Zéro » et « Concentration ».", ["c", 10], ["c", 10, 10]),
      step("Mesure α du D-glucose", "Réglage « Solution ».", ["sol", 1]),
      step("Mesure α du D-fructose", "Réglage « Solution ».", ["sol", 2], ["sol", 2, 2]),
      step("Déduis les trois pouvoirs rotatoires spécifiques", "[α] = 100·α / (l·c)."),
      step("Prévois la rotation du mélange à parts égales", "Additionne les contributions de 5 g de chaque sucre dans 100 mL."),
    ],
    criteres: ["Trois rotations mesurées au zéro corrigé", "Trois pouvoirs rotatoires déduits", "Mélange prévu par additivité", "Signe et inversion expliqués"],
    solution: { zero: 1, c: 10, sol: 2 },
    corrige: () => {
      const a = [0, 1, 2].map((sol) => rotationLue(PS({ sol, c: 10 }), 0));
      const alpha = a.map((x) => (100 * x) / (2 * 10));
      const mel = (5 * 2 * (POLAR_SOLS[1].alpha + POLAR_SOLS[2].alpha)) / 100;
      return [
        ...[0, 1, 2].map((i): Attendu => ({ label: POLAR_SOLS[i].name, value: `α = ${sg(a[i], 4)} °, [α] = ${sg(alpha[i], 3)} °·dm⁻¹·(g/mL)⁻¹ (table ${sg(POLAR_SOLS[i].alpha, 3)})` })),
        { label: "Mélange à parts égales (5 g de glucose + 5 g de fructose)", value: `α prévue = ${sg(mel, 3)} °, calculée avec les valeurs tabulées` },
        { label: "Inversion du saccharose", value: `le saccharose est dextrogyre (${sg(POLAR_SOLS[0].alpha, 3)}), son hydrolyse donne autant de glucose (${sg(POLAR_SOLS[1].alpha, 3)}) que de fructose (${sg(POLAR_SOLS[2].alpha, 3)}) : le fructose est plus fort, la rotation devient négative. À la fin du suivi, la rotation vaut moins ${nb(-RAPPORT_INV, 2)} fois la valeur initiale.` },
      ];
    },
  },
];

/* ------------------------------------------------------------------ chromatographie sur couche mince */
const COULEURS = ["orange", "gris-olive", "vert bleuté", "vert jaunâtre", "jaune"];
const ordre = (ech: number) => plaque(CS({ ech, t: 30, vol: 0 })).map((t) => t.pig);
const ccms: TP[] = [
  {
    id: "ccm-01-rapports-frontaux",
    lab: CH, niveau: "L1", duree: 45, equipment: "ccm",
    titre: "Rapports frontaux des pigments d'un extrait d'épinards",
    objectifs: ["Mesurer des distances sur une plaque développée", "Calculer des rapports frontaux Rf", "Estimer l'incertitude sur Rf"],
    enonce: "Dépose 1 µL de l'extrait d'épinards sur la plaque et laisse migrer 30 minutes dans l'éluant éther de pétrole / acétone 70/30. À la règle (zéro à la ligne de dépôt), mesure la distance du front du solvant, puis celle du centre de chaque tache. Calcule Rf = d / d_front pour chaque tache et estime son incertitude (lecture de la règle au demi-millimètre pour chaque distance). Classe les pigments du plus au moins entraîné. Les Rf dépendent-ils de la durée de migration ?",
    steps: [
      step("Dépose 1 µL d'extrait d'épinards", "Réglages « Dépôt » et « Volume ».", ["vol", 0], ["vol", 0, 0]),
      step("Laisse migrer 30 minutes", "Réglage « Durée » (par défaut 30 min)."),
      step("Mesure la distance du front du solvant", "Zéro de la règle à la ligne de dépôt."),
      step("Mesure la distance de chaque tache et calcule Rf", "Rf = d / d_front."),
      step("Estime l'incertitude sur Rf", "Combine les incertitudes des deux distances."),
    ],
    criteres: ["Front du solvant mesuré", "Distance de chaque tache mesurée", "Rf calculés avec incertitude", "Pigments classés par Rf"],
    solution: { vol: 0 },
    corrige: () => {
      const f = front(30), u = (d: number) => (d / f) * combine(0.025 / d, 0.025 / f);
      return [
        { label: "Front du solvant", value: `${nb(f, 3)} cm` },
        ...plaque(CS({ vol: 0 })).map((t): Attendu => ({ label: `Tache ${COULEURS[t.pig]}`, value: `d = ${nb(t.d, 3)} cm, Rf = ${nb(t.d / f, 2)} ± ${nb(u(t.d), 1)} (Rf du modèle ${nb(rfVrai(t.pig, 1), 2)})` })),
        { label: "Rf et durée de migration", value: "le Rf ne dépend pas de la durée : d et d_front croissent comme √t dans le même rapport. Il dépend de l'éluant, de la plaque et de la température." },
      ];
    },
  },
  {
    id: "ccm-02-polarite-de-leluant",
    lab: CH, niveau: "L2", duree: 50, equipment: "ccm",
    titre: "Influence de la polarité de l'éluant sur les Rf",
    objectifs: ["Relier polarité de l'éluant et entraînement des solutés", "Comparer les Rf dans trois éluants", "Choisir l'éluant qui sépare le mieux les taches"],
    enonce: "Avec le mélange de référence à cinq pigments (dépôt de 1 µL, 30 minutes), mesure les Rf dans les trois éluants : heptane pur (très peu polaire), éther de pétrole / acétone 70/30, puis acétone / éther de pétrole 70/30 (le plus polaire). Dresse un tableau des Rf. Comment varient-ils avec la polarité ? L'ordre des pigments change-t-il ? Quel éluant sépare le mieux les cinq taches sur une plaque de 8 cm de front ?",
    steps: [
      step("Choisis le mélange de référence, dépôt de 1 µL", "Réglages « Dépôt » et « Volume ».", ["ech", 3], ["ech", 3, 3]),
      step("Éluant peu polaire (heptane) : mesure les Rf", "Réglage « Éluant ».", ["eluant", 0]),
      step("Éluant intermédiaire : mesure les Rf", "Réglage « Éluant ».", ["eluant", 1]),
      step("Éluant polaire : mesure les Rf", "Réglage « Éluant ».", ["eluant", 2], ["eluant", 2, 2]),
      step("Dresse le tableau des Rf et conclus", "Compare l'ordre et les écarts."),
    ],
    criteres: ["Trois séries de mesures", "Tableau des Rf dans les trois éluants", "Variation avec la polarité décrite", "Éluant le plus séparant justifié"],
    solution: { ech: 3, eluant: 2, vol: 0 },
    corrige: () => {
      const rows: Attendu[] = [0, 1, 2].map((e) => ({
        label: CCM_ELUANTS[e].name,
        value: ordre(3).slice().reverse().map((p) => `${COULEURS[p]} ${nb(plaque(CS({ eluant: e, ech: 3, vol: 0 })).find((t) => t.pig === p)!.d / front(30), 2)}`).join(" ; "),
      }));
      const ecart = (e: number) => { const p = plaque(CS({ eluant: e, ech: 3, vol: 0 })); return Math.min(...p.slice(1).map((t, i) => t.d - p[i].d)); };
      rows.push(
        { label: "Variation avec la polarité", value: "tous les Rf augmentent quand l'éluant est plus polaire (il concurrence la silice pour les pigments), mais l'ordre est conservé" },
        { label: "Plus petit écart entre deux taches voisines", value: [0, 1, 2].map((e) => `${nb(ecart(e), 2)} cm`).join(", ") + " pour les trois éluants dans l'ordre : l'éluant intermédiaire sépare le mieux, l'éluant le plus polaire tasse les taches en haut, l'heptane les laisse en bas" },
      );
      return rows;
    },
  },
  {
    id: "ccm-03-identification",
    lab: CH, niveau: "L1", duree: 40, equipment: "ccm",
    titre: "Identifier les pigments de la carotte et du laurier par comparaison avec une référence",
    objectifs: ["Identifier des constituants par leur Rf et leur couleur", "Utiliser un témoin de référence", "Conclure sur la composition d'un extrait"],
    enonce: "Le mélange de référence contient, du haut vers le bas, le β-carotène (orange), la phéophytine a (gris-olive), la chlorophylle a (vert bleuté), la chlorophylle b (vert jaunâtre) et les xanthophylles (jaune). Dépose ce mélange puis l'extrait de carotte et enfin l'extrait de feuilles de laurier dans le même éluant, 30 minutes. Compare les Rf et les couleurs. Quels pigments contient chaque extrait ? Pourquoi la carotte est-elle orange alors que le laurier est vert ?",
    steps: [
      step("Dépose le mélange de référence et mesure les Rf", "Réglages « Dépôt » et « Volume ».", ["ech", 3]),
      step("Dépose l'extrait de carotte et mesure les Rf", "Réglage « Dépôt ».", ["ech", 1]),
      step("Dépose l'extrait de laurier et mesure les Rf", "Réglage « Dépôt ».", ["ech", 2], ["ech", 2, 2]),
      step("Compare chaque tache à la référence (Rf et couleur)", "Deux taches de même Rf et de même couleur sont le même pigment."),
      step("Conclus sur la composition de chaque extrait", "Lequel des pigments manque dans le laurier ?"),
    ],
    criteres: ["Référence et deux extraits mesurés", "Chaque tache comparée à la référence", "Composition de chaque extrait établie", "Couleur du végétal expliquée"],
    solution: { ech: 2 },
    corrige: () => {
      const qui = (ech: number) => plaque(CS({ ech })).map((t) => `${COULEURS[t.pig]} (Rf ${nb(t.d / front(30), 2)}) : ${CCM_PIGMENTS[t.pig].name}`).join(" ; ");
      return [
        { label: "Référence", value: qui(3) },
        { label: "Extrait de carotte", value: qui(1) + " : la carotte ne contient pas de chlorophylles" },
        { label: "Extrait de laurier", value: qui(2) + " : la phéophytine a, produit de dégradation de la chlorophylle a, est absente de l'extrait frais" },
        { label: "Couleur", value: "dans la carotte, les caroténoïdes orange et jaune ne sont pas masqués ; dans le laurier, les chlorophylles vertes, très abondantes, dominent les caroténoïdes" },
      ];
    },
  },
  {
    id: "ccm-04-front-et-resolution",
    lab: CH, niveau: "L2", duree: 55, equipment: "ccm",
    titre: "Avancée du front et résolution : durée de migration et volume déposé",
    objectifs: ["Montrer que le carré de la distance du front est proportionnel au temps", "Calculer une résolution entre deux taches", "Expliquer pourquoi un dépôt trop gros nuit à la séparation"],
    enonce: "Avec l'extrait d'épinards (dépôt de 1 µL), mesure la distance du front à 7,5 ; 15 ; 22,5 et 30 minutes et trace son carré en fonction du temps : tu dois trouver une droite (loi de Washburn). Ensuite, à 30 minutes, dépose 1 µL, 3 µL puis 10 µL et mesure, pour les chlorophylles a et b, l'écart entre les centres et le diamètre moyen des taches. La résolution R = écart / diamètre moyen est-elle suffisante (R > 1 pour des taches séparées) ? Quel volume choisir ?",
    steps: [
      step("Mesure le front à 7,5 ; 15 ; 22,5 et 30 minutes", "Réglage « Durée ».", ["t", 7.5], ["t", 5, 10]),
      step("Trace le carré du front en fonction du temps", "Une droite passant par l'origine."),
      step("Reviens à 30 minutes et dépose 1 µL, puis 3 µL", "Réglages « Durée » et « Volume »."),
      step("Dépose 10 µL", "Réglage « Volume ».", ["vol", 2], ["vol", 2, 2]),
      step("Calcule la résolution entre les chlorophylles a et b", "R = (écart des centres) / (diamètre moyen)."),
    ],
    criteres: ["Quatre fronts mesurés", "Carré du front tracé, droite obtenue", "Résolution calculée pour trois volumes", "Volume de dépôt choisi"],
    solution: { t: 7.5, vol: 2 },
    corrige: () => {
      const ts = [7.5, 15, 22.5, 30], f2 = ts.map((t) => front(t) ** 2);
      const fit = linearFit(ts, f2);
      const rows: Attendu[] = ts.map((t) => ({ label: `${nb(t, 3)} min`, value: `front ${nb(front(t), 3)} cm, carré ${nb(front(t) ** 2, 3)} cm²` }));
      rows.push({ label: "Droite (front)² = D·t", value: `D = ${nb(fit.slope, 4)} cm²/min, ordonnée ${sg(fit.intercept, 2)} cm², r² = ${nb(fit.r2, 5)}` });
      for (const vol of [0, 1, 2]) {
        const p = plaque(CS({ vol })), a = p.find((t) => t.pig === 2)!, b = p.find((t) => t.pig === 3)!;
        rows.push({ label: ["Dépôt de 1 µL", "Dépôt de 3 µL", "Dépôt de 10 µL"][vol], value: `écart des centres ${nb(Math.abs(b.d - a.d), 3)} cm, diamètres ${nb(a.diam, 2)} et ${nb(b.diam, 2)} mm, résolution R = ${nb(resolution(a, b), 3)}` });
      }
      rows.push({ label: "Choix du volume", value: "plus on dépose, plus les taches s'élargissent, alors que l'écart entre les centres ne change pas : la résolution diminue. On dépose le plus petit volume dont la couleur reste visible, ici 1 à 3 µL." });
      return rows;
    },
  },
];

export const CHIMIE: TP[] = [...redox, ...polarimetres, ...ccms];
