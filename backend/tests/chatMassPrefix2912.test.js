// 29/12/2026 (BOB, ordre écrit de Daniel : « fais-le de suite ») — deux échappatoires de l'anti-spam du chat, relevées
// par le contrôle de ZOE le matin même :
//   1. un prénom glissé en tête (« Hello Sarah, do you have… ») suffisait à échapper au « même texte » ;
//   2. une réservation payée 1 € puis annulée rendait « connu » pour toujours (donc plus jamais surveillé).
// Fonctions pures pour la règle, vraie base en mémoire pour « connu ».
process.env.NODE_ENV = 'test';
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: async () => ({ responses: [], successCount: 0, failureCount: 0 }) }) }));
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { riskOf, massKeys } = require('../src/utils/chatRisk1912');

jest.setTimeout(120000);
const env = process.env;
const C = (conversationId, body, solicited) => ({ conversationId, body, ...(solicited === undefined ? {} : { solicited }) });
const NAMES = ['Sarah', 'Victoria', 'Serena', 'Paul', 'Mary Ann', 'Léa', 'John', 'Inès', 'Tom', 'Ana', 'Nora', 'Max'];
const ASK = 'do you have any experience about pet sitting?';
const withName = (i) => `Hello ${NAMES[i]}, ${ASK}`;
const reason = (r) => r.reasons.find((x) => x.startsWith('même texte')) || '';

beforeEach(() => { delete env.CHAT_MASS_PREFIX_2912; delete env.CHAT_MASS_PAUSE_2912; delete env.CHAT_KNOWN_2912; delete env.CHAT_KNOWN_ALIVE_2912; });
afterAll(() => { delete env.CHAT_MASS_PREFIX_2912; delete env.CHAT_KNOWN_ALIVE_2912; });

describe('« même texte » : un prénom en tête ne suffit plus', () => {
  test('la même phrase, un prénom différent pour chacun : 3 personnes = signalé, 5 personnes = pause', () => {
    const msgs = [0, 1, 2, 3, 5].map((i, k) => C(k + 1, withName(i)));
    expect(reason(riskOf(msgs.slice(0, 2), false))).toBe('');
    expect(riskOf(msgs.slice(0, 3), false)).toMatchObject({ score: 1, pause: false });
    expect(reason(riskOf(msgs.slice(0, 3), false))).toBe('même texte envoyé à 3 personnes');
    const r = riskOf(msgs, false);
    expect(r).toMatchObject({ score: 3, pause: true });
    expect(reason(r)).toBe('même texte envoyé à 5 personnes');
  });

  test('avant la retouche (CHAT_MASS_PREFIX_2912=off), ces 5 messages n\'étaient pas « le même texte »', () => {
    env.CHAT_MASS_PREFIX_2912 = 'off';
    const r = riskOf([0, 1, 2, 3, 5].map((i, k) => C(k + 1, withName(i))), false);
    expect(r).toMatchObject({ score: 0, pause: false, reasons: [] });
  });

  test('la version avec prénom rejoint la version sans prénom, et un prénom en deux mots aussi', () => {
    const msgs = [C(1, `Hello, ${ASK}`), C(2, withName(0)), C(3, `Hi ${ASK}`), C(4, withName(4)), C(5, withName(1))];
    expect(reason(riskOf(msgs, false))).toBe('même texte envoyé à 5 personnes');
    expect(riskOf(msgs, false).pause).toBe(true);
  });

  test('en français aussi', () => {
    const fr = (n) => `Bonjour ${n}, je cherche quelqu'un pour garder mon chat ce week-end, êtes-vous disponible ?`;
    const r = riskOf(['Marie', 'Paul', 'Léa', 'Inès', 'Tom'].map((n, k) => C(k + 1, fr(n))), false);
    expect(r.pause).toBe(true);
    expect(reason(r)).toBe('même texte envoyé à 5 personnes');
  });

  test('plusieurs messages à la MÊME personne ne comptent qu\'une personne', () => {
    const msgs = [C(1, withName(0)), C(1, withName(1)), C(1, `Hello, ${ASK}`), C(2, withName(2))];
    expect(reason(riskOf(msgs, false))).toBe(''); // 2 personnes seulement
  });

  test('ses propres candidats ne comptent toujours pas : la même phrase à 12 candidats, avec ou sans prénom, ne déclenche rien', () => {
    const r = riskOf(NAMES.map((_, i) => C(i + 1, withName(i), true)), false);
    expect(r).toMatchObject({ score: 0, pause: false, reasons: [] });
  });

  test('un vrai client (« connu ») n\'est pas concerné', () => {
    const r = riskOf([0, 1, 2, 3, 5, 6].map((i, k) => C(k + 1, withName(i))), true);
    expect(r).toMatchObject({ score: 0, pause: false });
  });

  test('pas de faux rapprochement : cinq messages vraiment différents à cinq personnes', () => {
    const msgs = [
      C(1, 'Bonjour Paul, votre profil m\'intéresse, êtes-vous libre samedi matin pour une promenade ?'),
      C(2, 'Bonjour Léa, j\'ai vu votre annonce, pouvez-vous garder Rex dimanche chez vous ?'),
      C(3, 'Bonsoir Inès, combien demandez-vous pour deux visites par jour pendant une semaine ?'),
      C(4, 'Salut Tom, tu connais le parc Monceau ? Mon chien adore y courir le matin.'),
      C(5, 'Bonjour Marie, avez-vous déjà gardé un chat diabétique qui a besoin d\'une piqûre ?'),
    ];
    expect(riskOf(msgs, false)).toMatchObject({ score: 0, pause: false, reasons: [] });
  });

  test('un court bonjour avec prénom ne se compare pas sans son début (« how are you » est trop court)', () => {
    const msgs = ['Sarah', 'Paul', 'Tom', 'Ana', 'Max'].map((n, k) => C(k + 1, `Hi ${n}, how are you`));
    expect(riskOf(msgs, false)).toMatchObject({ score: 0, pause: false });
    // … mais le même bonjour SANS prénom reste « le même texte », comme avant
    expect(reason(riskOf([1, 2, 3].map((k) => C(k, 'Hi, how are you doing')), false))).toBe('même texte envoyé à 3 personnes');
  });

  test('massKeys : rien pour un texte trop court, le texte seul pour un texte moyen, trois clés pour une vraie phrase', () => {
    expect(massKeys('ok merci')).toEqual([]);
    expect(massKeys('Hi, how are you doing')).toEqual(['how are you doing']);
    expect(massKeys(withName(0))).toEqual([
      'sarah do you have any experience about pet sitting',
      'do you have any experience about pet sitting',
      'you have any experience about pet sitting',
    ]);
    env.CHAT_MASS_PREFIX_2912 = 'off';
    expect(massKeys(withName(0))).toEqual(['sarah do you have any experience about pet sitting']);
  });

  test('les deux seuils du « reste », un par un (remarque de ZOE) : 4 mots ET 20 caractères', () => {
    // reste de 4 mots mais 17 caractères : pas de clé sans le 1er mot
    expect(massKeys('Sarah how are you doing')).toEqual(['sarah how are you doing']);
    // reste de 3 mots mais 44 caractères : pas de clé non plus
    expect(massKeys('Sarah disponibilités exceptionnelles prochainement')).toEqual(['sarah disponibilites exceptionnelles prochainement']);
    // reste de 4 mots et 20 caractères tout juste : une clé
    expect(massKeys('Sarah abcde fghij klmno pq')).toEqual(['sarah abcde fghij klmno pq', 'abcde fghij klmno pq']);
  });
});

