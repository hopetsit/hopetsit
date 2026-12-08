# Essai réel du 08/12/2026 (Daniel + son frère) — compte rendu

Trois cahiers « Opetit » traités : bugs de l'essai, profils / contact / transactions, clavier qui clignote.
Plus le retour du soir : « quand j'ai voulu négocier le prix il a rien reçu ».

## 1. Ce qui s'est passé, cause par cause

| Symptôme vu par Daniel | Cause confirmée | Correctif | Où |
|---|---|---|---|
| Admin : la transaction n'apparaît nulle part | Payée par le compte de Daniel = **compte interne**, exclu des chiffres « réels » du tableau de bord ; dans Paiements, le promeneur s'affichait « Unknown » (seul le gardien était lu) | Paiements : nom du promeneur + pastille « promeneur » + pastille « test interne » ; tableau de bord : « + N test interne » sous Réservations payées | serveur (sans build) |
| Tableau de bord : « Ont payé 0 » (et page Demandes publiées, ligne « Aujourd'hui ») | Même cause : ces compteurs (`/admin/requests613/live` et `/board`) ne comptent que les demandes de **vrais** propriétaires | Compteur à part `paidTest` / `countersTest` : « + N payée(s) par un compte de test » sous « Ont payé », tuile dédiée sur Demandes publiées, « payée(s) en test » dans la ligne du jour. Les chiffres réels restent sans les tests | serveur (sans build, commit e546945b) |
| 5 € tapés, 18 € payés | 5 € = **budget indicatif** de la demande ; 18 € = prix du promeneur (15 €) + 20 % de frais (3 €). L'écran de paiement ne montrait que le total | Détail toujours visible avant « Payer » : prix convenu, frais (20 %), total, phrase « le budget n'est qu'une indication » | app (build) |
| Négociation : le promeneur n'a rien reçu | 19 h 41 : `POST /applications/:id/price-offer → 409 OFFER_REQUEST_CLOSED` (journal de l'app). La demande « jour seul » portait minuit : le serveur la croyait commencée **dès 0 h le jour même** → aucune négociation possible sur une demande du jour, pour les 3 profils | Début réel = heure saisie (`timeFrom`), sinon fin de la journée ; l'échéance de la proposition suit la même heure | serveur (sans build) |
| « Prévu 8 h » + « récupération en retard » pour une promenade à 20 h | Créneau « 8:00 PM » lu sans le PM | Lecture AM/PM, 24 h, « 20h00 », « 20 h », plages | app (build) |
| Clavier : bouton « Confirmer » caché, pas de « OK » | Bouton dans la zone qui défile, code en bas de la feuille | Code en premier, bouton **épinglé au-dessus du clavier**, « Fermer le clavier », le clavier se range seul au 4e chiffre | app (build) |
| Cadre rouge autour du code | Couleur de focus du thème (rouge) | Cadre neutre, couleur du rôle au focus ; le rouge = vraie erreur | app (build) |
| Écran qui clignote à l'ouverture du clavier | La PawMap (vue native Google) est toujours dessinée sous les onglets et était **redimensionnée à chaque image** de l'animation du clavier ; en plus, la feuille d'action se fermait pendant que la feuille du code s'ouvrait | Carte de taille fixe quand elle est cachée ; 260 ms entre les deux feuilles | app (build) — **cause probable, à confirmer sur iPhone** |
| Erreur brute « ApiException(statusCode: 422… » | Texte d'erreur affiché tel quel | Messages clairs en 9 langues : code faux (essais restants), trop d'essais, trop tôt, pas payée, pas de réseau | app (build) |
| « À propos de Daniel » illisible | Fond rose pâle + texte clair en mode sombre | Fond adapté au mode sombre | app (build) |

Sécurité ajoutée côté serveur (sans build) : **5 codes faux → saisie bloquée 15 min** ; « Animal récupéré » et
« Animal rendu » renvoyés deux fois (double appui, réseau coupé) → réponse OK **sans deuxième validation**
ni deuxième notification ; deux ouvertures simultanées d'une conversation → le même fil (plus d'erreur).

## 2. Les 3 profils (cartographie)

Un compte = une personne = jusqu'à **3 profils** (propriétaire, gardien, promeneur), bascule non destructive
(« Mes profils », Actif / Activé / Activer). Le rôle actif est affiché en texte (pastille de rôle) ET en couleur.

