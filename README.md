# UltraLab — frontend

Interface spatiale pilotée par les mains : gestes (MediaPipe), scène 3D (Three.js), multi-écrans, hologrammes. Application **Next.js** (React, TypeScript), exportée en site statique.
Projet de l'Université Numérique Cheikh Hamidou Kane. Dépôt compagnon : `ultralab-backend`.

**Licence : [MIT](LICENSE)** — logiciel libre : chacun peut utiliser, modifier et redistribuer ce code, y compris commercialement.

## État : phase 1 (en cours)

- **Phase 0 (validée)** : pincer le cube avec une main et le déplacer.
- **Phase 1, lot 1** : deux mains pincées sur le cube = agrandir/réduire (écartement) et tourner (angle entre les mains) ; poses stabilisées (paume ouverte, poing, index pointé) ; poing tenu 0,6 s = réinitialiser le cube.
- **Phase 1, lot 2** : socle générique d'objets (`SceneObject`). Le PDF et le modèle `.glb` de ce lot ont été retirés au lot 10 : la plateforme fournit son propre matériel.
- **Phase 1, lot 3** : rotation 3D libre. Index pointé (autres doigts repliés) posé sur un objet 3D, puis déplacement du doigt : l'objet tourne comme une boule de commande (une largeur de zone = 270°). Un objet qui tourne seul s'arrête dès qu'on le touche ; le poing tenu 0,6 s le remet en place. Les documents (PDF) ne pivotent pas en 3D, pour rester lisibles. La scène n'est plus dessinée qu'une fois par image (elle l'était deux fois).
- **Phase 1, lot 4** : annotations d'un modèle importé. Retirées au lot 10 avec l'import de fichiers.
- **Phase 1, lot 5** : calibration de la zone de contrôle. Le rectangle en pointillés sur l'aperçu de la caméra est la zone de la main qui couvre tout l'écran. Bouton « Calibrer la zone » : pincer au coin haut-gauche puis au coin bas-droite de la zone où l'on est à l'aise (à la longueur de son bras, assis ou debout) ; une zone trop petite est refusée. Mémorisée dans le navigateur seulement (rien n'est envoyé), « Zone par défaut » la remet. Échap annule.
- **Phase 1, lot 6 : laboratoires virtuels fournis par la plateforme.** Bouton « Laboratoires » : 9 laboratoires, 10 équipements au catalogue, rien à ouvrir. On pose un équipement, on règle ses paramètres, on lit les mesures en direct, et on le manipule comme n'importe quel objet (saisir, tourner, agrandir, annoter). Les modèles sont générés par le code (aucun fichier, aucune licence tierce) et chaque mesure vient d'un modèle de calcul testé contre des valeurs de référence. Chaque modèle annonce ses hypothèses (gaz parfait, espace libre…) dans son énoncé et dans [docs/catalogue-labos.md](docs/catalogue-labos.md) ; aucun n'est certifié pour de la conception réelle. Liste et contenu : [docs/cas-d-usage.md](docs/cas-d-usage.md). Ajouter un équipement = un fichier dans `src/labs/equipment/` + une ligne dans `src/labs/catalog.ts`.
- **Phase 1, lot 7 : le catalogue passe à 20 équipements dans 11 laboratoires** (nouveaux : Physique et Bâtiment). Pendule, circuit RLC, lentille, transfert de Hohmann, dosage acide-base, PCR, modulation numérique, adressage IPv4, RSA, poutre en flexion. Chaque modèle de calcul est vérifié contre des valeurs de référence (94 tests dédiés) et son niveau de précision est documenté dans [docs/catalogue-labos.md](docs/catalogue-labos.md), avec l'inventaire complet du matériel visé pour chaque laboratoire.
- **Phase 1, lot 8 : une vraie page d'accueil.** `/` est un accueil responsive (bandeau, héros avec aperçu 3D en direct, catalogue filtrable avec vignettes réelles, étapes) ; le laboratoire est sur `/lab.html`, et `lab.html?poser=<équipement>` pose directement un équipement (lien utilisé par les cartes du catalogue). 35 Ko avant l'événement `load`, pas de décalage de mise en page, menu mobile, `prefers-reduced-motion` respecté. Étude des plateformes de référence (Labster, PraxiLabs, VRLab Academy, PhET, Raista, Marghani Labs) et des technologies : [docs/etude-plateformes.md](docs/etude-plateformes.md).
- **Phase 1, lot 9 : un laboratoire qui ressemble à un laboratoire.** La scène n'est plus une grille sur fond noir mais une salle de travaux pratiques (paillasse en résine, faïence, fenêtre, étagère de réactifs) avec éclairage physique : environnement réfléchi, ombres douces, verre et métal. Les équipements se posent sur la paillasse. Trois équipements sont refaits comme de vrais instruments (**dosage** : potence, burette graduée à robinet, Erlenmeyer sur agitateur magnétique, pH-mètre à électrode, ordinateur d'acquisition ; **pendule** : potence, fil, masse en laiton, rapporteur transparent, chronomètre ; **banc d'optique** : profilé gradué, cavaliers, lentille en monture, écran) ; les 17 autres ont été refaits au lot 11 (voir [docs/catalogue-labos.md](docs/catalogue-labos.md)). Un **panneau 3D flottant dans la scène** (onglets Réglages / Mesures / Expérience) se manipule à la souris comme au pincement de la main ; l'interface ne sert qu'à choisir l'équipement et, repliés, aux réglages accessibles au clavier. `?salle=0` revient au fond sombre (appareils modestes), `?ombres=0` coupe les ombres.
- **Phase 1, lot 10 : migration vers Next.js, interface claire, pièces manipulables.** Le frontend n'est plus un ensemble de pages HTML + Vite mais une application **Next.js 16** (App Router, React 19, TypeScript, export statique) : `/` accueil, `/lab` laboratoire (`/lab?poser=<équipement>` pose directement un équipement). L'interface du laboratoire est en composants React sur un thème **clair** (barre blanche, tiroir « Matériel du laboratoire » avec vignettes, carte d'accueil, aide, diagnostic repliable) à la place du fond noir et du HUD technique ; le moteur 3D et gestuel reste du TypeScript indépendant de React (`src/lab/controller.ts`). Les boutons « Ouvrir un PDF », « Ouvrir un modèle 3D », « Cube de test », « Annoter », « Exporter / Importer les notes » et « Masquer les notes » sont supprimés, avec le code correspondant. La caméra devient facultative : tout se fait aussi **à la souris**. Les instruments réalistes ont des **pièces que l'on saisit pour de vrai** : robinet de la burette (tirer le levier verse la soude), masse du pendule (la tirer de côté fixe l'amplitude, le mouvement se fige pendant qu'on la tient) et noix de la potence (la monter allonge le fil), cavalier de l'objet et lentille du banc d'optique. Souris : glisser une pièce ; glisser l'instrument pour le déplacer ; Maj + glisser ou clic droit pour le tourner ; molette pour l'agrandir. Main : le pincement fait la même chose.
- **Phase 1, lot 11 : les 20 instruments sont réalistes et manipulables.** Les 17 instruments encore schématiques sont refaits comme de vrais appareils (circuit RLC sur platine d'essai avec générateur et oscilloscope, presse d'essai avec comparateur à cadran, thermocycleur PCR, bras robot industriel, orrery, banc de tuyère, planétaire de Hohmann, carte UAL à bascules, liaison radio, analyseur de modulation, réseau à câbles, tableau de bits CIDR, coffret RSA, porte de coffre…). Chacun a des pièces saisissables à la souris ou au pincement : boutons rotatifs (glisser), curseurs et leviers (tirer), bascules, touches et câbles (un toucher). Les étiquettes du plan 3D sont désormais sombres avec un contour blanc, lisibles sur fond clair. Le calcul et les mesures de chaque instrument sont inchangés. Le petit bloc « Réglages au clavier (accessibilité) » est conservé dans le tiroir.
- **Phase 1, lot 12 : fond réglable, repère de main lisible, comptes.** Le menu **Fond** de la barre du haut choisit la salle de TP, une couleur unie (six teintes claires + couleur libre), un quadrillé ou une image de l'utilisateur (réduite à 1920 px, gardée sur son ordinateur seulement) ; les équipements restent posés (paillasse ou sol à ombre douce). Le **repère de la main** (point visé par l'index) devient un disque avec anneau marine et halo blanc, toujours dessiné par-dessus la scène : lisible sur la salle comme sur un fond clair ou sombre ; il devient turquoise et se resserre au pincement. Le laboratoire (`/lab`) demande désormais un **compte** (e-mail + mot de passe) ; l'accueil, le catalogue et l'aperçu 3D restent publics, et l'écran de connexion montre le matériel pour donner envie de s'inscrire. Le service de comptes est dans le dépôt backend (`services/gateway`, Python standard, scrypt, session par cookie HttpOnly) ; le serveur d'aperçu lui transmet `/api/auth/*`.
- **Phase 1, lot 13 : une salle de TP par domaine, et un nouveau nom.** La plateforme s'appelle désormais **UltraLab** (nom choisi par l'université), avec une nouvelle icône : un flacon de laboratoire désigné par le repère de la main. Nom et icône sont définis une seule fois dans `src/brand.tsx`. Le menu **Fond** propose 11 salles de TP qui reflètent le vrai laboratoire de chaque domaine (`src/three/rooms.ts`) : chimie (faïence, réactifs), biologie (microscope, boîtes de Pétri, affiche d'ADN), physique (tableau de formules, masses marquées, prisme), robotique (panneau d'outils, cage grillagée, bandes de danger), ingénierie spatiale (écran de trajectoires, maquettes de fusées), informatique (baies, écrans de code, affiche binaire), réseaux (baies de brassage, câbles, topologie), télécoms (spectre électromagnétique, antenne parabolique), cybersécurité (mur d'écrans, cadenas), archéologie (poteries, caisses, coupe stratigraphique), génie civil (béton, éprouvettes, casques, plan). Par défaut la salle suit l'instrument posé (« Selon l'instrument ») ; on peut aussi en figer une. Les dépôts GitHub sont renommés `ultralab-frontend` et `ultralab-backend` (les anciennes adresses redirigent).
- **Phase 1, lot 14 : le catalogue passe à 26 équipements, avec le matériel réel des laboratoires d'informatique et de télécoms.** Nouveaux : serveur rack 2U avec grappe RAID (retrait de disques à chaud), commutateur Ethernet 24 ports (apprentissage MAC, VLAN), terminal VSAT et satellite géostationnaire (pointage, bandes C/Ku/Ka, pluie, DVB-S2), pont radio 5/24/60 GHz (zone de Fresnel, courbure terrestre, pluie, oxygène), liaison en fibre optique avec réflectomètre OTDR (soudures, connecteurs, cassure) et antenne réseau à pointage électronique. 42 tests de calcul de plus. Recherche et choix de technologies : [docs/technologies-realisme.md](docs/technologies-realisme.md).
- **Phase 1, lot 15 : trois vrais moteurs, 31 équipements, boutons qui se tournent.** **Rapier** (physique des solides) anime le plan incliné (bloc, cylindre, bille, frottement) et le rail à coussin d'air (chocs mous à élastiques) ; l'accélération et les vitesses mesurées se comparent aux formules. **ngspice** (le simulateur SPICE de l'industrie, compilé en WebAssembly) calcule le redresseur à diodes avec filtre et l'amplificateur à transistor 2N2222 : les courbes de l'oscilloscope sont celles du composant. **v86** fait démarrer un vrai Linux (noyau 6.8) dans le navigateur : journal de démarrage, invite, vraies commandes, clavier réel. Les trois sont chargés à la demande (la page du laboratoire n'en télécharge rien tant qu'on n'ouvre pas l'équipement). Les boutons rotatifs de tous les équipements se tournent maintenant comme de vrais boutons : on les saisit sur leur pourtour et on tourne ; un glissé depuis le centre fonctionne toujours. Voir [docs/technologies-realisme.md](docs/technologies-realisme.md).
- **Phase 1, lot 16 : 52 équipements, bras à pince, routeur Linux, 19 instruments de plus.** Le **bras robot à pince** est simulé par Rapier : deux doigts à moteur limité en force, des cubes qui glissent si la pince serre trop peu (masse retenue ≤ 2·μ·F/g), cinématique inverse et cycle automatique qui range les cubes dans un bac. Le **routeur Linux** démarre le vrai noyau dans v86 : `ip`, `route`, `ifconfig`, `sysctl`, `arp` et `ping` s'exécutent dans le noyau (la table de routage est réelle). **Limite assumée : l'image Linux n'a pas de netfilter, donc pas d'iptables** ; le filtrage de paquets est un modèle TypeScript testé (le « pare-feu à règles » : ordre des règles, politique par défaut, suivi de connexion). Dix-neuf instruments (gabarit `src/labs/bench.ts` : écran de mesures, pupitre à boutons rotatifs et poussoirs saisissables, et **maquette 3D animée** de l'instrument, `props-a/b/c.ts`) couvrent tous les laboratoires : asservissement PID, piston à gaz parfait et réel, fentes d'Young, cinétique et loi d'Arrhenius, pile Daniell, enzymes, croisements de Mendel, dérive génétique, fusée à étages, carbone 14, algorithmes de tri, mémoire cache, congestion TCP, SHA-256, César et Vigenère, treillis, flambement, robot mobile à ultrasons. Chaque modèle est écrit en TypeScript pur et testé (`sim4.test.ts` : 42 tests, `grasp.test.ts` : 8 tests contre le vrai Rapier ; le SHA-256 est vérifié sur les vecteurs officiels). **Non validé** : mains réelles à la caméra, appareils réels, Safari, performances sur une vraie carte graphique (essais sur rendu logiciel) ; le démarrage de Linux a été mesuré sur une machine lente (≈ 55 s), pas sur un PC normal.
- À venir : calques / coupe, mesure sur modèle, connexion UN-CHK (SSO), e-mail de vérification. Couverture par discipline (physique, chimie, archéologie, informatique, robotique, télécoms, bâtiment) : voir [docs/cas-d-usage.md](docs/cas-d-usage.md).

Le bouton « images/s · diagnostic » (coin bas-gauche, caméra active) affiche les FPS, le temps d'inférence, la latence image→rendu et le mode de calcul. Cibles : ≥ 25 FPS, < 100 ms.

La vidéo ne quitte jamais le navigateur ; le modèle et le WASM sont servis localement (aucun CDN).

## Lancer

```bash
npm install
npm run dev        # http://localhost:3000 (Next.js)
npm test           # tests du moteur gestuel, des simulations et du catalogue
npm run build      # vérifie les types puis exporte le site statique dans out/
```

La caméra n'est autorisée que sur `https` ou `http://localhost`. Si le serveur de dev tourne sur une autre machine :

```bash
ssh -L 3000:localhost:3000 utilisateur@serveur   # puis ouvrir http://localhost:3000 sur ton poste
```

L'inférence s'exécute dans **ton** navigateur : les mesures reflètent donc ton matériel, pas celui du serveur.

## Test sans caméra

Avec `?debug=1`, la page expose `window.__ultralab` (`stage`, `engine`, `controller`, `feed(mains, t)`, `freeze(bool)`) pour injecter des mains synthétiques dans le vrai moteur et la vraie scène. Cela sert aux tests de bout en bout automatiques ; ne l'active pas en production.

## Comparer les réglages

Le diagnostic indique le mode de calcul (GPU ou CPU) et la résolution réelle de la caméra. Par l'adresse :
`?res=360|480|720` (caméra) et `?delegate=cpu|gpu` (MediaPipe), par exemple `https://…/?res=480&delegate=gpu`.

## Aperçu HTTPS sur un VPS

La caméra exige HTTPS. `scripts/serve-static.mjs` sert la build (`out/`) en HTTPS (`/lab` est servi par `lab.html`), lecture seule, sans dépendance :

```bash
npm run build
CERT=cert.pem KEY=key.pem ROOT=out PORT=8443 node scripts/serve-static.mjs
```

Avec un certificat auto-signé, le navigateur affiche un avertissement à accepter une fois. Le certificat et sa clé ne sont jamais dans le dépôt.

## Structure

- `src/app/` — pages Next.js : `/` (accueil) et `/lab` (laboratoire).
- `src/components/landing/` — accueil (composants React, styles isolés sous `.landing`) ; `showcase.ts` : aperçu 3D du héros.
- `src/components/lab/` — interface claire du laboratoire (barre, tiroir de matériel, carte d'accueil, aide, diagnostic).
- `src/lab/` — `controller.ts` (scène + gestes + caméra, sans React), `store.ts` (état lu par l'interface), `calibration.ts`.
- `src/gesture-engine/` — points de main → événements (`pinch.*`, `hand.move`, `hand.lost`, `pose.change`, `two.start/move/end`). Indépendant du rendu et de MediaPipe. Pincement normalisé par la taille de la main, hystérésis, filtre One Euro, anti-parasites, délai de grâce.
- `src/three/` — scène (`stage.ts` : souris, mains, pièces saisissables), salle de TP (`room.ts`), panneau de commande 3D (`panel3d.ts`).
- `src/labs/` — catalogue d'équipements, simulations pures (`sim/`), pièces réutilisables (`parts.ts`).
- `src/objects/` — type `SceneObject`.
- `scripts/setup-assets.mjs` — (lancé par `npm install`) copie le WASM et télécharge le modèle `hand_landmarker.task` dans `public/` ; modèle MediaPipe Hand Landmarker (Google, licence Apache-2.0).

## Composants tiers

Next.js et React (MIT), Three.js (MIT), MediaPipe Tasks Vision (Apache-2.0), Rapier (Apache-2.0), eecircuit-engine (MIT, embarque ngspice, licence BSD) et v86 (BSD-2) sont installés par npm. `npm install` télécharge aussi dans `public/v86/` (non versionné) les BIOS de v86 et un noyau Linux 6.8 Buildroot (GPL-2.0) publiés par le projet v86 : ils ne sont pas redistribués dans ce dépôt. Le modèle `hand_landmarker.task` (Google, Apache-2.0) n'est pas redistribué dans ce dépôt : `npm install` le télécharge.
