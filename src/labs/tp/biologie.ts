import {
  GELS, GEL_LEN, MILIEUX, OBJ, RETICULE, SOUCHES, TEMPS, DILOD,
  abbe, bandes, champUm, colonies, doLue, doVraie, lireDiv, muMax, resolutionGel, tailleCellule, traitsLame, umParDiv,
  type CroissSetup, type GelSetup,
} from "../sim/bio";
import { combine, linearFit, mean, stdev, student95 } from "../sim/metrology";
import { nb, step, type Attendu, type TP } from "./types";

const BIO = "biologie";
const fx = (x: number, d = 1) => x.toFixed(d).replace(".", ",");

/* ------------------------------------------------------------------ électrophorèse */
const GS = (o: Partial<GelSetup>): GelSetup => ({ gel: 1, ech: 0, U: 100, t: 60, ...o });
/** Taille estimée d'une bande de l'échantillon par la droite d'étalonnage de l'échelle de la même migration. */
function etalonnage(s: GelSetup) {
  const b = bandes(s), lad = b.filter((x) => x.lane === 0 && !x.sorti);
  const f = linearFit(lad.map((x) => x.d), lad.map((x) => Math.log10(x.L)));
  return { b, lad, f, taille: (d: number) => 10 ** (f.slope * d + f.intercept) };
}
const electro: TP[] = [
  {
    id: "gel-01-taille-par-echelle",
    lab: BIO, niveau: "L2", duree: 60, equipment: "electrophorese",
    titre: "Taille d'un fragment d'ADN par l'échelle de référence",
    objectifs: ["Mesurer des distances de migration à la règle", "Tracer la droite d'étalonnage log₁₀(taille) = f(distance)", "Déduire la taille d'un fragment inconnu avec son incertitude"],
    enonce: "Le produit de PCR inconnu a migré à côté d'une échelle de fragments de 250 à 10 000 pb dans un gel d'agarose à 1,0 %, à 100 V pendant 60 minutes. Relève la distance de chaque bande de l'échelle depuis le puits, puis celle de la bande de l'échantillon. Trace log₁₀(taille) en fonction de la distance pour l'échelle, ajuste une droite et déduis la taille du fragment inconnu. Estime l'incertitude (lecture de la règle au demi-millimètre). La relation est-elle vraiment affine sur toute l'échelle ?",
    steps: [
      step("Garde le gel à 1,0 %, 100 V, 60 minutes", "Réglages « Gel », « Tension » et « Durée »."),
      step("Relève la distance de chaque bande de l'échelle", "Onglet « Mesures » : douze valeurs."),
      step("Relève la distance de la bande de l'échantillon", "Même onglet."),
      step("Trace log₁₀(taille) en fonction de la distance et ajuste une droite", "La pente est négative."),
      step("Déduis la taille du fragment inconnu avec son incertitude", "Lis log₁₀(L) sur la droite, puis L = 10^(…)."),
    ],
    criteres: ["Douze distances relevées", "Droite d'étalonnage tracée en échelle logarithmique", "Taille du fragment déduite", "Incertitude estimée", "Linéarité discutée"],
    solution: {},
    corrige: () => {
      const e = etalonnage(GS({})), x = e.b.find((y) => y.lane === 1)!, L = e.taille(x.d);
      const u = Math.LN10 * Math.abs(e.f.slope) * combine(0.5 / Math.sqrt(12), 0.5 / Math.sqrt(12)) * L;
      return [
        { label: "Distances de l'échelle", value: e.lad.map((b) => `${b.L} pb : ${fx(b.d)} mm`).join(" ; ") },
        { label: "Droite log₁₀(L) = a·d + b", value: `a = ${nb(e.f.slope, 4)} mm⁻¹, b = ${nb(e.f.intercept, 4)}, r² = ${nb(e.f.r2, 4)}` },
        { label: "Fragment inconnu", value: `distance ${fx(x.d)} mm, taille ${nb(L, 3)} pb ± ${nb(u, 2)} pb ; valeur du modèle 1850 pb` },
        { label: "Linéarité", value: "elle est bonne au milieu de la plage ; aux extrémités (très petits et très grands fragments) la courbe s'écarte de la droite et l'incertitude est plus grande. On encadre toujours le fragment par deux bandes de l'échelle." },
      ];
    },
  },
  {
    id: "gel-02-concentration-du-gel",
    lab: BIO, niveau: "L2", duree: 50, equipment: "electrophorese",
    titre: "Choisir la concentration du gel : séparer deux fragments voisins",
    objectifs: ["Comparer le pouvoir de résolution de gels de concentrations différentes", "Calculer une résolution entre deux bandes", "Choisir un gel adapté à une plage de tailles"],
    enonce: "L'échantillon contient deux fragments de 1000 et 1150 pb. Fais migrer l'échantillon à 100 V pendant 60 minutes dans les gels à 0,8 %, 1,0 %, 1,5 % et 2,0 %. Dans chaque cas, mesure la distance des deux bandes et leur largeur, puis calcule la résolution R = écart des centres / largeur moyenne. Les bandes sont considérées comme séparées si R > 1,2 environ. Quel gel choisir ? Que se passerait-il pour des fragments de 8000 et 10 000 pb ?",
    steps: [
      step("Choisis l'échantillon des deux fragments voisins", "Réglage « Échantillon ».", ["ech", 3], ["ech", 3, 3]),
      step("Gel à 0,8 % : mesure les deux distances", "Réglage « Gel ».", ["gel", 0]),
      step("Gel à 1,0 % puis 1,5 %", "Réglage « Gel »."),
      step("Gel à 2,0 %", "Réglage « Gel ».", ["gel", 3], ["gel", 3, 3]),
      step("Calcule la résolution pour chaque gel et conclus", "R = (d₂ − d₁) / largeur moyenne."),
    ],
    criteres: ["Quatre gels mesurés", "Résolution calculée pour chacun", "Gel justifié", "Grands fragments discutés"],
    solution: { ech: 3, gel: 3 },
    corrige: () => {
      const rows: Attendu[] = [0, 1, 2, 3].map((gel) => {
        const b = bandes(GS({ gel, ech: 3 })).filter((x) => x.lane === 1);
        return { label: GELS[gel].name, value: `1000 pb à ${fx(b[0].d)} mm, 1150 pb à ${fx(b[1].d)} mm, largeur ${fx(b[0].w)} mm, R = ${nb(resolutionGel(b[0], b[1]), 3)}` };
      });
      const grands = (gel: number) => Math.abs(bandes(GS({ gel })).filter((x) => x.lane === 0 && (x.L === 8000 || x.L === 10000)).reduce((a, x, i) => (i ? x.d - a : x.d), 0));
      rows.push(
        { label: "Choix", value: "le gel à 2,0 % donne la meilleure résolution pour les fragments de 1 kb (R > 1,2 : bandes séparées) ; à 1,5 % elles sont tout juste séparées ; à 0,8 % et 1,0 % (R < 1) les deux bandes se touchent et se lisent comme une seule" },
        { label: "Grands fragments (8000 et 10 000 pb)", value: `écart des bandes : ${fx(grands(0))} mm dans le gel à 0,8 % contre ${fx(grands(3))} mm à 2,0 % : un gel concentré laisse les grands fragments presque au puits, il faut un gel dilué` },
      );
      return rows;
    },
  },
  {
    id: "gel-03-tension-et-duree",
    lab: BIO, niveau: "L3", duree: 55, equipment: "electrophorese",
    titre: "Tension et durée : chauffage du gel et sortie des fragments",
    objectifs: ["Montrer que la distance est proportionnelle à U·t", "Mesurer l'effet d'un gel qui chauffe sur la taille estimée", "Savoir arrêter une migration avant que les petits fragments sortent du gel"],
    enonce: "Fais migrer le fragment inconnu (gel à 1,0 %) d'abord à 100 V pendant 60 minutes, puis à 150 V pendant 40 minutes : le produit U·t est le même. Compare les distances de la bande de l'échelle de 1000 pb et estime à chaque fois la taille du fragment inconnu avec l'échelle. Tu vas trouver un écart : pourquoi ? Enfin, laisse migrer 150 V pendant 90 minutes : quelles bandes de l'échelle ont disparu ?",
    steps: [
      step("100 V pendant 60 minutes : mesure l'échelle et l'échantillon", "Réglages de départ."),
      step("150 V pendant 40 minutes", "Réglages « Tension » et « Durée ».", ["U", 150], ["U", 150, 150]),
      step("Compare la distance de la bande de 1000 pb et la taille estimée", "U·t est identique, mais le gel chauffe à 150 V."),
      step("150 V pendant 90 minutes : quelles bandes ont disparu ?", "Réglage « Durée ».", ["t", 90], ["t", 90, 90]),
    ],
    criteres: ["Deux migrations comparées à U·t constant", "Écart de taille estimé interprété (chauffage)", "Bandes sorties du gel identifiées", "Durée et tension raisonnables proposées"],
    solution: { U: 150, t: 90 },
    corrige: () => {
      const a = etalonnage(GS({})), b = etalonnage(GS({ U: 150, t: 40 })), c = bandes(GS({ U: 150, t: 90 })).filter((x) => x.lane === 0 && x.sorti);
      const d1000 = (e: ReturnType<typeof etalonnage>) => e.b.find((x) => x.lane === 0 && x.L === 1000)!.d;
      const La = a.taille(a.b.find((x) => x.lane === 1)!.d), Lb = b.taille(b.b.find((x) => x.lane === 1)!.d);
      return [
        { label: "100 V, 60 min", value: `bande de 1000 pb à ${fx(d1000(a))} mm ; fragment inconnu estimé à ${nb(La, 3)} pb` },
        { label: "150 V, 40 min", value: `bande de 1000 pb à ${fx(d1000(b))} mm (même distance, U·t identique) ; fragment inconnu estimé à ${nb(Lb, 3)} pb, soit ${nb(((Lb - La) / La) * 100, 2)} % d'écart` },
        { label: "Explication", value: "au-dessus de 120 V, le gel chauffe : le milieu de la piste de l'échantillon avance un peu plus vite que la piste de l'échelle, et la taille est sous-estimée" },
        { label: "150 V, 90 min", value: c.length ? `bandes sorties du gel (au-delà de ${GEL_LEN} mm) : ${c.map((x) => x.L + " pb").join(", ")} ; on arrête la migration quand le front du colorant atteint les deux tiers du gel` : "aucune bande sortie" },
      ];
    },
  },
  {
    id: "gel-04-plasmide",
    lab: BIO, niveau: "L2", duree: 55, equipment: "electrophorese",
    titre: "Cartographier un plasmide : digestion et formes de l'ADN circulaire",
    objectifs: ["Déterminer la taille des fragments d'une digestion", "Retrouver la taille du plasmide par somme des fragments", "Expliquer pourquoi un plasmide non digéré donne trois bandes"],
    enonce: "Un plasmide a été digéré par une enzyme de restriction : analyse le gel (1,0 %, 100 V, 60 min) et détermine la taille de chacun des fragments avec l'échelle. Additionne-les pour obtenir la taille du plasmide. Passe ensuite au plasmide non digéré : il donne trois bandes. Estime leur taille apparente avec l'échelle et compare la bande linéaire à la somme des fragments. Quelle forme migre le plus vite, laquelle le plus lentement, et pourquoi ?",
    steps: [
      step("Choisis le plasmide digéré", "Réglage « Échantillon ».", ["ech", 1], ["ech", 1, 1]),
      step("Mesure la distance des trois fragments", "Onglet « Mesures »."),
      step("Déduis leur taille avec l'échelle et additionne", "log₁₀(L) = a·d + b."),
      step("Passe au plasmide non digéré et mesure les trois bandes", "Réglage « Échantillon ».", ["ech", 2]),
      step("Compare les tailles apparentes à celle du plasmide", "La bande linéaire correspond à la taille réelle."),
    ],
    criteres: ["Trois fragments mesurés", "Taille du plasmide obtenue par somme", "Trois formes du plasmide non digéré identifiées", "Vitesses de migration expliquées"],
    solution: { ech: 1 },
    corrige: () => {
      const dig = etalonnage(GS({ ech: 1 })), non = etalonnage(GS({ ech: 2 }));
      const fr = dig.b.filter((x) => x.lane === 1).map((x) => dig.taille(x.d));
      const f2 = non.b.filter((x) => x.lane === 1);
      return [
        { label: "Fragments de la digestion", value: dig.b.filter((x) => x.lane === 1).map((x, i) => `${fx(x.d)} mm : ${nb(fr[i], 3)} pb`).join(" ; ") + " (valeurs du modèle 4210, 2380 et 960 pb)" },
        { label: "Taille du plasmide par somme", value: `${nb(fr.reduce((a, b) => a + b, 0), 4)} pb (valeur du modèle 7550 pb)` },
        { label: "Plasmide non digéré", value: f2.map((x) => `${x.nom} : ${fx(x.d)} mm, taille apparente ${nb(non.taille(x.d), 3)} pb`).join(" ; ") },
        { label: "Interprétation", value: "la forme superenroulée, compacte, migre le plus vite et paraît plus courte que sa taille réelle ; la forme linéaire a la taille réelle (7550 pb) ; la forme relâchée (coupure d'un brin), ouverte et volumineuse, migre le plus lentement et paraît plus longue" },
      ];
    },
  },
];

