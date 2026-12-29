import { linearFit } from "../sim/metrology";
import {
  B_H, HALL_GAIN, M_ANNONCE, WHEAT_RX, TRANSFO_CHARGE,
  champAxe, champTheorique, helm, transfo, wheat, r3,
  type HelmSetup, type TransfoSetup, type WheatSetup,
} from "../sim/elec";
import { nb, step, type Attendu, type TP } from "./types";

const PH = "physique";
const sg = (x: number, d = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${nb(Math.abs(x), d)}`;
const ohm = (x: number, d = 5) => `${nb(x, d)} Ω`;

/* ------------------------------------------------------------------ pont de Wheatstone */
const W = (o: Partial<WheatSetup>): WheatSetup => ({ rx: 1, ratio: 1, a: 20, f: 0, E: 4, cal: 0, perm: 0, ...o });
/** Décades (a, f) les plus proches de R₃. */
const dec = (R: number): { a: number; f: number } => {
  const a = Math.floor(R / 10);
  return { a, f: Math.min(99, Math.round((R - 10 * a) / 0.1)) };
};
/** Plage de R₃ (au 0,1 Ω) où le galvanomètre n'indique rien. */
const nul = (s: Partial<WheatSetup>): { lo: number; hi: number } => {
  const eq = wheat(W(s)).R3eq;
  const xs: number[] = [];
  for (let R = Math.max(0, eq - 15); R <= eq + 15; R += 0.1) {
    const d = dec(R);
    if (Math.abs(r3(W({ ...s, ...d })) - R) < 0.05 && Math.abs(wheat(W({ ...s, ...d })).Ilu) < 1e-12) xs.push(r3(W({ ...s, ...d })));
  }
  return { lo: xs[0] ?? eq, hi: xs[xs.length - 1] ?? eq };
};
const wheats: TP[] = [
  {
    id: "wheat-01-mesure-de-rx",
    lab: PH, niveau: "L1", duree: 40, equipment: "pont-wheatstone",
    titre: "Mesurer une résistance au pont de Wheatstone",
    objectifs: ["Équilibrer un pont avec une boîte à décades", "Appliquer Rx = R₃·R₁/R₂", "Estimer l'incertitude liée à la sensibilité du galvanomètre"],
    enonce: "Avec la résistance B et le rapport R₁/R₂ = 1, règle R₃ jusqu'à ce que le galvanomètre sensible n'indique plus rien : commence par la décade des dizaines d'ohms (le courant change de signe de part et d'autre de l'équilibre), puis affine avec la décade des dixièmes. Note l'intervalle de valeurs de R₃ pour lequel l'aiguille reste à zéro, prends son milieu, et déduis Rx. Calcule l'incertitude en combinant la largeur de l'intervalle et la précision de 0,2 % sur le rapport des bras.",
    steps: [
      step("Choisis la résistance B et le rapport 1", "Réglages « Résistance inconnue » et « Rapport des bras ».", ["rx", 1]),
      step("Trouve les deux valeurs de R₃ entre lesquelles le courant change de signe", "Utilise la décade des dizaines d'ohms.", ["a", 30]),
      step("Affine avec la décade des dixièmes d'ohm", "Cherche l'intervalle où le galvanomètre indique zéro."),
      step("Calcule Rx = R₃·R₁/R₂ et son incertitude", "Combine la largeur de l'intervalle et 0,2 % sur le rapport."),
    ],
    criteres: ["Courant de signe opposé de part et d'autre de l'équilibre repéré", "Intervalle d'équilibre relevé", "Rx calculée", "Incertitude composée"],
    solution: { a: dec(wheat(W({})).R3eq).a, f: dec(wheat(W({})).R3eq).f },
    corrige: () => {
      const n = nul({});
      const mid = (n.lo + n.hi) / 2;
      return [
        { label: "Intervalle de R₃ où le galvanomètre indique zéro", value: `de ${ohm(n.lo)} à ${ohm(n.hi)}` },
        { label: "Rx = R₃ × 1", value: `${ohm(mid)} (incertitude de lecture ± ${nb((n.hi - n.lo) / 2 + 0.05, 2)} Ω, plus 0,2 % sur le rapport)` },
        { label: "Valeur réelle du modèle", value: ohm(WHEAT_RX[1].R) },
      ];
    },
  },
  {
    id: "wheat-02-sensibilite",
    lab: PH, niveau: "L2", duree: 50, equipment: "pont-wheatstone",
    titre: "Sensibilité du pont : tension et galvanomètre",
    objectifs: ["Définir la sensibilité du pont (µA par ohm de déséquilibre)", "Montrer qu'elle augmente avec la tension d'alimentation", "En déduire l'incertitude sur R₃"],
    enonce: "Trouve l'équilibre pour la résistance B avec le rapport 1. Décale ensuite R₃ de exactement 1,0 Ω (décade des dixièmes : +10 crans) et relève le courant dans le galvanomètre pour E = 2, 4, 8 et 12 V. Calcule la sensibilité S = I/ΔR₃ en µA/Ω. Déduis la variation minimale de R₃ détectable avec la résolution du galvanomètre (0,5 µA) pour chaque tension. Pourquoi ne pas toujours choisir 12 V ?",
    steps: [
      step("Trouve l'équilibre à 4 V", "Décades « dizaines » et « dixièmes ».", ["E", 4]),
      step("Décale R₃ de 1 Ω (+10 crans de dixièmes) et note le courant", "Réglage « dixièmes d'ohm »."),
      step("Refais pour 2 V, 8 V et 12 V", "Réglage « Tension d'alimentation ».", ["E", 8]),
      step("Calcule S pour chaque tension et le ΔR₃ minimal", "ΔR₃ min = résolution / S."),
      step("Discute le choix de la tension", "Pense à l'échauffement des résistances."),
    ],
    criteres: ["Courant relevé pour quatre tensions", "Sensibilité calculée", "ΔR₃ minimal déduit", "Compromis tension / échauffement discuté"],
    solution: { E: 8 },
    corrige: () => {
      const eq = wheat(W({})).R3eq;
      const d = dec(Math.round(eq * 10) / 10);
      const base = r3(W(d));
      const d2 = dec(base + 1);
      return [2, 4, 8, 12].map((E): Attendu => {
        const I = wheat(W({ ...d2, E })).Ilu;
        const I0 = wheat(W({ ...d, E })).Ilu;
        const S = Math.abs(I - I0) * 1e6 / (r3(W(d2)) - base);
        return { label: `E = ${E} V`, value: `courant à +1 Ω : ${nb(Math.abs(I) * 1e6, 3)} µA, S ≈ ${nb(S, 3)} µA/Ω, ΔR₃ minimal ≈ ${nb(0.5 / S, 2)} Ω` };
      });
    },
  },
  {
    id: "wheat-03-echauffement",
    lab: PH, niveau: "L3", duree: 45, equipment: "pont-wheatstone",
    titre: "Échauffement d'une résistance de cuivre dans le pont",
    objectifs: ["Observer qu'une forte tension change la valeur mesurée", "Relier l'écart à la puissance dissipée", "Choisir une tension compatible avec la précision visée"],
    enonce: "Avec la résistance A (bobinée en cuivre, coefficient de température environ 0,4 %/K), rapport 1, trouve l'équilibre à E = 2 V puis à E = 12 V. Compare les deux valeurs de R₃ à l'équilibre. Calcule la puissance dissipée dans Rx à 12 V et l'échauffement correspondant (résistance thermique de 25 K/W). Refais avec la résistance B (film métallique) : pourquoi l'effet est-il quasi nul ?",
    steps: [
      step("Choisis la résistance A", "Réglage « Résistance inconnue ».", ["rx", 0], ["rx", 0, 0]),
      step("Trouve l'équilibre à 2 V", "Réglage « Tension d'alimentation ».", ["E", 2]),
      step("Trouve l'équilibre à 12 V", "Réglage « Tension d'alimentation ».", ["E", 12]),
      step("Compare les deux valeurs de R₃ et calcule la puissance", "P = (E/2Rx)²·Rx."),
      step("Refais avec la résistance B", "Elle ne dérive presque pas."),
    ],
    criteres: ["Deux équilibres relevés pour A", "Écart de R₃ calculé", "Puissance et échauffement estimés", "Comparaison avec la résistance B"],
    solution: { rx: 0, E: 12 },
    corrige: () => {
      const rows: Attendu[] = [];
      for (const rx of [0, 1]) for (const E of [2, 12]) {
        const w = wheat(W({ rx, E, ...dec(WHEAT_RX[rx].R / 0.9985) }));
        rows.push({ label: `${WHEAT_RX[rx].name.split(" (")[0]}, ${E} V`, value: `R₃ à l'équilibre ${ohm(w.R3eq)}, échauffement ${nb(w.dT, 2)} K` });
      }
      return rows;
    },
  },
  {
    id: "wheat-04-permutation",
    lab: PH, niveau: "L3", duree: 50, equipment: "pont-wheatstone",
    titre: "Éliminer l'erreur des bras par permutation",
    objectifs: ["Mesurer Rx avec le montage normal puis permuté", "Montrer que Rx² = R₃·R₃'", "Constater la disparition de l'erreur de rapport"],
    enonce: "Avec la résistance B et le rapport 1, mesure R₃ à l'équilibre dans le montage normal. Permute alors R₁ et R₂ et refais l'équilibre : tu obtiens R₃'. Les rapports des bras ne sont exacts qu'à 0,2 % : montre que Rx = √(R₃·R₃') est indépendant de cette erreur. Compare Rx obtenue par la formule simple et par la formule de permutation, avec leurs incertitudes. Laquelle est la plus fiable ?",
    steps: [
      step("Montage normal : trouve l'équilibre", "Décades « dizaines » et « dixièmes ».", ["perm", 0]),
      step("Permute R₁ et R₂", "Réglage « Montage des bras ».", ["perm", 1]),
      step("Trouve le nouvel équilibre", "R₃ change de quelques dixièmes d'ohm."),
      step("Calcule √(R₃·R₃') et compare à R₃ seul", "Quel est l'écart relatif ?"),
    ],
    criteres: ["Deux équilibres relevés", "Rx par permutation calculée", "Comparaison à la formule simple", "Incertitude discutée"],
    solution: { perm: 1, a: dec(wheat(W({ perm: 1 })).R3eq).a, f: dec(wheat(W({ perm: 1 })).R3eq).f },
    corrige: () => {
      const a = wheat(W({})).R3eq, b = wheat(W({ perm: 1 })).R3eq;
      return [
        { label: "R₃ dans le montage normal", value: ohm(a) },
        { label: "R₃' dans le montage permuté", value: ohm(b) },
        { label: "Rx = R₃ (formule simple)", value: `${ohm(a)}, soit ${sg(((a - WHEAT_RX[1].R) / WHEAT_RX[1].R) * 100, 2)} % par rapport à la valeur du modèle` },
        { label: "Rx = √(R₃·R₃')", value: `${ohm(Math.sqrt(a * b))} (valeur du modèle ${ohm(WHEAT_RX[1].R)})` },
      ];
    },
  },
];

