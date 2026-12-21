# Livraison — refonte de l'administration HoPetSit « V4 » (21/12/2026)

Branche `admin-v4` (copie de travail `~/Projects/HopeTSIT_admin_v4`), **commits locaux, rien poussé, rien publié,
aucun virement ni envoi réel**. Affichage : ADA. Règles d'argent côté serveur : FLO (`FINANCES_SERVEUR.md`).

## 1. Commits

| Commit | Contenu |
|---|---|
| `76c0f4f5` | Dossier de conception fourni (maquettes, prototype, plan, règles d'argent) |
| `573f18f1` | Lot 1 — composants communs + Pilotage |
| `8d2a8cb6` | Lot 2 — Membres + Prestations |
| `db24a2fe` | Finances serveur (FLO) — routes `/api/v1/admin/finance-v4/…`, plafond 02-FINANCES, retraits sûrs derrière `FINANCE_V4` |
| `d1491bb7` | Lot 4 — Carte et communauté, Croissance, Modération et support, Réglages |
| (ce commit) | Lot 3 — affichage Finances + Revenus relié au plafond V4, inventaire final, cette note |

## 2. Diff résumé (hors captures et dossier de conception)

- `admin_dashboard.html` : bloc généré `<!--V4_2112_START-->…<!--V4_2112_END-->` (sources `refonte_v4/v4/v4.css` et
  `v4.js`, injectées par `refonte_v4/v4/injecter.py`) + crochets courts dans le code existant, tous marqués
  « 21/12 (ADA, V4) » et conditionnés par `window.V4 && !window.V4.off` quand ils changent l'affichage.
  Couche de traduction ADA_I18N reconstruite (`~/hopetsit-social/admin_i18n/trad_2112_v4.json`, 685 textes EN/ES).
- Serveur, côté ADA (non financier) : `routes/adminAssets2112.js` (polices Poppins, logo, Rex ; liste fermée),
  `adminRoutes.js` (motif exigé pour débloquer un profil, masquer / remettre en ligne une annonce ; `kycPaidAt` et
  `optOut` renvoyés en lecture ; `moderationNote` affichée), `MapAnnouncement.js` + `mapAnnouncements589.js`
  (brouillon `draft`, jamais servi aux téléphones), `app.js` (route des assets, repère `ADMIN_DEPLOYED_AT`).
- Serveur, côté FLO : voir `FINANCES_SERVEUR.md` (non modifié par ADA).
- Recette : `refonte_v4/tests/` (serveur local en mémoire, jeu synthétique, recettes par lot, captures, inventaire).

## 3. Inventaire

`refonte_v4/inventaire.csv` — 61 lignes : les 44 vues du plan + l'accès direct « Retraits des prestataires »,
2 pages hors menu (gardiens, promeneurs : habillage commun) et 15 vues ou sous-vues découvertes (onglets du tableau
de bord, 5 onglets Paiements, onglets Identité, fenêtre Réservation, lien e-mail `#chat-…`, raccourcis, favoris,
retour navigateur, `?v4=0`, pop-up Android / Apple, Chat › messages suspects, traduction). Pour chaque vue : ancre
réelle, lectures et écritures API (relevées dans le code, 2 niveaux d'appels), actions avant / après, tests, statut.
Statut final : toutes les vues du plan « Fait et vérifié » (lots 1 à 4).

## 4. Tests exécutés et résultats

Serveur LOCAL (`node refonte_v4/tests/serveur_local.cjs`) : backend du dépôt, MongoDB en mémoire, données
synthétiques (`@exemple.test`), aucune variable de production, Firebase et limites de débit neutralisés en local.

| Recette | Cas | Résultat |
|---|---|---|
| `recette_pilotage.py` (lot 1) | 82 | **82 / 82**, 0 erreur console (hors 500 / 403 provoqués) |
| `recette_lot2.py` (Membres, Prestations) | 76 | **76 / 76**, 0 erreur console (hors 400 provoqués) |
| `recette_lot3.py` (Finances, cas de 03-RECETTE côté affichage) | 58 | **58 / 58**, 0 écriture d'argent, 0 erreur console |
| `recette_lot4.py` (Carte, Croissance, Modération, Réglages) | 84 | **84 / 84**, 0 envoi réel, 0 erreur console |
| `node refonte_v4/tests/disponible.cjs` | 14 + tirages | réussi |
| jest — routes touchées (`adminAssets2112`, `adminLot2V4`, `adminLot4V4`, messages dans l'app, finances V4 de FLO, company-balance, pilotage, blocage, KYC, remises, tableau de bord), rejouées après le lot 3 | 100 | **100 / 100** |
| jest — suite complète (au lot 1) | 4 759 | 2 échecs sans rapport : `push668_catalogue` (déjà rouge sans la V4), `rateChange620c` (instable, vert relancé) |

Cas de 03-RECETTE rejoués à l'affichage : deux paiements du même couple (signalés, filtre prestataire), plusieurs
devises (une carte par devise, jamais additionnées), frais absents (net « Inconnu », jamais 0), litige (part gelée,
montants contesté / retenu / restitué), retrait en attente de règlement, rejet (motif, compte masqué), plafond
« À vérifier » (bouton Retirer désactivé avec le motif), accusé de réception ≠ arrivée, 0 écriture d'argent.
**NON EXÉCUTÉ** : lecteur d'écran, zoom 200 %, 1600 px ; simultanéité de deux retraits (testée côté serveur par FLO,
`financeV4Route.test.js`) ; aucune lecture de la production.

## 5. Captures avant / après par route

`refonte_v4/captures/avant/` (rendu d'avant, `?v4=0`) et `refonte_v4/captures/apres/`, nommées `<page>_<largeur>.png` :
1280 et 390 px pour chaque page des 4 lots ; 768 px pour `dashboard`, `payouts`, `bookings`, `payments`.
`refonte_v4/captures/apres_en/` : pages en anglais. Les captures « avant » du lot 1 sont l'état d'origine exact.

## 6. Écarts

- PawMap : la page admin n'a pas de carte Google (page d'analyse) ; la « vue par zone » est ajoutée, rien n'est retiré.
- PawPoints : aucun ajustement manuel de points n'existe dans l'admin ; Avantages fidélité : page en lecture seule.
- Volume d'un message dans l'app : estimation sur les téléphones connus (app ouverte avec notifications).
- Litiges : « restitué » = montant entier seulement si la réservation est marquée remboursée (pas de remboursement partiel dans les données).
- Auteur d'un blocage : non enregistré en base (journal du serveur seulement).
- Boutique (route FLO) : les vérifications d'identité sans identifiant de paiement reçoivent un identifiant `B-…` non
  unique (« B-rd Time) ») : à corriger côté serveur par FLO ; l'affichage n'en dépend pas.
- Langues : l'admin existant ne connaît que FR / EN / ES ; les 6 langues du prompt n'existent pas dans l'admin.

## 7. Blocages

Aucun. Allumer `FINANCE_V4=on` et configurer le taux de frais de carte reste une décision de Daniel avec FLO : tant
que le taux n'est pas configuré, le plafond société est « À vérifier » et le bouton Retirer reste désactivé.

## 8. Procédure de retour arrière (sans annuler ni rejouer aucun mouvement d'argent)

La couche V4 ne fait que **lire** et **demander des confirmations** ; elle ne crée, n'annule ni ne rejoue aucune
opération d'argent. Revenir en arrière ne touche donc ni aux portefeuilles, ni aux retraits, ni aux paiements.

1. **Sans redéploiement, pour un navigateur** : ouvrir l'admin avec `?v4=0` (mémorisé) ; `?v4=1` rallume.
   Les crochets du code existant retombent sur le comportement d'avant.
2. **Retirer la couche** : supprimer le bloc `<!--V4_2112_START-->…<!--V4_2112_END-->` de `admin_dashboard.html`
   (ou `git revert` des commits ADA `d1491bb7`, `8d2a8cb6`, `573f18f1` et du commit du lot 3). Le commit serveur de
   FLO (`db24a2fe`) est indépendant : `FINANCE_V4` éteint = chemins d'argent d'avant, inchangés.
3. **Ce qui reste volontairement** après un retour arrière : le champ `draft` des messages dans l'app (un brouillon
   n'est jamais montré : sans lui tous les messages redeviennent publiés si `active`) — avant un `revert` serveur,
   supprimer ou publier les brouillons depuis l'admin ; les motifs exigés par le serveur (débloquer, masquer /
   remettre en ligne une annonce) : le `revert` de `8d2a8cb6` les retire.
4. **Ne jamais** rejouer une requête d'argent pour « revenir » : les retraits en cours suivent leur statut côté
   serveur (incertain = interroger Airwallex, voir `FINANCES_SERVEUR.md`).
