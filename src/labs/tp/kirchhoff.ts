import { puissances, resoudre, superposition, thevenin, PUISSANCE_MAX_RESISTANCE, type Montage } from "../sim/kirchhoff";
import { step, type Attendu, type TP } from "./types";

const PH = "physique";
const f = (x: number, d = 2) => { const t = x.toFixed(d); return (/^-0(\.0*)?$/.test(t) ? t.slice(1) : t).replace(".", ","); };
const M: Montage = { E1: 12, E2: 6, R1: 100, R2: 220, R3: 330, mode: 0 };
const mA = (x: number) => `${f(x * 1000, 2)} mA`;

export const KIRCHHOFF: TP[] = [
  {
    id: "kir-01-noeuds-et-mailles",
    lab: PH, niveau: "L1", duree: 40, equipment: "circuit-kirchhoff",
    titre: "Kirchhoff : loi des nœuds et loi des mailles",
    objectifs: ["Appliquer la loi des nœuds et la loi des mailles à un circuit à deux sources", "Retrouver le sens réel d'un courant quand son signe est négatif", "Contrôler un résultat en vérifiant que les deux lois sont satisfaites"],
    enonce: "Le circuit comporte deux sources (E1 = 12 V, E2 = 6 V) et trois résistances (R1 = 100 Ω, R2 = 220 Ω, R3 = 330 Ω) ; R3 relie le nœud A à la masse. Relève le potentiel V_A et les trois courants I1, I2, I3 (I1 et I2 vont des sources vers A, I3 va de A vers la masse). Vérifie que I1 + I2 = I3. Écris la loi des mailles pour la maille de gauche (E1, R1, R3) puis pour celle de droite (E2, R2, R3) et vérifie qu'elles donnent zéro. Observe le signe de I2 : que signifie-t-il ? Mets ensuite E2 à 0 V : que devient I2, et pourquoi la source E2 n'est-elle plus « à l'arrêt » ?",
    steps: [
      step("Relève V_A et les courants I1, I2, I3 aux réglages de départ", "Lignes « Potentiel du nœud A » et « Courant I… »."),
      step("Vérifie la loi des nœuds au point A : I1 + I2 = I3", "Ligne « Loi des nœuds au point A »."),
      step("Vérifie la loi des mailles de gauche, puis celle de droite", "Les deux lignes « Loi des mailles… » doivent donner 0 V."),
      step("Explique le signe de I2 : dans quel sens le courant traverse-t-il réellement E2 ?", "V_A est-il plus grand ou plus petit que E2 ?"),
      step("Mets E2 à 0 V et relève I2", "Réglage « Source E2 ».", ["E2", 0], ["E2", 0, 0]),
    ],
    criteres: ["Courants et potentiel relevés", "Loi des nœuds vérifiée", "Les deux lois des mailles vérifiées", "Sens réel de I2 expliqué", "Cas E2 = 0 interprété"],
    solution: { E2: 0 },
    corrige: () => {
      const e = resoudre(M), z = resoudre({ ...M, E2: 0 });
      const rows: Attendu[] = [
        { label: "Potentiel du nœud A", value: `V_A = ${f(e.va, 3)} V` },
        { label: "Courants", value: `I1 = ${mA(e.i1)}, I2 = ${mA(e.i2)}, I3 = ${mA(e.i3)}` },
        { label: "Loi des nœuds", value: `I1 + I2 = ${f((e.i1 + e.i2) * 1000, 2)} mA = I3` },
        { label: "Loi des mailles, gauche", value: `E1 − R1·I1 − R3·I3 = ${f(M.E1 - M.R1 * e.i1 - M.R3 * e.i3, 3)} V` },
        { label: "Loi des mailles, droite", value: `E2 − R2·I2 − R3·I3 = ${f(M.E2 - M.R2 * e.i2 - M.R3 * e.i3, 3)} V` },
        { label: "Sens réel de I2", value: `I2 = ${mA(e.i2)} est négatif : comme V_A = ${f(e.va, 2)} V est plus grand que E2 = 6 V, le courant entre dans la source E2 au lieu d'en sortir (E2 est « chargée » par E1)` },
        { label: "Avec E2 = 0 V", value: `V_A = ${f(z.va, 3)} V, I2 = ${mA(z.i2)} : la source impose 0 V, donc R2 est traversée par le courant V_A / R2 en sens inverse` },
      ];
      return rows;
    },
  },
  {
    id: "kir-02-superposition",
    lab: PH, niveau: "L1", duree: 40, equipment: "circuit-kirchhoff",
    titre: "Théorème de superposition",
    objectifs: ["Calculer l'effet de chaque source séparément en remplaçant l'autre par un fil", "Vérifier que, dans un circuit linéaire, les effets s'additionnent", "Savoir pourquoi la superposition ne s'applique pas aux puissances"],
    enonce: "Allume E1 seule (E2 est alors remplacée par un fil) et relève I1, I2, I3. Fais de même avec E2 seule. Additionne, courant par courant, les deux résultats et compare avec les courants obtenus quand les deux sources sont allumées ensemble. Que constates-tu ? Calcule ensuite la puissance dissipée dans R3 dans chacun des trois cas : la puissance des deux sources ensemble est-elle la somme des puissances séparées ? Explique pourquoi.",
    steps: [
      step("Allume E1 seule et relève les trois courants", "Poussoir « Sources allumées ».", ["mode", 1]),
      step("Allume E2 seule et relève les trois courants", "Même poussoir.", ["mode", 2]),
      step("Additionne les courants des deux cas, courant par courant", "I3 (E1 seule) + I3 (E2 seule), etc."),
      step("Allume les deux sources et compare avec la somme", "Les deux doivent être identiques.", ["mode", 0]),
      step("Calcule la puissance dans R3 dans les trois cas et compare la somme des deux premières à la troisième", "P = R3 · I3². La somme des puissances n'est pas la puissance de la somme."),
    ],
    criteres: ["Courants relevés pour chaque source seule", "Somme comparée aux deux sources ensemble", "Remplacement d'une source par un fil expliqué", "Puissances calculées et non additives"],
    solution: { mode: 1 },
    corrige: () => {
      const e = resoudre(M), sp = superposition(M);
      const p = (i: number) => M.R3 * i * i;
      return [
        { label: "E1 seule (E2 éteinte)", value: `I1 = ${mA(sp.seul1.i1)}, I2 = ${mA(sp.seul1.i2)}, I3 = ${mA(sp.seul1.i3)}` },
        { label: "E2 seule (E1 éteinte)", value: `I1 = ${mA(sp.seul2.i1)}, I2 = ${mA(sp.seul2.i2)}, I3 = ${mA(sp.seul2.i3)}` },
        { label: "Somme des deux cas", value: `I1 = ${mA(sp.somme.i1)}, I2 = ${mA(sp.somme.i2)}, I3 = ${mA(sp.somme.i3)}` },
        { label: "Les deux sources ensemble", value: `I1 = ${mA(e.i1)}, I2 = ${mA(e.i2)}, I3 = ${mA(e.i3)} : identique à la somme` },
        { label: "Puissance dans R3, E1 seule / E2 seule", value: `${f(p(sp.seul1.i3) * 1000, 2)} mW et ${f(p(sp.seul2.i3) * 1000, 2)} mW ; somme ${f((p(sp.seul1.i3) + p(sp.seul2.i3)) * 1000, 2)} mW` },
        { label: "Puissance dans R3, les deux sources", value: `${f(p(e.i3) * 1000, 2)} mW : plus grande que la somme, car la puissance est quadratique en courant (le terme croisé 2·R3·I3a·I3b s'ajoute)` },
      ];
    },
  },
  {
    id: "kir-03-thevenin-puissance-maximale",
    lab: PH, niveau: "L2", duree: 50, equipment: "circuit-kirchhoff",
    titre: "Dipôle de Thévenin et adaptation d'impédance",
    objectifs: ["Remplacer un réseau par sa source de Thévenin vue de la charge", "Trouver la valeur de la charge qui reçoit la puissance maximale", "Distinguer la puissance dans la charge de la puissance totale fournie par les sources"],
    enonce: "Vue de R3, le reste du circuit se comporte comme une source E_th en série avec une résistance R_th. Relève E_th et R_th. Fais varier R3 de 10 Ω à 1000 Ω et relève la puissance dissipée dans R3 : pour quelle valeur est-elle maximale ? Compare avec R_th = R1·R2 / (R1 + R2). Que vaut la puissance maximale ? Une résistance de paillasse de 0,25 W supporte-t-elle cet optimum ? Enfin, calcule le rapport entre la puissance dans R3 et la puissance totale fournie par les sources : vaut-il 50 % comme pour une source de Thévenin seule ? Pourquoi ?",
    steps: [
      step("Relève E_th et R_th dans l'instrument", "Ligne « Dipôle de Thévenin vu par R3 »."),
      step("Relève la puissance dans R3 pour R3 = 30, 70, 150 et 330 Ω", "Ligne « Puissance dissipée »."),
      step("Place R3 près de R_th et relève la puissance maximale", "Réglage « Résistance R3 » : le pas est de 10 Ω.", ["R3", 70], ["R3", 60, 80]),
      step("Compare R3 optimale et R_th = R1·R2 / (R1 + R2)", "R1 = 100 Ω, R2 = 220 Ω."),
      step("Une résistance de 0,25 W supporte-t-elle cette puissance ? Relève l'alerte", "Ligne « R3 en surchauffe »."),
      step("Compare la puissance dans R3 à la puissance totale des sources", "Ligne « Puissance fournie par les sources »."),
    ],
    criteres: ["E_th et R_th relevés et calculés", "Courbe de puissance en fonction de R3", "R3 optimale égale à R_th", "Limite de 0,25 W discutée", "Rendement du réseau réel comparé à 50 %"],
    solution: { R3: 70 },
    corrige: () => {
      const t = thevenin(M);
      const P = (r: number) => { const m = { ...M, R3: r }; return puissances(resoudre(m), m); };
      const best = P(70), x = [30, 70, 150, 330].map((r) => `R3 = ${r} Ω : ${f(P(r).r3 * 1000, 1)} mW`);
      return [
        { label: "Dipôle de Thévenin vu par R3", value: `E_th = (E1·R2 + E2·R1) / (R1 + R2) = ${f(t.eth, 3)} V ; R_th = R1·R2 / (R1 + R2) = ${f(t.rth, 2)} Ω` },
        { label: "Puissance dans R3", value: x.join(" ; ") },
        { label: "R3 optimale", value: `R3 = R_th = ${f(t.rth, 2)} Ω ; avec le pas de 10 Ω de l'instrument : 70 Ω, soit ${f(best.r3 * 1000, 1)} mW` },
        { label: "Puissance maximale", value: `P_max = E_th² / (4·R_th) = ${f(t.pmax * 1000, 1)} mW` },
        { label: "Limite de 0,25 W", value: `${f(best.r3, 3)} W dissipés dans R3 dépassent ${f(PUISSANCE_MAX_RESISTANCE, 2)} W : une résistance de paillasse ordinaire chaufferait trop` },
        { label: "Puissance fournie par les sources à R3 = 70 Ω", value: `${f(best.fournie * 1000, 1)} mW ; part reçue par R3 : ${f((100 * best.r3) / best.fournie, 1)} %` },
        { label: "Pourquoi pas 50 %", value: "le rendement de 50 % vaut pour la source de Thévenin seule ; dans le circuit réel, une partie de l'énergie est aussi dissipée dans R1 et R2, et l'équivalent de Thévenin ne représente que ce que voit R3, pas la puissance interne des sources" },
      ];
    },
  },
  {
    id: "kir-04-bilan-puissance-surchauffe",
    lab: PH, niveau: "L2", duree: 50, equipment: "circuit-kirchhoff",
    titre: "Bilan de puissance, surchauffe et source qui se charge",
    objectifs: ["Établir le bilan d'énergie d'un circuit : puissance fournie = puissance dissipée", "Reconnaître une source qui absorbe de l'énergie", "Dimensionner un circuit pour des résistances de 0,25 W"],
    enonce: "Aux réglages de départ, relève la puissance de chaque source et de chaque résistance. Vérifie le bilan. L'une des deux sources a une puissance négative : laquelle, et que cela signifie-t-il ? Augmente E1 à 14 V : une résistance dépasse 0,25 W, laquelle ? Montre par le calcul que P3 = V_A² / R3, puis trouve le plus grand E1 entier (en volts) pour lequel aucune résistance ne dépasse 0,25 W.",
    steps: [
      step("Relève la puissance de chaque source et de chaque résistance", "Lignes « Puissance fournie… » et « Puissance dissipée »."),
      step("Vérifie que la puissance fournie égale la puissance dissipée", "Ligne « Bilan d'énergie »."),
      step("Repère la source dont la puissance est négative et explique pourquoi", "Compare V_A et E2."),
      step("Mets E1 à 14 V et note la résistance en surchauffe", "Réglage « Source E1 ».", ["E1", 14]),
      step("Cherche le plus grand E1 entier sans aucune surchauffe", "Descends de 14 V en 14 → 13 → 12… et regarde les alertes.", ["E1", 13]),
    ],
    criteres: ["Puissances relevées", "Bilan d'énergie vérifié", "Source qui se charge identifiée et expliquée", "Résistance en surchauffe identifiée", "E1 maximal trouvé et justifié"],
    solution: { E1: 14 },
    corrige: () => {
      const e = resoudre(M), w = puissances(e, M);
      const chaud = (E1: number) => { const m = { ...M, E1 }; const x = puissances(resoudre(m), m); return Math.max(x.r1, x.r2, x.r3); };
      let best = 0; for (let E1 = 0; E1 <= 24; E1++) if (chaud(E1) <= PUISSANCE_MAX_RESISTANCE) best = E1;
      const e14 = resoudre({ ...M, E1: 14 }), w14 = puissances(e14, { ...M, E1: 14 });
      return [
        { label: "Puissances des sources", value: `E1 : ${f(w.s1 * 1000, 2)} mW ; E2 : ${f(w.s2 * 1000, 2)} mW` },
        { label: "Puissances dissipées", value: `R1 : ${f(w.r1 * 1000, 2)} mW ; R2 : ${f(w.r2 * 1000, 2)} mW ; R3 : ${f(w.r3 * 1000, 2)} mW ; total ${f(w.dissipee * 1000, 2)} mW` },
        { label: "Bilan", value: `fournie ${f(w.fournie * 1000, 2)} mW = dissipée ${f(w.dissipee * 1000, 2)} mW` },
        { label: "Source qui se charge", value: `E2 : puissance ${f(w.s2 * 1000, 2)} mW < 0 ; V_A = ${f(e.va, 2)} V est supérieur à E2 = 6 V, le courant entre par le + de E2 (comme une batterie en charge)` },
        { label: "À E1 = 14 V", value: `V_A = ${f(e14.va, 3)} V ; P3 = V_A² / R3 = ${f(w14.r3, 3)} W > 0,25 W : R3 est en surchauffe` },
        { label: "Plus grand E1 entier sans surchauffe", value: `${best} V (à ${best} V la plus chaude dissipe ${f(chaud(best), 3)} W ; à ${best + 1} V, ${f(chaud(best + 1), 3)} W)` },
      ];
    },
  },
];
