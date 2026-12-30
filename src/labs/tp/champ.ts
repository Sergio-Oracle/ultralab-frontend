import { K_COULOMB, champ, charges, pointNeutre, potentiel } from "../sim/champ";
import { step, type Attendu, type TP } from "./types";

const PH = "physique";
const f = (x: number, d = 2) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
/** Champ et potentiel pour des charges en nC, d et la sonde en cm. */
const at = (q1: number, q2: number, d: number, px: number, py: number) => {
  const cs = charges(q1, q2, d);
  return { cs, ...champ(cs, px / 100, py / 100), v: potentiel(cs, px / 100, py / 100) };
};

export const CHAMP: TP[] = [
  {
    id: "chp-01-charge-ponctuelle",
    lab: PH, niveau: "L1", duree: 40, equipment: "champ-electrique",
    titre: "Champ et potentiel d'une charge ponctuelle",
    objectifs: ["Vérifier que le champ d'une charge ponctuelle décroît comme 1/r²", "Retrouver la constante k à partir de mesures de champ", "Relier le potentiel V = kq/r à la distance"],
    enonce: "Annule la charge q2 pour ne garder que q1 = 5 nC, placée en x = −5 cm. Place la sonde sur l'axe horizontal (ordonnée 0) et mesure le champ pour trois distances à la charge : r = 10, 15 et 20 cm, soit des abscisses de 5, 10 et 15 cm. Calcule E·r² pour chaque point : que constates-tu ? En déduire la valeur de k·q et de k. Quel est le rapport entre le champ à 10 cm et à 20 cm ? Relève enfin le potentiel aux mêmes points : comment varie V avec la distance, et pourquoi est-ce différent du champ ?",
    steps: [
      step("Annule la charge q2", "Réglage « Charge q2 ».", ["q2", 0], ["q2", 0, 0]),
      step("Place la sonde sur l'axe de la charge (ordonnée 0)", "Réglage « Sonde : ordonnée ».", ["py", 0], ["py", 0, 0]),
      step("Place la sonde à l'abscisse 5 cm (r = 10 cm) et relève E et V", "Réglage « Sonde : abscisse ».", ["px", 5]),
      step("Relève E et V à l'abscisse 10 cm (r = 15 cm) puis 15 cm (r = 20 cm)", "Lignes « Champ à la sonde » et « Potentiel à la sonde »."),
      step("Calcule E·r² pour les trois points et déduis-en k·q", "r est la distance à la charge q1, donnée à la ligne « Sonde »."),
      step("Compare E(10 cm) / E(20 cm) à 4 et V(10 cm) / V(20 cm) à 2", "Un champ en 1/r² divise par 4 quand r double ; un potentiel en 1/r divise par 2."),
    ],
    criteres: ["Champ relevé à trois distances", "E·r² constant calculé", "k déduit de q = 5 nC", "Rapports 4 et 2 vérifiés", "Différence champ / potentiel expliquée"],
    solution: { q2: 0, py: 0, px: 5 },
    corrige: () => {
      const rows: Attendu[] = [5, 10, 15].map((px) => {
        const r = (px + 5) / 100, a = at(5, 0, 10, px, 0);
        return { label: `r = ${px + 5} cm`, value: `E = ${f(a.e, 1)} V/m ; E·r² = ${f(a.e * r * r, 2)} V·m ; V = ${f(a.v, 1)} V` };
      });
      const e10 = at(5, 0, 10, 5, 0), e20 = at(5, 0, 10, 15, 0);
      return [
        ...rows,
        { label: "k·q", value: `E·r² = k·q = ${f(K_COULOMB * 5e-9, 2)} V·m, d'où k = ${f(K_COULOMB * 1e-9, 2)} × 10⁹ N·m²/C²` },
        { label: "Rapports entre 10 cm et 20 cm", value: `E(10 cm) / E(20 cm) = ${f(e10.e / e20.e, 2)} ; V(10 cm) / V(20 cm) = ${f(e10.v / e20.v, 2)}` },
        { label: "Pourquoi", value: "le champ est la dérivée spatiale du potentiel : E = −dV/dr = kq/r², donc le champ décroît plus vite (en 1/r²) que le potentiel (en 1/r)" },
      ];
    },
  },
  {
    id: "chp-02-superposition-point-neutre",
    lab: PH, niveau: "L1", duree: 45, equipment: "champ-electrique",
    titre: "Superposition de deux charges et point où le champ s'annule",
    objectifs: ["Additionner vectoriellement les champs de deux charges", "Distinguer champ nul et potentiel nul", "Trouver le point neutre de deux charges de même signe"],
    enonce: "Place deux charges égales q1 = q2 = 4 nC. Mets la sonde au milieu des deux charges (0 ; 0) : que vaut le champ ? Que vaut le potentiel, est-il nul lui aussi ? Déplace la sonde en (0 ; 5) sur la médiatrice : de quelle direction est le champ, et pourquoi la composante horizontale est-elle nulle ? Prends ensuite q1 = 9 nC et q2 = 4 nC, distantes de 10 cm : prévois l'abscisse du point où le champ s'annule avec d1/d = √q1 / (√q1 + √q2) puis place la sonde à cet endroit pour le vérifier.",
    steps: [
      step("Place deux charges égales de 4 nC", "Réglages « Charge q1 » et « Charge q2 ».", ["q1", 4]),
      step("Mets la sonde en (0 ; 0) et relève E et V", "Les deux composantes du champ sont-elles nulles ?", ["px", 0]),
      step("Passe en (0 ; 5) et relève le champ", "Réglage « Sonde : ordonnée ».", ["py", 5]),
      step("Prends q1 = 9 nC et q2 = 4 nC", "Réglages « Charge q1 » et « Charge q2 ».", ["q1", 9]),
      step("Calcule d'abord l'abscisse du point neutre, puis place la sonde sur l'axe à cette abscisse", "La charge q1 est en x = −5 cm ; d1 = d·√q1 / (√q1 + √q2).", ["py", 0], ["py", 0, 0]),
    ],
    criteres: ["Champ nul au milieu de deux charges égales", "Potentiel non nul au même endroit expliqué", "Champ sur la médiatrice orienté et justifié", "Abscisse du point neutre calculée puis vérifiée"],
    solution: { q1: 9, q2: 4, px: 1, py: 0 },
    corrige: () => {
      const m = at(4, 4, 10, 0, 0), med = at(4, 4, 10, 0, 5), n = pointNeutre(charges(9, 4, 10))! * 100, fn = at(9, 4, 10, Math.round(n), 0);
      return [
        { label: "Charges égales, sonde au milieu (0 ; 0)", value: `E = ${f(m.e, 1)} V/m ; V = ${f(m.v, 1)} V` },
        { label: "Pourquoi V ≠ 0", value: "le potentiel est une somme de nombres de même signe (kq/r + kq/r), il ne s'annule pas : champ nul et potentiel nul sont deux propriétés indépendantes" },
        { label: "Sonde en (0 ; 5) cm", value: `E_x = ${f(med.ex, 1)} V/m ; E_y = ${f(med.ey, 1)} V/m ; E = ${f(med.e, 1)} V/m (vertical : les composantes horizontales des deux charges se compensent)` },
        { label: "Point neutre pour q1 = 9 nC, q2 = 4 nC", value: `d1 = 10 × 3 / (3 + 2) = 6,00 cm à droite de q1, soit x = ${f(n, 2)} cm` },
        { label: "Contrôle à x = 1 cm", value: `E = ${f(fn.e, 1)} V/m, V = ${f(fn.v, 1)} V` },
      ];
    },
  },
  {
    id: "chp-03-dipole",
    lab: PH, niveau: "L2", duree: 50, equipment: "champ-electrique",
    titre: "Le dipôle électrique : champ lointain en 1/r³",
    objectifs: ["Calculer le moment dipolaire d'un dipôle", "Montrer que le champ lointain d'un dipôle décroît en 1/r³", "Comparer le champ sur l'axe et sur la médiatrice"],
    enonce: "Prends un dipôle : q1 = +5 nC, q2 = −5 nC, séparées de d = 4 cm. Calcule son moment dipolaire p = |q|·d. Place la sonde sur l'axe (ordonnée 0) à r = 8 cm puis r = 16 cm du centre : relève le champ. Quel est le rapport entre les deux ? Comparer à 2kp/r³ : l'approximation est-elle meilleure à 8 cm ou à 16 cm, et pourquoi ? Place ensuite la sonde sur la médiatrice, à (0 ; 10) puis (10 ; 0) sur l'axe : quel est le rapport des champs ?",
    steps: [
      step("Passe à une séparation de 4 cm", "Réglage « Distance entre les charges ».", ["d", 4], ["d", 4, 4]),
      step("Calcule le moment dipolaire p = |q|·d", "p en nC·m ; la ligne « Dipôle : moment dipolaire » le donne."),
      step("Place la sonde sur l'axe (ordonnée 0)", "Réglage « Sonde : ordonnée ».", ["py", 0], ["py", 0, 0]),
      step("Relève le champ à l'abscisse 8 cm puis 16 cm", "Réglage « Sonde : abscisse »."),
      step("Calcule E(8 cm) / E(16 cm) et compare à 2³ = 8", "Un champ en 1/r³ est divisé par 8 quand r double."),
      step("Compare à 2kp/r³ : lequel des deux points est le plus proche de l'approximation ?", "Ligne « Dipôle : approximation loin des charges »."),
      step("Compare le champ sur l'axe en (10 ; 0) et sur la médiatrice en (0 ; 10)", "Le rapport doit s'approcher de 2."),
    ],
    criteres: ["Moment dipolaire calculé", "Rapport E(8)/E(16) proche de 8 et pourquoi pas exactement 8", "Approximation 2kp/r³ évaluée à deux distances", "Rapport axe / médiatrice proche de 2"],
    solution: { d: 4, py: 0 },
    corrige: () => {
      const p = 5e-9 * 0.04, ap = (px: number) => (2 * K_COULOMB * p) / (px / 100) ** 3;
      const e8 = at(5, -5, 4, 8, 0), e16 = at(5, -5, 4, 16, 0), axe = at(5, -5, 4, 10, 0), med = at(5, -5, 4, 0, 10);
      return [
        { label: "Moment dipolaire", value: `p = |q|·d = ${f(p * 1e9, 3)} nC·m` },
        { label: "Sur l'axe, r = 8 cm", value: `E = ${f(e8.e, 1)} V/m ; 2kp/r³ = ${f(ap(8), 1)} V/m (écart ${f((100 * Math.abs(ap(8) - e8.e)) / e8.e, 1)} %)` },
        { label: "Sur l'axe, r = 16 cm", value: `E = ${f(e16.e, 1)} V/m ; 2kp/r³ = ${f(ap(16), 1)} V/m (écart ${f((100 * Math.abs(ap(16) - e16.e)) / e16.e, 1)} %)` },
        { label: "Rapport E(8 cm) / E(16 cm)", value: `${f(e8.e / e16.e, 2)} (loi en 1/r³ : 8) ; l'écart vient de la taille finie du dipôle, d'autant plus visible que r est petit devant d` },
        { label: "Axe et médiatrice à r = 10 cm", value: `axe : ${f(axe.e, 1)} V/m ; médiatrice : ${f(med.e, 1)} V/m ; rapport ${f(axe.e / med.e, 2)} (valeur limite : 2)` },
        { label: "Orientation", value: `à r = 10 cm sur l'axe, E_x = ${f(axe.ex, 1)} V/m (même sens que le moment dipolaire p, de − vers +) ; sur la médiatrice, E_x = ${f(med.ex, 1)} V/m (sens opposé à p)` },
      ];
    },
  },
  {
    id: "chp-04-potentiel-equipotentielles",
    lab: PH, niveau: "L2", duree: 50, equipment: "champ-electrique",
    titre: "Potentiel, équipotentielles et travail d'une charge d'essai",
    objectifs: ["Reconnaître la médiatrice d'un dipôle comme équipotentielle de potentiel zéro", "Vérifier que champ et équipotentielles sont perpendiculaires", "Calculer un travail à partir d'une différence de potentiel"],
    enonce: "Garde le dipôle de départ (+5 nC, −5 nC, distance 10 cm). N'affiche que les équipotentielles. Place la sonde sur la médiatrice (abscisse 0) : que vaut le potentiel, quelle est la forme de la courbe blanche (V = 0) ? Place la sonde en (6 ; 4) : relève V et le champ, observe l'angle entre la flèche jaune et l'équipotentielle de la sonde. Calcule le travail de la force électrique pour amener une charge de +1 nC du point (6 ; 4) au point (0 ; 4), puis vers (−6 ; 4). Quel est le flux total du champ à travers une surface fermée entourant le dipôle ?",
    steps: [
      step("N'affiche que les équipotentielles", "Poussoir « Affichage ».", ["vue", 2], ["vue", 2, 2]),
      step("Place la sonde sur la médiatrice (abscisse 0) et relève V", "Réglage « Sonde : abscisse ».", ["px", 0]),
      step("Place la sonde en (6 ; 4) et relève V, E et la direction du champ", "Réglages de la sonde."),
      step("Vérifie que la flèche jaune coupe l'équipotentielle jaune à angle droit", "Observe le tracé à l'écran."),
      step("Calcule W = q·(V_A − V_B) pour +1 nC de (6 ; 4) à (0 ; 4)", "V_B = potentiel sur la médiatrice."),
      step("Lis le flux total de Gauss et explique pourquoi il est nul", "Ligne « Flux total… »."),
    ],
    criteres: ["V = 0 sur la médiatrice", "Perpendicularité champ / équipotentielle observée", "Travail calculé avec le signe", "Flux total expliqué par la charge totale"],
    solution: { vue: 2, px: 0 },
    corrige: () => {
      const m = at(5, -5, 10, 0, 4), a = at(5, -5, 10, 6, 4), b = at(5, -5, 10, -6, 4);
      return [
        { label: "Sur la médiatrice (0 ; 4)", value: `V = ${f(m.v, 2)} V ; le champ est horizontal (E_y = ${f(m.ey, 2)} V/m) donc perpendiculaire à la médiatrice` },
        { label: "Au point (6 ; 4)", value: `V = ${f(a.v, 2)} V ; E = ${f(a.e, 1)} V/m` },
        { label: "Au point (−6 ; 4)", value: `V = ${f(b.v, 2)} V : opposé au précédent, par symétrie du dipôle` },
        { label: "Travail de (6 ; 4) à (0 ; 4) pour +1 nC", value: `W = q·(V_A − V_B) = ${f(1e-9 * (a.v - m.v) * 1e9, 2)} nJ` },
        { label: "Travail de (6 ; 4) à (−6 ; 4) pour +1 nC", value: `W = ${f(1e-9 * (a.v - b.v) * 1e9, 2)} nJ ; il ne dépend que des points de départ et d'arrivée, pas du chemin (champ conservatif)` },
        { label: "Flux de Gauss", value: "Φ = Q / ε₀ avec Q = +5 nC − 5 nC = 0 nC : le flux sortant est zéro, autant de lignes de champ entrent qu'il en sort" },
      ];
    },
  },
];
