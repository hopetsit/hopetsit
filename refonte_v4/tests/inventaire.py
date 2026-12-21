#!/usr/bin/env python3
"""ADA 21/12/2026 — inventaire de l'admin (refonte V4, lot 1), relevé dans le CODE (admin_dashboard.html) :
pour chaque vue : ancre réelle, fonctions de chargement (showPage), lectures et écritures API (2 niveaux d'appels),
actions des boutons, sous-onglets, exports, confirmations. Écrit refonte_v4/inventaire.csv (séparateur « ; »)."""
import re, pathlib, csv, io
ICI = pathlib.Path(__file__).resolve().parent
RACINE = ICI.parents[1]
H = (RACINE / 'admin_dashboard.html').read_text()
H_CODE = re.sub(r'<!--ADA_I18N_START-->.*?<!--ADA_I18N_END-->', '', H, flags=re.S)
H_CODE = re.sub(r'<!--V4_2112_START-->.*?<!--V4_2112_END-->', '', H_CODE, flags=re.S)

# Pages : bloc HTML de chaque <div id="page-X" class="page">
starts = [(m.start(), m.group(1)) for m in re.finditer(r'<div id="page-([a-z0-9]+)" class="page', H_CODE)]
blocs = {}
for i, (pos, name) in enumerate(starts):
    end = starts[i + 1][0] if i + 1 < len(starts) else H_CODE.find('</div>\n    </div>\n  </div>', pos)
    blocs[name] = H_CODE[pos:end if end > pos else pos + 20000]
# Chargements déclenchés par showPage
sp = H_CODE[H_CODE.index('function showPage(name, el)'):]
sp = sp[:sp.index('\n}\n')]
loaders = {}
for m in re.finditer(r"if \(name === '([a-z0-9]+)'\)\s*\{?([^\n]*)", sp):
    loaders.setdefault(m.group(1), []).extend(re.findall(r'([A-Za-z_$][\w$]*)\(', m.group(2)))
# Corps des fonctions (déclarations et window.X = function)
funcs = {}
for m in re.finditer(r'\n\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|\n\s*window\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function', H_CODE):
    name = m.group(1) or m.group(2)
    body = H_CODE[m.end():m.end() + 9000]
    nxt = re.search(r'\n\s*(?:async\s+)?function\s|\n\s*window\.[\w$]+\s*=|\n\s*(?:var|const|let)\s+[A-Z0-9_]+\s*=', body)
    funcs.setdefault(name, body[:nxt.start()] if nxt else body[:4000])
