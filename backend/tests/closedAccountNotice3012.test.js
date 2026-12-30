// 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, automatise ») — quand l'admin bloque ou bannit un compte, les personnes
// à qui ce compte a écrit sont prévenues dans leur conversation (services/closedAccountNotice3012).
// Constat : une gardienne a répondu le 30/12 à un faux propriétaire bloqué depuis deux jours, sans que rien ne lui dise
// que le compte était fermé. Vraie application, vraies routes de l'admin, Mongo en mémoire ; seules les notifications
// sortantes sont simulées (on vérifie QUI est prévenu).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
const mockNotify = jest.fn(async () => ({ ok: true }));
jest.mock('../src/services/notificationSender', () => ({ ...jest.requireActual('../src/services/notificationSender'), sendNotification: (...a) => mockNotify(...a) }));
jest.setTimeout(30000);

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let M; let Conversation; let Message; let svc; let admin1912; let seq = 0;
const DAY = 86400000;
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const admin = () => tok(new mongoose.Types.ObjectId(), 'admin');
const act = (id, action, body) => request(app).post(`/api/v1/admin/users/${id}/${action}`).set('Authorization', admin()).send(body);
const mk = async (role, over = {}) => { seq += 1; return String((await M[role].create({ name: `Personne ${seq}`, email: `p${seq}-ferme3012@example.test`, password: 'x'.repeat(12), status: 'active', ...over }))._id); };
const conv = async (ownerId, providerId, providerRole = 'sitter') => String((await Conversation.create({ ownerId, [providerRole === 'walker' ? 'walkerId' : 'sitterId']: providerId, ownerUnreadCount: 0, sitterUnreadCount: 0 }))._id);
const say = (conversationId, senderRole, senderId, body, over = {}) => Message.collection.insertOne({
  _id: new mongoose.Types.ObjectId(), conversationId: new mongoose.Types.ObjectId(conversationId), senderRole, senderId: new mongoose.Types.ObjectId(senderId),
  body, type: 'text', deletedAt: null, createdAt: new Date(), updatedAt: new Date(), ...over,
});
const notices = (conversationId) => Message.find({ conversationId, 'metadata.notice3012': true }).lean();
const told = () => mockNotify.mock.calls.map(([a]) => `${a.role}:${a.userId}:${a.type}`);
const waitFor = async (fn, ms = 4000) => { const end = Date.now() + ms; let v = await fn(); while (!v && Date.now() < end) { await new Promise((r) => setTimeout(r, 60)); v = await fn(); } return v; }; // eslint-disable-line no-await-in-loop
const EN = "This person's account has been closed by our team. You don't need to do anything. Never send money or personal details outside the app.";

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
  Conversation = require('../src/models/Conversation'); Message = require('../src/models/Message');
  svc = require('../src/services/closedAccountNotice3012'); admin1912 = require('../src/services/adminChatMessage1912');
}, 120000);
afterAll(async () => { delete process.env.CLOSED_NOTICE_3012; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.CLOSED_NOTICE_3012; mockNotify.mockClear(); });

