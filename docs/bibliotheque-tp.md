# Bibliothèque de TP (phase E, vagues 1 et 2)

Chaque TP est un **devoir guidé prêt à l'emploi** pour un instrument : énoncé, objectifs, étapes (avec « Je suis perdu » et « Fais-le pour moi »), critères de notation et **corrigé**. L'enseignant le charge depuis « Nouveau devoir » (liste « Partir d'un TP de la bibliothèque »), puis modifie tout ce qu'il veut.

**Ce qui n'est jamais imposé** : les points. Les critères sont proposés à 0 point ; l'enseignant fixe le barème et la pénalité d'aide.

## Les 19 TP de la vague 1 (électronique)

| Instrument | TP |
|---|---|
| Oscilloscope (7) | premier signal · couplage DC/AC · sonde ×10 · Bode du passe-bas (6 fréquences) · passe-bas et passe-haut complémentaires · carré → triangle · pente de coupure 1er/2ᵉ ordre |
| Générateur (3) | charge 50 Ω · valeur efficace des trois formes · rapport cyclique |
| Multimètre (4) | effet de charge des 10 MΩ · courant en série (shunt) · ohmmètre hors tension · tension alternative |
| Alimentation (2) | CV / CC · lampe à filament (loi I ∝ V^n) |
| RLC-mètre (3) | identifier les composants · autorésonance de la bobine · électrolytique |

## Vague 2 : instruments de mesure de base (19 TP, 6 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Pied à coulisse 1/20 mm | vernier dessiné exactement (corps + trait en coïncidence), défaut de zéro propre à chaque exemplaire, serrage, parallaxe | lire le vernier · deux exemplaires · serrage et parallaxe |
| Micromètre 1/100 mm | fût au demi-millimètre + tambour de 50 divisions, défaut de zéro, cliquet, objets mous écrasés, cale étalon 5,000 mm | lire le tambour · contrôle sur cale · objets mous |
| Balance 0,01 g | dérive de sensibilité (+0,04 %), étalonnage à la cale de 100 g, courants d'air, tare, série de cinq pesées | cinq pesées · étalonnage · masse volumique de l'eau |
| Thermomètres | alcool, thermocouple K, Pt100 : réponse du 1er ordre (τ = 25, 4, 8 s), colonne émergente, bain agité ou non | temps de réponse · immersion partielle · agitation · comparer les capteurs (En) |
| pH-mètre | loi de Nernst (59,16 mV/pH à 25 °C), potentiel d'asymétrie, pente de 97,2 % en acide et 95 % en base, étalonnage 1 ou 2 points, compensation de température, rinçage | étalonnage · intervalle des tampons · température |
| Conductimètre | conductivités molaires du KCl tabulées, constante de cellule réelle (0,962) ≠ annoncée (1,00), +1,96 %/°C compensé à 2 %/°C | étalonner la cellule · température · courbe κ(c) et solution inconnue |

Le corrigé de chaque TP vient des fonctions de `src/labs/sim/basics.ts` (23 tests de physique : lecture du vernier, loi de Nernst, 63 % de l'écart à t = τ, 147 / 1 413 / 12 896 µS/cm pour le KCl, etc.).

## Pourquoi « exact »
- Le **corrigé n'est pas écrit à la main** : chaque valeur est calculée par les mêmes fonctions que l'instrument (`src/labs/sim/benchtop.ts`).
- Les tests (`src/labs/tp/tp.test.ts`, 124) vérifient : paramètres et valeurs valides ; une seule condition automatique par paramètre ; le réglage de référence valide toutes les conditions ; **aucune étape automatique déjà vraie au départ** ; et, pour plusieurs TP, que l'instrument affiche bien ce que dit le corrigé (gain du passe-bas à 6 fréquences à moins de 8 %, ondulation 2A·tanh(T/4τ), effet de charge, courant avec shunt, rapport 2 du GBF…).
- Ces vérifications ont déjà corrigé deux TP : une pente à 100 kHz illisible (CH4 sous la résolution du convertisseur) et un calibre sensible qui écrêtait à cause de la composante continue (il faut le couplage AC).

## Limites assumées (non validées)
- Les valeurs sont celles du **modèle**, pas de mesures de TP réels : un enseignant de physique doit relire les énoncés et les ordres de grandeur.
- Le corrigé est dans le code de la page : un étudiant averti pourrait le retrouver. Ce n'est pas un coffre-fort.
- Une étape automatique n'est pas « verrouillée » : si l'étudiant change ensuite le réglage, elle se défait. C'est pourquoi les TP n'utilisent qu'une condition par paramètre.
- Les valeurs de la vague 2 viennent de tables usuelles et de lois classiques (Nernst, Kohlrausch tabulé) : conductivité du KCl interpolée entre les points tabulés, tampons supposés exacts à toute température, coefficients d'immersion et de serrage fixés comme ordres de grandeur. **À faire relire par un enseignant de chimie-physique.**
- Restent à faire : banc d'optique de 2 m, goniomètre, interféromètre de Michelson, conductimétrie et dosages avancés, et les autres laboratoires.
