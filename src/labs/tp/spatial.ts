import { allenEggers, entree, type EntreeSetup } from "../sim/rentree";
import { ORBITES, VILLES, analyser, fractionSurface, lambdaEmpreinte, periode } from "../sim/couverture";
import { couverture, type ConstSetup } from "../sim/constellation";
import { step, type Attendu, type TP } from "./types";

const SP = "spatial";
const f = (x: number, d = 2) => x.toFixed(d).replace(".", ",");
const hm = (s: number) => `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")}`;

const E = (o: Partial<EntreeSetup> = {}): EntreeSetup => ({ v: 7.8, gamma: 2, beta: 300, rn: 1, ...o });
const GAMMA_MIN_LUNE = (() => { for (let g = 1; g <= 60; g++) if (entree(E({ v: 11, gamma: g, beta: 400 })).fin === "sol") return g; return 60; })();
const C = (o: Partial<ConstSetup> = {}): ConstSetup => ({ P: 8, S: 8, F: 1, h: 1200, inc: 55, eps: 10, ...o });
const N90 = (() => { for (let n = 3; n <= 12; n++) if (couverture(C({ P: n, S: n })).c1 >= 0.9) return n; return 12; })();
const GEO = 3, MOLNIYA = 4, TROMSO = 3, PARIS = 1;