/* ------------------------------------------------------------------ croissance bactérienne */
const CR = (o: Partial<CroissSetup>): CroissSetup => ({ souche: 0, milieu: 0, T: 37, t: 120, dilod: 0, blanc: 1, dil: 6, ...o });
/** Lecture qu'un étudiant soigneux ferait : dilution minimale pour rester sous 0,4, résultat ramené à l'échantillon pur. */
function lectureCorrigee(s: CroissSetup): number {
  const vrai = doVraie(s);
  const k = DILOD.findIndex((d) => vrai / d < 0.4);
  const dilod = k < 0 ? DILOD.length - 1 : k;
  return doLue({ ...s, dilod, blanc: 1 }) * DILOD[dilod];
}
/** Phase exponentielle : points de DO entre 0,08 et 0,4 (0,05 et 0,2 dans le milieu pauvre) avant le premier dépassement ; ajustement de ln(DO) = μ·t + b. */
function ajusterExp(s: Omit<CroissSetup, "t">) {
  const ts: number[] = [], ys: number[] = [];
  const lo = s.milieu === 2 ? 0.05 : 0.08, hi = s.milieu === 2 ? 0.2 : 0.4;
  for (let t = 0; t <= 720; t += 10) {
    const v = lectureCorrigee({ ...s, t });
    if (v > hi) break;
    if (v >= lo) { ts.push(t / 60); ys.push(Math.log(v)); }
  }
  if (ts.length < 3) return null;
  const f = linearFit(ts, ys);
  return { mu: f.slope, lag: (Math.log(lectureCorrigee({ ...s, t: 0 })) - f.intercept) / f.slope, r2: f.r2, n: ts.length };
}
const croiss: TP[] = [
  {
    id: "bact-01-courbe-de-croissance",
    lab: BIO, niveau: "L2", duree: 80, equipment: "croissance-bacterienne",
    titre: "Courbe de croissance d'Escherichia coli : latence, taux de croissance, temps de génération",
    objectifs: ["Mesurer une densité optique en restant dans le domaine de linéarité", "Reconnaître les phases d'une courbe de croissance", "Déduire μ et le temps de génération de la phase exponentielle"],
    enonce: "Fais le blanc avec le bouillon LB seul. Pour une culture d'E. coli à 37 °C, relève la DO600 toutes les 10 minutes pendant les trois premières heures, puis toutes les 30 minutes jusqu'à six heures. Dès que la DO pure dépasse 0,4, dilue l'échantillon (au 1/2, 1/5 ou 1/10) et multiplie ta lecture par le facteur de dilution. Trace ln(DO) en fonction du temps : repère la phase de latence, la phase exponentielle et le plateau. Ajuste une droite sur les points dont la DO (ramenée à l'échantillon pur) est comprise entre 0,08 et 0,4 : la pente est μ ; déduis le temps de génération ln 2 / μ et la durée de la latence.",
    steps: [
      step("Fais le blanc avec le milieu seul", "Réglage « Blanc ».", ["blanc", 1], ["blanc", 1, 1]),
      step("Relève la DO à 0, 10, 20, … 120 minutes (échantillon pur)", "Réglage « Temps »."),
      step("Dilue l'échantillon dès que la DO dépasse 0,4", "Réglage « Dilution avant lecture ».", ["dilod", 3], ["dilod", 3, 3]),
      step("Continue jusqu'à 360 minutes en multipliant par la dilution", "DO de la culture = DO lue × facteur de dilution.", ["t", 300]),
      step("Trace ln(DO) et ajuste la phase exponentielle", "La pente est μ en h⁻¹ si le temps est en heures."),
    ],
    criteres: ["Blanc fait avant la série", "Dilution adaptée aux fortes DO", "ln(DO) tracé, trois phases repérées", "μ et temps de génération déduits", "Latence estimée"],
    solution: { blanc: 1, dilod: 3, t: 300 },
    corrige: () => {
      const f = ajusterExp(CR({})), mu = muMax(0, 0, 37);
      return [
        { label: "DO de la culture (lecture × dilution)", value: [0, 60, 120, 180, 240, 300, 360].map((t) => `${t} min : ${nb(lectureCorrigee(CR({ t })), 3)}`).join(" ; ") },
        { label: "À 300 minutes, échantillon pur", value: `${nb(doLue(CR({ t: 300 })), 3)} lue alors que la culture vaut ${nb(doVraie(CR({ t: 300 })), 3)} : le spectrophotomètre sature` },
        { label: "Phase exponentielle (DO entre 0,08 et 0,4)", value: f ? `${f.n} points, μ = ${nb(f.mu, 3)} h⁻¹, temps de génération ${nb((Math.LN2 / f.mu) * 60, 3)} min, latence ${nb(f.lag * 60, 2)} min, r² = ${nb(f.r2, 4)} ; μ du modèle ${nb(mu, 3)} h⁻¹` : "trop peu de points" },
        { label: "Interprétation", value: "la pente est sous-estimée d'environ 10 % : la phase exponentielle pure est très courte (la sortie de la latence est progressive et le plateau approche), si bien que le taux maximal n'est jamais atteint exactement sur une fenêtre de points. Le temps de génération trouvé est donc un peu trop long" },
      ];
    },
  },
  {
    id: "bact-02-temperature",
    lab: BIO, niveau: "L2", duree: 70, equipment: "croissance-bacterienne",
    titre: "Température de culture : taux de croissance et limites d'une souche",
    objectifs: ["Mesurer μ à plusieurs températures", "Repérer la température optimale d'une souche", "Constater qu'une souche ne croît pas hors de ses limites"],
    enonce: "Pour E. coli dans le LB, mesure le taux de croissance à 25, 30, 37 et 42 °C (blanc fait, DO toutes les 10 minutes, dilutions adaptées, ajustement sur les points de DO entre 0,08 et 0,4) comme dans le TP précédent. Reporte μ en fonction de la température. Refais la série avec Pseudomonas fluorescens, une bactérie du sol : que se passe-t-il à 37 et à 42 °C ? Pourquoi dit-on que E. coli est une bactérie mésophile et P. fluorescens une bactérie psychrotrophe ?",
    steps: [
      step("E. coli à 37 °C : mesure μ", "Réglages de départ, blanc fait."),
      step("E. coli à 25, 30 et 42 °C", "Réglage « Température »."),
      step("Passe à Pseudomonas fluorescens", "Réglage « Souche ».", ["souche", 2], ["souche", 2, 2]),
      step("Mesure sa croissance à 25, 30, 37 et 42 °C", "Réglage « Température ».", ["T", 3], ["T", 3, 3]),
      step("Reporte μ en fonction de la température pour chaque souche", "Quelle est la température optimale ?"),
    ],
    criteres: ["Quatre températures pour E. coli", "Quatre températures pour P. fluorescens", "μ reporté en fonction de T", "Température optimale et limites discutées"],
    solution: { souche: 2, T: 3 },
    corrige: () => [0, 2].map((sc): Attendu => ({
      label: SOUCHES[sc].name,
      value: TEMPS.map((T) => { const f = ajusterExp({ souche: sc, milieu: 0, T, dilod: 0, blanc: 1, dil: 6 }); return `${T} °C : ${f ? `μ = ${nb(f.mu, 3)} h⁻¹ (modèle ${nb(muMax(sc, 0, T), 3)})` : "pas de croissance mesurable"}`; }).join(" ; "),
    })).concat([{ label: "Interprétation", value: `E. coli a son optimum vers ${SOUCHES[0].Topt} °C et ne croît plus au-delà de ${SOUCHES[0].Tmax} °C environ ; P. fluorescens est plus rapide vers ${SOUCHES[2].Topt} °C et ne croît pas du tout à 37 et 42 °C (limite haute ${SOUCHES[2].Tmax} °C)` }]),
  },
  {
    id: "bact-03-milieux",
    lab: BIO, niveau: "L2", duree: 60, equipment: "croissance-bacterienne",
    titre: "Milieu riche et milieux minimaux : latence, vitesse et plateau",
    objectifs: ["Comparer les paramètres de croissance dans trois milieux", "Relier la teneur en glucose à la densité maximale", "Mesurer une latence par la méthode des tangentes"],
    enonce: "Cultive E. coli à 37 °C dans le LB, puis dans le milieu minimum à 0,4 % de glucose, puis dans le milieu minimum à 0,04 % de glucose. Pour chacun : trace ln(DO) en fonction du temps (blanc fait, dilutions adaptées), déduis μ (points de DO entre 0,08 et 0,4, ou entre 0,05 et 0,2 dans le milieu pauvre) et la latence par l'intersection de la droite de la phase exponentielle avec le niveau initial, et relève la DO du plateau (ramenée à l'échantillon pur). Comment varient ces trois grandeurs ? Pourquoi la latence est-elle plus longue dans un milieu minimum ?",
    steps: [
      step("LB : mesure μ, la latence et le plateau", "Réglages de départ, blanc fait."),
      step("Milieu minimum à 0,4 % de glucose", "Réglage « Milieu de culture ».", ["milieu", 1]),
      step("Milieu minimum à 0,04 % de glucose", "Réglage « Milieu de culture ».", ["milieu", 2], ["milieu", 2, 2]),
      step("Compare μ, la latence et la DO du plateau", "Dresse un tableau."),
    ],
    criteres: ["Trois cultures suivies", "μ et latence déduits pour chaque milieu", "DO du plateau relevée", "Variation interprétée"],
    solution: { milieu: 2 },
    corrige: () => [0, 1, 2].map((m): Attendu => {
      const f = ajusterExp({ souche: 0, milieu: m, T: 37, dilod: 0, blanc: 1, dil: 6 }), plat = lectureCorrigee(CR({ milieu: m, t: 720 }));
      return { label: MILIEUX[m].name, value: f ? `μ = ${nb(f.mu, 3)} h⁻¹ (temps de génération ${nb((Math.LN2 / f.mu) * 60, 3)} min), latence ${nb(f.lag * 60, 2)} min, DO du plateau ${nb(plat, 3)}` : "croissance trop lente pour l'ajustement" };
    }).concat([{ label: "Interprétation", value: "dans un milieu minimum, la bactérie doit fabriquer elle-même tous ses acides aminés et vitamines : elle grandit moins vite et reste plus longtemps en latence, le temps de mettre en route ces voies de synthèse. La DO du plateau est proportionnelle à la quantité de glucose disponible, nutriment limitant." }]),
  },
  {
    id: "bact-04-do-et-ufc",
    lab: BIO, niveau: "L3", duree: 70, equipment: "croissance-bacterienne",
    titre: "Relier la DO aux bactéries vivantes : dénombrement et domaine de linéarité",
    objectifs: ["Dénombrer des colonies sur boîte et en déduire une densité en UFC/mL", "Établir le rapport UFC/mL par unité de DO", "Constater la saturation du spectrophotomètre aux fortes densités"],
    enonce: "Pour une culture d'E. coli dans le LB à 37 °C (blanc fait), à 60, 120, 180, 240 et 300 minutes, mesure la DO (en diluant si besoin) et dénombre les colonies d'une boîte étalée avec 0,1 mL d'une dilution décimale. Choisis la dilution pour avoir entre 30 et 300 colonies. Calcule la densité N = colonies / (0,1 mL × facteur de dilution) en UFC/mL, puis le rapport N / DO. Est-il constant ? Mesure enfin la DO pure à 300 minutes : que remarques-tu ?",
    steps: [
      step("Fais le blanc, puis mesure la DO à 60 minutes", "Réglages « Blanc » et « Temps ».", ["t", 60]),
      step("Dénombre les colonies d'une dilution adaptée", "Réglage « Dilution décimale étalée » : entre 30 et 300 colonies.", ["dil", 7], ["dil", 7, 7]),
      step("Répète à 120, 180, 240 et 300 minutes", "Change la dilution étalée si le nombre de colonies sort de 30 à 300."),
      step("Calcule N en UFC/mL et le rapport N / DO", "N = colonies × 10ⁿ / 0,1."),
      step("Compare la DO pure et la DO diluée à 300 minutes", "Réglage « Dilution avant lecture ».", ["dilod", 3], ["dilod", 3, 3]),
    ],
    criteres: ["Cinq dénombrements entre 30 et 300 colonies", "Densité en UFC/mL calculée", "Rapport N / DO discuté", "Saturation de la DO constatée"],
    solution: { t: 300, dil: 7, dilod: 3 },
    corrige: () => {
      const rows: Attendu[] = [];
      const rat: number[] = [];
      for (const t of [60, 120, 180, 240, 300]) {
        let dil = 2, n = 0;
        for (dil = 2; dil <= 8; dil++) { n = colonies(CR({ t, dil })); if (n <= 300 && n >= 30) break; }
        const N = (n * 10 ** dil) / 0.1, od = lectureCorrigee(CR({ t }));
        rat.push(N / od);
        rows.push({ label: `${t} min`, value: `dilution 10⁻${dil} : ${n} colonies, N = ${nb(N, 3)} UFC/mL ; DO corrigée ${nb(od, 3)} ; N/DO = ${nb(N / od, 3)}` });
      }
      rows.push(
        { label: "Rapport N / DO", value: `moyenne ${nb(mean(rat), 3)} UFC/mL par unité de DO, écart-type ${nb(stdev(rat), 2)} (valeur du modèle 8·10⁸) : il est à peu près constant tant que la DO reste mesurée dans le domaine linéaire` },
        { label: "DO pure à 300 minutes", value: `${nb(doLue(CR({ t: 300 })), 3)} lue contre ${nb(doVraie(CR({ t: 300 })), 3)} réelle : au-dessus de 0,4 la lumière parasite et la diffusion rendent la mesure non proportionnelle, d'où la dilution` },
      );
      return rows;
    },
  },
];

