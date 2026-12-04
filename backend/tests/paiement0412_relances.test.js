// 04/12/2026 — analyse des paiements : relances.
//   B7 : la 2e relance « payer plus tard » qui tombe en heures calmes, échéance avant 9 h, part juste avant 21 h ;
//   B8 : le registre n'écrit « envoyé » que si quelque chose est réellement parti (sinon le créneau est gardé).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

const SENT = [];
const mockNext = { value: 'default' };
jest.mock('../src/services/notificationSender', () => ({
  sendNotification: jest.fn(async (p) => {
    SENT.push(p);
    return mockNext.value === 'default' ? { notificationId: 'n', bell: true, push: 'no_token', email: 'sent' } : mockNext.value;
  }),
  sendEmailOnly: jest.fn(async () => ({ sent: true })),
}));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let Owner; let Sitter; let Booking; let svc;
const H = 3600000;
const PASS = 'MotDePasse0412!';
let n = 0;
// Heure d'hiver : Paris = UTC + 1. `paris('2026-12-08', 2)` = le 8 décembre à 2 h, heure de Paris.
const paris = (day, hour, min = 0) => new Date(`${day}T${String(hour - 1 < 0 ? hour + 23 : hour - 1).padStart(2, '0')}:${String(min).padStart(2, '0')}:00Z`);
async function booking(extra = {}, ownerExtra = {}) {
  n += 1;
  const o = await Owner.create({ name: 'O', email: `pr0412_${n}@example.org`, password: PASS, ...ownerExtra });
  const s = await Sitter.create({ name: 'S', email: `prs0412_${n}@example.org`, password: PASS });
  return Booking.create({
    ownerId: o._id, sitterId: s._id, status: 'agreed', paymentStatus: 'pending',
    date: new Date('2027-02-20'), timeSlot: '09:00', startDate: '2027-02-20', serviceDate: new Date('2027-02-20'),
    pricing: { basePrice: 215, totalPrice: 258, commission: 43, netPayout: 215, currency: 'EUR' }, ...extra,
  });
}
const mine = (report, b) => report.sent.filter((x) => x.bookingId === String(b._id));

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Owner = require('../src/models/Owner'); Sitter = require('../src/models/Sitter'); Booking = require('../src/models/Booking');
  await Promise.all([Owner.init(), Sitter.init(), Booking.init()]);
  svc = require('../src/services/paymentReminder2910');
}, 120000);
afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
beforeEach(async () => { SENT.length = 0; mockNext.value = 'default'; await Booking.deleteMany({}); });
afterEach(() => { delete process.env.PAY_LATER_NIGHT_REMINDER_0412; });