export const SPATIAL: TP[] = [
  {
    id: "rent-01-angle-d-entree",
    lab: SP, niveau: "L2", duree: 45, equipment: "rentree-atmospherique",
    titre: "Rentrée : plus l'angle est raide, plus la décélération est forte",
    objectifs: ["Mesurer la décélération maximale d'une rentrée balistique", "Comparer à la formule d'Allen-Eggers", "Relier la décélération à l'angle d'entrée"],
    enonce: "Une capsule revient d'orbite basse à 7,8 km/s avec un coefficient balistique β = 300 kg/m². Fais varier l'angle d'entrée de 2° à 40° et relève la décélération maximale en g et l'altitude où elle se produit. Pour une entrée raide, la solution d'Allen-Eggers donne une décélération maximale a = v² sin γ / (2 e H), où H = 7,2 km est la hauteur d'échelle de l'atmosphère et e = 2,718. Calcule-la pour γ = 20° et compare à l'instrument. Que devient la décélération quand l'angle double ? Pourquoi l'écart avec la formule est-il plus grand pour un angle très rasant ?",
    steps: [
      step("Relève la décélération maximale pour l'angle de 2° (valeur de départ)", "Ligne « Décélération maximale »."),
      step("Règle l'angle d'entrée à 20° et relève g maximal et son altitude", "Réglage « Angle d'entrée sous l'horizon ».", ["gamma", 20], ["gamma", 20, 20]),
      step("Calcule a = v² sin γ / (2 e H) à la main et convertis en g", "v = 7800 m/s ; H = 7200 m ; g = 9,81 m/s²."),
      step("Relève la décélération pour 3°, 10° et 40° et trace-la en fonction de sin γ", "Réglage « Angle d'entrée »."),
      step("Explique l'écart avec la formule pour un angle rasant", "La formule néglige la pesanteur et la courbure de la Terre."),
    ],
    criteres: ["Valeurs relevées pour plusieurs angles", "Formule appliquée correctement", "Proportionnalité à sin γ constatée", "Écart aux petits angles expliqué"],
    solution: { gamma: 20 },
    corrige: () => {
      const rows: Attendu[] = [3, 10, 20, 40].map((g) => { const r = entree(E({ gamma: g })), a = allenEggers(E({ gamma: g })); return { label: `γ = ${g}°`, value: `${f(r.gMax, 1)} g à ${f(r.hGMax / 1000, 1)} km (formule : ${f(a.gMax, 1)} g à ${f(a.hG / 1000, 1)} km)` }; });
      const a20 = allenEggers(E({ gamma: 20 })), r20 = entree(E({ gamma: 20 })), r40 = entree(E({ gamma: 40 }));
      return [
        ...rows,
        { label: "Calcul à la main (20°)", value: `a = 7800² × ${f(Math.sin(Math.PI / 9), 4)} / (2 × 2,718 × 7200) = ${f(a20.gMax * 9.80665, 0)} m/s², soit ${f(a20.gMax, 1)} g ; instrument : ${f(r20.gMax, 1)} g (écart ${f((r20.gMax / a20.gMax - 1) * 100, 1)} %)` },
        { label: "Angle double (20° → 40°)", value: `la décélération est multipliée par ${f(r40.gMax / r20.gMax, 2)} ; sin 40° / sin 20° = ${f(Math.sin((40 * Math.PI) / 180) / Math.sin((20 * Math.PI) / 180), 2)}` },
        { label: "Écart aux petits angles", value: "pour 3° la formule sous-estime nettement : en entrée rasante, la trajectoire est presque horizontale, la pesanteur et la courbure de la Terre (qui maintiennent l'engin dans l'atmosphère) ne sont plus négligeables. L'hypothèse « trajectoire rectiligne » n'est valable que pour une entrée raide." },
      ];
    },
  },
  {
    id: "rent-02-coefficient-balistique",
    lab: SP, niveau: "L2", duree: 45, equipment: "rentree-atmospherique",
    titre: "Le coefficient balistique décide de l'altitude, pas de la décélération",
    objectifs: ["Interpréter le coefficient balistique β = m/(Cd·A)", "Constater que la décélération maximale n'en dépend pas", "Mesurer l'effet sur la chaleur et la vitesse d'arrivée"],
    enonce: "Pour une entrée à 7,8 km/s sous 20°, relève la décélération maximale, l'altitude où elle se produit, le flux de chaleur maximal, la charge thermique et la vitesse d'arrivée au sol pour β = 100, 300, 1000 et 3000 kg/m². Une météorite compacte et dense est un corps à β élevé ; une feuille de papier est un corps à β faible. Que remarques-tu sur la décélération maximale ? Où l'engin freine-t-il quand β augmente ? Pourquoi le flux de chaleur et la charge thermique augmentent-ils avec β ? Qu'en déduis-tu pour un engin qui doit se poser en douceur ?",
    steps: [
      step("Règle l'angle d'entrée à 20°", "Réglage « Angle d'entrée sous l'horizon ».", ["gamma", 20], ["gamma", 20, 20]),
      step("Relève décélération, altitude, flux, charge et vitesse d'arrivée pour β = 100", "Réglage « Coefficient balistique β »."),
      step("Fais de même pour β = 300, puis 1000 et 3000", "Compare les quatre lignes.", ["beta", 1000], ["beta", 1000, 1000]),
      step("Calcule le rapport des altitudes du maximum entre β = 100 et β = 3000", "Allen-Eggers : ρ(h*) = β sin γ / H."),
      step("Explique pourquoi un corps léger arrive lentement et chauffe moins", "Plus β est faible, plus l'air freine tôt, là où il est rare."),
    ],
    criteres: ["Quatre cas relevés", "Décélération maximale indépendante de β constatée", "Altitude du maximum interprétée", "Conséquence sur la chaleur et l'arrivée au sol"],
    solution: { gamma: 20, beta: 1000 },
    corrige: () => {
      const r = (b: number) => entree(E({ gamma: 20, beta: b }));
      return [
        ...[100, 300, 1000, 3000].map((b) => ({ label: `β = ${b} kg/m²`, value: `${f(r(b).gMax, 1)} g à ${f(r(b).hGMax / 1000, 1)} km ; flux ${f(r(b).qMax / 1e6, 2)} MW/m² ; charge ${f(r(b).Q / 1e6, 0)} MJ/m² ; arrivée à ${f(r(b).vFin, 0)} m/s` })),
        { label: "Décélération maximale", value: "la même (environ " + f(r(300).gMax, 0) + " g) pour tous : elle ne dépend que de la vitesse d'entrée et de l'angle, pas de β. Seul l'endroit où elle a lieu change." },
        { label: "Altitude du maximum", value: `il se produit là où ρ(h) = β sin γ / H : plus β est grand, plus l'air nécessaire est dense, donc plus bas. De ${f(r(100).hGMax / 1000, 0)} km à ${f(r(3000).hGMax / 1000, 0)} km entre β = 100 et 3000.` },
        { label: "Chaleur", value: "un corps à β élevé arrive plus vite dans l'air dense : le flux de chaleur (∝ √ρ v³) est plus élevé et la charge thermique croît comme √β. Un corps léger freine haut, là où l'air est ténu, et dissipe son énergie sur une plus longue durée avec un flux plus faible." },
        { label: "Atterrissage", value: "la vitesse d'arrivée tend vers la vitesse limite √(2 β g / ρ0), proportionnelle à √β : pour se poser en douceur, il faut un β faible (grande surface, parachute) ; un corps compact arrive très vite." },
      ];
    },
  },
  {
    id: "rent-03-retour-lunaire",
    lab: SP, niveau: "L3", duree: 55, equipment: "rentree-atmospherique",
    titre: "Retour de la Lune : le corridor d'entrée d'une capsule sans portance",
    objectifs: ["Identifier le ricochet comme limite basse du corridor", "Identifier la décélération supportable comme limite haute", "Conclure sur le besoin de portance"],
    enonce: "Une capsule (β = 400 kg/m²) revient de la Lune à 11 km/s. Si elle entre trop rasante, elle ricoche et ressort de l'atmosphère ; si elle entre trop raide, la décélération est excessive. Pour des angles de 1° à 8°, relève si la capsule reste dans l'atmosphère et la décélération maximale. Quel est l'angle minimal qui évite le ricochet ? Quelle décélération obtient-on alors ? Un équipage supporte environ 10 g quelques minutes : existe-t-il un angle qui respecte les deux limites pour une capsule balistique ? Comment les capsules réelles s'en sortent-elles ?",
    steps: [
      step("Règle la vitesse d'entrée à 11 km/s", "Réglage « Vitesse d'entrée ».", ["v", 11], ["v", 11, 11]),
      step("Règle le coefficient balistique à 400 kg/m²", "Réglage « Coefficient balistique β »."),
      step("Cherche l'angle minimal qui évite le ricochet", "Ligne « Fin de la rentrée ».", ["gamma", GAMMA_MIN_LUNE], ["gamma", GAMMA_MIN_LUNE, 60]),
      step("Relève la décélération maximale à cet angle", "Ligne « Décélération maximale »."),
      step("Conclus sur l'existence d'un corridor pour une capsule sans portance", "Compare à la limite de 10 g."),
    ],
    criteres: ["Angle limite de ricochet trouvé", "Décélération correspondante relevée", "Corridor discuté", "Rôle de la portance évoqué"],
    solution: { v: 11, gamma: GAMMA_MIN_LUNE },
    corrige: () => {
      const r = (g: number) => entree(E({ v: 11, gamma: g, beta: 400 }));
      const lim = r(GAMMA_MIN_LUNE), sous = r(GAMMA_MIN_LUNE - 1);
      return [
        ...[1, 2, 3, 4, 5, 6, 7, 8].map((g) => ({ label: `γ = ${g}°`, value: `${r(g).fin === "rebond" ? "ricochet" : "reste dans l'atmosphère"} ; ${f(r(g).gMax, 1)} g` })),
        { label: "Angle limite", value: `${GAMMA_MIN_LUNE}° : à ${GAMMA_MIN_LUNE - 1}° la capsule ricoche (${f(sous.gMax, 1)} g seulement avant de ressortir)` },
        { label: "Décélération à la limite", value: `${f(lim.gMax, 1)} g, déjà ${lim.gMax > 10 ? "au-dessus" : "sous"} de 10 g` },
        { label: "Corridor", value: lim.gMax > 10 ? "il n'y en a pas : la limite basse (ricochet) est déjà supérieure à la limite haute (10 g). Une capsule balistique ne peut pas faire un retour lunaire sans soumettre l'équipage à plus de 10 g." : "il existe un étroit corridor entre ricochet et décélération maximale supportable." },
        { label: "Les capsules réelles", value: "elles ont un centre de gravité décalé qui leur donne une portance : en les inclinant, on modifie la trajectoire pour freiner longtemps en haute atmosphère, ou pour sortir un instant (rentrée à rebond, ce qu'a utilisé Apollo) et rentrer en douceur. Le modèle ci-dessus, sans portance, ne le représente pas ; il ne représente pas non plus le rayonnement du plasma, qui domine à 11 km/s." },
      ];
    },
  },
  {
    id: "rent-04-rayon-du-nez",
    lab: SP, niveau: "L3", duree: 40, equipment: "rentree-atmospherique",
    titre: "Un nez émoussé chauffe moins : flux de chaleur et rayon du nez",
    objectifs: ["Vérifier que le flux de chaleur varie en 1/√Rn", "Constater que la décélération ne dépend pas du nez", "Justifier la forme émoussée des capsules"],
    enonce: "Pour une rentrée à 7,8 km/s sous 10° avec β = 300 kg/m², relève le flux de chaleur maximal pour des rayons de nez de 0,3 m, 0,5 m, 1 m et 2 m. Vérifie que le produit du flux par √Rn est constant. Que devient la décélération maximale ? Pourquoi les capsules de rentrée ont-elles un nez très arrondi ? Pourquoi un engin pointu chauffe-t-il beaucoup plus à son sommet ?",
    steps: [
      step("Règle l'angle d'entrée à 10°", "Réglage « Angle d'entrée sous l'horizon ».", ["gamma", 10], ["gamma", 10, 10]),
      step("Règle le rayon du nez à 0,3 m et relève le flux maximal", "Réglage « Rayon du nez ».", ["rn", 0.3], ["rn", 0.3, 0.3]),
      step("Relève le flux pour 0,5 m, 1 m et 2 m", "Ligne « Flux de chaleur maximal »."),
      step("Calcule flux × √Rn pour chaque cas", "Doit être constant."),
      step("Relève la décélération maximale et explique la forme des capsules", "Le nez n'intervient que dans le flux de chaleur."),
    ],
    criteres: ["Quatre flux relevés", "Constance de flux × √Rn", "Décélération indépendante constatée", "Justification de la forme émoussée"],
    solution: { gamma: 10, rn: 0.3 },
    corrige: () => {
      const r = (rn: number) => entree(E({ gamma: 10, rn }));
      return [
        ...[0.3, 0.5, 1, 2].map((rn) => ({ label: `Rn = ${f(rn, 2)} m`, value: `flux maximal ${f(r(rn).qMax / 1e6, 3)} MW/m² ; flux × √Rn = ${f((r(rn).qMax / 1e6) * Math.sqrt(rn), 3)} ; ${f(r(rn).gMax, 1)} g` })),
        { label: "Rapport", value: `de 0,3 m à 1 m le flux est divisé par ${f(r(0.3).qMax / r(1).qMax, 2)} = √(1/0,3)` },
        { label: "Décélération", value: "inchangée : elle ne dépend que de la vitesse, de l'angle et de β." },
        { label: "Pourquoi un nez émoussé", value: "la formule de Sutton-Graves donne un flux inversement proportionnel à √Rn : un nez très arrondi éloigne l'onde de choc du corps et répartit l'échauffement. Un engin pointu (rayon faible) concentre le flux à son sommet, qui fond ou s'érode. C'est le choix des capsules (grand rayon) face à des cônes pointus." },
        { label: "Limite", value: "le modèle ne contient que le chauffage convectif au point d'arrêt ; aux fortes vitesses, le rayonnement du gaz chaud devient important et croît avec le rayon du nez, ce qui nuance cette conclusion." },
      ];
    },
  },
  {
    id: "couv-01-empreinte",
    lab: SP, niveau: "L2", duree: 40, equipment: "couverture-satellite",
    titre: "L'empreinte d'un satellite selon son altitude",
    objectifs: ["Calculer le demi-angle d'empreinte λ = arccos(R cos ε / (R + h)) − ε", "Calculer la part de la surface vue", "Évaluer la couverture de la Terre par trois satellites géostationnaires"],
    enonce: "Un satellite à l'altitude h voit une calotte de la Terre. Avec un angle de visibilité minimal ε, le demi-angle au centre de la Terre vaut λ = arccos(R cos ε / (R + h)) − ε, R = 6371 km. Calcule λ et la part de la surface (1 − cos λ)/2 pour h = 550, 800, 20 200 et 35 786 km avec ε = 0°, puis avec ε = 10°. Compare avec l'instrument. Trois satellites géostationnaires espacés de 120° couvrent-ils toute la Terre ? Jusqu'à quelle latitude ?",
    steps: [
      step("Calcule λ pour h = 35 786 km avec ε = 0°", "R + h = 42 157 km."),
      step("Règle l'orbite géostationnaire et l'angle minimal à 0° et relève l'empreinte", "Ligne « Empreinte à l'instant choisi ».", ["orb", GEO], ["orb", GEO, GEO]),
      step("Passe l'angle de visibilité à 0°", "Réglage « Angle de visibilité minimal ».", ["eps", 0], ["eps", 0, 0]),
      step("Relève l'empreinte des quatre orbites avec ε = 0° puis 10°", "Réglage « Orbite »."),
      step("Déduis la couverture de trois satellites géostationnaires et la latitude maximale", "Les pôles sont-ils couverts ?"),
    ],
    criteres: ["Formule appliquée", "Quatre altitudes comparées", "Effet de l'angle minimal", "Limite en latitude du géostationnaire"],
    solution: { orb: GEO, eps: 0 },
    corrige: () => {
      const hs = [550, 800, 20200, 35786];
      return [
        ...hs.flatMap((h) => [0, 10].map((e) => ({ label: `h = ${h} km, ε = ${e}°`, value: `λ = ${f(lambdaEmpreinte(h, e), 1)}° ; ${f(fractionSurface(h, e) * 100, 1)} % de la surface` }))),
        { label: "Trois géostationnaires", value: `à ε = 0°, chaque satellite voit jusqu'à ${f(lambdaEmpreinte(35786, 0), 1)}° de latitude (sur l'équateur) : trois satellites à 120° couvrent toutes les longitudes aux basses latitudes, mais ni les pôles (au-delà de ${f(lambdaEmpreinte(35786, 0), 1)}°) ni les régions où l'angle de visibilité est bas.` },
        { label: "Avec ε = 10°", value: `la limite tombe à ${f(lambdaEmpreinte(35786, 10), 1)}° de latitude : les zones polaires (Arctique, Antarctique) et les latitudes élevées sont mal desservies.` },
        { label: "Remarque", value: "l'empreinte croît avec l'altitude mais de moins en moins vite : passer de 20 200 à 35 786 km ajoute 15 000 km pour un gain de 12 % de surface seulement. Mais un satellite plus haut a une liaison plus longue (retard et atténuation plus grands)." },
      ];
    },
  },
  {
    id: "couv-02-basse-orbite",
    lab: SP, niveau: "L2", duree: 45, equipment: "couverture-satellite",
    titre: "Un satellite en basse orbite vu de Dakar : passages et temps d'attente",
    objectifs: ["Compter les passages et leur durée", "Mesurer le temps sans satellite", "Estimer le nombre de satellites pour une couverture continue"],
    enonce: "Sur 24 heures, relève pour Dakar, avec un angle de visibilité minimal de 10° puis 5°, le nombre de passages d'un satellite de la basse orbite de 550 km (53°), la durée du plus long passage, la plus longue durée sans satellite et la fraction du temps où il est visible. Même exercice pour l'orbite polaire de 800 km. Pourquoi un passage dure-t-il quelques minutes seulement ? En supposant des satellites régulièrement répartis, combien en faudrait-il pour que l'un d'eux soit toujours visible ? Pourquoi cette estimation est-elle optimiste ?",
    steps: [
      step("Règle un angle de visibilité de 10° (valeur de départ) et relève les passages", "Ligne « Passages au-dessus de l'angle minimal »."),
      step("Passe à 5° et relève de nouveau", "Réglage « Angle de visibilité minimal ».", ["eps", 5], ["eps", 5, 5]),
      step("Choisis l'orbite polaire et relève les mêmes grandeurs", "Réglage « Orbite »."),
      step("Calcule la période de l'orbite de 550 km et explique la durée d'un passage", "T = 2π √(a³/μ)."),
      step("Estime le nombre de satellites pour une présence continue", "N ≈ 1 / fraction de temps visible."),
    ],
    criteres: ["Passages relevés pour deux angles et deux orbites", "Durée d'un passage expliquée", "Estimation de N", "Limite de l'estimation"],
    solution: { eps: 5 },
    corrige: () => {
      const a = (orb: number, eps: number) => analyser(ORBITES[orb], 0, eps, 24);
      const ligne = (orb: number, eps: number): Attendu => { const x = a(orb, eps); return { label: `${ORBITES[orb].nom.split(",")[0]}, ε = ${eps}°`, value: `${x.passages.length} passages ; plus long ${f(x.plusLong / 60, 1)} min ; plus longue attente ${f(x.trou / 3600, 1)} h ; visible ${f(x.visible * 100, 1)} % du temps ; élévation max ${f(x.elMaxi, 0)}°` }; };
      const x = a(0, 5);
      return [
        ligne(0, 10), ligne(0, 5), ligne(1, 10), ligne(1, 5),
        { label: "Période à 550 km", value: `${f(periode(ORBITES[0]) / 60, 1)} min : le satellite fait le tour de la Terre en une heure et demie, il ne reste donc au-dessus de l'horizon d'une ville que quelques minutes (l'empreinte fait seulement ${f(lambdaEmpreinte(550, 5) * 2, 0)}° de large)` },
        { label: "Estimation du nombre de satellites", value: `visible ${f(x.visible * 100, 1)} % du temps : il en faudrait environ ${f(1 / x.visible, 0)} régulièrement répartis (ε = 5°) pour qu'un soit toujours visible de Dakar` },
        { label: "Limite", value: "l'estimation est optimiste : les passages d'un seul satellite ne sont pas répartis régulièrement dans la journée (trou de plusieurs heures) ; avec un plan unique, les satellites passent tous sur la même trace. C'est pourquoi les constellations répartissent les satellites sur plusieurs plans." },
      ];
    },
  },
  {
    id: "couv-03-geostationnaire-et-latitude",
    lab: SP, niveau: "L2", duree: 40, equipment: "couverture-satellite",
    titre: "Le géostationnaire vu de Dakar, de Paris, de Tromsø et de Quito",
    objectifs: ["Relever l'élévation d'un satellite géostationnaire selon le lieu", "Relier élévation, latitude et écart de longitude", "Identifier les limites d'une couverture géostationnaire"],
    enonce: "Le satellite géostationnaire est placé à 0° de longitude, au-dessus de l'équateur. Relève son élévation maximale vue de Dakar (14,7° N, 17,4° O), de Paris (48,9° N, 2,4° E), de Johannesburg (26,2° S, 28° E), de Tromsø (69,7° N, 18,9° E) et de Quito (0,2° S, 78,5° O), avec un angle de visibilité minimal de 10°. Dans quels lieux est-il visible ? Pourquoi l'élévation diminue-t-elle avec la latitude et avec l'écart de longitude ? À Tromsø, que se passe-t-il avec 15° minimum ?",
    steps: [
      step("Choisis l'orbite géostationnaire", "Réglage « Orbite ».", ["orb", GEO], ["orb", GEO, GEO]),
      step("Relève l'élévation vue de Dakar, de Paris et de Johannesburg", "Réglage « Ville observatrice »."),
      step("Choisis Tromsø et relève l'élévation", "Elle est proche de 10°.", ["ville", TROMSO], ["ville", TROMSO, TROMSO]),
      step("Relève l'élévation vue de Quito et explique", "Écart de 78° en longitude."),
      step("Passe l'angle minimal à 15° pour Tromsø", "Le satellite est-il encore utilisable ?"),
    ],
    criteres: ["Élévations relevées", "Visibilité par ville établie", "Explication par la géométrie", "Limites d'usage évoquées"],
    solution: { orb: GEO, ville: TROMSO },
    corrige: () => {
      const rows: Attendu[] = VILLES.map((v, i) => { const a = analyser(ORBITES[GEO], i, 10, 2); return { label: v.nom, value: `élévation ${f(a.elMaxi, 1)}° ; ${a.visible === 1 ? "visible en permanence" : "non visible avec 10° minimum"}` }; });
      const t15 = analyser(ORBITES[GEO], TROMSO, 15, 2);
      return [
        ...rows,
        { label: "Explication", value: "le satellite est à 42 157 km du centre de la Terre ; plus on s'éloigne du point situé sous lui (en latitude ou en longitude), plus l'angle au centre augmente et plus le satellite se rapproche de l'horizon. À 81,3° d'angle au centre il est exactement à l'horizon ; avec 10° minimum, il disparaît à 71,4°." },
        { label: "Tromsø avec 15°", value: `${t15.visible === 0 ? "le satellite n'est plus visible" : "encore visible"} : à ${f(t15.elMaxi, 1)} d'élévation il frôle l'horizon ; un relief, un immeuble ou un arbre suffit à le masquer. Les régions polaires ne sont pas desservies de façon fiable par le géostationnaire.` },
        { label: "Conséquence", value: "les services de haute latitude utilisent d'autres solutions : orbites très elliptiques (Molniya, Tundra) ou constellations en basse orbite inclinées." },
      ];
    },
  },
  {
    id: "couv-04-molniya",
    lab: SP, niveau: "L3", duree: 55, equipment: "couverture-satellite",
    titre: "Molniya : une orbite elliptique pour les hautes latitudes",
    objectifs: ["Analyser une orbite très elliptique", "Mesurer le temps de visibilité depuis une haute latitude", "Comparer au satellite géostationnaire"],
    enonce: "L'orbite de Molniya a une période de 12 h, une inclinaison de 63,4° et une excentricité de 0,74 : son périgée est à 500 km, son apogée à près de 40 000 km. Relève, pour Tromsø puis pour Paris, sur 24 heures et avec 10° minimum, le nombre de passages, le plus long, la fraction de temps visible et l'élévation maximale. Compare avec le satellite géostationnaire vu de Tromsø. Où le satellite se trouve-t-il le plus longtemps ? Pourquoi son apogée est-il choisi au-dessus de l'hémisphère nord ? Combien de satellites faut-il pour une couverture continue ?",
    steps: [
      step("Choisis l'orbite de Molniya", "Réglage « Orbite ».", ["orb", MOLNIYA], ["orb", MOLNIYA, MOLNIYA]),
      step("Choisis Tromsø et relève passages, durée du plus long, visibilité et élévation", "Réglage « Ville observatrice ».", ["ville", TROMSO], ["ville", TROMSO, TROMSO]),
      step("Relève les mêmes grandeurs pour Paris", "Réglage « Ville observatrice »."),
      step("Fais défiler l'instant affiché de 0 à 720 minutes et note la vitesse et l'altitude", "Réglage « Instant affiché »."),
      step("Compare avec le géostationnaire vu de Tromsø et conclus", "Élévation et visibilité."),
    ],
    criteres: ["Mesures de visibilité relevées", "Loi des aires (vitesse faible à l'apogée) constatée", "Comparaison au géostationnaire", "Nombre de satellites pour une couverture continue"],
    solution: { orb: MOLNIYA, ville: TROMSO },
    corrige: () => {
      const a = (o: number, v: number) => analyser(ORBITES[o], v, 10, 24);
      const t = a(MOLNIYA, TROMSO), p = a(MOLNIYA, PARIS), g = a(GEO, TROMSO);
      return [
        { label: "Orbite", value: `période ${hm(periode(ORBITES[MOLNIYA]))} ; périgée ${f(ORBITES[MOLNIYA].a * (1 - 0.74) - 6371, 0)} km, apogée ${f(ORBITES[MOLNIYA].a * 1.74 - 6371, 0)} km` },
        { label: "Tromsø", value: `${t.passages.length} passages ; plus long ${hm(t.plusLong)} ; visible ${f(t.visible * 100, 0)} % du temps ; élévation max ${f(t.elMaxi, 0)}°` },
        { label: "Paris", value: `${p.passages.length} passages ; plus long ${hm(p.plusLong)} ; visible ${f(p.visible * 100, 0)} % du temps ; élévation max ${f(p.elMaxi, 0)}°` },
        { label: "Géostationnaire vu de Tromsø", value: `élévation ${f(g.elMaxi, 1)}° seulement, contre ${f(t.elMaxi, 0)}° pour Molniya` },
        { label: "Loi des aires", value: "la vitesse est de 9–10 km/s au périgée et inférieure à 2 km/s près de l'apogée : le satellite passe la majeure partie de sa période (environ 8 heures) à haute altitude, presque immobile, au-dessus de l'hémisphère nord." },
        { label: "Nombre de satellites", value: "chaque satellite sert une dizaine d'heures par jour depuis ces latitudes, avec deux apogées par jour dans des longitudes opposées : trois satellites décalés sont utilisés pour une couverture continue d'une région." },
        { label: "Limites", value: "sans aplatissement de la Terre, la ligne des apsides ne dérive pas ; l'inclinaison de 63,4° (inclinaison critique) la maintient fixe dans la réalité. Ce modèle ne montre pas cette précession." },
      ];
    },
  },
  {
    id: "const-01-combien-de-satellites",
    lab: SP, niveau: "L2", duree: 50, equipment: "constellation-walker",
    titre: "Combien de satellites pour couvrir 90 % de la Terre ?",
    objectifs: ["Lire la couverture d'une constellation de Walker", "Comparer à la borne sans recouvrement", "Constater les rendements décroissants"],
    enonce: "Une constellation de Walker à 1200 km d'altitude et 55° d'inclinaison est composée de P plans de P satellites, avec un angle de visibilité minimal de 10°. Relève la part de la surface couverte par au moins un satellite pour P = 3 à 10. À partir de quelle taille dépasse-t-on 90 % ? Compare à la borne obtenue en supposant que les empreintes ne se chevauchent jamais, N × (1 − cos λ)/2. Pourquoi ne peut-on pas atteindre 100 % avec peu de satellites ? Pourquoi le dernier pour cent coûte-t-il si cher ?",
    steps: [
      step("Règle 7 plans", "Réglage « Nombre de plans ».", ["P", N90], ["P", N90, N90]),
      step("Règle 7 satellites par plan", "Réglage « Satellites par plan ».", ["S", N90], ["S", N90, N90]),
      step("Relève la couverture pour 3×3, 4×4, 5×5, 6×6, 7×7 et 10×10 satellites", "Ligne « Couverture par au moins 1 satellite »."),
      step("Compare à la borne sans recouvrement", "Ligne « Borne sans recouvrement »."),
      step("Explique les rendements décroissants", "Les empreintes se chevauchent de plus en plus."),
    ],
    criteres: ["Tableau de couvertures relevé", "Taille minimale pour 90 % trouvée", "Borne théorique comparée", "Rendements décroissants expliqués"],
    solution: { P: N90, S: N90 },
    corrige: () => {
      const c = (n: number) => couverture(C({ P: n, S: n }));
      const rows: Attendu[] = [3, 4, 5, 6, N90, 10].filter((n, i, a) => a.indexOf(n) === i).map((n) => ({ label: `${n} × ${n} = ${n * n} satellites`, value: `${f(c(n).c1 * 100, 1)} % couvert ; borne sans recouvrement ${f(c(n).maxTheorique * 100, 0)} %` }));
      return [
        ...rows,
        { label: "90 %", value: `atteint pour ${N90} × ${N90} = ${N90 * N90} satellites (${f(c(N90).c1 * 100, 1)} %)` },
        { label: "Pourquoi pas 100 %", value: `un satellite ne voit que ${f(c(N90).unSeul * 100, 1)} % de la surface ; avec ${N90 * N90} satellites la borne sans recouvrement dépasse 100 %, mais les empreintes se chevauchent forcément (disques) et laissent des trous entre elles` },
        { label: "Dernier pour cent", value: `de ${f(c(8).c1 * 100, 1)} % à ${f(c(10).c1 * 100, 1)} % entre 64 et 100 satellites : chaque satellite ajouté tombe surtout sur une zone déjà couverte. Une couverture continue totale exige beaucoup de satellites ou des orbites plus hautes.` },
      ];
    },
  },
  {
    id: "const-02-altitude",
    lab: SP, niveau: "L2", duree: 40, equipment: "constellation-walker",
    titre: "Monter en altitude : moins de satellites, mais une liaison plus longue",
    objectifs: ["Relever l'effet de l'altitude sur l'empreinte et la couverture", "Évaluer l'efficacité de la constellation", "Discuter le compromis altitude / retard"],
    enonce: "Pour une constellation de 8 plans de 8 satellites inclinée à 55°, avec 10° de visibilité minimale, relève le demi-angle d'empreinte, la part vue par un seul satellite et la couverture totale pour des altitudes de 600, 1200 et 2000 km. Que gagne-t-on en montant ? Quelle est l'efficacité (couverture sur borne sans recouvrement) ? Quel est le prix en termes de retard de propagation (aller-retour sol-satellite à l'aplomb) ?",
    steps: [
      step("Règle 600 km d'altitude et relève empreinte et couverture", "Réglage « Altitude ».", ["h", 600], ["h", 600, 600]),
      step("Relève les mêmes grandeurs à 1200 km", "Réglage « Altitude »."),
      step("Relève les mêmes grandeurs à 2000 km", "Réglage « Altitude »."),
      step("Calcule l'efficacité pour chaque altitude", "Couverture divisée par la borne sans recouvrement."),
      step("Calcule le retard aller-retour pour chaque altitude", "2 h / c, avec c = 300 000 km/s."),
    ],
    criteres: ["Trois altitudes relevées", "Gain de couverture chiffré", "Efficacité calculée", "Retard de propagation évalué"],
    solution: { h: 600 },
    corrige: () => {
      const c = (h: number) => couverture(C({ h }));
      return [
        ...[600, 1200, 2000].map((h) => ({ label: `${h} km`, value: `λ = ${f(c(h).lambda, 1)}° ; un satellite voit ${f(c(h).unSeul * 100, 2)} % ; couverture ${f(c(h).c1 * 100, 1)} % ; efficacité ${f((c(h).c1 / c(h).maxTheorique) * 100, 0)} % ; retard aller-retour ${f((2 * h) / 300, 1)} ms` })),
        { label: "Gain", value: `de 600 à 2000 km la couverture passe de ${f(c(600).c1 * 100, 0)} % à ${f(c(2000).c1 * 100, 0)} % avec le même nombre de satellites : une plus grande empreinte compense directement le petit nombre` },
        { label: "Prix", value: "plus de retard (13 ms à 2000 km contre 4 ms à 600 km, aller-retour minimal), une atténuation plus forte et des satellites qui traversent les ceintures de radiation (Van Allen vers 1000–6000 km). C'est pourquoi les services à faible latence choisissent 500–1200 km avec beaucoup de satellites." },
      ];
    },
  },
  {
    id: "const-03-inclinaison",
    lab: SP, niveau: "L3", duree: 45, equipment: "constellation-walker",
    titre: "Inclinaison : couvrir les pôles ou concentrer sur les populations",
    objectifs: ["Lire la couverture selon la latitude", "Relier l'inclinaison à la latitude maximale servie", "Comparer constellation inclinée et polaire"],
    enonce: "Pour 8 plans de 8 satellites à 1200 km avec 10° de visibilité minimale, compare une inclinaison de 55° et une inclinaison de 90° : relève la couverture globale, puis la couverture aux latitudes 0°, 30°, 60° et au voisinage du pôle (87,5°). Que constates-tu ? Pourquoi la constellation à 55° ne dessert-elle pas les pôles ? Quelle latitude maximale est desservie (inclinaison plus demi-angle d'empreinte) ? Pourquoi une constellation polaire a-t-elle des satellites très concentrés près des pôles ?",
    steps: [
      step("Relève la couverture selon la latitude à 55° (valeur de départ)", "Courbe de couverture à droite de la carte."),
      step("Passe l'inclinaison à 90°", "Réglage « Inclinaison ».", ["inc", 90], ["inc", 90, 90]),
      step("Relève la couverture globale et aux latitudes 0°, 30°, 60°, 87,5°", "Tracé « couverture par latitude »."),
      step("Calcule la latitude maximale servie à 55°", "Inclinaison + demi-angle de l'empreinte."),
      step("Explique pourquoi les satellites sont concentrés près des pôles à 90°", "Tous les plans se croisent aux pôles."),
    ],
    criteres: ["Couvertures par latitude relevées", "Pôles non desservis à 55° constatés", "Latitude maximale calculée", "Concentration aux pôles expliquée"],
    solution: { inc: 90 },
    corrige: () => {
      const lat = (c: ReturnType<typeof couverture>, la: number) => c.parLat.find((p) => Math.abs(p.lat - la) < 3)!.c1 * 100;
      const a = couverture(C({ inc: 55 })), b = couverture(C({ inc: 90 }));
      const ligne = (c: ReturnType<typeof couverture>, inc: number): Attendu => ({ label: `${inc}°`, value: `globale ${f(c.c1 * 100, 1)} % ; latitude 2,5° : ${f(lat(c, 2.5), 0)} % ; 32,5° : ${f(lat(c, 32.5), 0)} % ; 62,5° : ${f(lat(c, 62.5), 0)} % ; 87,5° : ${f(lat(c, 87.5), 0)} %` });
      return [
        ligne(a, 55), ligne(b, 90),
        { label: "Latitude maximale à 55°", value: `${f(55 + a.lambda, 0)}° (inclinaison 55° + demi-angle d'empreinte ${f(a.lambda, 1)}°) : au-delà, aucun satellite n'est visible avec 10° minimum` },
        { label: "Pourquoi les pôles manquent", value: "un satellite d'inclinaison i n'atteint jamais une latitude supérieure à i : à 55°, les régions polaires ne sont vues que du bord de l'empreinte, et pas avec 10° d'élévation." },
        { label: "Constellation polaire", value: "tous les plans passent par les pôles : les satellites s'y croisent et s'y accumulent (surcoût inutile), alors que près de l'équateur ils sont plus espacés. On le voit sur la carte : couverture parfaite aux pôles mais un peu moins à l'équateur. Pour desservir les populations (situées entre 50° S et 60° N), on préfère une inclinaison moyenne." },
      ];
    },
  },
  {
    id: "const-04-positionnement",
    lab: SP, niveau: "L3", duree: 50, equipment: "constellation-walker",
    titre: "Positionnement : voir au moins quatre satellites",
    objectifs: ["Interpréter la couverture par au moins 4 satellites", "Mesurer l'effet de l'angle de visibilité minimal", "Dimensionner une constellation de positionnement"],
    enonce: "Un récepteur de positionnement doit voir au moins quatre satellites pour calculer sa position et son heure. Pour une constellation à 1200 km et 55°, compare la part de la surface couverte par au moins quatre satellites pour 8×8 satellites avec 10° puis 5° de visibilité minimale, puis pour 12×12 avec 10° puis 5°. Quel est l'effet de l'angle minimal ? Que se passe-t-il avec 40° ? Pourquoi les constellations de positionnement ont-elles autant de satellites et sont-elles à plus haute altitude (20 000 km) ?",
    steps: [
      step("Relève la couverture par au moins 4 satellites pour 8×8 avec 10°", "Ligne « Couverture par au moins 4 satellites »."),
      step("Passe l'angle minimal à 5°", "Réglage « Angle de visibilité minimal ».", ["eps", 5], ["eps", 5, 5]),
      step("Passe à 12 plans de 12 satellites", "Réglages « Nombre de plans » et « Satellites par plan ».", ["P", 12], ["P", 12, 12]),
      step("Règle 12 satellites par plan et relève avec 5° puis 10°", "Réglage « Satellites par plan ».", ["S", 12], ["S", 12, 12]),
      step("Teste un angle minimal de 40° et conclus", "Les immeubles et les arbres imposent souvent 15 à 20°."),
    ],
    criteres: ["Couvertures par au moins 4 relevées", "Effet de l'angle minimal chiffré", "Cas de 40° commenté", "Choix d'une constellation de positionnement discuté"],
    solution: { eps: 5, P: 12, S: 12 },
    corrige: () => {
      const c = (P: number, S: number, eps: number) => couverture(C({ P, S, eps }));
      return [
        ...([[8, 8, 10], [8, 8, 5], [12, 12, 10], [12, 12, 5]] as const).map(([P, S, e]) => ({ label: `${P}×${S}, ε = ${e}°`, value: `au moins 1 : ${f(c(P, S, e).c1 * 100, 1)} % ; au moins 4 : ${f(c(P, S, e).c4 * 100, 1)} %` })),
        { label: "Effet de l'angle", value: `à 40° minimum, 8×8 satellites ne couvrent plus que ${f(c(8, 8, 40).c1 * 100, 0)} % de la surface (au moins 1) et ${f(c(8, 8, 40).c4 * 100, 0)} % (au moins 4) : un angle de visibilité élevé réduit fortement l'empreinte.` },
        { label: "Conclusion", value: "quatre satellites visibles partout exigent beaucoup de satellites ou une altitude élevée (grande empreinte). Les systèmes de positionnement choisissent 20 000 km, où chaque satellite voit près d'un tiers de la Terre : 24 à 30 satellites suffisent. En basse orbite il en faudrait plus de cent pour la même exigence." },
        { label: "Limite", value: "le calcul ne vérifie que le nombre de satellites visibles, pas leur répartition géométrique (précision de positionnement) ni la disponibilité du signal sous couvert." },
      ];
    },
  },
];
