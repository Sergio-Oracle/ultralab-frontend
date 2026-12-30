import { REACTIONS, equilibre, type Conditions } from "../sim/equilibre";
import { step, type Attendu, type TP } from "./types";

const CH = "chimie";
const f = (x: number, d = 2) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
const [EST, NO2, NH3] = REACTIONS;
const base: Conditions = { tC: 25, V: 10, n0: 1, exces: 0, produit: 0 };
const pct = (x: number, d = 1) => `${f(x * 100, d)} %`;
/** Écriture de K sans exposant pour les valeurs raisonnables. */
const K = (x: number) => (x >= 0.01 && x < 1000 ? f(x, x < 1 ? 4 : 2) : x.toExponential(2).replace(".", ",").replace("e+", " × 10^").replace("e-", " × 10^−"));

export const EQUILIBRE: TP[] = [
  {
    id: "eq-01-constante-esterification",
    lab: CH, niveau: "L1", duree: 40, equipment: "equilibre-chimique",
    titre: "Estérification : constante d'équilibre et taux d'avancement",
    objectifs: ["Calculer une constante d'équilibre à partir d'un état d'équilibre", "Vérifier que K ne dépend pas des quantités de départ", "Distinguer la constante d'équilibre du taux d'avancement"],
    enonce: "Acide éthanoïque + éthanol ⇌ éthanoate d'éthyle + eau. Pars de 1 mol d'acide et 1 mol d'alcool, à 25 °C. Relève les quantités à l'équilibre et calcule K = (n_ester · n_eau) / (n_acide · n_alcool) (le volume s'élimine, car il y a autant de molécules de chaque côté de l'équation). Quel est le taux d'avancement ? Reprends avec 2 mol de chaque réactif : K et τ ont-ils changé ? Que remarques-tu sur les quantités à l'équilibre ? Compare le quotient de réaction initial Q (qui vaut 0) à K : dans quel sens se fait l'évolution ?",
    steps: [
      step("Relève les quantités à l'équilibre pour 1 mol de chaque réactif", "Ligne « État d'équilibre »."),
      step("Calcule K = (n_ester · n_eau) / (n_acide · n_alcool)", "Compare avec la ligne « Constante d'équilibre K°(T) »."),
      step("Relève le taux d'avancement τ", "Ligne « Taux d'avancement »."),
      step("Interprète le quotient initial Q et le sens d'évolution", "Ligne « Quotient de réaction initial Q »."),
      step("Passe à 2 mol de chaque réactif et recommence", "Réglage « Quantité de chaque réactif ».", ["n0", 2], ["n0", 2, 2]),
      step("Compare K et τ avec le cas précédent", "Les quantités d'équilibre ont doublé, pas K ni τ."),
    ],
    criteres: ["Quantités d'équilibre relevées", "K calculée et comparée à 4", "τ relevé", "Indépendance de K et τ vis-à-vis de la quantité de départ constatée"],
    solution: { n0: 2 },
    corrige: () => {
      const a = equilibre(EST, base), b = equilibre(EST, { ...base, n0: 2 });
      const kk = (e: ReturnType<typeof equilibre>) => (e.n[2] * e.n[3]) / (e.n[0] * e.n[1]);
      return [
        { label: "1 mol de chaque réactif : équilibre", value: `acide ${f(a.n[0], 3)} mol, alcool ${f(a.n[1], 3)} mol, ester ${f(a.n[2], 3)} mol, eau ${f(a.n[3], 3)} mol` },
        { label: "Constante calculée", value: `K = (${f(a.n[2], 3)} × ${f(a.n[3], 3)}) / (${f(a.n[0], 3)} × ${f(a.n[1], 3)}) = ${f(kk(a), 3)} (K° donnée par l'instrument : ${K(a.K)})` },
        { label: "Taux d'avancement", value: `τ = ${pct(a.tau, 2)} (ξ = ${f(a.xi, 4)} mol, ξmax = 1 mol)` },
        { label: "Sens d'évolution", value: `Q initial = 0 < K = 4 : évolution dans le sens direct (formation d'ester)` },
        { label: "2 mol de chaque réactif", value: `acide ${f(b.n[0], 3)} mol, alcool ${f(b.n[1], 3)} mol, ester ${f(b.n[2], 3)} mol, eau ${f(b.n[3], 3)} mol ; K = ${f(kk(b), 3)} ; τ = ${pct(b.tau, 2)}` },
        { label: "Conclusion", value: "les quantités d'équilibre sont proportionnelles aux quantités de départ (ici, elles doublent) ; la constante K et le taux d'avancement restent les mêmes, car Δν = 0 et le mélange reste stœchiométrique" },
      ];
    },
  },
  {
    id: "eq-02-deplacer-par-concentration",
    lab: CH, niveau: "L1", duree: 45, equipment: "equilibre-chimique",
    titre: "Déplacer un équilibre : excès de réactif et produits ajoutés",
    objectifs: ["Prévoir le sens d'évolution en comparant Q et K", "Améliorer un rendement par un excès de réactif", "Reconnaître un système déjà à l'équilibre (Q = K)"],
    enonce: "Pars de l'estérification avec 1 mol de chaque réactif. Ajoute 1, 2 puis 4 mol d'acide en excès : relève chaque fois la quantité d'alcool restante et le taux d'avancement (calculé par rapport à l'alcool, qui devient le réactif limitant). Que vaut le rendement ? Reviens à l'état sans excès et place au départ 1 mol d'ester et 1 mol d'eau : que devient le taux d'avancement ? Avec 2 mol d'ester et 2 mol d'eau au départ, le système évolue-t-il ? Explique avec Q et K.",
    steps: [
      step("Relève le taux d'avancement sans excès", "Ligne « Taux d'avancement »."),
      step("Ajoute 1 mol d'acide en excès et relève alcool restant et τ", "Réglage « Excès du premier réactif ».", ["exces", 1]),
      step("Passe à 2 puis 4 mol d'excès et relève de nouveau", "Même réglage.", ["exces", 2]),
      step("Reviens sans excès et place 1 mol d'ester et d'eau au départ", "Réglages « Excès du premier réactif » (0) et « Produits présents au départ » (1).", ["produit", 1]),
      step("Place 2 mol d'ester et d'eau au départ : le système évolue-t-il ?", "Compare Q initial à K.", ["produit", 2], ["produit", 2, 2]),
    ],
    criteres: ["Rendement relevé pour trois excès", "Sens du déplacement justifié par Q et K", "Effet des produits ajoutés interprété", "Cas Q = K reconnu"],
    solution: { produit: 2 },
    corrige: () => {
      const rows: Attendu[] = [0, 1, 2, 4].map((x) => {
        const e = equilibre(EST, { ...base, exces: x });
        return { label: `Excès d'acide de ${x} mol`, value: `alcool restant ${f(e.n[1], 3)} mol ; ester formé ${f(e.n[2], 3)} mol ; τ = ${pct(e.tau, 1)}` };
      });
      const p1 = equilibre(EST, { ...base, produit: 1 }), p2 = equilibre(EST, { ...base, produit: 2 });
      return [
        ...rows,
        { label: "Interprétation", value: "un excès de réactif rend Q inférieur à K plus longtemps : l'équilibre se déplace dans le sens direct, le rendement par rapport à l'alcool augmente (sans jamais atteindre 100 %)" },
        { label: "1 mol d'ester et d'eau au départ", value: `Q initial = 1 < K = 4 : évolution directe plus courte ; τ = ${pct(p1.tau, 1)} (il reste ${f(p1.n[2], 3)} mol d'ester à l'équilibre)` },
        { label: "2 mol d'ester et d'eau au départ", value: `Q initial = (2 × 2) / (1 × 1) = 4 = K : ξ = ${f(p2.xi, 3)} mol, le système ne bouge pas` },
      ];
    },
  },
  {
    id: "eq-03-temperature-van-t-hoff",
    lab: CH, niveau: "L2", duree: 50, equipment: "equilibre-chimique",
    titre: "Température et équilibre : N₂O₄ ⇌ 2 NO₂ et loi de van't Hoff",
    objectifs: ["Prévoir l'effet de la température sur un équilibre endothermique", "Calculer l'enthalpie de réaction à partir de deux constantes", "Relier l'avancement à la couleur du mélange gazeux"],
    enonce: "Choisis la dimérisation du dioxyde d'azote (1 mol de N₂O₄, 10 L). Relève K°, le taux d'avancement et la proportion de NO₂ (donc la couleur brune du gaz) à 0 °C, 25 °C et 100 °C. Dans quel sens se déplace l'équilibre quand on chauffe, et pourquoi la réaction directe est-elle endothermique ? Calcule ΔH° = R · ln(K₂/K₁) / (1/T₁ − 1/T₂) à partir des valeurs à 0 °C et 100 °C : retrouves-tu 57,2 kJ/mol ? Précise les limites de cette loi.",
    steps: [
      step("Choisis la réaction N₂O₄ ⇌ 2 NO₂", "Poussoir « Réaction ».", ["reaction", 1], ["reaction", 1, 1]),
      step("Mets 0 °C et relève K°, τ et la proportion de NO₂", "Réglage « Température ».", ["tC", 0]),
      step("Mets 25 °C puis relève de nouveau", "Même réglage.", ["tC", 25]),
      step("Mets 100 °C et relève de nouveau", "Même réglage.", ["tC", 100], ["tC", 100, 100]),
      step("Calcule ΔH° à partir de K° à 0 °C et à 100 °C", "T en kelvins : 273,15 K et 373,15 K."),
      step("Explique le sens du déplacement avec le signe de ΔH°", "Une réaction endothermique est favorisée par la chaleur."),
    ],
    criteres: ["Valeurs de K° et τ relevées à trois températures", "Sens de déplacement justifié", "ΔH° calculée et comparée à la valeur donnée", "Limites de la loi de van't Hoff citées"],
    solution: { reaction: 1, tC: 100 },
    corrige: () => {
      const e = [0, 25, 100].map((tC) => ({ tC, e: equilibre(NO2, { ...base, tC }) }));
      const h = (8.314462618 * Math.log(e[2].e.K / e[0].e.K)) / (1 / 273.15 - 1 / 373.15);
      const no2 = (x: ReturnType<typeof equilibre>) => (100 * x.n[1]) / (x.n[0] + x.n[1]);
      return [
        ...e.map(({ tC, e: x }) => ({ label: `${tC} °C`, value: `K° = ${K(x.K)} ; τ = ${pct(x.tau, 1)} ; ${f(no2(x), 1)} % des molécules sont du NO₂ brun` })),
        { label: "Enthalpie de réaction", value: `ΔH° = R·ln(K₂/K₁) / (1/T₁ − 1/T₂) = ${f(h / 1000, 1)} kJ/mol (valeur de l'instrument : 57,2 kJ/mol)` },
        { label: "Sens du déplacement", value: "ΔH° > 0 : la réaction directe absorbe de la chaleur ; chauffer favorise le sens direct, donc plus de NO₂ (le gaz brunit)" },
        { label: "Limites", value: "ΔH° est supposée constante entre 0 et 500 °C alors qu'elle varie avec T ; les gaz sont supposés parfaits ; à 100 °C et 10 L la pression dépasse 5 bar, un gaz réel s'écarterait un peu" },
      ];
    },
  },
  {
    id: "eq-04-pression-ammoniac",
    lab: CH, niveau: "L2", duree: 50, equipment: "equilibre-chimique",
    titre: "Pression, volume et température : la synthèse de l'ammoniac",
    objectifs: ["Prévoir l'effet de la pression d'après la variation du nombre de moles de gaz", "Comparer l'effet de la température et de la pression sur le rendement", "Reconnaître qu'un équilibre sans variation de moles de gaz est insensible au volume"],
    enonce: "N₂ + 3 H₂ ⇌ 2 NH₃, avec 1 mol de N₂ et 3 mol de H₂ au départ. À 10 L, compare 200 °C et 400 °C : que devient le taux d'avancement ? Reste à 400 °C et relève τ et la pression totale pour 20 L, 10 L, puis 2 L. Pourquoi comprimer favorise-t-il l'ammoniac ? Le procédé industriel travaille vers 400–500 °C et plus de 150 bar : pourquoi chauffer alors que cela défavorise l'équilibre ? Enfin, choisis l'estérification et compare τ à 2 L et à 20 L : que constates-tu et pourquoi ?",
    steps: [
      step("Choisis la synthèse de l'ammoniac", "Poussoir « Réaction ».", ["reaction", 2]),
      step("À 10 L, relève τ à 200 °C", "Réglage « Température ».", ["tC", 200]),
      step("Passe à 400 °C et relève τ", "Même réglage.", ["tC", 400], ["tC", 400, 400]),
      step("À 400 °C, relève τ et la pression pour 20 L, 10 L et 2 L", "Réglage « Volume ».", ["V", 2]),
      step("Explique l'effet de la pression avec la variation du nombre de moles de gaz", "Δν = 2 − (1 + 3) = −2."),
      step("Pourquoi industriellement chauffe-t-on malgré tout ?", "Pense à la vitesse de réaction, que l'instrument ne modélise pas."),
      step("Choisis l'estérification et compare τ à 2 L et à 20 L", "Poussoir « Réaction » : 0.", ["reaction", 0]),
    ],
    criteres: ["Effet de la température relevé", "Effet du volume relevé pour trois valeurs", "Lien avec Δν expliqué", "Compromis industriel température / vitesse évoqué", "Insensibilité de l'estérification au volume constatée"],
    solution: { reaction: 2, tC: 400, V: 2 },
    corrige: () => {
      const t = (tC: number, V: number) => equilibre(NH3, { ...base, tC, V });
      const rows: Attendu[] = [20, 10, 2].map((V) => ({ label: `400 °C, ${V} L`, value: `τ = ${pct(t(400, V).tau, 1)} ; NH₃ ${f(t(400, V).n[2], 3)} mol ; pression totale ${f(t(400, V).pTot, 1)} bar` }));
      const e2 = equilibre(EST, { ...base, V: 2 }), e20 = equilibre(EST, { ...base, V: 20 });
      return [
        { label: "10 L, effet de la température", value: `200 °C : τ = ${pct(t(200, 10).tau, 1)} (K° = ${K(t(200, 10).K)}) ; 400 °C : τ = ${pct(t(400, 10).tau, 1)} (K° = ${K(t(400, 10).K)}) : la réaction est exothermique, chauffer la défavorise` },
        ...rows,
        { label: "Pourquoi la pression aide", value: "le sens direct diminue de 2 le nombre de moles de gaz (4 → 2) ; en réduisant le volume d'un facteur α, toutes les pressions partielles sont multipliées par α et Q = p(NH₃)² / (p(N₂)·p(H₂)³) est multiplié par α⁻² : Q devient inférieur à K, le système évolue dans le sens direct, celui qui a le moins de moles de gaz" },
        { label: "Pourquoi on chauffe quand même", value: "à basse température l'équilibre est favorable (K° énorme à 25 °C) mais la réaction est beaucoup trop lente ; l'industrie cherche un compromis (catalyseur, 400–500 °C) et compense la perte de rendement par la pression" },
        { label: "Estérification : 2 L et 20 L", value: `τ = ${pct(e2.tau, 2)} et ${pct(e20.tau, 2)} : identiques, car Δν = 0 (2 mol de réactifs, 2 mol de produits), le volume s'élimine dans Q` },
      ];
    },
  },
];