describe('« connu » : une réservation payée qui n\'a été ni annulée ni remboursée (vraie base)', () => {
  let mongo; let db; let svc; const oid = () => new mongoose.Types.ObjectId(); const id = {};
  const OWNERS = ['enCours', 'terminee', 'annulee', 'remboursee', 'payeePuisRemboursee', 'payeeEchec', 'refusee', 'impayee', 'deux', 'aucune'];
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } }); await mongoose.connect(mongo.getUri()); db = mongoose.connection.db;
    svc = require('../src/services/chatPause1912');
    for (const o of OWNERS) id[o] = oid();
    const s = oid();
    const b = (o, paymentStatus, status) => ({ _id: oid(), ownerId: id[o], sitterId: s, paymentStatus, status });
    await db.collection('bookings').insertMany([
      b('enCours', 'paid', 'paid'), b('terminee', 'paid', 'completed'),
      b('annulee', 'paid', 'cancelled'), // payée 1 € puis annulée sans remboursement écrit : le cas relevé par ZOE
      b('remboursee', 'refunded', 'refunded'), b('refusee', 'paid', 'rejected'), b('impayee', 'pending', 'agreed'),
      // paiement encore écrit « payé » mais réservation remboursée ou en échec : c'est l'ÉTAT qui les écarte (remarque de ZOE)
      b('payeePuisRemboursee', 'paid', 'refunded'), b('payeeEchec', 'paid', 'payment_failed'),
      b('deux', 'paid', 'cancelled'), b('deux', 'paid', 'paid'), // une annulée ET une vraie : connu
    ]);
  });
  afterAll(async () => { await mongoose.disconnect(); await mongo.stop(); });
  const known = async () => { const k = await svc.knownOwners(OWNERS.map((o) => String(id[o]))); return OWNERS.filter((o) => k.has(String(id[o]))); };

  test('connu : payée en cours, payée terminée, ou au moins une réservation payée vivante ; pas connu : annulée, remboursée, refusée, impayée', async () => {
    expect(await known()).toEqual(['enCours', 'terminee', 'deux']);
  });
  test('lecture du matin (CHAT_KNOWN_ALIVE_2912=off) : toute réservation payée suffisait, même annulée', async () => {
    env.CHAT_KNOWN_ALIVE_2912 = 'off';
    expect(await known()).toEqual(['enCours', 'terminee', 'annulee', 'payeePuisRemboursee', 'payeeEchec', 'refusee', 'deux']);
  });
});
