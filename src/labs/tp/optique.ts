import {
  DIAPH, F_DIV, GRATINGS, LENSES, MICH_SOURCES, SOURCES, dm, goniometre, lambdaFromAngle, lambdaMichelson, michelson, optics, traitsFromAngle,
  type GonSetup, type OptSetup,
} from "../sim/optbench";
import { nb, step, type Attendu, type TP } from "./types";

const PH = "physique";
const cm = (x: number, d = 4) => `${nb(x, d).replace("-", "−")} cm`;
const r1 = (x: number) => Math.round(x * 10) / 10;

/* ------------------------------------------------------------------ banc d'optique */
const O = (o: Partial<OptSetup>): OptSetup => ({ lens: 1, xl: 35, xe: 80, diaph: 0, mode: 0, ...o });
/** Position de l'écran (arrondie au mm) qui donne l'image nette pour une lentille à xl. */
const ecran = (o: Partial<OptSetup>): number => {
  const s = O(o);
  const r = optics(s);
  return r1(s.xl + r.pImg);
};
/** Plage de positions de la lentille (au mm) où l'image reste jugée nette sur un écran fixe. */
const lentillesNettes = (xe: number, lens: number): number[] => {
  const out: number[] = [];
  for (let x = 5; x <= 195; x = r1(x + 0.1)) if (optics(O({ lens, xl: x, xe })).net) out.push(x);
  return out;
};
const groupes = (xs: number[]): number[][] => {
  const g: number[][] = [];
  for (const x of xs) {
    const last = g[g.length - 1];
    if (last && x - last[last.length - 1] < 0.15) last.push(x);
    else g.push([x]);
  }
  return g;
};
const milieu = (g: number[]) => r1((g[0] + g[g.length - 1]) / 2);

