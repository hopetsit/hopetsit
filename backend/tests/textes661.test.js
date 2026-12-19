// 661 (11/12/2026) — TEXTES du rendez-vous, côté serveur.
//   1. Les 9 langues : mêmes clés, mêmes {{variables}} champ par champ, 4 champs non vides, bouton de l'e-mail gardé.
//   2. Vocabulaire unique (celui de l'app, rdv661_i18n.dart) dans les textes de remise / retour ; plus de
//      « rendu » comme nom, ni « restitution », ni « Voir mon code », ni les anciens boutons « Animal récupéré / rendu ».
//   3. Rendez-vous SANS heure : le gabarit `<type>_day661` est choisi (même type, mêmes destinataires, même moment) ;
//      AVEC heure : le gabarit d'avant. La cloche relit le même texte (templateKey).
//   4. Proposition de prix : le message reste dans la conversation, mais UNE seule notification part (celle de la
//      proposition) — plus de « Nouveau message » en double.
// Vraie base Mongo en mémoire ; seule l'horloge `Date` est simulée ; notificationSender est remplacé par un espion
// (aucun envoi réel), sauf pour le rendu des gabarits (module réel).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_'.padEnd(64, 'x');
process.env.CONTACTS_FREE_UNTIL_USERS = '100000';

const mockSend = jest.fn(async () => ({}));
jest.mock('../src/services/notificationSender', () => new Proxy({}, {
  get: (_, k) => (k === 'sendNotification' ? mockSend : jest.fn(async () => ({}))),
}));
jest.mock('../src/sockets/emitter', () => ({
  emitToUser: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0), emitToConversation: jest.fn(), emitChatMessage: jest.fn(), touchConversationOpen: jest.fn(),
  buildPresenceIndex: jest.fn(async () => new Map()), isIdentityOnline: jest.fn(() => false), isUserOnline: jest.fn(async () => false), isConversationOpenFor: jest.fn(async () => false),
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/translationService', () => ({ translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })) }));

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const FIELDS = ['title', 'body', 'emailSubject', 'emailBody'];
const LOC = path.join(__dirname, '..', 'src', 'locales');
const CAT = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(LOC, l, 'notifications.json'), 'utf8'))]));
const varsOf = (s) => [...String(s || '').matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]).sort();

// Gabarits touchés par le build 661 (remise / retour / code) et variantes « jour seul ».
const CHANGED = ['booking_paid', 'handover_pickup_soon', 'handover_return_soon', 'handover_pickup_overdue', 'handover_return_auto',
  'handover_picked_up', 'handover_pickup_confirmed', 'handover_returned', 'handover_return_confirmed', 'service_start_due', 'service_end_soon'];
const DAY661 = ['handover_pickup_overdue_day661', 'service_start_due_day661', 'service_end_soon_day661'];

