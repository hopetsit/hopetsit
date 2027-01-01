// 677 (01/01/2027, NEO — décision écrite de Daniel : partout « Garde » + le lieu). VRAIE application, base Mongo en
// mémoire, vrais jetons ; demandes et candidatures écrites comme en production (mêmes fonctions de lieu, mêmes modèles).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'm');

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: () => jest.fn(async () => ({})) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.setTimeout(180000);

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const CARE = { fr: 'Garde', en: 'Pet sitting', es: 'Cuidado', de: 'Betreuung', it: 'Custodia', pt: 'Guarda', pl: 'Opieka', ko: '돌봄', ja: 'お世話' };
const MULTI = { fr: 'Garde multi-jours', en: 'Multi-day sitting', es: 'Cuidado de varios días', de: 'Mehrtägige Betreuung', it: 'Custodia di più giorni', pt: 'Guarda de vários dias', pl: 'Opieka wielodniowa', ko: '여러 날 돌봄', ja: '数日のお世話' };
const DAY = { fr: 'Garde en journée', en: 'Daytime care', es: 'Cuidado de día', de: 'Tagesbetreuung', it: 'Custodia diurna', pt: 'Guarda durante o dia', pl: 'Opieka dzienna', ko: '주간 돌봄', ja: '日中のお預かり' };
const QUOTE = { fr: '« § »', en: '"§"', es: '«§»', de: '„§“', it: '«§»', pt: '«§»', pl: '„§”', ko: '‘§’', ja: '「§」' };
const OLD = /Garde à domicile|Garde d.animaux|House sitting|Cuidado a domicilio|Cuidado de mascotas|Betreuung zu Hause|Tierbetreuung|Custodia a domicilio|Cuidado ao domicílio|Opieka w domu|Opieka nad zwierz|펫시팅|自宅でのお世話|ペットシッティング/;

let mongo; let app; let Post; let Application; let posts;
const oid = () => new mongoose.Types.ObjectId();
const tok = (id, role) => ({ Authorization: `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET)}` });
const future = (d) => new Date(Date.now() + d * 86400000);
const O = oid(); const S = oid();

// Ce que le formulaire envoie → ce que postController écrit (resolveServiceLocation + placeChosen667).
const BODIES = {
  nothing: {}, // formulaire rapide : aucune question posée
  byDefault: { serviceLocation: 'at_owner', placeChosen: false }, // l'app dit « c'est ma valeur par défaut »
  owner: { serviceLocation: 'at_owner' },
  sitter: { serviceLocation: 'at_sitter' },
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  const { db } = mongoose.connection;
  const person = (id, name, email) => ({
    _id: id, name, firstName: name.split(' ')[0], email, password: 'x'.repeat(20), status: 'active', isStaff: false, currency: 'EUR',
    createdAt: new Date(), updatedAt: new Date(), location: { type: 'Point', coordinates: [2.3522, 48.8566], city: 'Paris' },
  });
  await db.collection('owners').insertOne(person(O, 'Olivia Martin', 'olivia677@example.com'));
  await db.collection('sitters').insertOne({ ...person(S, 'Sacha Petit', 'sacha677@example.com'), hourlyRate: 10, dailyRate: 40, service: ['house_sitting'] });
  app = require('../src/app');
  Post = require('../src/models/Post'); Application = require('../src/models/Application');
  const loc = require('../src/utils/serviceLocation587');
  posts = {};
  for (const [k, body] of Object.entries(BODIES)) {
    const p = { serviceTypes: ['pet_sitting'], ...body };
    posts[k] = await Post.create({
      ownerId: O, postType: 'request', body: 'Bonjour', serviceTypes: p.serviceTypes, startDate: future(5), endDate: future(8),
      location: { city: 'Paris', lat: 48.8566, lng: 2.3522 }, ...loc.resolveServiceLocation(p), placeChosen667: loc.placeChosen667(p),
    });
    const src = await Post.findById(posts[k]._id).select('serviceLocation meetingPoint').lean();
    await Application.create({
      postId: posts[k]._id, ownerId: O, sitterId: S, serviceType: 'pet_sitting', status: 'pending', startDate: future(5), endDate: future(8),
      pricing: { totalPrice: 120, currency: 'EUR' }, ...loc.copyServiceLocation(src, {}),
    });
  }
}, 180000);

afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);

describe('catalogue des services : GET /app-config/services', () => {
  test('9 langues : la garde dit une durée, la garde en journée ne bouge pas, la clé et l’unité non plus', async () => {
    const r = await request(app).get('/api/v1/app-config/services');
    expect(r.status).toBe(200);
    for (const list of [r.body.services, r.body.all]) {
      const by = (k) => list.find((s) => s.key === k);
      expect(by('house_sitting').label).toEqual(MULTI);
      expect(by('house_sitting').unit).toBe('day');
      expect(by('day_care').label).toEqual(DAY);
    }
  });
});

