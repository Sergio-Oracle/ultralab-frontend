# Classes virtuelles, devoirs et notes (phase C)

Page **Mes classes** (`/classes`) et devoir dans le laboratoire (`/lab?devoir=<id>`). Serveur : `ultralab-backend/services/gateway/classes.py`.

## Principe : rien n'est imposé, tout est fixé par l'enseignant

- **Aucun rôle global.** Qui crée une classe en est l'enseignant ; les autres la rejoignent avec un code de 6 caractères et y sont étudiants. Une même personne peut être enseignante d'une classe et étudiante d'une autre.
- **Aucun barème, aucune pénalité, aucune règle de temps par défaut.** Chaque devoir porte ses propres critères et leurs points, la pénalité éventuelle par aide utilisée (0 par défaut), sa durée et son échéance. Les étudiants voient ces règles avant de commencer.
- **Jamais de refus automatique.** Un rendu après la durée ou l'échéance est marqué « en retard », pas rejeté : c'est l'enseignant qui décide quoi en faire. Seul le **départ** d'un devoir est refusé quand l'échéance est dépassée.

## Les trois modes

| Mode | Ce que voit l'étudiant |
|---|---|
| Guidé | étapes ; « Je suis perdu » (indice) et « Fais-le pour moi » (applique le réglage voulu par l'enseignant), chaque clic compte pour une aide ; une étape à condition se valide toute seule quand le réglage visé est atteint |
| Libre | l'énoncé et tout le matériel |
| Évaluation | l'énoncé seul, sans étapes ni aide, avec minuteur |

## Ce qui est conservé avec le rendu

Le cahier de mesures (réglages et mesures avec incertitudes), le journal des manipulations (un geste continu = une ligne), la conclusion écrite, le nombre d'aides. L'enregistrement est automatique toutes les secondes tant qu'il y a eu un changement. L'enseignant corrige critère par critère, ajoute un commentaire, peut **rouvrir** le devoir, exporter les notes en CSV, et imprimer le compte rendu (PDF par le navigateur).

## Limites assumées (non validées)

- Le cahier de mesures et le journal sont **déclaratifs** : ils sont envoyés par le navigateur de l'étudiant et pourraient être falsifiés. Ils aident à corriger, ils ne prouvent rien. Pour une évaluation à enjeu, il faudrait une surveillance supplémentaire (hors périmètre).
- Le minuteur est contrôlé côté serveur pour marquer le retard, mais l'écran de l'étudiant ne se bloque pas à la fin.
- Pas encore : lien LTI avec Moodle (phase G), notes ajustées automatiquement par objectif mesurable, salle partagée en direct (phase D), plusieurs enseignants par classe.
- Testé avec 12 tests serveur, 9 tests de logique et un parcours complet dans le navigateur (enseignant et étudiant) ; pas encore testé à grande échelle ni avec de vrais étudiants.
