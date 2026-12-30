import { simuler, theorie, type QSetup } from "../sim/queue";
import { mean, stdev } from "../sim/metrology";
import { nb, step, type TP } from "./types";

const RES = "reseaux";
const fx = (x: number, d = 1) => x.toFixed(d).replace(".", ",");
const S = (o: Partial<QSetup>): QSetup => ({ lam: 60, mu: 100, K: 0, T: 200, graine: 1, ...o });
const ms = (s: number) => `${fx(s * 1000, 1)} ms`;

export const RESEAUX: TP[] = [
  {
    id: "file-01-charge-et-delai",
    lab: RES, niveau: "L2", duree: 60, equipment: "file-attente",
    titre: "Délai et longueur de file en fonction de la charge d'un routeur",
    objectifs: ["Mesurer le nombre moyen de paquets et le temps de séjour d'une file M/M/1", "Comparer aux formules L = ρ/(1−ρ) et W = 1/(μ−λ)", "Constater l'explosion du délai quand la charge approche de 1"],
    enonce: "Un routeur évacue μ = 100 paquets par seconde, avec un tampon illimité. Fais varier le taux d'arrivée λ de 20 à 90 paquets par seconde et relève, pour chaque valeur, le nombre moyen de paquets dans le routeur et le temps de séjour moyen (durée simulée de 500 s). Calcule la charge ρ = λ/μ, compare les mesures aux formules L = ρ/(1−ρ) et W = 1/(μ−λ). Que se passe-t-il entre ρ = 0,8 et ρ = 0,9 ? Pourquoi un opérateur évite-t-il de faire fonctionner un lien à plus de 70 % ?",
    steps: [
      step("Règle la durée simulée à 500 s", "Réglage « Durée simulée ».", ["T", 500], ["T", 500, 500]),
      step("Relève L et le temps de séjour pour λ = 20, 40 et 60 paquets/s", "Onglet « Mesures » : lignes « Nombre moyen… » et « Temps de séjour moyen »."),
      step("Fais de même pour λ = 80 puis 90", "Réglage « Arrivées λ »."),
      step("Calcule ρ = λ/μ et les valeurs théoriques L et W pour chaque λ", "L = ρ/(1−ρ) ; W = 1/(μ−λ)."),
      step("Compare mesures et théorie, et explique la croissance du délai", "Écart relatif ; que devient W quand ρ tend vers 1 ?"),
    ],
    criteres: ["Cinq valeurs de λ mesurées", "Charge ρ calculée", "Formules théoriques appliquées", "Écarts discutés", "Explication de la saturation"],
    solution: { T: 500 },
    corrige: () => [20, 40, 60, 80, 90].map((lam) => {
      const m = simuler(S({ lam, T: 500 })), t = theorie(lam, 100, 0);
      return { label: `λ = ${lam} /s (ρ = ${fx(lam / 100, 1)})`, value: `mesuré L = ${nb(m.L, 3)}, W = ${ms(m.W)} ; théorie L = ${nb(t.L, 3)}, W = ${ms(t.W)}` };
    }).concat([{ label: "Conclusion", value: "L et W varient comme 1/(1−ρ) : de ρ = 0,8 à ρ = 0,9 le délai moyen double (de 50 ms à 100 ms), et à ρ = 0,9 il vaut dix fois le temps de service de 10 ms. Les mesures s'écartent d'autant plus de la théorie que la charge est forte : la file met longtemps à atteindre son régime permanent." }]),
  },
  {
    id: "file-02-loi-de-little",
    lab: RES, niveau: "L2", duree: 45, equipment: "file-attente",
    titre: "Vérifier la loi de Little",
    objectifs: ["Relier nombre moyen de paquets, débit et temps de séjour", "Distinguer le taux d'arrivée λ du débit réellement servi", "Vérifier la loi sur une file avec pertes"],
    enonce: "La loi de Little affirme que, en régime permanent, le nombre moyen de paquets dans le système vaut le débit d'entrée multiplié par le temps de séjour moyen : L = débit × W. Vérifie-la d'abord avec un tampon illimité (λ = 60 et μ = 100, durée 500 s), puis avec un tampon de 10 paquets et un taux d'arrivée de 120 paquets par seconde. Dans le second cas, quel débit faut-il prendre : λ ou le nombre de paquets servis par seconde ? Calcule l'écart si on se trompe.",
    steps: [
      step("Durée 500 s, tampon illimité, λ = 60 : relève L, W et le nombre de paquets servis", "Onglet « Mesures » ; débit = paquets servis / durée.", ["T", 500], ["T", 500, 500]),
      step("Calcule débit × W et compare à L", "Doit être très proche."),
      step("Passe au tampon de 10 paquets avec λ = 120 paquets/s", "Réglages « Tampon » et « Arrivées λ ».", ["K", 1], ["K", 1, 1]),
      step("Relève de nouveau L, W, paquets servis et perdus", "Même onglet."),
      step("Calcule L avec le débit servi puis avec λ, et conclus", "Seuls les paquets acceptés comptent dans la loi de Little."),
    ],
    criteres: ["Débit calculé à partir des paquets servis", "Loi vérifiée sans perte", "Loi vérifiée avec pertes", "Mauvais usage de λ expliqué"],
    solution: { T: 500, K: 1, lam: 120 },
    corrige: () => {
      const a = simuler(S({ lam: 60, T: 500 })), b = simuler(S({ lam: 120, K: 10, T: 500 }));
      const da = a.servis / 500, db = b.servis / 500;
      return [
        { label: "Tampon illimité, λ = 60 /s", value: `L = ${nb(a.L, 3)} ; débit servi = ${nb(da, 4)} /s ; W = ${ms(a.W)} ; débit × W = ${nb(da * a.W, 3)}` },
        { label: "Tampon de 10 paquets, λ = 120 /s", value: `L = ${nb(b.L, 3)} ; ${b.servis} paquets servis et ${b.perdus} perdus en 500 s ; débit servi = ${nb(db, 4)} /s ; W = ${ms(b.W)} ; débit servi × W = ${nb(db * b.W, 3)}` },
        { label: "Si on prend λ au lieu du débit servi", value: `λ × W = ${nb(120 * b.W, 3)}, soit ${fx((Math.abs(120 * b.W - b.L) / b.L) * 100, 0)} % d'écart avec L : la loi ne s'applique qu'aux paquets qui entrent réellement dans le routeur` },
      ];
    },
  },
  {
    id: "file-03-tampon-et-pertes",
    lab: RES, niveau: "L3", duree: 55, equipment: "file-attente",
    titre: "Taille du tampon : pertes contre délai",
    objectifs: ["Mesurer la proportion de paquets perdus selon la taille du tampon", "Comparer à la formule de la file M/M/1/K", "Comprendre le compromis entre pertes et délai"],
    enonce: "Un routeur reçoit λ = 90 paquets par seconde et en évacue μ = 100 (charge 0,9). Dans quatre configurations de tampon (5, 10, 20 et 50 paquets), mesure sur 500 s la proportion de paquets perdus et le temps de séjour moyen. Compare la perte à la formule P = (1−ρ)ρᴷ/(1−ρᴷ⁺¹), où K est le nombre maximal de paquets dans le routeur. Qu'obtient-on en agrandissant le tampon ? Pourquoi un tampon beaucoup trop grand est-il lui aussi un problème ?",
    steps: [
      step("Durée 500 s, λ = 90 paquets/s", "Réglages « Durée simulée » et « Arrivées λ ».", ["lam", 90], ["lam", 90, 90]),
      step("Tampon de 5 paquets : relève pertes et temps de séjour", "Réglage « Tampon ».", ["K", 0]),
      step("Tampons de 10, 20 puis 50 paquets", "Même relevé."),
      step("Calcule la perte théorique pour chaque tampon", "ρ = 0,9 ; K = 5, 10, 20, 50."),
      step("Conclus sur le compromis pertes / délai", "Comparer l'évolution des deux grandeurs."),
    ],
    criteres: ["Quatre tampons mesurés", "Perte théorique calculée", "Écart mesure / théorie commenté", "Compromis pertes / délai expliqué"],
    solution: { lam: 90 },
    corrige: () => [5, 10, 20, 50].map((K) => {
      const m = simuler(S({ lam: 90, K, T: 500 })), t = theorie(90, 100, K);
      return { label: `Tampon de ${K} paquets`, value: `perte mesurée ${fx((m.perdus / m.arrives) * 100, 2)} % (${m.perdus} sur ${m.arrives}), théorie ${fx(t.perte * 100, 2)} % ; séjour ${ms(m.W)} (théorie ${ms(t.W)})` };
    }).concat((() => {
      const t5 = theorie(90, 100, 5), t50 = theorie(90, 100, 50);
      return [{ label: "Conclusion", value: `agrandir le tampon fait chuter les pertes (de ${fx(t5.perte * 100, 1)} % pour 5 paquets à ${fx(t50.perte * 100, 2)} % pour 50) mais augmente le délai (de ${ms(t5.W)} à ${ms(t50.W)}, valeurs théoriques). Tant que ρ < 1 le délai se stabilise vers 1/(μ−λ) = 100 ms. Dès que la charge atteint ou dépasse 1, un grand tampon se remplit entièrement et chaque paquet attend K/μ (0,5 s pour 50 paquets à 100 /s) : c'est le « bufferbloat », néfaste aux applications interactives, alors que quelques pertes sont rattrapées par TCP.` }];
    })()),
  },
  {
    id: "file-04-fluctuations-de-mesure",
    lab: RES, niveau: "L3", duree: 60, equipment: "file-attente",
    titre: "Fluctuations d'une mesure de simulation : durée et graine",
    objectifs: ["Estimer la dispersion d'une mesure répétée avec des graines différentes", "Mettre en évidence l'effet de la durée d'observation", "Détecter le biais du démarrage à vide"],
    enonce: "Pour λ = 80 et μ = 100 (tampon illimité), la théorie donne L = 4 paquets en moyenne. Mesure L pour les graines 1 à 10, d'abord avec une durée de 20 s, puis de 500 s. Calcule pour chaque durée la moyenne et l'écart-type des dix valeurs. Que constates-tu sur la dispersion ? La moyenne des mesures courtes est-elle centrée sur la valeur théorique ? Pourquoi le démarrage à vide pose-t-il problème, et que peut-on faire ?",
    steps: [
      step("Règle λ = 80 paquets/s", "Réglage « Arrivées λ ».", ["lam", 80], ["lam", 80, 80]),
      step("Durée 20 s : relève L pour les graines 1 à 10", "Réglages « Durée simulée » et « Graine du hasard »."),
      step("Durée 500 s : relève L pour les mêmes graines", "Même procédure."),
      step("Calcule moyenne et écart-type pour chaque durée", "Écart-type des dix valeurs (n − 1)."),
      step("Compare à la valeur théorique L = 4 et conclus", "Dispersion et biais."),
    ],
    criteres: ["Dix graines par durée", "Moyennes et écarts-types calculés", "Dispersion comparée", "Biais de démarrage discuté"],
    solution: { lam: 80 },
    corrige: () => {
      const L = (T: number) => Array.from({ length: 10 }, (_, g) => simuler(S({ lam: 80, T, graine: g + 1 })).L);
      const c = L(20), l = L(500);
      const sem = stdev(c) / Math.sqrt(10), ecart = mean(c) - 4;
      const relax = (rho: number) => 1 / (100 * (1 - Math.sqrt(rho)) ** 2);
      return [
        { label: "Durée 20 s", value: `L = ${c.map((x) => fx(x, 2)).join(" ; ")}` },
        { label: "Durée 20 s : moyenne et écart-type", value: `${nb(mean(c), 3)} ± ${nb(stdev(c), 2)} (théorie 4)` },
        { label: "Durée 500 s", value: `L = ${l.map((x) => fx(x, 2)).join(" ; ")}` },
        { label: "Durée 500 s : moyenne et écart-type", value: `${nb(mean(l), 3)} ± ${nb(stdev(l), 2)} (théorie 4)` },
        { label: "Dispersion", value: `l'écart-type est ${fx(stdev(c) / stdev(l), 1)} fois plus faible avec 500 s qu'avec 20 s` },
        { label: "Moyenne des mesures courtes", value: `écart à la théorie ${fx(ecart, 2)} pour une incertitude de la moyenne de ${fx(sem, 2)} : ${Math.abs(ecart) < 2 * sem ? "compatible avec la théorie à deux écarts-types" : "écart significatif"}.` },
        { label: "Avec soixante graines (durée 20 s)", value: (() => { const v = Array.from({ length: 60 }, (_, g) => simuler(S({ lam: 80, T: 20, graine: g + 1 })).L); return `moyenne ${nb(mean(v), 3)} ± ${nb(stdev(v) / Math.sqrt(60), 2)} (incertitude de la moyenne), écart-type ${nb(stdev(v), 2)} : la loi de L à 20 s est asymétrique (beaucoup de valeurs un peu sous la moyenne, quelques-unes très élevées), si bien que dix graines ne suffisent pas pour conclure à un biais` ; })() },
        { label: "Démarrage à vide", value: `la file part vide, donc les premières secondes sous-estiment L. L'effet dure le temps de relaxation 1/(μ(1−√ρ)²) : ${fx(relax(0.8), 1)} s à ρ = 0,8 (faible devant 20 s), mais ${fx(relax(0.95), 0)} s à ρ = 0,95 (comparable à 20 s : biais important). Remèdes : durée longue, phase de chauffe écartée, plusieurs graines.` },
      ];
    },
  },
];
