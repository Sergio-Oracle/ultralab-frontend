# Salle de TP partagée (phase D)

Une salle en direct par classe, sans avatars : on ne voit pas des personnages, on voit des **paillasses**. Canal propre (SSE + POST) servi par la passerelle de comptes, sans LiveKit.

## Ce que fait chacun

**Étudiant** : en ouvrant le laboratoire de la classe (`/lab?salle=<classe>`) ou un devoir (`/lab?devoir=<id>`), il publie l'état de son instrument (réglages et 3 à 4 mesures), peut **lever la main**, reçoit les réglages que l'enseignant lui envoie (bannière « Ton enseignant a réglé ton instrument ») et peut **regarder la démonstration** de l'enseignant puis revenir à sa paillasse (la sienne n'est jamais modifiée).

**Enseignant** (`/classes#/salle/<classe>`) : grille des étudiants présents (instrument, âge de la dernière mise à jour, mesures, main levée en tête de liste).
- **Suivre et dépanner** (`/lab?salle=<classe>&suivre=<étudiant>`) : un miroir de l'instrument de l'étudiant apparaît en 3D et suit ses réglages ; ce que l'enseignant règle est renvoyé à l'étudiant. Dans un devoir, ces réglages sont tracés comme une **aide** (pénalité fixée par l'enseignant, 0 par défaut).
- **Projeter mon instrument** (`&projeter=1`) : les étudiants reçoivent une invitation « Regarder / Ignorer ».

## Côté serveur
`rooms.py` dans `ultralab-backend` : mémoire vive uniquement (rien n'est conservé), 3 connexions par utilisateur, 600 par salle, état au plus toutes les 0,2 s, départ détecté en ~1 s, ping toutes les 10 s.

## Limites assumées (non validées)
- Un fil Python par connexion : suffisant pour une classe (dizaines), **pas** pour des centaines d'étudiants simultanés. Il faudra un service dédié (asyncio) en phase G.
- Le serveur ne vérifie pas que les mesures publiées sont vraies : c'est un tableau de bord, pas une preuve.
- Testé sur deux navigateurs simulés (présence, état, main levée, dépannage, projection, départ). Pas testé avec de vrais réseaux d'établissement, ni Safari.
- Le proxy de l'aperçu coupe maintenant la connexion amont quand le navigateur part (sans cela les connexions s'accumulaient jusqu'à la limite).
