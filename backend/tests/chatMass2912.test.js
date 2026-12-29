// 29/12/2026 (BOB, ordre écrit de Daniel : « Oui, durcis ») — L'ENVOI EN MASSE D'UN FAUX PROPRIÉTAIRE.
// Cas réel du 28/12, 3e compte « Gabby » : une demande publiée à la seconde de l'inscription (l'app fait « publier
// d'abord »), puis la même phrase à 11 gardiens et promeneurs de trois États en 6 h 30, sans jamais réclamer de numéro.
// Aucune alerte : avoir une demande publiée suffisait pour être « connu ». Désormais « connu » = a PAYÉ une
// réservation, le seuil est de 5 personnes, et les candidats du propriétaire ne comptent pas.
// Textes RÉELS de ses messages (relevés dans l'admin). Vraie base en mémoire, vrai service du chat.
process.env.NODE_ENV = 'test';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: async () => ({ responses: [], successCount: 0, failureCount: 0 }) }) }));
const mockMail = jest.fn(async () => ({}));
jest.mock('../src/services/emailService', () => new Proxy({}, { get: (t, k) => (k === '__esModule' ? false : mockMail) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { riskOf, massPauseAt } = require('../src/utils/chatRisk1912');

jest.setTimeout(120000);
const C = (conversationId, body, solicited) => ({ conversationId, body, ...(solicited === undefined ? {} : { solicited }) });
const env = process.env;
const HELLO = 'Hello,do you have any experience about pet sitting?';
// Dans l'ordre réel : [conversation, texte]
const GABBY = [
  [1, 'Hi,how are you doing'], [1, 'Do you have any experience about pet sitting?'], [2, HELLO],
  [3, 'Hi,how are you doing'], [3, 'Do you have any experience about pet sitting?'], [4, HELLO], [5, HELLO],
  [4, 'I’m out of town and won’t be back till Friday that’s why am looking for someone to take care of my dog maybe 2-3 times visits in 3-4 days'], [4, 'Where are you located?'],
  [6, HELLO], [7, HELLO], [8, HELLO],
  [7, 'I’m out of town and won’t be back till Friday that’s why am looking for someone to take care of my dog maybe 2-3 visits in 3-4 days'], [7, 'Where are you located'],
  [7, 'I live in Pantego'], [7, 'Texas'], [7, 'You can get to my house anytime you want to feed her,you could only give her breakfast and dinner lunch ain’t necessary,you can also take her on a walk'],
  [9, HELLO], [10, HELLO], [11, 'Hello, do you have any experience about pet sitting ?'],
].map(([c, b]) => C(c, b));

beforeEach(() => { delete env.CHAT_MASS_PAUSE_2912; delete env.CHAT_KNOWN_2912; });
afterAll(() => { delete env.CHAT_MASS_PAUSE_2912; delete env.CHAT_KNOWN_2912; });

describe('règle (fonctions pures)', () => {
  test('les vrais messages de « Gabby » : pause dès la 5e personne (avant : à la 10e, et jamais avec une demande publiée)', () => {
    let at = 0; let people = 0;
    for (let i = 1; i <= GABBY.length && !at; i += 1) { if (riskOf(GABBY.slice(0, i), false).pause) { at = i; people = new Set(GABBY.slice(0, i).map((m) => m.conversationId)).size; } }
    expect(people).toBe(5);
    expect(at).toBe(7);
    const r = riskOf(GABBY.slice(0, at), false);
    expect(r.score).toBe(3);
    expect(r.reasons).toEqual(['même texte envoyé à 5 personnes', 'aucune réservation payée']);
    expect(riskOf(GABBY, false).reasons[0]).toBe('même texte envoyé à 11 personnes');
  });

  test('4 personnes : rien ; 5 personnes : pause ; les formules de politesse ne trompent pas le compte', () => {
    const ask = 'Bonjour, êtes-vous disponible du 24 au 27 décembre pour mon chat ?';
    expect(riskOf([1, 2, 3, 4].map((i) => C(i, ask))).pause).toBe(false);
    expect(riskOf([1, 2, 3, 4, 5].map((i) => C(i, ask))).pause).toBe(true);
    expect(riskOf([C(1, `Hello ${ask}`), C(2, ask), C(3, `Bonsoir, ${ask}`), C(4, ask.toUpperCase()), C(5, `Hi ${ask}`)]).pause).toBe(true);
    expect(riskOf([1, 2, 3, 4, 5].map((i) => C(i, `${ask} (${i})`))).pause).toBe(false); // cinq textes différents
    expect(riskOf([1, 2, 3, 4, 5].map((i) => C(i, 'ok merci'))).pause).toBe(false); // trop court pour compter
    expect(riskOf([1, 1, 1, 1, 1, 1].map((i) => C(i, ask))).pause).toBe(false); // six fois à la MÊME personne
  });

  test('ses propres candidats ne comptent pas : la même réponse à 8 candidats est normale', () => {
    const rep = 'Bonjour, merci pour ta candidature ! Es-tu disponible pour une rencontre samedi ?';
    expect(riskOf(Array.from({ length: 8 }, (_, i) => C(i, rep, true))).pause).toBe(false);
    expect(riskOf(Array.from({ length: 8 }, (_, i) => C(i, rep, true))).score).toBe(0);
    // 6 candidats + 4 inconnus : 4 personnes comptées → pas de pause ; 6 candidats + 5 inconnus : pause, « 5 personnes »
    const mix4 = [...Array.from({ length: 6 }, (_, i) => C(i, rep, true)), ...Array.from({ length: 4 }, (_, i) => C(100 + i, rep, false))];
    expect(riskOf(mix4).pause).toBe(false);
    const r = riskOf([...mix4, C(200, rep, false)]);
    expect(r.pause).toBe(true);
    expect(r.reasons[0]).toBe('même texte envoyé à 5 personnes');
    // seule la valeur true épargne : absent, false ou autre chose comptent
    expect(riskOf([1, 2, 3, 4, 5].map((i) => C(i, rep, 'oui'))).pause).toBe(true);
  });

  test('avec un candidat, les AUTRES signaux comptent toujours (numéro en lettres, Telegram)', () => {
    expect(riskOf([C(1, 'Send your number in words', true)]).pause).toBe(true);
    expect(riskOf([C(1, 'Text me on Telegram, what is your number? send your number', true)]).pause).toBe(true);
  });

  test('il a payé une réservation : l’envoi en masse ne compte pas DU TOUT (0 point, aucun motif)', () => {
    const r = riskOf(Array.from({ length: 20 }, (_, i) => C(i, HELLO)), true);
    expect(r).toEqual({ score: 0, pause: false, reasons: [] });
    // et avec un autre signal, l'envoi en masse n'ajoute rien à sa note : 2 (autre messagerie) − 2 (a payé) = 0
    expect(riskOf([...Array.from({ length: 20 }, (_, i) => C(i, HELLO)), C(1, 'Are you on Telegram?')], true).score).toBe(0);
  });

  test.each([['10', 10], ['7', 7], ['3', 3], ['2', 5], ['0', 5], ['abc', 5], ['', 5], [undefined, 5]])('réglage CHAT_MASS_PAUSE_2912=%p → pause à %p personnes', (v, at) => {
    if (v === undefined) delete env.CHAT_MASS_PAUSE_2912; else env.CHAT_MASS_PAUSE_2912 = v;
    expect(massPauseAt()).toBe(at);
    expect(riskOf(Array.from({ length: at - 1 }, (_, i) => C(i, HELLO))).pause).toBe(false);
    expect(riskOf(Array.from({ length: at }, (_, i) => C(i, HELLO))).pause).toBe(true);
  });

  test('CHAT_MASS_PAUSE_2912=10 : exactement l’ancien barème (3 → 1 point, 5 → 2, 10 → 3)', () => {
    env.CHAT_MASS_PAUSE_2912 = '10';
    const k = (nb) => riskOf(Array.from({ length: nb }, (_, i) => C(i, HELLO))).score;
    expect([2, 3, 4, 5, 9, 10, 11].map(k)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
});

describe('dans le chat (vraie base)', () => {
  let mongo; let db; let svc; let send; const oid = () => new mongoose.Types.ObjectId(); const id = {}; const conv = {};
  const SITTERS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
  const OWNERS = ['gab', 'cand', 'paye', 'impaye', 'recu', 'tel', 'adr', 'rdv', 'eff', 'direct', 'direct2'];
  beforeAll(async () => {
    env.CHAT_PAUSE_MAIL_IN_TEST = '1';
    mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db;
    for (const m of ['Owner', 'Sitter', 'Walker', 'Message', 'Conversation', 'ChatPause1912', 'Post', 'Application', 'Booking']) await require(`../src/models/${m}`).init(); // eslint-disable-line no-await-in-loop
    svc = require('../src/services/chatPause1912'); send = require('../src/services/conversationService').sendMessage;
    for (const o of OWNERS) { id[o] = oid(); await db.collection('owners').insertOne({ _id: id[o], name: o, email: `${o}@x.io`, status: 'active', appLocale: 'en' }); } // eslint-disable-line no-await-in-loop
    for (const s of SITTERS) { id[s] = oid(); await db.collection('sitters').insertOne({ _id: id[s], name: s, email: `${s}@x.io`, status: 'active' }); } // eslint-disable-line no-await-in-loop
    id.w1 = oid(); await db.collection('walkers').insertOne({ _id: id.w1, name: 'w1', email: 'w1@x.io', status: 'active' });
    for (const o of OWNERS) {
      for (const s of SITTERS) { conv[o + s] = oid(); await db.collection('conversations').insertOne({ _id: conv[o + s], ownerId: id[o], sitterId: id[s], ownerUnreadCount: 0, sitterUnreadCount: 0 }); } // eslint-disable-line no-await-in-loop
      conv[`${o}w1`] = oid(); await db.collection('conversations').insertOne({ _id: conv[`${o}w1`], ownerId: id[o], walkerId: id.w1, ownerUnreadCount: 0, walkerUnreadCount: 0 }); // eslint-disable-line no-await-in-loop
    }
    // Tous ont une demande publiée (c'est le cas de presque tout nouveau propriétaire depuis « publier d'abord »).
    await db.collection('posts').insertMany(OWNERS.map((o) => ({ _id: oid(), ownerId: id[o], postType: 'request', body: 'visites pour mon chien', createdAt: new Date() })));
    // « cand » : six gardiens et le promeneur ont candidaté chez lui. « recu » : UNE candidature reçue (de s1).
    await db.collection('applications').insertMany([...['s1', 's2', 's3', 's4', 's5', 's6'].map((s) => ({ _id: oid(), ownerId: id.cand, sitterId: id[s], status: 'pending' })),
      { _id: oid(), ownerId: id.cand, walkerId: id.w1, status: 'pending' }, { _id: oid(), ownerId: id.recu, sitterId: id.s1, status: 'pending' },
      { _id: oid(), ownerId: id.gab === undefined ? oid() : oid(), sitterId: id.s2, status: 'pending' }]); // candidature de s2 chez un AUTRE propriétaire
    await db.collection('bookings').insertMany([{ _id: oid(), ownerId: id.paye, sitterId: id.s1, paymentStatus: 'paid', status: 'paid' }, { _id: oid(), ownerId: id.impaye, sitterId: id.s1, paymentStatus: 'pending', status: 'agreed' }]);
  });
  afterAll(async () => { delete env.CHAT_PAUSE_MAIL_IN_TEST; await mongoose.disconnect(); await mongo.stop(); });
  beforeEach(() => { env.CHAT_PAUSE_1912 = 'on'; mockMail.mockClear(); });
  const say = (o, s, body, role = 'owner') => send({ conversationId: String(conv[o + s]), senderRole: role, senderId: String(id[role === 'owner' ? o : s]), body, notify: false });
  const n = (o) => db.collection('messages').countDocuments({ senderId: id[o] });
  // La collection réelle s'appelle « chatpause1912 » (mongoose ne met pas de « s » après un chiffre) : on la demande au modèle.
  const pauses = () => require('../src/models/ChatPause1912').collection;
  const settle = () => new Promise((r) => setTimeout(r, 1500)); // le contrôle « après l'envoi » tourne en arrière-plan

  test('« connu » = a payé : ni une demande publiée, ni une candidature reçue, ni une réservation impayée ne suffisent', async () => {
    const known = await svc.knownOwners(OWNERS.map((o) => String(id[o])));
    expect([...known]).toEqual([String(id.paye)]);
    env.CHAT_KNOWN_2912 = 'off'; // retour arrière : l'ancienne lecture (demande, candidature ou réservation)
    expect((await svc.knownOwners(OWNERS.map((o) => String(id[o])))).size).toBe(OWNERS.length);
    expect((await svc.knownOwners([])).size).toBe(0);
  });

  test('conversations « sollicitées » : seulement avec ceux qui ont candidaté chez CE propriétaire (gardien ou promeneur)', async () => {
    const sol = await svc.solicitedConversations([String(id.cand), String(id.recu), String(id.gab)]);
    const want = [...['s1', 's2', 's3', 's4', 's5', 's6', 'w1'].map((s) => String(conv[`cand${s}`])), String(conv.recus1)].sort();
    expect([...sol].sort()).toEqual(want);
    expect((await svc.solicitedConversations([])).size).toBe(0);
  });

  test('« gab » (une demande publiée, comme le vrai) : la même phrase à 5 gardiens → pause, la 6e personne ne reçoit rien, Daniel est prévenu', async () => {
    for (const s of ['s1', 's2', 's3', 's4']) await say('gab', s, HELLO); // eslint-disable-line no-await-in-loop
    await settle();
    expect(await pauses().countDocuments({ senderId: id.gab })).toBe(0);
    expect(mockMail).not.toHaveBeenCalled();
    await say('gab', 's5', HELLO); // la 5e part encore (le contrôle de l'envoi en masse passe après l'enregistrement)…
    await settle();
    const row = await pauses().findOne({ senderId: id.gab });
    expect(row.state).toBe('pause');
    expect(row.reasons).toEqual(['même texte envoyé à 5 personnes', 'aucune réservation payée']);
    expect(mockMail).toHaveBeenCalledTimes(1);
    expect(String(mockMail.mock.calls[0][2])).toContain('même texte envoyé à 5 personnes');
    await svc.refresh();
    await expect(say('gab', 's6', HELLO)).rejects.toMatchObject({ status: 403, code: 'CHAT_PAUSED_1912', message: svc.TEXTS.en }); // …la 6e non
    await expect(say('gab', 'w1', 'Hi')).rejects.toMatchObject({ code: 'CHAT_PAUSED_1912' });
    expect(await n('gab')).toBe(5);
    expect((await db.collection('owners').findOne({ _id: id.gab })).status).toBe('active'); // le compte n'est pas bloqué
    await say('gab', 's1', 'Yes I have experience', 'sitter'); // le gardien, lui, peut toujours écrire
  });

  test('« cand » répond la même phrase à ses 7 candidats : rien ; puis à UN inconnu : toujours rien', async () => {
    const rep = 'Hello, thank you for applying! Are you free for a quick meeting on Saturday?';
    for (const s of ['s1', 's2', 's3', 's4', 's5', 's6', 'w1']) await say('cand', s, rep); // eslint-disable-line no-await-in-loop
    await say('cand', 's7', rep);
    await settle();
    expect(await n('cand')).toBe(8);
    expect(await pauses().countDocuments({ senderId: id.cand })).toBe(0);
    expect(mockMail).not.toHaveBeenCalled();
  });

  test('« paye » a payé une réservation : la même phrase à 8 gardiens, rien', async () => {
    for (const s of SITTERS) await say('paye', s, HELLO); // eslint-disable-line no-await-in-loop
    await settle();
    expect(await n('paye')).toBe(8);
    expect(await pauses().countDocuments({ senderId: id.paye })).toBe(0);
  });

  test('« impaye » (réservation jamais payée) et « recu » (une candidature reçue) : la 5e personne déclenche la pause', async () => {
    for (const o of ['impaye', 'recu']) {
      // « recu » : s1 a candidaté chez lui, il ne compte pas → il faut 5 AUTRES personnes
      const list = o === 'recu' ? ['s1', 's2', 's3', 's4', 's5'] : ['s1', 's2', 's3', 's4'];
      for (const s of list) await say(o, s, HELLO); // eslint-disable-line no-await-in-loop
      await settle();
      expect(await pauses().countDocuments({ senderId: id[o] })).toBe(0); // eslint-disable-line no-await-in-loop
      await say(o, o === 'recu' ? 's6' : 's5', HELLO); // eslint-disable-line no-await-in-loop
      await settle();
      expect(await pauses().countDocuments({ senderId: id[o], state: 'pause' })).toBe(1); // eslint-disable-line no-await-in-loop
    }
  });

  // Contrôle de ZOE (29/12) : la pause en direct lisait aussi les CARTES de l'app et les messages effacés, alors que le
  // rejeu et la liste de l'admin les écartaient. Un vrai propriétaire qui partageait son numéro à 5 gardiens avant de
  // payer était mis en pause au message tapé suivant.
  const card = (o, s, body, extra) => db.collection('messages').insertOne({ _id: oid(), conversationId: conv[o + s], senderRole: 'owner', senderId: id[o], body, type: 'text', createdAt: new Date(), updatedAt: new Date(), ...extra });
  test.each([
    ['tel', 'son numéro partagé par le bouton de l’app (5 fois)', '+1 (214) 555-0123', { type: 'phone_share', metadata: { phone: '+1 (214) 555-0123' } }],
    ['adr', 'son adresse partagée par le bouton de l’app (5 fois)', '12 rue des Lilas, 75011 Paris', { type: 'address_share', metadata: { address: '12 rue des Lilas' } }],
    ['rdv', 'la même carte de rencontre gratuite proposée à 5 gardiens', 'Proposition de rencontre gratuite : samedi 3 janvier à 10:00, chez moi.', { metadata: { kind: 'pre_meet' } }],
    ['eff', 'cinq messages identiques qu’il a lui-même effacés', HELLO, { deletedAt: new Date() }],
  ])('« %s » — %s, puis un message tapé : PAS de pause', async (o, nom, body, extra) => {
    for (const s of ['s1', 's2', 's3', 's4', 's5']) await card(o, s, body, extra); // eslint-disable-line no-await-in-loop
    await say(o, 's6', 'Merci beaucoup pour ta réponse, à très vite !');
    await settle();
    expect(await pauses().countDocuments({ senderId: id[o] })).toBe(0);
    expect(await svc.evaluate({ senderId: String(id[o]), conversationId: conv[`${o}s6`], body: 'Merci beaucoup pour ta réponse, à très vite !', stored: true })).toBe(false);
    expect(mockMail).not.toHaveBeenCalled();
  });

  test('ce filtre est le même partout : pause en direct, rejeu et liste de l’admin lisent « ce qu’il a tapé lui-même »', () => {
    expect(svc.TYPED_2912).toEqual({ senderRole: 'owner', deletedAt: null, type: { $in: ['text', null] }, body: { $nin: ['', null] }, 'metadata.kind': { $in: [null, ''] } });
  });

  test('rejeu sur le passé (lecture seule) : il nomme les trois mis en pause, pas les deux autres', async () => {
    const before = await pauses().countDocuments();
    const r = await svc.replay(30);
    expect(r.items.map((x) => x.name).sort()).toEqual(['gab', 'impaye', 'recu']);
    expect(r.items.find((x) => x.name === 'gab')).toMatchObject({ known: false, score: 3, messageNo: 5 });
    expect(await pauses().countDocuments()).toBe(before);
  });

  test('liste « Messages suspects » de l’admin : même lecture — les inconnus contactés en masse y sont, ses candidats n’y comptent pas', async () => {
    const { massGroups2912 } = require('../src/routes/adminSuspectMessages1711');
    const Message = require('../src/models/Message');
    // « direct » : la même phrase à 5 gardiens qui n'ont rien proposé (écrite en base, sans passer par le chat : pas de pause)
    for (const s of ['s1', 's2', 's3', 's4', 's5']) await card('direct', s, HELLO, {}); // eslint-disable-line no-await-in-loop
    // « direct2 » : la même phrase à 6 gardiens qui ONT candidaté chez lui
    await db.collection('applications').insertMany(['s1', 's2', 's3', 's4', 's5', 's6'].map((s) => ({ _id: oid(), ownerId: id.direct2, sitterId: id[s], status: 'pending' })));
    for (const s of ['s1', 's2', 's3', 's4', 's5', 's6']) await card('direct2', s, HELLO, {}); // eslint-disable-line no-await-in-loop
    const groups = await massGroups2912(Message, new Date(Date.now() - 864e5));
    const who = groups.map((g) => g.senderId);
    expect(who).toContain(String(id.direct));
    expect(who).not.toContain(String(id.direct2)); // ses candidats ne comptent pas
    expect(who).not.toContain(String(id.cand));
    expect(who).not.toContain(String(id.paye)); // a payé
    for (const o of ['tel', 'adr', 'rdv', 'eff']) expect(who).not.toContain(String(id[o])); // cartes et messages effacés
    const g = groups.find((y) => y.senderId === String(id.direct));
    expect(g.reason).toBe('même message envoyé à 5 gardiens ou promeneurs qui ne lui avaient rien proposé');
  });

  test('CHAT_KNOWN_2912=off : le rejeu redevient muet (tous ont une demande publiée) — c’est le défaut d’avant', async () => {
    env.CHAT_KNOWN_2912 = 'off';
    expect((await svc.replay(30)).items).toEqual([]);
  });
});
