import { BRAS, BUTEES_DEG, PORTEE, directe, inverse, orientation, singularites, type Q6 } from "../sim/bras6";
import { step, type Attendu, type TP } from "./types";

const RB = "robotique";
const f = (x: number, d = 2) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
/** Angles par défaut de l'instrument « Bras à 6 axes » (en degrés), modifiés par `o`. */
const Q = (o: Partial<Record<"q1" | "q2" | "q3" | "q4" | "q5" | "q6", number>> = {}): Q6 => {
  const v = { q1: 30, q2: 30, q3: 60, q4: 0, q5: 45, q6: 0, ...o };
  return [rad(v.q1), rad(v.q2), rad(v.q3), rad(v.q4), rad(v.q5), rad(v.q6)];
};
const pos = (p: readonly number[]) => `x = ${f(p[0], 3)} m, y = ${f(p[1], 3)} m, z = ${f(p[2], 3)} m`;
const det = (q: Q6) => `${f(singularites(q).det * 1000, 2)} × 10⁻³ m²`;
const axeX = (q: Q6) => { const R = directe(q).R; return `(${f(R[0][0], 3)} ; ${f(R[1][0], 3)} ; ${f(R[2][0], 3)})`; };
const distEpaule = (q: Q6) => { const w = directe(q).pw; return Math.hypot(w[0], w[1], w[2] - BRAS.d1); };

/** Cible de l'instrument « inverse » (valeurs par défaut modifiées par `o`) → solutions rangées par configuration. */
const IK = (o: Partial<Record<"x" | "y" | "z" | "az" | "el", number>> = {}) => {
  const v = { x: 0.4, y: 0.2, z: 0.5, az: 30, el: -45, ...o };
  const R = orientation(rad(v.az), rad(v.el)), p: [number, number, number] = [v.x, v.y, v.z];
  const w = [p[0] - BRAS.d6 * R[0][2], p[1] - BRAS.d6 * R[1][2], p[2] - BRAS.d6 * R[2][2]];
  const sols = inverse(p, R);
  const idx = (x: { epaule: number; coude: number; poignet: number }) => (x.epaule < 0 ? 4 : 0) + (x.coude < 0 ? 2 : 0) + (x.poignet < 0 ? 1 : 0);
  const rangees = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => sols.find((x) => idx(x) === i) ?? null);
  return { p, R, dEp: Math.hypot(w[0], w[1], w[2] - BRAS.d1), sols, rangees };
};
const CFG = (i: number) => `${i & 4 ? "épaule derrière" : "épaule devant"}, ${i & 2 ? "coude bas" : "coude haut"}, ${i & 1 ? "poignet retourné" : "poignet normal"}`;
const qTxt = (q: readonly number[]) => q.map((a, k) => `q${k + 1} = ${f(deg(a), 0)}°`).join(", ");

