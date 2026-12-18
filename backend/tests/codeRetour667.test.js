// 667 — même code au RETOUR : facultatif (anciennes apps), faux = refusé et compté, juste = noté ; le versement reste à 48 h.
process.env.NODE_ENV = 'test'; process.env.JWT_SECRET = 'x'.repeat(64);
const mockSent = [];
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async (p) => { mockSent.push(p); return {}; }) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({}) }));
const mongoose = require('mongoose'); const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000); let mongo; let Booking; let ctl; const H = 3600000;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri());
  ['Owner', 'Sitter', 'Walker', 'Pet', 'WalkSession'].forEach((m) => require(`../src/models/${m}`));
  Booking = require('../src/models/Booking'); ctl = require('../src/controllers/bookingController');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
const setup = async () => {
  mockSent.length = 0; const sitterId = new mongoose.Types.ObjectId();
  const { insertedId } = await Booking.collection.insertOne({ ownerId: new mongoose.Types.ObjectId(), sitterId, status: 'paid', paymentStatus: 'paid', confirmationStatus: 'in_progress', handoverCode: '4821', handover: { pickupProviderAt: new Date(Date.now() - H) }, startDate: new Date(Date.now() - 2 * H).toISOString(), createdAt: new Date(), date: '2026-12-17', timeSlot: '10:00', pricing: { basePrice: 160, totalPrice: 192, commission: 32, netPayout: 160, commissionRate: 0.2, currency: 'USD' } });
  const call = async (body = {}) => { const r = { status: 200 }; const res = { status(c) { r.status = c; return res; }, json(b) { r.body = b; return res; } }; await ctl.completeService({ params: { id: String(insertedId) }, body, user: { id: String(sitterId), role: 'sitter' }, headers: {}, query: {} }, res); return r; };
  return { id: insertedId, call, read: () => Booking.findById(insertedId).lean() };
};
const in48h = (d) => Math.abs(new Date(d) - Date.now() - 48 * H) < 60000;
test('ancienne app, sans code : accepté comme avant, versement à 48 h', async () => {
  const b = await setup(); const r = await b.call(); expect(r.status).toBe(200);
  const d = await b.read(); expect(d.confirmationStatus).toBe('awaiting_confirmation'); expect(d.handover.returnCodeAt || null).toBeNull(); expect(in48h(d.autoReleaseAt)).toBe(true);
});
test('code juste : noté, visible dans la réponse, versement toujours à 48 h et jamais le code dans la notification', async () => {
  const b = await setup(); const r = await b.call({ code: '4821' }); expect(r.status).toBe(200); expect(r.body.handover.returnCodeAt).toBeTruthy();
  const d = await b.read(); expect(in48h(d.autoReleaseAt)).toBe(true); expect(mockSent.map((x) => x.type)).toEqual(['handover_returned']); expect(JSON.stringify(mockSent).replace(/[a-f0-9]{24}/g, '')).not.toContain('4821'); // hors identifiants
});
test('code faux : refusé, rien n\'est rendu ; 5 essais puis pause, même pour le bon code', async () => {
  const b = await setup();
  for (const left of [4, 3, 2, 1]) { const r = await b.call({ code: '0000' }); expect(r.status).toBe(422); expect(r.body).toMatchObject({ code: 'HANDOVER_CODE_INVALID', attemptsLeft: left }); }
  expect((await b.call({ code: '1111' })).body.code).toBe('HANDOVER_CODE_LOCKED'); expect((await b.call({ code: '4821' })).status).toBe(429);
  const d = await b.read(); expect(d.confirmationStatus).toBe('in_progress'); expect(d.autoReleaseAt || null).toBeNull(); expect(mockSent).toHaveLength(0);
});
test('double appui avec le bon code : une seule notification, même échéance', async () => {
  const b = await setup(); await b.call({ code: '4821' }); const t = (await b.read()).autoReleaseAt; const r = await b.call({ code: '4821' });
  expect(r.body.alreadyCompleted).toBe(true); expect((await b.read()).autoReleaseAt).toEqual(t); expect(mockSent).toHaveLength(1);
});
