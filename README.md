# SPATIAL AI — frontend

Interface spatiale pilotée par les mains : gestes (MediaPipe), scène 3D (Three.js), multi-écrans, hologrammes.
Projet de l'Université Numérique Cheikh Hamidou Kane. Dépôt compagnon : `spatial-ai-backend`.

**Licence : [MIT](LICENSE)** — logiciel libre : chacun peut utiliser, modifier et redistribuer ce code, y compris commercialement.

## État : phase 1 (en cours)

- **Phase 0 (validée)** : pincer le cube avec une main et le déplacer.
- **Phase 1, lot 1** : deux mains pincées sur le cube = agrandir/réduire (écartement) et tourner (angle entre les mains) ; poses stabilisées (paume ouverte, poing, index pointé) ; poing tenu 0,6 s = réinitialiser le cube.
- **Phase 1, lot 2** : socle générique d'objets. Un PDF (panneau 3D, page par balayage de la paume ouverte ou flèches du clavier) et un modèle 3D `.glb` se manipulent comme le cube. Ouverture par les boutons ou par glisser-déposer ; les fichiers restent dans le navigateur.
- **Phase 1, lot 3** : rotation 3D libre. Index pointé (autres doigts repliés) posé sur un objet 3D, puis déplacement du doigt : l'objet tourne comme une boule de commande (une largeur de zone = 270°). Un objet qui tourne seul s'arrête dès qu'on le touche ; le poing tenu 0,6 s le remet en place. Les documents (PDF) ne pivotent pas en 3D, pour rester lisibles. La scène n'est plus dessinée qu'une fois par image (elle l'était deux fois).
- **Phase 1, lot 4** : annotations. Bouton « Annoter » : clic sur un objet 3D pour poser une étiquette (saisie du texte), clic sur une étiquette pour la supprimer. Les étiquettes suivent l'objet, restent lisibles, se mettent en évidence quand le curseur de la main s'en approche. Export / import en `.json` (format versionné et validé, voir [docs/cas-d-usage.md](docs/cas-d-usage.md)). Les documents PDF n'en reçoivent pas.
- **Phase 1, lot 5** : calibration de la zone de contrôle. Le rectangle en pointillés sur l'aperçu de la caméra est la zone de la main qui couvre tout l'écran. Bouton « Calibrer la zone » : pincer au coin haut-gauche puis au coin bas-droite de la zone où l'on est à l'aise (à la longueur de son bras, assis ou debout) ; une zone trop petite est refusée. Mémorisée dans le navigateur seulement (rien n'est envoyé), « Zone par défaut » la remet. Échap annule.
- **Phase 1, lot 6 : laboratoires virtuels fournis par la plateforme.** Bouton « Laboratoires » : 9 laboratoires, 10 équipements au catalogue, rien à ouvrir. On pose un équipement, on règle ses paramètres, on lit les mesures en direct, et on le manipule comme n'importe quel objet (saisir, tourner, agrandir, annoter). Les modèles sont générés par le code (aucun fichier, aucune licence tierce) et chaque mesure vient d'un modèle de calcul testé contre des valeurs de référence. Chaque modèle annonce ses hypothèses (gaz parfait, espace libre…) dans son énoncé et dans [docs/catalogue-labos.md](docs/catalogue-labos.md) ; aucun n'est certifié pour de la conception réelle. Liste et contenu : [docs/cas-d-usage.md](docs/cas-d-usage.md). Ajouter un équipement = un fichier dans `src/labs/equipment/` + une ligne dans `src/labs/catalog.ts`.
- **Phase 1, lot 7 : le catalogue passe à 20 équipements dans 11 laboratoires** (nouveaux : Physique et Bâtiment). Pendule, circuit RLC, lentille, transfert de Hohmann, dosage acide-base, PCR, modulation numérique, adressage IPv4, RSA, poutre en flexion. Chaque modèle de calcul est vérifié contre des valeurs de référence (94 tests dédiés) et son niveau de précision est documenté dans [docs/catalogue-labos.md](docs/catalogue-labos.md), avec l'inventaire complet du matériel visé pour chaque laboratoire.
- **Phase 1, lot 8 : une vraie page d'accueil.** `/` est un accueil responsive (bandeau, héros avec aperçu 3D en direct, catalogue filtrable avec vignettes réelles, étapes) ; le laboratoire est sur `/lab.html`, et `lab.html?poser=<équipement>` pose directement un équipement (lien utilisé par les cartes du catalogue). 35 Ko avant l'événement `load`, pas de décalage de mise en page, menu mobile, `prefers-reduced-motion` respecté. Étude des plateformes de référence (Labster, PraxiLabs, VRLab Academy, PhET, Raista, Marghani Labs) et des technologies : [docs/etude-plateformes.md](docs/etude-plateformes.md).
- **Phase 1, lot 9 : un laboratoire qui ressemble à un laboratoire.** La scène n'est plus une grille sur fond noir mais une salle de travaux pratiques (paillasse en résine, faïence, fenêtre, étagère de réactifs) avec éclairage physique : environnement réfléchi, ombres douces, verre et métal. Les équipements se posent sur la paillasse. Trois équipements sont refaits comme de vrais instruments (**dosage** : potence, burette graduée à robinet, Erlenmeyer sur agitateur magnétique, pH-mètre à électrode, ordinateur d'acquisition ; **pendule** : potence, fil, masse en laiton, rapporteur transparent, chronomètre ; **banc d'optique** : profilé gradué, cavaliers, lentille en monture, écran) ; les 17 autres restent à refaire (voir [docs/catalogue-labos.md](docs/catalogue-labos.md)). Les commandes ne sont plus une page HTML posée sur l'image : un **panneau 3D flottant dans la scène** (onglets Réglages / Mesures / Expérience) se manipule à la souris comme au pincement de la main. Le HTML ne sert plus qu'à choisir l'équipement et, repliées, aux réglages accessibles au clavier. `?salle=0` revient au fond sombre (appareils modestes), `?ombres=0` coupe les ombres.
- À venir : réglage des paramètres et manipulation des pièces par geste, calques / coupe, mesure sur modèle. Couverture par discipline (physique, chimie, archéologie, informatique, robotique, télécoms, bâtiment) : voir [docs/cas-d-usage.md](docs/cas-d-usage.md).

Le HUD affiche les FPS, le temps d'inférence, la latence image→rendu et le mode de calcul. Cibles : ≥ 25 FPS, < 100 ms.

La vidéo ne quitte jamais le navigateur ; le modèle et le WASM sont servis localement (aucun CDN).

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests du moteur gestuel
npm run build
```

La caméra n'est autorisée que sur `https` ou `http://localhost`. Si le serveur de dev tourne sur une autre machine :

```bash
ssh -L 5173:localhost:5173 utilisateur@serveur   # puis ouvrir http://localhost:5173 sur ton poste
```

L'inférence s'exécute dans **ton** navigateur : les mesures reflètent donc ton matériel, pas celui du serveur.

## Test sans caméra

Avec `?debug=1`, la page expose `window.__spatial` (`stage`, `feed(mains, t)`, `freeze(bool)`) pour injecter des mains synthétiques dans le vrai moteur et la vraie scène. Cela sert aux tests de bout en bout automatiques ; ne l'active pas en production.

## Comparer les réglages

Le HUD indique le mode de calcul (GPU ou CPU) et la résolution réelle de la caméra. Par l'adresse :
`?res=360|480|720` (caméra) et `?delegate=cpu|gpu` (MediaPipe), par exemple `https://…/?res=480&delegate=gpu`.

## Aperçu HTTPS sur un VPS

La caméra exige HTTPS. `scripts/serve-static.mjs` sert la build (`dist/`) en HTTPS, lecture seule, sans dépendance :

```bash
npm run build
CERT=cert.pem KEY=key.pem ROOT=dist PORT=8443 node scripts/serve-static.mjs
```

Avec un certificat auto-signé, le navigateur affiche un avertissement à accepter une fois. Le certificat et sa clé ne sont jamais dans le dépôt.

## Structure

- `src/gesture-engine/` — points de main → événements (`pinch.*`, `hand.move`, `hand.lost`, `pose.change`, `two.start/move/end`). Indépendant du rendu et de MediaPipe. Pincement normalisé par la taille de la main, hystérésis, filtre One Euro, anti-parasites, délai de grâce.
- `src/three/` — scène : une liste d'objets de tout type, saisissables à une ou deux mains.
- `src/objects/` — types de contenu (`SceneObject`) : cube de test, PDF (`pdfjs-dist`), modèle glTF.
- `src/ui/` — barre d'outils et chargement de fichiers.
- `src/main.ts` — caméra, MediaPipe, mesures.
- `scripts/setup-assets.mjs` — (lancé par `npm install`) copie le WASM et télécharge le modèle `hand_landmarker.task` dans `public/` ; modèle MediaPipe Hand Landmarker (Google, licence Apache-2.0).

## Composants tiers

Three.js (MIT), MediaPipe Tasks Vision (Apache-2.0) et pdf.js (Apache-2.0) sont installés par npm. Le modèle `hand_landmarker.task` (Google, Apache-2.0) n'est pas redistribué dans ce dépôt : `npm install` le télécharge.
