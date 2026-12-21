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
PILOT = {'dashboard', 'requests1610', 'rdv667', 'owners', 'chat', 'payouts', 'reviews', 'ownerwhy', 'queue'}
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
    if page in PILOT:
        apres = 'Toutes les actions d\'avant conservées. ' + APRES_PILOT[page] + '. ' + COMMUN
        tests = 'refonte_v4/tests/recette_pilotage.py (82 cas) + captures 1280/390' + (' /768' if page == 'dashboard' else '') + ' ; jest des routes lues'
        statut = 'Fait et vérifié (lot 1)'
    else:
        apres = 'Toutes les actions d\'avant conservées. ' + COMMUN + ' ; contenu de page inchangé (palette V4 seulement)'
        tests = 'Menu, titre, lien direct et retour vérifiés (recette_pilotage.py) ; contenu : lot suivant'
        statut = {'Membres': 'Lot 2', 'Prestations': 'Lot 2', 'Finances': 'Lot 3 (avec FLO)'}.get(section, 'Lot 4')
        if virt: statut = 'Accès direct fait (lot 1) ; contenu : lot 3 (avec FLO)'
    rows.append([section, titre, cle, route, 'Admin seul (requireAdmin côté serveur : 401 → reconnexion, 403 → « Accès refusé »)', avant, apres, tests, statut])
for s_, t_, c_, p_ in PLAN:
    ligne(s_, t_, c_, p_)
# Vues et sous-vues découvertes, hors 44 pages
EXTRA = [
    ['Découvert', 'Tableau de bord : 4 onglets', '', 'page-dashboard · d24Tab(main|members|week|detail)', '', 'L\'essentiel · Membres · Cette semaine · Tout le détail (annonces en ligne, tous les compteurs, boutique par canal, paiements récents + tout l\'historique)', 'Conservés, onglet actif lisible (blanc sur chocolat)', 'recette_pilotage.py', 'Fait et vérifié'],
    ['Découvert', 'Tableau de bord : ancienne vue repliée', '', 'details#v6-old', '', 'Chiffres détaillés, l\'argent en trois, à faire, pub', 'Conservée', 'Capture', 'Fait'],
    ['Découvert', 'Paiements : 5 onglets', '', 'page-payments · pp0812Tab(overview|payments|payouts|withdrawals|shop)', '', 'Vue d\'ensemble · Paiements reçus · Versements · Retraits des prestataires · Boutique', 'Inchangés ; onglet Retraits ouvert par #withdrawals et par le menu', 'recette_pilotage.py', 'Lot 3 (avec FLO)'],
    ['Découvert', 'Lien e-mail vers une conversation', '', '#chat-<identifiant> (chat669Hash)', '', 'Ouvre la conversation', 'Conservé (lu au chargement, avant le tableau de bord)', 'Lecture du code', 'Inchangé'],
    ['Découvert', 'Raccourcis du tableau de bord', '', 'openStat(users|owners|sitters|walkers|pets|bookings…|revenue) · adaQueueOpen(clé)', '', 'Compteurs et cartes « À traiter » qui ouvrent la liste filtrée', 'Conservés ; adaQueueOpen(\'withdrawals\') ouvre désormais l\'onglet des retraits (avant : liste restée cachée)', 'recette_pilotage.py', 'Fait (correction)'],
    ['Découvert', 'Favoris #payouts / #payments / #wallets / #iban', '', 'location.hash', '', 'L\'adresse était réécrite en #dashboard à la connexion : le favori ouvrait toujours le tableau de bord', 'La page de l\'adresse s\'ouvre après le tableau de bord ; sans adresse : tableau de bord (règle du 10/10)', 'recette_pilotage.py (7 liens)', 'Fait (correction)'],
    ['Découvert', 'Retour navigateur', '', 'history', '', 'replaceState seulement : « retour » quittait l\'admin', 'Une entrée par page ; « retour » ferme d\'abord la fiche ouverte ; sélection retrouvée', 'recette_pilotage.py', 'Fait'],
    ['Découvert', 'Retour à l\'ancien rendu', '', '?v4=0 / ?v4=1 (localStorage adminV4)', '', '—', 'Bascule sans redéploiement', 'recette_pilotage.py', 'Fait'],
    ['Découvert', 'Changement de langue FR / EN / ES', '', 'setAdminLang + couche ADA_I18N', '', 'Traduction à l\'affichage', 'Textes V4 ajoutés au dictionnaire (trad_2112_v4.json)', 'tester.py en es (banc fictif)', 'Voir rapport'],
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