SKIP = {'if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'api', 'escapeHtml', 't', 'showToast', 'showPage', 'setTimeout', 'Promise', 'String', 'Number', 'Date', 'Math', 'JSON', 'Object', 'Array', 'parseInt', 'encodeURIComponent', 'fetch', 'alert', 'confirm', 'prompt'}
def calls(body):
    return [c for c in set(re.findall(r'(?<![\w$.])([A-Za-z_$][\w$]*)\(', body)) if c in funcs and c not in SKIP]
def apis(body):
    out = set()
    for m in re.finditer(r"api\(\s*([`'\"])(/[^`'\"]*?)\1(?:\s*\+[^,)]*)?\s*(?:,\s*'([A-Z]+)')?", body):
        path = re.sub(r'\$\{[^}]*\}', ':x', m.group(2)).split('?')[0]
        out.add(((m.group(3) or 'GET'), path))
    return out
def walk(names, depth=2):
    seen, todo, api_set = set(), list(names), set()
    for _ in range(depth + 1):
        nxt = []
        for n in todo:
            if n in seen or n not in funcs: continue
            seen.add(n); b = funcs[n]; api_set |= apis(b); nxt += calls(b)
        todo = nxt
    return seen, api_set
def handlers(bloc):
    return sorted(set(re.findall(r'on(?:click|change|input|submit|toggle)="\s*(?:return\s+)?([A-Za-z_$][\w$.]*)\(', bloc)))
PLAN = [  # (section, page V4, clé du prototype, page réelle)
    ('Pilotage', 'Tableau de bord', 'dashboard', 'dashboard'), ('Pilotage', 'Demandes publiées', 'requests', 'requests1610'),
    ('Pilotage', 'Rendez-vous', 'meetings', 'rdv667'), ('Pilotage', 'Utilisateurs et inscriptions', 'members', 'owners'),
    ('Pilotage', 'Chat et messages', 'chat', 'chat'), ('Pilotage', 'Revenus et commission', 'income', 'payouts'),
    ('Pilotage', 'Avis et classement', 'reviews', 'reviews'), ('Pilotage', 'Pourquoi pas ?', 'why', 'ownerwhy'),
    ('Pilotage', 'À traiter', 'todo', 'queue'),
    ('Membres', 'Dernière connexion', 'last', 'activity'), ('Membres', 'Désinscriptions', 'departures', 'deletions'),
    ('Membres', 'Profils bloqués', 'blocked', 'blocked'), ('Membres', 'Identité (KYC)', 'identity', 'identity'), ('Membres', 'Animaux', 'pets', 'pets'),
    ('Prestations', 'Réservations', 'bookings', 'bookings'), ('Prestations', 'Remises de l’animal', 'handovers', 'handovers'),
    ('Prestations', 'Annonces et modération', 'moderation', 'annonces'),
    ('Finances', 'Paiements', 'payments', 'payments'), ('Finances', 'Portefeuilles et retraits', 'wallets', 'wallets'),
    ('Finances', 'Retraits des prestataires', 'withdrawals', '@withdrawals'), ('Finances', 'Virements IBAN', 'iban', 'iban'),
    ('Finances', 'Boutique', 'shop', 'boosts'), ('Finances', 'Abonnements PawFollow', 'follow', 'pawfollow'),
    ('Finances', 'Abonnements PawPremium', 'premium', 'pawpremium'), ('Finances', 'Factures', 'invoices', 'invoices'), ('Finances', 'Comptabilité', 'books', 'accounting'),
    ('Carte et communauté', 'PawMap', 'map', 'pawmap'), ('Carte et communauté', 'Signalements PawMap (chiffres)', 'mapreports', 'reportstats'),
    ('Carte et communauté', 'PawSpot', 'spots', 'pawspot'), ('Carte et communauté', 'PawPoints et peluches', 'points', 'pawpoints'),
    ('Carte et communauté', 'Avantages fidélité', 'loyalty', 'loyalty'), ('Carte et communauté', 'Messages dans l’app', 'broadcast', 'announcements'),
    ('Croissance', 'Trafic du site', 'traffic', 'traffic'), ('Croissance', 'Promotions, codes et e-mails', 'promos', 'promotions'),
    ('Croissance', 'Versions de l’app et tarifs', 'versions', 'pricing'),
    ('Modération et support', 'Signalements', 'reports', 'reports'), ('Modération et support', 'Litiges', 'disputes', 'disputes'),
    ('Modération et support', 'Bugs et idées', 'bugs', 'bugs'), ('Modération et support', 'Journal de l’app', 'logs', 'applog'),
    ('Modération et support', 'Rechercher un compte, bannir', 'accounts', 'moderation'), ('Modération et support', 'Mots interdits et filtre', 'words', 'filtre'),
    ('Réglages', 'Services', 'services', 'services'), ('Réglages', 'CGU', 'terms', 'terms'), ('Réglages', 'Confidentialité', 'privacy', 'privacy'),
    ('Pages hors menu', 'Gardiens (liste dédiée)', '', 'sitters'), ('Pages hors menu', 'Promeneurs (liste dédiée)', '', 'walkers'),
]
LOT3 = {
    'payments': 'Une carte par devise (encaissé, part des pros, commission brute, net HoPetSit ou « Inconnu ») ; onglet Paiements reçus : liste V4 une ligne par paiement réel (GET /api/v1/admin/finance-v4/payments), même couple signalé, filtres période 30 j / 6 mois / 2 ans / tout, tests, prestataire, état de la part ; fiche : part du prestataire et commission séparées avec leur état, frais, net, qui doit agir, références, chronologie, affectations (deux sens, « À rapprocher ») ; export CSV V4 ; 5 onglets, filtre prestataire, historique et export d\'origine conservés ; traitement des retraits derrière confirmation',
    '@withdrawals': 'Liste V4 dans l\'onglet (GET …/withdrawals) : une carte par devise, état, dates de demande et de règlement, référence, identifiant de requête, motif, devise, compte masqué, dernière preuve datée, « accusé de réception ≠ arrivée », statut incertain signalé, affectations',
    'wallets': 'Une carte par devise (dû aux pros = retirable + en cours, déjà viré à part) ; liste V4 (GET …/wallets) avec période, tests, soldes positifs ; fiche : cumul des crédits écrit « ce n\'est PAS le solde », affectations ; historique d\'origine conservé',
    'iban': 'Indicateurs : virements manuels en attente par devise, comptes bancaires, sans compte par défaut ; marquer viré = référence obligatoire + justificatif contrôlé (plus de double paiement avec Airwallex)',
    'boosts': 'Catégories séparées (payés, cadeaux, essais, remboursés, tests, sans trace, doublons comptés une fois), une carte par devise, frais par canal (« Inconnus » écrit), fiche (frais, identifiant du paiement, facture) ; liste d\'origine conservée',
    'pawfollow': 'Indicateurs : suivis actifs, fin sous 7 jours, formules Famille ; aucun renouvellement supposé, accès GPS jamais déduit',
    'pawpremium': 'Indicateurs : Premium actifs, expirent sous 7 jours, annuels ; jamais de renouvellement inventé',
    'invoices': 'Indicateurs : factures, dernier numéro, devises ; séquence et numérotation inchangées',
    'accounting': 'Rapprochement par devise (GET …/books) : solde réglé ou « À vérifier », dû aux pros, prestations bloquées, autres engagements, retraits société engagés, gains restants, écart et couverture, non attribué, incertain ; tableau par jour et devise ; export CSV ; ne libère jamais de fonds',
}
LOT4 = {
    'pawmap': 'Pas de carte Google dans cette page de l\'admin (page d\'analyse) : rien retiré ; ajout de la vue par zone (signalements par ville, sans coordonnées) ; 3 indicateurs ; import des lieux et modération des signalements inchangés',
    'reportstats': '3 indicateurs (signalements, type le plus signalé, masqués)',
    'pawspot': '3 indicateurs (abonnés, essais à part, créateurs classés)',
    'pawpoints': '3 indicateurs (cadeaux à préparer avec ancienneté, échanges, membres classés) ; adresses jamais en liste ; aucun ajustement manuel de points dans l\'admin (rien à protéger de plus)',
    'loyalty': '3 indicateurs = aperçu des bénéficiaires ; page en lecture seule (aucune modification possible ici)',
    'announcements': 'Brouillon séparé des envois (champ draft côté serveur, jamais servi aux téléphones) ; publication = aperçu FR/EN/ES, audience (rôles, plates-formes, build) et volume estimé confirmés ; publier un brouillon depuis la liste ; pop-up Android / Apple et « Qui a mis à jour l\'app » conservés',
    'traffic': '3 indicateurs avec période et modèle d\'attribution écrits',
    'promotions': 'Codes privés masqués (« Afficher » sur demande, texte échappé) ; campagne ET e-mail de test confirmés (destinataires, sujet, aperçu)',
    'pricing': 'Enregistrer tarifs / versions = confirmation ; « réservations et achats existants inchangés » écrit (prix figé à la création)',
    'reports': '3 indicateurs (à examiner, plus de 48 h, total)',
    'disputes': 'Colonnes contesté / retenu pour le prestataire / restitué ; verser ou rembourser = montants rappelés, justification ≥ 10 caractères et case « argent réel » (règle d\'argent inchangée)',
    'bugs': 'Incidents et suggestions comptés à part',
    'applog': 'Recherche par trace (empreinte), code, écran, route ou message ; e-mails, téléphones, IBAN, cartes, jetons, clés et codes masqués dans tous les aperçus ; résumé repris dans les cartes',
    'moderation': 'Consultation par défaut : sanctions cachées dans la liste, dans la fiche seulement ; suspendre / bannir / réactiver = motif obligatoire, bannir = identité confirmée',
    'filtre': 'Ajout d\'un mot = confirmation ; suppression déjà confirmée',
    'services': 'Enregistrer = confirmation (réservations existantes inchangées)',
    'terms': 'Publication confirmée (langue, version, longueur) ; texte juridique inchangé',
    'privacy': 'Publication confirmée (langue, version, longueur) ; texte juridique inchangé',
}
PILOT = {'dashboard', 'requests1610', 'rdv667', 'owners', 'chat', 'payouts', 'reviews', 'ownerwhy', 'queue'}
LOT2 = {
    'activity': '3 indicateurs (personnes actives, actives sur 24 h, sessions) qui suivent la période choisie ; « dernière activité » à l\'heure de Paris, distincte de la dernière authentification (non enregistrée), aucun « en ligne » déduit ; fiche de la personne avec ses sessions (avant : fenêtre d\'alerte)',
    'deletions': '3 indicateurs (suppressions, 30 jours, désabonnés des e-mails comptés à part via GET /admin/account-deletions → optOut) ; liste anonymisée inchangée',
    'blocked': '3 indicateurs (bloqués, bannis, suspendus ; échéance : aucune) ; colonnes Échéance et Auteur ; déblocage = fenêtre de confirmation avec rappel du motif, motif obligatoire (5 car.) et case de vérification, motif exigé aussi par le serveur (400 sinon) ; recours indiqué',
    'identity': '3 indicateurs (à valider, payées pas vérifiées, vérifiées + montant des contrôles) cliquables vers les onglets ; colonne « Paiement du contrôle » séparée de « Décision » (kycPaidAt renvoyé par le serveur) ; pièce d\'identité retirée de la liste, accessible dans la fiche seulement ; rejet = raison obligatoire',
    'pets': '3 indicateurs (animaux, catégorie la plus fréquente, ajoutés sur 30 j) ; fiche sans note privée (le serveur ne renvoie pas les notes)',
    'bookings': 'Toutes les réservations (limit=1000, avant 100) ; montants dans la vraie devise (avant « € » même en USD) ; colonne Lieu ; 3 indicateurs (à payer, payées à venir, montant payé par devise) ; fiche : dates validées ou proposées, prix final, commission, net, type et lieu, historique daté, remise/retour avec code masqué (« Afficher » sur demande), accès « Ouvrir le chat » et « Voir le paiement », « Détail complet et statut » (fenêtre existante)',
    'handovers': '3 indicateurs (remises suivies, à confirmer ou en retard, animal chez le prestataire) ; clic → fiche de la réservation (avant : fenêtre muette si la réservation n\'était pas parmi les 100 chargées) ; code jamais dans la liste ; aucune écriture à la consultation ; pastilles sans gris',
    'annonces': '3 indicateurs (en ligne, masquées : totaux globaux ; liste affichée selon filtres) ; masquer / remettre en ligne / supprimer = fenêtre avec raison obligatoire (serveur : 400 sans raison pour masquer et remettre en ligne), suppression avec case « sans retour possible » ; historique de modération gardé et affiché ; raison échappée (avant : injectée telle quelle)',
}
APRES_PILOT = {
    'dashboard': '3 sources colorées (commissions, identité, boutique : brut, frais, net ou « frais inconnus »), activité du jour (6 compteurs cliquables), priorités du jour (liste + fiche, filtre par état), parcours pub ; période, simulation des frais, resynchronisation et onglets Membres / Cette semaine / Tout le détail inchangés',
    'requests1610': '3 indicateurs (demandes, sans candidat dont < 48 h, payées via demande + ventes directes à part) cliquables vers les étapes ; liste V6 + fiche inchangées',
    'rdv667': '3 indicateurs (à confirmer, à venir, réservées ensuite) ; cartes V6 inchangées ; lecture aussi depuis le tableau de bord',
    'owners': '3 indicateurs par rôle (couleurs rôle, tests exclus, 7 jours) cliquables vers le filtre rôle ; fiche latérale sur chaque ligne du tableau',
    'chat': '3 indicateurs (conversations, sans message, réservation payée) ; liste et fil inchangés',
    'payouts': '3 montants par devise (disponible ou « À vérifier », dû aux prestataires, attend pour toi) via GET /admin/company-balance ; ventes du jour par source + fiche « Plafond HoPetSit » ; accès Paiements / Identité / Boutique / Comptabilité ; héros « Solde retirable » : « À vérifier » et retrait désactivé si Airwallex illisible',
    'reviews': '3 indicateurs (avis, note moyenne ou « Inconnu », signalés)',
    'ownerwhy': '3 indicateurs (réponses, motif le plus cité, plus besoin de garde) : motifs déclarés seulement',
    'queue': '3 indicateurs (dossiers ouverts, + de 48 h, sources lues : total « Inconnu » si tout est illisible)',
}
COMMUN = 'Commun V4 : menu 8 sections repliable + recherche sans accents, « Admin / Section », titre + question, fraîcheur, alerte erreur + Réessayer / accès refusé / données périmées, filtres actifs en pastilles effaçables, fiche latérale sur les lignes de tableau (tiroir tablette, plein écran mobile), historique navigateur et favoris'
rows = []
def ligne(section, titre, cle, page, extra=None):
    virt = page.startswith('@')
    real = 'payments' if virt else page
    bloc = blocs.get(real, '')
    ld = loaders.get(real, [])
    hs = handlers(bloc)
    hs = [h for h in hs if h not in SKIP]
    seen, api_set = walk([x for x in ld + hs if x not in SKIP])
    for nm in seen:
        pass
    gets = sorted(p for m, p in api_set if m == 'GET'); posts = sorted(f'{m} {p}' for m, p in api_set if m != 'GET')
    corps = ''.join(funcs.get(n, '') for n in seen) + bloc
    tabs = sorted(set(re.findall(r"onclick=\"([A-Za-z0-9_]*[Tt]ab)\('([^']+)'", bloc)))
    n_conf = corps.count('confirm(') + corps.count('prompt(')
    exp = sorted(set(re.findall(r'(export[A-Za-z0-9_]*CSV|[A-Za-z0-9_]*[Cc]sv[A-Za-z0-9_]*)\(', corps)))
    route = ('#withdrawals (onglet « Retraits des prestataires » de page-payments)' if virt else f'#{page} · page-{page}')
    if cle and cle != page and not virt: route += f' · alias #{cle}'
    route += ' · lectures : ' + (', '.join(gets) if gets else 'aucune')
    if posts: route += ' · écritures : ' + ', '.join(posts)
    avant = 'Chargement : ' + (', '.join(sorted(set(ld))) or '—') + ' · actions : ' + (', '.join(hs) or '—')
    if tabs: avant += ' · sous-onglets : ' + ', '.join(f'{a}({b})' for a, b in tabs)
    if exp: avant += ' · exports : ' + ', '.join(exp)
    if n_conf: avant += f' · confirmations : {n_conf}'
    if extra: avant += ' · ' + extra
    if page in LOT3:
        apres = 'Toutes les actions d\'avant conservées. ' + LOT3[page] + '. ' + COMMUN
        tests = 'refonte_v4/tests/recette_lot3.py (58 cas : même couple, plusieurs devises, frais absents, litige, retrait en attente, rejet, plafond À vérifier ; 0 virement) + captures 1280/390' + (' /768' if page == 'payments' else '')
        statut = 'Fait et vérifié (lot 3)'
    elif page in LOT4:
        apres = 'Toutes les actions d\'avant conservées. ' + LOT4[page] + '. ' + COMMUN
        tests = 'refonte_v4/tests/recette_lot4.py (84 cas, aucun envoi réel) + captures 1280/390 ; jest adminLot4V4 + suites des messages dans l\'app'
        statut = 'Fait et vérifié (lot 4)'
    elif page in LOT2:
        apres = 'Toutes les actions d\'avant conservées. ' + LOT2[page] + '. ' + COMMUN
        tests = 'refonte_v4/tests/recette_lot2.py (76 cas) + captures 1280/390' + (' /768' if page == 'bookings' else '') + ' ; jest adminLot2V4 + suites des routes touchées'
        statut = 'Fait et vérifié (lot 2)'
    elif page in PILOT:
        apres = 'Toutes les actions d\'avant conservées. ' + APRES_PILOT[page] + '. ' + COMMUN
        tests = 'refonte_v4/tests/recette_pilotage.py (82 cas) + captures 1280/390' + (' /768' if page == 'dashboard' else '') + ' ; jest des routes lues'
        statut = 'Fait et vérifié (lot 1)'
    else:
        apres = 'Toutes les actions d\'avant conservées. ' + COMMUN + ' ; contenu de page inchangé (palette V4 seulement)'
        tests = 'Menu, titre, lien direct et retour vérifiés (recette_pilotage.py) ; contenu : lot suivant'
        statut = {'Finances': 'Lot 3 (avec FLO)', 'Pages hors menu': 'Habillage commun (pages hors menu, ouvertes depuis Utilisateurs)'}.get(section, 'À faire')
        if virt: statut = 'Accès direct fait (lot 1) ; contenu : lot 3 (avec FLO)'
    if virt:
        apres = 'Toutes les actions d\'avant conservées. ' + LOT3['@withdrawals'] + '. ' + COMMUN
        tests = 'refonte_v4/tests/recette_lot3.py (accès direct, rejet, attente, preuve) + captures'
        statut = 'Fait et vérifié (lot 3)'
    rows.append([section, titre, cle, route, 'Admin seul (requireAdmin côté serveur : 401 → reconnexion, 403 → « Accès refusé »)', avant, apres, tests, statut])
for s_, t_, c_, p_ in PLAN:
    ligne(s_, t_, c_, p_)
# Vues et sous-vues découvertes, hors 44 pages
EXTRA = [
    ['Découvert', 'Tableau de bord : 4 onglets', '', 'page-dashboard · d24Tab(main|members|week|detail)', '', 'L\'essentiel · Membres · Cette semaine · Tout le détail (annonces en ligne, tous les compteurs, boutique par canal, paiements récents + tout l\'historique)', 'Conservés, onglet actif lisible (blanc sur chocolat)', 'recette_pilotage.py', 'Fait et vérifié'],
    ['Découvert', 'Tableau de bord : ancienne vue repliée', '', 'details#v6-old', '', 'Chiffres détaillés, l\'argent en trois, à faire, pub', 'Conservée', 'Capture', 'Fait'],
    ['Découvert', 'Paiements : 5 onglets', '', 'page-payments · pp0812Tab(overview|payments|payouts|withdrawals|shop)', '', 'Vue d\'ensemble · Paiements reçus · Versements · Retraits des prestataires · Boutique', 'Inchangés ; liste V4 des paiements dans « Paiements reçus », liste V4 des retraits dans « Retraits des prestataires » ; onglet Retraits ouvert par #withdrawals et par le menu', 'recette_pilotage.py + recette_lot3.py', 'Fait et vérifié (lot 3)'],
    ['Découvert', 'Lien e-mail vers une conversation', '', '#chat-<identifiant> (chat669Hash)', '', 'Ouvre la conversation', 'Conservé (lu au chargement, avant le tableau de bord)', 'Lecture du code', 'Inchangé'],
    ['Découvert', 'Raccourcis du tableau de bord', '', 'openStat(users|owners|sitters|walkers|pets|bookings…|revenue) · adaQueueOpen(clé)', '', 'Compteurs et cartes « À traiter » qui ouvrent la liste filtrée', 'Conservés ; adaQueueOpen(\'withdrawals\') ouvre désormais l\'onglet des retraits (avant : liste restée cachée)', 'recette_pilotage.py', 'Fait (correction)'],
    ['Découvert', 'Favoris #payouts / #payments / #wallets / #iban', '', 'location.hash', '', 'L\'adresse était réécrite en #dashboard à la connexion : le favori ouvrait toujours le tableau de bord', 'La page de l\'adresse s\'ouvre après le tableau de bord ; sans adresse : tableau de bord (règle du 10/10)', 'recette_pilotage.py (7 liens)', 'Fait (correction)'],
    ['Découvert', 'Retour navigateur', '', 'history', '', 'replaceState seulement : « retour » quittait l\'admin', 'Une entrée par page ; « retour » ferme d\'abord la fiche ouverte ; sélection retrouvée', 'recette_pilotage.py', 'Fait'],
    ['Découvert', 'Retour à l\'ancien rendu', '', '?v4=0 / ?v4=1 (localStorage adminV4)', '', '—', 'Bascule sans redéploiement', 'recette_pilotage.py', 'Fait'],
    ['Découvert', 'Réservation : fenêtre « Détail » (statut et paiement modifiables)', '', 'booking-modal · openBookingModal / saveBookingStatus (PATCH /admin/bookings/:id)', '', 'Montants en « € » quelle que soit la devise ; code de remise en clair ; muette hors des 100 réservations chargées', 'Vraie devise ; code masqué, « Afficher » sur demande ; lecture directe de la réservation si absente de la liste', 'recette_lot2.py', 'Fait et vérifié (lot 2)'],
    ['Découvert', 'Identité : 3 onglets', '', 'page-identity · idTab(pending|verified|paid)', '', 'À valider · Vérifiés · Payé mais pas vérifié', 'Conservés, ouverts aussi depuis les cartes', 'recette_lot2.py', 'Fait et vérifié (lot 2)'],
    ['Découvert', 'Annonces : historique des demandes effacées', '', 'page-annonces · ph11Load (GET /admin/posts-history-1111/list)', '', 'Liste paginée, tests en option', 'Conservé', 'Capture', 'Fait (lot 2)'],
    ['Découvert', 'Utilisateurs : actions bloquer / débloquer dans la liste', '', 'page-owners · unblockUser', '', 'Déblocage après un simple « OK »', 'Même fenêtre de confirmation avec motif que « Profils bloqués »', 'recette_lot2.py (même fonction)', 'Fait (lot 2)'],
    ['Découvert', 'Chat › Messages suspects et pause automatique', '', 'page-chat · sm1711Load, sm1711Dismiss, sm1711Suspend, sm1912Release', '', 'Suspension par prompt ; levée de pause par confirm', 'Suspension et levée de pause : motif obligatoire (fenêtre V4) ; classer sans suite déjà confirmé', 'recette_lot4.py', 'Fait et vérifié (lot 4)'],
    ['Découvert', 'Messages dans l\'app : pop-up Android / Apple', '', 'page-announcements · pop669Open / pop669Send', '', 'Destinataires visibles, confirmation', 'Conservé tel quel', 'recette_lot4.py', 'Fait (lot 4)'],
    ['Découvert', 'Changement de langue FR / EN / ES', '', 'setAdminLang + couche ADA_I18N', '', 'Traduction à l\'affichage', 'Textes V4 ajoutés au dictionnaire (trad_2112_v4.json, 685 entrées)', 'tester.py en es (banc fictif) + captures EN', 'Fait (EN/ES)'],
]
rows += EXTRA
buf = io.StringIO()
w = csv.writer(buf, delimiter=';', quoting=csv.QUOTE_MINIMAL, lineterminator='\n')
w.writerow(['Section', 'Page', 'Clé démo', 'Route réelle', 'Droits', 'Actions avant', 'Actions après', 'Tests', 'Statut'])
w.writerows(rows)
(ICI.parent / 'inventaire.csv').write_text('\ufeff' + buf.getvalue())
nb_api = set()
for r in rows: nb_api |= set(re.findall(r'(?:GET|POST|PATCH|PUT|DELETE)? ?(/[a-z0-9_\-/:.]+)', r[3]))
print(len(rows), 'lignes ;', len(PLAN), 'vues du plan + hors menu ;', len(EXTRA), 'vues/sous-vues découvertes ;', len(nb_api), 'chemins API distincts cités')