// Vocabulaire de l'app (frontend/lib/localization/v565/rdv661_i18n.dart + bookinghub0812 / statut0912).
const ENTER = { fr: 'Saisir le code', en: 'Enter the code', es: 'Introducir el código', de: 'Code eingeben', it: 'Inserisci il codice', pt: 'Introduzir o código', ko: '코드 입력', ja: 'コードを入力', pl: 'Wpisz kod' };
const SHOW = { fr: 'Montrer mon code', en: 'Show my code', es: 'Mostrar mi código', de: 'Meinen Code zeigen', it: 'Mostra il mio codice', pt: 'Mostrar o meu código', ko: '내 코드 보여주기', ja: '自分のコードを見せる', pl: 'Pokaż mój kod' };
const CONFIRM = { fr: 'Confirmer le retour', en: 'Confirm the return', es: 'Confirmar la vuelta', de: 'Rückkehr bestätigen', it: 'Conferma il ritorno', pt: 'Confirmar o regresso', ko: '귀가 확인', ja: '帰宅を確認', pl: 'Potwierdź powrót' };
const RETURNED = { fr: "J'ai rendu l'animal", en: 'I brought the pet back', es: 'He devuelto a la mascota', de: 'Ich habe das Tier zurückgebracht', it: "Ho riportato l'animale", pt: 'Entreguei o animal', ko: '반려동물을 데려다줬어요', ja: 'ペットを送り届けました', pl: 'Odprowadziłem/am zwierzę' };
// Mots retirés (anciens boutons, noms « rendu / restitution / Rückgabe / 반환 / お返し… » pour le retour).
const BANNED = {
  fr: [/\bRendu\b/, /\ble rendu\b/i, /\bdu rendu\b/i, /restitu/i, /Voir mon code/i, /Animal récupéré/, /Animal rendu/],
  en: [/Pet picked up/, /Pet returned/, /I returned the pet/],
  es: [/Mascota recogida/, /Mascota devuelta/, /devoluci[oó]n/i],
  de: [/„Tier abgeholt“/, /Tier zurückgegeben/, /Rückgabe/],
  it: [/Animale ritirato/, /Animale riconsegnato/, /riconsegna/i, /restitu/i],
  pt: [/Animal recolhido/, /Animal devolvido/, /devolu[cç][aã]o/i],
  ko: [/인계받음/, /반환/],
  ja: [/ペットを預かりました」/, /ペットを返した/, /お返し/],
  pl: [/Zwierzak odebrany/, /Zwierzak oddany/, /\bzwrot/i, /oddanie/i],
};

describe('1. les 9 langues : mêmes clés, mêmes variables, e-mail complet', () => {
  test('mêmes clés dans les 9 langues (aucune clé supprimée)', () => {
    const fr = Object.keys(CAT.fr).sort();
    for (const l of LANGS) expect(Object.keys(CAT[l]).sort()).toEqual(fr);
    for (const k of [...CHANGED, ...DAY661]) expect(CAT.fr[k]).toBeTruthy();
  });
  test('mêmes {{variables}} que le français, champ par champ (tous les gabarits)', () => {
    const diffs = [];
    for (const k of Object.keys(CAT.fr)) {
      for (const f of FIELDS) {
        for (const l of LANGS) {
          if (JSON.stringify(varsOf(CAT[l][k][f])) !== JSON.stringify(varsOf(CAT.fr[k][f]))) diffs.push(`${l}.${k}.${f}`);
        }
      }
    }
    expect(diffs).toEqual([]);
  });
  test('gabarits 661 : 4 champs non vides, bouton {{emailLink}} et lien de secours gardés, variante = mêmes variables que sa base', () => {
    for (const l of LANGS) {
      for (const k of [...CHANGED, ...DAY661]) {
        for (const f of FIELDS) expect(String(CAT[l][k][f] || '').trim()).not.toBe('');
        expect(CAT[l][k].emailBody).toMatch(/<a href=\\?"\{\{emailLink\}\}\\?"/);
      }
      for (const k of DAY661) {
        const base = k.replace(/_day661$/, '');
        expect(CAT[l][k].emailBody.slice(CAT[l][k].emailBody.indexOf('<p><a ')))
          .toBe(CAT[l][base].emailBody.slice(CAT[l][base].emailBody.indexOf('<p><a ')));
        for (const f of FIELDS) expect(varsOf(CAT[l][k][f]).filter((v) => v !== 'emailLink')).toEqual([]);
      }
    }
  });
});

