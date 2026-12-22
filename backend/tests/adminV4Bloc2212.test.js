// 22/12/2026 (ADA) — garde-fous de la page admin, sans base ni serveur (lecture des fichiers du dépôt).
//
// 1. Le bloc <!--V4_2112_START-->…<!--V4_2112_END--> de admin_dashboard.html est GÉNÉRÉ par
//    refonte_v4/v4/injecter.py à partir de v4.css et v4.js. Le 21/12, du code avait été écrit directement dans le
//    bloc (carte « Retirer mes bénéfices ») : la source était en retard sur la page en ligne, et relancer
//    injecter.py aurait retiré cette carte. Ce test échoue dès que le bloc et les sources diffèrent :
//    on modifie v4.js / v4.css puis on relance injecter.py, jamais le bloc.
// 2. La pastille « N inscrits réels » du tableau de bord (demande de Daniel) lit users.people de GET /admin/stats
//    (règle unique du serveur, utils/userCounts) et ne recalcule rien dans la page.
// 3. Le badge de version : ADMIN_BUILD (app.js), EMBEDDED et le badge « Build version » (page) vont ensemble —
//    sinon la page se recharge une fois à chaque ouverture (contrôle de page périmée, GET /__build).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('admin_dashboard.html');
const css = read('refonte_v4/v4/v4.css');
const js = read('refonte_v4/v4/v4.js');
const appJs = read('backend/src/app.js');

const A = '<style id="v4-2112">\n';
const B = '\n  </style>\n  <script id="v4-2112-script">\n';
const C = '\n  </script>\n  <!--V4_2112_END-->';

describe('admin V4 : bloc généré', () => {
  const a = html.indexOf(A);
  const b = html.indexOf(B, a);
  const c = html.indexOf(C, b);

  test('le bloc existe, une seule fois', () => {
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(html.split('<!--V4_2112_START-->').length).toBe(2);
    expect(html.split('<!--V4_2112_END-->').length).toBe(2);
  });

  // Comparaison par égalité stricte (pas de toBe sur 130 Ko : le message d'échec resterait lisible).
  test('le style du bloc = refonte_v4/v4/v4.css (relancer injecter.py, ne pas écrire dans le bloc)', () => {
    expect(html.slice(a + A.length, b) === css).toBe(true);
  });

  test('le script du bloc = refonte_v4/v4/v4.js (relancer injecter.py, ne pas écrire dans le bloc)', () => {
    expect(html.slice(b + B.length, c) === js).toBe(true);
  });

  test('le bloc V4 précède la couche de traduction, qui reste la dernière', () => {
    const i18n = html.indexOf('<!--ADA_I18N_START-->');
    expect(i18n).toBeGreaterThan(c);
    expect(html.indexOf('<!--V4_2112_START-->', i18n)).toBe(-1);
  });
});

describe('admin V4 : pastille des inscrits réels', () => {
  test('source : users.people et users.total de GET /admin/stats, rien de recalculé', () => {
    expect(js).toContain("var STATS = '/admin/stats';");
    const reg = js.slice(js.indexOf('function reg() {'), js.indexOf('function regEnsure() {'));
    expect(reg).toContain('c.d.users');
    expect(reg).toContain('u.people');
    expect(reg).toContain('u.total');
    // Aucune liste d'utilisateurs ni filtre d'e-mail dans la pastille : le serveur seul applique la règle.
    expect(reg).not.toMatch(/allOwners|_INTERNAL_EMAIL_RE|\+test|filter\(/);
  });

  test('sans donnée valable : pastille cachée, jamais un zéro à la place', () => {
    const reg = js.slice(js.indexOf('function reg() {'), js.indexOf('function regEnsure() {'));
    expect(reg).toMatch(/typeof n !== 'number' \|\| !isFinite\(n\) \|\| n < 0\) \{ el\.hidden = true;/);
    expect(js).toContain('<span class="v4-reg" id="v4-reg" hidden title="');
  });

  test('le serveur renvoie bien people dans users (règle unique utils/userCounts)', () => {
    const { summarizeUsers } = require('../src/utils/userCounts');
    const u = summarizeUsers({
      owners: ['a@x.fr', 'multi@x.fr', 'dadaciao84+testowner@gmail.com', 'hopetsit@gmail.com'],
      sitters: ['Multi@x.fr', 'b@x.fr'],
      walkers: ['multi@x.fr ', 'probe-565@invalid.example'],
    });
    expect(u.people).toBe(3); // a, b, multi : une personne à 3 profils compte une fois
    expect(u.total).toBe(5); // 5 profils gardés
    expect(u.multiRole).toBe(1);
    expect(u.excluded.total).toBe(3); // +test, adresse de la maison, sonde
  });

  test('les textes de la pastille sont traduits en anglais et en espagnol', () => {
    const dict = html.slice(html.indexOf('const ADA_DICT = '), html.indexOf('const ADA_PATCH'));
    for (const src of ['inscrits réels', 'inscrit réel', 'Aucun inscrit réel', 'Personnes uniques : une personne avec plusieurs profils compte une seule fois. Sans les comptes de test, les comptes internes ni les robots de Google.']) {
      expect(js).toContain(src);
      expect(dict).toContain(JSON.stringify(src) + ':[0,"');
    }
  });
});

describe('admin : badge de version', () => {
  test('ADMIN_BUILD (app.js) = EMBEDDED = badge « Build version » (page)', () => {
    const build = (appJs.match(/const ADMIN_BUILD = '(v\d+)'/) || [])[1];
    const embedded = (html.match(/var EMBEDDED = '(v\d+)'/) || [])[1];
    const badge = (html.match(/title="Build version">(v\d+)</) || [])[1];
    expect(build).toMatch(/^v\d+$/);
    expect(embedded).toBe(build);
    expect(badge).toBe(build);
  });

  test('ADMIN_DEPLOYED_AT est une date lisible (repère qui fait redéployer Render quand seul l’admin change)', () => {
    const at = (appJs.match(/const ADMIN_DEPLOYED_AT = '([^']+)'/) || [])[1];
    expect(at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(Number.isNaN(new Date(at).getTime())).toBe(false);
  });
});
