#!/usr/bin/env python3
"""ADA 21/12/2026 — recette du LOT 2 (Membres + Prestations) contre le serveur LOCAL (base en mémoire, données
synthétiques). Les seules écritures partent vers cette base locale (déblocage, masquage d'annonce) pour prouver
le motif obligatoire. Usage : recette_lot2.py [port] — relancer serveur_local.cjs avant (jeu de données neuf)."""
import sys, pathlib, json, re
from playwright.sync_api import sync_playwright
ICI = pathlib.Path(__file__).resolve().parent
PORT = sys.argv[1] if len(sys.argv) > 1 else '5099'
BASE = f'http://localhost:{PORT}'
TOKEN = (ICI / '.jeton_local').read_text().strip()
res = []; errs = []; posts = []
def ok(nom, cond, info=''):
    res.append((nom, bool(cond), info)); print(('OK    ' if cond else 'ÉCHEC ') + nom + (f'  [{info}]' if info and not cond else ''))
PAGES = [('activity', 'Membres'), ('deletions', 'Membres'), ('blocked', 'Membres'), ('identity', 'Membres'), ('pets', 'Membres'),
         ('bookings', 'Prestations'), ('handovers', 'Prestations'), ('annonces', 'Prestations')]
def drawer_open(p): return p.evaluate("document.getElementById('v4-drawer').classList.contains('open')")
def drawer_text(p): return p.evaluate("document.getElementById('v4-drawer').innerText")
def go(p, name):
    grp = p.evaluate(f"(document.querySelector('.nav-item[data-page=\"{name}\"]').closest('.v4-grp')||{{}}).getAttribute && document.querySelector('.nav-item[data-page=\"{name}\"]').closest('.v4-grp').getAttribute('data-g')")
    if not p.evaluate(f"document.querySelector('.v4-grp[data-g=\"{grp}\"]').classList.contains('open')"):
        p.click(f'.v4-grp[data-g="{grp}"] .v4-grp-h'); p.wait_for_timeout(200)
    p.click(f'.nav-item[data-page="{name}"]'); p.wait_for_timeout(2800)
