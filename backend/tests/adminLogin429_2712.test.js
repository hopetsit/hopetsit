// 27/12/2026 (BOB) — écran de connexion de l'admin (lecture du fichier du dépôt, sans base ni serveur) :
// 1. un refus « trop d'essais » (429, limite de 3 par 15 minutes) se dit, avec un compte à rebours, au lieu de
//    « Identifiants admin invalides » ; 2. une session gardée n'est effacée que si le serveur la REFUSE (401 / 403),
//    jamais parce qu'il est occupé (429) ou en redémarrage (5xx) ; 3. la limite du serveur n'est pas affaiblie.
const fs = require('fs'); const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', '..', 'admin_dashboard.html'), 'utf8');
const login = html.slice(html.indexOf('async function login() {'), html.indexOf('function logout() {'));
const boot = html.slice(html.indexOf("const savedToken = localStorage.getItem(LS_TOKEN_KEY);"), html.indexOf("// Network error — leave user on login screen"));

test('le 429 est traité AVANT « identifiants invalides », avec un compte à rebours', () => {
  const i429 = login.indexOf('r.status === 429'); const bad = login.indexOf("'Identifiants admin invalides.'");
  expect(i429).toBeGreaterThan(0); expect(bad).toBeGreaterThan(i429);
  expect(login).toContain('retryAfter'); expect(login).toContain("r.headers.get('Retry-After')");
  expect(login).toContain("lg27Wait(s, 'Trop d\\'essais de connexion.')");
  expect(html).toContain('function lg27Wait(seconds, why) {'); expect(html).toContain('btn.disabled = true');
});
test('mauvais identifiants : les essais restants sont dits', () => {
  expect(login).toContain("r.headers.get('RateLimit-Remaining')"); expect(login).toContain("' Il te reste '");
});
test('à l\'ouverture, la session n\'est effacée que sur 401 / 403 ; sinon elle est gardée et on réessaie', () => {
  expect(boot).toContain('} else if (r.status === 401 || r.status === 403) {');
  expect(boot).toContain('lg27Resume(savedUrl, savedToken, 1);');
  expect(boot.split('localStorage.removeItem(LS_TOKEN_KEY)').length).toBe(2); // une seule fois, dans la branche 401 / 403
});
test('le logo officiel est sur l\'écran de connexion, les champs gardent leurs identifiants', () => {
  const card = html.slice(html.indexOf('<div id="login-screen">'), html.indexOf('<!-- MAIN APP -->'));
  expect(card).toContain('src="/admin-assets/logo.png"');
  for (const id of ['login-form', 'api-url', 'admin-email', 'admin-secret', 'login-remember', 'login-submit', 'login-error']) expect(card).toContain(`id="${id}"`);
  expect(card).toContain('autocomplete="username"'); expect(card).toContain('autocomplete="current-password"');
});
// 29/12/2026 (BOB, ordre de Daniel bloqué une 2e fois : « enlève-moi ce truc ») — la règle a changé ce jour-là, à sa
// demande : seuls les mots de passe REFUSÉS comptent, 10 par 15 minutes (au lieu de 3 connexions, réussies ou non).
// La limite n'est PAS retirée : ce test garde qu'elle reste branchée, sur 15 minutes, avec un retour arrière.
test('la limite du serveur existe toujours : 15 minutes, 10 mots de passe refusés, branchée sur la route', () => {
  const lim = fs.readFileSync(path.join(__dirname, '..', 'src', 'middleware', 'rateLimiters.js'), 'utf8');
  const bloc = lim.slice(lim.indexOf('const adminLoginLimiter = rateLimit({'), lim.indexOf('const adminActionLimiter = rateLimit({'));
  expect(bloc).toContain('windowMs: 15 * 60 * 1000');
  expect(bloc).toContain('max: adminLoginFailedOnly2912 ? ADMIN_LOGIN_MAX_2912 : 3,');
  expect(bloc).toContain('skipSuccessfulRequests: true');
  expect(bloc).toContain('res.statusCode !== 401');
  expect(require('../src/middleware/rateLimiters').ADMIN_LOGIN_MAX_2912).toBe(10);
  const routes = fs.readFileSync(path.join(__dirname, '..', 'src', 'routes', 'authRoutes.js'), 'utf8');
  expect(routes).toContain("router.post('/admin/login', adminLoginLimiter, adminLogin);");
});
test('l\'écran de connexion dit la règle telle qu\'elle est', () => {
  expect(html).toContain('après 10 mots de passe faux, la connexion attend un quart d\'heure.');
  expect(html).not.toContain('3 essais de connexion par quart d\'heure');
});
test('un seul envoi à la fois : le bouton s\'éteint pendant la demande, un 2e clic ne part pas (29/12)', () => {
  const avant = html.slice(html.indexOf('let _loginBusy = false;'), html.indexOf('async function login() {'));
  expect(avant).toContain('let _loginBusy = false;');
  expect(login.indexOf('if (_loginBusy) return;')).toBeGreaterThan(0);
  expect(login.indexOf('if (_loginBusy) return;')).toBeLessThan(login.indexOf('fetch('));
  expect(login).toContain('_loginBusy = true;');
  expect(login).toContain('btn29.disabled = true;');
  expect(login).toContain('finally { if (to29) clearTimeout(to29); _loginBusy = false; if (btn29 && !_lg27Timer) btn29.disabled = false; }');
  // serveur muet : la demande s'arrête seule (25 s) et le bouton se rallume
  expect(login).toContain('setTimeout(() => ctl29.abort(), 25000)');
  expect(login).toContain('signal: ctl29.signal');
  expect(login).toContain("e.name === 'AbortError'");
});
