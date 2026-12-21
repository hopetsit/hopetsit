#!/usr/bin/env python3
"""ADA 21/12/2026 — recette du LOT 3 (affichage Finances) contre le serveur LOCAL (base en mémoire, données synthétiques).
Rejoue côté affichage les cas de 03-RECETTE.md : deux paiements du même couple, plusieurs devises, frais absents, litige,
retrait en attente de règlement, rejet, plafond « À vérifier ». AUCUN virement : chaque action d'argent est annulée à la
confirmation et le compteur d'écritures doit rester à 0. Relancer serveur_local.cjs avant."""
import sys, pathlib, json, re
from playwright.sync_api import sync_playwright
ICI = pathlib.Path(__file__).resolve().parent
PORT = sys.argv[1] if len(sys.argv) > 1 else '5099'
BASE = f'http://localhost:{PORT}'
TOKEN = (ICI / '.jeton_local').read_text().strip()
res = []; errs = []; writes = []
def ok(nom, cond, info=''):
    res.append((nom, bool(cond), info)); print(('OK    ' if cond else 'ÉCHEC ') + nom + (f'  [{info}]' if info and not cond else ''))
PAGES = ['payments', 'wallets', 'iban', 'boosts', 'pawfollow', 'pawpremium', 'invoices', 'accounting']
def go(p, name):
    grp = p.evaluate(f"document.querySelector('.nav-item[data-page=\"{name}\"]').closest('.v4-grp').getAttribute('data-g')")
    if not p.evaluate(f"document.querySelector('.v4-grp[data-g=\"{grp}\"]').classList.contains('open')"):
        p.click(f'.v4-grp[data-g="{grp}"] .v4-grp-h'); p.wait_for_timeout(200)
    p.click(f'.nav-item[data-page="{name}"]'); p.wait_for_timeout(3000)
