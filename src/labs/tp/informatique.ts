import { MACHINES, nbUns, texte, tout } from "../sim/turing";
import { step, type Attendu, type TP } from "./types";

const INF = "informatique";
const M = (id: string) => MACHINES.find((m) => m.id === id)!;
const idx = (id: string) => MACHINES.findIndex((m) => m.id === id);
const run = (id: string, e: number) => tout(M(id), e);
const rows = (id: string, uns = true): Attendu[] => M(id).entrees.map((en, i) => {
  const e = run(id, i);
  const verdict = e.etat === "REJ" ? "rejetée" : e.etat === "ACC" ? "acceptée" : "arrêt";
  return { label: `Entrée n°${i + 1} (${en.label})`, value: `${verdict} après ${e.pas} pas ; ruban final ${e.ruban.size ? texte(e) : "vide"}${uns ? ` (${nbUns(e)} fois le symbole 1)` : ""}` };
});

export const INFORMATIQUE: TP[] = [
  {
    id: "tur-01-incrementer-binaire",
    lab: INF, niveau: "L1", duree: 40, equipment: "machine-turing",
    titre: "Une machine de Turing qui ajoute 1 à un nombre binaire",
    objectifs: ["Lire une table de transitions", "Suivre l'exécution d'une machine pas à pas", "Relier le nombre de pas à la taille de l'entrée"],
    enonce: "La machine « Ajouter 1 à un nombre binaire » reçoit un nombre écrit en binaire, la tête sur son premier chiffre. Dans l'état D, elle se déplace vers la droite jusqu'à la fin du nombre ; dans l'état R, elle remonte en propageant la retenue. Fais avancer l'exécution pas à pas sur l'entrée n°1 (1011), note l'état et la position de la tête à chaque pas, puis le résultat. Recommence avec les entrées n°2 (111), n°3 (10011) et n°4 (1111111) et relève le nombre de pas. Quelle relation lie le nombre de pas à la longueur n du nombre et au nombre t de 1 qui terminent le nombre ?",
    steps: [
      step("Avance pas à pas sur l'entrée n°1 et note l'état à chaque pas", "Réglage « Pas exécutés » : un pas à la fois."),
      step("Fais avancer jusqu'à l'arrêt et relève le ruban final", "Ligne « Statut » : arrêtée après N pas.", ["pas", tout(M("inc"), 0).pas], ["pas", tout(M("inc"), 0).pas, 250]),
      step("Relève le nombre de pas total pour les entrées n°2, n°3 et n°4", "Réglage « Entrée » ; avance jusqu'à l'arrêt."),
      step("Remplis un tableau : longueur n, nombre t de 1 finaux, nombre de pas", "n = nombre de chiffres ; t = chiffres 1 consécutifs à droite du nombre."),
      step("Déduis la relation entre le nombre de pas, n et t", "Un pas par case parcourue vers la droite, un demi-tour, puis un pas par 1 propagé."),
    ],
    criteres: ["États notés pas à pas", "Résultat correct", "Quatre entrées exécutées", "Relation pas = f(n, t) établie"],
    solution: { pas: tout(M("inc"), 0).pas },
    corrige: () => rows("inc").concat([{ label: "Relation", value: "nombre de pas = n + t + 2 : n pas pour atteindre la fin, 1 pas de demi-tour, t pas pour propager la retenue sur les 1 finaux, 1 pas pour écrire le 1 (ou le 0 devenu 1) qui termine. Le nombre de pas est proportionnel à la longueur du nombre : l'algorithme est linéaire." }]),
  },
  {
    id: "tur-02-palindromes",
    lab: INF, niveau: "L2", duree: 50, equipment: "machine-turing",
    titre: "Reconnaître un palindrome : un coût quadratique",
    objectifs: ["Comprendre l'algorithme « effacer première et dernière lettre »", "Mesurer le nombre de pas pour des mots de longueurs différentes", "Constater une croissance plus rapide que linéaire"],
    enonce: "La machine « Reconnaître un palindrome » efface la première lettre, parcourt le mot jusqu'à la dernière, la compare, l'efface, puis revient au début et recommence. Elle s'arrête dans l'état ACC si le mot est un palindrome et dans l'état REJ sinon. Exécute-la sur les quatre entrées proposées (abba, abab, aabbaa, abaaaaba) et relève, pour chacune, le verdict et le nombre de pas. Compare le nombre de pas pour les palindromes de 4, 6 et 8 lettres : de combien est-il multiplié quand la longueur double ? Pourquoi la machine fait-elle autant d'allers-retours ?",
    steps: [
      step("Choisis la machine « Reconnaître un palindrome »", "Réglage « Machine ».", ["prog", idx("pal")], ["prog", idx("pal"), idx("pal")]),
      step("Exécute l'entrée n°1 (abba) jusqu'à l'arrêt : verdict et nombre de pas", "Réglages « Entrée » et « Pas exécutés »."),
      step("Fais de même pour les entrées n°2, n°3 et n°4", "Ligne « Statut »."),
      step("Compare les nombres de pas des palindromes de 4, 6 et 8 lettres", "Rapport entre 8 lettres et 4 lettres."),
      step("Conclus sur la croissance du nombre de pas avec la longueur", "Linéaire : le rapport vaudrait 2 ; quadratique : 4."),
    ],
    criteres: ["Verdicts corrects", "Nombres de pas relevés", "Rapport calculé", "Croissance quadratique expliquée"],
    solution: { prog: idx("pal") },
    corrige: () => {
      const p4 = run("pal", 0).pas, p6 = run("pal", 2).pas, p8 = run("pal", 3).pas;
      return rows("pal", false).concat([
        { label: "Rapports", value: `pas(6 lettres) / pas(4 lettres) = ${(p6 / p4).toFixed(2).replace(".", ",")} ; pas(8 lettres) / pas(4 lettres) = ${(p8 / p4).toFixed(2).replace(".", ",")}` },
        { label: "Conclusion", value: `quand la longueur double (4 → 8 lettres), le nombre de pas est multiplié par ${(p8 / p4).toFixed(1).replace(".", ",")} : 2 pour une croissance linéaire, 4 pour une croissance en n². Chaque comparaison de deux lettres exige un aller-retour sur tout le mot restant, et il y a environ n/2 comparaisons : le nombre de pas est de l'ordre de n². On sait qu'une machine à un seul ruban ne peut pas faire mieux pour les palindromes, alors qu'un ordinateur à accès direct les reconnaît en n/2 comparaisons.` },
      ]);
    },
  },
  {
    id: "tur-03-addition-unaire",
    lab: INF, niveau: "L1", duree: 30, equipment: "machine-turing",
    titre: "Additionner en unaire sur un ruban",
    objectifs: ["Lire un programme de trois états", "Prévoir le résultat d'une exécution avant de la lancer", "Établir une formule du nombre de pas"],
    enonce: "En notation unaire, un nombre n s'écrit avec n bâtons « 1 ». La machine « Additionner deux nombres en unaire » reçoit a bâtons, un signe +, puis b bâtons, et laisse a + b bâtons sur le ruban. Lis sa table de transitions et prévois, sans l'exécuter, le ruban final et le nombre de pas pour 111+11. Vérifie ensuite sur l'appareil pour les quatre entrées. Quelle formule donne le nombre de pas en fonction de a et b ? Que fait la machine du signe + ?",
    steps: [
      step("Choisis la machine d'addition unaire", "Réglage « Machine ».", ["prog", idx("add")], ["prog", idx("add"), idx("add")]),
      step("Prévois le résultat et le nombre de pas pour 111+11", "Lis la table affichée à l'écran."),
      step("Exécute les quatre entrées jusqu'à l'arrêt", "Réglages « Entrée » et « Pas exécutés »."),
      step("Remplis un tableau : a, b, résultat, nombre de pas", "Entrées n°1 à n°4."),
      step("Déduis la formule du nombre de pas", "Compare avec a + b + 3."),
    ],
    criteres: ["Prévision écrite avant l'exécution", "Quatre entrées exécutées", "Formule du nombre de pas", "Rôle du signe + expliqué"],
    solution: { prog: idx("add") },
    corrige: () => rows("add").concat([{ label: "Formule", value: "nombre de pas = a + b + 3 : a pas sur les bâtons de gauche, 1 pas pour transformer le + en bâton, b pas sur les bâtons de droite, 1 pas de demi-tour et 1 pas pour effacer le dernier bâton (il y en a un de trop : le + a été remplacé par un bâton)." }]),
  },
  {
    id: "tur-04-castors-affaires",
    lab: INF, niveau: "L3", duree: 50, equipment: "machine-turing",
    titre: "Les castors affairés : jusqu'où va une machine de quelques états ?",
    objectifs: ["Exécuter une machine à ruban vide jusqu'à son arrêt", "Compter les 1 écrits et les pas effectués", "Réfléchir aux limites du calcul"],
    enonce: "Un « castor affairé » à n états est une machine à deux symboles (blanc et 1) qui part d'un ruban vide et s'arrête après avoir écrit le plus possible de 1. Exécute le castor à 3 états puis celui à 4 états jusqu'à leur arrêt : relève le nombre de 1 écrits et le nombre de pas. Le résultat croît-il de façon régulière avec le nombre d'états ? Pourquoi ne peut-on pas, en général, savoir à l'avance si une machine s'arrêtera ? Que penses-tu de la valeur du castor à 5 états ?",
    steps: [
      step("Choisis le castor affairé à 3 états et exécute-le jusqu'à l'arrêt", "Réglages « Machine » et « Pas exécutés » (au moins 14).", ["prog", idx("bb3")], ["prog", idx("bb3"), idx("bb3")]),
      step("Relève le nombre de 1 sur le ruban et le nombre de pas", "Lignes « Nombre de 1 » et « Statut ».", ["pas", 20], ["pas", tout(M("bb3"), 0).pas, 250]),
      step("Passe au castor à 4 états et avance jusqu'à l'arrêt", "Il faut un nombre de pas bien plus grand.", ["prog", idx("bb4")]),
      step("Relève le nombre de 1 et le nombre de pas", "Même lignes."),
      step("Compare les deux machines et discute l'arrêt d'une machine quelconque", "Que se passerait-il si une machine ne s'arrêtait jamais ?"),
    ],
    criteres: ["Deux machines exécutées", "Nombres de 1 et de pas relevés", "Croissance discutée", "Problème de l'arrêt évoqué"],
    solution: { prog: idx("bb3"), pas: 20 },
    corrige: () => {
      const a = run("bb3", 0), b = run("bb4", 0);
      return [
        { label: "Castor à 3 états", value: `arrêt après ${a.pas} pas avec ${nbUns(a)} fois le symbole 1 sur le ruban` },
        { label: "Castor à 4 états", value: `arrêt après ${b.pas} pas avec ${nbUns(b)} fois le symbole 1 sur le ruban` },
        { label: "Croissance", value: `d'un état de plus, le nombre de pas passe de ${a.pas} à ${b.pas} (facteur ${(b.pas / a.pas).toFixed(1).replace(".", ",")}) et le nombre de 1 de ${nbUns(a)} à ${nbUns(b)}` },
        { label: "Castor à 5 états (valeurs publiées)", value: "le record est de 4 098 uns en 47 176 870 pas, démontré en 2024 par un effort collaboratif vérifié par ordinateur ; dès 6 états on connaît des machines qui s'arrêtent après plus de pas que le nombre d'atomes de l'univers observable. Cette fonction dépasse toute fonction calculable : on ne peut pas décider, en général, si une machine s'arrêtera (problème de l'arrêt, Turing 1936)." },
      ];
    },
  },
];
