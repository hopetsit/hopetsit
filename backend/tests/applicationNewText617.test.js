// 617 (ADA, 16/10/2026) — §D.3 : texte de la notification « candidature reçue »
// (« <Prénom> a répondu » / « N candidat(s) sur ta demande · choisis et paie en 2 minutes »).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0),
  isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));

const fs = require('fs');
const path = require('path');
const { render } = require('../src/utils/i18nTemplate');
const { TEMPLATE, applicationNewData617, enrichPrice620, NEW_CANDIDATE_663, NEW_CANDIDATE_SHORT_663, FOR_YOUR_663 } = require('../src/utils/applicationNewText617');
const { renderNotificationContent } = require('../src/services/notificationSender');

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const tmpl = (l) => require(`../src/locales/${l}/notifications.json`)[TEMPLATE];

describe('données de la notification', () => {
  test('prénom du candidat (firstName, sinon 1er mot du nom), total ≥ 1, marqueur', () => {
    expect(applicationNewData617({ provider: { firstName: 'Paul', lastName: 'Martin', name: 'Paul Martin' }, pendingCount: 3 }))
      .toEqual({ candidateName: 'Paul', candidates: '3', appNew617: '1' });
    expect(applicationNewData617({ provider: { name: 'Sasha Lee' }, pendingCount: 1 }).candidateName).toBe('Sasha');
    expect(applicationNewData617({ provider: null, pendingCount: 0 })).toEqual({ candidateName: 'HoPetSit', candidates: '1', appNew617: '1' });
    expect(applicationNewData617({ provider: { name: 'X' }, pendingCount: NaN }).candidates).toBe('1');
  });
});

describe('texte dans les 9 langues', () => {
  // 663 (consolidation, cahier de Daniel §3) — titre « Nouveau candidat pour ta promenade / garde » ; le prénom passe
  // dans le corps (avant : « <Prénom> a répondu » en titre). Les données sont complétées comme à l'envoi (enrichPrice620).
  test.each(LANGS)('%s : titre « nouveau candidat », prénom et total dans le corps, aucune variable restante', (l) => {
    const t = tmpl(l);
    const data = enrichPrice620({ ...applicationNewData617({ provider: { name: 'Paul Martin' }, pendingCount: 2 }), providerRole: 'walker' }, l);
    const title = render(t.title, data);
    const body = render(t.body, { ...data, emailLink: 'https://www.hopetsit.com/x' });
    // 663 (FINITIONS) — titre COURT (la bannière iPhone coupe au-delà de ~32 caractères), « Pour ta promenade · » en tête du corps.
    expect(title).toBe(NEW_CANDIDATE_SHORT_663[l]);
    expect(title.length).toBeLessThanOrEqual(32);
    expect(NEW_CANDIDATE_663.walker[l]).toBeTruthy();
    expect(body.startsWith(`${FOR_YOUR_663.walker[l]} · `)).toBe(true);
    expect(body).toContain('Paul');
    expect(body).toContain('2');
    expect(title).not.toMatch(/\{\{/);
    expect(body).not.toMatch(/\{\{/);
    expect(render(t.emailBody, { ...data, emailLink: 'https://www.hopetsit.com/x' })).toContain('https://www.hopetsit.com/x');
  });
  test('français : texte exact demandé (promenade / garde, coupe-circuit CAND_TITLE_663=off)', () => {
    const base = applicationNewData617({ provider: { name: 'Paul Martin' }, pendingCount: 3 });
    const walk = enrichPrice620({ ...base, providerRole: 'walker' }, 'fr');
    expect(render(tmpl('fr').title, walk)).toBe('Nouveau candidat');
    expect(render(tmpl('fr').body, walk)).toBe('Pour ta promenade · Paul a répondu · 3 candidat(s) sur ta demande · choisis et paie en 2 minutes');
    expect(render(tmpl('fr').body, enrichPrice620({ ...base, providerRole: 'sitter' }, 'fr'))).toMatch(/^Pour ta garde · Paul a répondu/);
    // Coupe-circuit PUSH_SHORT_TITLE_663=off → titre long du cahier, corps sans « Pour ta … ».
    process.env.PUSH_SHORT_TITLE_663 = 'off';
    try {
      expect(render(tmpl('fr').title, enrichPrice620({ ...base, providerRole: 'walker' }, 'fr'))).toBe('Nouveau candidat pour ta promenade');
      expect(render(tmpl('fr').body, enrichPrice620({ ...base, providerRole: 'walker' }, 'fr'))).toBe('Paul a répondu · 3 candidat(s) sur ta demande · choisis et paie en 2 minutes');
      expect(render(tmpl('fr').title, enrichPrice620({ ...base, providerRole: 'sitter' }, 'fr'))).toBe('Nouveau candidat pour ta garde');
    } finally { delete process.env.PUSH_SHORT_TITLE_663; }
    process.env.CAND_TITLE_663 = 'off';
    try {
      expect(render(tmpl('fr').title, enrichPrice620(base, 'fr'))).toBe('Paul a répondu');
      expect(render(tmpl('fr').body, enrichPrice620(base, 'fr'))).toMatch(/^Paul a répondu/);
    } finally { delete process.env.CAND_TITLE_663; }
  });
});

describe('la cloche re-rend le bon gabarit', () => {
  test('avec le marqueur appNew617 → nouveau texte ; sans marqueur (anciennes notifications) → ancien texte intact', () => {
    const data = { applicationId: '507f1f77bcf86cd799439011', ...applicationNewData617({ provider: { name: 'Paul Martin' }, pendingCount: 2 }) };
    expect(renderNotificationContent('application_new', { ...data, providerRole: 'walker' }, 'fr')).toEqual({ title: 'Nouveau candidat', body: 'Pour ta promenade · Paul a répondu · 2 candidat(s) sur ta demande · choisis et paie en 2 minutes' });
    expect(renderNotificationContent('application_new', { ...data, providerRole: 'walker' }, 'en').title).toBe('New applicant');
    expect(renderNotificationContent('application_new', { applicationId: '507f1f77bcf86cd799439011' }, 'fr')).toEqual({ title: 'Nouvelle candidature', body: "Un prestataire t'a envoyé une demande." });
    // Le rappel 615 garde son gabarit.
    const r615 = renderNotificationContent('application_new', { reminder615: 'r1', candidates: '2', serviceKind: 'walk' }, 'fr');
    expect(r615.title).toBe('2 candidats t’attendent');
  });
});

describe('branchement dans createApplication', () => {
  test('templateType application_new_617, type application_new conservé, applicationId/postId conservés', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'controllers', 'applicationController.js'), 'utf8');
    const i = src.indexOf('templateType: text617.TEMPLATE');
    expect(i).toBeGreaterThan(0);
    const block = src.slice(i - 400, i + 900);
    expect(block).toContain("type: 'application_new'");
    expect(block).toContain('applicationId: application._id.toString()');
    expect(block).toContain('postId: String(application.postId._id || application.postId)');
    expect(block).toContain('applicationNewData617({ provider: providerDoc617, pendingCount: pendingCount617 })');
    expect(src).toContain("Application.countDocuments({\n          postId: application.postId._id || application.postId, status: 'pending',");
  });
});