describe('B7 — 2e relance « payer plus tard » qui tombait la nuit', () => {
  // Choix le 8 à 2 h (Paris), échéance le 10 à 2 h. r1 due le 9 à 2 h (nuit → envoyée le 9 à 9 h, règle ordinaire).
  // r2 due le 9 à 22 h : nuit, et l'échéance (2 h) arrive avant 9 h → AVANT le 04/12 elle ne partait jamais.
  const AT = new Date('2026-12-08T01:00:00Z'); const DEADLINE = new Date('2026-12-10T01:00:00Z');
  const R1_SENT = new Date('2026-12-09T08:10:00Z'); // 9 h 10 à Paris

  test('décision pure : due dans l\'heure qui précède 21 h, pas avant, pas pendant la nuit', () => {
    const pl = { at: AT, deadline: DEADLINE };
    const sent = [{ at: R1_SENT, slot: 'r1' }];
    expect(svc.earlySlotBeforeNight0412(pl, sent, paris('2026-12-09', 19, 30), 'EUR')).toBeNull(); // trop tôt
    expect(svc.earlySlotBeforeNight0412(pl, sent, paris('2026-12-09', 20, 10), 'EUR')).toBe('r2');
    expect(svc.earlySlotBeforeNight0412(pl, sent, paris('2026-12-09', 20, 55), 'EUR')).toBe('r2');
    expect(svc.earlySlotBeforeNight0412(pl, sent, paris('2026-12-09', 21, 30), 'EUR')).toBeNull(); // heures calmes : jamais
    expect(svc.earlySlotBeforeNight0412(pl, [...sent, { at: new Date(), slot: 'r2' }], paris('2026-12-09', 20, 10), 'EUR')).toBeNull(); // 2 au maximum
  });

  test('si la relance a sa place à son heure normale, rien n\'est avancé', () => {
    // choix à midi, échéance à midi 48 h plus tard : r2 due à 8 h (nuit) mais 9 h → 12 h est permis
    const pl = { at: new Date('2026-12-08T11:00:00Z'), deadline: new Date('2026-12-10T11:00:00Z') };
    const sent = [{ at: new Date('2026-12-09T11:00:00Z'), slot: 'r1' }];
    for (const h of [18, 19, 20]) expect(svc.earlySlotBeforeNight0412(pl, sent, paris('2026-12-09', h, 30), 'EUR')).toBeNull();
  });

  test('jamais deux relances coup sur coup : r1 partie il y a moins de 3 h → pas de r2 avancée', () => {
    const pl = { at: AT, deadline: DEADLINE };
    expect(svc.earlySlotBeforeNight0412(pl, [{ at: paris('2026-12-09', 19, 0), slot: 'r1' }], paris('2026-12-09', 20, 30), 'EUR')).toBeNull();
  });

  test('fuseau du propriétaire : une réservation en dollars suit l\'heure de New York', () => {
    // choix le 8 à 2 h (New York = UTC − 5), échéance le 10 à 2 h ; r2 due le 9 à 22 h (New York)
    const pl = { at: new Date('2026-12-08T07:00:00Z'), deadline: new Date('2026-12-10T07:00:00Z') };
    const sent = [{ at: new Date('2026-12-09T15:00:00Z'), slot: 'r1' }];
    expect(svc.earlySlotBeforeNight0412(pl, sent, new Date('2026-12-10T01:30:00Z'), 'USD')).toBe('r2'); // 20 h 30 à New York
    expect(svc.earlySlotBeforeNight0412(pl, sent, new Date('2026-12-10T01:30:00Z'), 'EUR')).toBeNull(); // 2 h 30 à Paris : nuit
  });

  test('balayage réel : r2 part à 20 h 10 avec le temps restant, une seule fois ; rien pendant la nuit', async () => {
    const b = await booking({ agreedAt: AT, payLater2211: { at: AT, deadline: DEADLINE }, paymentReminder2910: { sent: [{ at: R1_SENT, slot: 'r1' }] } });
    expect(mine(await svc.runPaymentReminders({ now: paris('2026-12-09', 19, 0) }), b)).toEqual([]);
    const r = mine(await svc.runPaymentReminders({ now: paris('2026-12-09', 20, 10) }), b);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ slot: 'r2', beforeNight0412: true });
    expect(SENT).toHaveLength(1);
    expect(SENT[0]).toMatchObject({ role: 'owner', type: 'booking_accepted', templateType: 'pay_later_reminder_2211', data: { bookingId: String(b._id), hoursLeft: 6, reminder: 'r2' } });
    expect(mine(await svc.runPaymentReminders({ now: paris('2026-12-09', 20, 40) }), b)).toEqual([]); // déjà partie
    expect(mine(await svc.runPaymentReminders({ now: paris('2026-12-09', 22, 30) }), b)).toEqual([]);
    expect((await Booking.findById(b._id).lean()).paymentReminder2910.sent.map((x) => x.slot)).toEqual(['r1', 'r2']);
  });

  test('PAY_LATER_NIGHT_REMINDER_0412=off : comme avant, la relance ne part pas', async () => {
    process.env.PAY_LATER_NIGHT_REMINDER_0412 = 'off';
    const b = await booking({ agreedAt: AT, payLater2211: { at: AT, deadline: DEADLINE }, paymentReminder2910: { sent: [{ at: R1_SENT, slot: 'r1' }] } });
    expect(mine(await svc.runPaymentReminders({ now: paris('2026-12-09', 20, 10) }), b)).toEqual([]);
    expect(mine(await svc.runPaymentReminders({ now: paris('2026-12-09', 22, 30) }), b)).toEqual([]);
  });

  test('cas ordinaire inchangé : 48 h de jour → r1 à 24 h, r2 à 44 h', async () => {
    const at = new Date('2026-12-08T11:00:00Z'); // midi à Paris
    const b = await booking({ agreedAt: at, payLater2211: { at, deadline: new Date(at.getTime() + 48 * H) } });
    const run = async (h) => mine(await svc.runPaymentReminders({ now: new Date(at.getTime() + h * H) }), b).map((x) => x.slot);
    expect(await run(23)).toEqual([]);
    expect(await run(24)).toEqual(['r1']);
    expect(await run(31)).toEqual([]); // 19 h : pas de r2 avancée, elle a sa place à 44 h (8 h → envoyée à 9 h)
    expect(await run(32.5)).toEqual([]);
    expect(await run(46)).toEqual(['r2']); // 10 h, de jour
  });
});

