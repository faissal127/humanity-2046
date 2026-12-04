# Documentation technique – Architecture

## Vue d'ensemble

```
Navigateur (React 19 + Three.js)
   │  /api, /uploads   (même origine : proxy Vite en dev, nginx en production)
   ▼
API FastAPI ──► SQLAlchemy 2 ──► SQLite (dev) ou PostgreSQL (Docker / prod)
   │
   └──► (facultatif) API Claude d'Anthropic, appelée uniquement côté serveur par AURA
```

Le frontend ne contient aucun secret. Toutes les décisions sensibles (authentification,
rôles, correction des quiz, attribution des badges, règles éditoriales, modération)
sont prises par le serveur.

## Backend

| Couche | Rôle |
|---|---|
| `app/core/config.py` | Paramètres lus dans les variables d'environnement / `.env` (pydantic-settings) |
| `app/database/session.py` | Moteur SQLAlchemy, sessions, clés étrangères activées pour SQLite |
| `app/models/` | Modèles : rôles, utilisateurs, salles, catégories, innovations, quiz / questions / réponses, scores, badges, visites, propositions 2050, journal d'audit |
| `app/schemas/` | Schémas Pydantic : validation stricte des entrées (longueurs, formats, nettoyage des caractères de contrôle) |
| `app/security/` | Argon2id, jetons JWT, dépendances d'autorisation, identité visiteur, limitation de débit, contrôle des images |
| `app/services/` | AURA (moteur local + Claude), progression et badges, sérialisation |
| `app/api/` | Routes regroupées par domaine |
| `alembic/` | Migrations de schéma |

### Modèle de données (simplifié)

```
Role 1─n User 1─n UserScore n─1 Quiz 1─n Question 1─n Answer
                 1─n UserBadge n─1 Badge
Exhibition 1─n Innovation n─1 Category
Exhibition 1─n Quiz
Visit (user_id OU visitor_token, kind = room | innovation, slug)
VisitorInvention (statut pending / approved / rejected, modération)
AuditLog (utilisateur, action, objet, détails, IP, date)
```

Les visiteurs sans compte sont identifiés par un jeton aléatoire (UUID v4) stocké dans
le navigateur et envoyé dans l'en-tête `X-Visitor-Token`. À la connexion ou à
l'inscription, leurs visites et scores sont rattachés au compte.

### Points d'entrée de l'API

