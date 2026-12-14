# Réalisme des équipements : ce que font les autres, ce que nous utilisons

Objectif : que l'étudiant retrouve devant l'écran ce qui se passe physiquement dans un laboratoire. Cette page garde la recherche (décembre 2026) et les choix. Les sources sont des pages publiques ; les résultats de recherche étaient souvent minces, ce qui est dit quand c'est le cas.

## Ce que font les plateformes de référence

- **Labster, PraxiLabs** : simulations scénarisées de sciences (physique, chimie, biologie, quelques sujets d'ingénierie). Aucune trace de laboratoires de réseaux ou de télécommunications dans leurs catalogues publics : c'est un espace libre pour UltraLab.
- **Cisco Packet Tracer** : *simulateur* gratuit pour les étudiants de l'académie Cisco ; il imite des commandes, pas de vrais systèmes. **GNS3, EVE-NG, Cisco Modeling Labs** : *émulateurs* qui font tourner de vraies images de routeurs. Réaliste, mais les images de Cisco ne sont pas redistribuables et il faut des serveurs.
- **LabsLand** et les laboratoires distants : de vrais instruments pilotés à distance (non repris ici : il faudrait du matériel physique).

## Les technologies retenues et celles qui sont proposées

| Besoin | Technologie | État |
|---|---|---|
| Phénomène physique ou protocole | **Modèles de calcul en TypeScript pur**, vérifiés par des tests contre des valeurs de référence (formules des normes et des manuels) | **utilisé**, tous les équipements |
| Rendu 3D réaliste | Three.js : matériaux physiques, verre, métal, réflexions, ombres ; écrans dessinés en canevas (OTDR, tables, afficheurs) | **utilisé** |
| Mains | MediaPipe : pincement pour saisir une pièce réelle (bouton, levier, disque, câble) | **utilisé** |
| Corps rigides (chocs, plan incliné, bras robot, effondrement) | **Rapier** (Rust compilé en WebAssembly, Apache-2.0) ou cannon-es (JavaScript, MIT) | **proposé**, à décider |
| Circuits analogiques réels (diode, transistor, amplificateur) | **ngspice en WebAssembly** (projet EEcircuit, MIT) : un vrai simulateur SPICE dans le navigateur, sans serveur | **proposé**, à décider |
| Vraie ligne de commande Linux d'un serveur ou d'un routeur | **v86** (émulateur x86 en WebAssembly, BSD-2) : démarrage de 10 à 30 s, systèmes 32 bits seulement, image de plusieurs Mo | **proposé**, à décider |
| Commandes de routeur et de commutateur (Cisco-like) | Interpréteur écrit pour UltraLab sur nos modèles de protocoles (pas d'image Cisco) | **proposé** |

Ce qui est **réel** dans les six équipements du lot 14 :

- RAID : tolérance exacte aux pannes de chaque niveau ; reconstruction et taux d'erreur de lecture calculés.
- Commutateur : algorithme d'apprentissage et d'inondation d'un vrai pont Ethernet (IEEE 802.1D), cloisonnement par VLAN.
- VSAT : géométrie exacte de l'orbite géostationnaire, bilan de liaison, tableau des modulations DVB-S2 (ETSI EN 302 307).
- Pont radio : première zone de Fresnel, rayon terrestre effectif 4/3, perte par lame de couteau, pluie et oxygène (ordres de grandeur de l'UIT-R P.530 et P.838). Les ordres de grandeur du matériel viennent des fiches publiques des ponts de classe airFiber : environ 1 Gbit/s et jusqu'à 100 km en 5 GHz, environ 3,8 Gbit/s sur 2 km en 60 GHz.
- Fibre : atténuations typiques de la fibre G.652 (0,35 dB/km à 1310 nm, 0,22 dB/km à 1550 nm), budgets des modules 10 Gbit/s de l'IEEE 802.3ae, perte de 0,1 dB par soudure et 0,5 dB par paire de connecteurs, trace OTDR.
- Antenne réseau : facteur de réseau exact d'une rangée d'éléments isotropes, fenêtre de Hamming.

Limites dites à l'écran ou dans le catalogue : pluie sur un seul trajet, dispersion de la fibre non modélisée, éléments d'antenne isotropes, pas de STP ni de trunk 802.1Q sur le commutateur.

## Matériel prévu ensuite (par priorité proposée)

- **Informatique** : baie de brassage, onduleur, routeur et pare-feu à ACL, serveur (charge, température), stockage SAN/NAS, mémoire cache, pipeline de processeur, cartes Arduino et capteurs.
- **Télécommunications** : parabole et cornet (diagramme 3D), station de base 4G/5G, analyseur de spectre, réflectomètre coaxial, WDM, OFDM, convertisseur et amplificateur (LNB, HPA).
- **Réseaux** : routage dynamique (RIP, OSPF), NAT, files d'attente, congestion TCP, Wi-Fi (canaux, interférences), point d'accès.
- **Cybersécurité** : hachage, sniffer de paquets, pare-feu, journaux d'intrusion.
- **Physique, chimie, biologie, robotique, spatial, bâtiment, archéologie** : oscilloscope et générateur de fonctions, spectromètre, microscope, centrifugeuse, électrophorèse, bras à 6 axes, robot mobile, fusée multi-étages, treillis, théodolite et stratigraphie. L'inventaire détaillé est dans [catalogue-labos.md](catalogue-labos.md).

## Décisions qui appartiennent à l'université

Rapier, ngspice-WebAssembly et v86 ajoutent des dépendances de plusieurs Mo et un temps de chargement : ils ne sont pas intégrés sans accord. Les trois sont libres de droits.
