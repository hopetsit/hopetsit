# Refonte admin V4 — couche isolée (ADA, 21/12/2026)

- Sources : `v4.css`, `v4.js`. Injection dans `admin_dashboard.html` : `python3 refonte_v4/v4/injecter.py`
  (bloc `<!--V4_2112_START-->…<!--V4_2112_END-->`, placé avant la couche de traduction ; ne pas éditer à la main).
- Traductions : `~/hopetsit-social/admin_i18n/trad_2112_v4.json`, puis `construire.py` (chemin de la page à adapter).
- Recette locale : `node refonte_v4/tests/serveur_local.cjs` (base en mémoire, données synthétiques), puis
  `python3 refonte_v4/tests/recette_pilotage.py` et `python3 refonte_v4/tests/captures.py apres <pages> --w 1280,390`.
- Inventaire : `python3 refonte_v4/tests/inventaire.py` → `refonte_v4/inventaire.csv`.
- **Jamais de code écrit directement dans le bloc généré** : le 21/12 la carte « Retirer mes bénéfices » (Revenus) y avait
  été ajoutée à la main ; `v4.js` était donc en retard sur la page en ligne et relancer `injecter.py` l'aurait retirée.
  `v4.js` a été remis au niveau de la page le 22/12. Garde-fou : `backend/tests/adminV4Bloc2212.test.js` échoue dès que
  le bloc et les sources diffèrent (il contrôle aussi que le badge de version va avec `ADMIN_BUILD`).
- 22/12 — pastille « N inscrits réels » à droite du titre du tableau de bord (demande de Daniel) : `reg()` dans `v4.js`,
  styles `.v4-reg` dans `v4.css`. Source unique : `users.people` (personnes) et `users.total` (profils) de
  `GET /admin/stats` ; rien n'est recalculé dans la page. Traductions : `trad_2212_inscrits.json`.
  Recette : `python3 refonte_v4/tests/recette_inscrits.py <port> [<port variante>] [--captures <dossier>]` ; la variante
  est un second serveur lancé avec `INSCRITS_2212=1` (personnes ≠ profils, adresse interne, équipe, robot de Google).

## Retour arrière (aucun mouvement d'argent annulé ni rejoué : la couche ne fait que lire)
1. Sans redéploiement : ouvrir l'admin avec `?v4=0` (mémorisé dans ce navigateur) ; `?v4=1` rallume.
2. Code : `git revert` des commits de la branche `admin-v4` ; ou supprimer le bloc V4 (relancer `injecter.py`
   après avoir vidé `v4.js`/`v4.css` n'est pas nécessaire : le bloc entier peut être retiré) — les crochets dans
   le code existant (`window.V4 && !window.V4.off`) retombent alors sur le comportement d'avant.
3. La route `/admin-assets` (polices, logo, Rex) est en lecture seule et peut rester en place.
