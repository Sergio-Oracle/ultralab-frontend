# Catalogue de matériel virtuel : inventaire visé et avancement

Objectif : pour chaque laboratoire d'une université numérique, tout le matériel utile aux étudiants et aux chercheurs, fourni par la plateforme (rien à ouvrir ou à importer). Cette page est l'inventaire de travail : ce qui existe, ce qui est prévu.

## Ce que « précision » veut dire ici

- Chaque modèle de calcul est écrit en TypeScript pur, sans rendu, et **vérifié par des tests contre des valeurs de référence** (exemples classiques, valeurs de manuel, propriétés comme la conservation de l'énergie).
- Le niveau est indiqué pour chaque équipement : **exact** (solution exacte ou numérique des équations énoncées), **simplifié** (hypothèses énoncées qui limitent le domaine de validité).
- Aucun équipement n'est **certifié** pour de la conception réelle (une poutre, une fusée, un chiffrement). C'est un outil d'enseignement et d'exploration.
- Ajouter un équipement : un modèle de calcul testé dans `src/labs/sim/`, un fichier dans `src/labs/equipment/`, une ligne dans `src/labs/catalog.ts`. Le test du catalogue vérifie automatiquement chaque équipement sur les valeurs extrêmes de ses paramètres.

## Inventaire par laboratoire

Légende : ✅ fourni · ⬜ prévu.

### Robotique
- ✅ Bras à 3 axes avec cible (cinématique directe, exact)
- ✅ Bras robot à pince : saisir et ranger des cubes (Rapier : doigts à moteur limité en force, frottement, cinématique inverse, cycle automatique ; la pince doit serrer assez : masse retenue ≤ 2·μ·F/g)
- ✅ Banc d'asservissement : moteur et régulateur PID (deux retards, saturation de la commande, perturbation de charge ; simplifié)
- ✅ Robot mobile à deux roues et capteur à ultrasons (modèle cinématique exact, capteur par lancer de rayon, évitement)
- ✅ Bras à 6 axes, cinématique directe et singularités (produit de rotations, exact ; déterminant de la jacobienne a2·a3·sin q3·ρ·sin q5, vérifié contre la jacobienne numérique ; singularités de coude, d'épaule et de poignet)
- ✅ Bras à 6 axes, cinématique inverse à poignet sphérique (jusqu'à 8 solutions, butées articulaires, cible sur l'axe de la base ; aller-retour exact avec la cinématique directe)
- ✅ Lidar 2D : balayage 360° par lancer de rayon, résolution, portée, bruit gaussien, extraction de droites (séparation et fusion), recalage de deux balayages par ICP point à point (couloir : position non observable) ; pas de verre ni de surface noire, pas de mouvement pendant le balayage

### Physique
- ✅ Pendule simple (Runge-Kutta 4, exact aux erreurs numériques près)
- ✅ Plan incliné : glissement et roulement, frottement (Rapier ; l'accélération mesurée s'écarte de la théorie de 10 à 15 % avec frottement)
- ✅ Rail à coussin d'air : chocs mous à élastiques (Rapier)
- ✅ Redresseur à diodes et filtre (ngspice : modèles des diodes 1N4148, 1N4007, 1N5819)
- ✅ Amplificateur à transistor bipolaire 2N2222 en émetteur commun (ngspice)
- ✅ Circuit RLC série (régime sinusoïdal, exact)
- ✅ Lentille mince, banc d'optique (paraxial, simplifié : pas d'aberrations)
- ✅ Cylindre à piston : gaz parfait et van der Waals (CO₂), isothermes, température critique (équation d'état ; le palier de liquéfaction n'est pas tracé par la construction de Maxwell)
- ✅ Fentes d'Young : interférences et diffraction (champ lointain, exact)
- ✅ Circuits en courant continu : deux mailles, lois de Kirchhoff, superposition, Thévenin, bilan de puissance (sources idéales, résistances parfaites) · ✅ Champ électrique de deux charges ponctuelles : lignes de champ, équipotentielles, sonde, dipôle, Gauss (2D, vide, pas de conducteur) · ⬜ Champ magnétique

### Spatial
- ✅ Orbite autour du Soleil (Kepler, exact)
- ✅ Moteur-fusée, tuyère de Laval (isentropique 1D, γ constant : simplifié)
- ✅ Transfert de Hohmann et équation de Tsiolkovsky (deux impulsions instantanées : simplifié)
- ✅ Fusée à étages : montée verticale avec pesanteur variable, traînée, Max Q (simplifié : pas de rotation de la fusée ni de vent)
- ✅ Rentrée atmosphérique balistique (Runge-Kutta, atmosphère exponentielle, décélération, flux de Sutton-Graves, charge thermique, ricochet ; sans portance, sans rayonnement du plasma : simplifié)
- ✅ Couverture d'un satellite (cinq orbites types képlériennes, trace au sol, empreinte, passages sur une ville ; sans aplatissement de la Terre : simplifié)
- ✅ Constellation de Walker (couverture ≥ 1, 2, 4 satellites, par latitude, efficacité ; grille 5° × 10°, sans précession : simplifié)

### Chimie
- ✅ Molécules : eau, CO₂, méthane, ammoniac (géométrie expérimentale)
- ✅ Dosage acide-base à la burette (exact à 25 °C, solutions diluées)
- ✅ Cinétique chimique : ordre 1 et 2, loi d'Arrhenius (exact pour les lois énoncées)
- ✅ Pile Daniell : équation de Nernst, décharge accélérée (simplifié : résistance interne fixe, sans polarisation)
- ✅ Dosage potentiométrique redox Fe²⁺/Ce⁴⁺ (équilibre exact, bruit et défauts réalistes) · ✅ Polarimètre et inversion du saccharose (loi de Biot, cinétique d'ordre 1) · ✅ Chromatographie sur couche mince (front en √t, Rf selon l'éluant)
- ✅ Équilibre chimique : estérification, N₂O₄ ⇌ 2 NO₂, synthèse de NH₃ (K°(T) de van't Hoff à ΔH° constante, gaz parfaits, pas de cinétique) · ⬜ Spectres IR · ⬜ Verrerie et mélanges

### Biologie
- ✅ ADN, double hélice (forme B)
- ✅ Thermocycleur PCR, série de dilutions (logistique, simplifié)
- ✅ Croisements de Mendel et échiquier de Punnett, un ou deux gènes, tirage de 100 descendants (exact)
- ✅ Dérive génétique et sélection (modèle de Wright-Fisher, aléatoire reproductible)
- ✅ Cinétique enzymatique de Michaelis-Menten, inhibiteurs compétitif et non compétitif, Lineweaver-Burk (exact)
- ✅ Croissance bactérienne (DO600 et UFC) · ✅ Électrophorèse sur gel · ✅ Microscope et réticule · ⬜ Transcription et traduction

### Archéologie
- ✅ Amphore, mesure de capacité (volume de révolution)
- ✅ Datation au carbone 14 : décroissance, incertitude de comptage, pollution (exact pour la décroissance ; pas de courbe d'étalonnage dendrochronologique)
- ✅ Stratigraphie et coupe (superposition, recoupement, matrice de Harris, terminus post quem, objets intrusifs et résiduels ; trois sites d'école écrits à la main, pas de fouille réelle)
- ✅ Photogrammétrie d'un site par drone (GSD, emprise, base, nombre de photos, durée, précision en altitude σZ = (H/B)·GSD·σ ; terrain plat, vol vertical parfait : simplifié)
- ✅ Tesson de bord et reconstitution d'un vase (D = c²/(4s) + s, incertitude propagée, capacité en D³ ; quatre profils types simplifiés, pas de relevés de céramiques réelles)

### Informatique
- ✅ Unité arithmétique et logique 8 bits (exact)
- ✅ Serveur rack 2U et grappe RAID 0/1/5/6/10 : capacité, pannes de disques à chaud, reconstruction, IOPS (exact pour la capacité et la tolérance ; débits simplifiés)
- ✅ Serveur Linux : console réelle (v86, noyau 6.8, démarrage et commandes réelles, clavier réel)
- ✅ Commutateur Ethernet 24 ports : apprentissage MAC, inondation, diffusion, VLAN (exact, sans STP ni trunk)
- ✅ Algorithmes de tri : bulles, insertion, sélection, rapide, fusion (comptes exacts, animation)
- ✅ Mémoire cache à ensembles, LRU, cinq motifs d'accès (exact pour un cache à une seule couche)
- ✅ Machine de Turing : incrément binaire, palindromes, addition unaire, castors affairés à 3 et 4 états (exact, sans hasard ; les résultats des castors sont recalculés par les tests : 6 uns en 14 pas, 13 uns en 107 pas)
- ⬜ Baie de brassage et onduleur (autonomie) · ⬜ Serveur : charge, température, ventilateurs · ⬜ Stockage SAN/NAS et sauvegardes
- ⬜ Automates finis · ⬜ Pipeline d'un processeur

### Télécommunications
- ✅ Liaison radio point à point (espace libre + parabole, simplifié)
- ✅ Terminal VSAT et satellite géostationnaire : azimut, élévation, distance exacts, bilan en bandes C, Ku, Ka, pluie, modcod DVB-S2 (simplifié : pluie en un seul trajet, 4 km de hauteur)
- ✅ Pont radio 5 / 24 / 60 GHz de classe airFiber : zone de Fresnel, bombement terrestre, obstacle en lame de couteau, pluie, oxygène, débit (simplifié)
- ✅ Liaison en fibre optique et OTDR : budget de puissance de modules 10 Gbit/s, soudures, connecteurs, trace, cassure (la dispersion n'est pas modélisée : signalée seulement par la portée normalisée)
- ✅ Antenne réseau à pointage électronique : facteur de réseau, dépointage, pondération, lobes de réseau (exact pour un réseau linéaire d'éléments isotropes)
- ✅ Modulation numérique et bruit (BPSK à 64-QAM, canal gaussien, théorie + simulation)
- ✅ Codage de canal : répétition ×3 et ×5, Hamming (7,4), BPSK sur canal gaussien à décision dure (taux d'erreur exact par somme binomiale et énumération, mesure par Monte-Carlo ; syndrome de Hamming à la main) ; pas de décision souple ni de codes convolutifs
- ⬜ Antenne parabolique et cornet : diagramme 3D · ⬜ Station de base 4G/5G et couverture · ⬜ Réflectomètre de câble coaxial et analyseur de spectre · ⬜ Multiplexage, OFDM, WDM

### Réseaux
- ✅ Réseau routé avec pannes (Dijkstra)
- ✅ Adressage IPv4 et sous-réseaux CIDR (exact)
- ✅ Routeur Linux à vraies commandes (v86 : ip, route, ifconfig, sysctl, arp, ping s'exécutent dans le vrai noyau ; ce noyau n'a pas de filtrage de paquets netfilter, donc pas d'iptables)
- ✅ Pare-feu à règles : ordre des règles, politique par défaut, suivi de connexion (modèle TypeScript testé, pas du netfilter)
- ✅ Contrôle de congestion TCP Reno (simplifié : un seul flux, pertes par débordement du tampon)
- ✅ File d'attente d'un routeur : M/M/1 et M/M/1/K, vraie simulation à événements discrets (exacte en régime permanent ; démarrage à vide, une seule file, arrivées de Poisson et services exponentiels)
- ⬜ OSPF et BGP

### Cybersécurité
- ✅ Coffre à code, force brute (entropie)
- ✅ Chiffrement RSA (exact, très petits nombres : pédagogique)
- ✅ Empreinte SHA-256 et effet d'avalanche (vrai SHA-256, vérifié sur les vecteurs officiels)
- ✅ Chiffrements de César et de Vigenère, analyse de fréquences et indice de coïncidence
- ⬜ Analyse de journaux d'intrusion

### Bâtiment
- ✅ Poutre en flexion (Euler-Bernoulli, petites déformations, poids propre négligé : simplifié)
- ✅ Treillis de Warren : efforts des barres par l'équilibre des nœuds (exact pour un treillis isostatique à articulations parfaites)
- ✅ Flambement d'un poteau : charge d'Euler, écrasement, appuis (acier ; section carrée pleine)
- ✅ Thermique d'une paroi multicouche (conduction 1D en régime permanent, R, U, profil de température, point de rosée de Magnus ; pas de Glaser ni de pont thermique : simplifié)
- ✅ Poutre en béton armé (flexion simple à l'ELU, bloc rectangulaire de l'Eurocode 2, ductilité, fissuration ; ni effort tranchant ni flèche réglementaire : simplifié)
- ✅ Ensoleillement d'une façade (déclinaison de Cooper, hauteur et azimut en heure solaire vraie, éclairement ASHRAE par ciel clair, ombre d'un débord : géométrie exacte, ciel d'ordre de grandeur)

## Réalisme des instruments

Un équipement peut être **fonctionnel** (le calcul est juste, la forme est schématique) ou **réaliste** (il ressemble à l'instrument de paillasse : matières, verrerie, appareils de mesure, afficheurs). Pièces communes : `src/labs/parts.ts` ; matières (verre, liquide, métal, plastique) : `BuildCtx` dans `kit.ts`.

**Les 57 équipements ont des pièces saisissables** (souris ou pincement) : un bouton se tourne en le glissant, un levier ou un curseur se tire, un interrupteur, une bascule ou un câble se touche. Lot 9 : dosage, pendule, lentille. Lot 11 : tous les autres (circuit RLC sur platine avec générateur et oscilloscope, presse d'essai avec comparateur, thermocycleur PCR, bras robot industriel, molécule, ADN, orrery, banc de tuyère, atelier d'amphore, planétaire de Hohmann, carte UAL à bascules, liaison radio, analyseur de modulation, réseau à câbles RJ45, tableau de bits CIDR, coffret RSA, porte de coffre). Lot 14 : serveur RAID, commutateur, VSAT, pont radio, fibre et OTDR, antenne réseau. Lot 15 : plan incliné, rail à coussin d'air, redresseur, transistor, serveur Linux. Phase B : oscilloscope, GBF, multimètre, alimentation, RLC-mètre (boutons rotatifs et poussoirs). Lot 16 : bras à pince, routeur Linux et 19 instruments de paillasse à grand écran (gabarit `bench.ts`) : chacun a un écran de mesures et une maquette 3D animée par le même modèle de calcul (moteur et volant, piston et molécules, banc d'optique, bain thermostaté, pile à deux béchers, spectrophotomètre, plateau de pois, bocaux de billes, fusée sur sa rampe, compteur Geiger, barres à trier, carte mère, lien et routeur, mur pare-feu, panneau de 256 voyants, disque à chiffrer, pont, machine d'essai, robot dans son arène). Pièces saisissables sur la maquette : la tige du piston et le disque de chiffrement. Un équipement sans pièce saisissable est refusé par le test du catalogue.

## Avancement

| Lot | Contenu | État |
|---|---|---|
| 6 | 10 équipements, 9 laboratoires | livré |
| 7 | + 10 équipements, + Physique et Bâtiment (20 / 11) | livré |
| 9 | salle réaliste, panneau de commande 3D, 3 instruments réalistes | livré |
| 11 | les 17 autres instruments refaits en réaliste, avec pièces saisissables | livré |
| 14 | + 6 équipements d'informatique et de télécoms (26 au total) ; recherche de technologies : [technologies-realisme.md](technologies-realisme.md) | livré |
| 15 | + 5 équipements sur trois vrais moteurs : Rapier (plan incliné, chocs), ngspice (redresseur, transistor), v86 (serveur Linux) ; boutons rotatifs qui se tournent | livré |
| 16 | + 21 équipements (52 au total) : bras robot à pince sous Rapier, routeur Linux à vraies commandes (v86), pare-feu à règles, et 19 instruments dans les 11 laboratoires | livré |
| A | moteur de mesure (GUM : incertitudes, étalonnage, erreurs de manipulation), cahier de mesures CSV, dosage branché | livré |
| B | + 5 instruments de paillasse d'électronique (57 au total) : oscilloscope 4 voies, GBF 50 Ω, multimètre, alimentation CV/CC, RLC-mètre | livré |
| C | classes virtuelles : classes à code, devoirs guidé / libre / évaluation, rendus avec cahier de mesures et journal, notation par critères fixés par l'enseignant, export CSV, compte rendu imprimable | livré |
| D | salle de TP partagée sans avatars : paillasses en direct, main levée, suivi et dépannage, projection à la classe | livré (classe, pas centaines d'étudiants) |
| E1 | bibliothèque de 19 TP d'électronique (corrigé calculé par le modèle, points laissés à l'enseignant) | livré, à faire relire |
| E2 | + 6 instruments de mesure de base (63 au total) : pied à coulisse, micromètre, balance, thermomètres, pH-mètre, conductimètre ; 19 TP de plus (38 au total) | livré, à faire relire |
| E3 | + 3 instruments d'optique (66 au total) : banc d'optique de 2 m, goniomètre à réseau, interféromètre de Michelson ; 14 TP de plus (52 au total) | livré, à faire relire |
| E4 | + 3 instruments (69 au total) : spectrophotomètre UV-visible, viscosimètre à chute de bille, calorimètre ; 13 TP de plus (65 au total) | livré, à faire relire |
| E5 | + 3 instruments de mécanique (72 au total) : ressort, chute libre à chronomètre électronique, pendule de torsion ; 12 TP de plus (77 au total) | livré, à faire relire |
| E6 | + 3 instruments d'électricité et de magnétisme (75 au total) : pont de Wheatstone, bobines de Helmholtz avec teslamètre et boussole, transformateur ; 12 TP de plus (89 au total) | livré, à faire relire |
| E7 | + 3 instruments de chimie avancée (78 au total) : dosage potentiométrique redox, polarimètre avec inversion du saccharose, chromatographie sur couche mince ; 12 TP de plus (101 au total) | livré, à faire relire |
| E8 | + 3 instruments de biologie (81 au total) : microscope avec réticule, électrophorèse sur gel, croissance bactérienne ; 12 TP de plus (113 au total) | livré, à faire relire |
| E13 | + 3 instruments (96 au total) : bras à 6 axes (cinématique directe et singularités), bras à 6 axes (cinématique inverse, 8 configurations), lidar 2D (robotique) ; 12 TP de plus (173 au total) | livré, à faire relire |
| E14 | + 3 instruments (99 au total) : circuit de Kirchhoff (physique), champ électrique de deux charges (physique), équilibre chimique (chimie) ; 12 TP de plus (185 au total) | livré, à faire relire |
| E12 | + 3 instruments (93 au total) : rentrée atmosphérique, couverture d'un satellite, constellation de Walker (spatial) ; 12 TP de plus (161 au total) | livré, à faire relire |
| E11 | + 3 instruments (90 au total) : stratigraphie, photogrammétrie d'un site, tesson de poterie (archéologie) ; 12 TP de plus (149 au total) | livré, à faire relire |
| E10 | + 3 instruments (87 au total) : paroi thermique, poutre en béton armé, ensoleillement (bâtiment) ; 12 TP de plus (137 au total) | livré, à faire relire |
| E9 | + 3 instruments (84 au total) : file d'attente d'un routeur (réseaux), codage de canal (télécoms), machine de Turing (informatique) ; 12 TP de plus (125 au total) | livré, à faire relire |
| suivants | un lot = environ dix équipements ⬜ de cette liste, par ordre de priorité de l'université | à planifier avec les enseignants |