describe('notifications et e-mails', () => {
  const { enrichRequestAlertData } = require('../src/utils/requestAlertText612');
  const { render } = require('../src/utils/i18nTemplate');
  const free = require('../src/utils/sitterFreeText1011');

  test.each(LANGS)('%s : alerte « nouvelle demande », ancien ou nouveau nom de clé, même mot court', (l) => {
    const t = require(`../src/locales/${l}/notifications.json`).new_request_nearby;
    for (const key of ['pet_sitting', 'house_sitting']) {
      const d = enrichRequestAlertData({ ownerName: 'Camille', city: 'Paris', serviceType: key, startDate: '2027-02-12T09:30:00.000Z' }, l);
      expect(d.serviceName).toBe(CARE[l]);
      expect(render(t.emailSubject, d)).toContain(CARE[l]);
      expect(render(t.emailSubject, d)).not.toMatch(OLD);
    }
    expect(enrichRequestAlertData({ serviceType: 'day_care' }, l).serviceName).toBe(DAY[l]);
  });

  test.each(LANGS)('%s : e-mail « es-tu toujours libre ? »', async (l) => {
    const post = await Post.findById(posts.owner._id).lean();
    const d = free.questionEmailData({ lang: l, post, serviceType: 'pet_sitting', petNames: ['Rex'], yesLink: 'https://www.hopetsit.com/o', noLink: 'https://www.hopetsit.com/n' });
    expect(d.candidatesHtml2610).toContain(`>${CARE[l]}</td>`);
    expect(`${d.candidatesHtml2610}${d.subjectLine}`).not.toMatch(OLD);
  });

  test.each(LANGS)('%s : e-mail du tarif manquant, libellé du site cité au mot près', (l) => {
    const html = require(`../src/locales/${l}/notifications.json`).rate_to_confirm_2511.emailBody;
    expect(html).toContain(`<strong>${QUOTE[l].replace('§', CARE[l])}</strong>`);
    expect(html).not.toMatch(OLD);
  });

  test('portugais : les titres de rendez-vous disent « Guarda de … », accordés', () => {
    const pt = JSON.stringify(require('../src/utils/rdvPush667').T.pt);
    expect(pt).not.toContain('Cuidados de');
    expect(pt.match(/Guarda de \{pet\} confirmada/g)).toHaveLength(2);
    expect(pt).toContain('Guarda de {pet} daqui a {m} min');
  });
});

describe('facture rendue', () => {
  test.each(LANGS)('%s : le service s’appelle par le nom court, pour les deux clés', async (l) => {
    const { createInvoiceForBooking, renderInvoiceHtml, invoiceTexts } = require('../src/controllers/invoiceController');
    expect(invoiceTexts(l).serviceSitting).toBe(CARE[l]);
    expect(invoiceTexts(l).serviceDaycare).toBe(DAY[l]);
    for (const serviceType of ['pet_sitting', 'house_sitting']) {
      const inv = await createInvoiceForBooking({
        _id: oid(), ownerId: O, sitterId: S, serviceType, serviceDate: future(5),
        pricing: { totalPrice: 120, commission: 20, netPayout: 100, currency: 'EUR' }, petIds: [{ petName: 'Rex' }],
      });
      const res = { statusCode: 200, set: () => res, setHeader: () => res, status: (c) => { res.statusCode = c; return res; }, json: (b) => { res.body = b; return res; }, send: (b) => { res.body = b; return res; } };
      await renderInvoiceHtml({ user: { id: String(O), role: 'owner' }, params: { id: String(inv._id) }, query: { lang: l }, headers: {}, body: {} }, res);
      expect(res.statusCode).toBe(200);
      const html = String(res.body);
      expect(html).toMatch(new RegExp(`>\\s*${CARE[l]}\\s*(<|·|—)`));
      expect(html).not.toMatch(/Pet-sitting/i);
    }
  });
});

describe('le lieu : `serviceLocation` + `placeChosen667`', () => {
  const WANT = { nothing: ['at_owner', false], byDefault: ['at_owner', false], owner: ['at_owner', true], sitter: ['at_sitter', true] };

  test('demandes sur la fiche du propriétaire : GET /posts/requests/by-owner/:id', async () => {
    const r = await request(app).get(`/api/v1/posts/requests/by-owner/${O}`).set(tok(S, 'sitter'));
    expect(r.status).toBe(200);
    for (const [k, [place, chosen]] of Object.entries(WANT)) {
      const p = r.body.posts.find((x) => x.id === String(posts[k]._id));
      expect([k, p.serviceLocation, p.placeChosen667]).toEqual([k, place, chosen]);
    }
  });

  const mine = async () => {
    const r = await request(app).get('/api/v1/applications/my').set(tok(S, 'sitter'));
    expect(r.status).toBe(200);
    return (k) => r.body.applications.find((x) => x.postId === String(posts[k]._id));
  };
  test('« Mes candidatures » : GET /applications/my', async () => {
    const of = await mine();
    for (const [k, [place, chosen]] of Object.entries(WANT)) expect([k, of(k).serviceLocation, of(k).placeChosen667]).toEqual([k, place, chosen]);
  });
  test('lieu changé APRÈS la candidature : jamais « chez le propriétaire » sur la foi du nouveau choix', async () => {
    await Post.updateOne({ _id: posts.nothing._id }, { $set: { serviceLocation: 'at_sitter', placeChosen667: true } });
    const a = (await mine())('nothing');
    expect([a.serviceLocation, a.placeChosen667]).toEqual(['at_owner', false]);
  });
});