/* ------------------------------------------------------------------ bobines de Helmholtz */
const H = (o: Partial<HelmSetup>): HelmSetup => ({ mode: 0, geo: 1, I: 1, x: 0, zero: 0, ...o });
const mT = (x: number, d = 4) => `${nb(x * 1000, d)} mT`;
const bobines: TP[] = [
  {
    id: "helm-01-champ-au-centre",
    lab: PH, niveau: "L2", duree: 50, equipment: "helmholtz",
    titre: "Champ au centre des bobines de Helmholtz : B = f(I)",
    objectifs: ["Faire le zéro du teslamètre", "Vérifier la proportionnalité de B et I", "Comparer la pente à la valeur théorique avec les données annoncées"],
    enonce: "Fais le zéro du teslamètre (sonde hors des bobines : active l'option « Zéro fait »), place la sonde au centre du montage de Helmholtz et relève B pour I = 0,4 ; 0,8 ; 1,2 ; 1,6 et 2,0 A. Trace B en fonction de I, ajuste une droite. Compare la pente à la valeur théorique B/I = (4/5)^(3/2)·μ₀·N/R avec N = 130 et R = 15,0 cm. L'écart est-il compatible avec les incertitudes que tu peux estimer ? Quelles erreurs systématiques soupçonnes-tu (rayon des bobines, gain de la sonde) ?",
    steps: [
      step("Fais le zéro du teslamètre", "Réglage « Zéro du teslamètre ».", ["zero", 1], ["zero", 1, 1]),
      step("Place la sonde au centre", "Position 0 cm.", ["x", 0]),
      step("Relève B pour cinq courants de 0,4 à 2,0 A", "Réglage « Courant dans les bobines ».", ["I", 0.4]),
      step("Ajuste B = k·I et compare à la théorie", "k théorique = (4/5)^(3/2)·μ₀·N/R."),
      step("Discute l'écart", "Rayon réel des bobines et gain de la sonde."),
    ],
    criteres: ["Zéro fait avant les mesures", "Cinq mesures relevées", "Pente ajustée", "Écart à la théorie discuté"],
    solution: { zero: 1, I: 2 },
    corrige: () => {
      const Is = [0.4, 0.8, 1.2, 1.6, 2];
      const y = Is.map((I) => helm(H({ I, zero: 1 })).lu!);
      const f = linearFit(Is, y);
      const th = champTheorique(1, 1, 0);
      return [
        ...Is.map((I, i): Attendu => ({ label: `${nb(I, 2)} A`, value: mT(y[i]) })),
        { label: "Pente ajustée B/I", value: `${nb(f.slope * 1000, 4)} mT/A` },
        { label: "Valeur théorique avec R = 15,0 cm", value: `${nb(th * 1000, 4)} mT/A` },
        { label: "Écart relatif", value: `${sg(((f.slope - th) / th) * 100, 2)} % (le rayon réel est de 15,4 cm : champ vrai ${nb(champAxe(1, 1, 0) * 1000, 4)} mT/A ; la sonde lit 1,2 % de trop)` },
      ];
    },
  },
  {
    id: "helm-02-profil-axial",
    lab: PH, niveau: "L2", duree: 60, equipment: "helmholtz",
    titre: "Profil du champ sur l'axe : une bobine, puis Helmholtz",
    objectifs: ["Mesurer B(x) le long de l'axe", "Voir pourquoi la distance R rend le champ uniforme", "Définir un domaine d'uniformité à 1 %"],
    enonce: "Avec le zéro fait et I = 2,0 A, mesure B pour x = 0 ; 3 ; 6 ; 9 ; 12 cm avec une seule bobine, puis avec les deux bobines à la distance R. Calcule B(x)/B(0) dans les deux cas. Jusqu'à quelle distance du centre le champ reste-t-il uniforme à 1 % ? Que se passe-t-il si les bobines sont écartées de 2R ?",
    steps: [
      step("Fais le zéro et règle 2,0 A", "Réglages « Zéro du teslamètre » et « Courant ».", ["I", 2]),
      step("Une seule bobine : mesure aux cinq positions", "Réglage « Bobines » puis « Position de la sonde ».", ["geo", 0]),
      step("Deux bobines à la distance R : mesure aux cinq positions", "Réglage « Bobines ».", ["geo", 1]),
      step("Calcule B(x)/B(0) dans les deux cas", "Quel est le domaine d'uniformité à 1 % ?"),
      step("Essaie l'écartement 2R", "Réglage « Bobines ».", ["geo", 2]),
    ],
    criteres: ["Dix mesures relevées", "Rapports B(x)/B(0)", "Domaine d'uniformité à 1 %", "Cas 2R interprété"],
    solution: { zero: 1, I: 2, geo: 1 },
    corrige: () => {
      const xs = [0, 3, 6, 9, 12];
      return [0, 1, 2].map((geo): Attendu => {
        const v = xs.map((x) => helm(H({ geo, I: 2, x, zero: 1 })).lu!);
        return { label: ["Une seule bobine", "Deux bobines à R", "Deux bobines à 2R"][geo], value: v.map((b, i) => `${xs[i]} cm : ${mT(b, 3)} (${nb((b / v[0]) * 100, 3)} %)`).join(" ; ") };
      });
    },
  },
  {
    id: "helm-03-champ-terrestre",
    lab: PH, niveau: "L3", duree: 50, equipment: "helmholtz",
    titre: "Composante horizontale du champ terrestre par la boussole",
    objectifs: ["Utiliser la loi des tangentes tan α = B/BH", "Choisir le courant qui donne la meilleure précision", "Estimer BH avec son incertitude"],
    enonce: "Passe en mode boussole, bobines de Helmholtz. Relève l'angle α pour des courants de 10, 20, 30, 40 et 50 mA. Trace tan α en fonction de I : la pente vaut k/BH où k = B/I est la valeur théorique au centre. Déduis BH et compare à la valeur attendue (environ 31 µT à Dakar). Explique pourquoi l'incertitude relative sur BH est minimale vers 45° et très grande près de 90°.",
    steps: [
      step("Passe en mode boussole", "Réglage « Appareil de mesure ».", ["mode", 1], ["mode", 1, 1]),
      step("Relève α pour cinq courants de 10 à 50 mA", "Réglage « Courant dans les bobines ».", ["I", 0.04]),
      step("Trace tan α en fonction de I et ajuste", "Passe par l'origine."),
      step("Déduis BH = k/pente", "k = (4/5)^(3/2)·μ₀·N/R."),
      step("Explique le choix de l'angle", "Dérive tan α par rapport à α."),
    ],
    criteres: ["Cinq angles relevés", "tan α ajusté en fonction de I", "BH calculé", "Choix de l'angle justifié"],
    solution: { mode: 1, I: 0.04 },
    corrige: () => {
      const Is = [0.01, 0.02, 0.03, 0.04, 0.05];
      const a = Is.map((I) => helm(H({ mode: 1, I })).angle!);
      const f = linearFit(Is, a.map((x) => Math.tan((x * Math.PI) / 180)));
      const k = champTheorique(1, 1, 0);
      const kv = champAxe(1, 1, 0);
      return [
        ...Is.map((I, i): Attendu => ({ label: `${nb(I * 1000, 3)} mA`, value: `α = ${a[i]}°` })),
        { label: "Pente de tan α en fonction de I", value: `${nb(f.slope, 4)} A⁻¹` },
        { label: "BH avec k théorique (R = 15,0 cm)", value: `${nb((k / f.slope) * 1e6, 3)} µT` },
        { label: "BH avec k réel (R = 15,4 cm)", value: `${nb((kv / f.slope) * 1e6, 3)} µT (valeur du modèle ${nb(B_H * 1e6, 3)} µT)` },
      ];
    },
  },
  {
    id: "helm-04-defauts-du-teslametre",
    lab: PH, niveau: "L3", duree: 45, equipment: "helmholtz",
    titre: "Défaut de zéro et erreur de gain d'un teslamètre",
    objectifs: ["Mesurer le défaut de zéro avec courant nul", "Séparer zéro et gain par une régression", "Mesurer l'erreur relative sur un faible champ"],
    enonce: "Sans faire le zéro du teslamètre, relève B pour I = 0 ; 0,4 ; 0,8 ; 1,2 ; 1,6 et 2,0 A au centre des bobines de Helmholtz. Ajuste B = a·I + b. L'ordonnée b est le défaut de zéro de la sonde. La pente a diffère de la valeur théorique (avec le rayon réel de 15,4 cm) : calcule le rapport, c'est l'erreur de gain. Quelle erreur relative commet-on à I = 0,4 A si on oublie le zéro ?",
    steps: [
      step("Vérifie que le zéro n'est pas fait", "Réglage « Zéro du teslamètre ».", ["zero", 0]),
      step("Relève B pour six courants de 0 à 2,0 A", "Réglage « Courant dans les bobines »."),
      step("Ajuste B = a·I + b", "b est le défaut de zéro."),
      step("Calcule l'erreur de gain", "a / valeur théorique avec le rayon réel."),
      step("Chiffre l'erreur à 0,4 A si on oublie le zéro", "(B lu − B vrai)/B vrai."),
    ],
    criteres: ["Six mesures sans zéro", "Défaut de zéro déduit de b", "Erreur de gain calculée", "Erreur à faible champ chiffrée"],
    solution: { zero: 0, I: 2 },
    corrige: () => {
      const Is = [0, 0.4, 0.8, 1.2, 1.6, 2];
      const y = Is.map((I) => helm(H({ I, zero: 0 })).lu!);
      const f = linearFit(Is, y);
      const kv = champAxe(1, 1, 0);
      return [
        { label: "Droite B = a·I + b", value: `a = ${nb(f.slope * 1000, 4)} mT/A, b = ${nb(f.intercept * 1000, 3)} mT` },
        { label: "Erreur de gain a / (B/I réel)", value: `${nb(f.slope / kv, 4)} (modèle : ${nb(HALL_GAIN, 4)})` },
        { label: "Erreur relative à 0,4 A sans zéro", value: `${sg(((y[1] - champAxe(1, 0.4, 0)) / champAxe(1, 0.4, 0)) * 100, 3)} %` },
      ];
    },
  },
];

