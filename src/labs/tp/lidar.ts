import { CARTES, deuxBalayages, droitesEtMur, icp, rayonsParCercle, rayonsSurObjet, resumeBruit } from "../sim/lidar";
import { step, type Attendu, type TP } from "./types";

const RB = "robotique";
const f = (x: number, d = 2) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
const rad = (d: number) => (d * Math.PI) / 180;

export const LIDAR: TP[] = [
  {
    id: "lid-01-resolution-angulaire",
    lab: RB, niveau: "L2", duree: 45, equipment: "lidar-2d",
    titre: "Lidar : quelle résolution pour voir un poteau ?",
    objectifs: ["Relier le nombre de rayons sur une cible à sa largeur, sa distance et la résolution", "Constater qu'un petit objet lointain peut passer entre deux rayons", "Choisir une résolution en fonction du plus petit objet à détecter"],
    enonce: "Choisis la carte « Salle à quatre poteaux » : quatre poteaux de 10 cm de diamètre sont placés à environ 2, 4, 6 et 8 m du capteur. Pour des résolutions angulaires de 0,5°, 1°, 2° et 5°, relève combien de rayons touchent chaque poteau. Compare avec la formule w / (d · Δθ), où w est la largeur de l'objet, d sa distance et Δθ la résolution en radians. Pourquoi la formule donne-t-elle une valeur non entière alors que le compte réel est entier ? À 5°, que reste-t-il de ce que voit le capteur ? À quelle distance un poteau de 10 cm est-il touché par deux rayons pour une résolution de 1° ?",
    steps: [
      step("Choisis la carte « Salle à quatre poteaux »", "Poussoir « Carte ».", ["carte", 2], ["carte", 2, 2]),
      step("Mets la résolution à 0,5° et relève les rayons sur chaque poteau", "Lignes « Poteau 1 » à « Poteau 4 »."),
      step("Mets 1° puis 2° et relève de nouveau", "Réglage « Résolution angulaire »."),
      step("Mets 5° : combien de poteaux sont encore vus ?", "Un poteau manqué déclenche une alerte.", ["res", 5], ["res", 5, 5]),
      step("Compare les comptes à la formule w / (d · Δθ) pour chaque poteau", "d : distance indiquée dans le libellé du poteau."),
      step("Calcule la distance maximale pour deux rayons sur un poteau de 10 cm à 1°", "d = w / Δθ avec deux rayons."),
    ],
    criteres: ["Comptes relevés pour quatre résolutions", "Formule appliquée aux quatre poteaux", "Écart au compte entier expliqué (alignement)", "Distance maximale pour deux rayons calculée"],
    solution: { carte: 2, res: 5 },
    corrige: () => {
      const c = CARTES[2], d = c.cercles.map((o) => Math.hypot(o.x - c.depart.x, o.y - c.depart.y));
      const rows: Attendu[] = [0.5, 1, 2, 5].map((res) => { const n = rayonsParCercle(c, c.depart, res, 10); return { label: `Résolution ${f(res, 1)}°`, value: `rayons sur les poteaux 1 à 4 : ${n.join(", ")} ; formule : ${d.map((dd) => f(rayonsSurObjet(0.1, dd, res), 1)).join(", ")}` }; });
      return [
        ...rows,
        { label: "Distances des poteaux", value: d.map((x) => `${f(x, 1)} m`).join(", ") },
        { label: "Compte réel et formule", value: "la formule donne la valeur moyenne ; le compte réel est un entier qui dépend de l'alignement des rayons sur le poteau, d'où des écarts de ±1 et des zéros quand la valeur théorique est proche de 1" },
        { label: "Deux rayons sur 10 cm à 1°", value: `d = 0,10 / ${f(rad(1), 5)} = ${f(0.1 / rad(1), 1)} m ; à cette distance l'espacement de deux rayons voisins vaut la largeur du poteau` },
      ];
    },
  },
  {
    id: "lid-02-bruit-de-mesure",
    lab: RB, niveau: "L2", duree: 45, equipment: "lidar-2d",
    titre: "Lidar : le bruit de mesure et l'ajustement d'un mur",
    objectifs: ["Mesurer l'écart-type du bruit sur la distance", "Relier l'écart des points à la droite ajustée au bruit du capteur", "Voir la moyenne d'un grand nombre de points atténuer le bruit"],
    enonce: "Sur la carte « Salle avec une table », fais varier le bruit sur la distance : 0, 0,5, 2 et 5 cm. Pour chaque valeur, relève l'écart-type du bruit mesuré et l'écart quadratique des points au mur le plus net de face. Le premier est-il égal à la consigne ? Le second est-il plus petit ou plus grand ? Pourquoi ? Combien de points portent l'ajustement du mur, et de quel facteur l'incertitude sur la position du mur est-elle réduite ? Que devient le nombre de droites extraites quand le bruit augmente ?",
    steps: [
      step("Mets le bruit à 0 et vérifie que l'écart-type mesuré est nul", "Réglage « Bruit sur la distance ».", ["sigma", 0]),
      step("Mets 0,5 cm puis 2 cm et relève l'écart-type mesuré et l'écart du mur de face", "Lignes « Bruit mesuré sur la distance » et « Mur le plus net de face »."),
      step("Mets 5 cm et relève les mêmes lignes", "Réglage « Bruit sur la distance ».", ["sigma", 5], ["sigma", 5, 5]),
      step("Calcule σ/√N pour le mur de face et compare à l'écart relevé", "N : nombre de points du mur."),
      step("Compte les droites extraites pour 0,5 cm et 5 cm", "Ligne « Droites extraites »."),
    ],
    criteres: ["Écart-type du bruit relevé pour quatre valeurs", "Écart du mur comparé au bruit", "Gain de σ/√N calculé", "Effet du bruit sur l'extraction de droites"],
    solution: { sigma: 5 },
    corrige: () => {
      const m = (sigma: number) => { const { A } = deuxBalayages({ carte: 0, res: 1, portee: 10, sigma, dep: 0.5, tirage: 1 }); return { r: resumeBruit(A), d: droitesEtMur(A, sigma) }; };
      const rows: Attendu[] = [0, 0.5, 2, 5].map((sg) => { const x = m(sg); return { label: `Bruit ${f(sg, 1)} cm`, value: `écart-type mesuré ${f(x.r.sd * 100, 2)} cm ; mur de face : écart des points à la droite ${x.d.face ? `${f(x.d.face.rms * 100, 2)} cm sur ${x.d.face.n} points` : "non extrait"} ; ${x.d.droites.length} droites extraites` }; });
      const x5 = m(5);
      return [
        ...rows,
        { label: "Incertitude sur la position du mur", value: x5.d.face ? `σ/√N = 5 / √${x5.d.face.n} = ${f(5 / Math.sqrt(x5.d.face.n), 2)} cm, soit ${f(Math.sqrt(x5.d.face.n), 1)} fois moins que le bruit d'un seul point` : "non calculable" },
        { label: "Conclusion", value: "l'écart-type mesuré retrouve la consigne (à l'erreur d'échantillonnage près) ; l'écart au mur ajusté lui est un peu inférieur, car la droite absorbe deux degrés de liberté, et la position de la droite est bien mieux connue que celle d'un point. Plus le bruit augmente, plus la séparation des murs en droites se modifie : le seuil de découpe doit suivre le bruit." },
      ];
    },
  },
  {
    id: "lid-03-portee-maximale",
    lab: RB, niveau: "L1", duree: 35, equipment: "lidar-2d",
    titre: "Lidar : la portée maximale décide de ce qu'on voit",
    objectifs: ["Relier la portée aux murs visibles dans une pièce", "Calculer la part de rayons qui reviennent", "Constater qu'un mur trop lointain est invisible"],
    enonce: "Le capteur est dans la salle de 8 m sur 6 m, à 2 m du mur ouest et à mi-largeur : les murs sont à 2 m (ouest), 6 m (est), 3 m (nord) et 3 m (sud). Mets la portée à 10 m puis 7, 6, 5 et 3 m et relève le nombre d'échos sur 360 rayons. Explique chaque valeur : à partir de quelle portée le mur est cesse-t-il d'être vu ? Pourquoi les angles de la pièce disparaissent-ils avant les murs ? À 3 m, que voit-on exactement ?",
    steps: [
      step("Relève le nombre d'échos pour une portée de 10 m", "Ligne « Échos reçus »."),
      step("Mets la portée à 7 m puis 6 m et relève", "Réglage « Portée maximale »."),
      step("Mets la portée à 5 m", "Le mur est (à 6 m) n'est plus visible.", ["portee", 5], ["portee", 5, 5]),
      step("Mets 3 m et dis quelles parties de la pièce subsistent", "Murs ouest, nord et sud proches."),
      step("Calcule la distance du capteur aux quatre coins de la pièce", "Pythagore : le coin est à √(dx² + dy²)."),
    ],
    criteres: ["Nombre d'échos relevé pour cinq portées", "Visibilité du mur est expliquée", "Distances aux coins calculées", "Effet de la portée sur la perception décrit"],
    solution: { portee: 5 },
    corrige: () => {
      const c = CARTES[0];
      const n = (portee: number) => { const { A } = deuxBalayages({ carte: 0, res: 1, portee, sigma: 2, dep: 0.5, tirage: 1 }); return A.filter((p) => p.d !== null).length; };
      const coins = [[0, 0], [8, 0], [8, 6], [0, 6]].map(([x, y]) => Math.hypot(x - c.depart.x, y - c.depart.y));
      return [
        ...[10, 7, 6, 5, 3].map((p): Attendu => ({ label: `Portée ${p} m`, value: `${n(p)} échos sur 360 (${f((n(p) / 360) * 100, 0)} %)` })),
        { label: "Distances aux coins", value: `${coins.map((x) => `${f(x, 2)} m`).join(", ")} (ouest-sud, est-sud, est-nord, ouest-nord)` },
        { label: "Mur est", value: "à 6 m du capteur : invisible dès que la portée est inférieure à 6 m ; entre 6 et 6,7 m seule la partie centrale est vue, car les extrémités (les coins) sont plus loin" },
        { label: "Conclusion", value: "un objet n'est vu que s'il est dans la portée sur l'un des rayons ; les coins sont les premiers points perdus quand la portée diminue, puis les murs lointains. À 3 m ne subsistent que le mur ouest, le milieu des murs nord et sud et les objets proches." },
      ];
    },
  },
  {
    id: "lid-04-recalage-et-couloir",
    lab: RB, niveau: "L3", duree: 55, equipment: "lidar-2d",
    titre: "Recalage de deux balayages : le piège du couloir",
    objectifs: ["Estimer le déplacement d'un robot en recalant deux balayages (ICP)", "Mesurer l'erreur dans une pièce riche en formes", "Constater qu'un couloir uniforme est sans information le long de son axe"],
    enonce: "Le capteur se déplace de 0,5 m puis de 1,0 m le long de l'axe x. L'algorithme ICP superpose le second balayage au premier et en déduit le déplacement. Compare le déplacement estimé au déplacement réel dans la salle avec une table, puis dans le couloir de 40 m (portée 10 m). Dans quel cas l'erreur est-elle faible ? Pourquoi le couloir donne-t-il une estimation proche de zéro ? Quels capteurs ou repères ajouter pour mesurer le déplacement le long d'un couloir ? Qu'en est-il d'un déplacement perpendiculaire aux murs ?",
    steps: [
      step("Dans la salle avec une table, relève le déplacement estimé et l'erreur pour 0,5 m", "Lignes « Recalage ICP » et « Erreur de localisation »."),
      step("Mets le déplacement à 1,0 m et relève", "Réglage « Déplacement du capteur ».", ["dep", 1], ["dep", 1, 1]),
      step("Passe au couloir de 40 m", "Poussoir « Carte ».", ["carte", 1], ["carte", 1, 1]),
      step("Relève le déplacement estimé et l'erreur pour 1,0 m", "L'alerte « Couloir : position non observable » apparaît."),
      step("Remets 0,5 m et compare l'erreur au déplacement réel", "L'estimation reste proche de 0."),
      step("Explique pourquoi et propose un remède", "Les murs parallèles ne contraignent pas la position le long de l'axe."),
    ],
    criteres: ["Erreur relevée dans la salle", "Erreur relevée dans le couloir", "Cause (murs parallèles, absence de repère) expliquée", "Remède proposé (odométrie, centrale inertielle, balise, relief)"],
    solution: { carte: 1, dep: 1 },
    corrige: () => {
      const e = (carte: number, dep: number) => { const { A, B } = deuxBalayages({ carte, res: 1, portee: 10, sigma: 2, dep, tirage: 1 }); const r = icp(A, B); return { r, err: Math.hypot(r.tx - dep, r.ty) }; };
      const row = (carte: number, dep: number): Attendu => { const x = e(carte, dep); return { label: `${CARTES[carte].nom}, déplacement ${f(dep, 1)} m`, value: `estimé : tx = ${f(x.r.tx * 100, 1)} cm, ty = ${f(x.r.ty * 100, 1)} cm ; erreur ${f(x.err * 100, 1)} cm` }; };
      return [
        row(0, 0.5), row(0, 1), row(1, 0.5), row(1, 1),
        { label: "Pourquoi", value: "dans le couloir, tous les points se trouvent sur deux murs parallèles à l'axe : déplacer le capteur le long de l'axe ne change pas ce qu'il voit, donc l'ICP ne trouve aucune raison de s'écarter de « pas de mouvement » et rend un déplacement presque nul. L'erreur est égale au déplacement réel. Dans la salle, les quatre murs et la table fixent la position dans les deux directions." },
        { label: "Perpendiculairement au couloir", value: "un déplacement perpendiculaire aux murs est, lui, parfaitement mesuré : les murs se rapprochent d'un côté et s'éloignent de l'autre. Le lidar ne mesure que ce qui change perpendiculairement aux surfaces vues." },
        { label: "Remèdes", value: "ajouter l'odométrie des roues (encodeurs), une centrale inertielle, des repères ponctuels (portes, piliers, balises réfléchissantes) ou une carte déjà connue, et fusionner ces informations avec le lidar (filtre de Kalman, SLAM)." },
      ];
    },
  },
];
