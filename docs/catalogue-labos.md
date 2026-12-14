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
- ⬜ Bras à 6 axes et cinématique inverse · ⬜ Robot mobile différentiel · ⬜ Capteurs (ultrason, lidar 2D) · ⬜ Asservissement PID d'un moteur

### Physique
- ✅ Pendule simple (Runge-Kutta 4, exact aux erreurs numériques près)
- ✅ Circuit RLC série (régime sinusoïdal, exact)
- ✅ Lentille mince, banc d'optique (paraxial, simplifié : pas d'aberrations)
- ⬜ Piston à gaz (gaz parfait / van der Waals) · ⬜ Plan incliné et collisions · ⬜ Ondes : interférences, diffraction · ⬜ Circuits en courant continu (Kirchhoff), diode, transistor · ⬜ Champ électrique et magnétique

### Spatial
- ✅ Orbite autour du Soleil (Kepler, exact)
- ✅ Moteur-fusée, tuyère de Laval (isentropique 1D, γ constant : simplifié)
- ✅ Transfert de Hohmann et équation de Tsiolkovsky (deux impulsions instantanées : simplifié)
- ⬜ Fusée multi-étages et ascension · ⬜ Rentrée atmosphérique · ⬜ Couverture d'un satellite (LEO, GEO, Molniya) · ⬜ Constellation

### Chimie
- ✅ Molécules : eau, CO₂, méthane, ammoniac (géométrie expérimentale)
- ✅ Dosage acide-base à la burette (exact à 25 °C, solutions diluées)
- ⬜ Piston de gaz réel · ⬜ Cinétique chimique et équilibre · ⬜ Pile électrochimique · ⬜ Spectres (IR, UV-visible) · ⬜ Verrerie et mélanges

### Biologie
- ✅ ADN, double hélice (forme B)
- ✅ Thermocycleur PCR, série de dilutions (logistique, simplifié)
- ⬜ Génétique : croisements de Mendel, Hardy-Weinberg · ⬜ Croissance bactérienne · ⬜ Enzymes (Michaelis-Menten) · ⬜ Électrophorèse sur gel · ⬜ Transcription et traduction

### Archéologie
- ✅ Amphore, mesure de capacité (volume de révolution)
- ⬜ Datation au carbone 14 · ⬜ Stratigraphie et coupe · ⬜ Mesure et photogrammétrie d'un site · ⬜ Typologie de poteries

### Informatique
- ✅ Unité arithmétique et logique 8 bits (exact)
- ⬜ Algorithmes de tri (comparaisons, échanges) · ⬜ Mémoire cache · ⬜ Automates et machine de Turing · ⬜ Pipeline d'un processeur

### Télécommunications
- ✅ Liaison radio point à point (espace libre + parabole, simplifié)
- ✅ Modulation numérique et bruit (BPSK à 64-QAM, canal gaussien, théorie + simulation)
- ⬜ Réseau d'antennes et diagramme de rayonnement · ⬜ Bilan de liaison en fibre optique · ⬜ Multiplexage, OFDM · ⬜ Codage correcteur d'erreurs

### Réseaux
- ✅ Réseau routé avec pannes (Dijkstra)
- ✅ Adressage IPv4 et sous-réseaux CIDR (exact)
- ⬜ File d'attente M/M/1 · ⬜ Contrôle de congestion TCP · ⬜ Pare-feu et listes de contrôle · ⬜ VLAN

### Cybersécurité
- ✅ Coffre à code, force brute (entropie)
- ✅ Chiffrement RSA (exact, très petits nombres : pédagogique)
- ⬜ Hachage et effet d'avalanche (SHA-256) · ⬜ Chiffrements classiques et analyse de fréquences · ⬜ Analyse de journaux d'intrusion

### Bâtiment
- ✅ Poutre en flexion (Euler-Bernoulli, petites déformations, poids propre négligé : simplifié)
- ⬜ Treillis · ⬜ Flambement d'un poteau (Euler) · ⬜ Thermique d'une paroi · ⬜ Béton armé · ⬜ Ensoleillement

## Réalisme des instruments

Un équipement peut être **fonctionnel** (le calcul est juste, la forme est schématique) ou **réaliste** (il ressemble à l'instrument de paillasse : matières, verrerie, appareils de mesure, afficheurs). Pièces communes : `src/labs/parts.ts` ; matières (verre, liquide, métal, plastique) : `BuildCtx` dans `kit.ts`.

| Réaliste (lot 9) | Reste à refaire |
|---|---|
| dosage acide-base, pendule simple, lentille sur banc d'optique | circuit RLC (platine d'essai + oscilloscope), poutre en flexion (presse d'essai), thermocycleur PCR, molécule, ADN, bras robot, transfert de Hohmann, orbite, tuyère, amphore, ALU, liaison radio, modulation, réseau, sous-réseaux, RSA, coffre |

## Avancement

| Lot | Contenu | État |
|---|---|---|
| 6 | 10 équipements, 9 laboratoires | livré |
| 7 | + 10 équipements, + Physique et Bâtiment (20 / 11) | livré |
| 9 | salle réaliste, panneau de commande 3D, 3 instruments réalistes | livré ; 17 instruments à refaire |
| suivants | un lot = environ dix équipements ⬜ de cette liste, par ordre de priorité de l'université | à planifier avec les enseignants |
