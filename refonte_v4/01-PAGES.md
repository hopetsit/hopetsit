# Plan de réalisation

Les identifiants sont propres au prototype. Relever les routes réelles dans le dépôt. Chaque fiche conserve la recherche, les droits et les actions de la version actuelle. Les exemples et compteurs sont illustratifs.

## Pilotage / Tableau de bord

Que dois-je surveiller aujourd’hui ?

[Écran](maquettes/dashboard.png) · [Navigation](Apercu.html#dashboard)

Priorité · Contexte · Responsable · État

Afficher période, activité, ventes du jour par source et urgences. Garder membres, semaine, détails, historique et synchronisation des paiements.

Accès associés — Remises de l’animal / Retraits des prestataires / Litiges / Demandes publiées

Recette — Filtrer sur « À confirmer », ouvrir la fiche « Retour de Yuki » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / Demandes publiées

À quelle étape chaque demande s’arrête-t-elle ?

[Écran](maquettes/requests.png) · [Navigation](Apercu.html#requests)

Propriétaire · Service et date · Réponses · Étape

Garder recherche ville et code postal, filtres date, source, prix, nouvelles demandes, publicité, relances et propositions. Prioriser la date de début. Distinguer une vente directe d’une demande convertie.

Accès associés — Réservations / Chat et messages / Trafic du site

Recette — Filtrer sur « Payée », ouvrir la fiche « Julie • D-201 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / Rendez-vous

Qui doit confirmer la rencontre gratuite ?

[Écran](maquettes/meetings.png) · [Navigation](Apercu.html#meetings)

Participants · Créneau · Prochaine étape · État

Conserver la gratuité. Afficher les dates convenues et la dernière relance. Éviter les relances après réservation ou refus.

Accès associés — Demandes publiées / Chat et messages / Réservations

Recette — Filtrer sur « À confirmer », ouvrir la fiche « Lina et Paul » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / Utilisateurs et inscriptions

Qui vient de rejoindre HoPetSit ?

[Écran](maquettes/members.png) · [Navigation](Apercu.html#members)

Compte · Rôle · Origine · État

Un compte peut avoir plusieurs rôles. Préserver dates, pays, source, filtres, fiches, consentements et distinction des tests.

Accès associés — Identité (KYC) / Dernière connexion / Rechercher un compte, bannir

Recette — Filtrer sur « Actif », ouvrir la fiche « Julie M. » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / Chat et messages

Quelles conversations nécessitent une intervention autorisée ?

[Écran](maquettes/chat.png) · [Navigation](Apercu.html#chat)

Conversation · Contexte · Dernier événement · État

Montrer les métadonnées en premier. Restreindre les contenus aux droits existants. Préserver accès support, pièces jointes et règles de confidentialité.

Accès associés — Signalements / Litiges / Demandes publiées

Recette — Filtrer sur « Aide demandée », ouvrir la fiche « C-120 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / Revenus et commission

Quelle somme revient à HoPetSit après les frais connus ?

[Écran](maquettes/income.png) · [Navigation](Apercu.html#income)

Source · Brut · Frais · Net réglé

Séparer les trois revenus. Afficher le net réglé, les retraits de la société, les réserves et le plafond réconcilié par devise. Accès aux écritures.

Accès associés — Paiements / Identité (KYC) / Boutique / Comptabilité

Recette — Filtrer sur « 30 € », ouvrir la fiche « Commissions » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / Avis et classement

Quels avis influencent le classement ?

[Écran](maquettes/reviews.png) · [Navigation](Apercu.html#reviews)

Profil · Prestation · Note · État

Séparer note, volume et classement. Préserver critères, motifs de modération et historique.

Accès associés — Utilisateurs et inscriptions / Réservations / Signalements

Recette — Filtrer sur « Publié », ouvrir la fiche « Camille » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / Pourquoi pas ?

Pourquoi la réservation n’a-t-elle pas abouti ?

[Écran](maquettes/why.png) · [Navigation](Apercu.html#why)

Demande · Étape · Motif déclaré · Suite

Séparer les motifs déclarés et les hypothèses. Conserver verbatims autorisés, période et filtres de provenance.

Accès associés — Demandes publiées / Rendez-vous / Trafic du site

Recette — Filtrer sur « À revoir », ouvrir la fiche « D-204 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Pilotage / À traiter

Quels problèmes ont besoin de mon intervention ?

[Écran](maquettes/todo.png) · [Navigation](Apercu.html#todo)

Dossier · Origine · Attente · Priorité

Un dossier par incident. Conserver classement, attribution, résolution et lien vers la source. Isoler les attentes externes.

Accès associés — Litiges / Bugs et idées / Annonces et modération

Recette — Filtrer sur « Urgent », ouvrir la fiche « L-19 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Membres / Dernière connexion

Quand chaque membre est-il revenu ?

[Écran](maquettes/last.png) · [Navigation](Apercu.html#last)

Compte · Plateforme · Activité · État

Différencier dernière activité et dernière authentification. Afficher fuseau et période de mesure sans déduire une présence en ligne.

Accès associés — Utilisateurs et inscriptions / Chat et messages

Recette — Filtrer sur « En ligne », ouvrir la fiche « Paul M. » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Membres / Désinscriptions

Quels comptes ont quitté le service ?

[Écran](maquettes/departures.png) · [Navigation](Apercu.html#departures)

Dossier · Date · Motif · État

Respecter l’anonymisation et les règles de conservation. Distinguer suppression du compte et désabonnement marketing.

Accès associés — Utilisateurs et inscriptions / Confidentialité

Recette — Filtrer sur « En attente », ouvrir la fiche « U-92 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Membres / Profils bloqués

Quels blocages restent actifs ?

[Écran](maquettes/blocked.png) · [Navigation](Apercu.html#blocked)

Référence · Motif · Échéance · État

Conserver auteur, motif et durée des mesures ainsi que le recours. Pas de déblocage en un clic.

Accès associés — Rechercher un compte, bannir / Signalements

Recette — Filtrer sur « Suspendu », ouvrir la fiche « U-104 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Membres / Identité (KYC)

Quelles vérifications sont encore en attente ?

[Écran](maquettes/identity.png) · [Navigation](Apercu.html#identity)

Référence · Rôle · Paiement · Identité

Séparer paiement du contrôle et décision de vérification. Pas de pièce d’identité dans la liste. Conserver les restrictions sur les documents.

Accès associés — Utilisateurs et inscriptions / Revenus et commission

Recette — Filtrer sur « Vérifiée », ouvrir la fiche « ID-21 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Membres / Animaux

À quel propriétaire et à quelle prestation est lié l’animal ?

[Écran](maquettes/pets.png) · [Navigation](Apercu.html#pets)

Animal · Propriétaire · Service · État

Préserver fiche, espèces, photos et historiques autorisés. Masquer les notes privées dans la liste.

Accès associés — Utilisateurs et inscriptions / Réservations

Recette — Filtrer sur « Confirmé », ouvrir la fiche « Yuki • Chien » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Prestations / Réservations

Où en est chaque prestation ?

[Écran](maquettes/bookings.png) · [Navigation](Apercu.html#bookings)

Dossier · Client et pro · Dates · État

Afficher les dates validées, l’historique des modifications, le prix final, le type de garde et les accès au paiement et au chat.

Accès associés — Paiements / Remises de l’animal / Rendez-vous

Recette — Filtrer sur « Terminée », ouvrir la fiche « R-801 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Prestations / Remises de l’animal

Qui doit encore confirmer le retour ?

[Écran](maquettes/handovers.png) · [Navigation](Apercu.html#handovers)

Prestation · Prise en charge · Retour · Suite

Conserver le code de réception et de retour, la photo facultative et la double confirmation. Ne jamais afficher le code dans la liste. Ne pas déclencher le paiement depuis la maquette.

Accès associés — Réservations / Litiges / Paiements

Recette — Filtrer sur « Prestataire », ouvrir la fiche « Yuki • R-805 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Prestations / Annonces et modération

Quelles annonces nécessitent une décision ?

[Écran](maquettes/moderation.png) · [Navigation](Apercu.html#moderation)

Annonce · Service · Signal · État

Conserver aperçu, historique, raisons et confirmations des décisions. Aucun retrait automatique.

Accès associés — Demandes publiées / Signalements

Recette — Filtrer sur « À vérifier », ouvrir la fiche « A-91 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Paiements

Pour chaque paiement, retrouve le client, le prestataire et ta commission.

[Écran](maquettes/payments.png) · [Navigation](Apercu.html#payments)

Référence · Client → pro · Payé · État du pro

Conserver les cinq onglets de paiement, le filtre prestataire, l’historique et l’export CSV. Clic sur chaque paiement pour voir les deux parts séparées et les références.

Accès associés — Revenus et commission / Portefeuilles et retraits / Retraits des prestataires / Boutique

Recette — Filtrer sur « Retrait en attente », ouvrir la fiche « P-1048 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Portefeuilles et retraits

Combien appartient encore aux prestataires ?

[Écran](maquettes/wallets.png) · [Navigation](Apercu.html#wallets)

Prestataire · Disponible · Retrait en cours · Déjà viré

Préserver historique, test exclu par défaut, soldes positifs, filtres 30 jours, 6 mois et 2 ans. Ne pas assimiler le cumul des crédits au solde courant.

Accès associés — Retraits des prestataires / Virements IBAN / Paiements

Recette — Filtrer sur « 30 € », ouvrir la fiche « Alex » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Retraits des prestataires

Quels virements ont vraiment atteint leur destination ?

[Écran](maquettes/withdrawals.png) · [Navigation](Apercu.html#withdrawals)

Référence · Prestataire · Montant · État

Vue directe du sous-onglet existant. Afficher dates de demande et de règlement, référence, motif, devise et compte masqué. Conserver le traitement protégé et prévenir les doubles envois.

Accès associés — Portefeuilles et retraits / Virements IBAN / Paiements

Recette — Filtrer sur « Attente Airwallex », ouvrir la fiche « V-218 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Virements IBAN

Quels comptes ou virements manuels faut-il vérifier ?

[Écran](maquettes/iban.png) · [Navigation](Apercu.html#iban)

Prestataire · Canal · Contrôle · État

Séparer les vérifications de comptes du SEPA manuel. Conserver l’historique et le marquage manuel protégé après contrôle du justificatif. Jamais de double paiement avec Airwallex.

Accès associés — Retraits des prestataires / Portefeuilles et retraits

Recette — Filtrer sur « En cours », ouvrir la fiche « Alex » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Boutique

Quelles ventes ont réellement été réglées ?

[Écran](maquettes/shop.png) · [Navigation](Apercu.html#shop)

Référence · Produit · Montant · État

Distinguer cadeaux, essais, payés et remboursements. Conserver frais par canal, détail produit, facture et transaction. Ne pas doubler une vente via son abonnement.

Accès associés — Revenus et commission / Abonnements PawFollow / Abonnements PawPremium

Recette — Filtrer sur « Payé », ouvrir la fiche « B-121 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Abonnements PawFollow

Qui dispose du suivi et jusqu’à quand ?

[Écran](maquettes/follow.png) · [Navigation](Apercu.html#follow)

Compte · Formule · Fin des droits · État

Conserver origine du droit, bénéficiaires, jours restants et date de fin. Ne pas déduire un accès GPS automatique.

Accès associés — Boutique / Utilisateurs et inscriptions

Recette — Filtrer sur « Actif », ouvrir la fiche « U-81 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Abonnements PawPremium

Quels droits Premium arrivent à échéance ?

[Écran](maquettes/premium.png) · [Navigation](Apercu.html#premium)

Compte · Origine · Fin des droits · État

Préserver durée, activation, restrictions, révocation, cadeaux et achat d’origine. Ne jamais inventer un renouvellement.

Accès associés — Boutique / Promotions, codes et e-mails

Recette — Filtrer sur « Expire bientôt », ouvrir la fiche « U-52 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Factures

Quel document correspond à quelle transaction ?

[Écran](maquettes/invoices.png) · [Navigation](Apercu.html#invoices)

Document · Source · Total · État

Conserver séquence, type de document, devise, export, statut et lien vers la transaction. Aucun changement de numérotation.

Accès associés — Paiements / Comptabilité / Boutique

Recette — Filtrer sur « Émise », ouvrir la fiche « F-101 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Finances / Comptabilité

Le solde réglé couvre-t-il les sommes réservées ?

[Écran](maquettes/books.png) · [Navigation](Apercu.html#books)

Poste · Source · Montant · Contrôle

Présenter le rapprochement par devise et date. Montrer les écarts, exports, frais et montants non attribués. Ne jamais libérer des fonds sur la base de cette vue.

Accès associés — Revenus et commission / Portefeuilles et retraits / Paiements

Recette — Filtrer sur « Rapproché », ouvrir la fiche « Solde réglé » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Carte et communauté / PawMap

Quels profils sont visibles par zone ?

[Écran](maquettes/map.png) · [Navigation](Apercu.html#map)

Zone · Profils visibles · Vérifiés · PawSpot

Garder Google Maps, position en un clic, panneaux rétractables, filtres par rôle, vérifiés, PawSpot et direct selon droits. La maquette montre une liste par zone sans coordonnées réelles.

Accès associés — Signalements PawMap (chiffres) / PawSpot / Identité (KYC)

Recette — Filtrer sur « 4 actifs », ouvrir la fiche « Paris 16e » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Carte et communauté / Signalements PawMap (chiffres)

Où se concentrent les anomalies ?

[Écran](maquettes/mapreports.png) · [Navigation](Apercu.html#mapreports)

Zone · Type · Volume · Priorité

Conserver statistiques agrégées et période. Lier aux dossiers accessibles sans exposer de trajets privés.

Accès associés — PawMap / Signalements / PawSpot

Recette — Filtrer sur « À vérifier », ouvrir la fiche « Paris 16e » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Carte et communauté / PawSpot

Quels lieux ont besoin d’une mise à jour ?

[Écran](maquettes/spots.png) · [Navigation](Apercu.html#spots)

Lieu · Zone · Type · État

Préserver catégories, visibilité, localisation, détail du lieu et historique de modération.

Accès associés — PawMap / Signalements PawMap (chiffres)

Recette — Filtrer sur « Publié », ouvrir la fiche « Parc du Lac » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Carte et communauté / PawPoints et peluches

Quels cadeaux restent à expédier ?

[Écran](maquettes/points.png) · [Navigation](Apercu.html#points)

Référence · Récompense · Points · État

Distinguer historique des points et logistique physique. Protéger adresses et ajustements manuels.

Accès associés — Avantages fidélité / Utilisateurs et inscriptions

Recette — Filtrer sur « À préparer », ouvrir la fiche « PP-17 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Carte et communauté / Avantages fidélité

Quels avantages sont disponibles ?

[Écran](maquettes/loyalty.png) · [Navigation](Apercu.html#loyalty)

Avantage · Public · Utilisations · État

Respecter conditions, dates, plafonds et cumul. Prévisualiser les bénéficiaires avant modification.

Accès associés — PawPoints et peluches / Promotions, codes et e-mails

Recette — Filtrer sur « Actif », ouvrir la fiche « Bonus balade » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Carte et communauté / Messages dans l’app

Quelle audience recevra le message ?

[Écran](maquettes/broadcast.png) · [Navigation](Apercu.html#broadcast)

Message · Audience · Langue · État

Séparer brouillons et envois. Prévisualiser par locale et plateforme. Confirmer audience et volume avant envoi réel.

Accès associés — Utilisateurs et inscriptions / Promotions, codes et e-mails

Recette — Filtrer sur « Brouillon », ouvrir la fiche « Découvrir PawMap » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Croissance / Trafic du site

Quelles sources génèrent des réservations ?

[Écran](maquettes/traffic.png) · [Navigation](Apercu.html#traffic)

Source · Visites · Demandes · Payées

Période et modèle d’attribution visibles. Séparer formulaires, validations, demandes, candidatures, choix et paiements uniques.

Accès associés — Demandes publiées / Pourquoi pas ? / Promotions, codes et e-mails

Recette — Filtrer sur « 2 », ouvrir la fiche « Meta » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Croissance / Promotions, codes et e-mails

Quels codes sont utilisés et par qui ?

[Écran](maquettes/promos.png) · [Navigation](Apercu.html#promos)

Campagne · Canal · Utilisations · État

Conserver création, quotas, destinataires, validité et historique. Masquer les codes privés et confirmer tout envoi.

Accès associés — Trafic du site / Boutique / Messages dans l’app

Recette — Filtrer sur « Active », ouvrir la fiche « Bienvenue » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Croissance / Versions de l’app et tarifs

Quelle version et quelle grille sont actives ?

[Écran](maquettes/versions.png) · [Navigation](Apercu.html#versions)

Plateforme · Version · Grille · État

Conserver marchés, tarifs et versions minimales. Prévisualiser les différences. Aucune modification rétroactive des réservations.

Accès associés — Services / Boutique

Recette — Filtrer sur « En ligne », ouvrir la fiche « iOS » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Modération et support / Signalements

Qui doit examiner le signalement ?

[Écran](maquettes/reports.png) · [Navigation](Apercu.html#reports)

Référence · Objet · Assignation · État

Masquer les données sensibles. Garder chronologie, preuves autorisées et historique de décision.

Accès associés — Annonces et modération / Chat et messages / Rechercher un compte, bannir

Recette — Filtrer sur « À vérifier », ouvrir la fiche « S-15 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Modération et support / Litiges

Quel montant est bloqué et pourquoi ?

[Écran](maquettes/disputes.png) · [Navigation](Apercu.html#disputes)

Dossier · Objet · Montant · État

Distinguer montants contestés, retenus et restitués. Préserver justifications et validations manuelles. Aucun déblocage depuis un simple clic.

Accès associés — Remises de l’animal / Paiements / Signalements

Recette — Filtrer sur « À traiter », ouvrir la fiche « L-19 • R-804 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Modération et support / Bugs et idées

Quels incidents gênent la réservation ?

[Écran](maquettes/bugs.png) · [Navigation](Apercu.html#bugs)

Ticket · Parcours · Plateforme · Priorité

Conserver reproduction, version, gravité et liens techniques. Séparer suggestions et incidents.

Accès associés — Journal de l’app / Versions de l’app et tarifs / À traiter

Recette — Filtrer sur « Urgent », ouvrir la fiche « B-31 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Modération et support / Journal de l’app

Que s’est-il passé juste avant l’incident ?

[Écran](maquettes/logs.png) · [Navigation](Apercu.html#logs)

Heure · Événement · Contexte · Niveau

Recherche par identifiant de trace, date et version. Supprimer des aperçus tous secrets, codes, messages privés et coordonnées bancaires.

Accès associés — Bugs et idées / Versions de l’app et tarifs

Recette — Filtrer sur « Erreur », ouvrir la fiche « 10 h 41 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Modération et support / Rechercher un compte, bannir

Quel compte faut-il examiner ?

[Écran](maquettes/accounts.png) · [Navigation](Apercu.html#accounts)

Compte · Rôle · Historique · État

Recherche et consultation par défaut. Isoler les sanctions. Exiger droits, identité confirmée, motif et confirmation explicite.

Accès associés — Profils bloqués / Signalements / Utilisateurs et inscriptions

Recette — Filtrer sur « Suspendu », ouvrir la fiche « U-104 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Modération et support / Mots interdits et filtre

Quelles règles déclenchent un contrôle ?

[Écran](maquettes/words.png) · [Navigation](Apercu.html#words)

Famille · Langue · Détections · État

Conserver les exceptions et le moteur actuel. Prévoir simulation hors ligne, révision des faux positifs et historique.

Accès associés — Chat et messages / Signalements

Recette — Filtrer sur « Active », ouvrir la fiche « Coordonnées » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Réglages / Services

Quels services sont ouverts par rôle ?

[Écran](maquettes/services.png) · [Navigation](Apercu.html#services)

Service · Rôle · Unité · État

Garder marchés, paramètres, éligibilité et traductions. Vérifier les dépendances avant toute désactivation.

Accès associés — Versions de l’app et tarifs / Réservations

Recette — Filtrer sur « Actif », ouvrir la fiche « Balade » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Réglages / CGU

Quelle version est publiée dans chaque langue ?

[Écran](maquettes/terms.png) · [Navigation](Apercu.html#terms)

Version · Langue · Date · État

Préserver le texte juridique, l’historique, les acceptations et la prévisualisation. Ne rien publier automatiquement.

Accès associés — Confidentialité / Versions de l’app et tarifs

Recette — Filtrer sur « Publiée », ouvrir la fiche « V3 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.

## Réglages / Confidentialité

Quelle politique est en vigueur ?

[Écran](maquettes/privacy.png) · [Navigation](Apercu.html#privacy)

Version · Langue · Date · État

Conserver versions, dates d’effet et traductions officielles. Aucune modification du contenu juridique.

Accès associés — CGU / Désinscriptions

Recette — Filtrer sur « Publiée », ouvrir la fiche « V2 » en environnement de test, revenir et vérifier la sélection. Adapter aux données de test réelles.
