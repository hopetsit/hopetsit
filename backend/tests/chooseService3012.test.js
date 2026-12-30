// 30/12/2026 (BOB, ordre écrit de Daniel : « Oui, ferme-la ») — POST /auth/choose-service ne rend plus la fiche d'un
// inscrit à qui connaît son adresse e-mail, et ne laisse plus remplacer ses services.
// Faille trouvée par ZOE le 30/12 : la route n'exigeait aucune session ; avec une adresse e-mail seule, la réponse
// rendait la fiche (téléphone, adresse, titulaire du compte bancaire, jetons de push…) et la liste des services était
// remplacée ; un 404 disait si l'adresse avait un compte. Vraie application, vraie route, Mongo en mémoire.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.setTimeout(30000);

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo; let app; let M; let rule; let seq = 0;
const DAY = 86400000;
const ip = () => { seq += 1; return `203.0.113.${(seq % 250) + 1}`; }; // une adresse par appel : la limite de /auth est par adresse
const tok = (id, role, over = {}) => `Bearer ${jwt.sign({ id: String(id), role, iatMs: Date.now(), ...over }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const call = (email, body, auth) => { const r = request(app).post(`/api/v1/auth/choose-service?email=${encodeURIComponent(email)}`).set('X-Forwarded-For', ip()); if (auth) r.set('Authorization', auth); return r.send(body); };
/** Un compte avec de quoi fuir : téléphone, adresse, titulaire de compte, jeton de push. */
const mk = async (role, over = {}) => {
  seq += 1; const email = `svc3012-${seq}@example.test`;
  const doc = await M[role].create({
    name: `Personne ${seq}`, email, password: 'x'.repeat(12), status: 'active', phone: '+33612345678', address: '12 rue du Test', postalCode: '75011',
    ibanHolder: 'Titulaire Secret', fcmTokens: ['tok-secret'], service: [], ...over,
  });
  return { id: String(doc._id), email, role };
};
const old = (role, over = {}) => mk(role, { service: ['Pet Sitting', 'House Sitting'], ...over }).then(async (p) => { await M[p.role].collection.updateOne({ _id: new mongoose.Types.ObjectId(p.id) }, { $set: { createdAt: new Date(Date.now() - 10 * DAY) } }); return p; });
const services = async (p) => (await M[p.role].findById(p.id).lean()).service;
const SECRETS = ['+33612345678', '12 rue du Test', '75011', 'Titulaire Secret', 'tok-secret'];
const leaks = (body) => SECRETS.filter((s) => JSON.stringify(body).includes(s));

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  M = { owner: require('../src/models/Owner'), sitter: require('../src/models/Sitter'), walker: require('../src/models/Walker') };
  rule = require('../src/utils/chooseService3012');
}, 120000);
afterAll(async () => { delete process.env.CHOOSE_SERVICE_3012; await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(() => { delete process.env.CHOOSE_SERVICE_3012; });

describe('sans connexion : la faille est fermée', () => {
  test('compte existant, adresse e-mail seule : 401, rien de la fiche dans la réponse, ses services ne changent pas', async () => {
    const p = await old('sitter');
    const r = await call(p.email, { service: ['Dog Walking'], role: 'sitter' });
    expect(r.status).toBe(401);
    expect(r.body).toEqual({ error: 'Sign in to change your services.', code: 'SESSION_REQUIRED' });
    expect(leaks(r.body)).toEqual([]);
    expect(await services(p)).toEqual(['Pet Sitting', 'House Sitting']);
  });

  test('on ne sait plus qui a un compte : adresse inconnue et adresse connue reçoivent exactement la même réponse', async () => {
    const p = await old('owner');
    const connu = await call(p.email, { service: ['Pet Sitting'] });
    const inconnu = await call('personne-nulle-part@example.test', { service: ['Pet Sitting'] });
    expect(inconnu.status).toBe(401); expect(connu.status).toBe(401);
    expect(inconnu.body).toEqual(connu.body);
    // et une saisie fausse est refusée de la même façon, que l'adresse existe ou non
    const a = await call(p.email, { service: ['Massage'] }); const b = await call('personne-nulle-part@example.test', { service: ['Massage'] });
    expect(a.status).toBe(400); expect(b.status).toBe(400); expect(a.body).toEqual(b.body);
  });

  test('inscription en cours (compte créé à l\'instant, aucun service) : le choix est enregistré, mais la réponse ne rend AUCUNE fiche', async () => {
    const p = await mk('sitter');
    const r = await call(p.email, { service: ['Pet Sitting', 'Day Care'], role: 'sitter' });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ message: 'Service updated successfully.', role: 'sitter' });
    expect(leaks(r.body)).toEqual([]);
    expect(await services(p)).toEqual(['Pet Sitting', 'Day Care']);
    // une seconde fois, sans connexion : refusé (il a maintenant des services)
    const again = await call(p.email, { service: ['Dog Walking'], role: 'sitter' });
    expect(again.status).toBe(401);
    expect(await services(p)).toEqual(['Pet Sitting', 'Day Care']);
  });

  test('pas une inscription en cours : compte de plus de 24 h sans service, compte bloqué ou suspendu créé à l\'instant → 401', async () => {
    const vieux = await mk('sitter'); await M.sitter.collection.updateOne({ _id: new mongoose.Types.ObjectId(vieux.id) }, { $set: { createdAt: new Date(Date.now() - 2 * DAY) } });
    const banni = await mk('sitter', { status: 'banned' }); const suspendu = await mk('owner', { status: 'suspended' });
    for (const p of [vieux, banni, suspendu]) {
      const r = await call(p.email, { service: ['Pet Sitting'], role: p.role }); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(401); expect(r.body.code).toBe('SESSION_REQUIRED');
      expect(await services(p)).toEqual([]); // eslint-disable-line no-await-in-loop
    }
  });

  test('un jeton faux, expiré, d\'un compte effacé, bloqué, ou dont l\'accès a été annulé ne vaut pas une connexion', async () => {
    const cible = await old('sitter');
    const banni = await old('sitter', { status: 'banned' });
    const coupe = await old('sitter', { sessionsValidAfter: new Date(Date.now() + 60000) });
    const faux = `Bearer ${jwt.sign({ id: cible.id, role: 'sitter' }, 'autre_secret_'.padEnd(64, 'y'), { expiresIn: '1h' })}`;
    const expire = `Bearer ${jwt.sign({ id: cible.id, role: 'sitter' }, process.env.JWT_SECRET, { expiresIn: -10 })}`;
    const efface = tok(new mongoose.Types.ObjectId(), 'sitter');
    for (const [p, auth] of [[cible, faux], [cible, expire], [cible, efface], [banni, tok(banni.id, 'sitter')], [coupe, tok(coupe.id, 'sitter', { iatMs: Date.now() - 5000 })], [cible, 'Bearer n-importe-quoi']]) {
      const r = await call(p.email, { service: ['Dog Walking'], role: 'sitter' }, auth); // eslint-disable-line no-await-in-loop
      expect(r.status).toBe(401); expect(leaks(r.body)).toEqual([]);
      expect(await services(p)).toEqual(['Pet Sitting', 'House Sitting']); // eslint-disable-line no-await-in-loop
    }
  });
});

describe('avec une connexion valide : rien ne change pour l\'app', () => {
  test('la personne connectée change SES services et reçoit sa propre fiche, comme avant', async () => {
    const p = await old('sitter');
    const r = await call(p.email, { service: ['Dog Walking', 'Pet Sitting'], role: 'sitter' }, tok(p.id, 'sitter'));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ message: 'Service updated successfully.', role: 'sitter' });
    expect(r.body.user).toBeTruthy();
    expect(String(r.body.user.id || r.body.user._id)).toBe(p.id);
    expect(await services(p)).toEqual(['Dog Walking', 'Pet Sitting']);
  });

  test('connecté, mais avec l\'adresse d\'un AUTRE : on n\'agit que sur le compte connecté, l\'autre n\'est ni lu ni modifié', async () => {
    const moi = await old('sitter', { phone: '+33700000001', address: '1 rue à moi', postalCode: '69001', ibanHolder: 'Moi Même', fcmTokens: ['tok-moi'] });
    const victime = await old('sitter');
    const r = await call(victime.email, { service: ['Long Stay'], role: 'sitter' }, tok(moi.id, 'sitter'));
    expect(r.status).toBe(200);
    expect(String(r.body.user.id || r.body.user._id)).toBe(moi.id);
    expect(leaks(r.body)).toEqual([]); // rien de la victime
    expect(await services(victime)).toEqual(['Pet Sitting', 'House Sitting']);
    expect(await services(moi)).toEqual(['Long Stay']);
  });

  test('le rôle du jeton fait foi : une personne propriétaire + gardienne connectée en gardienne ne touche pas son profil propriétaire', async () => {
    seq += 1; const email = `double-svc3012-${seq}@example.test`;
    const o = String((await M.owner.create({ name: 'Double', email, password: 'x'.repeat(12), service: ['Pet Sitting'] }))._id);
    const s = String((await M.sitter.create({ name: 'Double', email, password: 'x'.repeat(12), service: ['Pet Sitting'] }))._id);
    const r = await call(email, { service: ['Day Care'], role: 'owner' }, tok(s, 'sitter'));
    expect(r.status).toBe(200); expect(r.body.role).toBe('sitter');
    expect((await M.sitter.findById(s).lean()).service).toEqual(['Day Care']);
    expect((await M.owner.findById(o).lean()).service).toEqual(['Pet Sitting']);
  });
});

describe('saisies fausses, coupe-circuit, fonctions', () => {
  test('adresse absente, aucun service, service inconnu : 400 comme avant', async () => {
    const p = await mk('sitter');
    expect((await request(app).post('/api/v1/auth/choose-service').set('X-Forwarded-For', ip()).send({ service: ['Pet Sitting'] })).status).toBe(400);
    expect((await call(p.email, {})).status).toBe(400);
    expect((await call(p.email, { service: [] })).status).toBe(400);
    expect((await call(p.email, { service: ['Massage'] })).status).toBe(400);
    expect(await services(p)).toEqual([]);
  });

  test('CHOOSE_SERVICE_3012=off : l\'ancien comportement revient (fiche rendue sans connexion) — à n\'utiliser qu\'en secours', async () => {
    process.env.CHOOSE_SERVICE_3012 = 'off';
    const p = await old('sitter');
    const r = await call(p.email, { service: ['Dog Walking'], role: 'sitter' });
    expect(r.status).toBe(200); expect(r.body.user).toBeTruthy();
    expect((await call('personne-nulle-part@example.test', { service: ['Pet Sitting'] })).status).toBe(404);
  });

  test('journal des appels sans session (retouche de ZOE) : la version de l\'app, jamais l\'adresse', async () => {
    const logger = require('../src/utils/logger');
    const spy = jest.spyOn(logger, 'info').mockImplementation(() => {});
    const installe = await old('sitter'); const neuf = await mk('sitter');
    await request(app).post(`/api/v1/auth/choose-service?email=${encodeURIComponent(installe.email)}`).set('X-Forwarded-For', ip()).set('X-App-Version', '561 <b>').send({ service: ['Pet Sitting'] });
    await call(neuf.email, { service: ['Pet Sitting'], role: 'sitter' });
    await call(installe.email, { service: ['Day Care'], role: 'sitter' }, tok(installe.id, 'sitter')); // avec session : aucune ligne
    const lines = spy.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('[chooseService3012]'));
    spy.mockRestore();
    expect(lines).toEqual([
      '[chooseService3012] sans session : refusé (app 561b)',
      '[chooseService3012] sans session : inscription en cours, services enregistrés (sitter, app inconnue)',
    ]);
    expect(lines.join(' ')).not.toContain('@');
  });

  test('signupInProgress : seulement un compte en règle, créé depuis moins de 24 h, sans service', () => {
    const now = Date.now(); const at = (ms) => new Date(now - ms);
    expect(rule.signupInProgress({ status: 'active', createdAt: at(60000), service: [] }, now)).toBe(true);
    expect(rule.signupInProgress({ createdAt: at(23 * 3600000), service: [] }, now)).toBe(true);
    expect(rule.signupInProgress({ status: 'active', createdAt: at(25 * 3600000), service: [] }, now)).toBe(false);
    expect(rule.signupInProgress({ status: 'active', createdAt: at(60000), service: ['Pet Sitting'] }, now)).toBe(false);
    expect(rule.signupInProgress({ status: 'banned', createdAt: at(60000), service: [] }, now)).toBe(false);
    expect(rule.signupInProgress({ status: 'active', service: [] }, now)).toBe(false); // sans date : on refuse
    expect(rule.signupInProgress({ status: 'active', createdAt: new Date(now + 3600000), service: [] }, now)).toBe(false); // date dans le futur : on refuse
    expect(rule.signupInProgress(null, now)).toBe(false);
  });
});