| | Propriétaire (orange) | Gardien / pet-sitter (bleu) | Promeneur (vert) |
|---|---|---|---|
| Objectif | Trouver quelqu'un et payer une réservation | Obtenir des gardes (chez lui ou à domicile, visites) | Obtenir des promenades |
| Action d'accueil | Publier une demande / Voir les candidats | Voir les demandes proches | Voir les demandes proches |
| Contact | Écrit aux candidats de ses demandes ; chat gratuit en phase de lancement (< 1 000 comptes) | Écrit au propriétaire d'une demande à laquelle il a candidaté | Idem gardien |
| Adresse / téléphone | Partage libre jusqu'à 700 comptes, puis après réservation payée ou abonnement | Idem | Idem |
| Négocier le prix | Propose un total plus bas (≥ 40 %, 2 essais, 48 h) | Accepte / refuse dans « Mes candidatures », l'e-mail ou la notification | Idem gardien |
| Payer / recevoir | **Paie** (Airwallex), reçu et facture | **Reçoit** sur son portefeuille après le rendu, retrait IBAN | Idem gardien |

Profil interne : l'**admin** (tableau de bord web), pas un profil de l'app.

## 3. Fichiers modifiés

App (`frontend/`) :
- `lib/models/booking_model.dart` — heure AM/PM (`slotTime0812`)
- `lib/views/booking/handover/handover_action_sheet.dart` — feuille du code refaite, envoi unique, erreurs
- `lib/widgets/stacked_navigation_wrapper.dart` — carte de taille fixe sous le clavier
- `lib/widgets/home_quick_action_bar.dart`, `lib/views/pet_walker/booking/walker_bookings_screen.dart`,
  `lib/views/pet_sitter/booking/sitter_bookings_screen.dart`,
  `lib/views/pet_sitter/booking-application/sitter_booking_detail_screen.dart` — envoi par la feuille
- `lib/views/payment/airwallex_payment_screen.dart` — détail du prix
- `lib/views/pet_sitter/widgets/pet_post_card.dart` — « À propos de » en mode sombre
- `lib/localization/v565/essai0812_i18n.dart` (nouveau, 16 textes × 9 langues), `v565_i18n.dart`
- tests : `test/slot_time0812_test.dart`, `test/price_breakdown0812_test.dart`

Serveur (`backend/`) et admin :
- `src/services/sitterFree1011.js`, `src/services/priceOffer2211.js` — demande du jour ouverte jusqu'à son heure
- `src/controllers/bookingController.js`, `src/models/Booking.js` — limite d'essais, récupération / rendu idempotents
- `src/controllers/conversationController.js` — un seul fil au double appui
- `src/routes/adminRoutes.js`, `src/routes/adminDashboard607.js`, `admin_dashboard.html`, `src/app.js` (ADMIN_DEPLOYED_AT)
- tests : `tests/handoverCode0812.test.js`, `tests/requestOpen0812.test.js`

## 4. Tests réellement exécutés

- Automatiques : app 16/16 (créneaux, détail du prix) ; `flutter analyze lib` 0 erreur, 0 avertissement ;
  serveur 11/11 sur les nouveaux tests ; `node -c` OK ; JavaScript de l'admin valide (5/5 blocs).
- **Pas fait** : simulateur, téléphone, paiement de test. Rien n'est encore en ligne.

## 5. Ce qui reste à vérifier sur téléphone (après build)

1. iPhone, promeneur, « Animal récupéré » : clavier ouvert → « Confirmer » visible, « Fermer le clavier », plus de clignotement.
2. Code faux → message sous le champ ; 5 faux → blocage 15 min ; bon code → une seule validation.
3. Couper le réseau pendant l'envoi puis réessayer → une seule récupération enregistrée.
4. Owner : écran de paiement → détail 15 € + 3 € = 18 €.
5. Demande pour aujourd'hui (soir) → « Proposer mon prix » part, le promeneur ET un gardien la reçoivent.

## 6. Décisions produit à prendre (Daniel)

- Le **budget** de la demande reste-t-il indicatif (aujourd'hui) ou doit-il plafonner le prix des candidats ?
- La négociation reste-t-elle réservée au propriétaire, ou le prestataire peut-il faire une contre-offre ?
- Plancher de négociation à 40 % du prix : on garde ?
- Chantiers suivants des cahiers (non faits ce soir) : hub « Réservations » à 4 onglets, barre du bas
  Accueil / Messages / Carte / Réservations / Profil, écrans « Paiements et reçus » / « Mes gains », résumé de la
  demande en tête du fil de discussion.
