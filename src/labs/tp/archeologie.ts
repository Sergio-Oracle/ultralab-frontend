import { SITES, annee, aretes, nbPhases, noeuds, plusRecent, rang, residuels, sommets, suspects, tpq, tpqDe } from "../sim/strati";
import { plan, type PhotoSetup } from "../sim/photogram";
import { FORMES, capacite, reconstituer, type PoterieSetup } from "../sim/poterie";
import { step, type Attendu, type TP } from "./types";

const ARC = "archeologie";
const f = (x: number, d = 2) => x.toFixed(d).replace(".", ",");
const [VILLA, TERTRE, TELL] = SITES;

const PH = (o: Partial<PhotoSetup> = {}): PhotoSetup => ({ site: 1, H: 60, f: 9, ovL: 80, ovT: 60, sigma: 0.5, graine: 1, ...o });
const PO = (o: Partial<PoterieSetup> = {}): PoterieSetup => ({ forme: 2, D: 20, frac: 20, sigma: 1, n: 1, graine: 1, e: 0.8, ...o });
const PIX = 13.2 / 5472;
const H_1CM = Math.floor((0.01 * 9) / PIX / 5) * 5; // hauteur maximale (pas de 5 m) pour un pixel de 1 cm
const H_2CM = Math.floor((0.02 * 9) / PIX / 5) * 5;
const rmsRatio = (o: Partial<PoterieSetup>) => { let q = 0; for (let g = 1; g <= 60; g++) { const r = reconstituer(PO({ ...o, graine: g })); q += (r.erreur / r.uD) ** 2; } return Math.sqrt(q / 60); };
const us = (s: (typeof SITES)[number], id: string) => s.couches.find((c) => `US ${c.id}` === id)!;
const objets = (finds: { objet: string; debut: number; fin: number }[]) => (finds.length ? finds.map((x) => `${x.objet} (${annee(x.debut)} à ${annee(x.fin)})`).join(", ") : "aucun objet");

