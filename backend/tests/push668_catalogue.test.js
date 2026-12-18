// 668 (ZOE, lot C) — CATALOGUE : chaque notification envoyée par le serveur a son texte dans les 9 langues, les mêmes
// variables, un écran à l'appui, un son et une image réellement présents.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn() }) }));
const fs = require('fs');
const path = require('path');

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const SRC = path.join(__dirname, '..', 'src'); const FRONT = path.join(__dirname, '..', '..', 'frontend');
const cat = (l) => ({ ...require('../src/utils/preMeetText667').catalogFor(l), ...JSON.parse(fs.readFileSync(path.join(SRC, 'locales', l, 'notifications.json'), 'utf8')) });
const C = Object.fromEntries(LANGS.map((l) => [l, cat(l)]));
const vars = (s) => [...new Set([...String(s || '').matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))].sort();
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const FILES = walk(SRC).map((f) => [path.relative(SRC, f), fs.readFileSync(f, 'utf8')]);

test('9 langues : mêmes gabarits, titre et corps remplis, mêmes variables, rien resté en anglais', () => {
  const keys = Object.keys(C.fr).sort(); const bad = [];
  for (const l of LANGS) {
    expect(Object.keys(C[l]).sort()).toEqual(keys);
    for (const k of keys) for (const f of ['title', 'body']) {
      const v = C[l][k][f];
      if (!String(v || '').trim()) bad.push(`${l}.${k}.${f} vide`);
      if (String(vars(v)) !== String(vars(C.fr[k][f]))) bad.push(`${l}.${k}.${f} variables ${vars(v)} ≠ ${vars(C.fr[k][f])}`);
      const words = String(v).replace(/\{\{.*?\}\}/g, '').replace(/HoPetSit|Paw\w+|Premium/g, '').trim();
      if (l !== 'en' && words.length > 12 && v === C.en[k][f]) bad.push(`${l}.${k}.${f} = anglais`);
    }
  }
  expect(bad).toEqual([]);
});

test('tout type envoyé dans le code a un texte, et ouvre un écran précis (jamais la simple liste)', () => {
  const { buildPreciseRoute } = require('../src/utils/emailLinkBuilder'); const id = 'a'.repeat(24);
  const data = { bookingId: id, conversationId: id, postId: id, applicationId: id, reportId: id, spotId: id, byUserId: id, byUserRole: 'owner' };
  const sent = new Set();
  for (const [, s] of FILES) for (const m of s.matchAll(/(?:sendNotification|notify|send)\(\s*\{/g)) {
    const seg = s.slice(m.index, m.index + 600); const t = /\btype:\s*'([A-Za-z_0-9]+)'/.exec(seg); if (t) sent.add(t[1]);
  }
  for (const t of ['handover_pickup_soon', 'handover_pickup_overdue', 'handover_pickup_auto', 'handover_return_soon', 'handover_return_auto', ...Object.keys(require('../src/utils/preMeetText667').catalogFor('fr'))]) sent.add(t);
  expect(sent.size).toBeGreaterThan(50);
  expect([...sent].filter((t) => !C.fr[t])).toEqual([]);
  expect([...sent].filter((t) => buildPreciseRoute(t, data, 'owner') === '/notifications')).toEqual([]);
});

test('français : « gardien / promeneur », « portefeuille », tutoiement', () => {
  const bad = Object.entries(C.fr).flatMap(([k, v]) => ['title', 'body'].filter((f) => /pet[- ]?sitter|dog[- ]?walker|\bwallet\b|\bvous\b|\bvotre\b|\bvos\b/i.test(String(v[f]).replace(/rendez-vous/gi, '').replace(/vous étiez d'accord tous les deux/gi, ''))).map((f) => `${k}.${f}: ${v[f]}`)); // « vous » = les deux personnes
  expect(bad).toEqual([]);
});

test('sons et image : présents dans l\'app (Android, iPhone) et canaux du serveur connus de l\'app', () => {
  const { NOTIFICATION_SOUNDS, pushSoundConfig } = require('../src/services/notificationSender');
  const dart = fs.readFileSync(path.join(FRONT, 'lib/services/push_notification_service.dart'), 'utf8');
  for (const s of NOTIFICATION_SOUNDS) {
    const c = pushSoundConfig(s);
    if (c.android.sound) expect(fs.readdirSync(path.join(FRONT, 'android/app/src/main/res/raw')).some((f) => f.startsWith(`${c.android.sound}.`))).toBe(true);
    if (c.apnsSound) expect(fs.existsSync(path.join(FRONT, 'ios/Runner', c.apnsSound)) || walkAll(path.join(FRONT, 'ios/Runner')).includes(c.apnsSound)).toBe(true);
  }
  expect(dart).toContain("'hopetsit_${id}_v2'"); // eslint-disable-line no-template-curly-in-string
  expect(dart).toContain('hopetsit_vibrate_v2'); expect(dart).toContain('hopetsit_silent_v2');
  expect(fs.existsSync(path.join(FRONT, 'ios/PushExtension/push_balade.jpg'))).toBe(true);
  expect(walkAll(path.join(FRONT, 'android/app/src/main/res'))).toContain('push_balade.jpg');
});
function walkAll(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkAll(path.join(d, e.name)) : [e.name])); }

// ─────────────── défauts constatés le 18/12 puis corrigés (échouaient avant la correction) ───────────────
test('« quelqu\'un attend ta réponse » : la rencontre passe aussi le mode Concentration de l\'iPhone', () => {
  const { apsUrgency664 } = require('../src/utils/pushUrgency664');
  for (const t of ['pre_meet_proposed', 'pre_meet_rescheduled', 'pre_meet_h1']) expect(apsUrgency664(t)).toEqual({ 'interruption-level': 'time-sensitive' });
});

test('« Es-tu toujours libre ? » ouvre la demande ou Mes candidatures, pas la simple liste des notifications', () => {
  const { buildAppRoute } = require('../src/utils/emailLinkBuilder'); const id = 'a'.repeat(24);
  expect(buildAppRoute('still_free_1011', { applicationId: id, postId: id })).not.toBe('/notifications');
});

test('liens : « toujours libre ? » sans demande connue ne casse rien ; les relances après la rencontre restent ordinaires', () => {
  const { buildAppRoute } = require('../src/utils/emailLinkBuilder'); const { apsUrgency664 } = require('../src/utils/pushUrgency664');
  const id = 'a'.repeat(24);
  expect(buildAppRoute('still_free_1011', { postId: id })).toBe(`/post/${id}`); expect(buildAppRoute('still_free_1011', {})).toBe('/bookings');
  for (const t of ['pre_meet_after_owner', 'pre_meet_after_sitter_pet', 'pre_meet_h24', 'new_request_nearby']) expect(apsUrgency664(t)).toEqual({});
});