describe('2. un seul vocabulaire, celui de l\'app', () => {
  test('aucun ancien mot de remise / retour dans les gabarits touchés', () => {
    const hits = [];
    for (const l of LANGS) {
      for (const k of [...CHANGED, ...DAY661]) {
        for (const f of FIELDS) {
          for (const re of BANNED[l]) if (re.test(CAT[l][k][f])) hits.push(`${l}.${k}.${f} ~ ${re}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });
  test('les boutons de l\'app sont nommés tels quels dans chaque langue', () => {
    for (const l of LANGS) {
      const all = (k) => FIELDS.map((f) => CAT[l][k][f]).join(' ');
      expect(all('handover_pickup_overdue')).toContain(ENTER[l]);
      expect(all('handover_pickup_overdue')).toContain(SHOW[l]);
      expect(all('handover_pickup_overdue_day661')).toContain(SHOW[l]);
      expect(all('handover_pickup_overdue_day661')).toContain(ENTER[l]);
      expect(all('service_start_due')).toContain(ENTER[l]);
      expect(all('service_start_due_day661')).toContain(ENTER[l]);
      expect(all('booking_paid')).toContain(ENTER[l]);
      expect(all('handover_returned')).toContain(CONFIRM[l]);
      expect(all('handover_returned')).toContain(RETURNED[l]);
      expect(all('service_end_soon')).toContain(RETURNED[l]);
      expect(all('service_end_soon_day661')).toContain(RETURNED[l]);
      expect(all('handover_pickup_confirmed')).toContain(RETURNED[l]);
    }
  });
  test('les variantes jour seul ne parlent ni de minutes ni d\'heure prévue', () => {
    const TIME = /30 min|5 min|heure prévue|scheduled time|hora prevista|geplanten Zeit|orario previsto|planowanym|예정 시각|予定時刻|\d+\s?(h|Uhr)\b/;
    for (const l of LANGS) for (const k of DAY661) for (const f of FIELDS) expect(CAT[l][k][f]).not.toMatch(TIME);
  });
  test('tutoiement en français dans les gabarits touchés', () => {
    for (const k of [...CHANGED, ...DAY661]) for (const f of FIELDS) expect(CAT.fr[k][f].replace(/rendez-vous/gi, '')).not.toMatch(/\b(vous|votre|vos)\b/i);
  });
});

// ── 3 et 4 : vraie base ──────────────────────────────────────────────────────
const DATE_ONLY = { doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'] };
const at = (iso) => jest.setSystemTime(new Date(iso));
let mongo; let Booking; let Message; let Conversation; let ctrl; let sched;
const oid = () => new mongoose.Types.ObjectId();
const O = oid(); const S = oid();

const booking = (extra = {}) => ({
  ownerId: O, sitterId: S, petIds: [], date: '2026-12-15T00:00:00.000Z',
  startDate: '2026-12-15T00:00:00.000Z', endDate: '2026-12-15T00:00:00.000Z', timeSlot: 'All Day',
  serviceDay: '2026-12-15', endDay: '2026-12-15', dayOnly: true, timeZone661: 'Europe/Paris',
  status: 'paid', paymentStatus: 'paid', paidAt: new Date('2026-12-10T10:00:00Z'), confirmationStatus: 'awaiting_start',
  serviceType: 'dog_walking', handoverCode: '1234',
  pricing: { basePrice: 10, totalPrice: 12, commission: 2, netPayout: 10, currency: 'EUR' },
  ...extra,
});
const WITH_HOUR = { dayOnly: false, startDate: '2026-12-15T14:00:00.000Z', endDate: '2026-12-15T15:00:00.000Z', timeSlot: '14:00' };

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const Owner = require('../src/models/Owner');
  const Sitter = require('../src/models/Sitter');
  Booking = require('../src/models/Booking');
  Message = require('../src/models/Message');
  Conversation = require('../src/models/Conversation');
  require('../src/models/Block');
  require('../src/models/Application');
  ctrl = require('../src/controllers/bookingController');
  sched = require('../src/services/handoverScheduler');
  const now = new Date();
  await Owner.collection.insertOne({ _id: O, name: 'Olga Martin', email: 'olga.textes661@example.test', location: { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' }, createdAt: now, updatedAt: now });
  await Sitter.collection.insertOne({ _id: S, name: 'Sam Durand', email: 'sam.textes661@example.test', location: { type: 'Point', coordinates: [2.36, 48.86], city: 'Paris' }, createdAt: now, updatedAt: now });
}, 60000);
afterAll(async () => { jest.useRealTimers(); await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => { jest.useRealTimers(); mockSend.mockClear(); });

const sent = () => mockSend.mock.calls.map((c) => ({ type: c[0].type, role: c[0].role, templateType: c[0].templateType || null }));

describe('3. rendez-vous sans heure : variante « jour seul » choisie, rien d\'autre ne change', () => {
  beforeEach(async () => { await Booking.deleteMany({}); });

  test('choix pur : jour seul → <type>_day661 ; avec heure ou type sans variante → null', () => {
    const { dayTemplate661, DAY661_TEMPLATES } = require('../src/utils/rdvText661');
    for (const t of DAY661_TEMPLATES) {
      expect(dayTemplate661(booking(), t)).toBe(`${t}_day661`);
      expect(dayTemplate661(booking(WITH_HOUR), t)).toBeNull();
      for (const l of LANGS) expect(CAT[l][`${t}_day661`]).toBeTruthy(); // chaque variante choisie existe dans les 9 langues
    }
    expect(dayTemplate661(booking(), 'handover_returned')).toBeNull();
    expect(dayTemplate661(booking({ dayOnly: true, timeSlot: '9h' }), 'service_end_soon')).toBeNull(); // une heure dans le créneau
  });

  test('« remise non validée » à 21 h locale : même type, aux DEUX parties, texte jour seul', async () => {
    await Booking.create(booking());
    jest.useFakeTimers(DATE_ONLY); at('2026-12-15T20:01:00Z');
    await sched.processHandoverMilestones();
    jest.useRealTimers();
    expect(sent()).toEqual([
      { type: 'handover_pickup_overdue', role: 'owner', templateType: 'handover_pickup_overdue_day661' },
      { type: 'handover_pickup_overdue', role: 'sitter', templateType: 'handover_pickup_overdue_day661' },
    ]);
  });

  test('AVEC heure : « dans 30 min » puis « en retard » avec les gabarits d\'avant', async () => {
    await Booking.create(booking(WITH_HOUR));
    jest.useFakeTimers(DATE_ONLY);
    at('2026-12-15T13:40:00Z'); await sched.processHandoverMilestones();
    at('2026-12-15T15:01:00Z'); await sched.processHandoverMilestones();
    jest.useRealTimers();
    expect(sent().map((x) => [x.type, x.templateType])).toEqual([
      ['handover_pickup_soon', null], ['handover_pickup_soon', null], ['handover_pickup_overdue', null], ['handover_pickup_overdue', null],
    ]);
  });

  test('« c\'est l\'heure » à 8 h locale et « fin de service » à 21 h 55 : au prestataire, texte jour seul', async () => {
    const b = await Booking.create(booking());
    jest.useFakeTimers(DATE_ONLY); at('2026-12-15T07:01:00Z');
    await ctrl.processServiceStartReminders();
    await Booking.updateOne({ _id: b._id }, { $set: { confirmationStatus: 'in_progress', serviceStartedAt: new Date('2026-12-15T09:00:00Z') } });
    at('2026-12-15T20:56:00Z');
    await ctrl.processServiceEndReminders();
    jest.useRealTimers();
    expect(sent()).toEqual([
      { type: 'service_start_due', role: 'sitter', templateType: 'service_start_due_day661' },
      { type: 'handover_code_669', role: 'owner', templateType: null }, // 669 — son code, le matin même
      { type: 'service_end_soon', role: 'sitter', templateType: 'service_end_soon_day661' },
    ]);
  });

  test('AVEC heure : « c\'est l\'heure » et « fin de service » gardent leur texte', async () => {
    const b = await Booking.create(booking(WITH_HOUR));
    jest.useFakeTimers(DATE_ONLY); at('2026-12-15T14:01:00Z');
    await ctrl.processServiceStartReminders();
    await Booking.updateOne({ _id: b._id }, { $set: { confirmationStatus: 'in_progress', serviceStartedAt: new Date('2026-12-15T14:05:00Z') } });
    at('2026-12-15T14:56:00Z');
    await ctrl.processServiceEndReminders();
    jest.useRealTimers();
    expect(sent()).toEqual([
      { type: 'service_start_due', role: 'sitter', templateType: null },
      { type: 'service_end_soon', role: 'sitter', templateType: null },
    ]);
  });

  test('la cloche relit le texte jour seul (templateKey) dans la langue du lecteur', () => {
    const { renderNotificationContent } = jest.requireActual('../src/services/notificationSender');
    const fr = renderNotificationContent('service_end_soon', { bookingId: 'x', templateKey: 'service_end_soon_day661' }, 'fr');
    expect(fr.title).toBe(CAT.fr.service_end_soon_day661.title);
    expect(fr.body).not.toMatch(/5 minutes/);
    const en = renderNotificationContent('handover_pickup_overdue', { templateKey: 'handover_pickup_overdue_day661' }, 'en');
    expect(en.body).toBe(CAT.en.handover_pickup_overdue_day661.body);
    const before = renderNotificationContent('handover_pickup_overdue', {}, 'fr'); // sans variante : texte d'avant
    expect(before.body).toBe(CAT.fr.handover_pickup_overdue.body);
  });
});

describe('4. proposition de prix : une seule notification, le message reste dans le fil', () => {
  beforeAll(async () => {
    const Application = require('../src/models/Application');
    await Application.collection.insertOne({ ownerId: O, sitterId: S, status: 'pending', createdAt: new Date(), updatedAt: new Date() });
  });
  beforeEach(async () => { await Message.deleteMany({}); await Conversation.deleteMany({}); });

  test('le message de la proposition est écrit (non lu pour le gardien) SANS notification « Nouveau message »', async () => {
    const r = await require('../src/services/priceOffer2211')._sendChatDefault661({ ownerId: O, providerRole: 'sitter', providerId: S, body: 'Je te propose 150 € pour la garde.' });
    expect(r.sent).toBe(true);
    const msgs = await Message.find({}).lean();
    expect(msgs.map((m) => m.body)).toEqual(['Je te propose 150 € pour la garde.']);
    const conv = await Conversation.findById(r.conversationId).lean();
    expect(conv.sitterUnreadCount).toBe(1);
    expect(mockSend.mock.calls.filter((c) => /new_message/i.test(c[0].type))).toEqual([]);
    expect(mockSend).not.toHaveBeenCalled();
  });

  test('un message ordinaire du propriétaire notifie toujours (« Nouveau message », une fois)', async () => {
    const first = await require('../src/services/priceOffer2211')._sendChatDefault661({ ownerId: O, providerRole: 'sitter', providerId: S, body: 'Proposition.' });
    mockSend.mockClear();
    await require('../src/services/conversationService').sendMessage({ conversationId: first.conversationId, senderRole: 'owner', senderId: String(O), body: 'Bonjour !' });
    expect(sent()).toEqual([{ type: 'NEW_MESSAGE', role: 'sitter', templateType: null }]);
  });

  test('createOffer → notifyProvider : 1 e-mail + 1 notification (« proposition de prix »), message dans le fil', () => {
    // Lecture du code d'envoi : le seul sendNotification de notifyProvider est celui du type de la proposition, et le
    // message passe par sendChatDefault (notify: false). Le parcours complet (HTTP) est couvert par priceOffer2211.test.js.
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'services', 'priceOffer2211.js'), 'utf8');
    const body = src.slice(src.indexOf('async function notifyProvider'), src.indexOf('function pushOutcome0412'));
    expect((body.match(/ns\.sendNotification/g) || []).length).toBe(1);
    expect((body.match(/ns\.sendEmailOnly/g) || []).length).toBe(1);
    expect(body).toMatch(/type: TYPE_OFFER, templateType: TEMPLATE_PUSH, channels: \{ email: false \}/);
    expect(src).toMatch(/sendMessage\(\{ conversationId, senderRole: 'owner', senderId: String\(ownerId\), body, notify: false \}\)/);
  });
});