export const ARCHEOLOGIE: TP[] = [
  {
    id: "strat-01-superposition",
    lab: ARC, niveau: "L1", duree: 35, equipment: "stratigraphie",
    titre: "Lire une coupe : la loi de superposition et le terminus post quem",
    objectifs: ["Appliquer la loi de superposition", "Déterminer le terminus post quem d'une couche", "Vérifier la cohérence d'une séquence"],
    enonce: "Une coupe a été relevée dans la cour d'une villa romaine : cinq couches, de la terre végétale en surface au sol naturel au fond. Lis chaque couche à l'endroit choisi, note les objets qu'elle contient et leur période de fabrication, puis donne son terminus post quem : la date de début de fabrication de son objet le plus récent, avant laquelle la couche n'a pu se former. Classe les cinq couches de la plus ancienne à la plus récente d'après la superposition, puis d'après les terminus post quem. Les deux classements s'accordent-ils ? Que peut-on dire de la date réelle de dépôt d'une couche à partir de son seul terminus post quem ?",
    steps: [
      step("Lis la couche de surface (profondeur 0) et note ses objets", "Réglage « Profondeur de lecture »."),
      step("Descends à 100 cm et lis la couche, ses objets et son terminus post quem", "Une couche ne peut être antérieure à son objet le plus récent.", ["z", 100], ["z", 100, 100]),
      step("Lis les cinq couches de haut en bas et note leur terminus post quem", "Elles changent aux profondeurs 25, 65, 95 et 115 cm."),
      step("Classe les couches par la superposition, puis par le terminus post quem", "Comparer les deux classements."),
      step("Conclus sur la date de dépôt de chaque couche", "Le terminus post quem est une borne basse, pas une date."),
    ],
    criteres: ["Terminus post quem justes", "Classement par superposition", "Cohérence vérifiée", "Limite du terminus post quem comprise"],
    solution: { z: 100 },
    corrige: () => {
      const rows: Attendu[] = VILLA.couches.map((c) => ({ label: `US ${c.id} — ${c.nom}`, value: `${objets(c.finds)} ; terminus post quem ${annee(tpq(c.finds) as number)}` }));
      return [
        ...rows,
        { label: "Superposition", value: "du plus ancien au plus récent : US 5, US 4, US 3, US 2, US 1" },
        { label: "Terminus post quem", value: `${VILLA.couches.slice().reverse().map((c) => annee(tpq(c.finds) as number)).join(" < ")} : l'ordre est le même, la séquence est cohérente` },
        { label: "Conclusion", value: "le terminus post quem ne donne qu'une borne : par exemple l'US 2, qui contient une monnaie de Constantin (330 à 340), s'est formée après 330, mais peut l'être bien plus tard. L'US 1 (porcelaine) est récente, l'US 5 est un sol naturel que des silex font remonter à la préhistoire." },
      ];
    },
  },
  {
    id: "strat-02-fosse",
    lab: ARC, niveau: "L2", duree: 45, equipment: "stratigraphie",
    titre: "Une fosse recoupe les couches : que peut-on dire de sa date ?",
    objectifs: ["Appliquer le principe de recoupement", "Identifier les couches recoupées et scellantes", "Borner la date d'un comblement"],
    enonce: "Sur le tertre, une fosse apparaît dans la coupe. Repère-la : entre quelles positions se trouve-t-elle, à partir de quelle profondeur, et jusqu'où descend-elle ? Lis les couches de part et d'autre, puis le comblement. Quelles couches la fosse recoupe-t-elle ? Quelle couche la recouvre ? Que peut-on conclure sur l'âge relatif de la fosse par rapport à chacune ? Quel terminus post quem donne son comblement, et pourquoi ne suffit-il pas à dater le creusement avec précision ?",
    steps: [
      step("Choisis le tertre", "Réglage « Site ».", ["site", 1], ["site", 1, 1]),
      step("Place-toi dans la fosse, à 140 cm de position", "Réglage « Position le long de la coupe ».", ["x", 140], ["x", 100, 180]),
      step("Lis le comblement à 60 cm de profondeur : objets et terminus post quem", "Réglage « Profondeur de lecture ».", ["z", 60], ["z", 20, 124]),
      step("Lis les couches à 50 cm de position, à toutes les profondeurs", "Elles sont intactes là où la fosse n'est pas."),
      step("Établis la relation d'âge de la fosse avec chaque couche", "Recoupement : plus récent que ce qui est traversé ; scellement : plus ancien que ce qui recouvre."),
    ],
    criteres: ["Emprise de la fosse repérée", "Couches recoupées et scellante identifiées", "Âge relatif correctement formulé", "Limite de la datation du comblement"],
    solution: { site: 1, x: 140, z: 60 },
    corrige: () => {
      const f1 = TERTRE.fosses[0], top = sommets(TERTRE);
      const coupees = aretes(TERTRE).filter(([a]) => a === "F1").map(([, b]) => b);
      return [
        { label: "Emprise", value: `de ${f1.x0} à ${f1.x1} cm de position, creusée à partir de ${top[f1.depuis]} cm de profondeur (sommet de l'US ${TERTRE.couches[f1.depuis].id}) jusqu'à ${f1.fond} cm` },
        { label: "Couches recoupées", value: `${coupees.join(", ")} : la fosse est plus récente qu'elles` },
        { label: "Couche scellante", value: "US 1 (humus) recouvre la fosse sans être traversée : elle est plus récente que la fosse" },
        { label: "Fond de la fosse", value: "elle s'arrête dans l'US 4 ; l'US 5 n'est pas touchée, mais elle est quand même plus ancienne que la fosse, par la superposition (US 5 est sous l'US 4)" },
        { label: "Comblement", value: `${objets(f1.finds)} ; terminus post quem ${annee(tpqDe(TERTRE, "F1") as number)}` },
        { label: "Limite", value: `le comblement est postérieur à ${annee(1226)} mais rien dans la coupe ne dit combien : la fosse est comprise entre ce terminus post quem et l'humus qui la recouvre, dont la date de dépôt n'est elle-même qu'une borne basse (${annee(tpqDe(TERTRE, "US 1") as number)}). Il faudrait un repère supplémentaire (autre fouille, texte, radiocarbone) pour resserrer l'intervalle.` },
        { label: "Remarque", value: "le comblement contient de la céramique médiévale glaçurée identique à celle de l'US 2 : la terre qui a rempli la fosse provient probablement de ce niveau, ce qui ne prouve pas que la fosse ait la même date que lui. Le recoupement établit qu'elle lui est postérieure." },
      ];
    },
  },
  {
    id: "strat-03-matrice-de-harris",
    lab: ARC, niveau: "L2", duree: 50, equipment: "stratigraphie",
    titre: "Construire la matrice de Harris d'un tell",
    objectifs: ["Résumer les relations d'ordre d'une coupe", "Calculer les rangs de la séquence", "Distinguer ce qui est ordonné de ce qui ne l'est pas"],
    enonce: "La matrice de Harris représente chaque unité stratigraphique par une case et relie une unité à celles qu'elle recouvre ou recoupe directement, les plus récentes en haut. Pour la coupe du tell, lis chaque couche et la fosse F2 (position 160 cm), puis dessine la matrice : quelles relations directes y a-t-il ? En combien de niveaux s'ordonne la séquence ? La fosse F2 est-elle plus récente ou plus ancienne que le niveau byzantin ? que le niveau islamique ? Pourquoi une matrice ne donne-t-elle un ordre complet que si la coupe est aussi simple que celle-ci ?",
    steps: [
      step("Choisis le tell", "Réglage « Site ».", ["site", 2], ["site", 2, 2]),
      step("Lis les six couches de haut en bas et la fosse (position 160 cm)", "Réglages « Position » et « Profondeur »."),
      step("Note, pour chaque unité, ce qu'elle recouvre ou recoupe directement", "La fosse recoupe trois couches et est scellée par une autre."),
      step("Dessine la matrice et calcule le rang de chaque unité", "Rang 1 : plus ancien ; rang n : plus récent."),
      step("Compare F2 au niveau byzantin et au niveau islamique", "Plus haut dans la matrice = plus récent."),
    ],
    criteres: ["Relations directes correctes", "Rangs calculés", "Position de F2 justifiée", "Limite d'une matrice (unités sans relation)"],
    solution: { site: 2 },
    corrige: () => {
      const N = noeuds(TELL);
      return [
        { label: "Relations directes (plus récent → plus ancien)", value: aretes(TELL).map(([a, b]) => `${a} → ${b}`).join(" ; ") },
        ...N.map((n) => ({ label: n, value: `rang ${rang(TELL, n)} sur ${nbPhases(TELL)}${n.startsWith("F") ? " (creusement et comblement)" : ""}` })),
        { label: "F2 et le niveau byzantin", value: `F2 recoupe l'US 3 : elle est plus récente (${plusRecent(TELL, "F2", "US 3") ? "vérifié" : "à vérifier"})` },
        { label: "F2 et le niveau islamique", value: `l'US 2 recouvre F2 : elle est plus ancienne (${plusRecent(TELL, "US 2", "F2") ? "vérifié" : "à vérifier"})` },
        { label: "Limite", value: `la séquence tient en ${nbPhases(TELL)} rangs parce que chaque unité est reliée à une autre ; dans un site réel, des unités éloignées de la coupe (deux fosses côte à côte, deux murs) ne sont reliées par aucune relation physique et restent sans ordre entre elles, quelle que soit la date de leurs objets.` },
      ];
    },
  },
  {
    id: "strat-04-objets-intrusifs",
    lab: ARC, niveau: "L3", duree: 55, equipment: "stratigraphie",
    titre: "Objets intrusifs et résiduels : quand les objets mentent",
    objectifs: ["Détecter un objet qui contredit la superposition", "Distinguer objet intrusif et objet résiduel", "Dater une couche et une fosse avec prudence"],
    enonce: "Sur le tell, relève le terminus post quem de chaque couche. Une couche contient un objet récent qui contredit l'ordre des couches : laquelle, et quel est cet objet ? Que devient son terminus post quem si on l'écarte ? Une autre couche contient un objet très ancien : contredit-il la superposition ? Pourquoi ne datent-ils pas la couche de la même façon ? Enfin, dans quel intervalle de temps le comblement de la fosse F2 a-t-il eu lieu, d'après ses objets et les couches qui la recouvrent ?",
    steps: [
      step("Choisis le tell", "Réglage « Site ».", ["site", 2], ["site", 2, 2]),
      step("Lis la couche romaine (profondeur 110 cm) et ses objets", "Cherche une date incompatible avec les couches du dessus.", ["z", 110], ["z", 100, 139]),
      step("Compare son terminus post quem à celui des couches situées au-dessus", "Une couche profonde ne peut être plus récente que celles qui la couvrent."),
      step("Lis le niveau byzantin et repère l'objet très ancien", "Ligne « Objets plus anciens que la couche »."),
      step("Borne la date du comblement de F2", "Terminus post quem de son comblement ; couches qui la recouvrent."),
    ],
    criteres: ["Objet intrusif identifié", "Terminus post quem corrigé", "Objet résiduel distingué", "Bornes de F2"],
    solution: { site: 2, z: 110 },
    corrige: () => {
      const rom = us(TELL, "US 4"), sus = suspects(TELL, "US 4"), sans = rom.finds.filter((x) => !sus.includes(x));
      const byz = us(TELL, "US 3"), res = residuels(byz.finds);
      return [
        { label: "Terminus post quem par couche", value: TELL.couches.map((c) => `US ${c.id} : ${tpq(c.finds) === null ? "—" : annee(tpq(c.finds) as number)}`).join(" ; ") },
        { label: "Contradiction", value: `l'US 4 (romaine) a pour terminus post quem ${annee(tpq(rom.finds) as number)} à cause de « ${sus[0].objet} », alors que les couches qui la recouvrent (US 3 : ${annee(tpqDe(TELL, "US 3") as number)} ; US 2 : ${annee(tpqDe(TELL, "US 2") as number)}) sont plus anciennes : c'est impossible par la superposition` },
        { label: "Objet intrusif", value: `le verre moderne est tombé après coup (racine, terrier, sondage ancien) : on l'écarte. Sans lui, l'US 4 a pour terminus post quem ${annee(tpq(sans) as number)} (${sans.find((x) => x.debut === tpq(sans))!.objet}), cohérent avec les couches du dessus` },
        { label: "Objet résiduel", value: `${res.map((x) => `${x.objet} (${annee(x.debut)} à ${annee(x.fin)})`).join(", ")} dans l'US 3 : plus ancien que la couche (${annee(tpqDe(TELL, "US 3") as number)}), il ne contredit rien : il a été remanié avec des terres plus anciennes. Il n'abaisse pas le terminus post quem, qui est déterminé par l'objet le plus récent` },
        { label: "Différence", value: "un objet récent dans une couche ancienne est une preuve d'intrusion (il n'existait pas encore) ; un objet ancien dans une couche récente est normal (les objets durent et les terres se remanient). On date une couche par l'objet le plus récent non intrusif." },
        { label: "Comblement de F2", value: `terminus post quem ${annee(tpqDe(TELL, "F2") as number)} (${TELL.fosses[0].finds.map((x) => x.objet).join(", ")}) ; la fosse est recouverte par l'US 2, dont le terminus post quem est ${annee(tpqDe(TELL, "US 2") as number)} : elle est donc postérieure à ${annee(700)} et antérieure au dépôt de l'US 2, lui-même postérieur à ${annee(850)}` },
      ];
    },
  },
  {
    id: "phot-01-pixel-au-sol",
    lab: ARC, niveau: "L2", duree: 40, equipment: "photogrammetrie",
    titre: "Quelle hauteur de vol pour distinguer des détails de 2 cm ?",
    objectifs: ["Calculer la taille d'un pixel au sol", "Relier hauteur de vol et résolution", "Identifier les contraintes qui en découlent"],
    enonce: "Un drone muni d'un capteur de 13,2 mm de large et de 5472 pixels porte un objectif de 9 mm. La taille d'un pixel au sol (GSD) vaut H × p / f, où p est la taille d'un pixel du capteur. Relève le GSD de l'instrument pour 30, 60 et 100 m sur la nécropole. Pour reconnaître un détail de 2 cm, on veut au moins deux pixels dessus, donc un GSD d'au plus 1 cm : quelle hauteur maximale (par pas de 5 m) ? Règle-la et observe ce qui se passe avec un recouvrement longitudinal de 80 %. Que faut-il modifier ?",
    steps: [
      step("Calcule p = 13,2 mm / 5472 et le GSD pour H = 30, 60 et 100 m", "GSD = H × p / f ; attention aux unités."),
      step("Relève le GSD de l'instrument pour ces trois hauteurs", "Ligne « Taille du pixel au sol (GSD) »."),
      step("Déduis la hauteur maximale pour un GSD de 1 cm et règle-la", "H = GSD × f / p.", ["H", H_1CM], ["H", H_1CM, H_1CM]),
      step("Observe les avertissements avec un recouvrement longitudinal de 80 %", "Lis la ligne « Intervalle trop court »."),
      step("Réduis le recouvrement longitudinal à 70 % et vérifie que le vol est possible", "Réglage « Recouvrement longitudinal ».", ["ovL", 70], ["ovL", 70, 70]),
    ],
    criteres: ["Taille du pixel calculée", "GSD relevés et comparés", "Hauteur maximale trouvée", "Contrainte d'intervalle comprise"],
    solution: { H: H_1CM, ovL: 70 },
    corrige: () => {
      const g = (H: number) => plan(PH({ H })).gsd * 100;
      const a80 = plan(PH({ H: H_1CM })), a70 = plan(PH({ H: H_1CM, ovL: 70 }));
      return [
        { label: "Taille d'un pixel", value: "p = 13,2 / 5472 = 0,002412 mm" },
        ...[30, 60, 100].map((H) => ({ label: `H = ${H} m`, value: `GSD = ${H} × 0,002412 / 9 = ${f(g(H), 2)} cm` })),
        { label: "Hauteur maximale", value: `H ≤ 0,01 × 9 / 0,000002412 = ${f((0.01 * 9) / PIX, 1)} m, soit ${H_1CM} m avec un pas de 5 m (GSD ${f(g(H_1CM), 2)} cm)` },
        { label: "Recouvrement de 80 %", value: `la base vaut ${f(a80.B, 1)} m et l'intervalle entre photos ${f(a80.intervalle, 2)} s : inférieur à 2 s, le drone ne peut pas suivre` },
        { label: "Recouvrement de 70 %", value: `base ${f(a70.B, 1)} m, intervalle ${f(a70.intervalle, 2)} s : le vol est possible. On pourrait aussi voler plus lentement.` },
        { label: "Conclusion", value: "voler bas donne un pixel fin mais exige des photos très rapprochées, donc plus de photos et un intervalle plus court ; on règle la hauteur pour atteindre le détail voulu et le recouvrement pour que le drone puisse suivre." },
      ];
    },
  },
  {
    id: "phot-02-recouvrement-et-precision",
    lab: ARC, niveau: "L3", duree: 50, equipment: "photogrammetrie",
    titre: "Plus de recouvrement, meilleure précision ? Le paradoxe de la base",
    objectifs: ["Relier base, hauteur et précision en altitude", "Comprendre pourquoi un fort recouvrement n'améliore pas σZ", "Choisir un compromis entre robustesse et précision"],
    enonce: "Sur la nécropole, à 60 m de hauteur, fais varier le recouvrement longitudinal de 60 % à 90 %. Relève la base B, le nombre de photos, l'intervalle entre photos, le nombre d'images qui voient un même point et la précision en altitude σZ. σZ vaut (H/B) × GSD × σ : que lui arrive-t-il quand B diminue ? Pourtant on recommande 80 % de recouvrement : pourquoi ? Quelle valeur choisirais-tu pour un relevé de précision, quelle valeur pour un site couvert de végétation ?",
    steps: [
      step("Relève σZ et B pour 60 %, 70 %, 80 % de recouvrement", "Réglage « Recouvrement longitudinal »."),
      step("Passe à 90 % et observe les avertissements", "Ligne « Intervalle trop court ».", ["ovL", 90], ["ovL", 90, 90]),
      step("Calcule σZ à la main : (H/B) × GSD × σ", "σ = 0,5 pixel."),
      step("Relève le nombre d'images qui voient un même point pour chaque recouvrement", "Ligne « Images qui voient un même point »."),
      step("Choisis un recouvrement pour un relevé de précision et un autre pour un site boisé", "Compromis précision / robustesse de la mise en correspondance."),
    ],
    criteres: ["Tableau B, σZ, photos, intervalle", "σZ recalculée à la main", "Paradoxe expliqué", "Choix de recouvrement argumenté"],
    solution: { ovL: 90 },
    corrige: () => {
      const rows: Attendu[] = [60, 70, 80, 90].map((ov) => {
        const p = plan(PH({ ovL: ov }));
        return { label: `Recouvrement ${ov} %`, value: `B = ${f(p.B, 1)} m ; ${p.photos} photos ; intervalle ${f(p.intervalle, 2)} s ; ${f(p.vues, 1)} images par point ; σZ = ${f(p.sigmaZ * 100, 2)} cm${p.intervalleOk ? "" : " ; impossible (intervalle < 2 s)"}` };
      });
      const p80 = plan(PH()), p60 = plan(PH({ ovL: 60 })), p90 = plan(PH({ ovL: 90 }));
      return [
        ...rows,
        { label: "Vérification à la main (80 %)", value: `σZ = (60 / ${f(p80.B, 2)}) × ${f(p80.gsd, 4)} × 0,5 = ${f(p80.sigmaZ * 100, 2)} cm` },
        { label: "Paradoxe", value: `plus le recouvrement est grand, plus la base B est courte, et plus l'angle sous lequel deux photos voient un point est faible : la profondeur est moins bien déterminée. σZ passe de ${f(p60.sigmaZ * 100, 1)} cm à ${f(p90.sigmaZ * 100, 1)} cm entre 60 % et 90 %.` },
        { label: "Pourquoi 80 % quand même", value: `un point doit apparaître sur assez d'images pour être reconnu et moyenné : ${f(p80.vues, 1)} images à 80 % contre ${f(p60.vues, 1)} à 60 %. Le recouvrement fort rend le calcul robuste (végétation, ombres, mouvement), la base courte le rend moins précis.` },
        { label: "Choix", value: "pour un relevé de précision sur un sol nu, un recouvrement de 60 à 70 % suffit et donne la meilleure précision en altitude ; sur un site boisé ou répétitif, on monte à 80 % ou plus et on accepte une précision moindre, ou on ajoute des prises obliques." },
      ];
    },
  },
  {
    id: "phot-03-plan-de-vol",
    lab: ARC, niveau: "L3", duree: 55, equipment: "photogrammetrie",
    titre: "Planifier le levé d'une cité de 300 m sur 200 m",
    objectifs: ["Combiner plusieurs contraintes de vol", "Minimiser le nombre de photos pour une résolution imposée", "Vérifier l'autonomie et l'intervalle"],
    enonce: "Une cité de 300 m sur 200 m doit être relevée avec un GSD d'au plus 2 cm, un recouvrement de 70 % le long des lignes et de 60 % en travers. La batterie du drone permet 20 minutes de vol et deux photos doivent être séparées d'au moins 2 s. Relève, pour des hauteurs de 30 à 100 m, le GSD, le nombre de photos, la durée de vol et l'intervalle. Quelle hauteur minimise le nombre de photos en respectant le GSD imposé ? Qu'obtient-on en volant à 30 m ? Quelle est alors la précision en altitude, et comment se compare-t-elle à celle de la hauteur choisie ?",
    steps: [
      step("Choisis la cité de 300 × 200 m", "Réglage « Site ».", ["site", 2], ["site", 2, 2]),
      step("Règle le recouvrement longitudinal à 70 %", "Réglage « Recouvrement longitudinal ».", ["ovL", 70], ["ovL", 70, 70]),
      step("Relève GSD, photos, durée et intervalle pour 30, 50, 70, 75 et 100 m", "Réglage « Hauteur de vol »."),
      step("Cherche la hauteur maximale qui garde un GSD d'au plus 2 cm", "Au-dessus, le critère n'est plus rempli.", ["H", H_2CM], ["H", H_2CM, H_2CM]),
      step("Compare avec un vol à 30 m : photos, durée, intervalle et σZ", "Quelles contraintes sont violées ?"),
    ],
    criteres: ["Tableau de relevés", "Hauteur optimale trouvée", "Contraintes vérifiées", "Compromis résolution / coût discuté"],
    solution: { site: 2, ovL: 70, H: H_2CM },
    corrige: () => {
      const q = (H: number) => plan(PH({ site: 2, H, ovL: 70 }));
      const best = q(H_2CM), haut = q(H_2CM + 5), bas = q(30);
      return [
        ...[30, 50, 70, 75, 100].map((H) => ({ label: `H = ${H} m`, value: `GSD ${f(q(H).gsd * 100, 2)} cm ; ${q(H).photos} photos ; ${f(q(H).duree / 60, 1)} min ; intervalle ${f(q(H).intervalle, 2)} s ; σZ ${f(q(H).sigmaZ * 100, 1)} cm` })),
        { label: "Hauteur retenue", value: `${H_2CM} m : GSD ${f(best.gsd * 100, 2)} cm ≤ 2 cm, ${best.photos} photos, ${f(best.duree / 60, 1)} min, intervalle ${f(best.intervalle, 2)} s : toutes les contraintes sont respectées` },
        { label: "Cinq mètres plus haut", value: `à ${H_2CM + 5} m le GSD vaut ${f(haut.gsd * 100, 2)} cm : le critère de 2 cm est dépassé de peu, mais dépassé` },
        { label: "Vol à 30 m", value: `${bas.photos} photos en ${f(bas.duree / 60, 1)} min, intervalle ${f(bas.intervalle, 2)} s ${bas.intervalleOk ? "" : "(inférieur à 2 s : impossible)"} ; σZ ${f(bas.sigmaZ * 100, 1)} cm contre ${f(best.sigmaZ * 100, 1)} cm` },
        { label: "Compromis", value: "voler plus bas améliore à la fois la résolution et la précision en altitude, mais multiplie les photos, le temps de traitement et peut dépasser les limites du drone. Le bon plan est le plus haut qui respecte la résolution imposée." },
      ];
    },
  },
  {
    id: "phot-04-erreur-et-points-de-controle",
    lab: ARC, niveau: "L3", duree: 50, equipment: "photogrammetrie",
    titre: "Vérifier la précision annoncée avec des points de contrôle",
    objectifs: ["Distinguer précision théorique et erreur observée", "Estimer une erreur quadratique moyenne", "Voir l'effet de l'erreur de pointé"],
    enonce: "En pratique, on vérifie la précision d'un levé avec des points de contrôle mesurés au sol. L'instrument simule 100 points de contrôle et donne l'erreur quadratique moyenne en altitude. À 60 m de hauteur avec une erreur de pointé de 1,5 pixel, relève cette erreur pour dix graines différentes et compare-la à la précision théorique σZ. Quelle est la valeur moyenne des dix erreurs, et de combien varie-t-elle d'une graine à l'autre ? Que change-t-on à σZ en doublant l'erreur de pointé ? Peut-on conclure qu'une valeur observée très différente de σZ révèle un problème ?",
    steps: [
      step("Règle l'erreur de pointé à 1,5 pixel", "Réglage « Erreur de pointé ».", ["sigma", 1.5], ["sigma", 1.5, 1.5]),
      step("Relève σZ théorique", "Ligne « Précision en altitude σZ »."),
      step("Relève l'erreur sur les 100 points de contrôle pour les graines 1 à 10", "Réglage « Graine du hasard »."),
      step("Calcule leur moyenne et leur dispersion", "Compare à σZ."),
      step("Double l'erreur de pointé et vérifie la proportionnalité", "σZ est proportionnelle à l'erreur de pointé."),
    ],
    criteres: ["Dix valeurs relevées", "Moyenne et dispersion calculées", "Comparaison à σZ", "Proportionnalité vérifiée"],
    solution: { sigma: 1.5 },
    corrige: () => {
      const rm = Array.from({ length: 10 }, (_, i) => plan(PH({ sigma: 1.5, graine: i + 1 })).rmse * 100);
      const m = rm.reduce((a, b) => a + b, 0) / 10, sd = Math.sqrt(rm.reduce((a, b) => a + (b - m) ** 2, 0) / 9);
      const p = plan(PH({ sigma: 1.5 })), p2 = plan(PH({ sigma: 3 }));
      return [
        { label: "σZ théorique", value: `${f(p.sigmaZ * 100, 2)} cm (σ = 1,5 pixel)` },
        { label: "Erreurs observées (cm), graines 1 à 10", value: rm.map((x) => f(x, 2)).join(" ; ") },
        { label: "Moyenne et dispersion", value: `${f(m, 2)} cm ± ${f(sd, 2)} (écart-type entre graines) : ${f(m / (p.sigmaZ * 100), 3)} fois σZ` },
        { label: "Erreur de pointé doublée", value: `σZ passe de ${f(p.sigmaZ * 100, 2)} à ${f(p2.sigmaZ * 100, 2)} cm : rapport ${f(p2.sigmaZ / p.sigmaZ, 2)}` },
        { label: "Conclusion", value: "avec 100 points, l'erreur observée fluctue d'environ ±7 % autour de σZ ; un écart de quelques pour cent est normal. Un écart de 50 % ou plus signale un problème réel (mauvaise calibration, relief, points d'appui mal placés) que ce modèle idéal ne représente pas." },
      ];
    },
  },
  {
    id: "pot-01-diametre-du-bord",
    lab: ARC, niveau: "L1", duree: 35, equipment: "tesson-poterie",
    titre: "Retrouver le diamètre d'un vase à partir d'un tesson de bord",
    objectifs: ["Calculer le rayon d'un arc de cercle à partir de sa corde et de sa flèche", "Appliquer D = c²/(4s) + s", "Comparer l'estimation à la valeur réelle"],
    enonce: "Un tesson de bord conserve 30 % de l'ouverture d'une jarre. En posant le tesson sur une feuille, on mesure la corde c de l'arc (distance entre ses deux extrémités) et sa flèche s (distance de la corde au sommet de l'arc). Montre que le rayon vaut R = c²/(8s) + s/2, donc le diamètre D = c²/(4s) + s. Relève c et s dans l'instrument avec une précision de 0,5 mm, calcule D à la main, et compare avec l'estimation de l'appareil et avec le diamètre réel. Quelle est l'erreur ?",
    steps: [
      step("Règle la part du bord conservée à 30 %", "Réglage « Part du bord conservée ».", ["frac", 30], ["frac", 30, 30]),
      step("Règle la précision de mesure à 0,5 mm", "Réglage « Précision de chaque mesure ».", ["sigma", 0.5], ["sigma", 0.5, 0.5]),
      step("Relève la corde et la flèche mesurées", "Ligne « Mesures moyennées »."),
      step("Calcule D = c²/(4s) + s à la main", "Utilise les valeurs en centimètres."),
      step("Compare à l'estimation de l'instrument et au diamètre réel", "Lignes « Diamètre estimé » et « Écart au diamètre réel »."),
    ],
    criteres: ["Formule du rayon établie", "Corde et flèche relevées", "D calculé à la main", "Écart au diamètre réel commenté"],
    solution: { frac: 30, sigma: 0.5 },
    corrige: () => {
      const r = reconstituer(PO({ frac: 30, sigma: 0.5 }));
      return [
        { label: "Formule", value: "dans le triangle formé par le centre, le milieu de la corde et une extrémité : R² = (c/2)² + (R − s)², d'où R = c²/(8s) + s/2 et D = c²/(4s) + s" },
        { label: "Mesures", value: `c = ${f(r.cordeMes, 3)} cm, s = ${f(r.flecheMes, 3)} cm (valeurs vraies : ${f(r.corde, 3)} et ${f(r.fleche, 3)})` },
        { label: "Calcul à la main", value: `D = ${f(r.cordeMes, 3)}² / (4 × ${f(r.flecheMes, 3)}) + ${f(r.flecheMes, 3)} = ${f(r.Dest, 2)} cm` },
        { label: "Erreur", value: `${f(r.erreur, 2)} cm pour un diamètre réel de 20 cm, soit ${f((r.erreur / 20) * 100, 1)} % ; l'incertitude-type calculée vaut ${f(r.uD, 2)} cm : l'erreur est de l'ordre de l'incertitude` },
      ];
    },
  },
  {
    id: "pot-02-part-conservee",
    lab: ARC, niveau: "L2", duree: 40, equipment: "tesson-poterie",
    titre: "Plus le tesson est petit, moins on peut croire le diamètre",
    objectifs: ["Mesurer l'effet de la taille du tesson sur l'incertitude", "Retrouver la loi d'échelle de l'incertitude", "Fixer un seuil d'exploitabilité"],
    enonce: "Pour une jarre de 20 cm d'ouverture mesurée avec une précision de 1 mm, relève l'incertitude sur le diamètre pour des tessons conservant 5 %, 10 %, 20 %, 30 % et 50 % du bord. Exprime-la en pourcentage du diamètre. De quel facteur diminue-t-elle quand la part conservée double ? Pourquoi la flèche d'un petit arc est-elle si difficile à mesurer ? À partir de quelle part conservée l'incertitude passe-t-elle sous 5 % ? Que faire d'un tout petit tesson ?",
    steps: [
      step("Règle 5 % du bord conservé et relève l'incertitude et le diamètre estimé", "Réglage « Part du bord conservée ».", ["frac", 5], ["frac", 5, 5]),
      step("Relève l'incertitude relative pour 10, 20, 30 et 50 %", "Ligne « Diamètre estimé »."),
      step("Calcule le rapport entre l'incertitude relative à 5 % et à 10 %", "Doubler l'arc divise l'incertitude par environ 4."),
      step("Compare la flèche vraie à la précision de mesure pour 5 %", "Ligne « Arc du tesson » ; 1 mm = 0,1 cm."),
      step("Détermine la part minimale pour moins de 5 % d'incertitude", "Compare aux valeurs relevées."),
    ],
    criteres: ["Tableau de relevés", "Loi d'échelle trouvée", "Explication par la flèche", "Seuil d'exploitabilité"],
    solution: { frac: 5 },
    corrige: () => {
      const u = (fr: number) => (reconstituer(PO({ frac: fr })).uD / 20) * 100;
      const p5 = reconstituer(PO({ frac: 5 })), seuil = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50].find((x) => u(x) < 5)!;
      return [
        ...[5, 10, 20, 30, 50].map((fr) => ({ label: `${fr} % du bord`, value: `u(D) = ${f(reconstituer(PO({ frac: fr })).uD, 2)} cm, soit ${f(u(fr), 1)} % du diamètre` })),
        { label: "Facteur par doublement", value: `de 5 % à 10 % : l'incertitude relative est divisée par ${f(u(5) / u(10), 1)} ; de 10 % à 20 % : par ${f(u(10) / u(20), 1)} (environ 4 : elle varie comme 1/θ²)` },
        { label: "Explication", value: `pour 5 % du bord, la flèche vraie vaut ${f(p5.fleche, 3)} cm, soit ${f(p5.fleche * 10, 1)} mm : du même ordre que l'erreur de mesure de 1 mm. L'erreur relative sur s est grande, et D = c²/(4s) est inversement proportionnel à s.` },
        { label: "Seuil", value: `l'incertitude passe sous 5 % à partir de ${seuil} % du bord conservé` },
        { label: "Que faire", value: "d'un tout petit tesson, on ne tire qu'une indication très grossière du diamètre ; on s'appuie sur d'autres tessons du même vase, sur la forme du profil, ou on l'exclut du calcul." },
      ];
    },
  },
  {
    id: "pot-03-moyenner-les-mesures",
    lab: ARC, niveau: "L2", duree: 40, equipment: "tesson-poterie",
    titre: "Répéter les mesures : le gain en 1/√n",
    objectifs: ["Vérifier que l'incertitude décroît en 1/√n", "Comparer l'erreur observée à l'incertitude annoncée", "Décider du nombre de mesures utile"],
    enonce: "Un tesson conserve 20 % du bord d'une jarre de 20 cm. On mesure la corde et la flèche plusieurs fois et on moyenne. Relève l'incertitude sur le diamètre pour 1, 4 et 16 mesures : par quel facteur est-elle divisée quand le nombre de mesures est multiplié par quatre ? Pour 1 mesure puis pour 16, compare l'erreur observée à l'incertitude annoncée sur soixante graines différentes : l'incertitude annoncée est-elle réaliste ? Combien de mesures faut-il pour tomber sous 1 % ?",
    steps: [
      step("Relève l'incertitude pour une mesure", "Ligne « Diamètre estimé »."),
      step("Passe à 16 mesures moyennées et relève-la", "Réglage « Nombre de mesures moyennées ».", ["n", 16], ["n", 16, 16]),
      step("Calcule le facteur de réduction pour 4 fois plus de mesures", "Doit valoir environ 2."),
      step("Compare l'erreur observée à l'incertitude pour quelques graines", "Réglage « Graine du hasard »."),
      step("Cherche le nombre de mesures qui donne moins de 1 % d'incertitude", "u(D)/D < 1 %."),
    ],
    criteres: ["Incertitudes relevées pour 1, 4 et 16 mesures", "Facteur 1/√n constaté", "Réalisme de l'incertitude évalué", "Nombre de mesures utile trouvé"],
    solution: { n: 16 },
    corrige: () => {
      const u = (n: number) => reconstituer(PO({ n })).uD;
      const nMin = Array.from({ length: 20 }, (_, i) => i + 1).find((n) => u(n) / 20 < 0.01);
      return [
        ...[1, 4, 16].map((n) => ({ label: `${n} mesure${n > 1 ? "s" : ""}`, value: `u(D) = ${f(u(n), 3)} cm (${f((u(n) / 20) * 100, 2)} %)` })),
        { label: "Facteur", value: `de 1 à 4 mesures : divisé par ${f(u(1) / u(4), 2)} ; de 4 à 16 : par ${f(u(4) / u(16), 2)} (= √4 = 2)` },
        { label: "Réalisme (60 graines)", value: `l'écart quadratique moyen de l'erreur à l'incertitude annoncée vaut ${f(rmsRatio({ n: 1 }), 2)} pour une mesure et ${f(rmsRatio({ n: 16 }), 2)} pour 16 : l'incertitude annoncée est du bon ordre de grandeur` },
        { label: "Moins de 1 %", value: nMin ? `à partir de ${nMin} mesures` : "pas atteint avec 20 mesures" },
        { label: "Limite", value: "moyenner réduit le hasard, pas un défaut systématique (tesson déformé par le séchage, bord mal repéré) : la précision réelle ne peut pas descendre indéfiniment." },
      ];
    },
  },
  {
    id: "pot-04-capacite-du-vase",
    lab: ARC, niveau: "L3", duree: 55, equipment: "tesson-poterie",
    titre: "De l'arc du tesson à la capacité du vase",
    objectifs: ["Reconstituer hauteur et capacité d'un vase à partir de son diamètre", "Propager l'incertitude du diamètre sur le volume", "Comparer les formes types"],
    enonce: "À diamètre d'ouverture égal (20 cm, paroi de 0,8 cm), compare la capacité d'un bol, d'une jatte, d'une jarre et d'une cruche : combien de fois la cruche contient-elle plus que la jarre ? Pour une cruche dont on a un tesson de 30 % du bord mesuré à 0,5 mm près, avec 4 mesures moyennées, donne la capacité estimée et son incertitude. Vérifie que l'incertitude relative sur le volume est environ trois fois celle sur le diamètre. Quelle conclusion tires-tu pour interpréter un volume reconstitué à partir d'un tesson ?",
    steps: [
      step("Relève la capacité des quatre formes à 20 cm d'ouverture", "Réglage « Forme du vase »."),
      step("Choisis la cruche", "Réglage « Forme du vase ».", ["forme", 3], ["forme", 3, 3]),
      step("Règle 30 % du bord, 0,5 mm de précision et 4 mesures", "Trois réglages.", ["frac", 30], ["frac", 30, 30]),
      step("Relève le diamètre estimé et son incertitude", "Lignes « Diamètre estimé » et « Capacité estimée »."),
      step("Compare l'incertitude relative du volume à celle du diamètre", "Rapport attendu : 3 (V varie comme D³)."),
    ],
    criteres: ["Capacités des quatre formes", "Capacité et incertitude de la cruche", "Rapport 3 constaté", "Conclusion sur l'interprétation d'un volume"],
    solution: { forme: 3, frac: 30, sigma: 0.5, n: 4 },
    corrige: () => {
      const r = reconstituer(PO({ forme: 3, frac: 30, sigma: 0.5, n: 4 }));
      const V = (fm: number) => capacite(fm, 20, 0.8);
      return [
        ...FORMES.map((fm, i) => ({ label: fm.nom, value: `capacité ${f(V(i), 2)} L à 20 cm d'ouverture (hauteur ${f(fm.prof[fm.prof.length - 1][1] * 20, 0)} cm)` })),
        { label: "Cruche et jarre", value: `la cruche contient ${f(V(3) / V(2), 2)} fois plus que la jarre : sa panse est bien plus large que son ouverture` },
        { label: "Cruche reconstituée", value: `D = ${f(r.Dest, 2)} ± ${f(r.uD, 2)} cm ; hauteur ${f(r.hauteurEst, 1)} cm ; capacité ${f(r.capaciteEst, 2)} ± ${f(r.uV, 2)} L (vraie : ${f(r.capaciteVraie, 2)} L)` },
        { label: "Rapport des incertitudes relatives", value: `${f(r.uV / r.capaciteVraie, 4)} / ${f(r.uD / 20, 4)} = ${f(r.uV / r.capaciteVraie / (r.uD / 20), 2)} : le volume varie comme D³, l'incertitude relative est triplée` },
        { label: "Conclusion", value: "le volume reconstitué cumule l'incertitude du diamètre (multipliée par trois) et l'hypothèse sur la forme du vase, que le tesson du bord ne prouve pas. On donne un ordre de grandeur de la capacité (par exemple « environ 25 litres »), pas une valeur précise au décilitre." },
      ];
    },
  },
];
