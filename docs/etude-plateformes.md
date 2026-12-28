# Étude des plateformes de laboratoire virtuel (12/12/2026)

Six plateformes examinées : leurs pages ont été chargées et ouvertes dans un navigateur (structure, contenu, technologies visibles dans le code de la page et les en-têtes), puis des recherches ont été faites sur les technologies sous-jacentes. **Seul ce qui est établi est affirmé** ; quand le moteur d'une plateforme n'a pu être confirmé, c'est écrit.

## Vue d'ensemble

| Plateforme | Ce que c'est | Catalogue annoncé | Moteur des simulations | Site web (observé) |
|---|---|---|---|---|
| [Labster](https://www.labster.com/) | Laboratoires 3D immersifs pour établissements, vendus sur abonnement | 300+ labs | **Unity** : WebGL dans le navigateur (IL2CPP), casques autonomes pour la branche VR infirmière (source : [étude de cas Unity](https://unity.com/resources/labster), texte de l'éditeur) | Webflow, GSAP, Swiper, Wistia, Cloudflare |
| [PraxiLabs](https://praxilabs.com/) | Laboratoires 3D, constructeur de quiz, assistant IA « Oxi », analyses | 210+ simulations | **Non confirmé** (aucune source ne le nomme) | IIS, Bootstrap |
| [VRLab Academy](https://www.vrlabacademy.com/) | Expériences interactives, navigateur et casque (Meta Quest 3) | 240+ simulations | **Non confirmé** ; pas de mention WebXR trouvée | IIS, Bootstrap, jQuery ; expériences sur un sous-domaine |
| [PhET](https://phet.colorado.edu/fr/simulations/filter?type=html) | Simulations interactives gratuites (Université du Colorado) | 123 en HTML5 (filtre affiché) | **HTML5 + JavaScript, open source** : bibliothèques maison `scenery`, `axon`, `chipper` ([dépôts phetsims](https://github.com/phetsims/chipper)) ; contenus sous CC BY 4.0 | Cloudflare |
| [Raista](https://raista.com/fr/lab) | Cours + laboratoires (université, lycée, collège), expériences 3D (mécanique : plan incliné, pendule, machine d'Atwood…) | plusieurs laboratoires de ~7 expériences chacun | **Non confirmé** | nginx |
| [Marghani Labs](https://marghani.com/) | Physique-chimie, du lycée à l'agrégation ; « 100+ expériences réalistes » avec erreurs systématiques/aléatoires et défauts du matériel, mesures et incertitudes ; « mode ville » 3D | 100+ | **Non confirmé** (un canevas sur la page des ateliers) | LiteSpeed, PHP |

## Ce que chaque plateforme fait de mieux

- **Labster** : l'accueil. Message centré sur le résultat pour l'étudiant (confiance, persistance), chiffres et témoignages d'établissements, mise en correspondance avec le programme (syllabus, manuels), **intégration au LMS** (Moodle, Blackboard, Canvas, Sakai) sans quitter le cours.
- **PraxiLabs** : l'offre pour l'enseignant : quiz personnalisables liés aux expériences, rapports de performance, assistant de laboratoire, démarrage en trois étapes, bibliothèque présentée par discipline. Intégration LMS annoncée en ~24 h (LTI, selon des fiches tierces).
- **VRLab Academy** : même contenu sur navigateur et casque.
- **PhET** : la pédagogie de la simulation (paramètres, graphiques en direct), le tout libre et traduit dans de nombreuses langues ; filtrage fin du catalogue.
- **Raista** : un catalogue organisé par niveau (université / lycée / collège) et par laboratoire.
- **Marghani Labs** : le réalisme de la mesure : **incertitudes et défauts d'instruments**, au cœur de la formation à l'agrégation. C'est l'idée la plus transposable pour une université.

## Technologies qui permettent de bâtir cette plateforme

| Besoin | Choix retenu / proposé | Pourquoi | Source / statut |
|---|---|---|---|
| Rendu 3D dans le navigateur | **Three.js (WebGL)**, TypeScript | Déjà en place ; léger et libre, aucun moteur propriétaire. Unity WebGL (choix de Labster) donne un rendu riche mais des paquets lourds et une chaîne d'outils fermée | en production dans ce dépôt |
| Mains et gestes | **MediaPipe** dans le navigateur | Local, sans serveur, sans envoi de vidéo | en production |
| Casques (VR/AR) | **WebXR** + suivi des mains (Three.js ou Babylon.js l'exposent) | Meta documente le suivi des mains en WebXR sur Quest ; la spécification W3C « Hand Input » est encore en brouillon (version 2024 trouvée) | [Meta](https://developers.meta.com/horizon/documentation/web/webxr-hands/), [W3C](https://www.w3.org/TR/2024/WD-webxr-hand-input-1-20240605) ; phase 8 |
| Modèles de calcul | TypeScript pur, testé contre des valeurs de référence (approche de PhET : logique de simulation séparée du rendu) | Vérifiable, réutilisable côté serveur | 303 tests |
| Mécanique, collisions | Moteur physique en WebAssembly (par exemple Rapier) | Précision et performance sur des scènes de solides | proposé, non étudié ici |
| Calcul scientifique | Pyodide (Python dans le navigateur) | Déjà utilisé dans la plateforme d'examens de l'université | proposé |
| Lancement depuis Moodle et notes | **LTI 1.3 Advantage** : Assignment and Grade Services (retour des notes), Names and Role Provisioning, Deep Linking | C'est la voie qui renvoie les notes au carnet Moodle ; les notes sont synchronisées par tâche planifiée (30 min par défaut) | [documentation Moodle](https://docs.moodle.org/en/Publish_as_LTI_tool) ; phase prochaine |
| Suivi des actions de l'étudiant | xAPI (événements d'activité) | Complète les notes par la trace des manipulations ; SCORM sert surtout à empaqueter | proposé |
| Faible débit, hors ligne | PWA (service worker), images WebP, chargement différé | Contexte d'une université numérique avec réseaux variables | accueil déjà léger : 35 Ko avant l'événement `load` |
| Scènes et matériel lourds | glTF + compression, chargement à la demande | Même principe que les « Addressables » de Unity | proposé |

## Ce qui a été repris pour cette plateforme

- **Accueil** (fait) : bandeau d'annonce, en-tête fixe avec menu et bouton d'action, héros sombre avec titre mis en valeur et aperçu 3D **en direct** (à la place d'une vidéo), chiffres clés, cartes pastel alternées, section « à l'intérieur des laboratoires », trois portes d'entrée, étapes numérotées, bibliothèque filtrable par discipline, pied de page. Structure inspirée de Labster et PraxiLabs ; textes, illustrations, couleurs et vignettes sont les nôtres. Les couleurs violettes de PraxiLabs n'ont pas été reprises.
- **Honnêteté du contenu** : aucun logo de partenaire ni témoignage inventé ; les chiffres affichés sont ceux du catalogue réel.

## Idées à ajouter ensuite (par ordre de valeur pour l'université)

1. **Incertitudes et défauts du matériel** (idée de Marghani Labs) : moteur livré (phase A, `metrology.ts`), branché sur le dosage ; reste à le brancher instrument par instrument (phase B).
2. **LTI 1.3 vers Moodle** : lancer un équipement depuis un cours, renvoyer une note.
3. **Énoncés notés (TP)** : l'enseignant fixe un objectif mesurable (« Δv à 1 % près »), la plateforme vérifie et note.
4. **Constructeur de quiz** lié à un équipement et rapports pour l'enseignant (PraxiLabs, Labster).
5. **Mise en correspondance avec le programme** : trouver les équipements d'un cours (Labster).
6. **Casques via WebXR** (VRLab Academy), après le multi-écrans.
7. **Plusieurs langues** (PhET).

## Limites de cette étude

- Les pages n'ont pas été explorées au-delà de leur accueil et de leur catalogue ; les simulations elles-mêmes (derrière un compte) n'ont pas été ouvertes. Le moteur de PraxiLabs, VRLab Academy, Raista et Marghani Labs reste **inconnu**.
- Les chiffres de catalogue sont ceux annoncés par chaque site à la date de l'étude.
- Les propos sur Labster/Unity viennent d'un texte de l'éditeur Unity, pas d'une documentation d'ingénierie de Labster.

## Compléments du 28/12/2026 (plan classes virtuelles)

- **Marghani** : Prépas Physique (cours, mode ville, 50 simulations avec incertitudes) et Marghani Labs (17 labos supérieurs, environ 500 TP, modes guidé / libre / ECE / concours / oral). Pas de système de classe visible : le professeur projette ou fait refaire un TP.
- **Labster** : LTI 1.3 (lancement profond, notes et listes synchronisées). **Go-Lab / Graasp** : espaces d'investigation guidés, plus de 600 labos. **LabsLand** : matériel réel (FPGA, robot Arduino) piloté à distance ; l'université peut héberger ses propres bancs. **Falstad CircuitJS** (GPLv2) et **Tinkercad Circuits** : simulation de circuits dans le navigateur. **xAPI** pour la trace des manipulations, LTI 1.3 pour les notes ; SCORM est trop pauvre pour des simulations.
- **Non étudiés** (aucune information trouvée) : Pivot Interactives, Beyond Labz.
