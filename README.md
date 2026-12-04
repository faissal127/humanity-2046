# HUMANITY 2046 – Musée numérique des réussites de l'Humanité

> « Le futur appartient à ceux qui osent imaginer. »

Projet de fin d'année (PFA) – application web immersive et éducative.
Un musée numérique immersif en 3D qui présente les grandes réussites de l'humanité
de **2006 à 2046** : les réalisations **2006-2026 sont historiques et sourcées**,
les projections **2027-2046 sont des fictions clairement signalées**.

## Fonctionnalités

| Domaine | Contenu |
|---|---|
| Accueil | Introduction cinématique (passable), globe 3D, mode jour/nuit, compteurs, catégories |
| Ville-musée 3D | 6 bâtiments d'architecture distincte, clic → sélection + panneau + transition caméra, souris / molette / clavier (ZQSD, WASD, flèches) / tactile / pavé de boutons, mini-carte, tutoriel, qualité graphique réglable, repli 2D sans WebGL |
| Salles 3D | 6 salles **réellement distinctes** (Data Center, Laboratoire du vivant, Serre bioclimatique, Hangar d'essais, Observatoire, Agora) : architecture, plafond, lumière et œuvre centrale propres ; baies d'exposition avec cartels muraux, visite guidée automatique, plan de salle interactif, marche ZQSD, portail vers la salle suivante |
| Vitrine | Mode éditorial plein écran (carrousel accessible, frise des années, filtres historique / fiction) – remplace l'ancienne liste et sert de repli sans WebGL |
| Fiches | Description, fonctionnement, problème résolu, impact, inventeur, sources, innovations liées |
| Catalogue | Recherche plein texte + filtres salle, catégorie, nature, période |
| Frise | 2006 → 2046, indicateur réel / fiction, filtre par domaine, comparaison de deux périodes |
| AURA | Guide conversationnel : **mode local** (base de connaissances du musée) par défaut, Claude côté serveur si une clé API est configurée. Le mode actif est toujours affiché. |
| Quiz | 7 quiz, 3 niveaux, chronomètre optionnel, correction côté serveur avec explications, classement |
| Passeport temporel | Progression, salles visitées, innovations découvertes, 5 badges. Fonctionne **sans inscription** (mode visiteur) ; la progression est rattachée au compte à la connexion |
| Et si nous inventions 2050 ? | Proposition d'inventions (avec image facultative), modération, galerie |
| Administration | Statistiques, CRUD innovations / images / salles / catégories / quiz, modération, utilisateurs et rôles, journal d'audit |

## Applications à installer

### Indispensables

| Application | Version | Rôle | Lien |
|---|---|---|---|
| **Python** | 3.11 ou plus (testé 3.14) | exécute le backend FastAPI | <https://www.python.org/downloads/> – sous Windows, cochez « Add python.exe to PATH » |
| **Node.js** (avec npm) | 20 ou plus (testé 24) | outillage et serveur de développement du frontend | <https://nodejs.org/> (version LTS) |
| **Navigateur récent** | Chrome, Edge, Firefox ou Safari à jour, accélération matérielle activée | WebGL 2 pour la 3D | – |

### Recommandées

| Application | Rôle |
|---|---|
| **Visual Studio Code** | éditeur ; tâches de lancement fournies dans `.vscode/tasks.json` |
| Extensions VS Code : *Python* (ms-python.python), *Tailwind CSS IntelliSense* (bradlc.vscode-tailwindcss), *Docker* (ms-azuretools.vscode-docker) | proposées automatiquement à l'ouverture du dossier |
| **Git** | gestion de versions |
| **Docker Desktop** (facultatif) | déploiement complet nginx + API + PostgreSQL |

Aucune base de données à installer en développement : SQLite est inclus dans Python.
Aucune clé d'API n'est nécessaire : AURA fonctionne en mode local par défaut.

### Bibliothèques (installées automatiquement par les scripts)

**Backend** (`backend/requirements.txt`, via `pip`) : FastAPI (API REST), Uvicorn (serveur ASGI),
SQLAlchemy 2 (ORM), Alembic (migrations), Pydantic 2 + pydantic-settings (validation, configuration),
email-validator, argon2-cffi (hachage Argon2id), PyJWT (jetons de session), python-multipart (téléversements),
anthropic (facultatif, utilisé seulement si `ANTHROPIC_API_KEY` est défini côté serveur), pytest + httpx (tests).
En production PostgreSQL : `requirements-postgres.txt` (psycopg 3).

**Frontend** (`frontend/package.json`, via `npm`) : React 19, React Router 7, TypeScript 5.9, Vite 7,
Tailwind CSS 4, Three.js 0.180, React Three Fiber 9 + drei 10 (3D), Zustand 5 (état),
Framer Motion 12 (animations), lucide-react (icônes) ; tests : Vitest 3, Testing Library, jsdom.

## Installation rapide

Depuis la racine du projet :

**Windows (PowerShell)**

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
```

**macOS / Linux**

```sh
sh scripts/setup.sh
sh scripts/start-dev.sh
```

Puis ouvrez **<http://localhost:5173>**.

Dans VS Code : *Terminal → Exécuter la tâche… → « Démarrer HUMANITY 2046 »*.

## Installation pas à pas

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # macOS / Linux : source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head                # crée les tables
python -m app.database.seed         # données de démonstration + compte admin
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

L'API répond sur <http://127.0.0.1:8000/api/health> et sa documentation interactive
est disponible sur <http://127.0.0.1:8000/api/docs> (désactivée en production).

### 2. Frontend (React + Vite)

Dans un second terminal :

```powershell
cd frontend
npm install
npm run dev
```

Vite sert le site sur <http://localhost:5173> et relaie `/api` et `/uploads` vers
le backend : navigateur et API partagent la même origine, ce qui permet des cookies
de session `httpOnly` sans configuration CORS.

### 3. Configuration (facultative en développement)

Toutes les valeurs ont un défaut adapté au développement. Pour les modifier :

```powershell
Copy-Item .env.example .env
```

Les variables sont décrites dans [`.env.example`](.env.example). Le fichier `.env`
est lu depuis la racine du projet ou depuis `backend/`.

## Base de données

- **Par défaut : SQLite** (`backend/humanity2046.db`), rien à installer.
- **PostgreSQL** :
  ```powershell
  pip install -r requirements-postgres.txt
  ```
  puis dans `.env` :
  `DATABASE_URL=postgresql+psycopg://utilisateur:motdepasse@localhost:5432/humanity2046`,
  et relancez `alembic upgrade head` puis `python -m app.database.seed`.

Commandes utiles (dans `backend/`, environnement virtuel activé) :

| Commande | Effet |
|---|---|
| `alembic upgrade head` | Applique les migrations |
| `python -m app.database.seed` | Insère les données manquantes (idempotent) |
| `python -m app.database.seed --reset` | Vide le contenu du musée et le réinsère (les comptes sont conservés) |
| `python -m app.database.seed --reset-admin` | Remet le mot de passe temporaire du compte `ADMIN_EMAIL` |
| `alembic revision --autogenerate -m "message"` | Crée une migration après modification des modèles |

## Accéder au musée

1. Ouvrez <http://localhost:5173>.
2. Regardez ou passez l'introduction, puis cliquez sur **ENTRER DANS LE MUSÉE**.
3. Dans la ville 3D : cliquez sur un bâtiment → **VISITER CETTE SALLE**.
4. Aucune inscription n'est nécessaire : la progression est conservée en mode visiteur.

## Accéder à l'administration

Un compte administrateur de **développement** est créé par le seed :

| Champ | Valeur par défaut |
|---|---|
| Email | `admin@humanity2046.org` (`ADMIN_EMAIL`) |
| Mot de passe temporaire | `Humanity2046!Temp` (`ADMIN_INITIAL_PASSWORD`) |

1. Allez sur <http://localhost:5173/connexion> et connectez-vous.
2. Vous êtes redirigé vers le **changement de mot de passe obligatoire** : l'administration
   reste inaccessible (côté serveur) tant que le mot de passe temporaire n'est pas changé.
   Nouveau mot de passe : 10 caractères minimum, avec minuscule, majuscule et chiffre.
3. L'administration est ensuite disponible sur <http://localhost:5173/admin>.

> ⚠️ Changez `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD` et définissez `SECRET_KEY`
> avant toute mise en ligne. Ces identifiants ne servent qu'au développement local.

Rôles : `user` (visiteur inscrit), `editor` (contenus et modération), `admin`
(tout, y compris utilisateurs et journal d'audit).

## Assistant AURA et intelligence artificielle

- **Sans configuration**, AURA fonctionne en **mode local** : elle répond à partir des
  fiches du musée (recherche pondérée, années, salles, recommandations de parcours).
  L'interface affiche « Mode local : base de connaissances du musée, aucun modèle d'IA connecté ».
- **Avec une clé Anthropic** (`ANTHROPIC_API_KEY` dans `.env`, côté serveur uniquement),
  AURA interroge Claude (`ANTHROPIC_MODEL`, par défaut `claude-opus-5-5`) en lui fournissant
  le contexte du musée. En cas d'erreur du service, elle revient automatiquement au mode local
  et l'indique. La clé n'est jamais envoyée au navigateur.

## Tests

```powershell
cd backend;  .\.venv\Scripts\python.exe -m pytest     # 28 tests : auth, sécurité, permissions, API, AURA
cd frontend; npm test                                 # 22 tests : client API, validations, routes, plan des salles 3D, état de la galerie
cd frontend; npm run build                            # vérification TypeScript + build de production
```

## Déploiement avec Docker

```powershell
Copy-Item .env.example .env     # définir SECRET_KEY et POSTGRES_PASSWORD
docker compose up --build
```

Le site est servi sur <http://localhost:8080> (nginx), l'API n'est joignable qu'à travers
nginx, les données sont dans PostgreSQL (volume `db-data`) et les images dans le volume
`uploads`. Derrière un reverse proxy HTTPS, passez `COOKIE_SECURE=true`.

## Structure du projet

```
humanity-2046/
├── backend/              API FastAPI
│   ├── app/
│   │   ├── api/          routes : auth, museum, visitors, admin
│   │   ├── core/         configuration (variables d'environnement)
│   │   ├── database/     session SQLAlchemy, données de démonstration, seed
│   │   ├── models/       modèles SQLAlchemy
│   │   ├── schemas/      validation Pydantic
│   │   ├── security/     mots de passe, jetons, limitation de débit, téléversements, dépendances
│   │   └── services/     AURA, progression et badges, sérialisation
│   ├── alembic/          migrations
│   └── tests/            tests pytest
├── frontend/             React 19 + TypeScript + Vite + Tailwind + Three.js
│   └── src/
│       ├── museum3d/     ville 3D, bâtiments, globe, mini-carte
│       ├── exhibitions/  salles 3D (plan, ambiances, décors, caméra, interface) et Vitrine
│       ├── pages/        pages publiques
│       ├── quizzes/      quiz et classement
│       ├── assistant/    interface d'AURA
│       ├── admin/        administration
│       ├── components/   composants partagés
│       ├── services/     client API typé
│       ├── store/        état global (Zustand)
│       └── test/         tests Vitest
├── docs/                 architecture, sécurité, guide, contenus, conformité, cahier des charges
├── scripts/              installation et lancement
├── docker-compose.yml
└── .env.example
```

## Dépannage

| Problème | Solution |
|---|---|
| `python` introuvable (Windows) | Réinstallez Python en cochant « Add to PATH », ou utilisez `py -m venv .venv` |
| `Activate.ps1 cannot be loaded` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, ou lancez directement `.\.venv\Scripts\python.exe -m …` |
| Le site affiche « Impossible de joindre le serveur » | Le backend n'est pas lancé sur le port 8000 : démarrez `uvicorn` (voir étape 1) |
| `no such table` | Lancez `alembic upgrade head` puis `python -m app.database.seed` dans `backend/` |
| Port 5173 ou 8000 déjà utilisé | Fermez l'autre programme, ou lancez `npm run dev -- --port 5174` / `uvicorn … --port 8001` (et `VITE_API_PROXY=http://127.0.0.1:8001` avant `npm run dev`) |
| « Identifiants invalides » pour l'admin | Mot de passe déjà changé ou `ADMIN_EMAIL` modifié : `python -m app.database.seed --reset-admin` |
| « Trop de tentatives » | Protection anti-force brute : patientez 15 minutes, ou redémarrez le backend en développement |
| Ville ou salle 3D lente | Bouton **Qualité** de la barre d'outils (haute / basse : moins d'ombres, de particules et de résolution) |
| Pas de 3D (WebGL indisponible) | Le musée bascule automatiquement sur une vue 2D équivalente ; activez l'accélération matérielle du navigateur |
| Repartir de zéro | Supprimez `backend/humanity2046.db`, puis `alembic upgrade head` et `python -m app.database.seed` |

## Crédits et contenus

- Réalisations 2006-2026 : sources publiques citées sur chaque fiche (Wikipédia, prix Nobel, publications…).
- Projections 2027-2046 : fictions créées pour le musée, signalées par le badge **Fiction 2027-2046**, sans source inventée.
- Illustrations : générées en SVG par l'application (aucune image externe sous droits).

Voir aussi : [architecture](docs/ARCHITECTURE.md) · [sécurité](docs/SECURITE.md) ·
[guide utilisateur](docs/GUIDE_UTILISATEUR.md) · [contenus éditoriaux](docs/CONTENUS.md) ·
[conformité au cahier des charges](docs/CONFORMITE.md) · [scénario de démonstration](docs/DEMO.md) · [cahier des charges](docs/specifications/CAHIER_DES_CHARGES.md) · [prompt master](docs/specifications/PROMPT_MASTER.md).
