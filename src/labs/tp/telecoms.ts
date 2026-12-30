import { CODES, VOLUMES, berTheorique, binaire, demo, pCanal, simuler } from "../sim/codage";
import { step, type Attendu, type TP } from "./types";

const TEL = "telecoms";
const fx = (x: number, d = 1) => x.toFixed(d).replace(".", ",");
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const sci = (x: number) => {
  const [m, e] = x.toExponential(2).split("e");
  const n = parseInt(e, 10);
  return `${m.replace(".", ",")} × 10${n < 0 ? "⁻" : ""}${String(Math.abs(n)).split("").map((c) => SUP[c]).join("")}`;
};
const VOL = 3; // 1 000 000 bits
/** Eb/N0 (dB) auquel la liaison sans codage atteint le taux d'erreur `ber`. */
const ebPourBer = (ber: number) => { let lo = 0, hi = 20; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (berTheorique(CODES[0], m) > ber) lo = m; else hi = m; } return (lo + hi) / 2; };
const mesure = (c: number, eb: number, graine = 1) => { const r = simuler(CODES[c], eb, VOLUMES[VOL], graine); return { r, ber: r.erreursInfo / r.bitsInfo }; };

export const TELECOMS: TP[] = [
  {
    id: "code-01-ber-sans-codage",
    lab: TEL, niveau: "L2", duree: 50, equipment: "codage-canal",
    titre: "Taux d'erreur binaire d'une liaison BPSK sans codage",
    objectifs: ["Mesurer un taux d'erreur par comptage d'erreurs", "Tracer BER en fonction de Eb/N0 en échelle logarithmique", "Comparer à la formule Q(√(2·Eb/N0))"],
    enonce: "Une liaison BPSK transmet des bits sur un canal à bruit gaussien, sans code correcteur. Pour Eb/N0 = 0, 2, 4, 6 et 8 dB, relève le nombre d'erreurs sur 1 000 000 de bits et calcule le taux d'erreur binaire. Trace-le en échelle logarithmique en fonction de Eb/N0. Compare à la valeur théorique Q(√(2·Eb/N0)) (Eb/N0 en rapport, pas en dB). Combien de bits faudrait-il émettre pour observer 100 erreurs à 10 dB ? Pourquoi 100 erreurs au moins ?",
    steps: [
      step("Choisis 1 000 000 de bits d'information", "Réglage « Bits d'information émis ».", ["vol", VOL], ["vol", VOL, VOL]),
      step("Eb/N0 = 0, 2 et 4 dB : relève les erreurs après décodage", "Réglage « Eb/N0 » ; mesure « Erreurs sur les bits d'information »."),
      step("Eb/N0 = 6 et 8 dB", "Même relevé."),
      step("Calcule le taux d'erreur de chaque point et trace-le en échelle logarithmique", "BER = erreurs / bits."),
      step("Compare à la théorie et estime le volume nécessaire à 10 dB", "Nombre de bits ≈ 100 / BER."),
    ],
    criteres: ["Cinq points mesurés", "Taux d'erreur calculés", "Courbe en échelle logarithmique", "Comparaison à Q(√(2Eb/N0))", "Volume nécessaire estimé"],
    solution: { vol: VOL },
    corrige: () => {
      const rows: Attendu[] = [0, 2, 4, 6, 8].map((eb) => {
        const m = mesure(0, eb);
        return { label: `Eb/N0 = ${eb} dB`, value: `${m.r.erreursInfo} erreurs sur 1 000 000 de bits : BER = ${sci(m.ber)} ; théorie ${sci(berTheorique(CODES[0], eb))}` };
      });
      const b10 = berTheorique(CODES[0], 10);
      rows.push({ label: "Volume pour 100 erreurs à 10 dB", value: `environ ${fx(100 / b10 / 1e6, 0)} millions de bits (BER théorique ${sci(b10)}) ; avec moins d'une centaine d'erreurs l'incertitude relative sur le taux dépasse 10 % (1/√N)` });
      return rows;
    },
  },
  {
    id: "code-02-repetition",
    lab: TEL, niveau: "L2", duree: 45, equipment: "codage-canal",
    titre: "Le code à répétition ×3 : une fausse bonne idée ?",
    objectifs: ["Mesurer les erreurs avant et après décodage", "Comprendre qu'un code coûte de l'énergie par symbole", "Comparer à énergie par bit d'information égale"],
    enonce: "Pour protéger chaque bit, on l'émet trois fois et le récepteur prend la valeur majoritaire. À Eb/N0 égal, chaque bit émis dispose alors d'un tiers de l'énergie. Pour Eb/N0 = 4, 6 et 8 dB, avec 1 000 000 de bits d'information, relève les erreurs sur le canal (avant décodage) et après décodage, pour la répétition ×3 puis sans codage. Calcule les taux. Le vote majoritaire compense-t-il la perte d'énergie ? Que vaudrait le rendement d'un code qui répéterait ×5 ?",
    steps: [
      step("Choisis 1 000 000 de bits d'information", "Réglage « Bits d'information émis ».", ["vol", VOL], ["vol", VOL, VOL]),
      step("Répétition ×3 : relève les erreurs du canal et après décodage à 4, 6 et 8 dB", "Réglages « Code » et « Eb/N0 ».", ["code", 1], ["code", 1, 1]),
      step("Sans codage : relève les erreurs aux mêmes valeurs", "Réglage « Code »."),
      step("Calcule les taux et la probabilité d'erreur du canal dans chaque cas", "Erreurs / bits transmis ; erreurs / bits d'information."),
      step("Conclus : la répétition est-elle avantageuse ?", "Compare les taux après décodage à Eb/N0 égal."),
    ],
    criteres: ["Mesures avant et après décodage", "Comparaison à Eb/N0 égal", "Rôle du rendement expliqué", "Conclusion justifiée"],
    solution: { vol: VOL, code: 1 },
    corrige: () => {
      const rows: Attendu[] = [];
      for (const eb of [4, 6, 8]) {
        const a = mesure(1, eb), b = mesure(0, eb);
        rows.push({ label: `Eb/N0 = ${eb} dB`, value: `répétition ×3 : canal ${fx((a.r.erreursCanal / a.r.bitsCanal) * 100, 2)} % (théorie ${fx(pCanal(CODES[1], eb) * 100, 2)} %), après décodage ${sci(a.ber)} ; sans codage : ${sci(b.ber)}` });
      }
      rows.push({ label: "Conclusion", value: "à énergie par bit d'information égale, la répétition ×3 donne un taux d'erreur plus élevé que l'absence de codage pour tout Eb/N0 de 0 à 10 dB : le canal devient bien plus mauvais (énergie divisée par 3) et le vote majoritaire ne rattrape pas cette perte. Les codes à répétition ne sont utiles qu'avec une énergie de symbole fixée (rendement 1/3 = trois fois plus de bande ou de temps) ; le rendement du ×5 serait 1/5." });
      return rows;
    },
  },
  {
    id: "code-03-hamming-et-gain",
    lab: TEL, niveau: "L3", duree: 60, equipment: "codage-canal",
    titre: "Code de Hamming (7,4) : à partir de quelle énergie est-il utile ?",
    objectifs: ["Mesurer le taux d'erreur après décodage de Hamming", "Repérer le point de croisement avec le sans-codage", "Évaluer le gain de codage"],
    enonce: "Le code de Hamming (7,4) corrige une erreur par bloc de 7 bits. Relève le taux d'erreur après décodage pour Eb/N0 = 2, 4, 7 et 8 dB (1 000 000 de bits d'information) et compare à celui d'une liaison sans codage. À basse énergie le code est moins bon, à haute énergie il est meilleur : situe le croisement. À 8 dB, de combien le taux d'erreur est-il divisé ? Quelle économie d'énergie cela représente-t-il pour un même taux d'erreur ?",
    steps: [
      step("Choisis 1 000 000 de bits et le code de Hamming (7,4)", "Réglages « Bits d'information émis » et « Code ».", ["code", 3], ["code", 3, 3]),
      step("Relève les erreurs après décodage à 2, 4, 7 et 8 dB", "Réglage « Eb/N0 »."),
      step("Relève les mêmes points sans codage", "Réglage « Code »."),
      step("Trace les deux courbes et situe le croisement", "Entre quelles valeurs de Eb/N0 l'ordre s'inverse-t-il ?"),
      step("Calcule le facteur de réduction à 8 dB et le gain de codage", "Compare à la courbe sans codage : quelle énergie donnerait le même taux ?"),
    ],
    criteres: ["Quatre points pour chaque configuration", "Croisement situé", "Facteur de réduction à 8 dB", "Gain de codage estimé"],
    solution: { vol: VOL, code: 3 },
    corrige: () => {
      const rows: Attendu[] = [2, 4, 7, 8].map((eb) => {
        const h = mesure(3, eb), u = mesure(0, eb);
        return { label: `Eb/N0 = ${eb} dB`, value: `Hamming ${sci(h.ber)} (${h.r.erreursInfo} erreurs) ; sans codage ${sci(u.ber)} (${u.r.erreursInfo} erreurs) ; ${h.ber < u.ber ? "le code améliore" : "le code dégrade"}` };
      });
      const h8 = mesure(3, 8), u8 = mesure(0, 8);
      rows.push(
        { label: "Croisement", value: "vers 6 dB (taux théoriques presque égaux) : en dessous le code dégrade (les erreurs du canal sont trop fréquentes pour que la correction d'une seule erreur par bloc suffise, et chaque symbole a moins d'énergie), au-dessus il améliore." },
        { label: "Réduction à 8 dB", value: `facteur ${fx(u8.ber / h8.ber, 1)} (théorie ${fx(berTheorique(CODES[0], 8) / berTheorique(CODES[3], 8), 1)})` },
        { label: "Gain de codage", value: `à 8 dB Hamming atteint ${sci(berTheorique(CODES[3], 8))} ; la liaison sans codage n'y parvient qu'à ${fx(ebPourBer(berTheorique(CODES[3], 8)), 2)} dB : gain de ${fx(ebPourBer(berTheorique(CODES[3], 8)) - 8, 2)} dB. À 10 dB le gain est de ${fx(ebPourBer(berTheorique(CODES[3], 10)) - 10, 2)} dB : un gain modeste, d'où l'usage de codes bien plus puissants dans les liaisons réelles.` },
      );
      return rows;
    },
  },
  {
    id: "code-04-syndrome-de-hamming",
    lab: TEL, niveau: "L2", duree: 40, equipment: "codage-canal",
    titre: "Hamming (7,4) à la main : le syndrome désigne l'erreur",
    objectifs: ["Construire un mot de code de Hamming (7,4)", "Lire le syndrome et corriger une erreur simple", "Constater l'échec avec deux erreurs"],
    enonce: "Le quartet 1011 est codé en un mot de 7 bits dont les bits de parité occupent les positions 1, 2 et 4. Relève le mot émis dans la démonstration, puis injecte une erreur en position 5 : relève le mot reçu et le syndrome. Que représente la valeur du syndrome ? Vérifie la correction. Injecte ensuite deux erreurs : que donne le syndrome, et le quartet décodé est-il juste ? Calcule à la main les bits de parité de 1011 (p1 = d3⊕d5⊕d7, p2 = d3⊕d6⊕d7, p4 = d5⊕d6⊕d7) et compare avec l'appareil.",
    steps: [
      step("Garde le quartet 11 (1011) et relève le mot émis", "Réglage « Quartet de la démonstration » ; ligne « Mot de code émis »."),
      step("Calcule à la main p1, p2 et p4 et compare", "d3, d5, d6, d7 sont les bits aux positions 3, 5, 6, 7."),
      step("Injecte une erreur en position 5 et relève mot reçu, syndrome, mot corrigé", "Réglage « Erreurs injectées ».", ["err", 5], ["err", 5, 5]),
      step("Interprète le syndrome", "Sa valeur donne la position du bit erroné."),
      step("Injecte deux erreurs (positions 2 et 6) et conclus", "Le décodeur corrige-t-il le bon bit ?", ["err", 8]),
    ],
    criteres: ["Bits de parité calculés à la main", "Syndrome interprété", "Correction vérifiée", "Échec avec deux erreurs expliqué"],
    solution: { err: 5 },
    corrige: () => {
      const un = demo(11, 5), deux = demo(11, 8);
      return [
        { label: "Mot émis pour 1011 (positions 1 à 7)", value: `${binaire(un.emis, 7)} ; p1 = 1⊕0⊕1 = 0, p2 = 1⊕1⊕1 = 1, p4 = 0⊕1⊕1 = 0` },
        { label: "Une erreur en position 5", value: `mot reçu ${binaire(un.recu, 7)}, syndrome ${un.syndrome} (la position de l'erreur), mot corrigé ${binaire(un.corrige, 7)}, quartet décodé ${binaire(un.decode, 4).split("").reverse().join("")} : ${un.juste ? "juste" : "faux"}` },
        { label: "Deux erreurs (positions 2 et 6)", value: `mot reçu ${binaire(deux.recu, 7)}, syndrome ${deux.syndrome} : le décodeur « corrige » la position ${deux.syndrome} qui n'est pas fautive, le mot corrigé ${binaire(deux.corrige, 7)} est un autre mot de code et le quartet décodé ${binaire(deux.decode, 4).split("").reverse().join("")} est ${deux.juste ? "juste" : "faux"}` },
        { label: "Conclusion", value: "Hamming (7,4) corrige toute erreur simple et ne détecte pas les erreurs doubles : le syndrome indique alors une mauvaise position et le décodage échoue sans avertissement." },
      ];
    },
  },
];
