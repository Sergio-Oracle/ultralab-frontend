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

## Vague 3 : optique (14 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Banc d'optique de 2 m | focales réelles (10,18 / 14,86 / 20,35 cm) différentes des valeurs marquées, netteté jugée sur une zone (cercle de flou ≤ 0,2 mm) dont la largeur dépend du diaphragme, autocollimation avec miroir plan, doublet convergente + divergente | relation de conjugaison · autocollimation · Bessel · diaphragme et profondeur de champ · grandissement · doublet et vergences |
| Goniomètre à réseau | vernier à la minute d'arc, zéro du cercle inconnu, pas réel (299,1 / 601,8 / 1203,5 traits/mm) différent du marqué, lampes mercure et cadmium, ordres qui n'existent pas, réseau tourné de 5° | pas du réseau · raies du cadmium · réseau mal réglé · doublet jaune et résolution |
| Interféromètre de Michelson | vis micrométrique avec une erreur de gain (+0,4 %), compteur d'anneaux à 0,1 près, anneaux ou coin d'air, doublet du sodium (brouillages tous les 289 µm) | λ du He-Ne · étalonnage de la vis · doublet du sodium · coin d'air et laser vert |

Les modèles sont dans `src/labs/sim/optbench.ts` (15 tests). Le corrigé des TP d'optique est confronté à l'instrument dans `tp.test.ts` (image nette aux positions du corrigé, positions de Bessel, compteur d'anneaux = 2Δd/λ, contraste nul aux brouillages).

## Vague 4 : analyse, fluides et thermique (13 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Spectrophotomètre UV-visible | spectres en bandes gaussiennes (permanganate, bleu de méthylène, sulfate de cuivre), loi de Beer-Lambert, lumière parasite (0,08 %) qui écrase A > 2, blanc, traces de doigts sur la cuve, fioles diluées avec une erreur de ±0,5 %, solution inconnue | spectre et λmax · droite de Beer-Lambert · solution inconnue · blanc, cuve et longueur d'onde · saturation |
| Viscosimètre à chute de bille | traînée de Schiller-Naumann (Stokes à bas Reynolds), correction de paroi de Faxén dans un tube de 25 mm, η(T) d'Arrhenius, chronomètre à main (écart de réaction de 0,07 s), animation de la chute | viscosité de la glycérine · température · correction de paroi · limite de Stokes (Reynolds) |
| Calorimètre | valeur en eau (28,4 g) inconnue, bilan énergétique exact, mise en équilibre exponentielle (avec ou sans agitation), pertes vers la salle (τ = 1 800 s du modèle, temps accéléré ×10), perte de 0,5 °C au transfert, glace fondante à 5 % d'eau liquide | valeur en eau · capacité du cuivre · chaleur de fusion · pertes et extrapolation |

Les modèles sont dans `src/labs/sim/analyse.ts` (22 tests). Les corrigés sont confrontés aux instruments dans `tp.test.ts` (absorbance, maximum du bleu de méthylène, alerte A > 2, temps chronométré, maximum de température).

## Vague 5 : mécanique (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Ressort | trois raideurs réelles (12,4 / 25,6 / 48,9 N/m), règle au mm dont le zéro n'est pas au bout du ressort, masses marquées un peu légères, limite élastique à 30 cm d'allongement, période en m + ms/3, amortisseur à huile, chronomètre à main (± 0,1 s sur dix périodes) | loi de Hooke · T² en fonction de m · limite élastique · décrément logarithmique |
| Chute libre | g local de Dakar (9,783 m/s²), compteur au 0,1 ms avec gigue de 0,4 ms, retard de l'électro-aimant (8 ms), hauteur parcourue = hauteur lue − diamètre de la bille, traînée quadratique exacte (acosh) pour trois balles | valeur de g et erreurs systématiques · régression h(t²) · retard de l'aimant · résistance de l'air |
| Pendule de torsion | C = Gπd⁴/(32L) avec G = 78,6 GPa, disque ½MR², masselottes de 50 g à 3 et 5 cm (Huygens-Steiner), deux fils (0,50 et 0,80 mm, rapport de raideur 6,5), diamètre lu au micromètre avec son défaut | constante de torsion · T² ∝ L · module de cisaillement et budget d'incertitude · Huygens-Steiner |

Les modèles sont dans `src/labs/sim/meca.ts` (13 tests). Le corrigé est confronté aux instruments dans `tp.test.ts` (lecture de la règle, amplitudes amorties, durée de chute affichée, dix oscillations du pendule).

## Vague 6 : électricité et magnétisme (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Pont de Wheatstone | boîte à décades R₃ (dizaines + dixièmes d'ohm), rapports des bras exacts à 0,2 % seulement, galvanomètre de 100 Ω à deux sensibilités (résolution 0,5 ou 5 µA), échauffement d'une résistance de cuivre (0,39 %/K, 25 K/W), permutation des bras | mesurer Rx · sensibilité · échauffement · permutation (Rx² = R₃R₃') |
| Bobines de Helmholtz | Biot-Savart exact sur l'axe (une bobine, Helmholtz, 2R), rayon réel 15,4 cm au lieu des 15,0 cm annoncés, sonde de Hall à défaut de zéro (0,05 mT) et gain de +1,2 %, boussole à lecture au degré (loi des tangentes, BH = 31 µT) | B = f(I) · profil axial · champ terrestre · défauts du teslamètre |
| Transformateur 230/12 V | circuit équivalent complexe (R₁, X₁, R₂, X₂, Rfe, Xm), rapport réel 0,0508 au lieu de 12/230, saturation du noyau au-dessus de 230 V, wattmètres à incertitude, surcharge signalée, court-circuit | rapport à vide · essai à vide (pertes fer) · essai en court-circuit · rendement |

Les modèles sont dans `src/labs/sim/elec.ts` (16 tests : équilibre du pont, plateau de Helmholtz à 1 %, conservation de l'énergie du transformateur, etc.). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Vague 7 : chimie avancée (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Dosage potentiométrique Fe²⁺ / Ce⁴⁺ | équilibre résolu exactement (K ≈ 10¹³) avec les deux couples de Nernst (E°' = 0,68 et 1,44 V en milieu sulfurique), électrode au calomel (0,241 V), titrant préparé à 0,1004 mol/L au lieu de 0,100, fer(II) oxydé à 0,2 % par l'air, bruit de ± 7 mV sans agitation et ± 1,2 mV avec, résolution 1 mV, burette au 0,05 mL ; trois solutions, deux prises d'essai | courbe et volume équivalent par la dérivée · potentiels formels (demi-équivalence, milieu du saut, double équivalence) · agitation et pas des points · prise d'essai et incertitude |
| Polarimètre | loi de Biot avec la longueur réelle des tubes (9,985 et 19,972 cm), défaut de zéro de 0,14°, résolution 0,05° et bruit ± 0,02° ; saccharose, glucose, fructose (lévogyre), solution inconnue à 12,4 g/100 mL ; inversion du saccharose en cinétique d'ordre 1 (k = 0,0125 min⁻¹, α∞ = −0,33 α₀), une seconde réelle valant une minute | pouvoir rotatoire spécifique · concentration inconnue, zéro et longueur du tube · cinétique d'inversion (k, t½) · sucres et mélange |
| Chromatographie sur couche mince | front de solvant en √t (8,0 cm à 30 min), Rf = Rf₀^(1/ε) selon la polarité de l'éluant, cinq pigments (β-carotène, phéophytine a, chlorophylles a et b, xanthophylles), quatre échantillons, diamètre des taches selon le volume déposé, positions lues au 0,05 cm | Rf des épinards · influence de l'éluant · identification carotte/laurier · loi du front et résolution |

Les modèles sont dans `src/labs/sim/chimie.ts` (16 tests : équivalence, demi-équivalence, saut de potentiel, loi de Biot, exponentielle de l'inversion, loi du front, ordre des Rf). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Vague 8 : biologie (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Électrophorèse d'ADN sur gel d'agarose | distance migrée affine en log₁₀(taille) avec exclusion des grands fragments (quatre concentrations de gel), proportionnelle à U·t, bandes qui s'élargissent avec la durée, échelle de 12 fragments (250 à 10 000 pb), fragments qui sortent du gel, chauffage au-dessus de 120 V (la piste de l'échantillon avance plus vite), plasmide digéré et non digéré (trois formes) | taille par l'échelle · concentration du gel et résolution · tension et durée · plasmide |
| Croissance bactérienne | modèle de Baranyi et Roberts (latence, exponentielle, plateau), taux de croissance à températures cardinales (Rosso) pour trois souches dont une psychrotrophe qui ne croît pas à 37 °C, trois milieux, DO600 avec lumière parasite (saturation vers 2), fond du milieu si le blanc n'est pas fait, dilution avant lecture, dénombrement de colonies (loi de Poisson) | courbe, μ et temps de génération · température · milieux · DO et UFC/mL |
| Microscope optique | quatre objectifs au grandissement réel légèrement différent du marqué, réticule de 100 divisions, lame étalon, mise au point à profondeur de champ décroissante, diaphragme (contraste), huile d'immersion obligatoire au ×100, champ de 18 mm / grandissement, cellules à tailles dispersées (populations de dix cellules de moyenne et dispersion exactes) | étalonnage · taille des levures · champ et résolution d'Abbe · globules rouges ×40 ou ×100 |

Les modèles sont dans `src/labs/sim/bio.ts` (20 tests : affinité log-distance, proportionnalité à U·t, exclusion, Baranyi, saturation de la DO, dénombrement, champ × grandissement, mise au point). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Vague 9 : réseaux, télécommunications, informatique (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| File d'attente d'un routeur | file M/M/1 et M/M/1/K (tampon de 5, 10, 20, 50 paquets ou illimité) : théorie exacte (L, W, perte, loi de Little) ET vraie simulation à événements discrets avec graine, démarrage à vide, durée au choix ; les mesures fluctuent autour de la théorie | file-01 à file-04 : charge et délai, loi de Little, tampon et pertes, fluctuations de mesure |
| Codage de canal | BPSK, bruit gaussien, décision dure ; sans codage, répétition ×3 et ×5, Hamming (7,4) à énergie par bit d'information égale ; taux d'erreur exact (binomiale, énumération des 128 motifs) et Monte-Carlo jusqu'à 10⁶ bits ; démonstration du syndrome de Hamming et de l'échec à deux erreurs | code-01 à code-04 : taux d'erreur sans codage, répétition, gain de Hamming, syndrome |
| Machine de Turing | cinq machines exactes (incrément binaire, palindromes, addition unaire, castors affairés à 3 et 4 états), exécution pas à pas depuis le début, table de transitions affichée | tur-01 à tur-04 : incrément, palindromes (coût en n²), addition unaire, castors affairés |

Les modèles sont dans `src/labs/sim/queue.ts` (13 tests), `codage.ts` (18 tests) et `turing.ts` (15 tests : tous les entiers jusqu'à 300, tous les mots de 9 lettres, formules de nombre de pas, 6 uns en 14 pas et 13 uns en 107 pas). Les corrigés sont confrontés aux instruments dans `tp.test.ts`. Résultat que les TP font découvrir et que les tests garantissent : **à énergie par bit égale, le code à répétition ne bat jamais le sans-codage (décision dure), et Hamming (7,4) ne le bat qu'au-dessus de 6 dB environ**.

## Pourquoi « exact »
- Le **corrigé n'est pas écrit à la main** : chaque valeur est calculée par les mêmes fonctions que l'instrument (`src/labs/sim/benchtop.ts`).
- Les tests (`src/labs/tp/tp.test.ts`, 124) vérifient : paramètres et valeurs valides ; une seule condition automatique par paramètre ; le réglage de référence valide toutes les conditions ; **aucune étape automatique déjà vraie au départ** ; et, pour plusieurs TP, que l'instrument affiche bien ce que dit le corrigé (gain du passe-bas à 6 fréquences à moins de 8 %, ondulation 2A·tanh(T/4τ), effet de charge, courant avec shunt, rapport 2 du GBF…).
- Ces vérifications ont déjà corrigé deux TP : une pente à 100 kHz illisible (CH4 sous la résolution du convertisseur) et un calibre sensible qui écrêtait à cause de la composante continue (il faut le couplage AC).

## Vague 10 : bâtiment (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Paroi multicouche | R = e/λ par couche, résistances superficielles 0,13 et 0,04, U = 1/ΣR, flux, température à chaque interface, point de rosée (Magnus), isolant intérieur ou extérieur | résistance et flux · épaisseur d'isolant · condensation ITI/ITE · climat chaud |
| Poutre en béton armé | hauteur utile, As, bloc rectangulaire EC2 (fcd = fck/1,5, fyd = 500/1,15), x/d et ductilité, moment résistant, moment de fissuration, poids propre pondéré, charge de rupture | moment résistant · sous/sur-armée · dimensionnement · hauteur et classe |
| Ensoleillement | déclinaison de Cooper, hauteur et azimut (heure solaire vraie), durée du jour, éclairement ASHRAE sur façade verticale, ombre d'un débord par l'angle de profil, énergie journalière | hauteur à midi · zénith · orientation des façades · profondeur de débord |

Les modèles sont dans `src/labs/sim/paroi.ts`, `beton.ts` et `soleil.ts` (41 tests). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Vague 11 : archéologie (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Coupe stratigraphique | lecture d'une coupe, superposition, recoupement, scellement, matrice de Harris, rangs, terminus post quem, détection d'un objet intrusif et d'un objet résiduel | superposition · fosse · matrice de Harris · objets intrusifs |
| Photogrammétrie par drone | GSD = H·p/f, emprise, base, espacement des lignes, nombre de photos, durée de vol, intervalle minimal, σZ = (H/B)·GSD·σ, 100 points de contrôle simulés | pixel au sol · recouvrement et précision · plan de vol · points de contrôle |
| Tesson de bord | corde et flèche d'un arc, D = c²/(4s) + s, incertitude propagée (GUM), moyenne de n mesures, hauteur et capacité par troncs de cône | diamètre · part conservée · moyenne des mesures · capacité |

Les modèles sont dans `src/labs/sim/strati.ts`, `photogram.ts` et `poterie.ts` (52 tests). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Vague 12 : spatial (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Rentrée atmosphérique | trajectoire balistique (RK4), pesanteur en 1/r², atmosphère exponentielle (H = 7,2 km), β = m/(Cd·A), décélération, flux de Sutton-Graves, charge thermique, ricochet ; comparaison avec Allen-Eggers | angle d'entrée · coefficient balistique · retour lunaire · rayon du nez |
| Couverture d'un satellite | orbites képlériennes (5 types), Terre sphérique tournante, trace au sol, empreinte λ, élévation vue d'une ville, passages, temps d'attente | empreinte · basse orbite · géostationnaire et latitude · Molniya |
| Constellation de Walker | P plans × S satellites, déphasage F, couverture ≥ 1, 2, 4 pondérée par l'aire, par latitude, efficacité face à la borne sans recouvrement | nombre de satellites · altitude · inclinaison · positionnement |

Les modèles sont dans `src/labs/sim/rentree.ts`, `couverture.ts` et `constellation.ts` (33 tests). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Vague 13 : robotique (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Bras à 6 axes : directe et singularités | bras anthropomorphe à poignet sphérique (d1 35 cm, bras 45 cm, avant-bras 40 cm, outil 10 cm), produit de rotations, déterminant de la jacobienne a2·a3·\|sin q3\|·\|ρ\|·\|sin q5\| (vérifié contre la jacobienne numérique), manipulabilité, portée | cinématique directe · singularité de poignet · bras tendu · singularité d'épaule |
| Bras à 6 axes : inverse | 8 solutions (épaule, coude, poignet), butées ±170/120/140/180/120/180°, poignet singulier, cible hors d'atteinte (couronne de 5 à 85 cm), aller-retour exact avec la directe | huit solutions · limite de portée · poignet retourné · cible sur l'axe |
| Lidar 2D | balayage 360° par lancer de rayon (murs, obstacles ronds), résolution 0,5 à 5°, portée, bruit gaussien, extraction de droites, nombre de rayons par poteau, recalage ICP point à point | résolution · bruit · portée · recalage et couloir |

Les modèles sont dans `src/labs/sim/bras6.ts` (20 tests) et `lidar.ts` (31 tests en tout). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Vague 14 : électricité, champ électrique, équilibre chimique (12 TP, 3 nouveaux instruments)

| Instrument | Ce qui est vraiment modélisé | TP |
|---|---|---|
| Circuit à deux mailles (Kirchhoff) | deux sources (E2 signée, jusqu'à −24 V), trois résistances de 10 à 1000 Ω, loi des nœuds (Millman) et des mailles (Cramer), superposition (une source remplacée par un fil), Thévenin vu par R3, bilan de puissance, alerte au-delà de 0,25 W | nœuds et mailles · superposition · Thévenin et puissance maximale · bilan, surchauffe et source qui se charge |
| Champ électrique de deux charges | Coulomb et superposition exacts en 2D, lignes de champ (nombre proportionnel à la charge), équipotentielles (carrés marchants), sonde au pas de 1 cm, point neutre, dipôle, flux de Gauss | charge ponctuelle · superposition et point neutre · dipôle (1/r³) · potentiel et équipotentielles |
| Équilibre chimique | trois réactions (estérification, N₂O₄ ⇌ 2 NO₂, N₂ + 3 H₂ ⇌ 2 NH₃), K°(T) par van't Hoff, Q = K° résolu par dichotomie, excès de réactif, produits au départ, volume, température | constante de l'estérification · excès et produits ajoutés · température et van't Hoff · pression et ammoniac |

Les modèles sont dans `src/labs/sim/kirchhoff.ts`, `champ.ts` et `equilibre.ts` (34 tests). Les corrigés sont confrontés aux instruments dans `tp.test.ts`.

## Limites assumées (non validées)
- Les valeurs sont celles du **modèle**, pas de mesures de TP réels : un enseignant de physique doit relire les énoncés et les ordres de grandeur.
- Le corrigé est dans le code de la page : un étudiant averti pourrait le retrouver. Ce n'est pas un coffre-fort.
- Une étape automatique n'est pas « verrouillée » : si l'étudiant change ensuite le réglage, elle se défait. C'est pourquoi les TP n'utilisent qu'une condition par paramètre.
- Les valeurs de la vague 2 viennent de tables usuelles et de lois classiques (Nernst, Kohlrausch tabulé) : conductivité du KCl interpolée entre les points tabulés, tampons supposés exacts à toute température, coefficients d'immersion et de serrage fixés comme ordres de grandeur. **À faire relire par un enseignant de chimie-physique.**
- Vague 3 : la netteté est un critère simple (diamètre du cercle de flou), sans aberrations ni diffraction ; le réseau est idéal (pas de recouvrement d'ordres, intensités ignorées) ; les focales et les pas réels sont choisis comme ordres de grandeur de tolérances. **À faire relire par un enseignant de physique (optique).**
- Vague 4 : coefficients d'absorption, viscosités de la glycérine, de l'huile et de l'eau glycérinée, chaleurs massiques, valeur en eau et constantes de pertes sont des ordres de grandeur de tables usuelles ; la viscosité suit une loi d'Arrhenius unique (écart de 10 % environ avec la glycérine réelle) ; la masse volumique du fluide ne dépend pas de la température ; pas de bande passante finie du monochromateur. **À faire relire par un enseignant de chimie analytique et de physique.**
- Vague 5 : g local, raideurs, module de cisaillement, retard de l'aimant et amortissements sont des ordres de grandeur ; le ressort n'a pas d'hystérésis ; l'amplitude du pendule de torsion est supposée petite et non amortie. Dans le TP de régression h(t²), l'ordonnée presque nulle est une compensation fortuite entre diamètre de la bille et retard de l'aimant : c'est voulu, mais à faire relire. **À faire relire par un enseignant de physique (mécanique).**
- Vague 6 : valeurs du transformateur (R₁, Rfe, Xm, saturation), rayon réel des bobines, défauts de la sonde et du champ terrestre sont des ordres de grandeur ; le transformateur est monophasé à 50 Hz et ne modélise pas l'échauffement dans le temps ; la boussole est idéale. **À faire relire par un enseignant de physique (électricité).**
- Vague 7 : potentiels formels, constante d'équilibre idéale (pas de coefficients d'activité ni de complexation par les sulfates), oxydation du fer(II) fixée à 0,2 %, pouvoirs rotatoires indépendants de la température et de la longueur d'onde, α∞ de l'inversion et vitesse de réaction supposés fixes, Rf₀ des pigments et loi Rf₀^(1/ε) choisis comme ordres de grandeur (la vraie chromatographie dépend de l'humidité et de la saturation de la cuve). Le suivi de l'inversion est accéléré (une seconde = une minute). **À faire relire par un enseignant de chimie (analytique et organique).**
- Vague 8 : constantes de migration, taux de croissance, températures cardinales, rendements (DO par cellule), Rf et tailles de cellules sont des ordres de grandeur ; le modèle de Baranyi donne un μ mesuré inférieur d'environ 10 % à μ_max, ce que les corrigés expliquent ; l'électrophorèse ne modélise ni l'intensité des bandes ni le « sourire » en détail ; le microscope ne simule pas l'aberration et dessine un flou simplifié. **À faire relire par un enseignant de biologie.**
- Vague 9 : arrivées de Poisson et services exponentiels, un seul serveur, discipline FIFO ; canal gaussien à décision dure sans fading ni synchronisation ; code de Hamming à mot nul émis (code linéaire, canal symétrique) ; la valeur du castor à 5 états (4 098 uns, 47 176 870 pas) est reprise de la littérature, pas recalculée ici ; énoncés à faire relire par des enseignants de réseaux, de télécommunications et d'informatique théorique.
- Vague 10 : λ, résistances superficielles, fck, fyd, enrobage et constantes ASHRAE sont des ordres de grandeur de tables usuelles (non issus d'un document réglementaire à jour) ; paroi en régime permanent 1D sans pont thermique ni inertie ni diffusion de vapeur (pas de méthode de Glaser : la condensation interne n'est qu'un indicateur) ; béton armé en flexion simple ELU seulement (ni effort tranchant, ni flèche, ni ancrage, ni armatures comprimées) ; soleil en heure solaire vraie, ciel clair, sans réflexion du sol. **À faire relire par des enseignants de génie civil et de thermique du bâtiment.**
- Vague 11 : les trois sites de stratigraphie, leurs objets et leurs datations sont des cas d'école inventés (pas de fouille réelle) ; le terminus post quem est la seule borne rigoureuse, la borne haute d'un comblement n'est pas calculée ; la photogrammétrie suppose un terrain plat, un vol parfaitement vertical, un capteur de drone courant, 5 m/s et 2 s d'intervalle minimal, sans flou de bougé ni points d'appui ; les formes de vases sont quatre profils types, pas des relevés. **À faire relire par des enseignants d'archéologie et de topographie.**
- Vague 12 : la rentrée est balistique (sans portance, sans rotation de la Terre), l'atmosphère est exponentielle à une seule hauteur d'échelle (7,2 km) et le chauffage est convectif au point d'arrêt seulement (le rayonnement du plasma, dominant à 11 km/s, est ignoré : les chiffres de retour lunaire sont donc des ordres de grandeur) ; les orbites sont des deux-corps sans aplatissement de la Terre (pas de précession : la « polaire » n'est pas héliosynchrone, l'inclinaison critique de Molniya n'est pas illustrée) ; la couverture des constellations est calculée sur une grille grossière (5° × 10°) moyennée sur quatre instants, sans précession ni excentricité. **À faire relire par des enseignants de mécanique spatiale.**
- Vague 13 : les longueurs du bras (35/45/40/10 cm) et les butées sont choisies pour l'enseignement, pas celles d'un robot du commerce ; pas de décalage d'épaule ni de coude (famille PUMA sans offsets), pas de dynamique, de collision ni de planification de trajectoire ; la cinématique inverse est analytique mais ne choisit pas la meilleure configuration. Le lidar est idéal : pas de surfaces vitrées ou noires, pas d'inclinaison, pas de distorsion de mouvement, bruit gaussien indépendant de la distance et de l'incidence ; l'ICP est point à point (le point à ligne ferait mieux), sans pondération : le « piège du couloir » est vrai en principe mais ses valeurs chiffrées dépendent de cet algorithme. **À faire relire par des enseignants de robotique.**
- Vague 14 : sources de tension idéales (pas de résistance interne), résistances parfaites (pas de dérive thermique) ; champ en deux dimensions pour des charges ponctuelles dans le vide (pas de conducteur ni de diélectrique), les équipotentielles sont tracées à valeurs fixes de 25 à 800 V ; équilibre chimique sans aucune cinétique, loi de van't Hoff à ΔH° constante (K° de l'ammoniac loin de 25 °C peut s'écarter fortement des valeurs tabulées), gaz parfaits, solutions idéales, ΔH° de l'estérification choisie à −1 kJ/mol : valeurs à faire relire par des enseignants de physique et de chimie.
- Restent à faire : les autres laboratoires.