describe('B8 — le registre dit la vérité', () => {
  test('rien n\'est parti (propriétaire ou gabarit introuvable) : pas de ligne, créneau gardé, nouvel essai au passage suivant', async () => {
    const NOON = new Date('2026-12-03T12:00:00Z');
    const b = await booking({ agreedAt: new Date(NOON.getTime() - 2 * H) });
    mockNext.value = undefined; // ce que sendNotification renvoie quand l'utilisateur ou le gabarit manque
    let r = await svc.runPaymentReminders({ now: NOON });
    expect(mine(r, b)).toEqual([]);
    expect(r.skipped.not_sent).toBe(1);
    expect(((await Booking.findById(b._id).lean()).paymentReminder2910 || {}).sent || []).toHaveLength(0); // avant : 1 ligne « envoyée »
    mockNext.value = 'default';
    r = await svc.runPaymentReminders({ now: new Date(NOON.getTime() + 30 * 60000) });
    expect(mine(r, b)).toEqual([expect.objectContaining({ slot: 'r1', result: 'bell+email' })]);
    expect((await Booking.findById(b._id).lean()).paymentReminder2910.sent[0]).toMatchObject({ slot: 'r1', result: 'bell+email' });
  });

  test('tous les canaux ont échoué : rien n\'est consommé ; un seul canal suffit', async () => {
    const NOON = new Date('2026-12-03T12:00:00Z');
    const b = await booking({ agreedAt: new Date(NOON.getTime() - 2 * H) });
    mockNext.value = { notificationId: null, bell: false, push: 'no_token', email: 'failed' };
    expect(mine(await svc.runPaymentReminders({ now: NOON }), b)).toEqual([]);
    mockNext.value = { notificationId: null, bell: false, push: 'sent', email: 'email_blocked:unverified' };
    expect(mine(await svc.runPaymentReminders({ now: NOON }), b)).toEqual([expect.objectContaining({ slot: 'r1', result: 'push' })]);
    expect(svc.deliveredChannels0412(undefined)).toBe('');
    expect(svc.deliveredChannels0412({ ok: true })).toBe('sent');
    expect(svc.deliveredChannels0412({ bell: true, push: 'sent', email: 'sent' })).toBe('bell+push+email');
  });

  test('« proposer mon prix » : l\'état du téléphone / de la cloche n\'est plus « sent » quand rien n\'est parti', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../src/services/priceOffer2211.js'), 'utf8');
    expect(src).not.toMatch(/out\.push = 'sent';/);
    expect(src.match(/out\.push = pushOutcome0412\(rp\);/g)).toHaveLength(2);
    // même fonction, extraite du fichier pour la tester sans charger tout le service
    const body = src.slice(src.indexOf('function pushOutcome0412'), src.indexOf('/** Prévient le propriétaire de la réponse'));
    // eslint-disable-next-line no-new-func
    const pushOutcome = new Function(`${body}; return pushOutcome0412;`)();
    expect(pushOutcome(undefined)).toBe('not_sent:nothing');
    expect(pushOutcome({})).toBe('sent');
    expect(pushOutcome({ bell: true, push: 'no_token', email: 'skipped' })).toBe('sent');
    expect(pushOutcome({ bell: false, push: 'sent' })).toBe('sent');
    expect(pushOutcome({ bell: false, push: 'no_token' })).toBe('not_sent:no_token');
  });
});