def api(p, path, method='GET', body=None):
    return p.evaluate("""async ([u,t,m,b])=>{const r=await fetch(u,{method:m,headers:{'Authorization':'Bearer '+t,'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined});return [r.status, await r.text()]}""", [BASE + path, TOKEN, method, body])
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ctx(w=1280, h=900):
        c = b.new_context(viewport={'width': w, 'height': h})
        c.add_init_script(f"if(!sessionStorage.getItem('rc')){{sessionStorage.setItem('rc','1');localStorage.clear();}}localStorage.setItem('admin_token','{TOKEN}');localStorage.setItem('admin_api_url','{BASE}');localStorage.setItem('adminLang','fr');")
        return c
    c = ctx(); p = c.new_page()
    p.on('pageerror', lambda e: errs.append(str(e)[:200]))
    p.on('console', lambda m: m.type == 'error' and 'fonts.googleapis' not in m.text and errs.append(m.text[:200]))
    p.on('request', lambda r: r.method != 'GET' and posts.append((r.method, r.url, r.post_data or '')))
    p.goto(BASE + '/admin'); p.wait_for_timeout(3000)
    for name, sec in PAGES:
        go(p, name)
        st = p.evaluate("""(()=>({act: document.querySelector('.page.active').id, h1: (document.querySelector('.v4-h1')||{}).textContent, q: (document.querySelector('.v4-q')||{}).textContent,
          path: (document.querySelector('.v4-path')||{}).textContent, hash: location.hash, fresh: (document.getElementById('v4-fresh')||{}).textContent,
          kpi: [...document.querySelectorAll('.page.active > .v4-kpis .v4-kpi .v')].map(e=>e.textContent.trim()), alerts: (document.getElementById('v4-alerts')||{}).textContent}))()""")
        ok(f'{name} : page, titre, question, « Admin / {sec} », #{name}', st['act'] == 'page-' + name and st['h1'] and st['q'] and sec in st['path'] and st['hash'] == '#' + name, json.dumps(st, ensure_ascii=False)[:300])
        ok(f'{name} : 3 indicateurs lus, aucune erreur, données fraîches', len(st['kpi']) == 3 and not any('Chargement' in k for k in st['kpi']) and not st['alerts'] and 'Données lues' in st['fresh'], json.dumps(st, ensure_ascii=False)[:300])
    # ── Dernière connexion
    go(p, 'activity')
    p.click('#activity-list tbody tr >> nth=0'); p.wait_for_timeout(1200)
    t = drawer_text(p)
    ok('dernière connexion : fiche (pas une alerte) avec sessions datées', drawer_open(p) and 'Sessions' in t and 'heure de Paris' in t and 'Chargement' not in t, t[:200])
    ok('dernière connexion : « dernière activité » distincte de l\'authentification, aucun « en ligne » déduit', 'pas enregistrée séparément' in t and 'en ligne' in t)
    p.go_back(); p.wait_for_timeout(400)
    ok('retour navigateur ferme la fiche', not drawer_open(p) and p.evaluate("document.querySelector('.page.active').id") == 'page-activity')
    p.select_option('#activity-days', '30'); p.wait_for_timeout(1500)
    ok('filtre période visible en pastille', any('30' in x for x in p.evaluate("[...document.querySelectorAll('#v4-chips .v4-chip')].map(c=>c.textContent)")))
    ok('indicateurs suivent la période choisie (30 j)', '30 j' in p.evaluate("document.querySelector('#page-activity .v4-kpi .m').textContent"))
    p.click('#v4-chips .v4-chip'); p.wait_for_timeout(1500)
    ok('pastille × → retour à 7 jours', p.evaluate("document.getElementById('activity-days').value") == '7')
    # ── Désinscriptions
    go(p, 'deletions')
    ok('désinscriptions : 2 suppressions et 1 désabonnement e-mail comptés à part', [x.strip() for x in p.evaluate("[...document.querySelectorAll('#page-deletions .v4-kpi .v')].map(e=>e.textContent)")] == ['2', '2', '1'], str(p.evaluate("[...document.querySelectorAll('#page-deletions .v4-kpi .v')].map(e=>e.textContent)")))
    ok('désinscriptions : aucune adresse e-mail dans la liste (anonymisée)', '@' not in p.evaluate("document.getElementById('del-list').innerText"))
    # ── Profils bloqués : jamais en un clic
    go(p, 'blocked')
    ok('profils bloqués : 2 blocages, colonnes échéance et auteur', p.evaluate("document.querySelectorAll('#blocked-list tbody tr').length") == 2 and 'Échéance' in p.evaluate("document.querySelector('#blocked-list thead').textContent"))
    n0 = len(posts)
    p.click('#blocked-list tbody tr:nth-child(1) button'); p.wait_for_timeout(300)
    ok('débloquer → fenêtre de confirmation (pas d\'envoi)', p.evaluate("!!document.getElementById('v4-ask')") and len(posts) == n0)
    ok('fenêtre : rappelle le motif du blocage', 'Motif du blocage' in p.evaluate("document.getElementById('v4-ask').innerText"))
    p.fill('#v4-ask-r', 'abc'); p.wait_for_timeout(100)
    ok('motif trop court → bouton désactivé', p.evaluate("document.getElementById('v4-ask-ok').disabled"))
    p.fill('#v4-ask-r', 'Erreur de modération vérifiée'); p.wait_for_timeout(100)
    ok('case de vérification non cochée → bouton désactivé', p.evaluate("document.getElementById('v4-ask-ok').disabled"))
    p.click('#v4-ask-no'); p.wait_for_timeout(300)
    ok('« Annuler » → rien n\'est envoyé', len(posts) == n0 and not p.evaluate("!!document.getElementById('v4-ask')"))
    st400 = api(p, '/admin/users/000000000000000000000000/unblock', 'POST', {'role': 'sitter'})
    ok('serveur : déblocage sans motif refusé (400)', st400[0] == 400 and 'REASON_REQUIRED' in st400[1], str(st400))
    p.click('#blocked-list tbody tr:nth-child(1) button'); p.wait_for_timeout(300)
    p.fill('#v4-ask-r', 'Erreur de modération vérifiée'); p.check('#v4-ask-c'); p.click('#v4-ask-ok'); p.wait_for_timeout(1800)
    last = posts[-1] if posts else ('', '', '')
    ok('débloquer avec motif → POST avec le motif, liste mise à jour', '/unblock' in last[1] and 'Erreur de modération' in last[2] and p.evaluate("document.querySelectorAll('#blocked-list tbody tr').length") == 1, str(last)[:200])
    # ── Identité
    go(p, 'identity')
    ok('identité : aucun lien vers une pièce dans la liste', p.evaluate("[...document.querySelectorAll('#identity-list a')].every(a=>!a.offsetParent)") and 'dans la fiche' in p.evaluate("document.getElementById('identity-list').innerText"))
    ok('identité : paiement du contrôle séparé de la décision', 'Paiement du contrôle' in p.evaluate("document.querySelector('#page-identity .pp-pane[data-pane=pending] thead').textContent") and 'Décision' in p.evaluate("document.querySelector('#page-identity .pp-pane[data-pane=pending] thead').textContent"))
    p.click('#identity-list tr:has-text("Léa") td >> nth=0'); p.wait_for_timeout(400)
    ok('identité : la pièce n\'est accessible que dans la fiche', drawer_open(p) and p.evaluate("[...document.querySelectorAll('#v4-drawer a')].some(a=>a.offsetParent&&/document/i.test(a.textContent))"))
    n0 = len(posts)
    p.click('#v4-drawer button:has-text("Rejeter")'); p.wait_for_timeout(300)
    ok('identité : rejeter → raison demandée', p.evaluate("!!document.getElementById('v4-ask')"))
    p.keyboard.press('Escape'); p.wait_for_timeout(200)
    ok('Échap → rien envoyé', len(posts) == n0)
    p.keyboard.press('Escape')
    for tab in ['verified', 'paid', 'pending']:
        p.click(f'#id-tabs .subtab[data-id="{tab}"]'); p.wait_for_timeout(400)
        ok(f'identité : onglet « {tab} » conservé', p.evaluate(f"document.querySelector('#page-identity .pp-pane[data-pane=\"{tab}\"]').classList.contains('active')"))
    p.click('#page-identity .v4-kpi.b'); p.wait_for_timeout(300)
    ok('identité : carte « Payées, pas encore vérifiées » → onglet correspondant', p.evaluate("document.querySelector('#page-identity .pp-pane[data-pane=paid]').classList.contains('active')"))
    # ── Animaux
    go(p, 'pets')
    p.click('#pets-table-body tbody tr:has-text("Mina") td >> nth=1'); p.wait_for_timeout(300)
    ok('animaux : fiche sans note privée', drawer_open(p) and 'NOTE PRIVEE' not in drawer_text(p) and 'NOTE PRIVEE' not in p.evaluate("document.body.innerText"))
    p.keyboard.press('Escape'); p.fill('#pets-search', 'mina'); p.wait_for_timeout(500)
    ok('animaux : recherche + pastille', p.evaluate("document.querySelectorAll('#pets-table-body tbody tr').length") == 1 and p.evaluate("document.querySelectorAll('#v4-chips .v4-chip').length") >= 1)
    p.click('#v4-chips .v4-chip'); p.wait_for_timeout(400)
    ok('animaux : pastille × → liste complète', p.evaluate("document.querySelectorAll('#pets-table-body tbody tr').length") == 3)
    # ── Réservations
    go(p, 'bookings')
    k = p.evaluate("document.querySelector('#page-bookings .v4-kpi.g .v').textContent")
    ok('réservations : montant payé par devise, jamais additionné', '€' in k and '$' in k, k)
    usd = p.evaluate("[...document.querySelectorAll('#bookings-table-body tbody tr')].map(r=>r.innerText).find(t=>t.includes('Nora'))||''")
    ok('réservations : réservation en dollars affichée en $ (avant : €)', '$' in usd and '€' not in usd, usd[:200])
    ok('réservations : colonne Lieu (chez le propriétaire, point de rendez-vous…)', 'Chez le propriétaire' in p.evaluate("document.getElementById('bookings-table-body').innerText") and 'Point de rendez-vous' in p.evaluate("document.getElementById('bookings-table-body').innerText"))
    p.click('#bookings-table-body tbody tr:has-text("Craig") td >> nth=1'); p.wait_for_timeout(1500)
    t = drawer_text(p)
    ok('réservations : fiche (dates validées, prix final, type et lieu, historique)', all(x in t for x in ['Dates validées', 'Prix final', 'Type de garde', 'Lieu', 'Historique', 'Payée']), t[:300])
    ok('réservations : code de remise masqué dans la fiche', '••••' in t and '4821' not in t)
    p.click('#v4-drawer button:has-text("Afficher")'); p.wait_for_timeout(200)
    ok('réservations : code visible seulement sur demande', '4821' in drawer_text(p))
    ok('réservations : 4821 jamais dans la liste', '4821' not in p.evaluate("document.querySelector('.page.active').innerText"))
    p.click('#v4-drawer button:has-text("Ouvrir le chat")'); p.wait_for_timeout(2500)
    ok('réservations : « Ouvrir le chat » → Chat filtré sur le propriétaire', p.evaluate("document.querySelector('.page.active').id") == 'page-chat' and 'fictif2' in p.evaluate("document.getElementById('c18-q').value"))
    p.go_back(); p.wait_for_timeout(2500)
    ok('retour → réservations, ligne sélectionnée conservée', p.evaluate("document.querySelector('.page.active').id") == 'page-bookings' and 'Craig' in p.evaluate("(document.querySelector('#bookings-table-body tr.v4-sel')||{}).innerText||''"))
    p.click('#bookings-table-body tbody tr:has-text("Craig") button'); p.wait_for_timeout(800)
    ok('réservations : bouton « Détail » → fenêtre existante (statut modifiable)', p.evaluate("document.getElementById('booking-modal').classList.contains('open')") and p.evaluate("!!document.getElementById('edit-status')"))
    ok('fenêtre de réservation : devise réelle', '€' in p.evaluate("document.getElementById('modal-booking-content').innerText"))
    p.evaluate("document.getElementById('booking-modal').classList.remove('open')")
    p.select_option('#booking-status-filter', 'paid'); p.wait_for_timeout(400)
    ok('réservations : filtre statut + pastille', p.evaluate("document.querySelectorAll('#bookings-table-body tbody tr').length") == 2 and p.evaluate("document.querySelectorAll('#v4-chips .v4-chip').length") >= 1)
    p.click('#v4-chips .v4-chip'); p.wait_for_timeout(300)
    # ── Remises de l'animal
    go(p, 'handovers')
    ok('remises : code jamais affiché dans la liste', '4821' not in p.evaluate("document.querySelector('.page.active').innerText"))
    grey = p.evaluate("[...document.querySelectorAll('#page-handovers span')].some(s=>['rgb(110, 110, 115)','rgb(242, 242, 247)'].includes(getComputedStyle(s).color)||getComputedStyle(s).backgroundColor==='rgb(242, 242, 247)')")
    ok('remises : aucune pastille grise', not grey)
    n0 = len(posts)
    p.click('#ho-list tbody tr >> nth=0'); p.wait_for_timeout(1500)
    ok('remises : clic → fiche de la réservation (et non une fenêtre)', drawer_open(p) and 'Remise et retour' in drawer_text(p) and not p.evaluate("document.getElementById('booking-modal').classList.contains('open')"))
    ok('remises : aucune écriture déclenchée par la consultation', len(posts) == n0)
    p.keyboard.press('Escape')
    # ── Annonces et modération
    go(p, 'annonces')
    ok('annonces : en ligne 6 / masquées 1 (totaux globaux)', [x.strip() for x in p.evaluate("[...document.querySelectorAll('#page-annonces .v4-kpi .v')].map(e=>e.textContent)")][:2] == ['6', '1'])
    ok('annonces : raison, auteur et date d\'un masquage visibles', 'Raison : Coordonnées' in p.evaluate("document.getElementById('annonces-list').innerText"))
    n0 = len(posts)
    p.click('#annonces-list button:has-text("Ban") >> nth=0'); p.wait_for_timeout(300)
    ok('masquer → raison demandée, rien envoyé', p.evaluate("!!document.getElementById('v4-ask')") and len(posts) == n0)
    p.fill('#v4-ask-r', 'Coordonnées dans le texte'); p.click('#v4-ask-ok'); p.wait_for_timeout(2000)
    last = posts[-1] if posts else ('', '', '')
    ok('masquer avec raison → POST avec la raison', '/ban' in last[1] and 'Coordonnées dans le texte' in last[2], str(last)[:200])
    ok('historique de modération affiché', 'masquée : Coordonnées dans le texte' in p.evaluate("[...document.querySelectorAll('#annonces-list details')].map(d=>d.textContent).join(' ')"))
    pid = re.search(r'/posts/([a-f0-9]{24})/ban', last[1]).group(1) if re.search(r'/posts/([a-f0-9]{24})/ban', last[1]) else ''
    st400 = api(p, f'/admin/posts/{pid}/unban', 'POST', {})
    ok('serveur : remise en ligne sans raison refusée (400)', st400[0] == 400, str(st400))
    st400 = api(p, f'/admin/posts/{pid}/ban', 'POST', {})
    ok('serveur : masquage sans raison refusé (400)', st400[0] == 400, str(st400))
    n0 = len(posts)
    p.click('#annonces-list button:has-text("Supprimer") >> nth=0'); p.wait_for_timeout(300)
    p.fill('#v4-ask-r', 'Doublon fictif'); p.wait_for_timeout(100)
    ok('supprimer : confirmation « sans retour possible » obligatoire', p.evaluate("document.getElementById('v4-ask-ok').disabled"))
    p.click('#v4-ask-no'); p.wait_for_timeout(200)
    ok('supprimer annulé → rien envoyé', len(posts) == n0)
    c.close()
    # ── Ancien rendu (?v4=0) : le déblocage demande quand même un motif (fenêtre du navigateur)
    c = ctx(); q = c.new_page(); qposts = []
    q.on('request', lambda r: r.method != 'GET' and qposts.append(r.url))
    q.goto(BASE + '/admin?v4=0#blocked'); q.wait_for_timeout(2500); q.evaluate("showPage('blocked')"); q.wait_for_timeout(1500)
    q.once('dialog', lambda d: d.dismiss())
    q.click('#blocked-list tbody tr:nth-child(1) button'); q.wait_for_timeout(600)
    ok('?v4=0 : déblocage demande un motif, annulé → rien envoyé', not qposts)
    q.goto(BASE + '/admin?v4=1'); q.wait_for_timeout(1500); c.close()
    # ── 390 et 768
    for w, h in [(390, 844), (768, 1024)]:
        c = ctx(w, h); m = c.new_page(); m.on('pageerror', lambda e: errs.append(str(e)[:200]))
        m.goto(BASE + '/admin#bookings'); m.wait_for_timeout(4000)
        ok(f'{w} px : réservations sans défilement horizontal de la page', m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
        m.click('#bookings-table-body tbody tr:has-text("Craig") td >> nth=1'); m.wait_for_timeout(1200)
        bw = m.evaluate("document.getElementById('v4-drawer').getBoundingClientRect().width")
        ok(f'{w} px : fiche réservation ' + ('plein écran' if w == 390 else 'en tiroir'), (abs(bw - w) < 2) if w == 390 else (400 <= bw < w), str(bw))
        m.go_back(); m.wait_for_timeout(400)
        ok(f'{w} px : retour ferme la fiche', not m.evaluate("document.getElementById('v4-drawer').classList.contains('open')"))
        c.close()
    b.close()
bad = [r for r in res if not r[1]]
print(f'\n{len(res) - len(bad)} / {len(res)} cas réussis')
print('erreurs console / JS (hors 400 provoqués exprès) :', len([e for e in errs if 'status of 400' not in e])); [print('  ', e) for e in errs[:10]]
(ICI / 'recette_lot2.json').write_text(json.dumps({'cas': [{'nom': n, 'ok': o, 'info': i} for n, o, i in res], 'erreurs': errs}, ensure_ascii=False, indent=1))
sys.exit(1 if bad else 0)