def ask(p): return p.evaluate("!!document.getElementById('v4-ask')")
def cancel(p): p.click('#v4-ask-no'); p.wait_for_timeout(250)
def money_w(): return [w for w in writes if w[0] != 'GET']
def side(p, page): return p.evaluate(f"(document.getElementById('v4-fin-{page}-side')||{{}}).innerText||''")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ctx(w=1280, h=900):
        c = b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
        c.add_init_script(f"if(!sessionStorage.getItem('rc')){{sessionStorage.setItem('rc','1');localStorage.clear();}}localStorage.setItem('admin_token','{TOKEN}');localStorage.setItem('admin_api_url','{BASE}');localStorage.setItem('adminLang','fr');")
        return c
    c = ctx(); p = c.new_page()
    p.on('pageerror', lambda e: errs.append(str(e)[:200]))
    p.on('console', lambda m: m.type == 'error' and 'fonts.googleapis' not in m.text and errs.append(m.text[:200]))
    p.on('request', lambda r: r.method != 'GET' and writes.append((r.method, r.url, r.post_data or '')))
    p.goto(BASE + '/admin'); p.wait_for_timeout(3000)
    for name in PAGES:
        go(p, name)
        st = p.evaluate("""(()=>({act: document.querySelector('.page.active').id, h1: (document.querySelector('.v4-h1')||{}).textContent, q: (document.querySelector('.v4-q')||{}).textContent,
          path: (document.querySelector('.v4-path')||{}).textContent, hash: location.hash, fresh: (document.getElementById('v4-fresh')||{}).textContent,
          kpi: [...document.querySelectorAll('.page.active > .v4-kpis .v4-kpi .v, .page.active .v4-fin > .v4-kpis .v4-kpi .v')].map(e=>e.textContent.trim()), alerts: (document.getElementById('v4-alerts')||{}).textContent}))()""")
        ok(f'{name} : page, titre, question, « Admin / Finances », #{name}', st['act'] == 'page-' + name and st['h1'] and st['q'] and 'Finances' in st['path'] and st['hash'] == '#' + name, json.dumps(st, ensure_ascii=False)[:300])
        ok(f'{name} : indicateurs lus, aucune erreur', len(st['kpi']) >= 1 and not any('Chargement' in k for k in st['kpi']) and not st['alerts'], json.dumps(st, ensure_ascii=False)[:300])
    # ── Paiements : une carte par devise, une ligne par paiement, deux parts séparées
    go(p, 'payments')
    k = p.evaluate("[...document.querySelectorAll('#page-payments > .v4-kpis .v4-kpi')].map(e=>e.querySelector('.k').textContent+'|'+e.querySelector('.v').textContent)")
    ok('paiements : une carte par devise (EUR et USD), jamais additionnées', any('EUR' in x for x in k) and any('USD' in x for x in k) and not any('€' in x.split('|')[1] and '$' in x.split('|')[1] for x in k), str(k))
    ok('paiements : net HoPetSit « Inconnu » quand les frais manquent (jamais 0)', 'Inconnu' in p.evaluate("document.querySelector('#page-payments > .v4-kpis').innerText"))
    p.evaluate("pp0812Tab('payments')"); p.wait_for_timeout(400)
    n = p.evaluate("document.querySelectorAll('#v4-fin-payments tbody tr').length")
    ok('paiements : une ligne par paiement réel (6 synthétiques, tests exclus)', n == 6, str(n))
    ok('paiements : deux paiements du même couple signalés', 'même couple' in p.evaluate("document.getElementById('v4-fin-payments').innerText"))
    p.click('#v4-fin-payments tbody tr:has-text("192,00")'); p.wait_for_timeout(1500)
    t = side(p, 'payments')
    ok('fiche : part du prestataire et commission séparées, chacune son état', 'Part du prestataire' in t and 'Commission HoPetSit' in t and 'Bloquée' in t and 'En attente de règlement' in t, t[:300])
    ok('fiche : frais et net « Inconnu », jamais 0', 'Inconnu' in t and 'exclu du disponible' in t)
    ok('fiche : qui doit agir et pourquoi', 'Qui doit agir' in t and 'Le prestataire' in t)
    ok('fiche : références (paiement, réservation, compte) et chronologie', 'Références' in t and 'Réservation' in t and 'Paiement encaissé' in t, t[-300:])
    ok('fiche : affectations lues (ou « aucune », jamais déduites d\'un nom)', 'Affectations' in t and 'Chargement' not in t)
    p.click('#v4-fin-payments tbody tr:has-text("120,00")'); p.wait_for_timeout(1200)
    ok('litige : part du prestataire gelée', 'Gelée : litige' in side(p, 'payments'))
    with p.expect_download() as dl:
        p.click('#v4-fin-payments button:has-text("Exporter (CSV)")')
    ok('paiements : export CSV de la vue V4', dl.value.suggested_filename.endswith('.csv'))
    ok('paiements : 5 onglets et ancien export conservés', p.evaluate("document.querySelectorAll('#page-payments .pp0812-tab').length") == 5 and p.evaluate("!!document.querySelector('#page-payments [onclick*=exportPaymentsCSV]')"))
    p.click('#v4-fin-payments .v4-filt button:has-text("30 jours")'); p.wait_for_timeout(1500)
    n30 = p.evaluate("document.querySelectorAll('#v4-fin-payments tbody tr').length")
    ok('filtre 30 jours : le paiement de 40 jours sort de la liste', n30 == 5, str(n30))
    p.click('#v4-fin-payments .v4-filt button:has-text("Depuis le début")'); p.wait_for_timeout(1500)
    p.select_option('#v4-fin-payments select[aria-label="État de la part du prestataire"]', 'refunded'); p.wait_for_timeout(1500)
    ok('filtre état « remboursé » : 1 ligne', p.evaluate("document.querySelectorAll('#v4-fin-payments tbody tr').length") == 1)
    p.select_option('#v4-fin-payments select[aria-label="État de la part du prestataire"]', ''); p.wait_for_timeout(1500)
    alex = p.evaluate("[...document.querySelectorAll('#v4-fin-payments select[aria-label=Prestataire] option')].find(o=>/Alex/.test(o.textContent))?.value||''")
    p.select_option('#v4-fin-payments select[aria-label="Prestataire"]', alex); p.wait_for_timeout(1500)
    rows = p.evaluate("[...document.querySelectorAll('#v4-fin-payments tbody tr')].map(r=>r.innerText)")
    ok('filtre prestataire : seulement Alex (2 paiements du même couple)', len(rows) == 2 and all('Alex' in r for r in rows), str(rows)[:200])
    p.select_option('#v4-fin-payments select[aria-label="Prestataire"]', ''); p.wait_for_timeout(1200)
    p.check('#v4-fin-payments input[type=checkbox]'); p.wait_for_timeout(1500)
    ok('comptes de test : inclus seulement sur demande', 'tests compris' in p.evaluate("document.querySelector('#page-payments > .v4-kpis').innerText"))
    p.uncheck('#v4-fin-payments input[type=checkbox]'); p.wait_for_timeout(1200)
    # ── Retraits des prestataires : accusé ≠ arrivée, rejet, attente
    p.click('.nav-item[data-v4-go=withdrawals]'); p.wait_for_timeout(3000)
    ok('retraits : accès direct, onglet et liste V4', p.evaluate("location.hash") == '#withdrawals' and p.evaluate("document.querySelectorAll('#v4-fin-withdrawals tbody tr').length") == 3)
    p.click('#v4-fin-withdrawals tbody tr:has-text("Rejeté")'); p.wait_for_timeout(400)
    t = side(p, 'withdrawals')
    ok('retrait rejeté : motif, dates, devise et compte affichés', 'Rejeté' in t and 'Demandé le' in t and 'Devise' in t and 'Compte' in t, t[:300])
    p.click('#v4-fin-withdrawals tbody tr:has-text("réservé")'); p.wait_for_timeout(400)
    t = side(p, 'withdrawals')
    ok('retrait en attente : « pas encore » réglé, affectation liée', 'Pas encore' in t and 'Crédit' in t, t[:300])
    p.click('#v4-fin-withdrawals tbody tr:has-text("confirmé")'); p.wait_for_timeout(400)
    ok('retrait réglé : dernière preuve datée ou « aucune preuve »', 'Dernière preuve' in side(p, 'withdrawals'))
    n0 = len(money_w())
    p.evaluate("setTimeout(function(){processWithdrawalsNow()},0)"); p.wait_for_timeout(300)
    ok('traitement des retraits : confirmation « vrais virements »', ask(p) and 'vrais virements' in p.evaluate("document.getElementById('v4-ask').innerText")); cancel(p)
    ok('annulé → aucun virement', len(money_w()) == n0)
    # ── Portefeuilles : cumul ≠ solde, devises séparées
    go(p, 'wallets')
    k = p.evaluate("[...document.querySelectorAll('#v4-fin-wallets .v4-kpi .k')].map(e=>e.textContent)")
    ok('portefeuilles : une carte par devise', any('EUR' in x for x in k) and any('USD' in x for x in k), str(k))
    p.click('#v4-fin-wallets tbody tr:has-text("Léa")'); p.wait_for_timeout(1500)
    t = side(p, 'wallets')
    ok('portefeuille : cumul des crédits montré comme « PAS le solde »', "PAS le solde" in t and 'Disponible (retirable)' in t, t[:300])
    ok('portefeuille : affectations lues', 'Affectations' in t and 'Chargement' not in t)
    p.check('#v4-fin-wallets input[aria-label], #v4-fin-wallets .v4-finbar label:has-text("Soldes positifs") input'); p.wait_for_timeout(1500)
    ok('filtre « soldes positifs » : Alex (0) disparaît', 'Alex' not in p.evaluate("document.getElementById('v4-fin-wallets').innerText"))
    # ── Virements IBAN : marquage manuel protégé
    go(p, 'iban'); n0 = len(money_w())
    p.evaluate("setTimeout(function(){markIbanPaid('000000000000000000000000','Prestataire fictif',30,'EUR')},0)"); p.wait_for_timeout(300)
    ok('marquer viré : référence obligatoire et justificatif contrôlé', ask(p) and 'Référence du virement' in p.evaluate("document.getElementById('v4-ask').innerText") and p.evaluate("document.getElementById('v4-ask-ok').disabled")); cancel(p)
    ok('annulé → rien marqué', len(money_w()) == n0)
    # ── Boutique : cadeaux / essais / payés / remboursés séparés
    go(p, 'boosts')
    ok('boutique : catégories séparées (payés, cadeaux, essais, remboursés, doublons)', all(x in p.evaluate("document.getElementById('v4-fin-boosts').innerText") for x in ['Payés', 'Cadeaux', 'Essais', 'Remboursés', 'Doublons']))
    ok('boutique : frais par canal, inconnus écrits', 'Frais par canal' in p.evaluate("document.getElementById('v4-fin-boosts').innerText") and 'Inconnu' in p.evaluate("document.getElementById('v4-fin-boosts').innerText"))
    p.click('#v4-fin-boosts .v4-split tbody tr >> nth=0'); p.wait_for_timeout(300)
    ok('boutique : fiche (catégorie, frais, identifiant, facture)', 'Catégorie' in side(p, 'boosts') and 'Facture' in side(p, 'boosts'))
    # ── Comptabilité : rapprochement par devise, « À vérifier », export
    go(p, 'accounting')
    t = p.evaluate("document.getElementById('v4-fin-accounting').innerText")
    ok('comptabilité : rapprochement par devise (EUR, USD) « À vérifier » sans solde lu', 'EUR' in t and 'USD' in t and 'À vérifier' in t, t[:300])
    ok('comptabilité : ne libère jamais de fonds (note)', 'ne libère jamais' in t)
    with p.expect_download() as dl:
        p.click('#v4-fin-accounting button:has-text("Exporter")')
    ok('comptabilité : export CSV du rapprochement', dl.value.suggested_filename.endswith('.csv'))
    # ── Revenus et commission : plafond V4 « À vérifier » → retrait désactivé avec le motif
    go(p, 'payouts')
    hero = p.evaluate("document.querySelector('#v4-income .v4-kpi.hero').innerText")
    ok('revenus : plafond V4 « À vérifier » avec le motif', 'À vérifier' in hero and 'frais' in hero, hero)
    ok('revenus : bouton Retirer désactivé, motif écrit', p.evaluate("document.querySelector('#rv0812-hero .rv0812-btn').disabled") and 'frais de carte inconnus' in p.evaluate("document.getElementById('rv0812-hero').innerText"))
    n0 = len(money_w())
    p.evaluate("openSweepDialog()"); p.wait_for_timeout(300)
    ok('fenêtre Retirer : « À vérifier », envoi impossible', 'À vérifier' in p.evaluate("document.getElementById('sweep-overlay').innerText") and p.evaluate("document.getElementById('sweep-submit').disabled"))
    p.evaluate("document.getElementById('sweep-overlay').remove()")
    ok('aucun retrait société envoyé', len(money_w()) == n0)
    c.close()
    for w, h in [(390, 844), (768, 1024)]:
        c = ctx(w, h); m = c.new_page(); m.on('pageerror', lambda e: errs.append(str(e)[:200]))
        m.goto(BASE + '/admin#payments'); m.wait_for_timeout(4500); m.evaluate("pp0812Tab('payments')"); m.wait_for_timeout(400)
        ok(f'{w} px : paiements sans défilement horizontal de la page', m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
        m.click('#v4-fin-payments tbody tr >> nth=0'); m.wait_for_timeout(1500)
        bw = m.evaluate("document.getElementById('v4-fin-payments-side').getBoundingClientRect().width")
        ok(f'{w} px : fiche paiement ' + ('plein écran' if w == 390 else 'en tiroir'), (abs(bw - w) < 2) if w == 390 else (380 <= bw < w), str(bw))
        c.close()
    b.close()
bad = [r for r in res if not r[1]]
print(f'\n{len(res) - len(bad)} / {len(res)} cas réussis')
print('écritures d\'argent pendant la recette :', len([w for w in writes if re.search(r'sweep|process-now|mark-paid|release-payout|resolve-dispute|withdraw', w[1])]))
print('erreurs console / JS :', len(errs)); [print('  ', e) for e in errs[:10]]
(ICI / 'recette_lot3.json').write_text(json.dumps({'cas': [{'nom': n, 'ok': o, 'info': i} for n, o, i in res], 'erreurs': errs, 'ecritures': writes}, ensure_ascii=False, indent=1))
sys.exit(1 if bad else 0)