describe('le service : qui est prévenu, avec quel texte', () => {
  test('faux propriétaire banni : seules les conversations où IL a tapé un message récent sont prévenues, et seul le gardien l\'est', async () => {
    const o = await mk('owner', { status: 'banned' });
    const [s1, s2, s3, s4, s5] = await Promise.all([1, 2, 3, 4, 5].map(() => mk('sitter', { appLocale: 'en' }))); // gardiens américains
    const c1 = await conv(o, s1); await say(c1, 'owner', o, 'Hello, do you have any experience about pet sitting?');
    const c2 = await conv(o, s2); await say(c2, 'owner', o, 'Hello again'); await say(c2, 'sitter', s2, 'Yes I do');
    const vieux = await conv(o, s3); await say(vieux, 'owner', o, 'Hello', { createdAt: new Date(Date.now() - 40 * DAY) });
    const muet = await conv(o, s4); await say(muet, 'sitter', s4, 'Bonjour, je suis disponible'); // il n'a rien écrit ici
    const carte = await conv(o, s5); await say(carte, 'owner', o, 'Rencontre gratuite proposée', { metadata: { kind: 'pre_meet_667' } }); // carte de l'app
    const efface = await conv(o, s5); await say(efface, 'owner', o, 'Hello', { deletedAt: new Date() });

    const r = await svc.notify('owner', o, { adminId: String(new mongoose.Types.ObjectId()) });
    expect(r).toMatchObject({ ok: true, skipped: '', already: 0 });
    expect(r.posted.sort()).toEqual([c1, c2].sort());
    for (const c of [c1, c2]) {
      const [n, ...rest] = await notices(c); // eslint-disable-line no-await-in-loop
      expect(rest).toHaveLength(0);
      expect(n).toMatchObject({ senderRole: 'system', type: 'text', metadata: { kind: 'admin_message_1912', notice3012: true } });
      expect(n.body).toBe(`HoPetSit : ${EN} Real requests are on your Home tab.`);
      const cv = await Conversation.findById(c).lean(); // eslint-disable-line no-await-in-loop
      expect(cv.lastMessage).toBe(n.body);
      expect(cv.ownerUnreadCount).toBe(0); // rien pour le compte fermé
      expect(cv.sitterUnreadCount).toBe(1);
    }
    for (const c of [vieux, muet, carte, efface]) expect(await notices(c)).toHaveLength(0); // eslint-disable-line no-await-in-loop
    expect(told().sort()).toEqual([`sitter:${s1}:NEW_MESSAGE`, `sitter:${s2}:NEW_MESSAGE`].sort()); // jamais le compte fermé
  });

  test('la langue est celle de la personne prévenue ; un PROPRIÉTAIRE prévenu ne reçoit pas la phrase sur l\'onglet Accueil', async () => {
    const o = await mk('owner', { status: 'banned' });
    const fr = await mk('sitter', { appLocale: 'fr' }); const c = await conv(o, fr); await say(c, 'owner', o, 'Bonjour, êtes-vous disponible ?');
    await svc.notify('owner', o);
    expect((await notices(c))[0].body).toBe("HoPetSit : Le compte de cette personne a été fermé par notre équipe. Tu n'as rien à faire. N'envoie jamais d'argent ni de coordonnées en dehors de l'app. Les vraies demandes sont dans ton onglet Accueil.");

    const s = await mk('sitter', { status: 'banned' }); const proprio = await mk('owner', { appLocale: 'fr' });
    const c2 = await conv(proprio, s); await say(c2, 'sitter', s, 'Bonjour, je peux garder votre chien');
    mockNotify.mockClear();
    await svc.notify('sitter', s);
    expect((await notices(c2))[0].body).toBe("HoPetSit : Le compte de cette personne a été fermé par notre équipe. Tu n'as rien à faire. N'envoie jamais d'argent ni de coordonnées en dehors de l'app.");
    const cv = await Conversation.findById(c2).lean();
    expect(cv.ownerUnreadCount).toBe(1); expect(cv.sitterUnreadCount).toBe(0);
    expect(told()).toEqual([`owner:${proprio}:NEW_MESSAGE`]);
  });

  test('sans langue d\'app connue : le pays, puis la monnaie du portefeuille, décident (gardien américain = anglais)', async () => {
    const o = await mk('owner', { status: 'banned' });
    const us = await mk('sitter', { country: 'US' }); const usd = await mk('sitter', { walletCurrency: 'USD' }); const es = await mk('sitter', { appLocale: 'es' });
    const c1 = await conv(o, us); const c2 = await conv(o, usd); const c3 = await conv(o, es);
    for (const c of [c1, c2, c3]) await say(c, 'owner', o, 'Hello, do you have any experience about pet sitting?'); // eslint-disable-line no-await-in-loop
    await svc.notify('owner', o);
    expect((await notices(c1))[0].body).toBe(`HoPetSit : ${svc.textFor('en', 'sitter')}`);
    expect((await notices(c2))[0].body).toBe(`HoPetSit : ${svc.textFor('en', 'sitter')}`);
    expect((await notices(c3))[0].body).toBe(`HoPetSit : ${svc.textFor('es', 'sitter')}`);
  });

  test('promeneur prévenu : la conversation avec un promeneur compte aussi', async () => {
    const o = await mk('owner', { status: 'banned' }); const w = await mk('walker');
    const c = await conv(o, w, 'walker'); await say(c, 'owner', o, 'Hi, can you walk my dog tomorrow?');
    await svc.notify('owner', o);
    expect(await notices(c)).toHaveLength(1);
    expect(told()).toEqual([`walker:${w}:NEW_MESSAGE`]);
  });

  test('jamais deux fois : un second passage ne poste rien, et une conversation déjà prévenue À LA MAIN le 30/12 est laissée', async () => {
    const o = await mk('owner', { status: 'banned' }); const s1 = await mk('sitter', { appLocale: 'en' }); const s2 = await mk('sitter', { appLocale: 'en' });
    const c1 = await conv(o, s1); await say(c1, 'owner', o, 'Hello, are you available this week?');
    const main = await conv(o, s2); await say(main, 'owner', o, 'Hello, are you available this week?');
    await say(main, 'system', new mongoose.Types.ObjectId(), `HoPetSit : ${svc.MANUAL_3012[0]}`, { metadata: { kind: 'admin_message_1912' } }); // texte exact du 30/12
    const a = await svc.notify('owner', o);
    expect(a.posted).toEqual([c1]); expect(a.already).toBe(1);
    const b = await svc.notify('owner', o);
    expect(b.posted).toEqual([]); expect(b.already).toBe(2);
    expect(await notices(c1)).toHaveLength(1); expect(await notices(main)).toHaveLength(0);
    expect(await Message.countDocuments({ conversationId: main, 'metadata.kind': 'admin_message_1912' })).toBe(1);
  });

  test('les deux textes de l\'envoi à la main du 30/12 restent figés (62 conversations en production les portent)', () => {
    expect(svc.MANUAL_3012).toEqual([
      "This account has been closed by our team. You don't need to do anything. Never send money or personal details outside the app. Real requests are on your Home tab.",
      "Ce compte a été fermé par notre équipe. Tu n'as rien à faire. N'envoie jamais d'argent ni de coordonnées en dehors de l'app. Les vraies demandes sont dans ton onglet Accueil.",
    ]);
  });

  test('contrôle de ZOE : réservation PAYÉE et en cours entre les deux → pas d\'avis automatique (« tu n\'as rien à faire » serait faux)', async () => {
    const Booking = require('../src/models/Booking');
    const resa = (ownerId, sitterId, over) => Booking.collection.insertOne({ _id: new mongoose.Types.ObjectId(), ownerId: new mongoose.Types.ObjectId(ownerId), sitterId: new mongoose.Types.ObjectId(sitterId), status: 'paid', paymentStatus: 'paid', ...over });
    const o = await mk('owner', { status: 'banned' });
    const [enCours, annulee, impayee, terminee, sans] = await Promise.all([1, 2, 3, 4, 5].map(() => mk('sitter', { appLocale: 'en' })));
    const cs = {};
    for (const [k, sid] of Object.entries({ enCours, annulee, impayee, terminee, sans })) { cs[k] = await conv(o, sid); await say(cs[k], 'owner', o, 'Hello, are you available this week?'); } // eslint-disable-line no-await-in-loop
    await resa(o, enCours, {}); await resa(o, annulee, { status: 'cancelled' }); await resa(o, impayee, { status: 'agreed', paymentStatus: 'pending' }); await resa(o, terminee, { status: 'completed' });
    const r = await svc.notify('owner', o);
    expect(r.paid).toEqual([cs.enCours]);
    expect(r.posted.sort()).toEqual([cs.annulee, cs.impayee, cs.terminee, cs.sans].sort());
    expect(await notices(cs.enCours)).toHaveLength(0);
    expect(told().some((x) => x.startsWith(`sitter:${enCours}:`))).toBe(false);
    // gardien banni alors qu'un propriétaire l'a payé : le propriétaire ne reçoit pas l'avis non plus
    const s = await mk('sitter', { status: 'banned' }); const proprio = await mk('owner'); const c = await conv(proprio, s); await say(c, 'sitter', s, 'Bonjour, je garde votre chien lundi');
    await resa(proprio, s, {});
    expect(await svc.notify('sitter', s)).toMatchObject({ posted: [], paid: [c] });
  });

  test('contrôle de ZOE : l\'avis ne ferme pas une demande d\'aide ouverte dans la conversation ; une vraie réponse de l\'équipe, si', async () => {
    const Help = require('../src/models/ChatHelp669');
    const s = await mk('sitter', { status: 'banned' }); const proprio = await mk('owner'); const c = await conv(proprio, s); await say(c, 'sitter', s, 'Bonjour, je peux garder votre chien');
    const h = await Help.collection.insertOne({ _id: new mongoose.Types.ObjectId(), conversationId: new mongoose.Types.ObjectId(c), requesterId: new mongoose.Types.ObjectId(proprio), requesterRole: 'owner', state: 'open', createdAt: new Date() });
    expect((await svc.notify('sitter', s)).posted).toEqual([c]);
    expect((await Help.collection.findOne({ _id: h.insertedId })).state).toBe('open');
    await admin1912.postAdminMessage({ conversationId: c, text: 'Bonjour, on regarde votre demande.', key: 'reponse-aide-3012', adminId: String(new mongoose.Types.ObjectId()) });
    expect((await Help.collection.findOne({ _id: h.insertedId })).state).not.toBe('open');
  });

  test('trous relevés par ZOE : passages simultanés, conversation avec soi-même, message qui n\'est pas du texte', async () => {
    // trois passages au même instant : une seule bulle par conversation
    const o = await mk('owner', { status: 'banned' }); const ss = await Promise.all([1, 2, 3, 4].map(() => mk('sitter', { appLocale: 'en' })));
    const cs = []; for (const sid of ss) { const c = await conv(o, sid); await say(c, 'owner', o, 'Hello, are you available this week?'); cs.push(c); } // eslint-disable-line no-await-in-loop
    const rs = await Promise.all([svc.notify('owner', o), svc.notify('owner', o), svc.notify('owner', o)]);
    expect(rs.reduce((n, r) => n + r.posted.length, 0)).toBe(4);
    for (const c of cs) expect(await notices(c)).toHaveLength(1); // eslint-disable-line no-await-in-loop
    // la personne fermée s'est écrit à elle-même (ses deux profils) : rien là, et le passage continue pour les autres
    seq += 1; const email = `double${seq}-ferme3012@example.test`;
    const po = String((await M.owner.create({ name: 'Double', email, password: 'x'.repeat(12), status: 'banned' }))._id);
    const ps = String((await M.sitter.create({ name: 'Double', email, password: 'x'.repeat(12), status: 'banned' }))._id);
    const soi = await conv(po, ps); await say(soi, 'owner', po, 'Hello, test with myself here'); await say(soi, 'sitter', ps, 'Reply to myself here');
    const autre = await mk('sitter', { appLocale: 'en' }); const ca = await conv(po, autre); await say(ca, 'owner', po, 'Hello, are you available this week?');
    const r = await svc.notify('owner', po);
    expect(r.ok).toBe(true); // le passage va au bout : la conversation avec soi-même ne le casse pas
    expect(r.posted).toEqual([ca]); expect(await notices(soi)).toHaveLength(0);
    // une photo envoyée (pas un texte tapé) ne suffit pas
    const o2 = await mk('owner', { status: 'banned' }); const s2 = await mk('sitter'); const c2 = await conv(o2, s2); await say(c2, 'owner', o2, 'photo.jpg', { type: 'image' });
    expect((await svc.notify('owner', o2)).posted).toEqual([]);
  });

  test('plafond compté sur les avis POSTÉS : un second passage prévient les conversations suivantes', async () => {
    const o = await mk('owner', { status: 'banned' }); const cs = [];
    for (let i = 0; i < 5; i += 1) { const sid = await mk('sitter', { appLocale: 'en' }); const c = await conv(o, sid); await say(c, 'owner', o, 'Hello, are you available this week?'); cs.push(c); } // eslint-disable-line no-await-in-loop
    expect((await svc.notify('owner', o, { max: 3 })).posted).toHaveLength(3);
    expect((await svc.notify('owner', o, { max: 3 })).posted).toHaveLength(2);
    expect((await svc.notify('owner', o, { max: 3 })).posted).toHaveLength(0);
    for (const c of cs) expect(await notices(c)).toHaveLength(1); // eslint-disable-line no-await-in-loop
  });

  test('compte actif ou seulement suspendu : personne n\'est prévenu ; personne en face elle-même fermée : rien non plus', async () => {
    for (const status of ['active', 'suspended']) {
      const o = await mk('owner', { status }); const s = await mk('sitter'); const c = await conv(o, s); await say(c, 'owner', o, 'Hello, are you available?'); // eslint-disable-line no-await-in-loop
      expect(await svc.notify('owner', o)).toMatchObject({ ok: true, skipped: 'not_banned', posted: [] }); // eslint-disable-line no-await-in-loop
      expect(await notices(c)).toHaveLength(0); // eslint-disable-line no-await-in-loop
    }
    const o = await mk('owner', { status: 'banned' });
    for (const status of ['banned', 'suspended']) {
      const s = await mk('sitter', { status }); const c = await conv(o, s); await say(c, 'owner', o, 'Hello, are you available?'); // eslint-disable-line no-await-in-loop
    }
    expect((await svc.notify('owner', o)).posted).toEqual([]);
    expect(mockNotify).not.toHaveBeenCalled();
  });

  test('coupe-circuit, identifiant illisible, base en panne : jamais d\'exception, rien de posté', async () => {
    const o = await mk('owner', { status: 'banned' }); const s = await mk('sitter'); const c = await conv(o, s); await say(c, 'owner', o, 'Hello, are you available?');
    process.env.CLOSED_NOTICE_3012 = 'off';
    expect(await svc.notify('owner', o)).toMatchObject({ ok: true, skipped: 'off', posted: [] });
    delete process.env.CLOSED_NOTICE_3012;
    expect((await svc.notify('owner', 'pas-un-identifiant')).posted).toEqual([]);
    const spy = jest.spyOn(Message, 'distinct').mockImplementation(() => { throw new Error('panne'); });
    expect(await svc.notify('owner', o)).toMatchObject({ ok: false, skipped: 'error', posted: [] });
    spy.mockRestore();
    expect(await notices(c)).toHaveLength(0);
  });

  test('les 9 langues de l\'app ont leur texte, et tout tient dans un message', () => {
    const langs = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
    expect(Object.keys(svc.BASE).sort()).toEqual([...langs].sort());
    expect(Object.keys(svc.PROVIDER_TAIL).sort()).toEqual([...langs].sort());
    for (const l of langs) {
      expect(svc.textFor(l, 'sitter')).toBe(svc.BASE[l] + svc.PROVIDER_TAIL[l]);
      expect(svc.textFor(l, 'owner')).toBe(svc.BASE[l]);
      expect(svc.textFor(l, 'walker').length).toBeLessThan(400);
    }
    expect(svc.textFor('xx', 'sitter')).toBe(svc.textFor('en', 'sitter')); // langue inconnue : anglais
  });
});

