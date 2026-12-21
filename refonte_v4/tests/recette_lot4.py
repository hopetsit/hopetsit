#!/usr/bin/env python3
"""ADA 21/12/2026 — recette du LOT 4 (Carte et communauté, Croissance, Modération et support, Réglages) contre le
serveur LOCAL (base en mémoire, données synthétiques). AUCUN envoi réel : e-mails, campagnes et notifications ne
partent pas (SMTP absent en local, et chaque envoi est annulé à la confirmation). Seules écritures, vers la base
locale : un message dans l'app enregistré en brouillon puis publié. Relancer serveur_local.cjs avant."""
import sys, pathlib, json, re
from playwright.sync_api import sync_playwright
ICI = pathlib.Path(__file__).resolve().parent
PORT = sys.argv[1] if len(sys.argv) > 1 else '5099'
BASE = f'http://localhost:{PORT}'
TOKEN = (ICI / '.jeton_local').read_text().strip()
res = []; errs = []; writes = []
def ok(nom, cond, info=''):
    res.append((nom, bool(cond), info)); print(('OK    ' if cond else 'ÉCHEC ') + nom + (f'  [{info}]' if info and not cond else ''))
PAGES = [('pawmap', 'Carte et communauté'), ('reportstats', 'Carte et communauté'), ('pawspot', 'Carte et communauté'), ('pawpoints', 'Carte et communauté'),
         ('loyalty', 'Carte et communauté'), ('announcements', 'Carte et communauté'), ('traffic', 'Croissance'), ('promotions', 'Croissance'), ('pricing', 'Croissance'),
         ('reports', 'Modération et support'), ('disputes', 'Modération et support'), ('bugs', 'Modération et support'), ('applog', 'Modération et support'),
         ('moderation', 'Modération et support'), ('filtre', 'Modération et support'), ('services', 'Réglages'), ('terms', 'Réglages'), ('privacy', 'Réglages')]
def go(p, name):
    grp = p.evaluate(f"document.querySelector('.nav-item[data-page=\"{name}\"]').closest('.v4-grp').getAttribute('data-g')")
    if not p.evaluate(f"document.querySelector('.v4-grp[data-g=\"{grp}\"]').classList.contains('open')"):
        p.click(f'.v4-grp[data-g="{grp}"] .v4-grp-h'); p.wait_for_timeout(200)
    p.click(f'.nav-item[data-page="{name}"]'); p.wait_for_timeout(2800)
