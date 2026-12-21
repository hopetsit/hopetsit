#!/usr/bin/env python3
"""ADA 21/12/2026 — captures de l'admin servi par le serveur LOCAL de recette (serveur_local.cjs, base en mémoire,
données synthétiques). Usage : captures.py <avant|apres> page1 page2 ... [--w 1280,390] [--port 5099]
Écrit refonte_v4/captures/<phase>/<page>_<largeur>.png et affiche les erreurs console par page."""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
ICI = pathlib.Path(__file__).resolve().parent
args = [a for a in sys.argv[1:] if not a.startswith('--')]
opt = {sys.argv[i][2:]: (sys.argv[i + 1] if i + 1 < len(sys.argv) and not sys.argv[i + 1].startswith('--') else '1') for i in range(1, len(sys.argv)) if sys.argv[i].startswith('--')}
phase, pages = args[0], [a for a in args[1:] if a not in opt.values()]
full = 'full' in opt
widths = [int(w) for w in opt.get('w', '1280,390').split(',')]
port = opt.get('port', '5099')
token = (ICI / '.jeton_local').read_text().strip()
out = ICI.parent / 'captures' / phase; out.mkdir(parents=True, exist_ok=True)
errs = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for w in widths:
        ctx = b.new_context(viewport={'width': w, 'height': 900 if w > 500 else 844}, device_scale_factor=1)
        ctx.add_init_script(f"localStorage.setItem('admin_token','{token}');localStorage.setItem('admin_api_url','http://localhost:{port}');localStorage.setItem('adminLang','{opt.get("lang","fr")}');")
        pg = ctx.new_page(); cur = {'p': ''}
        pg.on('console', lambda m: m.type == 'error' and errs.setdefault(cur['p'], []).append(m.text[:200]))
        pg.on('pageerror', lambda e: errs.setdefault(cur['p'], []).append('PAGEERROR ' + str(e)[:200]))
        pg.goto(f'http://localhost:{port}/admin' + opt.get('q', '')); pg.wait_for_timeout(2500)
        for name in pages:
            cur['p'] = f'{name}@{w}'
            pg.evaluate(f"showPage('{name}')"); pg.wait_for_timeout(3500)
            pg.screenshot(path=str(out / f'{name}_{w}.png'), full_page=('full' in opt))
        ctx.close()
    b.close()
print(json.dumps(errs, ensure_ascii=False, indent=1))
