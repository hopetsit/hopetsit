# Recette à réaliser dans le dépôt

- Pour les 44 vues et chaque route supplémentaire, comparer les options avant et après avec inventaire.csv. Tester accès direct, changement de rubrique, retour, recherche accentuée, filtres combinés, tri, pagination, export et détail. Vérifier les liens vers l’objet exact.
- Contrôler clavier, focus visible et restauré, lecteur d’écran, zoom 200 %, couleurs et textes longs dans toutes les langues prises en charge. Vérifier 390, 768, 1280 et 1600 px. Capturer le rendu et comparer.
- Tester comptes autorisés, lecture seule et refus côté API. Vérifier masquage des informations bancaires, conversations, données KYC et positions. Tester expiration de session, réseau lent, réponse vide, erreurs et absence de données partielles après changement de compte.
- Vérifier les compteurs par période et fuseau, les ventes directes, les demandes expirées et les demandes issues de la publicité. Ne relancer personne pendant les tests.
- Vérifier paiement partiel, deux paiements du même client, retrait groupé, annulation, litige, confirmation unique ou double, règlement bancaire inconnu, échec, rejeu de notification, remboursement après retrait, données anciennes, frais absents et plusieurs devises. Vérifier qu’aucun montant prestataire ne devient retirable par la société.
- Simuler deux retraits simultanés de 50 € sur un plafond de 73 €. Un seul peut être réservé. Le plafond résiduel est au plus 23 €. Tester le rejeu de la même commande et le redémarrage entre appel externe et réception de la réponse.
- En local, exécuter node tests/disponible.cjs pour la règle illustrative. Les validations de conception par node source/build.cjs contrôlent le format des données, les destinations et le rendu des vues. Les essais réels du dépôt restent à faire.