/* ------------------------------------------------------------------ microscope */
/** Valeur d'une division, telle que l'étudiant la déduit de la lame étalon. */
const calibre = (obj: number) => { const t = traitsLame(obj); return (t.n * 10) / t.div; };
const mic: TP[] = [
  {
    id: "mic-01-etalonnage-du-reticule",
    lab: BIO, niveau: "L1", duree: 50, equipment: "microscope",
    titre: "Étalonner le réticule oculaire avec une lame étalon",
    objectifs: ["Mettre l'image au point et régler l'éclairage", "Déduire la valeur d'une division du réticule pour chaque objectif", "Comparer le grandissement réel au grandissement marqué"],
    enonce: "Observe la lame étalon (traits distants de 0,01 mm) avec les quatre objectifs. Pour chacun, mets au point, règle le diaphragme vers le milieu et, pour l'objectif ×100, ajoute de l'huile d'immersion. Lis combien de divisions du réticule couvrent le nombre de traits indiqué, et déduis la valeur d'une division en micromètres. Calcule ensuite le grandissement réel de chaque objectif (100 µm / valeur d'une division) et compare-le au grandissement marqué.",
    steps: [
      step("Objectif ×4 : mise au point et lecture", "La netteté est maximale vers 50 sur le bouton.", ["obj", 0]),
      step("Objectif ×10", "La mise au point change légèrement d'un objectif à l'autre.", ["obj", 1]),
      step("Objectif ×40", "Profondeur de champ plus faible : tourne doucement.", ["obj", 2]),
      step("Objectif ×100 : ajoute l'huile d'immersion", "Réglage « Huile d'immersion ».", ["huile", 1], ["huile", 1, 1]),
      step("Calcule la valeur d'une division et le grandissement réel", "µm par division = 10 µm × nombre de traits / nombre de divisions."),
    ],
    criteres: ["Quatre objectifs étalonnés", "Valeur d'une division en µm pour chacun", "Grandissement réel calculé", "Écart avec le grandissement marqué commenté"],
    solution: { obj: 3, huile: 1, mp: 57 },
    corrige: () => [0, 1, 2, 3].map((o): Attendu => {
      const t = traitsLame(o), c = calibre(o), u = c * combine(0.1 / Math.sqrt(12) / t.div);
      return { label: OBJ[o].name, value: `${t.n} traits couvrent ${fx(t.div)} divisions : 1 division = ${nb(c, 4)} µm ± ${nb(u, 2)} µm ; grandissement réel ${nb(100 / c, 4)} (marqué ${OBJ[o].nom})` };
    }).concat([{ label: "Remarque", value: "le grandissement réel diffère de 1 à 2 % du grandissement marqué : il faut étalonner le réticule plutôt que de se fier à l'inscription sur l'objectif. L'incertitude vient surtout de la lecture à 0,1 division." }]),
  },
  {
    id: "mic-02-taille-des-levures",
    lab: BIO, niveau: "L2", duree: 60, equipment: "microscope",
    titre: "Mesurer des cellules de levure : moyenne, dispersion et incertitude",
    objectifs: ["Mesurer la taille de cellules au réticule étalonné", "Calculer une moyenne, un écart-type et l'incertitude sur la moyenne", "Distinguer la dispersion biologique de l'incertitude de lecture"],
    enonce: "Après étalonnage du réticule, observe la levure de boulangerie avec l'objectif ×100 à immersion (n'oublie pas l'huile). Mesure le diamètre des dix cellules repérées (le numéro est sélectionné par le réglage « Cellule repérée »). Convertis en micromètres avec la valeur d'une division trouvée à l'étalonnage. Calcule la moyenne, l'écart-type expérimental et l'incertitude-type sur la moyenne, puis donne le diamètre moyen avec un intervalle de confiance à 95 %. Cette dispersion vient-elle de l'instrument ou des cellules ?",
    steps: [
      step("Choisis la levure, objectif ×100 avec huile", "Réglages « Préparation », « Objectif » et « Huile d'immersion ».", ["ech", 1], ["ech", 1, 1]),
      step("Mets au point et vérifie que l'image est nette", "La netteté est maximale vers 57 sur le bouton.", ["obj", 3], ["obj", 3, 3]),
      step("Mesure le diamètre des cellules n° 1 à 10", "Réglage « Cellule repérée ».", ["cell", 5]),
      step("Convertis en micromètres, calcule la moyenne et l'écart-type", "Diamètre = nombre de divisions × valeur d'une division."),
      step("Donne l'intervalle de confiance à 95 %", "Utilise le coefficient de Student pour 9 degrés de liberté."),
    ],
    criteres: ["Dix cellules mesurées", "Conversion en µm avec le réticule étalonné", "Moyenne, écart-type et incertitude calculés", "Intervalle de confiance à 95 %", "Dispersion biologique et incertitude de lecture distinguées"],
    solution: { ech: 1, obj: 3, huile: 1, mp: 57, cell: 5 },
    corrige: () => {
      const c = calibre(3), d = Array.from({ length: 10 }, (_, i) => lireDiv(tailleCellule(1, i + 1).l, 3, (i + 1) * 2 + 1) * c);
      const m = mean(d), sd = stdev(d), um = sd / Math.sqrt(10), ic = student95(9) * um, ul = (0.1 / Math.sqrt(12)) * c;
      return [
        { label: "Diamètres (µm)", value: d.map((x) => fx(x, 2)).join(" ; ") },
        { label: "Moyenne, écart-type, incertitude-type sur la moyenne", value: `${nb(m, 3)} µm, ${nb(sd, 2)} µm, ${nb(um, 2)} µm` },
        { label: "Intervalle de confiance à 95 %", value: `${nb(m, 3)} ± ${nb(ic, 2)} µm (moyenne de la population : 5,4 µm)` },
        { label: "Origine de la dispersion", value: `l'incertitude de lecture n'est que de ${nb(ul, 2)} µm : l'écart-type de ${nb(sd, 2)} µm vient surtout des cellules elles-mêmes (variabilité biologique)` },
      ];
    },
  },
  {
    id: "mic-03-champ-et-resolution",
    lab: BIO, niveau: "L2", duree: 50, equipment: "microscope",
    titre: "Champ d'observation, grandissement et limite de résolution",
    objectifs: ["Calculer le diamètre du champ avec le réticule étalonné", "Vérifier que champ × grandissement est constant", "Comparer une taille d'objet à la limite de résolution et au champ"],
    enonce: "Le réticule couvre 55,6 % du diamètre du champ : le champ correspond donc à 180 divisions. Avec la valeur d'une division trouvée à l'étalonnage, calcule le diamètre du champ pour chaque objectif et vérifie que le produit champ × grandissement réel reste égal au nombre de champ de l'oculaire (18 mm). Calcule la limite de résolution d'Abbe d = 0,61·λ/NA à 550 nm pour chaque objectif. Une cellule de levure (5 µm) est-elle visible avec l'objectif ×4 ? Une cellule d'oignon (250 µm) tient-elle dans le champ de l'objectif ×40 ?",
    steps: [
      step("Étalonne le réticule pour l'objectif ×10", "Lame étalon.", ["obj", 1]),
      step("Même chose pour l'objectif ×40", "Mise au point vers 44.", ["obj", 2], ["obj", 2, 2]),
      step("Calcule le diamètre du champ pour les objectifs étalonnés", "180 divisions × valeur d'une division."),
      step("Vérifie champ × grandissement réel = 18 mm", "Le grandissement réel vaut 100 µm divisé par la valeur d'une division."),
      step("Compare les tailles d'objets au champ et à la limite de résolution", "Levure de 5 µm et cellule d'oignon de 250 µm."),
    ],
    criteres: ["Valeur d'une division pour deux objectifs au moins", "Diamètre du champ calculé", "Produit champ × grandissement vérifié", "Limite de résolution calculée et comparée"],
    solution: { obj: 2, mp: 44 },
    corrige: () => [0, 1, 2, 3].map((o): Attendu => {
      const c = calibre(o), fov = (RETICULE / 0.556) * c;
      return { label: OBJ[o].name, value: `1 division = ${nb(c, 4)} µm, champ ${nb(fov, 4)} µm (réel ${nb(champUm(o), 4)} µm), champ × grandissement = ${nb((fov * 100) / c / 1000, 3)} mm ; limite de résolution d'Abbe ${nb(abbe(o), 2)} µm` };
    }).concat([
      { label: "Levure de 5,4 µm avec l'objectif ×4", value: `elle couvre ${nb(5.4 / umParDiv(0), 2)} division : plus petite que la limite de résolution de ${nb(abbe(0), 2)} µm, elle n'est pas mesurable` },
      { label: "Cellule d'oignon de 250 µm avec l'objectif ×40", value: `le champ vaut ${nb(champUm(2), 4)} µm : la cellule occupe ${nb((250 / champUm(2)) * 100, 3)} % du diamètre, elle tient tout juste ; avec le ×100 (champ ${nb(champUm(3), 3)} µm) elle ne tient plus` },
    ]),
  },
  {
    id: "mic-04-globules-rouges",
    lab: BIO, niveau: "L2", duree: 55, equipment: "microscope",
    titre: "Globules rouges : objectif ×40 ou ×100 à immersion ?",
    objectifs: ["Comparer l'incertitude de lecture avec deux objectifs", "Comparer l'incertitude de lecture à la dispersion biologique", "Choisir l'objectif adapté à la mesure"],
    enonce: "Mesure le diamètre des dix globules rouges repérés d'abord avec l'objectif ×40, puis avec l'objectif ×100 à immersion. Convertis en micromètres avec la valeur d'une division de chaque objectif, calcule la moyenne et l'écart-type dans chaque cas, et l'incertitude de lecture due à la résolution du réticule (0,1 division). Les deux moyennes sont-elles compatibles ? Quel est le terme qui limite la précision, la lecture ou la variabilité des cellules ? Quel objectif conseilles-tu ?",
    steps: [
      step("Choisis les globules rouges, objectif ×40", "Réglages « Préparation » et « Objectif ».", ["ech", 2], ["ech", 2, 2]),
      step("Mesure les dix cellules avec le ×40", "Réglage « Cellule repérée ».", ["obj", 2]),
      step("Passe à l'objectif ×100 avec huile et mesure les dix cellules", "Réglages « Objectif » et « Huile d'immersion ».", ["obj", 3], ["obj", 3, 3]),
      step("Convertis, puis calcule moyenne, écart-type et incertitude de lecture", "µm = divisions × valeur d'une division."),
      step("Compare les deux objectifs et conclus", "Quelle incertitude domine ?"),
    ],
    criteres: ["Dix cellules mesurées avec deux objectifs", "Moyennes et écarts-types calculés", "Incertitude de lecture estimée pour chaque objectif", "Choix de l'objectif justifié"],
    solution: { ech: 2, obj: 3, huile: 1, mp: 57 },
    corrige: () => {
      const rows: Attendu[] = [2, 3].map((o) => {
        const c = calibre(o), d = Array.from({ length: 10 }, (_, i) => lireDiv(tailleCellule(2, i + 1).l, o, (i + 1) * 2 + 1) * c);
        const ul = ((0.1 / Math.sqrt(12)) * c);
        return { label: OBJ[o].name, value: `moyenne ${nb(mean(d), 3)} µm, écart-type ${nb(stdev(d), 2)} µm, incertitude de lecture ${nb(ul, 2)} µm par cellule (${nb((ul / mean(d)) * 100, 2)} %)` };
      });
      rows.push({ label: "Conclusion", value: "les deux moyennes sont compatibles (valeur du modèle 7,5 µm). L'incertitude de lecture est de l'ordre du pour-cent, alors que la variabilité des cellules vaut environ 6 % : avec 10 cellules, c'est elle qui limite la précision. L'objectif ×40, plus simple (pas d'huile), suffit pour cette mesure ; le ×100 se justifie pour des objets de moins de 2 µm." });
      return rows;
    },
  },
];

export const BIOLOGIE: TP[] = [...electro, ...croiss, ...mic];
