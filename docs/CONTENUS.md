# Contenus éditoriaux

## Principe

| Période | Statut | Exigence |
|---|---|---|
| 2006 – 2026 | **Réalisations historiques** | Faits vérifiables, au moins une source publique par fiche |
| 2027 – 2046 | **Fictions du musée** | Badge « Fiction 2027-2046 », aucune source inventée, porteur décrit comme « imaginé » |

Cette règle est vérifiée par le serveur : il est impossible d'enregistrer une fiche historique
sans source, ou une fiche postérieure à 2026 qui ne serait pas marquée fiction.

## Données de démonstration

Fichier : `backend/app/database/seed_data.py`.

- 6 salles : Technologies & Intelligence Artificielle, Médecine & Santé, Environnement & Climat,
  Transports & Mobilité, Espace & Découvertes scientifiques, Réussites humaines & sociales.
- 47 innovations : 35 réalisations historiques (2006-2023) et 12 projections (2033-2046).
- 18 catégories, 7 quiz (un par salle + « Voyage temporel »), 5 badges, 3 propositions 2050 d'exemple.

Les sources citées sont des pages publiques (Wikipédia, site officiel du prix Nobel, arXiv,
organisations internationales). Elles sont à relire avant une présentation publique et peuvent
être complétées depuis l'administration.

## Ajouter du contenu

- **Depuis l'administration** (recommandé) : menu Innovations → Ajouter.
- **Dans le seed** : ajouter une entrée dans `INNOVATIONS`, puis `python -m app.database.seed`
  (seules les fiches absentes sont insérées) ou `--reset` pour tout réinsérer.

## Illustrations

Sans image téléversée, chaque fiche affiche une illustration vectorielle générée par
l'application (forme choisie dans `model_shape`, couleur de la salle). Aucune image externe
soumise à droits n'est incluse dans le projet.
