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
| Corps rigides (chocs, plan incliné, bras robot, effondrement) | **Rapier** (Rust compilé en WebAssembly, Apache-2.0), pas de 1/120 s | **utilisé** (lot 15) : plan incliné, rail à coussin d'air ; bras robot à venir |
| Circuits analogiques réels (diode, transistor, amplificateur) | **ngspice 45 en WebAssembly** (projet EEcircuit, MIT) : un vrai simulateur SPICE dans le navigateur, sans serveur | **utilisé** (lot 15) : redresseur, amplificateur à transistor |
| Vraie ligne de commande Linux d'un serveur ou d'un routeur | **v86** (émulateur x86 en WebAssembly, BSD-2) : démarrage de 15 à 50 s selon la machine, systèmes 32 bits seulement, noyau de 10 Mo | **utilisé** (lot 15) : serveur Linux ; routeur à venir |
| Commandes de routeur et de commutateur (Cisco-like) | Interpréteur écrit pour UltraLab sur nos modèles de protocoles (pas d'image Cisco) | **proposé** |

Ce qui est **réel** dans les six équipements du lot 14 :

- RAID : tolérance exacte aux pannes de chaque niveau ; reconstruction et taux d'erreur de lecture calculés.
- Commutateur : algorithme d'apprentissage et d'inondation d'un vrai pont Ethernet (IEEE 802.1D), cloisonnement par VLAN.
- VSAT : géométrie exacte de l'orbite géostationnaire, bilan de liaison, tableau des modulations DVB-S2 (ETSI EN 302 307).
- Pont radio : première zone de Fresnel, rayon terrestre effectif 4/3, perte par lame de couteau, pluie et oxygène (ordres de grandeur de l'UIT-R P.530 et P.838). Les ordres de grandeur du matériel viennent des fiches publiques des ponts de classe airFiber : environ 1 Gbit/s et jusqu'à 100 km en 5 GHz, environ 3,8 Gbit/s sur 2 km en 60 GHz.
- Fibre : atténuations typiques de la fibre G.652 (0,35 dB/km à 1310 nm, 0,22 dB/km à 1550 nm), budgets des modules 10 Gbit/s de l'IEEE 802.3ae, perte de 0,1 dB par soudure et 0,5 dB par paire de connecteurs, trace OTDR.
- Antenne réseau : facteur de réseau exact d'une rangée d'éléments isotropes, fenêtre de Hamming.

Limites dites à l'écran ou dans le catalogue : pluie sur un seul trajet, dispersion de la fibre non modélisée, éléments d'antenne isotropes, pas de STP ni de trunk 802.1Q sur le commutateur.

## Poids et chargement (lot 15)

Les trois moteurs sont des modules séparés, chargés seulement quand on ouvre un équipement qui en a besoin : la page du laboratoire n'en télécharge rien. Tailles : Rapier ≈ 4 Mo, ngspice ≈ 20 Mo (avant compression), v86 ≈ 2,5 Mo + noyau Linux 10 Mo.

## Ce que le lot 15 montre, mesuré

- Plan incliné (Rapier) : à 30° sans frottement, 4,90 m/s² mesurés, soit g·sin 30° ; la bille mesure 3,50 m/s², soit 5/7·g·sin 30°. Avec frottement, le solveur de contact s'écarte de la loi de Coulomb de 10 à 15 % : l'écart est visible à l'écran, valeur théorique à côté de la valeur mesurée.
- Rail à coussin d'air (Rapier) : choc élastique de masses égales, les vitesses s'échangent ; choc mou, les chariots repartent à p/(m₁+m₂) ; la quantité de mouvement se conserve.
- Redresseur et transistor (ngspice) : chute de la diode, ondulation proche de Vmax/(R·f·C), pont qui divise l'ondulation par deux, Schottky qui chute moins, saturation et écrêtage du transistor ; 11 tests contre le simulateur réel.
- Serveur Linux (v86) : noyau 6.8.12, journal de démarrage, invite, commandes « uname -a », « ls / »… Le système repart de zéro à chaque allumage (rien n'est conservé entre deux allumages).

## Matériel prévu ensuite (par priorité proposée)

- **Informatique** : baie de brassage, onduleur, routeur et pare-feu à ACL, serveur (charge, température), stockage SAN/NAS, mémoire cache, pipeline de processeur, cartes Arduino et capteurs.
- **Télécommunications** : parabole et cornet (diagramme 3D), station de base 4G/5G, analyseur de spectre, réflectomètre coaxial, WDM, OFDM, convertisseur et amplificateur (LNB, HPA).
- **Réseaux** : routage dynamique (RIP, OSPF), NAT, files d'attente, congestion TCP, Wi-Fi (canaux, interférences), point d'accès.
- **Cybersécurité** : hachage, sniffer de paquets, pare-feu, journaux d'intrusion.
- **Physique, chimie, biologie, robotique, spatial, bâtiment, archéologie** : oscilloscope et générateur de fonctions, spectromètre, microscope, centrifugeuse, électrophorèse, bras à 6 axes, robot mobile, fusée multi-étages, treillis, théodolite et stratigraphie. L'inventaire détaillé est dans [catalogue-labos.md](catalogue-labos.md).

## Décision prise

L'utilisateur a validé l'emploi de Rapier, ngspice-WebAssembly et v86 (14/12). Les trois sont libres de droits ; le noyau Linux est sous GPL-2.0, fourni par le projet v86.

## Lot 16 : ce qui est réel et ce qui est un modèle

| Équipement | Technologie | Remarque |
|---|---|---|
| Bras robot à pince | Rapier (réel) | doigts sur liaisons prismatiques à moteur limité en force ; la masse retenue suit 2·μ·F/g (mesuré par test) |
| Routeur Linux | v86 + noyau Linux 6.8 (réel) | `ip`, `route`, `ifconfig`, `sysctl`, `arp`, `ping` : tables et interfaces du vrai noyau. Pas de netfilter dans l'image : pas d'iptables |
| Pare-feu à règles | modèle TypeScript | ordre des règles, politique, suivi d'état ; n'exécute pas de vrai pare-feu |
| 19 instruments à écran | modèles TypeScript testés | équations de manuel (gaz, Arrhenius, Nernst, Michaelis-Menten, Tsiolkovsky, Euler…), vrai SHA-256 |

Pour un vrai iptables / nftables il faudrait un noyau construit avec netfilter (Buildroot) : décision à prendre avec l'université (taille de l'image et durée de construction).
