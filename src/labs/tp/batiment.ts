import { paroi, rosee, type ParoiSetup } from "../sim/paroi";
import { CLASSES, DIAMETRES, poutre, type PoutreSetup } from "../sim/beton";
import { VILLES, dateDuJour, declinaison, instant, jour, position, type SolSetup } from "../sim/soleil";
import { nb, step, type Attendu, type TP } from "./types";

const BAT = "batiment";
const f = (x: number, d = 2) => x.toFixed(d).replace(".", ",");

/* ---------------------------------------------------------------- paroi */
const P = (o: Partial<ParoiSetup> = {}): ParoiSetup => ({ mur: 0, iso: 0, eIso: 0, pos: 0, Ti: 20, Te: 0, hr: 60, ...o });
const LAINE = 1, PSE = 2;
/** Plus petite épaisseur d'isolant (en cm entiers) qui donne U ≤ cible. */
const epaisseurPour = (cible: number, base: Partial<ParoiSetup>) => { for (let e = 0; e <= 20; e++) if (paroi(P({ ...base, eIso: e })).U <= cible) return e; return 20; };
const E_U03 = epaisseurPour(0.3, { iso: LAINE });

/* ---------------------------------------------------------------- béton */
const B = (o: Partial<PoutreSetup> = {}): PoutreSetup => ({ classe: 1, b: 250, h: 500, nb: 3, diam: 16, L: 6, q: 10, ...o });
const IDX25 = DIAMETRES.indexOf(25);
const qRupt = poutre(B()).qRupture;
const Q_RUPT = Math.ceil(qRupt / 5) * 5;
const premierSurArme = (() => { for (let n = 1; n <= 8; n++) if (!poutre(B({ nb: n, diam: 25 })).ductile) return n; return 8; })();
const nbMini = (q: number) => { for (let n = 1; n <= 8; n++) { const r = poutre(B({ nb: n, q })); if (r.taux <= 1 && r.ductile) return n; } return 8; };
const N_Q40 = nbMini(40);

/* ---------------------------------------------------------------- soleil */
const S = (o: Partial<SolSetup> = {}): SolSetup => ({ ville: 0, jour: 80, heure: 10, orient: 2, debord: 0, ...o });
const DAKAR = 0, PARIS = 3;
const zenith = (() => {
  const r: number[] = [];
  let best = 0, bestN = 0;
  for (let n = 1; n <= 365; n++) {
    const h = position(14.7, n, 12).hauteur;
    if (h > 85) { if (h > best) { best = h; bestN = n; } } else if (best) { r.push(bestN); best = 0; }
  }
  if (best) r.push(bestN);
  return r;
})();
const DEBORD_MINI = (() => { for (let i = 0; i <= 20; i++) if (instant(S({ ville: PARIS, jour: 172, heure: 12, debord: i / 10 })).ombre >= 0.999) return i / 10; return 2; })();

