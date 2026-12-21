# Mission Claude Code — Refonte complète de l’administration HoPetSit

Dans le dépôt HoPetSit, implémente la refonte de l’admin page par page. Commence par lire 01-PAGES.md, 02-FINANCES.md et 03-RECETTE.md. Ouvre Apercu.html hors ligne, puis consulte maquettes/ pour les références visuelles. Les 43 entrées recensées sont complétées par un accès direct aux retraits prestataires. Le menu et la vue de versement ont servi de référence. Les autres vues sont des propositions. Le dépôt fait foi pour les fonctionnalités. Toutes les valeurs de démonstration sont fictives.

## Avant de modifier

1. Travaille sur une branche dédiée. Respecte les changements locaux. Localise l’admin, son routeur, ses API, les composants, les permissions et les tests. Fais une capture de référence en environnement de test avec des données synthétiques.
2. Complète inventaire.csv pour chaque page. Recense aussi les sous-onglets, menus contextuels, états conditionnels, actions en masse, raccourcis, téléchargements, confirmations, synchronisations et liens historiques absents de la maquette. Ajoute toute vue découverte. Vérifie la destination réelle de #payouts, #payments, #wallets et #iban. Préserve les favoris et le retour navigateur.
3. Implémente les composants communs puis avance section par section dans l’ordre du plan. Lance les tests après chaque lot. Ne supprime aucune option existante. Si un contrôle financier manque, maintiens la lecture, affiche le motif et bloque le retrait concerné. N’effectue aucun virement, envoi client ou déploiement réel.

## Rendu attendu

- Utiliser le framework du projet, ses données et ses composants accessibles. Le SVG de démonstration sert à valider le visuel. Construire de vraies tables, formulaires, onglets, cartes et fenêtres de détail. Aucun jeu de démo, libellé technique de recette ou total fixe dans la production.
- Fond crème #FFFAF4, surfaces blanches, titres chocolat #31170F, texte secondaire #714B39, orange #BF310B, bleu #184EB1, vert #056843, rose #A21950 pour les incidents. Propriétaire orange, gardien bleu, promeneur vert. Conserver Rex et le logo officiels. Poppins 400 et 700, corps 15 à 16 px, titres 28 à 34 px, marges 24 px, cartes arrondies 18 px. Contrôler les contrastes sur dégradé et conserver les thèmes existants.
- Sur ordinateur, menu repliable, recherche de page, titre, indicateurs, filtres, liste et fiche latérale. Préserver la sélection et la position en revenant. Sur tablette, détail dans un tiroir. Sur mobile, une colonne, lignes compactes, fiche plein écran et actions accessibles. Ne pas réduire tout le bureau à l’échelle d’un téléphone.
- Associer chaque état à un libellé. Rendre les filtres actifs visibles et effaçables. Afficher la portée, la devise et la fraîcheur des indicateurs. Les compteurs globaux portent un libellé explicite si une liste est filtrée. Prévoir chargement, erreur avec nouvel essai, données périmées, aucun résultat et accès refusé. Ne jamais afficher zéro en remplacement d’une donnée inconnue.
- Tableau de bord avec activité du jour, trois sources colorées et urgences. Demandes publiées avec avancement, date de début, candidats, acteur attendu et prochaine action. Garder les ventes du jour sur le tableau de bord. PawMap conserve la vraie carte et les contrôles existants, complétés par la vue par zone.
- Utiliser les traductions du dépôt pour les six langues existantes, avec pluriels, dates, devises, fuseaux et textes longs. Conserver le français par défaut dans l’admin si déjà prévu. Respecter les rôles et les autorisations côté serveur pour chaque lecture, fiche, export et mutation.
- Conserver les règles de réservation, de remise, de restitution, de remboursement, de calcul des commissions et les intégrations existantes. Isoler les changements financiers, prévoir une migration réversible et un rapprochement avant activation. Aucune modification de l’app publique hors dépendance indispensable documentée.

## Livraison

Fournir le diff, l’inventaire complété, les tests exécutés et leurs résultats, les captures avant/après par route, les écarts et les éventuels blocages. Ne déclarer une vue terminée qu’après vérification fonctionnelle. Fournir une procédure de retour arrière sans annuler ni rejouer de mouvements financiers.

Le prototype est autonome. Pour régénérer les visuels, utiliser Node 22 ou supérieur avec sharp installé, installer Poppins fourni pour le rendu système puis lancer node source/build.cjs. Les fichiers sources sont réservés au kit de conception.
