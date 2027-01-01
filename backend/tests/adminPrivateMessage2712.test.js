// 27/12/2026 — message PRIVÉ de l'admin à UNE personne : elle seule est prévenue, jamais deux fois, texte rendu tel quel.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'x'.repeat(64);
let mockAdmin = true; const mockSend = jest.fn(async () => ({ push: 'sent', bell: true, email: 'sent' }));
jest.mock('../src/middleware/auth', () => ({ requireAuth: (q, r, n) => { q.user = { id: 'admin1' }; n(); }, requireRole: () => (q, r, n) => (mockAdmin ? n() : r.status(403).json({ error: 'no' })) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: (...a) => mockSend(...a) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: async () => ({ responses: [], successCount: 0, failureCount: 0 }) }) }));
const express = require('express'); const request = require('supertest'); const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000); let mongo; let app; let alex; let craig; const C = (n) => require(`../src/models/${n}`);
const oid = () => String(new mongoose.Types.ObjectId()); let k = 0; const key = () => `pm27-test-${(k += 1)}-abcdef`;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri());
  // 677 — l'index unique (la clé d'envoi) est construit AVANT le premier essai : sous la charge, deux appuis passaient avant lui.
  await require('../src/services/adminPrivateMessage2712').list(); await mongoose.model('AdminPrivateMessage2712').init();
  app = express(); app.use('/a', require('../src/routes/adminPrivateMessage2712'));
  alex = String((await C('Sitter').collection.insertOne({ name: 'Alex Willingham', email: 'alex@example.test', appLocale: 'en' })).insertedId);
  craig = String((await C('Owner').collection.insertOne({ name: 'Craig Parsons', email: 'craig@example.test' })).insertedId);
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { mockAdmin = true; mockSend.mockClear(); });
const post = (b) => request(app).post('/a').send(b);

test('une seule personne est prévenue, sans e-mail par défaut, et l\'envoi est gardé', async () => {
  const r = await post({ role: 'sitter', userId: alex, text: '  Hello Alex,\r\nyour payout is on its way.  ', key: key() });
  expect(r.status).toBe(200); expect(r.body).toMatchObject({ created: true, push: 'sent', bell: true, email: 'not_asked' });
  expect(mockSend).toHaveBeenCalledTimes(1);
  expect(mockSend).toHaveBeenCalledWith({ userId: alex, role: 'sitter', type: 'admin_private_2712', data: { text: 'Hello Alex,\nyour payout is on its way.' }, channels: { email: false } });
  expect(JSON.stringify(mockSend.mock.calls)).not.toContain(craig);
  const l = await request(app).get('/a'); expect(l.status).toBe(200);
  expect(l.body.items[0]).toMatchObject({ role: 'sitter', userId: alex, name: 'Alex Willingham', text: 'Hello Alex,\nyour payout is on its way.', withEmail: false, push: 'sent', bell: true });
  expect(JSON.stringify(l.body)).not.toMatch(/@example\.test/);
});
test('e-mail seulement quand la case est cochée (vrai booléen)', async () => {
  await post({ role: 'owner', userId: craig, text: 'Bonjour', withEmail: true, key: key() });
  expect(mockSend.mock.calls[0][0]).toMatchObject({ userId: craig, role: 'owner', channels: null });
  await post({ role: 'owner', userId: craig, text: 'Bonjour', withEmail: 'true', key: key() });
  expect(mockSend.mock.calls[1][0].channels).toEqual({ email: false });
});
test('même clé (double appui) : un seul envoi', async () => {
  const kk = key(); const a = await post({ role: 'sitter', userId: alex, text: 'Une fois', key: kk }); const b = await post({ role: 'sitter', userId: alex, text: 'Une fois', key: kk });
  expect(a.body.created).toBe(true); expect(b.body).toEqual({ created: false }); expect(mockSend).toHaveBeenCalledTimes(1);
});
test('refus : rôle, personne, texte, clé — rien ne part', async () => {
  const ok = { role: 'sitter', userId: alex, text: 'ok', key: key() };
  for (const bad of [{ role: 'admin' }, { role: { $ne: 1 } }, { userId: 'x' }, { userId: { $ne: null } }, { text: '   ' }, { text: 'a'.repeat(601) }, { text: ['a'] }, { key: 'court' }, { key: undefined }]) {
    expect((await post({ ...ok, key: key(), ...bad })).status).toBe(400);
  }
  expect((await post({ ...ok, userId: oid(), key: key() })).status).toBe(404);
  expect((await post({ ...ok, role: 'owner', key: key() })).status).toBe(404); // Alex n'est pas propriétaire : pas d'envoi à un autre profil
  expect((await post({ ...ok, text: 'a'.repeat(600), key: key() })).status).toBe(200);
  expect(mockSend).toHaveBeenCalledTimes(1);
});
test('admin seulement', async () => {
  mockAdmin = false; expect((await post({ role: 'sitter', userId: alex, text: 'x', key: key() })).status).toBe(403); expect((await request(app).get('/a')).status).toBe(403);
  expect(mockSend).not.toHaveBeenCalled();
});
test('une panne d\'envoi se voit, et un nouvel essai repart', async () => {
  mockSend.mockRejectedValueOnce(new Error('boom'));
  expect((await post({ role: 'sitter', userId: alex, text: 'Essai', key: key() })).status).toBe(502);
  expect((await request(app).get('/a')).body.items[0]).toMatchObject({ text: 'Essai', push: 'failed' });
  expect((await post({ role: 'sitter', userId: alex, text: 'Essai', key: key() })).body.created).toBe(true);
});
test('les 9 langues ont le texte, et le vrai rendu garde le message tel quel (HTML échappé dans l\'e-mail)', async () => {
  for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) {
    const t = require(`../src/locales/${l}/notifications.json`).admin_private_2712;
    expect(t.body).toBe('{{text}}'); expect(t.title).toContain('HoPetSit'); expect(t.emailSubject).toContain('HoPetSit'); expect(t.emailBody).toContain('{{text}}');
  }
  const real = jest.requireActual('../src/services/notificationSender');
  const text = 'Hello Alex,\nyour payout <b>170.48 USD</b> is on its way.';
  const p = await real.prepareNotification({ userId: alex, role: 'sitter', type: 'admin_private_2712', rawData: { text } });
  expect(p.title).toBe('💬 Message from HoPetSit'); expect(p.body).toBe(text);
  expect(p.emailBody).toContain('&lt;b&gt;170.48 USD&lt;/b&gt;'); expect(p.emailBody).not.toContain('<b>170.48');
});