describe('les routes de l\'admin : « Bloquer » et « Bannir » préviennent, pas « Suspendre » ni le blocage automatique', () => {
  const scene = async (roles = ['owner']) => {
    seq += 1; const email = `scene${seq}-ferme3012@example.test`; const p = {};
    for (const r of roles) p[r] = String((await M[r].create({ name: `Scène ${seq}`, email, password: 'x'.repeat(12), status: 'active' }))._id); // eslint-disable-line no-await-in-loop
    const s = await mk('sitter'); const c = await conv(p.owner, s); await say(c, 'owner', p.owner, 'Hello, do you have any experience about pet sitting?');
    return { p, s, c };
  };

  test('« Bloquer » → la gardienne contactée est prévenue ; la réponse de la route ne change pas', async () => {
    const { p, s, c } = await scene();
    const r = await act(p.owner, 'block', { role: 'owner', reason: 'faux propriétaire' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['blocked', 'ok', 'profiles']);
    expect(await waitFor(async () => (await notices(c)).length === 1)).toBe(true);
    await waitFor(async () => mockNotify.mock.calls.length > 0);
    expect(told()).toEqual([`sitter:${s}:NEW_MESSAGE`]);
  });

  test('« Bannir » le profil GARDIEN d\'une personne → toute la personne : la conversation de son profil propriétaire est prévenue', async () => {
    const { p, c } = await scene(['owner', 'sitter']);
    const r = await act(p.sitter, 'ban', { role: 'sitter', reason: 'arnaque' });
    expect(r.status).toBe(200);
    expect(Object.keys(r.body).sort()).toEqual(['_id', 'banReason', 'bannedAt', 'status']);
    expect(await waitFor(async () => (await notices(c)).length === 1)).toBe(true);
  });

  test('« Suspendre » → personne n\'est prévenu ; le blocage automatique (setBlocked hors de l\'admin) non plus', async () => {
    const a = await scene();
    expect((await act(a.p.owner, 'suspend', { role: 'owner', reason: 'vérification' })).status).toBe(200);
    const b = await scene();
    expect(await require('../src/utils/userBlock590').setBlocked('owner', b.p.owner, true, 'Automatique : affiche avec coordonnées')).toMatchObject({ ok: true });
    await new Promise((r) => setTimeout(r, 600));
    expect(await notices(a.c)).toHaveLength(0); expect(await notices(b.c)).toHaveLength(0);
    expect(mockNotify).not.toHaveBeenCalled();
  });

  test('bloquer deux fois de suite ne prévient qu\'une fois', async () => {
    const { p, c } = await scene();
    await act(p.owner, 'block', { role: 'owner', reason: 'une fois' });
    expect(await waitFor(async () => (await notices(c)).length === 1)).toBe(true);
    await act(p.owner, 'block', { role: 'owner', reason: 'deux fois' }); await act(p.owner, 'ban', { role: 'owner', reason: 'trois fois' });
    await new Promise((r) => setTimeout(r, 600));
    expect(await notices(c)).toHaveLength(1);
  });
});

describe('le message de l\'équipe écrit à la main ne change pas', () => {
  test('sans `onlyTo` : les deux personnes ont leur pastille et leur notification, comme avant', async () => {
    const o = await mk('owner'); const s = await mk('sitter'); const c = await conv(o, s);
    const r = await admin1912.postAdminMessage({ conversationId: c, text: 'Bonjour à vous deux', key: 'essai-3012-0001', adminId: String(new mongoose.Types.ObjectId()) });
    expect(r.created).toBe(true);
    const cv = await Conversation.findById(c).lean();
    expect(cv.ownerUnreadCount).toBe(1); expect(cv.sitterUnreadCount).toBe(1);
    expect(told().sort()).toEqual([`owner:${o}:NEW_MESSAGE`, `sitter:${s}:NEW_MESSAGE`].sort());
    const m = await Message.findById(r.id).lean();
    expect(m.metadata).toEqual({ kind: 'admin_message_1912' });
  });
});
