# Refonte admin V4 — couche isolée (ADA, 21/12/2026)

- Sources : `v4.css`, `v4.js`. Injection dans `admin_dashboard.html` : `python3 refonte_v4/v4/injecter.py`
  (bloc `<!--V4_2112_START-->…<!--V4_2112_END-->`, placé avant la couche de traduction ; ne pas éditer à la main).
- Traductions : `~/hopetsit-social/admin_i18n/trad_2112_v4.json`, puis `construire.py` (chemin de la page à adapter).
- Recette locale : `node refonte_v4/tests/serveur_local.cjs` (base en mémoire, données synthétiques), puis
  `python3 refonte_v4/tests/recette_pilotage.py` et `python3 refonte_v4/tests/captures.py apres <pages> --w 1280,390`.
- Inventaire : `python3 refonte_v4/tests/inventaire.py` → `refonte_v4/inventaire.csv`.

## Retour arrière (aucun mouvement d'argent annulé ni rejoué : la couche ne fait que lire)
1. Sans redéploiement : ouvrir l'admin avec `?v4=0` (mémorisé dans ce navigateur) ; `?v4=1` rallume.
2. Code : `git revert` des commits de la branche `admin-v4` ; ou supprimer le bloc V4 (relancer `injecter.py`
   après avoir vidé `v4.js`/`v4.css` n'est pas nécessaire : le bloc entier peut être retiré) — les crochets dans
   le code existant (`window.V4 && !window.V4.off`) retombent alors sur le comportement d'avant.
3. La route `/admin-assets` (polices, logo, Rex) est en lecture seule et peut rester en place.
