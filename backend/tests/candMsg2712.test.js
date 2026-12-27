// LEO pour SAM (27/12/2026, ordre écrit de Daniel : « Oui, sur le site ») — le dernier message TEXTE du candidat sur sa
// carte : champ `providerMessage` de GET /applications/my, côté PROPRIÉTAIRE seulement (services/candMsg2712.js).
// Vraie base en mémoire, vraies routes (liste des candidatures, envoi et lecture d'un message).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
delete process.env.CAND_MSG_2712;
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('../src/services/notificationSender', () => ({ ...jest.requireActual('../src/services/notificationSender'), sendNotification: jest.fn().mockResolvedValue({}) }));
jest.mock('../src/services/emailService', () => ({ ...jest.requireActual('../src/services/emailService'), sendEmail: jest.fn().mockResolvedValue({}) }));
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const id = () => new mongoose.Types.ObjectId();
const db = () => mongoose.connection.db;
const MIN = 60000;
const T0 = Date.now() - 3 * 86400000; // il y a 3 jours
const at = (min) => new Date(T0 + min * MIN);

// Les personnes. PAUL et INES ont deux profils (gardien + promeneur, même e-mail) ; MAX a aussi un profil gardien.
const O = id(); const O_SITTER = id(); const O2 = id();
const SOPHIE = id(); const KARIM = id(); const LEA = id(); const TOM = id(); const NINA = id();
const PAUL_S = id(); const PAUL_W = id(); const INES_S = id(); const INES_W = id();
const EVA = id(); const LONG = id(); const REFUSE = id(); const HUGO = id(); const ZOE_S = id(); const ZOE_O = id();
const POST = id(); const POST2 = id();
// Les fils.
const C_SOPHIE = id(); const C_KARIM = id(); const C_TOM = id(); const C_NINA = id(); const C_PAUL = id();
const C_INES_DUP = id(); const C_INES = id(); const C_EVA = id(); const C_LONG = id(); const C_REFUSE = id(); const C_HUGO = id(); const C_ZOE = id();
const C_SOPHIE_O2 = id();
const APP = {};

