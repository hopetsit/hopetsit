#!/usr/bin/env python3
"""ADA 22/12/2026 — recette de la pastille « N inscrits réels » à droite du titre du tableau de bord (demande de Daniel).
Contre le serveur LOCAL (serveur_local.cjs : base en mémoire, données synthétiques). Aucune écriture : seules des lectures
GET partent ; les attentes, pannes et valeurs particulières sont simulées DANS le navigateur (fetch enveloppé), sur la
lecture du tableau de bord seulement (le contrôle de session, qui lit la même route à l'ouverture, n'est pas touché).
Usage : recette_inscrits.py [port] [port_variante] [--captures dossier]
  port           serveur_local.cjs lancé sans option (jeu commun aux autres recettes) — défaut 5099
  port_variante  serveur_local.cjs lancé avec INSCRITS_2212=1 (personnes ≠ profils, adresse interne, équipe, robot) — facultatif
Sortie : une ligne par cas « OK / ÉCHEC », puis le total ; code de sortie 1 si un cas échoue."""
import sys, pathlib, json, re, urllib.request
from playwright.sync_api import sync_playwright
ICI = pathlib.Path(__file__).resolve().parent
pos = [a for a in sys.argv[1:] if not a.startswith('--')]
CAP = None
if '--captures' in sys.argv:
    CAP = pathlib.Path(sys.argv[sys.argv.index('--captures') + 1]).expanduser(); pos = [a for a in pos if a != str(sys.argv[sys.argv.index('--captures') + 1])]
    CAP.mkdir(parents=True, exist_ok=True)
PORT = pos[0] if pos else '5099'
PORT2 = pos[1] if len(pos) > 1 else ''
TOKEN = (ICI / '.jeton_local').read_text().strip()
res = []; errs = []
def ok(nom, cond, info=''):
    res.append((nom, bool(cond), str(info))); print(('OK    ' if cond else 'ÉCHEC ') + nom + (f'  [{info}]' if info != '' and not cond else ''))
def stats(port):
    r = urllib.request.Request(f'http://localhost:{port}/admin/stats', headers={'Authorization': 'Bearer ' + TOKEN})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())
PILL = """(()=>{const r=document.getElementById('v4-reg'); const R=e=>{if(!e) return null; const x=e.getBoundingClientRect(); return {l:x.left,t:x.top,r:x.right,b:x.bottom,w:x.width,h:x.height}};
  const o={exists:!!r, h1:R(document.querySelector('.v4-h1')), q:R(document.querySelector('.v4-q')), btn:R(document.querySelector('.v4-allpages')), sw:document.documentElement.scrollWidth, iw:innerWidth,
    h1txt:(document.querySelector('.v4-h1')||{}).textContent||'', calls:window.__statsCalls||0, busy:(window.V4||{}).statsBusy};
  if(!r) return o; const b=r.querySelector('b'), s=r.querySelector('small'), sn=s&&s.querySelector('[data-no-i18n]');
  return Object.assign(o,{hidden:r.hidden||getComputedStyle(r).display==='none', txt:r.innerText.replace(/\\s+/g,' ').trim(), n:b?b.textContent.replace(/[^0-9]/g,''):null,
    label:[...r.querySelectorAll('.v4-reg-n > span')].map(e=>e.textContent).join('|'), prof:sn?sn.textContent.replace(/[^0-9]/g,''):null, proftxt:s?s.innerText.replace(/\\s+/g,' ').trim():null,
    title:r.getAttribute('title'), reg:R(r), small:R(s), main:R(r.querySelector('.v4-reg-n')), alerts:(document.getElementById('v4-alerts')||{}).textContent||'', fresh:(document.getElementById('v4-fresh')||{}).textContent||'', bg:getComputedStyle(r).backgroundColor, cb:b?getComputedStyle(b).color:null, cs:s?getComputedStyle(s).color:null, cl:getComputedStyle(r).color})})()"""
