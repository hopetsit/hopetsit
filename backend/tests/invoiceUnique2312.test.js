// 23/12/2026 (BOB, accord de Daniel : « Oui, corrige ») — UNE SEULE FACTURE PAR RÉSERVATION.
// Défaut trouvé par ZOE : l'app et Airwallex confirmant au même instant, une réservation recevait deux factures.
// Vrais modèles, base en mémoire, vraie application pour la route admin. Voir aussi paiement661.test.js.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'f');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async (m) => ({ successCount: m.tokens.length, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn(async () => ({ messageId: 'capté' })) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
jest.setTimeout(120000);

let mongo; let Invoice; let ctrl; let outil; let n = 0;
const db = () => mongoose.connection.db;
const oid = () => new mongoose.Types.ObjectId();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  Invoice = require('../src/models/Invoice');
  await Invoice.init(); // les index du modèle sont posés avant le premier test
  ctrl = require('../src/controllers/invoiceController');
  outil = require('../src/utils/invoiceUnique2312');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
afterEach(() => { delete process.env.INVOICE_UNIQUE_2312; });

/** Une réservation payée, telle que le serveur la passe à la facture (propriétaire et gardien réels en base). */
async function reservation(total = 48) {
  n += 1; const k = n; // pris tout de suite : plusieurs réservations sont fabriquées en même temps
  const ins = async (c, d) => (await db().collection(c).insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
  const ownerId = await ins('owners', { name: `Max ${k}`, email: `o${k}@facture.test`, country: 'FR', currency: 'EUR' });
  const sitterId = await ins('sitters', { name: `Déborah ${k}`, email: `s${k}@facture.test`, country: 'FR', currency: 'EUR' });
  return { _id: oid(), ownerId, sitterId, serviceType: 'home_visit', serviceDate: new Date('2026-12-25T10:00:00Z'), paidAt: new Date(),
    pricing: { totalPrice: total, commission: total / 6, netPayout: total - total / 6, currency: 'EUR' }, petIds: [{ petName: 'Minou' }] };
}
const pour = (b) => Invoice.find({ bookingId: b._id }).lean();

describe('la création ne peut plus doubler', () => {
  test('la base neuve porte l\'index « une facture par réservation », et l\'ancien index reste', async () => {
    const noms = (await Invoice.collection.indexes()).map((i) => `${i.name}${i.unique ? ' unique' : ''}`);
    expect(noms).toEqual(expect.arrayContaining(['bookingId_1', 'bookingId_unique_2312 unique', 'invoiceNumber_1 unique']));
    expect(await outil.etat(db())).toMatchObject({ uniqueIndex: true, duplicates: [] });
  });

  test('l\'app et Airwallex confirment au même instant (30 appels ensemble) : UNE facture, la même pour tous', async () => {
    const b = await reservation();
    const rendues = await Promise.all(Array.from({ length: 30 }, () => ctrl.createInvoiceForBooking(b)));
    const lues = await pour(b);
    expect(lues).toHaveLength(1);
    expect(new Set(rendues.map((i) => i && i.invoiceNumber))).toEqual(new Set([lues[0].invoiceNumber]));
    expect(lues[0]).toMatchObject({ status: 'paid', currency: 'EUR' });
  });

  test('rappelée plus tard (nouvelle livraison d\'Airwallex) : toujours la même facture', async () => {
    const b = await reservation();
    const a = await ctrl.createInvoiceForBooking(b);
    const c = await ctrl.createInvoiceForBooking(b);
    expect(String(c._id)).toBe(String(a._id));
    expect(await pour(b)).toHaveLength(1);
  });

  test('12 réservations DIFFÉRENTES payées au même instant : 12 factures, 12 numéros différents', async () => {
    const avant = await Invoice.countDocuments({});
    const lot = await Promise.all(Array.from({ length: 12 }, () => reservation(60)));
    const rendues = await Promise.all(lot.map((b) => ctrl.createInvoiceForBooking(b)));
    expect(rendues.every((i) => i && /^HOP-\d{4}-\d{4,}$/.test(i.invoiceNumber))).toBe(true);
    expect(new Set(rendues.map((i) => i.invoiceNumber)).size).toBe(12);
    expect(await Invoice.countDocuments({})).toBe(avant + 12);
    for (const b of lot) expect(await pour(b)).toHaveLength(1); // eslint-disable-line no-await-in-loop
  });

  test('la base elle-même refuse une 2e facture pour la même réservation', async () => {
    const b = await reservation();
    const a = await ctrl.createInvoiceForBooking(b);
    const copie = { ...a.toObject(), _id: oid(), invoiceNumber: 'HOP-2099-0001' };
    await expect(Invoice.collection.insertOne(copie)).rejects.toMatchObject({ code: 11000 });
  });
});

describe('GET /admin/invoices-2312 : lecture seule, réservée à l\'admin', () => {
  let app;
  beforeAll(async () => { app = await new Promise((ok, ko) => { const s = require('http').createServer(require('../src/app')).listen(0, '127.0.0.1', () => ok(s)); s.once('error', ko); }); });
  afterAll(async () => { if (app) await new Promise((r) => { app.close(r); app.closeAllConnections(); }); });
  const jeton = (role) => `Bearer ${jwt.sign({ id: String(oid()), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
  test('sans jeton : refusé ; un propriétaire : refusé ; l\'admin : l\'état, sans nom ni montant', async () => {
    expect((await request(app).get('/api/v1/admin/invoices-2312')).status).toBe(401);
    expect([401, 403]).toContain((await request(app).get('/api/v1/admin/invoices-2312').set('Authorization', jeton('owner'))).status);
    const r = await request(app).get('/api/v1/admin/invoices-2312').set('Authorization', jeton('admin'));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ uniqueIndex: true, duplicates: [] });
    expect(r.body.total).toBeGreaterThan(0);
    expect(JSON.stringify(r.body)).not.toMatch(/facture\.test|Max|Déborah|totalPrice/);
  });
});

// EN DERNIER : ces cas retirent puis reposent l'index, comme sur une base qui a déjà des doublons.
describe('une base qui a DÉJÀ deux factures pour une réservation (avant le correctif)', () => {
  test('on le voit, on ne touche à rien ; le doublon réglé, l\'index se pose et tient', async () => {
    await Invoice.collection.dropIndex('bookingId_unique_2312');
    const b = await reservation();
    const a = (await ctrl.createInvoiceForBooking(b)).toObject();
    await Invoice.collection.insertOne({ ...a, _id: oid(), invoiceNumber: 'HOP-2099-0002' }); // le doublon d'avant
    const total = await Invoice.countDocuments({});

    const vu = await outil.assurer(db(), null);
    expect(vu.uniqueIndex).toBe(false);
    expect(vu.duplicates).toHaveLength(1);
    expect(vu.duplicates[0]).toMatchObject({ bookingId: String(b._id), count: 2 });
    expect(vu.duplicates[0].invoiceNumbers.sort()).toEqual([a.invoiceNumber, 'HOP-2099-0002'].sort());
    expect(await Invoice.countDocuments({})).toBe(total); // rien n'est effacé
    expect((await Invoice.collection.indexes()).some((i) => i.name === 'bookingId_unique_2312')).toBe(false);

    await Invoice.collection.deleteOne({ invoiceNumber: 'HOP-2099-0002' }); // décision humaine, jamais le serveur
    process.env.INVOICE_UNIQUE_2312 = 'off';
    expect((await outil.assurer(db(), null)).uniqueIndex).toBe(false); // coupe-circuit : on ne pose rien
    delete process.env.INVOICE_UNIQUE_2312;
    expect(await outil.assurer(db(), null)).toMatchObject({ uniqueIndex: true, created: true });
    expect(await outil.assurer(db(), null)).toMatchObject({ uniqueIndex: true, duplicates: [] }); // déjà là : rien à faire
    await expect(Invoice.collection.insertOne({ ...a, _id: oid(), invoiceNumber: 'HOP-2099-0003' })).rejects.toMatchObject({ code: 11000 });
  });
});