let mongo; let app; let svc;
const tokenOf = (who, role) => jwt.sign({ id: String(who), role }, process.env.JWT_SECRET, { expiresIn: '1h' });
const list = (who, role = 'owner') => request(app).get('/api/v1/applications/my').set('Authorization', `Bearer ${tokenOf(who, role)}`);
const say = (who, role, conv, body) => request(app).post(`/api/v1/conversations/${conv}/messages`).set('Authorization', `Bearer ${tokenOf(who, role)}`).send({ body });
const cardOf = (r, name) => r.body.applications.find((a) => String(a.id) === String(APP[name]));

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = await new Promise((yes, ko) => { const s = require('http').createServer(require('../src/app')).listen(0, '127.0.0.1', () => yes(s)); s.once('error', ko); });
  svc = require('../src/services/candMsg2712');
  const now = new Date();
  const p = (x, name, o = {}) => ({ _id: x, name, email: `${x}@x.test`, status: 'active', verified: true, createdAt: now, ...o });
  await db().collection('owners').insertMany([
    p(O, 'Max D', { appLocale: 'fr', city: 'Paris', email: 'max@x.test' }), p(O2, 'Autre P', { email: 'autre@x.test' }),
    p(ZOE_O, 'Zoe R', { email: 'zoe@x.test' }),
  ]);
  await db().collection('sitters').insertMany([
    p(O_SITTER, 'Max D', { email: 'max@x.test' }),
    p(SOPHIE, 'Sophie L'), p(LEA, 'Lea M'), p(TOM, 'Tom B'), p(NINA, 'Nina K'), p(PAUL_S, 'Paul G', { email: 'paul@x.test' }),
    p(INES_S, 'Ines V', { email: 'ines@x.test' }), p(EVA, 'Eva C'), p(LONG, 'Long T'), p(REFUSE, 'Refuse N'), p(HUGO, 'Hugo F'),
    p(ZOE_S, 'Zoe R', { email: 'zoe@x.test' }),
  ]);
  await db().collection('walkers').insertMany([p(KARIM, 'Karim A'), p(PAUL_W, 'Paul G', { email: 'paul@x.test' }), p(INES_W, 'Ines V', { email: 'ines@x.test' })]);
  await db().collection('posts').insertMany([POST, POST2].map((_id, i) => ({ _id, ownerId: i ? O2 : O, status: 'open', hidden: false, serviceTypes: ['house_sitting'], createdAt: now, updatedAt: now })));

  const cand = (name, who, role, o = {}) => { APP[name] = id(); return { _id: APP[name], ownerId: O, postId: POST, [`${role}Id`]: who, status: 'pending', createdAt: now, updatedAt: now, ...o }; };
  await db().collection('applications').insertMany([
    cand('sophie', SOPHIE, 'sitter'), cand('karim', KARIM, 'walker'), cand('lea', LEA, 'sitter'), cand('tom', TOM, 'sitter'),
    cand('nina', NINA, 'sitter', { status: 'accepted' }), cand('paul', PAUL_W, 'walker'), cand('ines', INES_S, 'sitter'), cand('eva', EVA, 'sitter'),
    cand('long', LONG, 'sitter'), cand('refuse', REFUSE, 'sitter', { status: 'declined' }), cand('hugo', HUGO, 'sitter'), cand('zoe', ZOE_S, 'sitter'),
    { _id: (APP.sophieO2 = id()), ownerId: O2, postId: POST2, sitterId: SOPHIE, status: 'pending', createdAt: now, updatedAt: now },
  ]);

  const conv = (_id, o) => ({ _id, ownerId: O, sitterId: null, walkerId: null, friendChat: false, mergedInto: null, ownerUnreadCount: 0, sitterUnreadCount: 0, ownerLastReadAt: null, clearedFor: [], lastMessageAt: now, createdAt: now, updatedAt: now, ...o });
  await db().collection('conversations').insertMany([
    conv(C_SOPHIE, { sitterId: SOPHIE, ownerUnreadCount: 1 }),
    conv(C_KARIM, { walkerId: KARIM, ownerUnreadCount: 1 }),
    conv(C_TOM, { sitterId: TOM, ownerUnreadCount: 3 }),
    conv(C_NINA, { sitterId: NINA, ownerUnreadCount: 2, ownerLastReadAt: at(30) }),
    conv(C_PAUL, { sitterId: PAUL_S, ownerUnreadCount: 1 }), // fil ouvert quand Paul était gardien ; il candidate en promeneur
    conv(C_INES_DUP, { sitterId: INES_S, mergedInto: C_INES }), // doublon fusionné : ses messages sont dans C_INES
    conv(C_INES, { walkerId: INES_W, ownerUnreadCount: 1 }),
    conv(C_EVA, { sitterId: EVA, ownerUnreadCount: 1, clearedFor: [O] }), // Max a effacé ce fil de sa liste
    conv(C_LONG, { sitterId: LONG, ownerUnreadCount: 1 }),
    conv(C_REFUSE, { sitterId: REFUSE, ownerUnreadCount: 1 }),
    conv(C_HUGO, { sitterId: HUGO, ownerUnreadCount: 1 }),
    conv(C_ZOE, { sitterId: ZOE_S, ownerUnreadCount: 1 }),
    conv(C_SOPHIE_O2, { ownerId: O2, sitterId: SOPHIE, ownerUnreadCount: 1 }),
  ]);

  const msg = (conversationId, senderRole, senderId, body, min, o = {}) => ({ _id: id(), conversationId, senderRole, senderId, body, attachments: [], type: 'text', replyTo: null, deliveredAt: null, readAt: null, deletedAt: null, deletedBy: null, metadata: null, createdAt: at(min), updatedAt: at(min), ...o });
  await db().collection('messages').insertMany([
    // Sophie : un message, Max répond, elle récrit → son DERNIER message, pas encore lu.
    msg(C_SOPHIE, 'sitter', SOPHIE, 'Bonjour, je suis disponible.', 0),
    msg(C_SOPHIE, 'owner', O, 'Merci ! Tu as déjà gardé un chat ?', 5),
    msg(C_SOPHIE, 'sitter', SOPHIE, 'Oui, j’ai gardé deux chats le mois dernier. Je peux passer demain pour rencontrer Rex ?', 10),
    // Karim : il écrit, Max a répondu APRÈS → plus « pas encore lu », même si le fil n'a jamais été ouvert.
    msg(C_KARIM, 'walker', KARIM, 'Je promène dans ton quartier tous les matins.', 0),
    msg(C_KARIM, 'owner', O, 'Parfait, à quelle heure ?', 20),
    // Tom : rien d'écrit par lui en texte — carte de rencontre, téléphone, adresse, photo seule, message supprimé.
    msg(C_TOM, 'sitter', TOM, 'Rencontre gratuite proposée : mar. 29 déc. à 18 h', 0, { metadata: { kind: 'pre_meet_667', meetId: String(id()), status: 'proposed' } }),
    msg(C_TOM, 'sitter', TOM, '', 1, { type: 'phone_share' }),
    msg(C_TOM, 'sitter', TOM, '12 rue des Lilas', 2, { type: 'address_share' }),
    msg(C_TOM, 'sitter', TOM, '', 3, { attachments: [{ url: 'https://res.cloudinary.com/x/a.jpg', publicId: 'a', resourceType: 'image' }] }),
    msg(C_TOM, 'sitter', TOM, 'Ce message a été supprimé par Tom', 4, { deletedAt: at(5), deletedBy: 'sender' }),
    msg(C_TOM, 'sitter', TOM, 'Suivi en direct demandé', 6, { type: 'pawfollow_request', metadata: { status: 'pending' } }),
    msg(C_TOM, 'sitter', TOM, '', 7, { type: 'voice', attachments: [{ url: 'https://res.cloudinary.com/x/v.m4a', publicId: 'v', resourceType: 'audio' }] }),
    // Nina : un texte, lu (fil ouvert après), puis une carte de rencontre et des lignes automatiques.
    msg(C_NINA, 'sitter', NINA, 'Je peux garder Rex chez moi, j’ai un jardin.', 10),
    msg(C_NINA, 'sitter', NINA, 'Rencontre gratuite proposée', 40, { metadata: { kind: 'pre_meet_667', meetId: String(id()), status: 'proposed' } }),
    // Paul : écrit depuis son profil PROMENEUR dans le fil ouvert sous son profil gardien.
    msg(C_PAUL, 'walker', PAUL_W, 'C’est Paul, je candidate aussi pour la promenade.', 15),
    // Ines : le message vit dans le fil gardé (promeneuse), la candidature est sous son profil gardienne.
    msg(C_INES, 'sitter', INES_S, 'Bonjour, Ines ici. Disponible tout le week-end.', 12),
    msg(C_EVA, 'sitter', EVA, 'Tu as effacé ce fil, ce message ne doit plus sortir.', 5),
    msg(C_LONG, 'sitter', LONG, `Début. ${'très long message '.repeat(200)}`.slice(0, 3200), 5),
    msg(C_REFUSE, 'sitter', REFUSE, 'Candidature refusée : pas de message sur une carte qui n’existe plus.', 5),
    // Hugo : il écrit, puis MAX répond depuis son profil GARDIEN (senderRole « sitter », son autre profil).
    msg(C_HUGO, 'sitter', HUGO, 'Hugo : je suis libre samedi.', 5),
    msg(C_HUGO, 'sitter', O_SITTER, 'Max (depuis mon profil gardien) : samedi me va.', 9),
    // Zoé : elle écrit depuis son profil PROPRIÉTAIRE (senderRole « owner », mais ce n'est pas Max).
    msg(C_ZOE, 'owner', ZOE_O, 'Zoé : je t’écris depuis mon autre profil, je peux venir dimanche.', 7),
    msg(C_SOPHIE_O2, 'sitter', SOPHIE, 'Message de Sophie pour un AUTRE propriétaire.', 30),
  ]);

  // Lignes automatiques posées par le VRAI code : retrait d'une proposition, rappel de paiement, message de l'équipe.
  const Conversation = require('../src/models/Conversation');
  await require('../src/services/withdrawn667').onWithdrawn({ _id: id(), ownerId: O, sitterId: TOM, postId: null });
  await require('../src/services/withdrawn667').onWithdrawn({ _id: id(), ownerId: O, sitterId: NINA, postId: null });
  await require('../src/services/payReminder2412').post2412(await Conversation.findById(C_TOM));
  await require('../src/services/payReminder2412').post2412(await Conversation.findById(C_NINA));
  await require('../src/services/adminChatMessage1912').postAdminMessage({ conversationId: String(C_TOM), text: 'Bonjour, tout se passe bien ?', key: 'cle-test-2712-tom' });
  await require('../src/services/adminChatMessage1912').postAdminMessage({ conversationId: String(C_NINA), text: 'Bonjour, tout se passe bien ?', key: 'cle-test-2712-nina' });
}, 180000);
afterAll(async () => { if (app) await new Promise((r) => { app.close(r); app.closeAllConnections(); }); await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => { delete process.env.CAND_MSG_2712; jest.restoreAllMocks(); });

describe('GET /applications/my — propriétaire', () => {
  test('les lignes automatiques existent bien dans les fils de Tom et Nina (sinon le test ne prouverait rien)', async () => {
    for (const c of [C_TOM, C_NINA]) {
      const kinds = (await db().collection('messages').find({ conversationId: c, senderRole: 'system' }).toArray()).map((m) => m.metadata && m.metadata.kind).sort();
      expect(kinds).toEqual(['admin_message_1912', 'pay_reminder_2412', 'proposal_withdrawn_667']);
    }
  });

  test('dernier message texte, date, non lu, fil ; rien quand il n’a rien écrit', async () => {
    const r = await list(O);
    expect(r.status).toBe(200);
    expect(cardOf(r, 'sophie').providerMessage).toEqual({
      text: 'Oui, j’ai gardé deux chats le mois dernier. Je peux passer demain pour rencontrer Rex ?',
      at: at(10).toISOString(), unread: true, conversationId: String(C_SOPHIE),
    });
    // Max a répondu après le message de Karim : ce n'est plus « pas encore lu ».
    expect(cardOf(r, 'karim').providerMessage).toEqual({ text: 'Je promène dans ton quartier tous les matins.', at: at(0).toISOString(), unread: false, conversationId: String(C_KARIM) });
    // Jamais de conversation → la carte ne change pas : le champ n'existe pas.
    expect(cardOf(r, 'lea')).toBeTruthy();
    expect('providerMessage' in cardOf(r, 'lea')).toBe(false);
  });

  test('jamais une ligne automatique, une carte, une photo ou un vocal seuls, un message supprimé', async () => {
    const r = await list(O);
    expect('providerMessage' in cardOf(r, 'tom')).toBe(false);
    // Nina (candidate CHOISIE) : son texte, pas la carte de rencontre ni les lignes de l'équipe ; lu, car le fil a été ouvert après.
    expect(cardOf(r, 'nina').status).toBe('accepted');
    expect(cardOf(r, 'nina').providerMessage).toEqual({ text: 'Je peux garder Rex chez moi, j’ai un jardin.', at: at(10).toISOString(), unread: false, conversationId: String(C_NINA) });
    const all = JSON.stringify(r.body);
    for (const never of ['withdrew', 'a retiré sa proposition', 'Rencontre gratuite', 'paiement se fait', 'HoPetSit :', '12 rue des Lilas', 'supprimé par Tom', 'Suivi en direct']) expect(all).not.toContain(never);
  });

  test('par personne : autre profil du prestataire, fil fusionné, autre profil du propriétaire', async () => {
    const r = await list(O);
    // Paul candidate en promeneur ; le fil est celui de son profil gardien.
    expect(cardOf(r, 'paul').providerMessage).toMatchObject({ text: 'C’est Paul, je candidate aussi pour la promenade.', unread: true, conversationId: String(C_PAUL) });
    // Ines : le doublon fusionné mène au fil gardé, c'est lui qu'on rend pour répondre.
    expect(cardOf(r, 'ines').providerMessage).toMatchObject({ text: 'Bonjour, Ines ici. Disponible tout le week-end.', unread: true, conversationId: String(C_INES) });
    // Hugo : la réponse de Max écrite depuis son profil gardien n'est PAS prise pour un message du candidat, et elle vaut réponse.
    expect(cardOf(r, 'hugo').providerMessage).toMatchObject({ text: 'Hugo : je suis libre samedi.', unread: false, conversationId: String(C_HUGO) });
    // Zoé écrit depuis son profil propriétaire : c'est bien elle, pas Max.
    expect(cardOf(r, 'zoe').providerMessage).toMatchObject({ text: 'Zoé : je t’écris depuis mon autre profil, je peux venir dimanche.', unread: true, conversationId: String(C_ZOE) });
  });

  test('fil effacé par le propriétaire, candidature refusée : rien ; très long message : coupé', async () => {
    const r = await list(O);
    expect('providerMessage' in cardOf(r, 'eva')).toBe(false);
    const refused = r.body.applications.find((a) => String(a.id) === String(APP.refuse));
    if (refused) expect('providerMessage' in refused).toBe(false);
    const long = cardOf(r, 'long').providerMessage;
    expect(long.more).toBe(true);
    expect(long.text.length).toBe(svc.MAX_TEXT + 1);
    expect(long.text.endsWith('…')).toBe(true);
    expect(long.text.startsWith('Début. très long message')).toBe(true);
  });

  test('seulement SES conversations : jamais le message écrit à un autre propriétaire', async () => {
    const mine = await list(O);
    expect(JSON.stringify(mine.body)).not.toContain('AUTRE propriétaire');
    const other = await list(O2);
    const card = other.body.applications.find((a) => String(a.id) === String(APP.sophieO2));
    expect(card.providerMessage).toMatchObject({ text: 'Message de Sophie pour un AUTRE propriétaire.', conversationId: String(C_SOPHIE_O2) });
    expect(JSON.stringify(other.body)).not.toContain('deux chats');
  });

  test('le prestataire ne reçoit jamais le champ sur ses propres candidatures ; la liste sans session non plus', async () => {
    for (const [who, role] of [[SOPHIE, 'sitter'], [KARIM, 'walker'], [PAUL_W, 'walker']]) {
      const r = await list(who, role);
      expect(r.status).toBe(200);
      expect(r.body.applications.length).toBeGreaterThan(0);
      expect(JSON.stringify(r.body)).not.toContain('providerMessage');
    }
    // Appel direct du contrôleur sans utilisateur (ancienne liste par ?ownerId=) : pas de champ.
    const ctl = require('../src/controllers/applicationController');
    const body = await new Promise((resolve) => { ctl.listApplications({ query: { ownerId: String(O) } }, { status() { return this; }, json: resolve }); });
    expect(body.applications.length).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toContain('providerMessage');
  });

  test('coupe-circuit CAND_MSG_2712=off : champ absent, le reste de la réponse est identique', async () => {
    const on = await list(O);
    process.env.CAND_MSG_2712 = 'off';
    const off = await list(O);
    expect(off.status).toBe(200);
    expect(JSON.stringify(off.body)).not.toContain('providerMessage');
    const strip = (b) => b.applications.map(({ providerMessage, ...rest }) => rest); // eslint-disable-line no-unused-vars
    expect(off.body.applications).toEqual(strip(on.body));
    delete process.env.CAND_MSG_2712;
    expect(JSON.stringify((await list(O)).body)).toContain('providerMessage');
  });

  test('lecture groupée : le nombre de requêtes ne dépend pas du nombre de candidats', async () => {
    const Application = require('../src/models/Application');
    const raws = await Application.find({ ownerId: O }).populate('sitterId').populate('walkerId');
    expect(raws.length).toBeGreaterThanOrEqual(12);
    const count = async (rows) => {
      const seen = [];
      mongoose.set('debug', (coll, method) => { seen.push(`${coll}.${method}`); });
      try { await svc.read2712(rows, String(O)); } finally { mongoose.set('debug', false); }
      return seen.filter((x) => /^(conversations|messages)\./.test(x));
    };
    const many = await count(raws);
    const few = await count(raws.filter((a) => [String(APP.sophie), String(APP.karim)].includes(String(a._id))));
    expect(many.filter((x) => x.startsWith('messages.'))).toEqual(['messages.aggregate', 'messages.aggregate']);
    expect(many.filter((x) => x.startsWith('conversations.')).length).toBeLessThanOrEqual(2);
    expect(few.filter((x) => x.startsWith('messages.')).length).toBe(2);
    expect(many.length).toBeLessThanOrEqual(4);
  });

  test('une panne de lecture ne bloque jamais la liste : mêmes candidatures, sans le champ', async () => {
    jest.spyOn(require('../src/models/Message'), 'aggregate').mockImplementation(() => { throw new Error('panne simulée'); });
    const r = await list(O);
    expect(r.status).toBe(200);
    expect(cardOf(r, 'sophie')).toBeTruthy();
    expect(JSON.stringify(r.body)).not.toContain('providerMessage');
  });

  test('lire la liste ne marque rien comme lu', async () => {
    const before = await db().collection('conversations').findOne({ _id: C_SOPHIE });
    await list(O); await list(O);
    const after = await db().collection('conversations').findOne({ _id: C_SOPHIE });
    expect(after.ownerUnreadCount).toBe(before.ownerUnreadCount);
    expect(after.ownerLastReadAt).toBe(null);
    expect(await db().collection('messages').countDocuments({ conversationId: C_SOPHIE, readAt: { $ne: null } })).toBe(0);
  });
});

describe('avec les vraies routes du chat', () => {
  test('un message envoyé par le gardien arrive sur sa carte, tel que le chat le montre (lien et numéro masqués)', async () => {
    const sent = await say(LEA, 'sitter', (await startBy(LEA)), 'Bonjour ! Écris-moi sur https://autre-site.example.com/lea ou au 06 12 34 56 78, je réponds vite.');
    expect(sent.status).toBe(201);
    const r = await list(O);
    const m = cardOf(r, 'lea').providerMessage;
    expect(m).toBeTruthy();
    expect(m.unread).toBe(true);
    expect(m.text).toContain('[MASQUÉ]');
    expect(m.text).not.toContain('autre-site');
    expect(m.text).not.toContain('06 12 34 56 78');
    // Le même texte, au caractère près, que celui que la conversation affiche.
    const chat = await request(app).get(`/api/v1/conversations/${m.conversationId}/messages`).set('Authorization', `Bearer ${tokenOf(O, 'owner')}`);
    expect(chat.status).toBe(200);
    const last = chat.body.messages.filter((x) => x.senderRole === 'sitter').pop();
    expect(m.text).toBe(last.body);
    expect(m.at).toBe(new Date(last.createdAt).toISOString());
    // Max vient d'ouvrir la conversation : le repère « pas encore lu » disparaît.
    expect(cardOf(await list(O), 'lea').providerMessage.unread).toBe(false);
  });

  test('répondre depuis la carte (même route que « Lui parler ») : le message part dans CE fil, le repère disparaît', async () => {
    const before = cardOf(await list(O), 'sophie').providerMessage;
    expect(before.unread).toBe(true);
    const reply = await say(O, 'owner', before.conversationId, 'Oui, demain 18 h chez moi, ça te va ?');
    expect(reply.status).toBe(201);
    const stored = await db().collection('messages').find({ conversationId: C_SOPHIE }).sort({ createdAt: -1 }).limit(1).toArray();
    expect(stored[0].body).toBe('Oui, demain 18 h chez moi, ça te va ?');
    const after = cardOf(await list(O), 'sophie').providerMessage;
    expect(after.text).toBe(before.text); // toujours SON dernier message, pas ma réponse
    expect(after.unread).toBe(false);
    // Elle récrit : son nouveau message remplace l'ancien, de nouveau « pas encore lu ».
    expect((await say(SOPHIE, 'sitter', String(C_SOPHIE), 'Parfait, à demain 18 h !')).status).toBe(201);
    expect(cardOf(await list(O), 'sophie').providerMessage).toMatchObject({ text: 'Parfait, à demain 18 h !', unread: true, conversationId: String(C_SOPHIE) });
  });
});

/** La gardienne ouvre elle-même la conversation (route de l'app), comme quand elle écrit la première. */
async function startBy(sitterId) {
  const r = await request(app).post(`/api/v1/conversations/start-by-sitter?ownerId=${O}`).set('Authorization', `Bearer ${tokenOf(sitterId, 'sitter')}`).send({});
  expect(r.status).toBe(201);
  return String(r.body.conversation.id || r.body.conversation._id);
}