def init(port, lang='fr', mode=None):
    js = f"localStorage.setItem('admin_token','{TOKEN}');localStorage.setItem('admin_api_url','http://localhost:{port}');localStorage.setItem('adminLang','{lang}');"
    js += """(function(){var of=window.fetch;var M=%s;window.__statsCalls=0;
      window.fetch=function(u,o){var me=this;if(String(u).indexOf('/admin/stats')<0)return of.call(me,u,o);window.__statsCalls+=1;
        var J=function(d){return new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}});};
        // La 1re lecture est le contrôle de session de l'admin (fetch direct, avant l'affichage) : elle passe telle quelle.
        // Les simulations visent la lecture du tableau de bord lui-même (la 2e et les suivantes).
        if(!M||window.__statsCalls===1)return of.call(me,u,o);
        if(M[0]==='delay')return new Promise(function(r){setTimeout(r,M[1]);}).then(function(){return of.call(me,u,o);});
        if(M[0]==='status')return Promise.resolve(new Response('{"error":"panne simulée"}',{status:M[1],headers:{'Content-Type':'application/json'}}));
        if(M[0]==='reseau')return Promise.reject(new TypeError('Failed to fetch'));
        return of.call(me,u,o).then(function(r){return r.json();}).then(function(d){
          if(M[0]==='users'){d.users=d.users||{};d.users.people=M[1];d.users.total=M[2];}
          if(M[0]==='nousers')d.users=null;
          if(M[0]==='sanspeople'&&d.users)delete d.users.people;
          return J(d);});};})();""" % json.dumps(mode)
    return js
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def page(port=PORT, w=1280, h=900, lang='fr', mode=None, q='', wait=4500, scale=1, collect=True):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale)
        c.add_init_script(init(port, lang, mode))
        p = c.new_page()
        p.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:200]))  # une erreur JS compte toujours
        if collect: p.on('console', lambda m: m.type == 'error' and 'fonts.googleapis' not in m.text and errs.append(m.text[:200]))
        p.goto(f'http://localhost:{port}/admin' + q); p.wait_for_timeout(wait)
        return c, p
    # ── 1. Jeu commun, FR, 1280 px : le nombre affiché = people renvoyé par le serveur ──────────────────────────────
    S = stats(PORT); U = S['users']
    c, p = page()
    ok('V4 actif et page ouverte sur le tableau de bord', p.evaluate("document.body.classList.contains('v4') && document.querySelector('.page.active').id === 'page-dashboard'"))
    st = p.evaluate(PILL)
    ok('pastille présente et visible à droite du titre « Tableau de bord »', st['exists'] and not st['hidden'] and st['h1txt'] == 'Tableau de bord', json.dumps(st, ensure_ascii=False)[:300])
    ok(f"nombre affiché = people du serveur ({U['people']})", st.get('n') == str(U['people']), f"pastille {st.get('n')} · serveur {U['people']}")
    ok(f"profils affichés = total du serveur ({U['total']})", st.get('prof') == str(U['total']), f"pastille {st.get('prof')} · serveur {U['total']}")
    ok('libellés français : « inscrits réels » et « profils »', st.get('label') == 'inscrits réels' and (st.get('proftxt') or '').endswith('profils'), st.get('txt'))
    ok('info-bulle : ce que le nombre compte, sans chiffre ni terme technique', (st.get('title') or '').startswith('Personnes uniques') and 'robots de Google' in st['title'] and not re.search(r'\d|undefined|null|/admin', st['title']), st.get('title'))
    ok('1280 px : pastille sur la ligne du titre, à sa droite', st['reg']['l'] >= st['h1']['r'] + 8 and abs((st['reg']['t'] + st['reg']['h'] / 2) - (st['h1']['t'] + st['h1']['h'] / 2)) <= 4, json.dumps([st['reg'], st['h1']]))
    ok('1280 px : titre sur une ligne, pastille pas plus haute que lui (rien ne bouge à son arrivée)', st['h1']['h'] <= 45 and st['reg']['h'] <= st['h1']['h'] + 0.5, f"titre {st['h1']['h']} · pastille {st['reg']['h']}")
    ok('1280 px : bouton « Toutes les pages » resté à droite sur la ligne du titre', abs(st['btn']['t'] - st['h1']['t']) <= 3 and abs(st['btn']['r'] - (st['iw'] - 28)) <= 2, json.dumps(st['btn']))
    ok('aucun gris : fond #FFEFE2, nombre #BF310B, libellé #31170F, profils #714B39', [st['bg'], st['cb'], st['cl'], st['cs']] == ['rgb(255, 239, 226)', 'rgb(191, 49, 11)', 'rgb(49, 23, 15)', 'rgb(113, 75, 57)'], str([st['bg'], st['cb'], st['cl'], st['cs']]))
    base_txt = st.get('txt'); base_calls = st['calls']
    ok(f'ouverture : {base_calls} lecture(s) de /admin/stats, aucune en attente, aucune alerte, « Données lues » affiché', base_calls >= 1 and st['busy'] == 0 and not st['alerts'] and 'Données lues' in st['fresh'], json.dumps([base_calls, st['busy'], st['alerts'], st['fresh']], ensure_ascii=False))
    # Onglets et périodes : la pastille ne bouge pas
    for tab in ['members', 'week', 'detail', 'main']:
        p.click(f'.d24-tab[data-d24="{tab}"]'); p.wait_for_timeout(350)
        s2 = p.evaluate(PILL)
        ok(f'onglet « {tab} » : pastille toujours là, même nombre', s2['exists'] and not s2['hidden'] and s2['txt'] == base_txt and p.evaluate(f"document.querySelector('.d24-pane[data-d24=\"{tab}\"]').classList.contains('on')"), s2.get('txt'))
    for per in ['Hier', '7 jours', 'Mois', 'Aujourd']:
        p.click(f"#v6-dash-head .v6-seg button:has-text('{per}')"); p.wait_for_timeout(1500)
        s2 = p.evaluate(PILL)
        ok(f'période « {per} » : pastille toujours là, même nombre', s2['exists'] and not s2['hidden'] and s2['txt'] == base_txt, s2.get('txt'))
    # Actualisation : même nombre → la pastille n'est pas reconstruite
    same = p.evaluate("(async()=>{const a=document.querySelector('#v4-reg .v4-reg-n'); await loadDashboard(); await new Promise(r=>setTimeout(r,1500)); return a===document.querySelector('#v4-reg .v4-reg-n') && !document.getElementById('v4-reg').hidden})()")
    ok('« Actualiser » : la lecture repasse, la pastille reste (pas de clignotement)', same)
    # Autres pages : pas de pastille ; retour : pastille tout de suite
    for name in ['owners', 'payouts', 'queue']:
        p.click(f'.nav-item[data-page="{name}"]'); p.wait_for_timeout(1200)
        ok(f'page « {name} » : pas de pastille, titre inchangé', p.evaluate("!document.getElementById('v4-reg') && !document.querySelector('.v4-h1row') && !document.querySelector('.v4-titlerow.has-reg') && !!document.querySelector('.v4-h1').textContent"))
    p.click('.nav-item[data-page="dashboard"]')
    s2 = p.evaluate(PILL)
    ok('retour au tableau de bord : pastille affichée tout de suite (dernière lecture en mémoire)', s2['exists'] and not s2['hidden'] and s2['txt'] == base_txt, s2.get('txt'))
    p.wait_for_timeout(2500)
    ok('puis relue : même nombre que le serveur', p.evaluate(PILL).get('n') == str(U['people']))
    # Filet de sécurité : titre affiché sans la lecture → une lecture, par la route existante
    net = p.evaluate("""(async()=>{const before=window.__statsCalls; delete V4.cache['/admin/stats']; V4.after('dashboard'); const r=document.getElementById('v4-reg'); const hiddenNow=r.hidden, txtNow=r.textContent;
      await new Promise(r=>setTimeout(r,3200)); const r2=document.getElementById('v4-reg'); return {hiddenNow, txtNow, calls:window.__statsCalls-before, hidden:r2.hidden, txt:r2.innerText.replace(/\\s+/g,' ').trim(), busy:V4.statsBusy}})()""")
    ok('sans lecture en mémoire : pastille absente (ni « 0 », ni texte)', net['hiddenNow'] and net['txtNow'] == '', json.dumps(net, ensure_ascii=False))
    ok('filet de sécurité : UNE lecture de /admin/stats, puis la pastille', net['calls'] == 1 and not net['hidden'] and net['txt'] == base_txt and net['busy'] == 0, json.dumps(net, ensure_ascii=False))
    # Langues : EN, ES, retour FR
    p.evaluate("setAdminLang('en')"); p.wait_for_timeout(2800); en = p.evaluate(PILL)
    ok('EN : « real members », « profiles », info-bulle en anglais', en.get('label') == 'real members' and (en.get('proftxt') or '').endswith('profiles') and (en.get('title') or '').startswith('Unique people') and en.get('n') == str(U['people']), json.dumps([en.get('txt'), en.get('title')], ensure_ascii=False))
    ok('EN : titre « Dashboard », pastille à sa droite', en['h1txt'] == 'Dashboard' and en['reg']['l'] >= en['h1']['r'] + 8 and abs((en['reg']['t'] + en['reg']['h'] / 2) - (en['h1']['t'] + en['h1']['h'] / 2)) <= 4, en['h1txt'])
    p.evaluate("setAdminLang('es')"); p.wait_for_timeout(2800); es = p.evaluate(PILL)
    ok('ES : « inscritos reales », « perfiles », info-bulle en espagnol', es.get('label') == 'inscritos reales' and (es.get('proftxt') or '').endswith('perfiles') and (es.get('title') or '').startswith('Personas únicas') and es.get('n') == str(U['people']), json.dumps([es.get('txt'), es.get('title')], ensure_ascii=False))
    ok('ES : pastille à droite du titre, bouton à droite', es['reg']['l'] >= es['h1']['r'] + 8 and abs(es['btn']['t'] - es['h1']['t']) <= 3 and es['sw'] <= es['iw'] + 1, json.dumps([es['h1txt'], es['reg'], es['btn']], ensure_ascii=False))
    p.evaluate("setAdminLang('fr')"); p.wait_for_timeout(2800); f2 = p.evaluate(PILL)
    ok('retour en français : libellés et info-bulle d\'origine', f2.get('label') == 'inscrits réels' and (f2.get('title') or '').startswith('Personnes uniques') and f2.get('txt') == base_txt, json.dumps([f2.get('txt'), f2.get('title')], ensure_ascii=False))
    c.close()
    # ── 2. Chargement lent : rien pendant l'attente, et pas de seconde lecture ───────────────────────────────────────
    c, p = page(mode=['delay', 3200], wait=2600)
    w1 = p.evaluate(PILL)
    ok('lecture en cours (3,2 s) : pastille absente, ni « 0 » ni texte', w1['exists'] and w1['hidden'] and w1.get('txt') == '' and w1['h1txt'] == 'Tableau de bord', json.dumps(w1, ensure_ascii=False)[:200])
    ok('lecture en cours : le filet de sécurité attend (pas de seconde lecture)', w1['calls'] == base_calls and w1['busy'] >= 1, f"{w1['calls']} lecture(s) contre {base_calls} sans attente")
    p.wait_for_timeout(4200); w2 = p.evaluate(PILL)
    ok('lecture arrivée : pastille affichée, nombre du serveur', not w2['hidden'] and w2.get('n') == str(U['people']) and w2['calls'] == base_calls and w2['busy'] == 0, json.dumps([w2.get('txt'), w2['calls']], ensure_ascii=False))
    c.close()
    # ── 3. Pannes : rien à la place ──────────────────────────────────────────────────────────────────────────────────
    for nom, mode in [('erreur 500 du serveur', ['status', 500]), ('accès refusé 403', ['status', 403]), ('réseau coupé', ['reseau']), ('réponse sans le comptage (users absent)', ['nousers']), ('comptage sans « people »', ['sanspeople'])]:
        c, p = page(mode=mode, wait=5200, collect=False)
        e1 = p.evaluate(PILL)
        ok(f'{nom} : pastille absente, ni « 0 » ni texte technique, titre intact', e1['exists'] and e1['hidden'] and e1.get('txt') == '' and e1['h1txt'] == 'Tableau de bord' and e1['sw'] <= e1['iw'] + 1, json.dumps(e1, ensure_ascii=False)[:220])
        c.close()
    # ── 4. Valeurs particulières (réponse du serveur retouchée dans le navigateur) ───────────────────────────────────
    c, p = page(mode=['users', 987, 1064]); v = p.evaluate(PILL)
    ok('987 personnes pour 1 064 profils : la pastille lit « people », pas « total »', v.get('n') == '987' and v.get('prof') == '1064' and v.get('txt') == '987 inscrits réels 1 064 profils', v.get('txt'))
    c.close()
    c, p = page(mode=['users', 1, 1]); v = p.evaluate(PILL)
    ok('singulier : « 1 inscrit réel », « 1 profil »', v.get('txt') == '1 inscrit réel 1 profil', v.get('txt'))
    c.close()
    c, p = page(mode=['users', 0, 0]); v = p.evaluate(PILL)
    ok('base vide (vrai zéro du serveur) : « Aucun inscrit réel », sans chiffre', not v['hidden'] and v.get('txt') == 'Aucun inscrit réel' and v.get('n') is None and v.get('prof') is None, v.get('txt'))
    c.close()
    c, p = page(mode=['users', 12345, 23456], lang='en'); v = p.evaluate(PILL)
    ok('EN, grands nombres : « 12,345 real members », « 23,456 profiles »', v.get('txt') == '12,345 real members 23,456 profiles', v.get('txt'))
    c.close()
    # ── 5. Tablette et téléphone ─────────────────────────────────────────────────────────────────────────────────────
    for w, h in [(768, 1024), (375, 812)]:
        for lang, mode, nom in [('fr', None, 'jeu commun'), ('fr', ['users', 987, 1064], '987 / 1 064'), ('es', ['users', 123456, 234567], 'espagnol, 123 456 / 234 567')]:
            c, p = page(w=w, h=h, lang=lang, mode=mode); m = p.evaluate(PILL)
            dans = m['exists'] and not m['hidden'] and m['reg']['l'] >= 0 and m['reg']['r'] <= m['iw'] + 0.5 and m['sw'] <= m['iw'] + 1
            ok(f'{w} px ({nom}) : pas de défilement horizontal, pastille entière dans l\'écran', dans, json.dumps([m.get('reg'), m['sw'], m['iw']]))
            ok(f'{w} px ({nom}) : titre sur une ligne, non rogné', m['h1']['h'] <= 45 and m['h1']['r'] <= m['iw'] and m['h1']['l'] >= 0, json.dumps(m['h1']))
            sous = m['reg']['t'] >= m['h1']['b'] - 1
            ok(f'{w} px ({nom}) : pastille ' + ('sous le titre' if sous else 'à droite du titre') + ', au-dessus de la question', m['reg']['b'] <= m['q']['t'] + 1 and (sous or m['reg']['l'] >= m['h1']['r'] + 8), json.dumps([m['reg'], m['h1'], m['q']]))
            if w == 768: ok(f'768 px ({nom}) : bouton « Toutes les pages » resté à droite du titre', abs(m['btn']['t'] - m['h1']['t']) <= 3 and abs(m['btn']['r'] - (m['iw'] - 28)) <= 2, json.dumps(m['btn']))
            else: ok(f'375 px ({nom}) : bouton « Toutes les pages » sous la question', m['btn']['t'] >= m['q']['b'] - 1 and m['btn']['r'] <= m['iw'], json.dumps([m['btn'], m['q']]))
            c.close()
    c, p = page(w=320, h=700, lang='es', mode=['users', 123456, 234567]); m = p.evaluate(PILL)
    ok('320 px, espagnol, 123 456 / 234 567 : la pastille se plie (profils sous les inscrits) sans sortir de l\'écran',
       m['reg']['r'] <= m['iw'] + 0.5 and m['sw'] <= m['iw'] + 1 and m['small']['t'] >= m['main']['b'] - 1 and m['h1']['h'] <= 45, json.dumps([m['reg'], m['main'], m['small'], m['sw']]))
    c.close()
    # ── 6. Retour arrière ?v4=0 : ancien rendu sans pastille ─────────────────────────────────────────────────────────
    c, p = page(q='?v4=0', wait=3500)
    ok('?v4=0 : ancien rendu, pas de pastille, pas d\'erreur', p.evaluate("!document.body.classList.contains('v4') && !document.getElementById('v4-reg')"))
    p.goto(f'http://localhost:{PORT}/admin?v4=1'); p.wait_for_timeout(4200)
    ok('?v4=1 : V4 rallumé, pastille de retour', p.evaluate(PILL).get('n') == str(U['people']))
    c.close()
    # ── 7. Variante : personnes ≠ profils, adresse interne, équipe, robot (vraie réponse du serveur) ─────────────────
    if PORT2:
        S2 = stats(PORT2); U2 = S2['users']
        ok('variante — serveur : 17 profils en base, 3 écartés (test, adresse interne, robot), 14 profils pour 13 personnes dont 1 à deux profils',
           U2['raw']['total'] == 17 and U2['excluded']['total'] == 3 and U2['total'] == 14 and U2['people'] == 13 and U2['multiRole'] == 1, json.dumps(U2, ensure_ascii=False)[:300])
        c, p = page(port=PORT2); v = p.evaluate(PILL)
        ok(f"variante — pastille = people du serveur ({U2['people']}), profils = total ({U2['total']})", v.get('n') == str(U2['people']) and v.get('prof') == str(U2['total']) and v.get('txt') == '13 inscrits réels 14 profils', v.get('txt'))
        c.close()
    # ── Captures (page réelle servie par le serveur local, données fictives) ─────────────────────────────────────────
    if CAP:
        vues = [('fr', None, PORT2 or PORT, 'serveur'), ('fr', ['users', 987, 1064], PORT, 'simule_987'), ('en', ['users', 987, 1064], PORT, 'simule_987_en'), ('es', ['users', 987, 1064], PORT, 'simule_987_es')]
        for lang, mode, port, nom in vues:
            for w, h in [(1280, 900), (768, 1024), (375, 812)]:
                if nom.endswith(('_en', '_es')) and w == 768: continue
                c, p = page(port=port, w=w, h=h, lang=lang, mode=mode)
                p.screenshot(path=str(CAP / f'{nom}_{w}.png'))
                c.close()
        for w, h in [(1280, 900), (375, 812)]:  # gros plan ×2 de l'en-tête de page
            c, p = page(w=w, h=h, mode=['users', 987, 1064], scale=2)
            p.screenshot(path=str(CAP / f'gros_plan_{w}.png'), clip={'x': 288 if w == 1280 else 0, 'y': 64 if w == 1280 else 58, 'width': w - (288 if w == 1280 else 0), 'height': 150 if w == 1280 else 250})
            c.close()
        c, p = page(w=375, h=812, lang='es', mode=['users', 123456, 234567], scale=2)
        p.screenshot(path=str(CAP / 'limite_es_grands_nombres_375.png'), clip={'x': 0, 'y': 58, 'width': 375, 'height': 290}); c.close()
        c, p = page(w=320, h=700, lang='es', mode=['users', 123456, 234567], scale=2)
        p.screenshot(path=str(CAP / 'limite_es_grands_nombres_320.png'), clip={'x': 0, 'y': 58, 'width': 320, 'height': 320}); c.close()
        c, p = page(mode=['status', 500], wait=5200, collect=False)
        p.screenshot(path=str(CAP / 'panne_500_sans_pastille_1280.png'), clip={'x': 288, 'y': 64, 'width': 992, 'height': 260}); c.close()
    b.close()
bad = [r for r in res if not r[1]]
vrais = [e for e in errs if not re.search(r'status of (500|403)|Failed to fetch|panne simulée', e)]
print(f'\n{len(res) - len(bad)} / {len(res)} cas réussis')
print('erreurs console / JS (hors pannes simulées exprès) :', len(vrais)); [print('  ', e) for e in vrais[:12]]
(ICI / 'recette_inscrits.json').write_text(json.dumps({'cas': [{'nom': n, 'ok': o, 'info': i} for n, o, i in res], 'erreurs': errs}, ensure_ascii=False, indent=1))
sys.exit(1 if bad or vrais else 0)