export const BATIMENT: TP[] = [
  {
    id: "paroi-01-resistance-et-flux",
    lab: BAT, niveau: "L2", duree: 40, equipment: "paroi-thermique",
    titre: "Résistance thermique et flux à travers un mur de béton",
    objectifs: ["Calculer la résistance thermique de chaque couche et le coefficient U", "Déduire le flux de chaleur et les températures aux interfaces", "Vérifier que le flux est proportionnel à l'écart de température"],
    enonce: "Un mur de béton plein de 20 cm (λ = 1,75 W/m·K) est revêtu côté intérieur de 1,5 cm d'enduit de plâtre (λ = 0,35) et côté extérieur de 2 cm d'enduit (λ = 1,0). Les résistances superficielles de l'air valent 0,13 m²·K/W à l'intérieur et 0,04 à l'extérieur. Il fait 20 °C dedans et 0 °C dehors. Calcule à la main la résistance de chaque couche, la résistance totale, le coefficient U, la densité de flux et la température de la surface intérieure du mur. Compare avec l'instrument. Passe ensuite l'extérieur à 10 °C : par quel facteur le flux est-il divisé, et pourquoi ?",
    steps: [
      step("Calcule à la main R = e/λ pour chaque couche, puis R totale et U", "Ne pas oublier les deux résistances superficielles, 0,13 et 0,04."),
      step("Relève R, U et la densité de flux dans l'instrument et compare", "Lignes « Résistance thermique totale », « Coefficient de transmission U » et « Densité de flux »."),
      step("Calcule la température de la surface intérieure : T = Ti − q × 0,13", "Elle est inférieure à 20 °C."),
      step("Passe la température extérieure à 10 °C et relève le nouveau flux", "Réglage « Température extérieure ».", ["Te", 10], ["Te", 10, 10]),
      step("Calcule le rapport des deux flux et explique-le", "Le flux est proportionnel à l'écart de température ΔT."),
    ],
    criteres: ["Résistances des couches justes", "U et flux corrects (comparés à l'instrument)", "Température de surface calculée", "Proportionnalité flux-ΔT expliquée"],
    solution: { Te: 10 },
    corrige: () => {
      const a = paroi(P()), b = paroi(P({ Te: 10 }));
      return [
        ...a.couches.map((c, i) => ({ label: `Couche ${i + 1} : ${c.nom}`, value: `R = ${nb(c.e, 3)} / ${nb(c.lam, 3)} = ${f(c.R, 4)} m²·K/W` })),
        { label: "Résistance totale", value: `${f(a.Rtot, 4)} m²·K/W (surfaces 0,13 + 0,04 comprises)` },
        { label: "Coefficient U", value: `1 / ${f(a.Rtot, 4)} = ${f(a.U, 3)} W/m²·K` },
        { label: "Flux pour 20 °C / 0 °C", value: `${f(a.q, 1)} W/m² (U × 20)` },
        { label: "Surface intérieure", value: `${f(a.Tsi, 2)} °C (20 − ${f(a.q, 1)} × 0,13)` },
        { label: "Flux pour 20 °C / 10 °C", value: `${f(b.q, 1)} W/m² : divisé par ${f(a.q / b.q, 2)}, comme l'écart de température (20 → 10 K)` },
        { label: "Conclusion", value: "en régime permanent le flux est proportionnel à ΔT et inversement proportionnel à la résistance totale ; U ne dépend que de la paroi, pas des températures. Le mur de béton nu est mauvais isolant : sa résistance est surtout celle des deux couches d'air et des enduits." },
      ];
    },
  },
  {
    id: "paroi-02-epaisseur-isolant",
    lab: BAT, niveau: "L2", duree: 40, equipment: "paroi-thermique",
    titre: "Isoler : à partir de quelle épaisseur cela devient-il peu rentable ?",
    objectifs: ["Mesurer l'effet d'une épaisseur d'isolant sur U", "Constater les rendements décroissants", "Trouver l'épaisseur qui atteint une exigence de U donnée"],
    enonce: `Le mur de béton plein est isolé par l'intérieur avec de la laine de roche (λ = 0,040 W/m·K). Fais varier l'épaisseur de 0 à 20 cm et relève U pour 0, 2, 4, 8, 12 et 20 cm. Trace U en fonction de l'épaisseur. Quel gain de U apporte le premier centimètre, puis le dernier ? Quelle épaisseur minimale (en centimètres entiers) faut-il pour atteindre U ≤ 0,30 W/m²·K, exigence courante pour une bonne performance ? Explique pourquoi la courbe n'est pas une droite.`,
    steps: [
      step("Choisis la laine de roche comme isolant", "Réglage « Isolant ».", ["iso", LAINE], ["iso", LAINE, LAINE]),
      step("Relève U pour 0, 2, 4, 8, 12 et 20 cm d'isolant", "Réglage « Épaisseur d'isolant »."),
      step("Calcule le gain de U entre 0 et 2 cm, puis entre 18 et 20 cm", "Compare les deux gains."),
      step("Cherche l'épaisseur minimale pour U ≤ 0,30 W/m²·K", "Augmente centimètre par centimètre.", ["eIso", E_U03], ["eIso", E_U03, 20]),
      step("Explique la forme de la courbe U(e)", "U = 1/(R₀ + e/λ) : la résistance s'ajoute, mais U est son inverse."),
    ],
    criteres: ["Tableau U(e) relevé", "Gains comparés", "Épaisseur minimale trouvée", "Forme en 1/R expliquée"],
    solution: { iso: LAINE, eIso: E_U03 },
    corrige: () => {
      const U = (e: number) => paroi(P({ iso: LAINE, eIso: e })).U;
      const rows: Attendu[] = [0, 2, 4, 8, 12, 20].map((e) => ({ label: `${e} cm`, value: `U = ${f(U(e), 3)} W/m²·K` }));
      return [
        ...rows,
        { label: "Gain des premiers centimètres", value: `de 0 à 2 cm : U diminue de ${f(U(0) - U(2), 2)} W/m²·K` },
        { label: "Gain des derniers centimètres", value: `de 18 à 20 cm : U diminue de ${f(U(18) - U(20), 3)} W/m²·K, soit ${f((U(0) - U(2)) / (U(18) - U(20)), 0)} fois moins` },
        { label: "Épaisseur minimale pour U ≤ 0,30", value: `${E_U03} cm (U = ${f(U(E_U03), 3)} ; avec ${E_U03 - 1} cm, U = ${f(U(E_U03 - 1), 3)})` },
        { label: "Explication", value: "les résistances s'additionnent (R = R₀ + e/λ) mais U = 1/R est une hyperbole : le premier centimètre fait passer d'une paroi très perméable à une paroi déjà bien isolée, les suivants n'améliorent plus que de peu. Au-delà d'une dizaine de centimètres, le gain par centimètre devient faible devant son coût et sa place." },
      ];
    },
  },
  {
    id: "paroi-03-condensation-iti-ite",
    lab: BAT, niveau: "L3", duree: 55, equipment: "paroi-thermique",
    titre: "Condensation : mur nu, isolation par l'intérieur ou par l'extérieur",
    objectifs: ["Relier température de surface et point de rosée", "Constater qu'une isolation supprime la condensation superficielle", "Comparer les profils de température de l'isolation intérieure et extérieure"],
    enonce: "Dans une pièce à 20 °C et 70 % d'humidité relative, l'extérieur est à 0 °C. Pour le mur de béton plein de 20 cm, relève la température de la surface intérieure et le point de rosée de l'air : y a-t-il condensation ? Isole ensuite avec 8 cm de polystyrène expansé, d'abord par l'intérieur puis par l'extérieur. Compare, dans les deux cas, la température de la surface intérieure, celle du béton et le nombre d'interfaces qui passent sous le point de rosée. Quel sens physique a ce dernier indicateur, et quelles limites ? À quelle humidité relative la surface du mur nu cesse-t-elle de condenser ?",
    steps: [
      step("Passe l'humidité intérieure à 70 %", "Réglage « Humidité relative intérieure ».", ["hr", 70], ["hr", 70, 70]),
      step("Mur nu : relève la température de surface et le point de rosée", "Lignes « Température de la surface intérieure » et « Point de rosée »."),
      step("Choisis le polystyrène expansé", "Réglage « Isolant ».", ["iso", PSE], ["iso", PSE, PSE]),
      step("Règle son épaisseur à 8 cm, isolation par l'intérieur, et relève les températures", "Réglage « Épaisseur d'isolant ».", ["eIso", 8], ["eIso", 8, 8]),
      step("Passe l'isolant à l'extérieur et compare les températures des couches", "Réglage « Position de l'isolant ».", ["pos", 1], ["pos", 1, 1]),
      step("Calcule l'humidité à laquelle le mur nu cesse de condenser", "Il faut que le point de rosée soit sous la température de surface."),
    ],
    criteres: ["Condensation du mur nu constatée", "Effet de l'isolation expliqué", "Comparaison ITI et ITE argumentée", "Humidité limite calculée"],
    solution: { hr: 70, iso: PSE, eIso: 8, pos: 1 },
    corrige: () => {
      const nu = paroi(P({ hr: 70 })), iti = paroi(P({ hr: 70, iso: PSE, eIso: 8, pos: 0 })), ite = paroi(P({ hr: 70, iso: PSE, eIso: 8, pos: 1 }));
      const a = 17.62, b = 243.12;
      const hrLim = 100 * Math.exp((a * nu.Tsi) / (b + nu.Tsi) - (a * 20) / (b + 20));
      return [
        { label: "Mur nu à 70 %", value: `surface ${f(nu.Tsi, 1)} °C, point de rosée ${f(nu.rosee, 1)} °C : ${nu.condSurface ? "condensation en surface" : "pas de condensation"}` },
        { label: "ITI (8 cm de polystyrène)", value: `surface ${f(iti.Tsi, 1)} °C ; interfaces : ${iti.T.slice(1, -1).map((t) => f(t, 1)).join(" / ")} °C ; ${iti.froides.length} sous le point de rosée` },
        { label: "ITE (8 cm de polystyrène)", value: `surface ${f(ite.Tsi, 1)} °C ; interfaces : ${ite.T.slice(1, -1).map((t) => f(t, 1)).join(" / ")} °C ; ${ite.froides.length} sous le point de rosée` },
        { label: "Même surface intérieure", value: `${f(iti.Tsi, 2)} °C dans les deux cas : l'ordre des couches ne change ni R ni U, donc ni le flux ni la chute de température dans l'air intérieur (q × 0,13)` },
        { label: "Béton", value: `en ITI le béton est entre ${f(iti.T[2], 1)} et ${f(iti.T[3], 1)} °C (froid, il n'a plus d'inertie utile à l'intérieur) ; en ITE il est entre ${f(ite.T[1], 1)} et ${f(ite.T[2], 1)} °C (chaud, il stocke la chaleur du logement)` },
        { label: "Interfaces sous la rosée", value: "indicateur de risque seulement : la vapeur d'eau qui diffuse dans le mur et rencontre une couche froide peut s'y condenser. En ITI la vapeur de la pièce arrive tout de suite à l'interface froide (isolant-béton) ; en ITE elle ne rencontre que de l'isolant et du béton chauds. Le calcul complet (méthode de Glaser, pression de vapeur) n'est pas fait par l'instrument." },
        { label: "Humidité limite du mur nu", value: `${f(hrLim, 0)} % (rosée = température de surface ${f(nu.Tsi, 1)} °C, vérifiée : ${f(rosee(20, hrLim), 1)} °C)` },
      ];
    },
  },
  {
    id: "paroi-04-climat-chaud",
    lab: BAT, niveau: "L3", duree: 50, equipment: "paroi-thermique",
    titre: "Climat chaud : apports de chaleur et électricité de climatisation",
    objectifs: ["Calculer un apport de chaleur à travers une paroi", "Comparer des matériaux et un isolant pour un bâtiment climatisé", "Traduire un flux en puissance électrique avec un coefficient de performance"],
    enonce: "Une salle climatisée est maintenue à 26 °C alors qu'il fait 38 °C dehors. Un mur de 50 m² sépare la salle de l'extérieur. On ne considère que l'écart de température (sans rayonnement du soleil sur la façade, qui augmenterait encore les apports) et on suppose un climatiseur de coefficient de performance égal à 3 : il consomme 1 W d'électricité pour évacuer 3 W de chaleur. Compare le béton plein de 20 cm, la brique alvéolaire de 20 cm, puis le béton avec 5 cm de polystyrène expansé : donne pour chacun U, le flux par m², la puissance à évacuer pour 50 m² et la puissance électrique. Quel est le gain de l'isolant, et que penser du coût de l'énergie sur un an ?",
    steps: [
      step("Règle 26 °C à l'intérieur", "Réglage « Température intérieure ».", ["Ti", 26], ["Ti", 26, 26]),
      step("Règle 38 °C à l'extérieur", "Réglage « Température extérieure ».", ["Te", 38], ["Te", 38, 38]),
      step("Relève U et le flux du béton plein, puis de la brique alvéolaire", "Le flux est négatif : la chaleur entre dans la salle ; prends sa valeur absolue."),
      step("Ajoute 5 cm de polystyrène expansé au béton (isolant puis épaisseur)", "Choisis le polystyrène, puis son épaisseur.", ["iso", PSE], ["iso", PSE, PSE]),
      step("Règle l'épaisseur à 5 cm", "Réglage « Épaisseur d'isolant ».", ["eIso", 5], ["eIso", 5, 5]),
      step("Calcule la puissance à évacuer sur 50 m² et la puissance électrique (COP = 3)", "P = |q| × 50 ; P électrique = P / 3."),
    ],
    criteres: ["Trois configurations évaluées", "Flux et puissances calculés", "Gain de l'isolant chiffré", "Limites du calcul (soleil, régime permanent) évoquées"],
    solution: { Ti: 26, Te: 38, iso: PSE, eIso: 5 },
    corrige: () => {
      const cas: [string, Partial<ParoiSetup>][] = [["Béton plein 20 cm", { mur: 0 }], ["Brique alvéolaire 20 cm", { mur: 1 }], ["Béton + 5 cm de polystyrène", { mur: 0, iso: PSE, eIso: 5 }]];
      const res = cas.map(([n, o]) => ({ n, r: paroi(P({ Ti: 26, Te: 38, ...o })) }));
      const W = (r: ReturnType<typeof paroi>) => Math.abs(r.q) * 50;
      return [
        ...res.map(({ n, r }) => ({ label: n, value: `U = ${f(r.U, 2)} W/m²·K ; flux ${f(Math.abs(r.q), 1)} W/m² vers l'intérieur ; ${f(W(r), 0)} W à évacuer ; ${f(W(r) / 3, 0)} W d'électricité (COP 3)` })),
        { label: "Gain de l'isolant", value: `puissance à évacuer divisée par ${f(W(res[0].r) / W(res[2].r), 1)} (de ${f(W(res[0].r), 0)} W à ${f(W(res[2].r), 0)} W)` },
        { label: "Énergie sur un an", value: `si l'écart de 12 K durait 2000 heures dans l'année, le béton nu coûterait ${f((W(res[0].r) / 3) * 2, 0)} kWh d'électricité pour ce mur, le béton isolé ${f((W(res[2].r) / 3) * 2, 0)} kWh` },
        { label: "Limites", value: "le rayonnement solaire sur la façade, la chaleur emmagasinée dans le mur (inertie) et les fenêtres sont ignorés : en réalité les apports sont plus élevés et décalés dans le temps. L'ordre de grandeur et le classement des solutions restent valables." },
      ];
    },
  },
  {
    id: "beton-01-moment-resistant",
    lab: BAT, niveau: "L3", duree: 55, equipment: "poutre-beton-arme",
    titre: "Moment résistant d'une poutre en béton armé et charge de rupture",
    objectifs: ["Appliquer le bloc rectangulaire de contraintes de l'Eurocode 2", "Calculer le moment résistant d'une section à la main", "Déterminer la charge qui mène à la rupture"],
    enonce: "Une poutre en béton C25/30 (fck = 25 MPa, fcd = 25/1,5 = 16,7 MPa), de 250 mm de large et 500 mm de haut, est armée de 3 barres de 16 mm en acier fyd = 500/1,15 = 434,8 MPa. L'enrobage est de 30 mm et les cadres de 8 mm. Calcule la hauteur utile d, la section d'acier As, la hauteur comprimée x = As fyd / (0,8 b fcd) et le moment résistant MRd = As fyd (d − 0,4 x). Compare avec l'instrument. La poutre, de 6 m de portée, porte une charge répartie q ; le moment sollicitant vaut (q + 1,35 g) L²/8, g étant son poids propre. Quelle valeur de q conduit à la rupture ?",
    steps: [
      step("Calcule d = h − enrobage − cadre − Ø/2 et As", "As = 3 π Ø² / 4."),
      step("Calcule x puis MRd à la main", "x = As fyd / (0,8 b fcd) ; bras de levier d − 0,4 x."),
      step("Relève les mêmes grandeurs dans l'instrument et compare", "Lignes « Hauteur utile », « Section d'acier », « Hauteur comprimée » et « Moment résistant »."),
      step("Calcule la charge q qui amène exactement le moment sollicitant à MRd", "MEd = (q + 1,35 g) L²/8 avec g = 25 b h (en kN/m, dimensions en m)."),
      step("Augmente la charge jusqu'à la rupture et relève la valeur trouvée", "Réglage « Charge répartie q » ; ligne « État ».", ["q", Q_RUPT], ["q", Q_RUPT, 150]),
    ],
    criteres: ["d et As corrects", "x et MRd corrects", "Charge de rupture calculée puis vérifiée", "Hypothèses (ELU, bloc rectangulaire) citées"],
    solution: { q: Q_RUPT },
    corrige: () => {
      const r = poutre(B());
      return [
        { label: "Hauteur utile", value: `d = 500 − 30 − 8 − 16/2 = ${f(r.d, 0)} mm` },
        { label: "Section d'acier", value: `As = 3 × π × 16² / 4 = ${f(r.As, 1)} mm²` },
        { label: "Hauteur comprimée", value: `x = ${f(r.As, 1)} × 434,8 / (0,8 × 250 × 16,67) = ${f(r.x, 1)} mm (x/d = ${f(r.xi, 3)} < 0,617 : l'acier plastifie)` },
        { label: "Moment résistant", value: `MRd = As fyd (d − 0,4 x) = ${f(r.MRd, 1)} kN·m` },
        { label: "Poids propre", value: `g = 25 × 0,25 × 0,5 = ${f(r.g, 3)} kN/m` },
        { label: "Charge de rupture", value: `(q + 1,35 × ${f(r.g, 3)}) × 36 / 8 = ${f(r.MRd, 1)} d'où q = ${f(r.qRupture, 1)} kN/m` },
        { label: "À l'instrument", value: `avec q = ${Q_RUPT} kN/m (premier réglage au-dessus de ${f(r.qRupture, 1)}), l'état passe à « rupture » ; à 20 kN/m la poutre est encore fissurée mais résiste` },
        { label: "Limites", value: "flexion simple à l'état limite ultime seulement : l'effort tranchant, la flèche, l'ancrage des barres et la fissuration ne sont pas vérifiés. La charge est une valeur de calcul déjà pondérée." },
      ];
    },
  },
  {
    id: "beton-02-sous-et-sur-armee",
    lab: BAT, niveau: "L3", duree: 55, equipment: "poutre-beton-arme",
    titre: "Sous-armée ou sur-armée : pourquoi trop d'acier est dangereux",
    objectifs: ["Distinguer rupture ductile et rupture fragile", "Constater que le moment résistant ne croît plus proportionnellement à l'acier", "Utiliser la limite x/d ≤ 0,617"],
    enonce: "La poutre de 250 × 500 mm en C25/30 est armée de barres de 25 mm. Fais passer leur nombre de 1 à 8 et relève la hauteur comprimée x, le rapport x/d, le moment résistant et le caractère ductile. Tant que x/d reste inférieur à 0,617, l'acier plastifie avant que le béton ne s'écrase : la poutre prévient (grosses fissures, flèche). Au-delà, le béton s'écrase en premier et la rupture est brutale. À partir de combien de barres la section est-elle sur-armée ? De combien augmente le moment résistant quand on passe de 4 à 8 barres, alors que l'acier double ? Que recommander au bureau d'études ?",
    steps: [
      step("Choisis des barres de 25 mm", "Réglage « Diamètre des barres ».", ["diam", IDX25], ["diam", IDX25, IDX25]),
      step("Relève x, x/d et MRd pour 1 à 8 barres", "Réglage « Nombre de barres »."),
      step("Repère le premier nombre de barres où la section n'est plus ductile", "Ligne « Section sur-armée » et valeur de x/d.", ["nb", premierSurArme], ["nb", premierSurArme, 8]),
      step("Compare MRd pour 4 et 8 barres", "Calcule le rapport MRd(8)/MRd(4)."),
      step("Formule une recommandation de conception", "Que faire pour porter plus sans sur-armer ?"),
    ],
    criteres: ["Tableau nombre de barres → x/d, MRd", "Limite de ductilité repérée", "Gain de MRd calculé", "Recommandation pertinente (hauteur, béton, armatures comprimées)"],
    solution: { diam: IDX25, nb: premierSurArme },
    corrige: () => {
      const r = (n: number) => poutre(B({ nb: n, diam: 25, q: 10 }));
      const rows: Attendu[] = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ label: `${n} Ø25`, value: `As = ${f(r(n).As, 0)} mm² ; x = ${f(r(n).x, 0)} mm ; x/d = ${f(r(n).xi, 3)} ; MRd = ${f(r(n).MRd, 1)} kN·m ; ${r(n).ductile ? "ductile" : "sur-armée (fragile)"}` }));
      return [
        ...rows,
        { label: "Limite", value: `la section devient sur-armée à partir de ${premierSurArme} barres Ø25 (x/d = ${f(r(premierSurArme).xi, 3)} > 0,617)` },
        { label: "Gain de 4 à 8 barres", value: `l'acier est doublé mais MRd passe de ${f(r(4).MRd, 1)} à ${f(r(8).MRd, 1)} kN·m, soit +${f((r(8).MRd / r(4).MRd - 1) * 100, 0)} % seulement : au-delà de la limite, l'acier ne travaille plus à sa limite d'élasticité et la rupture est commandée par le béton` },
        { label: "Recommandation", value: "ne jamais chercher à tout reprendre avec de l'acier tendu : augmenter la hauteur de la poutre (le bras de levier croît), choisir un béton plus résistant ou, en dernier recours, ajouter des armatures comprimées. On vise une rupture ductile, qui avertit avant l'effondrement." },
      ];
    },
  },
  {
    id: "beton-03-dimensionner-armatures",
    lab: BAT, niveau: "L2", duree: 45, equipment: "poutre-beton-arme",
    titre: "Dimensionner les armatures d'une poutre pour une charge donnée",
    objectifs: ["Calculer le moment sollicitant à l'état limite ultime", "Choisir un nombre de barres entières suffisant", "Vérifier ductilité et armatures minimale et maximale"],
    enonce: "Une poutre en C25/30 de 250 × 500 mm et de 6 m de portée doit porter une charge répartie de calcul q = 40 kN/m, en plus de son poids propre pondéré par 1,35. Calcule le moment sollicitant MEd. Combien de barres de 16 mm faut-il au minimum ? Vérifie avec l'instrument que la poutre ne rompt pas, que la section reste ductile et que l'armature est comprise entre le minimum et le maximum réglementaires. De quelle marge disposes-tu par rapport à la limite de rupture ?",
    steps: [
      step("Règle la charge à 40 kN/m", "Réglage « Charge répartie q ».", ["q", 40], ["q", 40, 40]),
      step("Calcule à la main MEd = (q + 1,35 g) L²/8", "g = 25 × 0,25 × 0,5 kN/m."),
      step("Augmente le nombre de barres jusqu'à ce que la poutre ne rompe plus", "Réglage « Nombre de barres » ; ligne « Moment sollicitant ».", ["nb", N_Q40], ["nb", N_Q40, 8]),
      step("Vérifie la ductilité (x/d) et les armatures minimale et maximale", "Lignes « Hauteur comprimée » et « Section d'acier »."),
      step("Calcule la marge : MRd / MEd", "Que se passe-t-il avec une barre de moins ?"),
    ],
    criteres: ["MEd calculé", "Nombre de barres minimal trouvé", "Ductilité et armatures vérifiées", "Marge de sécurité commentée"],
    solution: { q: 40, nb: N_Q40 },
    corrige: () => {
      const r = poutre(B({ nb: N_Q40, q: 40 })), moins = poutre(B({ nb: N_Q40 - 1, q: 40 }));
      return [
        { label: "Moment sollicitant", value: `MEd = (40 + 1,35 × ${f(r.g, 3)}) × 6² / 8 = ${f(r.MEd, 1)} kN·m` },
        { label: `Avec ${N_Q40 - 1} barres Ø16`, value: `MRd = ${f(moins.MRd, 1)} kN·m < ${f(moins.MEd, 1)} : rupture (taux ${f(moins.taux * 100, 0)} %)` },
        { label: `Avec ${N_Q40} barres Ø16`, value: `As = ${f(r.As, 0)} mm² ; MRd = ${f(r.MRd, 1)} kN·m ≥ ${f(r.MEd, 1)} : la poutre résiste (taux ${f(r.taux * 100, 0)} %)` },
        { label: "Ductilité", value: `x = ${f(r.x, 0)} mm, x/d = ${f(r.xi, 3)} < 0,617 : l'acier plastifie, rupture ductile` },
        { label: "Armatures minimale et maximale", value: `${f(r.AsMin, 0)} mm² ≤ ${f(r.As, 0)} mm² ≤ ${f(r.AsMax, 0)} mm² : respectées` },
        { label: "Marge", value: `MRd / MEd = ${f(r.MRd / r.MEd, 3)} ; la charge de rupture est q = ${f(r.qRupture, 1)} kN/m, soit ${f(r.qRupture - 40, 1)} kN/m de plus que la charge de calcul` },
        { label: "Remarque", value: "les barres se posent en nombre entier : le moment résistant augmente par paliers, et il faut aussi vérifier l'effort tranchant, la flèche et les distances entre barres (non traités par l'instrument)." },
      ];
    },
  },
  {
    id: "beton-04-hauteur-et-classe",
    lab: BAT, niveau: "L2", duree: 40, equipment: "poutre-beton-arme",
    titre: "Hauteur de poutre ou classe de béton : que vaut-il mieux augmenter ?",
    objectifs: ["Comparer l'effet de la hauteur et de la classe du béton sur le moment résistant", "Interpréter MRd = As fyd (d − 0,4 x)", "Faire un choix de conception argumenté"],
    enonce: "Une poutre de 250 mm de large armée de 3 barres de 16 mm porte une charge répartie sur 6 m. On veut gagner de la capacité portante. Relève le moment résistant et la charge de rupture pour des hauteurs de 400, 500, 600 et 700 mm en béton C25/30, puis pour les classes C20/25, C25/30 et C40/50 à 500 mm. Quelle augmentation relative obtient-on dans chaque cas ? Pourquoi la classe du béton compte-t-elle si peu, alors que la hauteur compte beaucoup ? Quel effet a, en revanche, la classe sur la fissuration ?",
    steps: [
      step("Relève MRd et la charge de rupture pour h = 400, 500, 600 et 700 mm (C25/30)", "Réglage « Hauteur h »."),
      step("Passe à h = 700 mm et note le gain par rapport à 500 mm", "Réglage « Hauteur h ».", ["h", 700], ["h", 700, 700]),
      step("Reviens à 500 mm puis relève MRd pour les classes C20/25, C25/30 et C40/50", "Réglage « Classe de béton »."),
      step("Choisis C40/50 et note le gain par rapport à C25/30", "Réglage « Classe de béton ».", ["classe", 4], ["classe", 4, 4]),
      step("Explique la différence et compare les moments de fissuration", "x est petit : le bras de levier d − 0,4 x varie peu avec fcd."),
    ],
    criteres: ["Relevés pour les hauteurs et les classes", "Gains relatifs calculés", "Explication par le bras de levier", "Effet sur la fissuration noté"],
    solution: { h: 700, classe: 4 },
    corrige: () => {
      const r = (o: Partial<PoutreSetup>) => poutre(B(o));
      const base = r({});
      return [
        ...[400, 500, 600, 700].map((h) => ({ label: `h = ${h} mm (C25/30)`, value: `MRd = ${f(r({ h }).MRd, 1)} kN·m ; charge de rupture ${f(r({ h }).qRupture, 1)} kN/m ; Mcr = ${f(r({ h }).Mcr, 1)} kN·m` })),
        ...[0, 1, 4].map((c) => ({ label: `${CLASSES[c].name} (h = 500 mm)`, value: `MRd = ${f(r({ classe: c }).MRd, 1)} kN·m ; charge de rupture ${f(r({ classe: c }).qRupture, 1)} kN/m ; Mcr = ${f(r({ classe: c }).Mcr, 1)} kN·m` })),
        { label: "Gain de la hauteur", value: `de 500 à 700 mm : MRd × ${f(r({ h: 700 }).MRd / base.MRd, 2)} (+${f((r({ h: 700 }).MRd / base.MRd - 1) * 100, 0)} %) car d augmente de ${f(r({ h: 700 }).d - base.d, 0)} mm` },
        { label: "Gain de la classe", value: `de C25/30 à C40/50 : MRd × ${f(r({ classe: 4 }).MRd / base.MRd, 3)} (+${f((r({ classe: 4 }).MRd / base.MRd - 1) * 100, 1)} %) seulement` },
        { label: "Explication", value: "la hauteur comprimée x reste petite (moins du cinquième de d) : le bras de levier d − 0,4 x est presque d, et c'est l'acier tendu qui fixe la force. Un meilleur béton ne fait que réduire x. Il améliore en revanche le moment de fissuration (résistance en traction plus grande) et la tenue en compression des sections très armées." },
      ];
    },
  },
  {
    id: "soleil-01-hauteur-a-midi",
    lab: BAT, niveau: "L1", duree: 35, equipment: "ensoleillement",
    titre: "Hauteur du soleil à midi aux solstices et aux équinoxes",
    objectifs: ["Relier hauteur du soleil, latitude et déclinaison", "Appliquer h = 90° − φ + δ", "Savoir quand le soleil passe au nord de l'observateur"],
    enonce: "À Dakar (latitude 14,7° N), relève la hauteur du soleil à midi solaire à l'équinoxe de mars (jour 80), au solstice de juin (jour 172), à l'équinoxe de septembre (jour 264) et au solstice de décembre (jour 355). Compare avec la formule h = 90° − φ + δ, où δ est la déclinaison du soleil (environ +23,45° en juin, −23,45° en décembre, 0° aux équinoxes). Que remarques-tu en juin ? Dans quelle direction l'ombre d'un bâton vertical tombe-t-elle à ce moment ?",
    steps: [
      step("Règle l'heure à midi solaire (12 h)", "Réglage « Heure solaire ».", ["heure", 12], ["heure", 12, 12]),
      step("Relève la hauteur du soleil à midi aux jours 80 et 264", "Réglage « Jour de l'année » ; ligne « Hauteur du soleil à midi solaire »."),
      step("Place-toi au solstice de juin (jour 172) et relève la hauteur et l'azimut", "Un azimut de 180° signifie que le soleil est au nord.", ["jour", 172], ["jour", 172, 172]),
      step("Relève la hauteur au solstice de décembre (jour 355)", "Réglage « Jour de l'année »."),
      step("Compare avec 90° − φ + δ et explique le cas de juin", "Quand la valeur dépasse 90°, la hauteur réelle est 180° moins cette valeur."),
    ],
    criteres: ["Quatre hauteurs relevées", "Formule appliquée", "Cas du solstice de juin expliqué", "Direction de l'ombre"],
    solution: { heure: 12, jour: 172 },
    corrige: () => {
      const lat = VILLES[DAKAR].lat;
      const rows: Attendu[] = [80, 172, 264, 355].map((n) => {
        const d = declinaison(n), th = 90 - lat + d, h = position(lat, n, 12).hauteur;
        return { label: `Jour ${n} (${dateDuJour(n)})`, value: `δ = ${f(d, 2)}° ; 90 − ${f(lat, 1)} + δ = ${f(th, 2)}° ; hauteur de l'instrument ${f(h, 2)}°${th > 90 ? ` (au-delà de 90°, soleil au nord : 180 − ${f(th, 2)} = ${f(180 - th, 2)}°)` : ""}` };
      });
      return [
        ...rows,
        { label: "Remarque", value: "la déclinaison réelle aux équinoxes est de quelques dixièmes de degré (la formule de Cooper utilisée donne −0,4° au jour 80 et −0,2° au jour 264). À Dakar, en juin, le soleil est plus haut que la latitude : il passe au nord du zénith, l'ombre d'un bâton vertical tombe vers le sud. Les façades nord reçoivent alors du soleil direct." },
      ];
    },
  },
  {
    id: "soleil-02-passage-au-zenith",
    lab: BAT, niveau: "L2", duree: 40, equipment: "ensoleillement",
    titre: "Les jours où le soleil passe au zénith",
    objectifs: ["Trouver les jours où la déclinaison égale la latitude", "Comprendre pourquoi cela n'arrive qu'entre les tropiques", "Évaluer l'effet sur l'ombre et les façades"],
    enonce: `Entre les tropiques, le soleil est au zénith à midi (hauteur 90°, aucune ombre) les jours où sa déclinaison égale la latitude du lieu. À Dakar (14,7° N), cela arrive deux fois par an. À midi solaire, parcours les jours de l'année et trouve les deux dates où la hauteur est maximale. Quelle est la hauteur atteinte ? Combien de jours séparent ces deux passages ? Refais la recherche à Paris : que constates-tu, et pourquoi ?`,
    steps: [
      step("Règle l'heure à midi solaire", "Réglage « Heure solaire ».", ["heure", 12], ["heure", 12, 12]),
      step("Cherche le premier jour où la hauteur à midi dépasse 89°", `La date est vers le printemps (jour ${zenith[0]} environ).`, ["jour", zenith[0]], ["jour", zenith[0] - 2, zenith[0] + 2]),
      step("Cherche le second jour d'ascension maximale", "Il est en été, du côté symétrique du solstice."),
      step("Calcule l'intervalle entre les deux passages", "Les dates sont symétriques par rapport au solstice."),
      step("Refais la recherche à Paris", "Réglage « Ville »."),
    ],
    criteres: ["Deux dates repérées", "Hauteur maximale relevée", "Intervalle entre passages", "Absence de zénith à Paris expliquée"],
    solution: { heure: 12, jour: zenith[0] },
    corrige: () => {
      const dates = zenith.map((n) => `jour ${n} (${dateDuJour(n)}) : ${f(position(14.7, n, 12).hauteur, 1)}°`);
      let maxParis = 0;
      for (let n = 1; n <= 365; n++) maxParis = Math.max(maxParis, position(48.9, n, 12).hauteur);
      return [
        { label: "Passages au zénith à Dakar", value: dates.join(" ; ") },
        { label: "Intervalle", value: `${zenith[1] - zenith[0]} jours entre les deux passages ; ils sont symétriques par rapport au solstice (jour 172) : ${172 - zenith[0]} jours avant et ${zenith[1] - 172} jours après` },
        { label: "Condition", value: `δ = φ = 14,7° ; avec δ = 23,45 sin(360/365 × (284 + n)) on trouve n ≈ ${zenith[0]} et n ≈ ${zenith[1]}` },
        { label: "Paris", value: `la hauteur maximale à midi n'y dépasse jamais ${f(maxParis, 1)}° (jour 172) : la déclinaison maximale de 23,45° est inférieure à la latitude de 48,9°, le soleil n'est jamais au zénith au-dessus des tropiques` },
        { label: "Conséquence pour les bâtiments", value: "à Dakar, ces jours-là les murs verticaux ne reçoivent presque plus de soleil direct à midi : c'est la toiture qui chauffe, et un débord ne protège plus la fenêtre. Protéger les toits est aussi important que protéger les murs." },
      ];
    },
  },
  {
    id: "soleil-03-orientation-des-facades",
    lab: BAT, niveau: "L2", duree: 45, equipment: "ensoleillement",
    titre: "Quelle orientation de façade reçoit le plus d'énergie solaire ?",
    objectifs: ["Comparer les énergies reçues par les quatre façades", "Voir l'effet de la saison sur l'orientation la plus exposée", "En tirer une règle de conception pour une région tropicale"],
    enonce: "À Dakar, relève l'énergie solaire (en kWh/m²) reçue en une journée par les façades nord, est, sud et ouest au solstice de juin (jour 172) puis au solstice de décembre (jour 355), en ciel clair. Quelles façades sont les plus exposées en été ? en hiver ? Pourquoi la façade sud, orientation recherchée à Paris pour capter le soleil d'hiver, est-elle ici la moins exposée en été ? Quelle orientation de bâtiment recommandes-tu pour une salle de classe climatisée ou ventilée naturellement ?",
    steps: [
      step("Règle le jour 172 (solstice de juin)", "Réglage « Jour de l'année ».", ["jour", 172], ["jour", 172, 172]),
      step("Relève l'énergie journalière pour chaque orientation", "Réglage « Orientation » ; ligne « Énergie reçue dans la journée »."),
      step("Place la façade au nord", "Réglage « Orientation de la façade ».", ["orient", 0], ["orient", 0, 0]),
      step("Règle le jour 355 (solstice de décembre) et relève les quatre orientations", "Réglage « Jour de l'année »."),
      step("Compare et formule une règle d'orientation", "Pense à la course du soleil entre l'est et l'ouest."),
    ],
    criteres: ["Huit valeurs relevées", "Classement des façades en juin et en décembre", "Explication par la position du soleil", "Recommandation d'orientation"],
    solution: { jour: 172, orient: 0 },
    corrige: () => {
      const E = (n: number, o: number) => jour(S({ jour: n, orient: o })).energie;
      const noms = ["nord", "est", "sud", "ouest"];
      const rang = (n: number) => [0, 1, 2, 3].sort((a, b) => E(n, b) - E(n, a)).map((o) => noms[o]).join(" > ");
      return [
        ...[172, 355].flatMap((n) => [0, 1, 2, 3].map((o) => ({ label: `${dateDuJour(n)}, façade ${noms[o]}`, value: `${f(E(n, o), 2)} kWh/m² dans la journée` }))),
        { label: "Classement en juin", value: rang(172) },
        { label: "Classement en décembre", value: rang(355) },
        { label: "Explication", value: "à Dakar, en juin, le soleil se lève au nord-est, monte très haut et se couche au nord-ouest : il éclaire fortement l'est et l'ouest (surtout le matin et le soir, quand il est bas) et même le nord, mais il est trop haut pour frapper la façade sud. En décembre il reste au sud : la façade sud reçoit le plus, les façades nord presque rien." },
        { label: "Règle", value: "les façades est et ouest sont les plus chargées toute l'année en région tropicale : on y évite les grandes baies. On préfère des ouvertures au nord et au sud, facilement protégées par un débord, et un bâtiment allongé dans la direction est-ouest." },
        { label: "Limites", value: "ciel clair seulement, sans poussière ni nuages (l'harmattan et l'humidité réduisent le direct) et sans réflexion du sol ni des bâtiments voisins." },
      ];
    },
  },
  {
    id: "soleil-04-profondeur-du-debord",
    lab: BAT, niveau: "L3", duree: 55, equipment: "ensoleillement",
    titre: "Dimensionner un débord pour protéger une fenêtre en été",
    objectifs: ["Utiliser l'angle de profil du soleil", "Calculer la profondeur de débord qui ombre une fenêtre", "Vérifier que le soleil d'hiver est conservé"],
    enonce: "À Paris, une fenêtre de 1,2 m de haut est située sur une façade sud, sous un débord horizontal de profondeur D ; son bord supérieur est à 0,2 m sous le débord. À midi solaire, le soleil est à la hauteur β ; sur une façade sud, l'ombre du débord descend de D × tan β sur la fenêtre. Calcule la profondeur minimale qui protège toute la fenêtre au solstice de juin (jour 172), puis l'ombre qu'elle donne en décembre (jour 355) et à l'équinoxe (jour 80). Vérifie à l'instrument. Un débord fixe est-il une bonne solution toute l'année ? Quelles sont ses limites quand le soleil n'est pas dans le plan de la façade ?",
    steps: [
      step("Choisis la ville de Paris", "Réglage « Ville ».", ["ville", PARIS], ["ville", PARIS, PARIS]),
      step("Règle le jour 172 (solstice de juin)", "Réglage « Jour de l'année ».", ["jour", 172], ["jour", 172, 172]),
      step("Règle l'heure à midi solaire", "Réglage « Heure solaire ».", ["heure", 12], ["heure", 12, 12]),
      step("Calcule D minimale : D tan β ≥ 0,2 + 1,2", "Relève β à l'instrument."),
      step("Règle la profondeur du débord trouvée et vérifie que la fenêtre est entièrement ombrée", "Réglage « Profondeur du débord ».", ["debord", DEBORD_MINI], ["debord", DEBORD_MINI, 2]),
      step("Passe au jour 355 puis au jour 80 : relève l'ombre sur la fenêtre", "Le soleil d'hiver doit entrer."),
    ],
    criteres: ["β relevé et D calculée", "Vérification à l'instrument", "Ombre en hiver et à l'équinoxe", "Limites du débord fixe discutées"],
    solution: { ville: PARIS, jour: 172, heure: 12, debord: DEBORD_MINI },
    corrige: () => {
      const I = (n: number, d: number, h = 12) => instant(S({ ville: PARIS, jour: n, heure: h, debord: d }));
      const bE = I(172, 0).hauteur, tan = Math.tan((bE * Math.PI) / 180);
      const hiver = I(355, DEBORD_MINI), equi = I(80, DEBORD_MINI);
      const matin = I(172, DEBORD_MINI, 8);
      return [
        { label: "Hauteur du soleil à midi en juin", value: `β = 90 − 48,9 + 23,45 = ${f(bE, 2)}° ; tan β = ${f(tan, 3)}` },
        { label: "Profondeur minimale", value: `D ≥ 1,4 / ${f(tan, 3)} = ${f(1.4 / tan, 3)} m, soit ${f(DEBORD_MINI, 1)} m sur le réglage (pas de 0,1 m) ; à l'instrument, ombre de ${f(I(172, DEBORD_MINI).ombre * 100, 0)} % au solstice de juin` },
        { label: "Avec 0,6 m", value: `ombre de ${f(I(172, 0.6).ombre * 100, 0)} % seulement : le bas de la fenêtre reste ensoleillé` },
        { label: "Décembre", value: `β = ${f(hiver.hauteur, 1)}°, ombre ${f(hiver.ombre * 100, 1)} % : le soleil bas entre presque entièrement, il chauffe le logement` },
        { label: "Équinoxe (jour 80)", value: `β = ${f(equi.hauteur, 1)}°, ombre ${f(equi.ombre * 100, 0)} % : protection partielle au printemps` },
        { label: "Limite du débord fixe", value: `à 8 h en juin le soleil est bas (β = ${f(matin.hauteur, 1)}°) et à l'est de la façade sud : l'ombre n'est que de ${f(matin.ombre * 100, 0)} % ; un débord horizontal ne protège pas des rayons obliques, il faudrait des écrans latéraux ou verticaux` },
        { label: "Conclusion", value: "le débord est efficace sur une façade sud, là où le soleil est haut en été et bas en hiver. Sa profondeur se calcule avec l'angle de profil du solstice d'été. Il ne protège ni l'est ni l'ouest, où le soleil est bas : on y utilise des brise-soleil verticaux ou mobiles." },
      ];
    },
  },
];