const bancs: TP[] = [
  {
    id: "optb-01-conjugaison",
    lab: PH, niveau: "L1", duree: 45, equipment: "banc-optique",
    titre: "Relation de conjugaison d'une lentille convergente",
    objectifs: ["Régler un banc d'optique et chercher la netteté sans connaître la réponse", "Vérifier 1/p′ − 1/p = 1/f′ pour plusieurs positions de l'objet", "Estimer la distance focale avec son incertitude"],
    enonce: "Avec la lentille marquée 15 cm, place la lentille à 30 cm, 40 puis 50 cm de l'objet et, chaque fois, cherche la position de l'écran où l'image est la plus nette. Relève p et p′ (distances algébrisées de la lentille, comptées positives ici). Pour chaque point, calcule la distance focale f′ = p·p′/(p + p′), puis la moyenne et l'écart entre les trois valeurs. Attention : l'image paraît nette sur quelques millimètres, pas en un point : estime le milieu de cette zone. Compare ta valeur à celle qui est marquée sur la lentille.",
    steps: [
      step("Choisis la lentille marquée 15 cm", "Réglage « Lentille ».", ["lens", 1]),
      step("Place la lentille à 30 cm de l'objet et cherche l'écran net", "Déplace l'écran jusqu'à ce que la flèche soit la plus nette ; note les positions.", ["xl", 30]),
      step("Même chose avec la lentille à 40 cm", "Relève p et la distance lentille-écran p′.", ["xl", 40]),
      step("Même chose avec la lentille à 50 cm", "N'oublie pas que la zone de netteté est un intervalle.", ["xl", 50]),
      step("Calcule f′ pour chaque point, la moyenne et l'écart", "f′ = p·p′ / (p + p′)."),
    ],
    criteres: ["Trois positions relevées avec leurs incertitudes", "Calcul de f′ pour chaque point", "Moyenne et dispersion de f′", "Comparaison à la valeur marquée"],
    solution: { xl: 40, xe: ecran({ xl: 40 }) },
    corrige: () => {
      const rows: Attendu[] = [30, 40, 50].map((xl) => {
        const r = optics(O({ xl }));
        const xe = ecran({ xl });
        return { label: `Lentille à ${xl} cm`, value: `écran net vers ${cm(xe)} (milieu de la zone, ± ${nb(r.zone, 2)} cm), p′ = ${cm(xe - xl)}` };
      });
      rows.push({ label: "Distance focale réelle de la lentille (valeur du modèle)", value: cm(LENSES[1].f) }, { label: "Valeur marquée", value: "15 cm : l'écart vient de la fabrication" });
      return rows;
    },
  },
  {
    id: "optb-02-autocollimation",
    lab: PH, niveau: "L1", duree: 30, equipment: "banc-optique",
    titre: "Distance focale par autocollimation",
    objectifs: ["Utiliser un miroir plan pour trouver f′ sans écran", "Savoir que l'image revient sur l'objet quand celui-ci est dans le plan focal", "Juger une netteté et en déduire l'incertitude"],
    enonce: "Passe en autocollimation : un miroir plan est accolé à la lentille, il renvoie la lumière vers l'objet. Prends la lentille marquée 20 cm. Déplace la lentille le long du rail : l'image revient sur l'objet, nette, quand l'objet est au foyer de la lentille. Relève l'intervalle de positions où l'image paraît nette, prends son milieu comme distance focale et sa demi-largeur comme incertitude.",
    steps: [
      step("Choisis la lentille marquée 20 cm", "Réglage « Lentille ».", ["lens", 2], ["lens", 2, 2]),
      step("Passe en autocollimation", "Réglage « Montage ».", ["mode", 1], ["mode", 1, 1]),
      step("Cherche les deux positions limites où l'image reste nette", "Note la plus petite et la plus grande valeur de la position de la lentille."),
      step("Déduis f′ et son incertitude", "f′ est le milieu de l'intervalle, l'incertitude sa demi-largeur divisée par √3."),
    ],
    criteres: ["Montage en autocollimation réglé", "Intervalle de netteté relevé", "Distance focale avec incertitude", "Comparaison avec la valeur marquée"],
    solution: { lens: 2, mode: 1, xl: r1(LENSES[2].f) },
    corrige: () => {
      const f = LENSES[2].f;
      const net: number[] = [];
      for (let x = 5; x <= 195; x = r1(x + 0.1)) if (optics(O({ lens: 2, mode: 1, xl: x })).net) net.push(x);
      return [
        { label: "Intervalle de positions où l'image est nette", value: `de ${cm(net[0])} à ${cm(net[net.length - 1])}` },
        { label: "Distance focale (milieu de l'intervalle)", value: cm((net[0] + net[net.length - 1]) / 2) },
        { label: "Valeur réelle de la lentille (modèle)", value: cm(f) },
      ];
    },
  },
  {
    id: "optb-03-bessel",
    lab: PH, niveau: "L2", duree: 45, equipment: "banc-optique",
    titre: "Méthode de Bessel : deux positions pour une même image",
    objectifs: ["Utiliser la méthode de Bessel pour mesurer f′ sans repérer le centre optique", "Comprendre pourquoi D doit dépasser 4f′", "Propager les incertitudes de D et d"],
    enonce: "Fixe l'écran à 90 cm de l'objet (D = 90 cm). Avec la lentille marquée 15 cm, il existe deux positions de la lentille pour lesquelles l'image est nette sur l'écran. Relève-les : leur écart est d. La distance focale vaut f′ = (D² − d²)/(4D). Donne f′ avec son incertitude, puis compare avec la méthode de la relation de conjugaison. Que se passe-t-il si tu rapproches l'écran à moins de 4f′ ?",
    steps: [
      step("Place l'écran à 90 cm de l'objet", "Réglage « Position de l'écran ».", ["xe", 90], ["xe", 90, 90]),
      step("Trouve la première position de la lentille qui donne une image nette", "Elle est proche de l'objet : l'image est agrandie."),
      step("Trouve la deuxième position", "Elle est proche de l'écran : l'image est réduite."),
      step("Calcule d puis f′", "d est l'écart entre les deux positions relevées."),
      step("Rapproche l'écran à 50 cm et cherche encore", "Que constates-tu ? Réglage « Position de l'écran » : à toi de conclure."),
    ],
    criteres: ["Les deux positions sont relevées", "d et f′ calculés", "Incertitude de f′ propagée", "Condition D > 4f′ expliquée"],
    solution: { xe: 90, xl: milieu(groupes(lentillesNettes(90, 1))[0]) },
    corrige: () => {
      const g = groupes(lentillesNettes(90, 1));
      const a = milieu(g[0]), b = milieu(g[g.length - 1]);
      const d = b - a;
      return [
        { label: "Première position de la lentille", value: cm(a) },
        { label: "Deuxième position de la lentille", value: cm(b) },
        { label: "Écart d", value: cm(d) },
        { label: "f′ = (D² − d²)/(4D)", value: cm((90 * 90 - d * d) / (4 * 90)) },
        { label: "Valeur réelle de la lentille (modèle)", value: cm(LENSES[1].f) },
        { label: "Écran à 50 cm (D < 4f′)", value: "aucune image nette : la lentille ne peut pas former d'image réelle sur l'écran" },
      ];
    },
  },
  {
    id: "optb-04-diaphragme",
    lab: PH, niveau: "L2", duree: 30, equipment: "banc-optique",
    titre: "Diaphragme et profondeur de champ",
    objectifs: ["Relier l'ouverture du diaphragme à la netteté", "Mesurer la largeur de la zone de netteté", "Comprendre pourquoi on ne trouve qu'un intervalle"],
    enonce: "Avec la lentille marquée 15 cm à 35 cm de l'objet, cherche les deux positions extrêmes de l'écran entre lesquelles l'image paraît nette. Fais-le avec le diaphragme ouvert (3 cm) puis fermé (1 cm). Compare les largeurs d'intervalle. Écarte ensuite l'écran à 80 cm et note la taille du cercle de flou pour les deux ouvertures. Quel prix payer pour une image plus nette ?",
    steps: [
      step("Diaphragme ouvert : relève l'intervalle de netteté de l'écran", "Cherche les deux positions limites."),
      step("Ferme le diaphragme", "Réglage « Diaphragme ».", ["diaph", 1], ["diaph", 1, 1]),
      step("Relève de nouveau l'intervalle de netteté", "Il s'est élargi. De combien ?"),
      step("Écarte l'écran à 80 cm et compare le flou pour les deux ouvertures", "Le cercle de flou est donné par l'instrument."),
    ],
    criteres: ["Deux intervalles relevés", "Rapport des largeurs interprété", "Cercles de flou comparés", "Lien avec l'ouverture (rayons lumineux) expliqué"],
    solution: { diaph: 1 },
    corrige: () => {
      const o = optics(O({})), c = optics(O({ diaph: 1 }));
      const f80 = (diaph: number) => optics(O({ diaph, xe: 80 })).blur * 10;
      return [
        { label: "Largeur de la zone nette, diaphragme ouvert", value: `± ${nb(o.zone, 2)} cm autour de ${cm(ecran({}))}` },
        { label: "Largeur de la zone nette, diaphragme fermé", value: `± ${nb(c.zone, 2)} cm, soit ${nb(c.zone / o.zone, 2)} fois plus large` },
        { label: "Cercle de flou à 80 cm, ouvert / fermé", value: `${nb(f80(0), 3)} mm / ${nb(f80(1), 3)} mm` },
        { label: "Contrepartie", value: `l'image est ${nb(DIAPH[0].D ** 2 / DIAPH[1].D ** 2, 2)} fois moins lumineuse` },
      ];
    },
  },
  {
    id: "optb-05-grandissement",
    lab: PH, niveau: "L2", duree: 40, equipment: "banc-optique",
    titre: "Grandissement et taille de l'image",
    objectifs: ["Relier grandissement et positions", "Vérifier γ = p′/p", "Mesurer une taille d'image sur un écran"],
    enonce: "Avec la lentille marquée 10 cm, place-la à 15 cm de l'objet (une flèche de 2 cm), trouve l'écran net, relève p′ et la hauteur de l'image donnée par l'instrument. Calcule le grandissement de deux façons : γ = h′/h et γ = p′/p, et compare. Recommence avec la lentille à 25 cm.",
    steps: [
      step("Choisis la lentille marquée 10 cm", "Réglage « Lentille ».", ["lens", 0], ["lens", 0, 0]),
      step("Lentille à 15 cm : cherche l'écran net et relève p′ et la hauteur de l'image", "L'image est inversée et agrandie.", ["xl", 15]),
      step("Calcule γ de deux façons", "γ = h′/h et γ = p′/p."),
      step("Lentille à 25 cm : même démarche", "Cette fois l'image est plus petite.", ["xl", 25]),
    ],
    criteres: ["Deux positions étudiées", "Grandissement calculé de deux façons", "Résultats comparés avec incertitude", "Image inversée signalée"],
    solution: { lens: 0, xl: 15, xe: ecran({ lens: 0, xl: 15 }) },
    corrige: () =>
      [15, 25].map((xl) => {
        const r = optics(O({ lens: 0, xl }));
        return { label: `Lentille à ${xl} cm`, value: `écran net vers ${cm(ecran({ lens: 0, xl }))}, p′ = ${cm(r.pImg)}, hauteur ${cm(r.hImg, 3)}, γ = ${nb(r.gamma, 3)}` };
      }),
  },
  {
    id: "optb-06-doublet",
    lab: PH, niveau: "L3", duree: 50, equipment: "banc-optique",
    titre: "Lentille divergente accolée : additivité des vergences",
    objectifs: ["Mesurer la focale d'un doublet", "Déduire la focale d'une lentille divergente qu'on ne peut pas mesurer seule", "Utiliser l'additivité des vergences"],
    enonce: "Une lentille divergente ne donne pas d'image réelle d'un objet réel : on ne peut pas mesurer sa focale directement. Accole-la à la convergente de 10 cm : le doublet est convergent. Mesure la focale du doublet par autocollimation, puis celle de la convergente seule, et déduis la focale de la divergente avec C = 1/f′ (les vergences s'ajoutent). Donne le résultat avec son incertitude et compare à la valeur marquée de la lentille.",
    steps: [
      step("Mesure la focale de la convergente de 10 cm seule", "Autocollimation : réglages « Lentille » puis « Montage ».", ["lens", 0]),
      step("Passe au doublet", "Réglage « Lentille ».", ["lens", 3]),
      step("Mesure la focale du doublet par autocollimation", "Réglage « Montage » : autocollimation.", ["mode", 1], ["mode", 1, 1]),
      step("Calcule 1/f′ de la divergente", "1/f′ divergente = 1/f′ doublet − 1/f′ convergente."),
    ],
    criteres: ["Focale de la convergente seule", "Focale du doublet", "Focale de la divergente déduite avec incertitude", "Signe de la focale expliqué"],
    solution: { lens: 3, mode: 1, xl: r1(LENSES[3].f) },
    corrige: () => {
      const f1 = LENSES[0].f, fd = LENSES[3].f;
      return [
        { label: "Convergente seule (autocollimation)", value: cm(f1) },
        { label: "Doublet (autocollimation)", value: cm(fd) },
        { label: "Divergente déduite : 1/f′ = 1/f′doublet − 1/f′conv", value: cm(1 / (1 / fd - 1 / f1)) },
        { label: "Valeur réelle de la divergente (modèle)", value: cm(F_DIV) },
      ];
    },
  },
];

