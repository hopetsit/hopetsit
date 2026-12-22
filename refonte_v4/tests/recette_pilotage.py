#!/usr/bin/env python3
"""ADA 21/12/2026 — recette fonctionnelle du LOT 1 (composants communs + Pilotage) contre le serveur LOCAL
(serveur_local.cjs : base en mémoire, données synthétiques). Aucune écriture : seules des lectures GET partent,
les échecs/refus sont simulés dans le navigateur (interception). Usage : recette_pilotage.py [port]
Sortie : une ligne par cas « OK / ÉCHEC », puis le total ; code de sortie 1 si un cas échoue."""
import sys, pathlib, json, re
from playwright.sync_api import sync_playwright
ICI = pathlib.Path(__file__).resolve().parent
PORT = sys.argv[1] if len(sys.argv) > 1 else '5099'
BASE = f'http://localhost:{PORT}'
TOKEN = (ICI / '.jeton_local').read_text().strip()
res = []; errs = []
def ok(nom, cond, info=''):
    res.append((nom, bool(cond), info)); print(('OK    ' if cond else 'ÉCHEC ') + nom + (f'  [{info}]' if info and not cond else ''))
PILOTAGE = ['dashboard', 'requests1610', 'rdv667', 'owners', 'chat', 'payouts', 'reviews', 'ownerwhy', 'queue']
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ctx(w=1280, h=900):
        c = b.new_context(viewport={'width': w, 'height': h})
        c.add_init_script(f"if(!sessionStorage.getItem('rc')){{sessionStorage.setItem('rc','1');localStorage.clear();}}localStorage.setItem('admin_token','{TOKEN}');localStorage.setItem('admin_api_url','{BASE}');localStorage.setItem('adminLang','fr');")
        return c
    c = ctx(); p = c.new_page()
    p.on('pageerror', lambda e: errs.append(str(e)[:200]))
    p.on('console', lambda m: m.type == 'error' and 'fonts.googleapis' not in m.text and errs.append(m.text[:200]))
    p.goto(BASE + '/admin'); p.wait_for_timeout(3000)
    ok('V4 actif (body.v4)', p.evaluate("document.body.classList.contains('v4')"))
    ok('menu : 8 sections dans l\'ordre', p.evaluate("[...document.querySelectorAll('.v4-grp-h > span:not(.v4-sign)')].map(s=>s.textContent).join('|')") == 'Pilotage|Membres|Prestations|Finances|Carte et communauté|Croissance|Modération et support|Réglages')
    n_items = p.evaluate("document.querySelectorAll('.sidebar .nav-item').length")
    n_pages = p.evaluate("[...document.querySelectorAll('.sidebar .nav-item[data-page]')].filter(n=>document.getElementById('page-'+n.dataset.page)).length")
    ok('menu : 43 pages + accès direct aux retraits', n_items == 44 and n_pages == 43, f'{n_items} entrées, {n_pages} pages')
    ok('aucune entrée en « Autres pages »', p.evaluate("!document.querySelector('.v4-grp[data-g=autres]')"))
    # Pilotage : chaque page par le menu
    for name in PILOTAGE:
        p.click(f'.nav-item[data-page="{name}"]'); p.wait_for_timeout(2600)
        st = p.evaluate(f"""(()=>({{act: document.querySelector('.page.active').id, h1: (document.querySelector('.v4-h1')||{{}}).textContent, q: (document.querySelector('.v4-q')||{{}}).textContent,
          path: (document.querySelector('.v4-path')||{{}}).textContent, hash: location.hash, fresh: (document.getElementById('v4-fresh')||{{}}).textContent,
          kpi: [...document.querySelectorAll('.page.active .v4-kpi .v')].map(e=>e.textContent.trim()), alerts: (document.getElementById('v4-alerts')||{{}}).textContent}}))()""")
        ok(f'{name} : page, titre, question, fil « Admin / Pilotage », lien #{name}', st['act'] == 'page-' + name and st['h1'] and st['q'] and 'Pilotage' in st['path'] and st['hash'] == '#' + name, json.dumps(st, ensure_ascii=False)[:300])
        ok(f'{name} : 3 indicateurs chargés, aucun « Chargement » ni erreur', len(st['kpi']) == 3 and not any('Chargement' in k for k in st['kpi']) and not st['alerts'] and 'Données lues' in st['fresh'], json.dumps(st, ensure_ascii=False)[:300])
    # Retour navigateur : page précédente
    p.go_back(); p.wait_for_timeout(1500)
    ok('retour navigateur → page précédente (ownerwhy)', p.evaluate("document.querySelector('.page.active').id") == 'page-ownerwhy')
    p.go_forward(); p.wait_for_timeout(1500)
    ok('avancer → queue', p.evaluate("document.querySelector('.page.active').id") == 'page-queue')
    # Tableau de bord : filtre des priorités, fiche, retour avec sélection
    p.click('.nav-item[data-page="dashboard"]'); p.wait_for_timeout(3500)
    rows = p.evaluate("[...document.querySelectorAll('#v6-dash .v4-tbl tbody tr')].map(r=>r.cells[0].textContent)")
    ok('tableau de bord : priorités du jour listées', len(rows) >= 3, str(rows))
    # 22/12 (ADA, demande de Daniel) — pastille « N inscrits réels » à droite du titre (détail : recette_inscrits.py)
    reg = p.evaluate("(()=>{const r=document.getElementById('v4-reg'), u=((V4.cache['/admin/stats']||{}).d||{}).users||{}; return {vu:!!r&&!r.hidden, n:r&&r.querySelector('b')?r.querySelector('b').textContent.replace(/[^0-9]/g,''):'', people:u.people, txt:r?r.innerText.replace(/\\s+/g,' ').trim():''}})()")
    ok('tableau de bord : pastille « inscrits réels » à droite du titre = people lu sur /admin/stats', reg['vu'] and isinstance(reg['people'], int) and reg['n'] == str(reg['people']) and 'inscrit' in reg['txt'], json.dumps(reg, ensure_ascii=False))
    p.click("#v6-dash .v4-filt button:has-text('Urgent')"); p.wait_for_timeout(300)
    urg = p.evaluate("[...document.querySelectorAll('#v6-dash .v4-tbl tbody tr')].map(r=>r.cells[3].textContent.trim())")
    ok('filtre « Urgent » : seules les lignes urgentes', urg and all(u == 'Urgent' for u in urg), str(urg))
    ok('filtre actif effaçable', p.evaluate("!!document.querySelector(\"#v6-dash .v4-filt button[onclick=\\\"v6V4Filt('')\\\"]:not(.on)\")"))
    p.click("#v6-dash .v4-filt button:has-text('Tous')"); p.wait_for_timeout(300)
    p.click('#v6-dash .v4-tbl tbody tr:nth-child(2)'); p.wait_for_timeout(300)
    t2 = p.evaluate("document.querySelector('#v4-dash-side h2').textContent")
    ok('clic sur une priorité → fiche latérale de cette ligne', t2 == rows[1], t2)
    ok('3 sources colorées (commissions, identité, boutique)', p.evaluate("[...document.querySelectorAll('#v6-dash .v4-kpi .k')].map(k=>k.textContent).join('|')") == 'Commissions|Ventes identité|Ventes boutique')
    # 22/12 (ADA) — les ventes synthétiques datent d'« il y a 2 à 4 h » : entre minuit et 4 h (heure de Paris) elles sont
    # d'HIER et « Ventes du jour » vaut justement 0. Le cas regarde alors « Hier », plus bas, quand les périodes sont essayées.
    hero = lambda k: p.evaluate("document.querySelector('#v6-dash .v4-kpi.hero ." + k + "').textContent")
    ventes_hier = '32,00' not in hero('v')
    if not ventes_hier:
        ok('ventes du jour : 32 € de commissions synthétiques', '32,00' in hero('v'))
        ok('frais inconnus écrits, jamais 0', 'Frais inconnus' in hero('n'))
    else:
        ok('après minuit : « Ventes du jour » sans vente → « Aucune vente sur la période »', 'Aucune vente' in hero('n'), hero('n'))
    p.click('.nav-item[data-page="owners"]'); p.wait_for_timeout(2000); p.go_back(); p.wait_for_timeout(2500)
    ok('retour au tableau de bord : sélection conservée', p.evaluate("(document.querySelector('#v6-dash .v4-tbl tr.on td')||{}).textContent") == rows[1])
    p.click("#v6-dash .v4-kpi.b"); p.wait_for_timeout(700)
    ok('carte « Ventes identité » → détail existant (v6Detail)', p.evaluate("!!document.getElementById('v6-modal')"))
    p.evaluate("v6Close()")
    for tab in ['members', 'week', 'detail', 'main']:
        p.click(f'.d24-tab[data-d24="{tab}"]'); p.wait_for_timeout(300)
        ok(f'onglet du tableau de bord « {tab} » conservé', p.evaluate(f"document.querySelector('.d24-pane[data-d24=\"{tab}\"]').classList.contains('on')"))
    ok('bouton « Resynchroniser les paiements » conservé', p.evaluate("!!document.querySelector('#v6-dash-head button[onclick*=reconcilePendingPayments]')"))
    p.click("#v6-dash-head .v6-seg button:has-text('7 jours')"); p.wait_for_timeout(1800)
    ok('période 7 jours → libellés « 7 derniers jours »', '7 derniers jours' in p.evaluate("document.querySelector('#v6-dash .v4-kpi .m').textContent"))
    if ventes_hier:
        p.click("#v6-dash-head .v6-seg button:has-text('Hier')"); p.wait_for_timeout(1800)
        ok('ventes d\'hier (recette lancée entre minuit et 4 h) : 32 € de commissions synthétiques', '32,00' in hero('v'), hero('v'))
        ok('frais inconnus écrits, jamais 0', 'Frais inconnus' in hero('n'), hero('n'))
    p.click("#v6-dash-head .v6-seg button:has-text('Aujourd')"); p.wait_for_timeout(1200)
    # Utilisateurs : fiche générique d'une ligne, filtres actifs, retour
    p.click('.nav-item[data-page="owners"]'); p.wait_for_timeout(3000)
    p.click('#a11-fold-users > summary'); p.wait_for_timeout(500)  # liste complète : pli existant « Tous les utilisateurs »
    tr = p.locator('#page-owners tbody tr.v4-row:visible').first
    first = tr.evaluate("r=>[...r.cells].map(c=>c.innerText.replace(/\\s+/g,' ').trim()).find(Boolean)")
    tr.locator('td').nth(0).click(); p.wait_for_timeout(400)
    ok('ligne d\'utilisateur → fiche (titre = 1re colonne)', p.evaluate("document.getElementById('v4-drawer').classList.contains('open')") and p.evaluate("document.getElementById('v4-drawer-t').textContent") == first)
    ok('fiche : actions de la ligne reprises', p.evaluate("document.querySelectorAll('#v4-acts button').length") >= 1)
    p.click("#v4-drawer button[aria-label='Ligne suivante']"); p.wait_for_timeout(200)
    ok('fiche : ligne suivante', p.evaluate("document.querySelector('#v4-drawer .k').textContent").find('2 /') >= 0)
    p.go_back(); p.wait_for_timeout(500)
    ok('retour navigateur ferme d\'abord la fiche, on reste sur la page', not p.evaluate("document.getElementById('v4-drawer').classList.contains('open')") and p.evaluate("document.querySelector('.page.active').id") == 'page-owners')
    p.select_option('#owner-role-filter', 'sitter'); p.wait_for_timeout(600)
    chips = p.evaluate("[...document.querySelectorAll('#v4-chips .v4-chip')].map(c=>c.textContent)")
    ok('filtre « rôle » visible en pastille', any('sitter' in c.lower() or 'gardien' in c.lower() for c in chips), str(chips))
    p.click('#v4-chips .v4-chip'); p.wait_for_timeout(600)
    ok('pastille × → filtre remis par défaut', p.evaluate("document.getElementById('owner-role-filter').value") == p.evaluate("[...document.getElementById('owner-role-filter').options].find(o=>o.defaultSelected)?.value ?? document.getElementById('owner-role-filter').options[0].value"))
    p.click("#page-owners .v4-kpi.b"); p.wait_for_timeout(500)
    ok('carte « Gardiens » → liste filtrée sur les gardiens', p.evaluate("document.getElementById('owner-role-filter').value") == 'sitter')
    p.select_option('#owner-role-filter', 'all'); p.wait_for_timeout(400)
    tr = p.locator('#page-owners tbody tr.v4-row:visible').nth(1); k2 = tr.evaluate("r=>r.cells[0].innerText.trim()+'|'+r.cells[1].innerText.trim()"); tr.locator('td').nth(0).click(); p.wait_for_timeout(300)
    p.keyboard.press('Escape'); p.wait_for_timeout(300)
    p.click('.nav-item[data-page="chat"]'); p.wait_for_timeout(2500); p.go_back(); p.wait_for_timeout(2500)
    ok('retour aux utilisateurs : ligne sélectionnée conservée', p.evaluate("(r=>r?r.cells[0].innerText.trim()+'|'+r.cells[1].innerText.trim():'')(document.querySelector('#page-owners tr.v4-sel'))") == k2)
    # Clavier
    p.locator('#page-owners tbody tr.v4-row:visible').first.focus(); p.keyboard.press('Enter'); p.wait_for_timeout(300)
    ok('clavier : Entrée sur une ligne ouvre la fiche', p.evaluate("document.getElementById('v4-drawer').classList.contains('open')"))
    p.keyboard.press('Escape'); p.wait_for_timeout(300)
    ok('clavier : Échap ferme la fiche', not p.evaluate("document.getElementById('v4-drawer').classList.contains('open')"))
    # Revenus et commission
    p.click('.nav-item[data-page="payouts"]'); p.wait_for_timeout(3500)
    ok('revenus : « À vérifier » quand Airwallex est illisible (jamais 0)', p.evaluate("document.querySelector('#v4-income .v4-kpi.hero .v').textContent.trim()") == 'À vérifier')
    ok('revenus : bouton Retirer désactivé tant que c\'est à vérifier', p.evaluate("document.querySelector('#rv0812-hero .rv0812-btn').disabled"))
    due = p.evaluate("(V4.cache['/admin/company-balance'].d.currencies||[]).find(c=>c.currency==='EUR').providers.total")
    ok('revenus : « dû aux prestataires » = montant calculé par le serveur', ('%.2f' % due).replace('.', ',') in p.evaluate("document.querySelector('#v4-income .v4-kpi.b .v').textContent"), str(due))
    p.click("#v4-income .v4-tbl tbody tr:has-text('Boutique')"); p.wait_for_timeout(300)
    ok('revenus : clic « Boutique » → fiche Boutique', p.evaluate("document.querySelector('#v4-inc-side h2').textContent") == 'Boutique')
    p.click("#v4-income .v4-go[onclick='V4.incWhy()']"); p.wait_for_timeout(200)  # 22/12 : la carte « Retirer mes bénéfices » (FLO, 21/12) a aussi un bouton .v4-go, placé avant
    ok('revenus : « Comprendre le calcul » déplie l\'explication', 'plus petit de deux montants' in p.evaluate("document.getElementById('v4-inc-side').textContent"))
    p.click("#v4-income .v4-filt button:has-text('USD')"); p.wait_for_timeout(300)
    ok('revenus : devise USD séparée', '$' in p.evaluate("document.querySelector('#v4-income .v4-kpi.b .v').textContent") or 'US' in p.evaluate("document.querySelector('#v4-income .v4-kpi.b .v').textContent"))
    p.click("#v4-income .v4-link:has-text('Comptabilité')"); p.wait_for_timeout(1500)
    ok('revenus : accès « Comptabilité »', p.evaluate("document.querySelector('.page.active').id") == 'page-accounting')
    ok('ancienne page conservée : export CSV et historique des retraits', p.evaluate("!!document.querySelector('#page-payouts button[onclick*=exportRevenueCSV]') && !!document.querySelector('#page-payouts button[onclick*=showAllSweepHistory]')"))
    # Demandes publiées : cartes cliquables
    p.click('.nav-item[data-page="requests1610"]'); p.wait_for_timeout(3000)
    p.click('#page-requests1610 .v4-kpi.p'); p.wait_for_timeout(600)
    ok('demandes : carte « Sans candidat » → étape filtrée', p.evaluate("(document.querySelector('.v6-step.on')||{}).textContent||''").find('Sans candidat') >= 0)
    # Menu : recherche accentuée, replier, retraits, index
    p.fill('#nav-filter', 'desinscri'); p.wait_for_timeout(300)
    vis = p.evaluate("[...document.querySelectorAll('.sidebar .nav-item')].filter(n=>n.offsetParent).map(n=>n.textContent.trim())")
    ok('recherche de page sans accents (« desinscri » → Désinscriptions)', len(vis) == 1 and 'Désinscriptions' in vis[0], str(vis))
    p.fill('#nav-filter', ''); p.evaluate("filterNav('')"); p.wait_for_timeout(200)
    p.click('.v4-grp[data-g=finances] .v4-grp-h'); p.wait_for_timeout(200)
    p.click('.nav-item[data-v4-go=withdrawals]'); p.wait_for_timeout(2500)
    ok('« Retraits des prestataires » → Paiements, onglet des retraits, #withdrawals', p.evaluate("document.querySelector('.page.active').id") == 'page-payments' and p.evaluate("location.hash") == '#withdrawals' and p.evaluate("document.querySelector('.v4-h1').textContent") == 'Retraits des prestataires' and p.evaluate("!!document.getElementById('provider-withdrawals-wrap').offsetParent"))
    p.evaluate("V4.mini(true)"); p.wait_for_timeout(200)
    ok('menu replié (icônes seules)', p.evaluate("document.querySelector('.sidebar').getBoundingClientRect().width") < 100)
    p.evaluate("V4.mini(false)")
    p.click('.v4-allpages'); p.wait_for_timeout(200)
    p.click("#v4-index button:has-text('Litiges')"); p.wait_for_timeout(1500)
    ok('« Toutes les pages » → Litiges', p.evaluate("document.querySelector('.page.active').id") == 'page-disputes' and p.evaluate("document.querySelector('.v4-path').textContent").find('Modération') >= 0)
    # États : erreur + Réessayer, accès refusé (simulés dans le navigateur, aucune écriture)
    p.route('**/admin/ranking-1812**', lambda r: r.fulfill(status=500, content_type='application/json', body='{"error":"panne simulée"}'))
    p.click('.v4-grp[data-g=pilotage] .nav-item[data-page="reviews"]'); p.wait_for_timeout(2000)
    ok('erreur de lecture → alerte avec « Réessayer », indicateurs sans zéro', 'Réessayer' in p.evaluate("document.getElementById('v4-alerts').textContent") and p.evaluate("!document.querySelector('#page-reviews .v4-kpi .v') || !/^0$/.test(document.querySelector('#page-reviews .v4-kpi .v').textContent.trim())"))
    p.unroute('**/admin/ranking-1812**')
    p.click('#v4-alerts button'); p.wait_for_timeout(2500)
    ok('« Réessayer » relit la page et retire l\'alerte', not p.evaluate("document.getElementById('v4-alerts').textContent") and len(p.evaluate("[...document.querySelectorAll('#page-reviews .v4-kpi .v')].map(e=>e.textContent)")) == 3)
    p.route('**/admin/pre-meet667**', lambda r: r.fulfill(status=403, content_type='application/json', body='{"error":"refusé"}'))
    p.click('.nav-item[data-page="rdv667"]'); p.wait_for_timeout(2000)
    ok('accès refusé → message « Accès refusé »', 'Accès refusé' in p.evaluate("document.getElementById('v4-alerts').textContent"))
    p.unroute('**/admin/pre-meet667**')
    # Liens profonds et favoris
    for h, page in [('payouts', 'payouts'), ('payments', 'payments'), ('wallets', 'wallets'), ('iban', 'iban'), ('income', 'payouts'), ('todo', 'queue'), ('withdrawals', 'payments')]:
        p2 = c.new_page(); p2.goto(BASE + '/admin#' + h); p2.wait_for_timeout(4000)
        ok(f'lien direct #{h} → page {page}', p2.evaluate("document.querySelector('.page.active').id") == 'page-' + page, p2.evaluate("document.querySelector('.page.active').id"))
        p2.close()
    # Retour arrière sans redéploiement : ?v4=0
    p3 = c.new_page(); p3.goto(BASE + '/admin?v4=0'); p3.wait_for_timeout(3000)
    ok('?v4=0 → ancien rendu (aucune classe v4, anciennes sections)', not p3.evaluate("document.body.classList.contains('v4')") and p3.evaluate("document.querySelectorAll('.sidebar .nav-section').length") >= 7 and p3.evaluate("getComputedStyle(document.querySelector('.sidebar .nav-section')).display") != 'none')
    p3.goto(BASE + '/admin?v4=1'); p3.wait_for_timeout(2500)
    ok('?v4=1 → V4 rallumé', p3.evaluate("document.body.classList.contains('v4')")); p3.close()
    c.close()
    # Mobile 390 et tablette 768
    for w, h in [(390, 844), (768, 1024)]:
        c = ctx(w, h); m = c.new_page(); m.on('pageerror', lambda e: errs.append(str(e)[:200]))
        m.goto(BASE + '/admin#owners'); m.wait_for_timeout(3500); m.evaluate("document.getElementById('a11-fold-users').open=true"); m.wait_for_timeout(400)
        ok(f'{w} px : pas de défilement horizontal de la page', m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), str(m.evaluate("document.documentElement.scrollWidth")))
        if w == 390:
            m.click('.nav-toggle'); m.wait_for_timeout(400)
            ok('390 px : le bouton Menu ouvre le menu', m.evaluate("document.body.classList.contains('nav-open')"))
            m.click('.nav-item[data-page="chat"]'); m.wait_for_timeout(1500)
            ok('390 px : choisir une page referme le menu', not m.evaluate("document.body.classList.contains('nav-open')") and m.evaluate("document.querySelector('.page.active').id") == 'page-chat')
            m.go_back(); m.wait_for_timeout(2500); m.evaluate("document.getElementById('a11-fold-users').open=true"); m.wait_for_timeout(400)
        m.locator('#page-owners tbody tr.v4-row:visible').first.locator('td').nth(0).click(); m.wait_for_timeout(400)
        bw = m.evaluate("document.getElementById('v4-drawer').getBoundingClientRect().width")
        ok(f'{w} px : fiche ' + ('plein écran' if w == 390 else 'en tiroir'), (abs(bw - w) < 2) if w == 390 else (400 <= bw < w), str(bw))
        m.goto(BASE + '/admin#dashboard'); m.wait_for_timeout(3500)
        m.click('#v6-dash .v4-tbl tbody tr:nth-child(1)'); m.wait_for_timeout(300)
        ok(f'{w} px : priorité → détail en tiroir ouvert', m.evaluate("document.getElementById('v4-dash-side').classList.contains('open')"))
        c.close()
    b.close()
bad = [r for r in res if not r[1]]
print(f'\n{len(res) - len(bad)} / {len(res)} cas réussis')
print('erreurs console / JS (hors 500 et 403 simulés exprès) :', len([e for e in errs if not re.search(r'status of (500|403)', e)])); [print('  ', e) for e in errs[:12]]
(ICI / 'recette_pilotage.json').write_text(json.dumps({'cas': [{'nom': n, 'ok': o, 'info': i} for n, o, i in res], 'erreurs': errs}, ensure_ascii=False, indent=1))
sys.exit(1 if bad else 0)
