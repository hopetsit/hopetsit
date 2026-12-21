# À qui appartient chaque euro ?

## Fiche de paiement

Une ligne par paiement réel identifié par canal, compte, devise et identifiant immuable. Conserver plusieurs paiements pour un même couple client et prestataire. Rattacher la réservation, le type, les dates, le montant encaissé, les éventuels remboursements, la part du prestataire, la commission brute, les frais imputés, le net de HoPetSit et le statut indépendant de chaque part. Afficher qui doit agir et pourquoi. Reprendre les montants contractuels historiques. Ne jamais appliquer un pourcentage fixe au total encaissé par défaut.

Exemple de lecture dans Apercu.html#payments

| Paiement | Client vers prestataire | Encaissé | Part prestataire | Commission brute | Net HoPetSit |
|---|---|---:|---|---:|---|
| P-1048 | Craig vers Alex | 192 € | 160 € réservés pour V-218 en attente | 32 € | 30 € après 2 € de frais |
| P-1043 | Craig vers Alex | 36 € | 30 € déjà virés par V-211 | 6 € | Inconnu, exclu du disponible |

Le second paiement est ancien. La liste présente plusieurs périodes. La synthèse du jour ne compte que les revenus réglés de la journée. Les illustrations ne constituent pas une extraction comptable.

## Fonds des prestataires

- Une prestation non libérée conserve ses fonds bloqués. Suivre la remise avec code et photo éventuelle puis la double confirmation au retour selon la logique existante. Ne pas exposer le code. En litige, respecter le gel. Ne jamais libérer sur la seule foi d’un statut affiché.
- Distinguer fonds encore bloqués, crédit au portefeuille, montant disponible pour le pro, retrait réservé, instruction envoyée, règlement confirmé, rejet et retour bancaire. Une demande de retrait déplace la dette vers « en cours » une seule fois. Ni ce déplacement ni un échec ne créent de revenu pour HoPetSit.
- Chaque affectation relie paiement, écriture de portefeuille, part en unités mineures et retrait. Gérer les paiements fractionnés et les virements groupés. Voir la chronologie et les liens dans les deux sens. Sans preuve d’affectation, afficher « À rapprocher ». Ne rien déduire d’un nom ou d’une coïncidence de montant.
- Un accusé de réception ne prouve pas l’arrivée sur IBAN. Afficher la dernière preuve datée et le compte masqué. En statut incertain, interroger le fournisseur avant toute nouvelle instruction.

## Retrait de la société

Seuls les gains acquis et réglés sur commissions, vérifications d’identité et ventes boutique sont admissibles. Exclure tests, cadeaux, doubles enregistrements, montants en attente et tout fonds de tiers. Déduire frais réels, revers, remboursements et charges imputables selon les données rapprochées. Présenter le net disponible au retrait séparément du bénéfice comptable.

Calcul indépendant par devise, compte de règlement et instant de rapprochement, sur tout l’historique. Une période affichée ou un filtre ne modifie jamais le plafond. Exemple avec solde de gains initial nul.

1. Gains nets réglés = 30 + 8 + 55 = 93 €. Moins 20 € déjà retirés, il reste 73 €. Déduire aussi les retraits société engagés.
2. Trésorerie libre = 720 € réglés moins 290 € dus aux pros (130 disponibles et 160 déjà réservés), moins 216 € de prestations bloquées (120 et 96), moins 130 € d’autres engagements. Il reste 84 €. Les catégories sont disjointes. Soustraire les fonds engagés uniquement s’ils figurent encore dans le solde de départ.
3. Plafond = maximum de zéro et du plus petit montant entre gains restants et trésorerie libre. Ici 73 €. Les 11 € excédentaires restent hors retrait. Sans données fiables, afficher « À vérifier » et désactiver le retrait. Une ancienne ligne incertaine doit être intégralement isolée et couverte, sinon bloquer le compte concerné.

## Mise en œuvre serveur

Conserver un registre traçable avec écritures compensatoires, identifiants uniques et rapprochement bancaire. Valider les montants en unités mineures entières selon la devise. Recalculer côté serveur sous verrou transactionnel avant de réserver une demande. Vérifier autorisation, destination, devise, montant positif et plafond. Séparer explicitement les opérations société et prestataire. Réserver atomiquement avant appel externe avec clé d’idempotence persistée et file transactionnelle. Traiter les notifications authentifiées en dédoublonnant les événements et les transitions hors ordre. Journaliser acteur, date, preuve et décision avec données masquées. Revoir aussi tous les anciens endpoints, tâches programmées et exports. Ne jamais contourner un contrôle par une ancienne route.

Le test fourni illustre le plafond sur un agrégat préalablement rapproché. Il ne valide ni le registre réel, ni les autorisations, ni la connexion bancaire.
