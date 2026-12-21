#!/usr/bin/env python3
"""ADA 21/12/2026 — refonte admin V4 : injecte v4.css + v4.js dans admin_dashboard.html, entre
<!--V4_2112_START--> et <!--V4_2112_END-->, juste AVANT le bloc de traduction <!--ADA_I18N_START-->
(la couche de traduction doit rester la dernière : elle traduit aussi les textes posés par V4).
Relançable : le bloc précédent est remplacé. Usage : injecter.py [chemin de admin_dashboard.html]"""
import pathlib, re, sys
ICI = pathlib.Path(__file__).resolve().parent
PAGE = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ICI.parents[1] / 'admin_dashboard.html'
css = (ICI / 'v4.css').read_text()
js = (ICI / 'v4.js').read_text()
assert '</script>' not in js and '</style>' not in css
bloc = ('  <!--V4_2112_START-->\n  <!-- Refonte admin V4 (ADA, 21/12/2026). GÉNÉRÉ par refonte_v4/v4/injecter.py à partir de v4.css et v4.js :\n'
        '       modifier ces deux fichiers puis relancer le script, ne pas éditer ce bloc à la main. -->\n'
        '  <style id="v4-2112">\n' + css + '\n  </style>\n  <script id="v4-2112-script">\n' + js + '\n  </script>\n  <!--V4_2112_END-->\n')
html = PAGE.read_text()
html = re.sub(r'  <!--V4_2112_START-->.*?<!--V4_2112_END-->\n', '', html, flags=re.S)
i = html.find('  <!--ADA_I18N_START-->')
if i < 0:
    i = html.rindex('</body>')
html = html[:i] + bloc + html[i:]
PAGE.write_text(html)
print('V4 injecté dans', PAGE.name, '—', len(css) // 1024, 'Ko de CSS,', len(js) // 1024, 'Ko de JS')
