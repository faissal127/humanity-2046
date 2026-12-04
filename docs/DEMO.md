# Scénario de démonstration (7 minutes)

Préparation : `scripts/start-dev.ps1` lancé, navigateur en plein écran sur <http://localhost:5173>,
qualité graphique **haute**, une fenêtre privée déjà connectée à l'administration
(`admin@humanity2046.org`, mot de passe changé à la première connexion).

| Temps | Étape | Ce que l'on montre | Message |
|---|---|---|---|
| 0:00 | Accueil | Introduction cinématique, globe, compteurs | « Quarante ans d'innovations : 2006-2026 documentées, 2027-2046 imaginées et signalées comme telles. » |
| 0:45 | Ville 3D | Survol, clic sur un bâtiment, mini-carte, ZQSD | Six architectures, une par domaine ; jouable au clavier, à la souris et au toucher |
| 1:30 | Salle « Technologies & IA » | Entrée dans le Data Center, **Visite guidée** : la caméra présente chaque baie et son cartel | La salle est un lieu, pas une liste : architecture, lumière et œuvre centrale propres |
| 2:30 | Fiche | Entrée sur une exposition → fiche complète, sources | Chaque réalisation historique est sourcée |
| 3:00 | Portail | Clic sur le portail → Laboratoire du vivant, puis chevrons jusqu'à l'Observatoire | Six ambiances distinctes ; passage fluide de salle en salle |
| 3:45 | Vitrine | Bouton **Vitrine**, filtre **Fictions 2027-2046**, frise des années | Le même contenu sans 3D : accessible, et repli automatique sans WebGL |
| 4:30 | AURA | « Qui a inventé le smartphone ? », « Emmène-moi dans la salle Espace » | Le mode actif (local ou Claude) est affiché : aucune IA n'est simulée |
| 5:15 | Quiz et passeport | Un quiz, score, badge débloqué | Apprentissage et progression, même sans compte |
| 6:00 | Administration | Statistiques, ajout d'une exposition, journal d'audit | Sécurité : Argon2id, cookie httpOnly, CSRF, rôles, verrouillage |
| 6:40 | Conclusion | Retour à la ville | « Le futur appartient à ceux qui osent imaginer. » |

Plan B si la machine est lente : bouton **Qualité** → basse. Plan C sans WebGL : la ville passe en 2D
et les salles en Vitrine, la démonstration reste complète.