Documentation interactive : `/api/docs` (hors production).

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/health`, `/api/stats/public` | public |
| GET | `/api/exhibitions`, `/api/exhibitions/{slug}` | public |
| GET | `/api/innovations` (q, exhibition, category, year_from, year_to, kind, featured, limit, offset), `/api/innovations/{slug}` | public |
| GET | `/api/categories`, `/api/timeline`, `/api/badges`, `/api/leaderboard` | public |
| GET / POST | `/api/quizzes`, `/api/quizzes/{slug}`, `/api/quizzes/{slug}/submit` | public (visiteur ou compte) |
| GET / POST | `/api/passport`, `/api/passport/visit` | visiteur ou compte |
| GET / POST | `/api/assistant/status`, `/api/assistant/chat` | public |
| GET / POST | `/api/proposals` (galerie publique / envoi multipart) | public |
| POST / GET | `/api/auth/register`, `login`, `logout`, `me`, `change-password` | public / connecté |
| GET … DELETE | `/api/admin/stats`, `uploads`, `exhibitions`, `innovations`, `categories`, `quizzes`, `proposals` | éditeur ou admin |
| GET / PUT | `/api/admin/users`, `/api/admin/audit` | admin uniquement |

### Règles métier appliquées par le serveur

- **Fiction ⇔ année > 2026** : une innovation postérieure à 2026 est obligatoirement marquée fiction ; une réalisation historique doit avoir au moins une source (URL valide).
- **Quiz** : les bonnes réponses ne sont jamais envoyées au client avant la soumission ; le score est calculé côté serveur. Un quiz doit avoir exactement une bonne réponse par question.
- **Badges** : réévalués après chaque visite ou quiz (salles visitées, pourcentage à un quiz, innovations découvertes).
- **Administrateur** : tant que `must_change_password` est vrai, toute route d'administration est refusée.

## Frontend

| Dossier | Rôle |
|---|---|
| `services/` | Client HTTP typé (`api.ts`) : ajoute l'en-tête CSRF et le jeton visiteur, transforme les erreurs en messages lisibles |
| `store/` | Zustand : thème, qualité 3D, utilisateur, notifications, historique d'AURA (persistés localement) |
| `museum3d/` | Scènes React Three Fiber : ville (6 bâtiments, arbres instanciés, fontaine à particules, caméra animée), globe d'accueil, mini-carte |
| `exhibitions/` | Salles 3D : `galleryLayout.ts` (plan pur et testé : baies, points de vue, limites), `roomThemes.ts` (6 ambiances), `RoomDecor.tsx` (décors et œuvres centrales), `GalleryScene.tsx` (coque, baies, portail, caméra), `galleryStore.ts` (état Zustand : focus, visite, marche), `RoomHud.tsx` (cartes, plan, pavé), `plaques.ts` (cartels en texture canvas), `ExhibitionReel.tsx` (Vitrine) |
| `pages/` | Accueil, histoire, ville, salles, catalogue, fiche, frise, passeport, 2050, connexion… |
| `admin/` | Espace d'administration (chargé à la demande) |

### Performances

- Three.js, React Three Fiber et l'administration sont chargés à la demande (découpage du bundle).
- Arbres en `InstancedMesh`, géométries simples, nombre de particules et ombres selon la qualité choisie.
- Qualité suggérée automatiquement selon l'appareil (mobile, nombre de cœurs), modifiable par le visiteur.
- `dpr` plafonné, pas de rendu inutile, nettoyage des ressources au démontage.
- Détection WebGL : sans WebGL, la ville est remplacée par une vue 2D équivalente.
- `prefers-reduced-motion` : animations et transitions de caméra réduites, introduction passée.

### Salles 3D : choix techniques

- **Géométrie procédurale plutôt que modèles GLB** : aucun fichier lourd à télécharger, pas de droits
  d'auteur sur des modèles tiers, chaque salle se charge en moins d'une seconde et reste modifiable
  dans le code. Un modèle GLB pourrait remplacer une œuvre centrale sans toucher au reste.
- **Cartels en textures canvas** (et non en HTML superposé) : ils s'éclairent, s'occultent et restent
  lisibles dans la scène ; aucune police chargée depuis un CDN ; textures libérées au démontage.
- **Décors répétés instanciés** (racks, arbres, colonnes, hélice d'ADN) : un appel de dessin par type.
- **Reflets** par un environnement local à `Lightformer` (aucun fichier HDR externe), en qualité haute
  seulement ; cônes de lumière simulés par des maillages additifs plutôt que par du volumétrique coûteux.
- **Plan de salle calculé par une fonction pure** (`computeGalleryLayout`) : la même donnée alimente
  la scène, les points de vue de la caméra, les limites de marche et la mini-carte, et elle est testée.
- **Caméra** : interpolation exponentielle vers un objectif (indépendante de la fréquence d'images),
  coupée si `prefers-reduced-motion` ; contrôles d'orbite conservés pour regarder librement.

### Accessibilité

Navigation clavier complète (lien d'évitement, focus visible, contrôles de caméra au clavier),
libellés ARIA sur les boutons icônes, textes alternatifs des illustrations, contraste vérifié
en modes jour et nuit, alternative non 3D à chaque vue 3D (vue 2D de la ville, Vitrine des salles,
carrousel ARIA navigable au clavier et annoncé au lecteur d'écran).

## Tests

- `backend/tests/` (pytest, base SQLite temporaire) : inscription / connexion / déconnexion, politique de mot de passe, verrouillage après échecs, en-tête CSRF, en-têtes de sécurité, jeton falsifié, invalidation des sessions, permissions par rôle, blocage de l'admin au mot de passe temporaire, règles éditoriales, quiz, passeport et rattachement visiteur, propositions et téléversements, AURA.
- `frontend/src/test/` (Vitest + Testing Library) : en-têtes du client API, gestion des erreurs, frise, validations de formulaires, composants, routage (404, redirection de l'admin), plan des salles 3D (baies, points de vue dans les murs, boucle de navigation), état de la galerie et ambiances.