export const BRAS6: TP[] = [
  {
    id: "bras6-01-cinematique-directe",
    lab: RB, niveau: "L2", duree: 45, equipment: "bras-6-axes",
    titre: "Bras à 6 axes : où est l'outil ? (cinématique directe)",
    objectifs: ["Calculer la position du centre du poignet puis de l'outil à partir des angles", "Distinguer les axes qui placent (1, 2, 3) de ceux qui orientent (4, 5, 6)", "Vérifier un calcul à la main avec l'instrument"],
    enonce: "Le bras a une hauteur d'épaule de 35 cm, un bras de 45 cm, un avant-bras de 40 cm et un outil de 10 cm. Dans le plan du bras, l'angle q2 de l'épaule est mesuré depuis la verticale et q3 est le pli du coude par rapport au prolongement du bras. Mets la base à 0°, l'épaule à 45°, le coude à 45° et le poignet droit (q5 = 0°) : l'outil prolonge alors l'avant-bras. Calcule à la main la distance horizontale ρ = a2 sin q2 + a3 sin(q2 + q3) et la hauteur z = d1 + a2 cos q2 + a3 cos(q2 + q3) du centre du poignet, ajoute les 10 cm de l'outil dans la direction de l'avant-bras, puis compare à la position affichée. Que se passe-t-il quand tu tournes q4 ou q6 ?",
    steps: [
      step("Mets la base à 0° pour que le bras reste dans le plan x–z", "Axe 1 : base.", ["q1", 0], ["q1", 0, 0]),
      step("Règle l'épaule à 45°", "Axe 2 : épaule, mesuré depuis la verticale.", ["q2", 45], ["q2", 45, 45]),
      step("Règle le coude à 45°", "Axe 3 : coude, 0° = avant-bras dans le prolongement du bras.", ["q3", 45], ["q3", 45, 45]),
      step("Mets le poignet droit : q5 à 0°", "Axe 5 : tangage du poignet.", ["q5", 0], ["q5", 0, 0]),
      step("Calcule ρ et z du centre du poignet puis la position de l'outil, et compare à l'écran", "Direction de l'avant-bras : angle q2 + q3 depuis la verticale ; l'outil est 10 cm plus loin dans cette direction."),
      step("Tourne q4 puis q6 : la position de l'outil change-t-elle ? Explique", "Ces deux axes passent par l'outil quand q5 = 0."),
    ],
    criteres: ["Formules de ρ et de z correctes", "Position du centre du poignet calculée", "Position de l'outil comparée à l'instrument", "Rôle des axes 4 à 6 expliqué"],
    solution: { q1: 0, q2: 45, q3: 45, q5: 0 },
    corrige: () => {
      const q = Q({ q1: 0, q2: 45, q3: 45, q5: 0 }), r = directe(q);
      const rho = BRAS.a2 * Math.sin(rad(45)) + BRAS.a3 * Math.sin(rad(90)), z = BRAS.d1 + BRAS.a2 * Math.cos(rad(45)) + BRAS.a3 * Math.cos(rad(90));
      return [
        { label: "Calcul à la main du centre du poignet", value: `ρ = 0,45 × sin 45° + 0,40 × sin 90° = ${f(rho, 3)} m ; z = 0,35 + 0,45 × cos 45° + 0,40 × cos 90° = ${f(z, 3)} m` },
        { label: "Centre du poignet (instrument)", value: pos(r.pw) },
        { label: "Position de l'outil (instrument)", value: `${pos(r.p)} : l'outil est 0,10 m plus loin que le poignet, dans la direction de l'avant-bras (horizontale ici, car q2 + q3 = 90°)` },
        { label: "Tous les angles nuls", value: `le bras est vertical : z = 0,35 + 0,45 + 0,40 + 0,10 = ${f(directe(Q({ q1: 0, q2: 0, q3: 0, q5: 0 })).p[2], 2)} m` },
        { label: "Rôle des axes 4 et 6", value: "quand q5 = 0 l'outil est sur l'axe de l'avant-bras : tourner q4 ou q6 le fait tourner sur lui-même sans le déplacer. Les trois derniers axes orientent, ils ne placent pas (le centre du poignet reste fixe)." },
      ];
    },
  },
  {
    id: "bras6-02-singularite-de-poignet",
    lab: RB, niveau: "L3", duree: 50, equipment: "bras-6-axes",
    titre: "Singularité de poignet : un degré de liberté disparaît",
    objectifs: ["Repérer la singularité de poignet (q5 = 0, axes 4 et 6 alignés)", "Suivre le déterminant de la jacobienne en s'en approchant", "Constater que seule la somme q4 + q6 compte à la singularité"],
    enonce: "Pars des réglages de départ (base 30°, épaule 30°, coude 60°, tangage du poignet 45°) et relève le déterminant de la jacobienne, qui vaut a2·a3·|sin q3|·|ρ|·|sin q5|, pour q5 = 45°, 15°, 5° puis 0°. Que devient-il ? Avec q5 = 0°, règle q4 = 30° et q6 = −30° : relève l'axe x de l'outil, puis compare avec q4 = q6 = 0°. Conclus : combien de degrés de liberté d'orientation reste-t-il à cette position du poignet ? Que ferait un robot qui doit tourner l'outil de 1° autour d'un axe perpendiculaire à l'axe d'approche ?",
    steps: [
      step("Relève le déterminant et l'indice de manipulabilité pour q5 = 45°", "Lignes « Déterminant de la jacobienne » et « Indice de manipulabilité »."),
      step("Fais de même pour q5 = 15° puis q5 = 5°", "Réglage « Axe 5 : tangage du poignet »."),
      step("Mets q5 à 0° et relève le déterminant", "Il doit s'annuler.", ["q5", 0], ["q5", 0, 0]),
      step("Règle q4 à 30°", "Axe 4 : roulis du poignet.", ["q4", 30], ["q4", 30, 30]),
      step("Règle q6 à −30° et compare l'axe x de l'outil avec celui obtenu pour q4 = q6 = 0°", "Ligne « Axe x de l'outil ».", ["q6", -30], ["q6", -30, -30]),
      step("Remplace q6 par +30° : l'orientation change-t-elle ? Conclus", "Seule la somme q4 + q6 compte quand q5 = 0."),
    ],
    criteres: ["Déterminant relevé pour quatre valeurs de q5", "Annulation à q5 = 0 constatée", "Orientation identique pour q4 + q6 constant", "Perte d'un degré de liberté expliquée"],
    solution: { q4: 30, q5: 0, q6: -30 },
    corrige: () => {
      const d = (q5: number): Attendu => ({ label: `q5 = ${q5}°`, value: `déterminant ${det(Q({ q5 }))}, manipulabilité ${f(singularites(Q({ q5 })).w * 100, 1)} %` });
      return [
        ...[45, 15, 5, 0].map(d),
        { label: "Axe x de l'outil pour q5 = 0° et q4 = q6 = 0°", value: axeX(Q({ q5: 0 })) },
        { label: "Axe x de l'outil pour q4 = 30°, q6 = −30°", value: `${axeX(Q({ q5: 0, q4: 30, q6: -30 }))} : identique (q4 + q6 = 0°)` },
        { label: "Axe x de l'outil pour q4 = 30°, q6 = +30°", value: `${axeX(Q({ q5: 0, q4: 30, q6: 30 }))} : l'outil a tourné de 60° autour de l'axe d'approche (q4 + q6 = 60°)` },
        { label: "Conclusion", value: "à q5 = 0 les axes 4 et 6 sont confondus : seule la somme q4 + q6 fixe l'orientation, il reste deux degrés de liberté d'orientation au lieu de trois. Aucun mouvement des articulations ne permet de faire pivoter l'outil autour d'un axe perpendiculaire à l'axe d'approche : le déterminant est nul, la jacobienne n'est plus inversible et les vitesses articulaires demandées tendent vers l'infini quand on s'en approche." },
      ];
    },
  },
  {
    id: "bras6-03-bras-tendu",
    lab: RB, niveau: "L2", duree: 40, equipment: "bras-6-axes",
    titre: "Portée maximale et singularité de coude",
    objectifs: ["Calculer la distance du poignet à l'épaule par la loi des cosinus", "Relier la portée maximale à la singularité de coude", "Mesurer le peu de portée gagnée près du bras tendu"],
    enonce: "Le centre du poignet reste à une distance D = √(a2² + a3² + 2·a2·a3·cos q3) de l'épaule : c'est la loi des cosinus, car q3 est l'angle entre le bras et l'avant-bras. Mets l'épaule à 90° (bras horizontal) et relève D pour q3 = 60°, 30°, 10° puis 0°. Calcule-la à la main pour chaque valeur. Combien de millimètres gagne-t-on en passant de 10° à 0° ? Que vaut sin q3 à 0° ? Que devient le déterminant de la jacobienne ? Pourquoi un robot évite-t-il de travailler bras tendu ?",
    steps: [
      step("Mets l'épaule à 90°", "Axe 2 : épaule.", ["q2", 90], ["q2", 90, 90]),
      step("Relève D pour q3 = 60° puis 30° et compare à la loi des cosinus", "Ligne « Centre du poignet » : distance à l'épaule."),
      step("Relève D pour q3 = 10°", "Réglage « Axe 3 : coude »."),
      step("Mets le coude à 0° : bras tendu", "Portée maximale du centre du poignet.", ["q3", 0], ["q3", 0, 0]),
      step("Calcule le gain de portée de 10° à 0° et relève sin q3 et le déterminant", "Lignes « Singularité de coude » et « Déterminant de la jacobienne »."),
    ],
    criteres: ["Distances relevées pour quatre angles", "Loi des cosinus appliquée", "Gain de portée évalué (quelques millimètres)", "Lien avec la singularité expliqué"],
    solution: { q2: 90, q3: 0 },
    corrige: () => {
      const D = (q3: number) => distEpaule(Q({ q2: 90, q3 }));
      const rows: Attendu[] = [60, 30, 10, 0].map((q3) => ({ label: `q3 = ${q3}°`, value: `distance poignet–épaule ${f(D(q3), 3)} m (loi des cosinus : √(0,45² + 0,40² + 2 × 0,45 × 0,40 × cos ${q3}°) = ${f(Math.sqrt(BRAS.a2 ** 2 + BRAS.a3 ** 2 + 2 * BRAS.a2 * BRAS.a3 * Math.cos(rad(q3))), 3)} m)` }));
      return [
        ...rows,
        { label: "Gain de 10° à 0°", value: `${f((D(0) - D(10)) * 1000, 1)} mm seulement : la courbe D(q3) est plate en q3 = 0 (sa dérivée vaut zéro)` },
        { label: "Au bras tendu", value: `sin q3 = ${f(singularites(Q({ q2: 90, q3: 0 })).s3, 3)}, déterminant ${det(Q({ q2: 90, q3: 0 }))} : singularité de coude, portée maximale ${f(PORTEE.max, 2)} m` },
        { label: "Pourquoi l'éviter", value: "pour avancer de quelques millimètres de plus, il faudrait des vitesses articulaires de plus en plus grandes ; bras tendu, le centre du poignet ne peut plus s'éloigner de l'épaule, quel que soit le mouvement des articulations. Les trajectoires industrielles restent donc à distance de cette limite." },
      ];
    },
  },
  {
    id: "bras6-04-singularite-d-epaule",
    lab: RB, niveau: "L3", duree: 45, equipment: "bras-6-axes",
    titre: "Singularité d'épaule : le poignet au-dessus de la base",
    objectifs: ["Trouver une pose où le centre du poignet est sur l'axe de la base", "Mesurer le déplacement du poignet quand la base fait presque un demi-tour", "Interpréter l'annulation de ρ"],
    enonce: "Quand le centre du poignet est sur l'axe vertical de la base, la distance horizontale ρ = a2 sin q2 + a3 sin(q2 + q3) s'annule et le déterminant de la jacobienne aussi. Mets l'épaule à 40° et le coude à −85° : relève ρ. Fais tourner la base de 0° à 170° et note la position du centre du poignet dans les deux cas. De quelle distance a-t-il bougé alors que la base a tourné de 170° ? Compare à ρ. Que dit cette observation d'une trajectoire qui passe au-dessus de la base ?",
    steps: [
      step("Règle l'épaule à 40°", "Axe 2 : épaule.", ["q2", 40], ["q2", 40, 40]),
      step("Règle le coude à −85°", "Axe 3 : coude.", ["q3", -85], ["q3", -85, -85]),
      step("Relève ρ, le déterminant et la manipulabilité", "Lignes « Singularité d'épaule » et « Déterminant de la jacobienne »."),
      step("Mets la base à 0° et relève la position du centre du poignet", "Axe 1 : base.", ["q1", 0]),
      step("Mets la base à 170° et relève de nouveau le centre du poignet", "Même ligne.", ["q1", 170], ["q1", 170, 170]),
      step("Calcule le déplacement du poignet et compare-le à la rotation de la base", "Distance entre les deux positions."),
    ],
    criteres: ["Valeur de ρ relevée (quelques millimètres)", "Deux positions du poignet relevées", "Déplacement calculé et comparé", "Conséquence sur une trajectoire au-dessus de la base"],
    solution: { q1: 170, q2: 40, q3: -85 },
    corrige: () => {
      const a = directe(Q({ q1: 0, q2: 40, q3: -85 })), b = directe(Q({ q1: 170, q2: 40, q3: -85 }));
      const sg = singularites(Q({ q1: 0, q2: 40, q3: -85 }));
      const dep = Math.hypot(a.pw[0] - b.pw[0], a.pw[1] - b.pw[1], a.pw[2] - b.pw[2]);
      return [
        { label: "Distance du poignet à l'axe 1", value: `ρ = 0,45 × sin 40° + 0,40 × sin(−45°) = ${f(sg.rho * 1000, 1)} mm` },
        { label: "Déterminant de la jacobienne", value: `${det(Q({ q2: 40, q3: -85 }))} ; manipulabilité ${f(sg.w * 100, 1)} %` },
        { label: "Centre du poignet, base à 0°", value: pos(a.pw) },
        { label: "Centre du poignet, base à 170°", value: pos(b.pw) },
        { label: "Déplacement du poignet", value: `${f(dep * 1000, 1)} mm pour 170° de rotation de la base (≈ 2·|ρ|·sin 85°) : presque rien` },
        { label: "Conséquence", value: "au-dessus de la base, un petit déplacement horizontal du poignet exige un grand tour de l'axe 1 : la vitesse de cet axe tend vers l'infini quand ρ → 0. Une trajectoire qui passe par l'axe de la base fait donc « sauter » la base d'un demi-tour. On l'évite, ou on contourne par un point intermédiaire." },
      ];
    },
  },
  {
    id: "ik6-01-huit-solutions",
    lab: RB, niveau: "L3", duree: 55, equipment: "bras-6-axes-inverse",
    titre: "Cinématique inverse : huit façons d'atteindre la même pose",
    objectifs: ["Dénombrer les solutions de la cinématique inverse d'un bras à poignet sphérique", "Nommer les trois choix binaires : épaule, coude, poignet", "Éliminer les solutions qui dépassent les butées"],
    enonce: "L'outil doit atteindre le point (0,40 ; 0,20 ; 0,50) m, l'axe d'approche pointé vers le bas à 45° (élévation −45°) dans la direction à 30° du plan x–z. Relève le nombre de solutions mathématiques et de solutions valides. Pour chaque configuration (épaule devant ou derrière, coude haut ou bas, poignet normal ou retourné), relève les six angles et dis quelle butée est dépassée quand elle l'est. Quelle configuration choisirais-tu pour que les articulations restent loin de leurs butées ? Que change le choix de l'épaule sur q1, q2 et q3 ?",
    steps: [
      step("Relève le nombre de solutions mathématiques et de solutions valides", "Ligne « Solutions mathématiques »."),
      step("Affiche la configuration 3 (épaule devant, coude bas, poignet normal) et note l'axe qui dépasse sa butée", "Réglage « Configuration affichée ».", ["cfg", 2], ["cfg", 2, 2]),
      step("Passe aux configurations 5 à 8 (épaule derrière) et relève celles qui sont valides", "Les lignes en alerte sont les configurations hors butées."),
      step("Compare les configurations 1 et 7 : quels angles ont changé ?", "Le choix de l'épaule change q1 de 180° et q2, q3 de signe."),
      step("Choisis une configuration en justifiant (distance aux butées, mouvement le plus court)", "Une bonne configuration garde chaque angle loin de sa butée."),
    ],
    criteres: ["Quatre configurations valides sur huit relevées", "Butée dépassée identifiée pour chaque configuration exclue", "Rôle des trois choix binaires expliqué", "Choix de configuration justifié"],
    solution: { cfg: 2 },
    corrige: () => {
      const r = IK();
      const rows: Attendu[] = r.rangees.map((x, i) => ({ label: `Configuration ${i + 1} : ${CFG(i)}`, value: x ? `${qTxt(x.q)} — ${x.valide ? "valide" : `butée dépassée sur l'axe ${x.butee + 1} (limite ±${BUTEES_DEG[x.butee][1]}°)`}` : "aucune solution" }));
      const nv = r.rangees.filter((x) => x?.valide).length;
      return [
        { label: "Nombre de solutions", value: `${r.sols.length} solutions mathématiques ; ${nv} valides (dans les butées)` },
        ...rows,
        { label: "Choix", value: "épaule devant, coude haut, poignet normal : angles modérés (q2 = 6°, q3 = 119°), aucune butée proche. Les configurations « coude bas » demandent q2 ≈ 113° et q3 ≈ −119° et un tangage de poignet de 140°, au-delà de la butée de l'axe 5 (±120°)." },
      ];
    },
  },
  {
    id: "ik6-02-limite-de-portee",
    lab: RB, niveau: "L2", duree: 40, equipment: "bras-6-axes-inverse",
    titre: "Cible hors d'atteinte : les limites de l'espace de travail",
    objectifs: ["Relier la portée du bras à la distance du centre du poignet à l'épaule", "Trouver la limite extérieure de l'espace de travail", "Identifier aussi une limite intérieure (zone trop proche de l'épaule)"],
    enonce: "Le centre du poignet ne peut être qu'à une distance de l'épaule comprise entre |a2 − a3| = 5 cm et a2 + a3 = 85 cm. Place la cible à y = 0, z = 0,35 m (hauteur de l'épaule) avec l'axe d'approche horizontal (cap 0°, élévation 0°), et fais croître x : 0,90 puis 0,95 puis 1,00 m. Combien de solutions à chaque fois ? À quelle distance de l'épaule est le centre du poignet (il est 10 cm en arrière de l'outil) ? Puis place la cible sur l'axe de la base (x = y = 0), outil vertical (élévation 90°), et cherche la hauteur z en dessous de laquelle la cible redevient inatteignable.",
    steps: [
      step("Mets y à 0", "Réglage « Cible y ».", ["y", 0], ["y", 0, 0]),
      step("Mets z à 0,35 m", "Réglage « Cible z » : hauteur de l'épaule.", ["z", 0.35], ["z", 0.35, 0.35]),
      step("Mets le cap à 0°", "Réglage « Cap de l'axe d'approche ».", ["az", 0], ["az", 0, 0]),
      step("Mets l'élévation à 0° (outil horizontal), puis x = 0,90 m et relève le nombre de solutions", "Ligne « Solutions mathématiques ».", ["el", 0], ["el", 0, 0]),
      step("Passe à x = 0,95 puis x = 1,00 m et relève la distance du poignet à l'épaule", "Ligne « Centre du poignet à atteindre ».", ["x", 1], ["x", 1, 1]),
      step("Trouve la hauteur minimale z sur l'axe de la base, outil vertical", "x = y = 0, élévation 90°."),
    ],
    criteres: ["Nombre de solutions relevé pour trois valeurs de x", "Limite extérieure de 85 cm retrouvée", "Distance de l'outil au poignet (10 cm) prise en compte", "Limite intérieure trouvée sur l'axe"],
    solution: { y: 0, z: 0.35, az: 0, el: 0, x: 1 },
    corrige: () => {
      const rows: Attendu[] = [0.9, 0.95, 1].map((x) => { const r = IK({ x, y: 0, z: 0.35, az: 0, el: 0 }); return { label: `x = ${f(x, 2)} m`, value: `centre du poignet à ${f(r.dEp, 3)} m de l'épaule : ${r.sols.length ? `${r.sols.length} solutions` : `aucune, ${f((r.dEp - PORTEE.max) * 100, 1)} cm trop loin`}` }; });
      const bas = IK({ x: 0, y: 0, z: 0.45, az: 0, el: 90 }), ok = IK({ x: 0, y: 0, z: 0.55, az: 0, el: 90 });
      return [
        ...rows,
        { label: "Limite extérieure", value: `l'outil atteint x = ${f(PORTEE.outil, 2)} m (0,85 m pour le poignet + 0,10 m d'outil) : à cette limite le coude est tendu et les deux solutions « coude haut » et « coude bas » se confondent` },
        { label: "Sur l'axe de la base, z = 0,45 m", value: `le poignet est à ${f(bas.dEp * 100, 1)} cm de l'épaule : ${bas.sols.length ? `${bas.sols.length} solutions` : `aucune, ${f((PORTEE.min - bas.dEp) * 100, 1)} cm trop près`}` },
        { label: "Sur l'axe de la base, z = 0,55 m", value: `le poignet est à ${f(ok.dEp * 100, 1)} cm de l'épaule : ${ok.sols.length} solutions` },
        { label: "Limite intérieure", value: "le poignet ne peut pas s'approcher à moins de |a2 − a3| = 5 cm de l'épaule : l'espace de travail est une couronne de 5 à 85 cm autour de l'épaule, avec un trou au centre. Sur l'axe, l'outil vertical ne peut donc pas descendre sous z = 0,50 m." },
      ];
    },
  },
  {
    id: "ik6-03-poignet-retourne",
    lab: RB, niveau: "L3", duree: 45, equipment: "bras-6-axes-inverse",
    titre: "Le poignet retourné : même pose, autres angles",
    objectifs: ["Établir la relation entre les deux solutions de poignet", "Vérifier par la cinématique directe que la pose est identique", "Comprendre pourquoi le poignet sphérique a deux solutions"],
    enonce: "Avec la cible de départ, compare les configurations 1 (poignet normal) et 2 (poignet retourné), qui ont les mêmes q1, q2, q3. Relève q4, q5 et q6 dans les deux cas. Quelle relation lie q4 et q4', q5 et q5', q6 et q6' ? Vérifie avec la ligne « Contrôle par la cinématique directe » que l'outil est bien au même endroit. Pourquoi une rotation de 180° du roulis, suivie d'un tangage opposé et d'un roulis de 180°, redonne-t-elle la même orientation ?",
    steps: [
      step("Relève q4, q5 et q6 pour la configuration 1", "Réglage « Configuration affichée » à la première position."),
      step("Affiche la configuration 2 et relève q4, q5 et q6", "Poignet retourné.", ["cfg", 1], ["cfg", 1, 1]),
      step("Calcule q4' − q4, q5' + q5 et q6' − q6", "Les différences de 180° sont à comprendre modulo 360°."),
      step("Compare la ligne « Contrôle par la cinématique directe » dans les deux cas", "L'écart doit rester de l'ordre du micromètre."),
      step("Explique la relation par la forme Rz(q4)·Ry(q5)·Rz(q6)", "Rz(a + 180°)·Ry(−b)·Rz(c + 180°) = Rz(a)·Ry(b)·Rz(c)."),
    ],
    criteres: ["Six angles relevés pour deux configurations", "Relation q4' = q4 ± 180°, q5' = −q5, q6' = q6 ± 180° établie", "Contrôle direct comparé", "Explication géométrique de la double solution"],
    solution: { cfg: 1 },
    corrige: () => {
      const r = IK(), a = r.rangees[0]!, b = r.rangees[1]!;
      const err = (x: typeof a) => { const g = directe(x.q); return Math.hypot(g.p[0] - r.p[0], g.p[1] - r.p[1], g.p[2] - r.p[2]); };
      return [
        { label: "Configuration 1 (poignet normal)", value: qTxt(a.q) },
        { label: "Configuration 2 (poignet retourné)", value: qTxt(b.q) },
        { label: "Relation", value: `q4' = q4 ± 180° (${f(deg(a.q[3]), 0)}° → ${f(deg(b.q[3]), 0)}°), q5' = −q5 (${f(deg(a.q[4]), 0)}° → ${f(deg(b.q[4]), 0)}°), q6' = q6 ± 180° (${f(deg(a.q[5]), 0)}° → ${f(deg(b.q[5]), 0)}°)` },
        { label: "Contrôle par la cinématique directe", value: `écart de position ${f(err(a) * 1e6, 1)} µm pour la configuration 1 et ${f(err(b) * 1e6, 1)} µm pour la configuration 2 : la pose est la même` },
        { label: "Pourquoi", value: "retourner le poignet de 180° autour de l'avant-bras, incliner l'outil de l'autre côté (q5 → −q5) puis refaire un demi-tour du dernier roulis ramène exactement la même orientation de l'outil. C'est pourquoi un poignet sphérique donne toujours deux solutions, sauf quand q5 = 0 où elles se confondent." },
      ];
    },
  },
  {
    id: "ik6-04-cible-sur-l-axe",
    lab: RB, niveau: "L3", duree: 45, equipment: "bras-6-axes-inverse",
    titre: "Cible sur l'axe de la base : des solutions en nombre infini",
    objectifs: ["Reconnaître que q1 est indéterminé quand le poignet est sur l'axe de la base", "Constater que l'épaule devant et l'épaule derrière coïncident", "Relier cette observation à la singularité d'épaule"],
    enonce: "Place la cible à la verticale de la base : x = 0, y = 0, z = 0,90 m, outil vertical (élévation 90°). Le centre du poignet est alors sur l'axe 1, à 80 cm du sol. Relève les huit configurations. Lesquelles sont identiques ? Que vaut q1 ? Que se passerait-il si on faisait tourner la base d'un angle quelconque en compensant avec les axes 4 et 6 ? Combien de solutions distinctes y a-t-il en réalité ?",
    steps: [
      step("Mets x à 0", "Réglage « Cible x ».", ["x", 0], ["x", 0, 0]),
      step("Mets y à 0", "Réglage « Cible y ».", ["y", 0], ["y", 0, 0]),
      step("Mets z à 0,90 m", "Réglage « Cible z ».", ["z", 0.9], ["z", 0.9, 0.9]),
      step("Mets l'élévation de l'axe d'approche à 90° (outil vertical)", "Réglage « Élévation de l'axe d'approche ».", ["el", 90], ["el", 90, 90]),
      step("Relève les huit configurations et repère celles qui sont identiques", "Comparer 1 avec 5, 2 avec 6, 3 avec 7, 4 avec 8."),
      step("Explique pourquoi q1 est indéterminé et comment q4 et q6 compensent", "Faire tourner la base d'un angle ψ revient à tourner q4 de −ψ."),
    ],
    criteres: ["Cible placée sur l'axe", "Configurations identiques repérées par paires", "Indétermination de q1 expliquée", "Nombre de solutions distinctes donné"],
    solution: { x: 0, y: 0, z: 0.9, el: 90 },
    corrige: () => {
      const r = IK({ x: 0, y: 0, z: 0.9, az: 30, el: 90 });
      const cles = new Set(r.sols.map((x) => x.q.map((a) => f(deg(a), 1)).join("|")));
      return [
        { label: "Centre du poignet", value: `à ${f(r.dEp, 3)} m de l'épaule, sur l'axe de la base (ρ = 0)` },
        ...[0, 1, 2, 3].map((i): Attendu => ({ label: `Configurations ${i + 1} et ${i + 5}`, value: r.rangees[i] && r.rangees[i + 4] ? `${qTxt(r.rangees[i]!.q)} / ${qTxt(r.rangees[i + 4]!.q)}` : "aucune" })),
        { label: "Solutions distinctes", value: `${cles.size} seulement pour 8 configurations demandées` },
        { label: "Explication", value: "le centre du poignet est sur l'axe 1 : la base peut prendre n'importe quel angle sans le déplacer, et les axes 4 et 6 compensent. Les solutions « épaule devant » et « épaule derrière » coïncident (ρ = 0 donne le même bras), et q1 est arbitraire : il y a en réalité une infinité de solutions (l'instrument pose q1 = 0). C'est la singularité d'épaule vue du côté de la cinématique inverse : à cet endroit, la commande ne peut pas choisir q1 sans information supplémentaire." },
      ];
    },
  },
];
