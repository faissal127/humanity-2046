# Conformité au cahier des charges

Correspondance entre les exigences du [cahier des charges](specifications/CAHIER_DES_CHARGES.md)
et du [prompt master](specifications/PROMPT_MASTER.md), et leur réalisation. Les écarts sont
indiqués et justifiés : aucune fonctionnalité n'est déclarée réalisée si elle ne l'est pas.

Légende : ✅ réalisé · ◐ réalisé avec un écart justifié · ✗ non réalisé

## 5. Spécifications fonctionnelles

| Exigence | État | Réalisation |
|---|---|---|
| 5.1 Accueil : présentation, voyage 2006 → 2046, accès aux salles, innovations phares | ✅ | `pages/Home.tsx` : introduction cinématique passable, globe 3D, compteurs, innovations à la une, accès ville et salles ; `pages/Story.tsx` |
| 5.2 Six salles thématiques | ✅ | Ville 3D (`museum3d/`) avec 6 bâtiments ; 6 salles 3D **distinctes** (`exhibitions/`) : Data Center, Laboratoire du vivant, Serre bioclimatique, Hangar d'essais, Observatoire, Agora ; 47 expositions |
| 5.3 Frise : 2006-2046, choix d'une année, innovations, comparaison de périodes | ✅ | `pages/Timeline.tsx` (+ `timelineUtils.ts` testé) |
| 5.4 Fiche : nom, année, domaine, description, inventeur, images et vidéos, impact | ✅ | `InnovationModal.tsx` ; illustrations SVG générées ; image téléversable et lien vidéo (`video_url`) saisis dans l'administration ; sources citées |
| 5.5 Assistant : répondre, expliquer, orienter, suggérer | ✅ | AURA (`services/assistant.py`, `assistant/Chat.tsx`) : mode local par défaut, Claude côté serveur si une clé est configurée ; mode actif toujours affiché |
| 5.6 Visite guidée : parcours, présentation des salles, navigation entre expositions | ✅ | Page `/visite` (parcours) ; dans chaque salle : visite guidée automatique, plan de salle, portail vers la salle suivante |
| 5.7 Quiz : questions, évaluation, scores, récompenses | ✅ | 7 quiz, 3 niveaux, correction serveur, classement, badges du passeport temporel |
| 5.8 Administration : expositions, catégories et années, utilisateurs, statistiques | ✅ | `admin/` : CRUD, modération, rôles, journal d'audit, statistiques |

## 6. Contraintes techniques

| Exigence | État | Réalisation / justification |
|---|---|---|
| Frontend HTML5, CSS3, JavaScript, React | ✅ | React 19 + TypeScript (sur-ensemble typé de JavaScript) + Vite |
| Backend Python **Flask ou Django** | ◐ | **FastAPI** (Python), demandé explicitement par le prompt master (§ backend). Avantages : validation Pydantic, documentation OpenAPI automatique (`/docs`), asynchrone, typage |
| Base de données MySQL ou PostgreSQL | ✅ | PostgreSQL en production (`docker-compose.yml`) ; SQLite en développement pour n'avoir rien à installer (prévu par le prompt master) ; migrations Alembic communes |
| Assistant conversationnel (IA) | ✅ | Voir 5.5. La clé d'API reste côté serveur, jamais dans le frontend |
| Three.js | ✅ | Three.js via React Three Fiber et drei |
| Figma et Tailwind CSS | ◐ | Tailwind CSS 4. Pas de maquette Figma livrée : le système de design est défini directement dans le code (`index.css`, couches `@layer components`) |
| Git et GitHub | ◐ | `.gitignore` fourni ; le dépôt GitHub est à créer par l'équipe (non créé à sa place) |
| Déploiement Vercel ou Render | ◐ | Images Docker (nginx + API + PostgreSQL) déployables sur Render ; Vercel ne convient qu'au frontend (l'API Python a besoin d'un serveur) |
| Responsive | ✅ | Testé en 375 px (mobile) et 1280 px ; fiches des salles en panneau inférieur sur mobile |
| Sécurisation de l'administration, protection des données | ✅ | Argon2id, cookie httpOnly, CSRF, limitation de débit, verrouillage, rôles, audit ; voir [SECURITE.md](SECURITE.md) |
| Navigateurs modernes | ✅ | Détection WebGL avec repli 2D (ville) et Vitrine (salles) |
| Accessibilité | ✅ | Navigation clavier complète, ARIA, `prefers-reduced-motion`, contraste jour / nuit, alternative non 3D |
| Optimisation des ressources multimédias | ✅ | Chargement à la demande, géométrie procédurale (aucun modèle lourd), instanciation, qualité réglable, textures libérées |
| Limiter la dépendance aux services payants | ✅ | Tout fonctionne sans service payant ; l'IA externe est facultative |

## 7. Livrables

| Livrable | État | Où |
|---|---|---|
| Application fonctionnelle, accueil, salles, frise, catalogue, assistant, quiz, administration | ✅ | `frontend/`, `backend/` |
| Code source complet | ✅ | Archive du projet |
| Documentation technique | ✅ | [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITE.md](SECURITE.md), [CONTENUS.md](CONTENUS.md) |
| Guide d'utilisation | ✅ | [GUIDE_UTILISATEUR.md](GUIDE_UTILISATEUR.md), [README](../README.md) |
| Présentation de démonstration | ✅ | Scénario de démonstration : [DEMO.md](DEMO.md) (les diapositives restent à faire par l'équipe) |

## Règles du prompt master

| Règle | Respect |
|---|---|
| Aucune clé d'API dans le frontend | La clé éventuelle n'est lue que par le backend (`ANTHROPIC_API_KEY`) |
| Ne pas présenter une IA comme active si aucun moteur n'est branché | AURA affiche « mode local » ou « Claude » selon la configuration réelle |
| Aucune fausse source ; fiction signalée | 2006-2026 sourcé ; 2027-2046 badge **Fiction 2027-2046**, sans source inventée ; validation côté serveur |
| Pas de bouton décoratif, page vide ou lien cassé | Chaque bouton a une action ; route 404 dédiée ; vérifié par tests de routage et dans le navigateur |
| Ne pas annoncer comme testé ce qui ne l'est pas | Tests réellement exécutés : 28 pytest, 22 Vitest, build TypeScript |

## Ce qui n'est pas couvert

- Pas de tests de bout en bout automatisés dans un navigateur (Playwright) : le parcours 3D a été
  vérifié manuellement dans un navigateur.
- Pas de maquettes Figma ni de diapositives de soutenance.
- Le dépôt GitHub et l'hébergement en ligne sont à créer par l'équipe.