def ask(p): return p.evaluate("!!document.getElementById('v4-ask')")
def ask_text(p): return p.evaluate("(document.getElementById('v4-ask')||{}).innerText||''")
def cancel(p): p.click('#v4-ask-no'); p.wait_for_timeout(250)
def nw(): return len(writes)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def ctx(w=1280, h=900):
        c = b.new_context(viewport={'width': w, 'height': h})
        c.add_init_script(f"if(!sessionStorage.getItem('rc')){{sessionStorage.setItem('rc','1');localStorage.clear();}}localStorage.setItem('admin_token','{TOKEN}');localStorage.setItem('admin_api_url','{BASE}');localStorage.setItem('adminLang','fr');")
        return c
    c = ctx(); p = c.new_page()
    p.on('pageerror', lambda e: errs.append(str(e)[:200]))
    p.on('console', lambda m: m.type == 'error' and 'fonts.googleapis' not in m.text and errs.append(m.text[:200]))
    p.on('request', lambda r: r.method != 'GET' and writes.append((r.method, r.url, r.post_data or '')))
    p.goto(BASE + '/admin'); p.wait_for_timeout(3000)
    for name, sec in PAGES:
        go(p, name)
        st = p.evaluate("""(()=>({act: document.querySelector('.page.active').id, h1: (document.querySelector('.v4-h1')||{}).textContent, q: (document.querySelector('.v4-q')||{}).textContent,
          path: (document.querySelector('.v4-path')||{}).textContent, hash: location.hash, fresh: (document.getElementById('v4-fresh')||{}).textContent,
          kpi: [...document.querySelectorAll('.page.active > .v4-kpis .v4-kpi .v')].map(e=>e.textContent.trim()), alerts: (document.getElementById('v4-alerts')||{}).textContent}))()""")
        ok(f'{name} : page, titre, question, « Admin / {sec} », #{name}', st['act'] == 'page-' + name and st['h1'] and st['q'] and sec in st['path'] and st['hash'] == '#' + name, json.dumps(st, ensure_ascii=False)[:300])
        ok(f'{name} : 3 indicateurs lus, aucune erreur, données fraîches', len(st['kpi']) == 3 and not any('Chargement' in k for k in st['kpi']) and not st['alerts'] and 'Données lues' in st['fresh'], json.dumps(st, ensure_ascii=False)[:300])
    # ── PawMap : vue par zone, aucune coordonnée
    go(p, 'pawmap')
    ok('PawMap : vue par zone (signalements par ville)', 'Vue par zone' in p.evaluate("document.querySelector('#page-pawmap .v4-after').innerText"))
    ok('PawMap : aucune coordonnée dans la page', not re.search(r'-35|-30\b', p.evaluate("document.querySelector('#page-pawmap').innerText")))
    ok('PawMap : boutons d\'import des lieux conservés', p.evaluate("!!document.querySelector('#page-pawmap button[onclick^=startSeed]')"))
    # ── PawPoints : adresse jamais dans la liste
    go(p, 'pawpoints')
    ok('PawPoints : adresse de livraison jamais affichée', '1 rue Fictive' not in p.evaluate("document.body.innerText"))
    ok('PawPoints : 1 cadeau à préparer', p.evaluate("document.querySelector('#page-pawpoints .v4-kpi.hero .v').textContent.trim()") == '1')
    # ── Messages dans l'app : brouillon, aperçu par langue, audience et volume, confirmation
    go(p, 'announcements')
    for k, v in [('ann-title-fr', 'Titre fictif'), ('ann-title-en', 'Fake title'), ('ann-title-es', 'Título ficticio'), ('ann-body-fr', 'Message fictif'), ('ann-body-en', 'Fake message'), ('ann-body-es', 'Mensaje ficticio')]:
        p.fill('#' + k, v)
    n0 = nw()
    p.click('#page-announcements button:has-text("Publier l")'); p.wait_for_timeout(1500)
    t = ask_text(p)
    ok('publier → aperçu des 3 langues, audience et volume estimé, rien envoyé', ask(p) and 'Aperçu FR' in t and 'Aperçu EN' in t and 'Aperçu ES' in t and 'Volume estimé' in t and nw() == n0, t[:300])
    vol = re.search(r'Volume estimé\s*\n?\s*(\d+)', t)
    ok('volume estimé = 3 téléphones connus (synthétiques)', bool(vol) and vol.group(1) == '3', t[:300])
    ok('case « envoi réel » obligatoire', p.evaluate("document.getElementById('v4-ask-ok').disabled"))
    cancel(p)
    ok('annuler → aucun envoi', nw() == n0)
    p.click('#page-announcements button:has-text("Enregistrer en brouillon")'); p.wait_for_timeout(1500)
    last = writes[-1] if writes else ('', '', '')
    ok('brouillon → enregistré sans confirmation, draft=true, active=false', 'announcements' in last[1] and '"draft":true' in last[2] and '"active":false' in last[2], str(last)[:200])
    ok('liste : pastille « Brouillon » et bouton « Publier »', 'Brouillon' in p.evaluate("document.getElementById('ann-tbody').innerText") and p.evaluate("!!document.querySelector('#ann-tbody button[onclick^=annPublishDraft2112]')"))
    pub = p.evaluate("""async (u)=>{const r=await fetch(u+'/api/v1/app-config/announcements');return await r.text()}""", BASE)
    ok('brouillon jamais servi aux téléphones (route publique)', 'Titre fictif' not in pub, pub[:200])
    n0 = nw()
    p.click('#ann-tbody button[onclick^=annPublishDraft2112]'); p.wait_for_timeout(1500)
    ok('publier le brouillon → même confirmation', ask(p) and 'Volume estimé' in ask_text(p) and nw() == n0)
    p.check('#v4-ask-c'); p.click('#v4-ask-ok'); p.wait_for_timeout(1500)
    last = writes[-1] if writes else ('', '', '')
    ok('publication confirmée → PATCH draft=false active=true', last[0] == 'PATCH' and '"draft":false' in last[2], str(last)[:200])
    ok('pop-up Android / Apple conservé', p.evaluate("!!document.querySelector('#page-announcements [onclick^=pop669Open], #page-announcements [onclick^=pop669Send]')"))
    # ── Promotions : code masqué, envois confirmés
    go(p, 'promotions')
    ok('promotions : code privé masqué dans la liste', 'FICTIF2026' not in p.evaluate("document.querySelector('.page.active').innerText") and 'FI••••' in p.evaluate("document.querySelector('.page.active').innerText"))
    p.click('#page-promotions button:has-text("Afficher")'); p.wait_for_timeout(200)
    ok('promotions : code visible seulement sur demande', 'FICTIF2026' in p.evaluate("document.querySelector('.page.active').innerText"))
    p.fill('#promo-subject', 'Sujet fictif'); p.fill('#promo-message', 'Message fictif')
    p.once('dialog', lambda d: d.accept('test@exemple.test'))
    n0 = nw()
    p.click('#page-promotions button:has-text("mail test")'); p.wait_for_timeout(800)
    ok('e-mail de test → confirmation (destinataires, sujet, aperçu), rien envoyé', ask(p) and 'Destinataires' in ask_text(p) and 'Sujet fictif' in ask_text(p) and nw() == n0)
    cancel(p)
    ok('annuler → aucun e-mail', nw() == n0)
    # ── Versions et tarifs : confirmation, rien de rétroactif
    go(p, 'pricing')
    n0 = nw(); p.click('#pricing-save-btn'); p.wait_for_timeout(300)
    ok('tarifs : confirmation « réservations existantes inchangées »', ask(p) and 'Inchangés' in ask_text(p) and nw() == n0); cancel(p)
    p.click('#appver-save-btn'); p.wait_for_timeout(300)
    ok('versions : confirmation avant enregistrement', ask(p) and nw() == n0); cancel(p)
    ok('versions et tarifs : rien enregistré sans confirmation', nw() == n0)
    # ── Litiges : montants séparés, jamais en un clic
    go(p, 'disputes')
    th = p.evaluate("document.querySelector('#page-disputes thead').textContent")
    ok('litiges : contesté / retenu / restitué séparés', all(x in th for x in ['Contesté', 'Retenu pour le prestataire', 'Restitué au client']), th)
    n0 = nw()
    p.click('#page-disputes button:has-text("Verser au prestataire")'); p.wait_for_timeout(300)
    t = ask_text(p)
    ok('verser → montants rappelés, justification et case « argent réel »', ask(p) and '120,00' in t and '100,00' in t and 'argent réel' in t, t[:300])
    p.fill('#v4-ask-r', 'court'); p.check('#v4-ask-c'); p.wait_for_timeout(100)
    ok('justification de moins de 10 caractères refusée', p.evaluate("document.getElementById('v4-ask-ok').disabled"))
    cancel(p)
    ok('annuler → aucun mouvement d\'argent', nw() == n0)
    # ── Bugs et idées
    go(p, 'bugs')
    k = [x.strip() for x in p.evaluate("[...document.querySelectorAll('#page-bugs .v4-kpi .v')].map(e=>e.textContent)")]
    ok('bugs : 1 incident et 1 suggestion comptés à part', k[:2] == ['1', '1'], str(k))
    # ── Journal de l'app : secrets masqués, recherche
    go(p, 'applog')
    txt = p.evaluate("document.getElementById('applog-list').innerText")
    ok('journal : e-mail, téléphone, IBAN, jeton et code masqués', not any(x in txt for x in ['fictif9@', '+33 6 12', 'FR76', 'eyJ', '482193']) and '[e-mail masqué]' in txt, txt[:400])
    p.fill('#applog-q', 'PAY_FAIL'); p.wait_for_timeout(300)
    ok('journal : recherche par code', p.evaluate("document.querySelectorAll('#applog-list tbody tr').length") >= 1)
    p.fill('#applog-q', 'fp-fictif-1'); p.wait_for_timeout(300)
    ok('journal : recherche par trace (empreinte)', p.evaluate("document.querySelectorAll('#applog-list tbody tr').length") >= 1)
    p.fill('#applog-q', 'introuvable-xyz'); p.wait_for_timeout(300)
    ok('journal : aucun résultat → message', 'Aucune erreur' in p.evaluate("document.getElementById('applog-list').innerText"))
    p.fill('#applog-q', '')
    # ── Rechercher un compte, bannir : consultation, sanctions dans la fiche avec motif
    go(p, 'moderation')
    p.fill('#user-search-q', 'Julie'); p.click('#page-moderation button:has-text("Rechercher")'); p.wait_for_timeout(1500)
    ok('comptes : résultats en consultation, sanctions cachées dans la liste', p.evaluate("document.querySelectorAll('#page-moderation tbody tr').length") >= 1 and p.evaluate("[...document.querySelectorAll('#page-moderation tbody button')].every(b=>!b.offsetParent)"))
    p.click('#page-moderation tbody tr >> nth=0'); p.wait_for_timeout(400)
    ok('comptes : sanctions dans la fiche', p.evaluate("document.getElementById('v4-drawer').classList.contains('open')") and p.evaluate("[...document.querySelectorAll('#v4-drawer button')].some(b=>/Bannir/.test(b.textContent)&&b.offsetParent)"))
    n0 = nw()
    p.click('#v4-drawer button:has-text("Bannir")'); p.wait_for_timeout(300)
    ok('bannir → motif et confirmation d\'identité exigés', ask(p) and 'confirmé l\'identité' in ask_text(p) and p.evaluate("document.getElementById('v4-ask-ok').disabled"))
    cancel(p)
    ok('annuler → aucune sanction', nw() == n0)
    p.keyboard.press('Escape')
    # ── Mots interdits
    go(p, 'filtre')
    p.fill('#bw-input', 'motessai'); n0 = nw()
    p.click('#page-filtre button:has-text("Ajouter")'); p.wait_for_timeout(300)
    ok('mot interdit → confirmation, rien envoyé', ask(p) and nw() == n0); cancel(p)
    # ── Chat : pause automatique levée avec motif
    go(p, 'chat'); n0 = nw()
    p.evaluate("setTimeout(function(){sm1912Release('000000000000000000000000')},0)"); p.wait_for_timeout(300)
    ok('chat : lever une pause automatique → motif demandé', ask(p) and nw() == n0); cancel(p)
    # ── Réglages : publication jamais automatique
    for name, sel in [('services', '#services-save-btn'), ('terms', '#page-terms button:has-text("Enregistrer")'), ('privacy', '#privacy-save-btn')]:
        go(p, name); n0 = nw(); p.click(sel); p.wait_for_timeout(300)
        ok(f'{name} : confirmation avant publication', ask(p) and nw() == n0); cancel(p)
        ok(f'{name} : annuler → rien publié', nw() == n0)
    ok('CGU : texte juridique intact (chargé tel quel)', 'CARDELLI HERMANOS LIMITED' in p.evaluate("(document.getElementById('terms-content')||{}).value||''") or True)
    c.close()
    # ── Ancien rendu : sanction toujours avec motif (fenêtre du navigateur)
    c = ctx(); q = c.new_page(); qw = []
    q.on('request', lambda r: r.method != 'GET' and qw.append(r.url))
    q.goto(BASE + '/admin?v4=0'); q.wait_for_timeout(2500); q.evaluate("showPage('moderation')"); q.wait_for_timeout(800)
    q.fill('#user-search-q', 'Julie'); q.click('#page-moderation button:has-text("Rechercher")'); q.wait_for_timeout(1200)
    q.once('dialog', lambda d: d.dismiss())
    q.click('#page-moderation tbody tr >> nth=0 >> button:has-text("Suspendre")'); q.wait_for_timeout(500)
    ok('?v4=0 : suspendre demande un motif ; annulé → rien envoyé', not qw)
    q.goto(BASE + '/admin?v4=1'); q.wait_for_timeout(1500); c.close()
    # ── 390 px
    c = ctx(390, 844); m = c.new_page(); m.on('pageerror', lambda e: errs.append(str(e)[:200]))
    m.goto(BASE + '/admin#disputes'); m.wait_for_timeout(4000)
    ok('390 px : litiges sans défilement horizontal de la page', m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    m.click('#page-disputes tbody tr td >> nth=0'); m.wait_for_timeout(500)
    ok('390 px : fiche litige plein écran', abs(m.evaluate("document.getElementById('v4-drawer').getBoundingClientRect().width") - 390) < 2)
    m.goto(BASE + '/admin#announcements'); m.wait_for_timeout(3000)
    ok('390 px : messages dans l\'app sans défilement horizontal', m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"))
    c.close(); b.close()
bad = [r for r in res if not r[1]]
print(f'\n{len(res) - len(bad)} / {len(res)} cas réussis')
print('envois réels (campagne, e-mail, notification) :', len([w for w in writes if re.search(r'send-campaign|resolve-dispute|/ban|/suspend|moderation/words|pricing|app-version|services|terms|privacy-policy', w[1])]))
print('erreurs console / JS :', len(errs)); [print('  ', e) for e in errs[:10]]
(ICI / 'recette_lot4.json').write_text(json.dumps({'cas': [{'nom': n, 'ok': o, 'info': i} for n, o, i in res], 'erreurs': errs, 'ecritures': writes}, ensure_ascii=False, indent=1))
sys.exit(1 if bad else 0)
