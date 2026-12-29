# Bibliothèque de TP (phase E, vague 1 : électronique de paillasse)

Chaque TP est un **devoir guidé prêt à l'emploi** pour un instrument : énoncé, objectifs, étapes (avec « Je suis perdu » et « Fais-le pour moi »), critères de notation et **corrigé**. L'enseignant le charge depuis « Nouveau devoir » (liste « Partir d'un TP de la bibliothèque »), puis modifie tout ce qu'il veut.

**Ce qui n'est jamais imposé** : les points. Les critères sont proposés à 0 point ; l'enseignant fixe le barème et la pénalité d'aide.

## Les 19 TP de la vague 1

| Instrument | TP |
|---|---|
| Oscilloscope (7) | premier signal · couplage DC/AC · sonde ×10 · Bode du passe-bas (6 fréquences) · passe-bas et passe-haut complémentaires · carré → triangle · pente de coupure 1er/2ᵉ ordre |
| Générateur (3) | charge 50 Ω · valeur efficace des trois formes · rapport cyclique |
| Multimètre (4) | effet de charge des 10 MΩ · courant en série (shunt) · ohmmètre hors tension · tension alternative |
| Alimentation (2) | CV / CC · lampe à filament (loi I ∝ V^n) |
| RLC-mètre (3) | identifier les composants · autorésonance de la bobine · électrolytique |

## Pourquoi « exact »
- Le **corrigé n'est pas écrit à la main** : chaque valeur est calculée par les mêmes fonctions que l'instrument (`src/labs/sim/benchtop.ts`).
- Les tests (`src/labs/tp/tp.test.ts`, 124) vérifient : paramètres et valeurs valides ; une seule condition automatique par paramètre ; le réglage de référence valide toutes les conditions ; **aucune étape automatique déjà vraie au départ** ; et, pour plusieurs TP, que l'instrument affiche bien ce que dit le corrigé (gain du passe-bas à 6 fréquences à moins de 8 %, ondulation 2A·tanh(T/4τ), effet de charge, courant avec shunt, rapport 2 du GBF…).
- Ces vérifications ont déjà corrigé deux TP : une pente à 100 kHz illisible (CH4 sous la résolution du convertisseur) et un calibre sensible qui écrêtait à cause de la composante continue (il faut le couplage AC).

## Limites assumées (non validées)
- Les valeurs sont celles du **modèle**, pas de mesures de TP réels : un enseignant de physique doit relire les énoncés et les ordres de grandeur.
- Le corrigé est dans le code de la page : un étudiant averti pourrait le retrouver. Ce n'est pas un coffre-fort.
- Une étape automatique n'est pas « verrouillée » : si l'étudiant change ensuite le réglage, elle se défait. C'est pourquoi les TP n'utilisent qu'une condition par paramètre.
- 19 TP ne couvrent que les cinq instruments de paillasse. Les autres laboratoires et les instruments de la liste différée (pied à coulisse, micromètre, balance, thermomètres, pH-mètre, banc d'optique, goniomètre, Michelson) viennent dans les vagues suivantes.