/* ------------------------------------------------------------------ goniomètre à réseau */
const G = (o: Partial<GonSetup>): GonSetup => ({ src: 0, raie: 2, ordre: 1, reseau: 1, incid: 0, ...o });
const sgn = (x: number, d = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${nb(Math.abs(x), d)}`;
const goniometres: TP[] = [
  {
    id: "gonio-01-pas-du-reseau",
    lab: PH, niveau: "L2", duree: 45, equipment: "goniometre",
    titre: "Mesurer le pas d'un réseau avec la raie verte du mercure",
    objectifs: ["Lire un vernier à la minute d'arc", "Éliminer le zéro du cercle en lisant à gauche et à droite", "Déduire le nombre de traits par millimètre et l'incertitude"],
    enonce: "Avec la lampe à mercure, le réseau marqué 600 traits/mm et la raie verte (546,1 nm), relève la lecture du faisceau direct puis celles de l'ordre +1 et de l'ordre −1. L'angle de diffraction est θ = (lecture droite − lecture gauche)/2. Déduis le nombre de traits par millimètre N = sinθ/(mλ), puis refais à l'ordre 2. Les deux ordres donnent-ils le même résultat ? Compare au 600 marqué.",
    steps: [
      step("Choisis la lampe à mercure, la raie verte et le réseau 600", "Réglages « Lampe », « Raie » (n° 3, la verte) et « Réseau ».", ["raie", 2]),
      step("Ordre 1 : relève les lectures de gauche et de droite", "Les lectures sont données en degrés et minutes."),
      step("Calcule θ, puis N", "N = sinθ × 10⁶ / (m × 546,1) en traits/mm."),
      step("Refais à l'ordre 2", "Réglage « Ordre de diffraction ».", ["ordre", 1]),
      step("Compare les deux ordres et la valeur marquée", "L'angle est plus grand à l'ordre 2 : l'incertitude relative est plus petite."),
    ],
    criteres: ["Lectures des deux côtés relevées", "θ et N calculés pour deux ordres", "Incertitude estimée", "Comparaison avec la valeur marquée"],
    solution: { raie: 2, ordre: 1 },
    corrige: () =>
      [1, 2].map((m) => {
        const r = goniometre(G({ ordre: m }));
        return {
          label: `Ordre ${m}`,
          value: `droite ${dm(r.lecDroite)}, gauche ${dm(r.lecGauche)}, θ = ${nb(r.demi, 5)}°, N = ${nb(traitsFromAngle(r.demi, 546.1, m), 4)} traits/mm (marqué 600, réel du modèle ${nb(GRATINGS[1].N, 4)})`,
        };
      }),
  },
  {
    id: "gonio-02-lampe-cadmium",
    lab: PH, niveau: "L2", duree: 60, equipment: "goniometre",
    titre: "Identifier les raies de la lampe à cadmium",
    objectifs: ["Utiliser un réseau étalonné pour mesurer des longueurs d'onde", "Reconnaître les raies à leur longueur d'onde", "Estimer l'incertitude de λ"],
    enonce: "Étalonne d'abord le réseau 600 avec la raie verte du mercure (ordre 1) pour connaître son pas réel. Passe ensuite à la lampe à cadmium dont les raies sont à identifier : pour chacune des quatre, relève les lectures de droite et de gauche à l'ordre 1, déduis λ = sinθ/(N m) et indique sa couleur. Compare avec les longueurs d'onde que tu trouves dans les tables.",
    steps: [
      step("Étalonne le réseau avec la raie verte du mercure", "Ordre 1, réseau 600. Garde la valeur de N mesurée."),
      step("Passe à la lampe à cadmium", "Réglage « Lampe ».", ["src", 1], ["src", 1, 1]),
      step("Relève les lectures de la première raie (bleue)", "Réglage « Raie » : n° 1.", ["raie", 0]),
      step("Fais de même pour les trois autres raies", "Raies n° 2, 3 et 4."),
      step("Calcule les longueurs d'onde avec leurs incertitudes", "λ = sinθ × 10⁶ / (N × m) en nm."),
    ],
    criteres: ["Réseau étalonné sur le mercure", "Quatre raies relevées et calculées", "Longueurs d'onde avec incertitude", "Identification comparée aux tables"],
    solution: { src: 1, raie: 0 },
    corrige: () => {
      const cal = goniometre(G({}));
      const N = traitsFromAngle(cal.demi, 546.1, 1);
      const rows: Attendu[] = [{ label: "Étalonnage : N mesuré avec le vert du mercure", value: `${nb(N, 4)} traits/mm` }];
      SOURCES[1].lines.forEach((l, i) => {
        const r = goniometre(G({ src: 1, raie: i }));
        rows.push({ label: `Raie ${l.name}`, value: `θ = ${nb(r.demi, 5)}°, λ = ${nb(lambdaFromAngle(r.demi, N, 1), 4)} nm (valeur de référence ${nb(l.nm, 4)} nm)` });
      });
      return rows;
    },
  },
  {
    id: "gonio-03-reglage-du-reseau",
    lab: PH, niveau: "L3", duree: 30, equipment: "goniometre",
    titre: "Réseau mal réglé : une erreur qui ne se voit pas à l'œil",
    objectifs: ["Voir l'effet d'un défaut d'incidence sur les deux ordres", "Comprendre pourquoi les lectures ne sont plus symétriques", "Chiffrer l'erreur commise sur le pas"],
    enonce: "Mesure le pas du réseau 600 avec la raie verte du mercure (ordre 1), d'abord réseau bien réglé, puis réseau tourné de 5°. Compare les angles à droite et à gauche, calcule N dans les deux cas. La moyenne des deux écarts est-elle un bon estimateur quand le réseau est mal réglé ? Quelle erreur relative sur N ?",
    steps: [
      step("Réseau bien réglé : lectures et calcul de N", "Réglage « Réglage du réseau » : réglé.", ["incid", 0]),
      step("Réseau tourné de 5° : lectures et calcul de N", "Réglage « Réglage du réseau ».", ["incid", 1]),
      step("Compare les écarts gauche et droite", "Que remarques-tu sur les deux angles ?"),
      step("Chiffre l'erreur relative sur N", "(N mal réglé − N réglé) / N réglé."),
    ],
    criteres: ["Mesures dans les deux montages", "Asymétrie des angles relevée", "Erreur relative calculée", "Conclusion sur le réglage"],
    solution: { incid: 1 },
    corrige: () => {
      const a = goniometre(G({})), b = goniometre(G({ incid: 1 }));
      const Na = traitsFromAngle(a.demi, 546.1, 1), Nb = traitsFromAngle(b.demi, 546.1, 1);
      return [
        { label: "Réseau réglé", value: `écarts : +${nb(a.devPlus, 5)}° et −${nb(a.devMoins, 5)}°, N = ${nb(Na, 4)} traits/mm` },
        { label: "Réseau tourné de 5°", value: `écarts : +${nb(b.devPlus, 5)}° et −${nb(b.devMoins, 5)}° (différents), N = ${nb(Nb, 4)} traits/mm` },
        { label: "Erreur relative sur N", value: `${sgn(((Nb - Na) / Na) * 100, 2)} %` },
      ];
    },
  },
  {
    id: "gonio-04-doublet-jaune",
    lab: PH, niveau: "L3", duree: 40, equipment: "goniometre",
    titre: "Séparer le doublet jaune du mercure : pouvoir de résolution",
    objectifs: ["Relier le pas du réseau et l'ordre au pouvoir de résolution", "Comparer l'écart angulaire à la résolution du vernier", "Choisir le bon réseau pour séparer deux raies proches"],
    enonce: "Les deux raies jaunes du mercure sont à 577,0 et 579,1 nm. Pour chaque réseau (300, 600 et 1200 traits/mm) à l'ordre 1, relève les lectures des deux raies et calcule l'écart angulaire. Compare à la résolution du vernier (1′). Avec quel réseau les raies sont-elles séparables ? Peut-on y arriver avec l'ordre 2 ?",
    steps: [
      step("Réseau 300 : relève les lectures des deux raies jaunes", "Raies n° 4 et 5. Réglage « Réseau ».", ["reseau", 0]),
      step("Réseau 600 : même démarche", "Réglage « Réseau ».", ["reseau", 1]),
      step("Réseau 1200 : même démarche", "Réglage « Réseau ».", ["reseau", 2]),
      step("Réseau 600, ordre 2 : même démarche", "Réglages « Réseau » et « Ordre de diffraction ».", ["ordre", 1]),
      step("Conclus sur la résolution", "L'écart angulaire est-il plus grand que le vernier ?"),
    ],
    criteres: ["Lectures pour chaque réseau", "Écarts angulaires calculés", "Comparaison avec la résolution du vernier", "Réseau et ordre à conseiller"],
    solution: { raie: 3 },
    corrige: () => {
      const rows: Attendu[] = [];
      for (const [reseau, ordre, nom] of [[0, 1, "300 traits/mm, ordre 1"], [1, 1, "600 traits/mm, ordre 1"], [2, 1, "1200 traits/mm, ordre 1"], [1, 2, "600 traits/mm, ordre 2"]] as const) {
        const r = goniometre(G({ reseau, ordre, raie: 3 }));
        const sep = r.doublet ?? 0;
        rows.push({ label: nom, value: `écart ${nb(sep, 3)}′ : ${sep >= 5 ? "séparées sans difficulté" : sep >= 2 ? "séparées de justesse (vernier : 1′)" : "non séparées"}` });
      }
      return rows;
    },
  },
];

/* ------------------------------------------------------------------ interféromètre de Michelson */
const M = (o: Partial<{ src: number; x: number; reglage: number; ref: number }>) => michelson({ src: 0, x: 0, reglage: 0, ref: 0, ...o });
const nbN = (x: number) => nb(x, 5);
const michelsons: TP[] = [
  {
    id: "mich-01-longueur-donde",
    lab: PH, niveau: "L2", duree: 40, equipment: "michelson",
    titre: "Longueur d'onde du laser He-Ne par comptage d'anneaux",
    objectifs: ["Régler un interféromètre de Michelson et repérer le défilement des anneaux", "Utiliser λ = 2Δd/N", "Remarquer qu'un étalonnage de vis introduit une erreur systématique"],
    enonce: "Avec le laser rouge, remets le compteur d'anneaux à zéro, puis tourne la vis micrométrique de 100 µm. Le compteur donne le nombre N d'anneaux défilés. Calcule λ = 2Δd/N avec Δd lu sur la vis. Compare à 632,8 nm : l'écart est-il dans ton incertitude ? Si non, pourquoi ?",
    steps: [
      step("Vérifie que la source est le laser rouge", "Réglage « Source lumineuse »."),
      step("Remets le compteur à zéro", "Bouton « Remettre le compteur d'anneaux à zéro »."),
      step("Tourne la vis jusqu'à 100 µm", "Réglage « Vis micrométrique ».", ["x", 100], ["x", 100, 100]),
      step("Relève N et calcule λ", "λ = 2Δd/N, avec Δd en nm."),
      step("Compare à 632,8 nm", "L'écart est-il compatible avec l'incertitude de lecture de la vis ?"),
    ],
    criteres: ["Compteur remis à zéro avant le déplacement", "N relevé", "λ calculée avec incertitude", "Écart interprété (étalonnage de la vis)"],
    solution: { x: 100 },
    corrige: () => {
      const r = M({ x: 100 });
      return [
        { label: "Lecture de la vis", value: `${nbN(r.lecture)} µm (± ${nb(r.U, 2)} µm)` },
        { label: "N relevé au compteur", value: nbN(r.N) },
        { label: "λ = 2Δd/N", value: `${nb(lambdaMichelson(r.lecture, r.N), 4)} nm` },
        { label: "Valeur de référence", value: "632,8 nm : l'écart d'environ 0,5 % est dû à la vis, à étalonner (TP suivant)" },
      ];
    },
  },
  {
    id: "mich-02-etalonnage-vis",
    lab: PH, niveau: "L3", duree: 45, equipment: "michelson",
    titre: "Étalonner la vis micrométrique avec le laser",
    objectifs: ["Utiliser une longueur d'onde connue comme étalon de longueur", "Déterminer l'erreur de gain d'une vis", "Corriger une mesure par un facteur d'étalonnage"],
    enonce: "Avec le laser He-Ne (632,8 nm), compte les anneaux sur 200 µm lus à la vis. Le déplacement vrai est Δd = Nλ/2. Déduis le rapport entre le déplacement vrai et la lecture, c'est le facteur d'étalonnage de la vis. Utilise-le ensuite pour corriger la mesure de λ du laser vert (532,0 nm) sur 100 µm : λ s'accorde-t-elle mieux avec la valeur attendue ?",
    steps: [
      step("Laser rouge : remets le compteur à zéro", "Bouton « Remettre le compteur d'anneaux à zéro »."),
      step("Tourne la vis jusqu'à 200 µm", "Réglage « Vis micrométrique ».", ["x", 200]),
      step("Calcule le facteur d'étalonnage", "Rapport Δd vrai / lecture."),
      step("Passe au laser vert", "Réglage « Source lumineuse ».", ["src", 1], ["src", 1, 1]),
      step("Mesure λ sur 100 µm avec et sans correction", "Remets le compteur à zéro, place la vis à 100 µm."),
    ],
    criteres: ["Facteur d'étalonnage calculé", "Incertitude estimée", "Mesure du vert corrigée", "Amélioration discutée"],
    solution: { src: 1, x: 100 },
    corrige: () => {
      const a = M({ x: 200 });
      const vrai = (a.N * 632.8) / 2000;
      const k = vrai / a.lecture;
      const b = M({ src: 1, x: 100 });
      const brute = lambdaMichelson(b.lecture, b.N);
      return [
        { label: "Rouge, 200 µm lus", value: `${nbN(a.lecture)} µm, N = ${nbN(a.N)}` },
        { label: "Déplacement vrai Nλ/2", value: `${nb(vrai, 5)} µm` },
        { label: "Facteur d'étalonnage de la vis", value: nb(k, 5) },
        { label: "Vert sans correction", value: `${nb(brute, 4)} nm` },
        { label: "Vert avec correction", value: `${nb(brute * k, 4)} nm (attendu 532,0 nm)` },
      ];
    },
  },
  {
    id: "mich-03-doublet-sodium",
    lab: PH, niveau: "L3", duree: 60, equipment: "michelson",
    titre: "Doublet du sodium : brouillages périodiques et Δλ",
    objectifs: ["Observer la disparition périodique des anneaux", "Relier la période du contraste à l'écart des deux raies", "Calculer Δλ = λ²/(2Δe)"],
    enonce: "Avec la lampe au sodium, déplace lentement la vis : le contraste des anneaux diminue puis s'annule (brouillage), puis revient. Relève les deux positions de la vis où le contraste est minimal (cherche la plus petite valeur). Leur écart est la période Δe. Calcule Δλ = λ²/(2Δe) avec λ = 589,3 nm et compare à l'écart connu des deux raies D1 et D2.",
    steps: [
      step("Choisis la lampe au sodium", "Réglage « Source lumineuse ».", ["src", 2], ["src", 2, 2]),
      step("Avance la vis et cherche le premier brouillage", "Le contraste est affiché à l'écran : cherche son minimum.", ["x", 104]),
      step("Continue jusqu'au deuxième brouillage", "Il est plus loin sur la vis."),
      step("Calcule la période Δe puis Δλ", "Δλ = λ²/(2Δe), avec Δe en nm."),
    ],
    criteres: ["Deux brouillages repérés", "Période Δe déduite avec incertitude", "Δλ calculé", "Comparaison à l'écart connu"],
    solution: { src: 2, x: 104.5 },
    corrige: () => {
      const mins: number[] = [];
      for (const [lo, hi] of [[90, 120], [380, 400]] as const) {
        let best = lo, bv = 2;
        for (let x = lo; x <= hi; x += 0.5) {
          const c = M({ src: 2, x }).contraste;
          if (c < bv) { bv = c; best = x; }
        }
        mins.push(best);
      }
      const lect = mins.map((x) => M({ src: 2, x }).lecture);
      const de = lect[1] - lect[0];
      const [a, b] = MICH_SOURCES[2].lines;
      return [
        { label: "Premier brouillage (lecture de la vis)", value: `${nbN(lect[0])} µm` },
        { label: "Deuxième brouillage (lecture de la vis)", value: `${nbN(lect[1])} µm` },
        { label: "Période Δe", value: `${nb(de, 4)} µm` },
        { label: "Δλ = λ²/(2Δe)", value: `${nb((589.3 * 589.3) / (2 * de * 1000), 3)} nm (écart connu ${nb(b - a, 2)} nm)` },
      ];
    },
  },
  {
    id: "mich-04-coin-dair",
    lab: PH, niveau: "L2", duree: 30, equipment: "michelson",
    titre: "Franges du coin d'air et laser vert",
    objectifs: ["Distinguer anneaux et franges rectilignes", "Compter des franges qui défilent", "Mesurer la longueur d'onde d'un laser inconnu"],
    enonce: "Passe en coin d'air : les franges sont des bandes rectilignes. Avec le laser vert, remets le compteur à zéro, déplace la vis de 50 µm et lis le nombre de franges qui ont défilé. Déduis la longueur d'onde du laser vert et conclus sur sa couleur. Que changerait le passage en anneaux ?",
    steps: [
      step("Passe en coin d'air", "Réglage « Réglage des miroirs ».", ["reglage", 1], ["reglage", 1, 1]),
      step("Choisis le laser vert", "Réglage « Source lumineuse ».", ["src", 1], ["src", 1, 1]),
      step("Remets le compteur à zéro puis tourne la vis de 50 µm", "Bouton « Remettre le compteur d'anneaux à zéro », puis réglage « Vis micrométrique »."),
      step("Calcule λ = 2Δd/N", "Δd en nm."),
    ],
    criteres: ["Franges rectilignes obtenues", "N relevé", "λ calculée avec incertitude", "Comparaison anneaux / coin d'air"],
    solution: { reglage: 1, src: 1, x: 50 },
    corrige: () => {
      const r = M({ src: 1, x: 50, reglage: 1 });
      return [
        { label: "Lecture de la vis", value: `${nbN(r.lecture)} µm` },
        { label: "Franges défilées", value: nbN(r.N) },
        { label: "λ", value: `${nb(lambdaMichelson(r.lecture, r.N), 4)} nm (laser vert attendu vers 532,0 nm)` },
      ];
    },
  },
];

export const OPTIQUE: TP[] = [...bancs, ...goniometres, ...michelsons];