/* ------------------------------------------------------------------ transformateur */
const T = (o: Partial<TransfoSetup>): TransfoSetup => ({ U1: 100, charge: 0, ...o });
const transfos: TP[] = [
  {
    id: "transfo-01-rapport-de-transformation",
    lab: PH, niveau: "L2", duree: 40, equipment: "transformateur",
    titre: "Rapport de transformation à vide",
    objectifs: ["Mesurer U₂ à vide pour plusieurs U₁", "Déduire le rapport réel de transformation", "Le comparer au rapport annoncé 12/230"],
    enonce: "À vide, relève U₂ pour U₁ = 50, 100, 150, 200 et 230 V. Trace U₂ en fonction de U₁ et ajuste une droite : la pente est le rapport de transformation m. Compare à 12/230 = 0,0522. Que penses-tu de la mention « 230 V / 12 V » ? Pourquoi U₂ à vide est-il légèrement supérieur à la tension de sortie annoncée en charge ?",
    steps: [
      step("Mets le secondaire à vide", "Réglage « Charge au secondaire ».", ["charge", 0]),
      step("Relève U₂ pour cinq valeurs de U₁", "Réglage « Tension d'alimentation U₁ ».", ["U1", 50]),
      step("Ajuste U₂ = m·U₁", "m est la pente."),
      step("Compare à 12/230", "Écart relatif."),
    ],
    criteres: ["Cinq mesures à vide", "Pente ajustée", "Rapport comparé à l'annoncé", "Interprétation de la mention « 12 V »"],
    solution: { U1: 230 },
    corrige: () => {
      const Us = [50, 100, 150, 200, 230];
      const r = Us.map((U1) => transfo(T({ U1 })));
      const f = linearFit(r.map((x) => x.U1), r.map((x) => x.U2));
      return [
        ...Us.map((U, i): Attendu => ({ label: `U₁ = ${U} V`, value: `U₂ = ${nb(r[i].U2, 4)} V` })),
        { label: "Pente m", value: `${nb(f.slope, 4)} (annoncé ${nb(M_ANNONCE, 4)} : ${sg(((f.slope - M_ANNONCE) / M_ANNONCE) * 100, 2)} %)` },
        { label: "À 230 V à vide", value: `U₂ = ${nb(r[4].U2, 4)} V : la tension baisse en charge (chute dans les enroulements), la mention 12 V est la tension en charge nominale` },
      ];
    },
  },
  {
    id: "transfo-02-essai-a-vide",
    lab: PH, niveau: "L3", duree: 50, equipment: "transformateur",
    titre: "Essai à vide : pertes fer et saturation",
    objectifs: ["Mesurer la puissance absorbée à vide", "Montrer que les pertes fer sont proportionnelles à U₁²", "Observer la saturation du noyau"],
    enonce: "À vide, relève U₁, I₁ et P₁ pour U₁ = 60, 100, 140, 180, 230 et 250 V. À vide, la puissance absorbée est la puissance perdue dans le fer. Trace P₁ en fonction de U₁² et ajuste une droite : la pente donne la résistance équivalente des pertes fer Rfe = 1/pente. Calcule aussi cos φ₀ = P₁/(U₁·I₁). Que se passe-t-il pour I₁ au-dessus de 230 V ?",
    steps: [
      step("Mets le secondaire à vide", "Réglage « Charge au secondaire ».", ["charge", 0]),
      step("Relève U₁, I₁ et P₁ pour six tensions de 60 à 250 V", "Réglage « Tension d'alimentation U₁ ».", ["U1", 60]),
      step("Trace P₁ en fonction de U₁² et ajuste", "Rfe = 1/pente."),
      step("Calcule cos φ₀ pour chaque tension", "cos φ₀ = P₁/(U₁·I₁)."),
      step("Commente le courant au-dessus de 230 V", "Que devient le rapport I₁/U₁ ?"),
    ],
    criteres: ["Six mesures à vide", "P₁ en fonction de U₁² ajustée", "Rfe et cos φ₀ calculés", "Saturation commentée"],
    solution: { U1: 250 },
    corrige: () => {
      const Us = [60, 100, 140, 180, 230, 250];
      const r = Us.map((U1) => transfo(T({ U1 })));
      const f = linearFit(r.slice(0, 5).map((x) => x.U1 ** 2), r.slice(0, 5).map((x) => x.P1));
      return [
        ...Us.map((U, i): Attendu => ({ label: `U₁ = ${U} V`, value: `I₁ = ${nb(r[i].I1 * 1000, 3)} mA, P₁ = ${nb(r[i].P1, 3)} W, cos φ₀ = ${nb(r[i].P1 / (r[i].U1 * r[i].I1), 2)}` })),
        { label: "Rfe = 1/pente (60 à 230 V)", value: `${nb(1 / f.slope / 1000, 3)} kΩ (valeur du modèle 17 kΩ)` },
        { label: "Courant à 250 V par rapport à 230 V", value: `×${nb(r[5].I1 / r[4].I1, 3)} : le noyau sature, la proportionnalité disparaît` },
      ];
    },
  },
  {
    id: "transfo-03-essai-en-court-circuit",
    lab: PH, niveau: "L3", duree: 50, equipment: "transformateur",
    titre: "Essai en court-circuit : pertes cuivre et impédance",
    objectifs: ["Réaliser l'essai sous tension réduite", "Déduire la résistance et la réactance ramenées au primaire", "Calculer la chute de tension relative"],
    enonce: "Mets le secondaire en court-circuit et augmente lentement U₁ à 5, 10 et 15 V (jamais plus de 25 V, le courant dépasserait le courant nominal). Relève I₁ et P₁. La puissance absorbée est celle des pertes cuivre : Rcc = P₁/I₁². Calcule aussi Zcc = U₁/I₁ et Xcc = √(Zcc² − Rcc²). Déduis la tension de court-circuit relative ucc = Zcc·I₁nom/U₁nom pour le courant nominal de 0,217 A et la tension nominale de 230 V.",
    steps: [
      step("Mets le secondaire en court-circuit", "Réglage « Charge au secondaire ».", ["charge", 1], ["charge", 1, 1]),
      step("Règle U₁ à 5 V puis 10 V puis 15 V et relève I₁ et P₁", "Réglage « Tension d'alimentation U₁ ».", ["U1", 10]),
      step("Calcule Rcc = P₁/I₁² et Zcc = U₁/I₁", "Pour chaque tension."),
      step("Déduis Xcc et ucc", "ucc = Zcc·I₁nom/U₁nom."),
    ],
    criteres: ["Trois mesures sous faible tension", "Rcc, Zcc et Xcc calculés", "ucc en pourcentage", "Précaution sur la tension justifiée"],
    solution: { charge: 1, U1: 15 },
    corrige: () =>
      ([5, 10, 15].map((U1): Attendu => {
        const r = transfo(T({ U1, charge: 1 }));
        const Z = r.U1 / r.I1, Rr = r.P1 / r.I1 ** 2;
        return { label: `U₁ = ${U1} V`, value: `I₁ = ${nb(r.I1 * 1000, 3)} mA, P₁ = ${nb(r.P1, 3)} W, Zcc = ${nb(Z, 3)} Ω, Rcc = ${nb(Rr, 3)} Ω, Xcc = ${nb(Math.sqrt(Math.max(0, Z * Z - Rr * Rr)), 3)} Ω, ucc = ${nb(((Z * 0.217) / 230) * 100, 3)} %` };
      }) as Attendu[]).concat([{ label: "Précision", value: "à 5 V les incertitudes des appareils (± 0,05 W, ± 1,5 mA) rendent Rcc et Xcc peu fiables : privilégie 10 à 15 V ; la valeur du modèle est Zcc ≈ 62 Ω" }]),
  },
  {
    id: "transfo-04-rendement",
    lab: PH, niveau: "L3", duree: 60, equipment: "transformateur",
    titre: "Rendement et chute de tension en charge",
    objectifs: ["Calculer le rendement η = P₂/P₁", "Mesurer la chute de tension en charge", "Repérer le maximum de rendement"],
    enonce: "Alimente le primaire sous 230 V et charge le secondaire avec 100, 47, 22, 10, 4,7 puis 2,2 Ω. Pour chaque charge, relève U₂, I₂, P₁ et P₂, et calcule le rendement et la chute de tension relative (U₂ à vide − U₂)/U₂ à vide. Trace η en fonction de P₂. Où est le maximum ? Quelle relation lie à ce moment les pertes fer et les pertes cuivre ? Quelles charges sont des surcharges ?",
    steps: [
      step("Règle U₁ à 230 V", "Réglage « Tension d'alimentation U₁ ».", ["U1", 230], ["U1", 230, 230]),
      step("Relève U₂ à vide", "Charge à vide : référence pour la chute de tension.", ["charge", 0]),
      step("Relève U₂, I₂, P₁ et P₂ pour six charges de 100 à 2,2 Ω", "Réglage « Charge au secondaire ».", ["charge", 2]),
      step("Calcule η et la chute de tension pour chaque charge", "η = P₂/P₁."),
      step("Repère le maximum et les surcharges", "Compare pertes fer et pertes cuivre au maximum."),
    ],
    criteres: ["Six charges mesurées", "Rendement calculé", "Chute de tension calculée", "Maximum de rendement interprété"],
    solution: { U1: 230, charge: 5 },
    corrige: () => {
      const v = transfo(T({ U1: 230, charge: 0 }));
      return [2, 3, 4, 5, 6, 7].map((charge): Attendu => {
        const r = transfo(T({ U1: 230, charge }));
        return { label: TRANSFO_CHARGE[charge], value: `U₂ = ${nb(r.U2, 4)} V (chute ${nb(((v.U2 - r.U2) / v.U2) * 100, 3)} %), P₁ = ${nb(r.P1, 3)} W, P₂ = ${nb(r.P2, 3)} W, η = ${nb((r.P2 / r.P1) * 100, 3)} %${r.warn ? ", SURCHARGE" : ""}` };
      });
    },
  },
];

export const ELECTRICITE: TP[] = [...wheats, ...bobines, ...transfos];


