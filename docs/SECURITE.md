# Sécurité

| Menace / exigence | Mesure mise en place | Où |
|---|---|---|
| Stockage des mots de passe | Argon2id (argon2-cffi), jamais de mot de passe en clair ni dans les réponses | `security/passwords.py` |
| Mots de passe faibles | 10 caractères minimum, minuscule, majuscule, chiffre (contrôle serveur et client) | `security/passwords.py`, `pages/Misc.tsx` |
| Énumération de comptes | Message d'erreur générique et temps de vérification constant (hachage factice) | `api/auth.py` |
| Force brute | Verrouillage après 5 échecs pendant 15 min (par couple adresse IP + email) + limitation de débit | `security/rate_limit.py` |
| Abus d'API | Limitation de débit par route (connexion, inscription, AURA, quiz, propositions, admin…) | `security/rate_limit.py` |
| Vol de session (XSS) | Jeton JWT HS256 dans un cookie `httpOnly`, `SameSite=Lax`, `Secure` en HTTPS | `api/auth.py` |
| Révocation | `token_version` incrémenté au changement de mot de passe, à la désactivation ou au changement de rôle | `security/tokens.py` |
| CSRF | En-tête obligatoire `X-Requested-With: humanity2046` sur les méthodes non sûres (un formulaire tiers ne peut pas l'ajouter) + `SameSite=Lax` | `main.py` |
| Permissions | Vérifiées côté serveur à chaque requête (`require_role`), hiérarchie user < editor < admin | `security/deps.py` |
| Compte admin par défaut | Mot de passe temporaire, administration bloquée tant qu'il n'est pas changé | `api/admin.py`, `database/seed.py` |
| Injection SQL | ORM SQLAlchemy, requêtes paramétrées uniquement | partout |
| XSS | React échappe le contenu ; AURA rendue par un formateur sûr (pas de `dangerouslySetInnerHTML`) ; CSP stricte sur l'API ; caractères de contrôle supprimés | `assistant/Chat.tsx`, `schemas/` |
| Validation des entrées | Schémas Pydantic (types, longueurs, formats, URL valides pour les sources et vidéos) | `schemas/` |
| Téléversements | PNG / JPEG / WEBP uniquement, vérification des octets magiques (pas seulement l'extension), 2 Mo max, nom aléatoire, jamais exécutés | `security/uploads.py` |
| Secrets | Variables d'environnement, `.env` exclu du dépôt, refus de démarrer en production avec la clé de développement | `core/config.py`, `main.py` |
| Clé d'IA | Uniquement côté serveur, jamais exposée au navigateur | `services/assistant.py` |
| CORS | Liste blanche explicite d'origines, cookies uniquement pour ces origines | `main.py` |
| Fuite d'informations | Gestionnaire d'erreurs générique (pas de trace), documentation de l'API désactivée en production | `main.py` |
| En-têtes HTTP | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, CSP | `main.py`, `frontend/nginx.conf` |
| Traçabilité | Journal d'audit des actions d'administration (qui, quoi, quand, IP) | `security/deps.py → audit()` |

## Avant une mise en ligne

1. Définir `ENVIRONMENT=production` et un `SECRET_KEY` aléatoire d'au moins 32 caractères.
2. Changer `ADMIN_EMAIL` et `ADMIN_INITIAL_PASSWORD`, puis changer le mot de passe à la première connexion.
3. Servir le site en HTTPS et passer `COOKIE_SECURE=true`.
4. Restreindre `CORS_ORIGINS` au domaine réel.
5. Utiliser PostgreSQL et sauvegarder régulièrement la base et le volume `uploads`.

## Limites connues

- La limitation de débit est conservée en mémoire : elle est remise à zéro au redémarrage et
  n'est pas partagée entre plusieurs instances du backend (prévoir Redis pour un déploiement multi-instances).
- Il n'y a pas de vérification d'adresse email ni de réinitialisation de mot de passe par email
  (aucun service d'envoi n'est configuré) ; un administrateur peut désactiver un compte ou en changer le rôle.
