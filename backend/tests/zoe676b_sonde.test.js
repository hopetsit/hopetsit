// 01/01/2027 (ZOE, contrôle P1 du build 676) — LE PROFIL JAMAIS CONFIRMÉ créé à part avec l'adresse d'une vraie personne.
// 1. Sonde : toutes les routes de LECTURE de l'application, appelées avec son jeton : ce qu'il obtient de la vraie personne.
//    Le chat, la cloche, le fil de l'équipe et la fiche publique doivent ne rien donner ; le reste est LISTÉ (ZOE_LISTE=<fichier>).
// 2. L'inverse : une personne EN RÈGLE lit exactement la même chose, règle allumée ou coupée (CHAT_VERIFIED_676=off).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.PAYMENT_PROVIDER = 'airwallex';
jest.mock('../src/services/airwallexService', () => require('./helpers667/simulations').airwallex(jest.requireActual('../src/services/airwallexService')));
jest.mock('../src/middleware/rateLimiters', () => require('./helpers667/simulations').limiters());
jest.mock('../src/services/emailService', () => require('./helpers667/simulations').email(jest.requireActual('../src/services/emailService')));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x', sendEachForMulticast: async (m) => { (global.PUSH676 = global.PUSH676 || []).push(m); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; } }) }));
jest.mock('../src/sockets', () => ({ emitToUser: () => {}, emitToUsersAllRoles: () => 0 }));
jest.mock('../src/sockets/emitter', () => ({ ...require('./helpers667/simulations').emitter(), emitChatMessage: jest.fn(), emitToConversation: jest.fn(), emitToUsersAllRoles: jest.fn(() => 0) }));
jest.mock('../src/services/cloudinary', () => ({ uploadMedia: async () => ({ url: 'https://res.cloudinary.com/x/y.jpg', publicId: 'y' }) }));
jest.mock('../src/utils/geocodeCity', () => require('./helpers667/simulations').geocode());
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const bank = require('./helpers667/banc');

const { B } = bank;
jest.setTimeout(240000);
afterAll(bank.stop, 60000);
const sid = (v) => String(v && (v._id || v));
const call = (method, url, who, body) => {
  const r = request(B.app)[method](`/api/v1${url}`).set({ 'X-App-Version': '23.1.636+676', ...(who ? { Authorization: `Bearer ${jwt.sign({ id: sid(who.doc), role: who.role }, process.env.JWT_SECRET)}` } : {}) });
  return method === 'get' ? r : r.send(body || {});
};
const ok = (r, code = 200) => { if (r.status !== code) throw new Error(`${r.request.method} ${r.request.url} → ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`); return r.body; };
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const mk = async (role, name, email, extra = {}) => ({ role, doc: await B.M[MODEL[role]].create({ name, email, password: 'MotDePasse676!', verified: true, acceptedTerms: true, appLocale: 'fr', city: 'Paris', mobile: '0612345678', countryCode: '+33', ...extra }) });
let C; let Msg; let n = 0;
beforeAll(async () => { await bank.start(); C = require('../src/models/Conversation'); Msg = require('../src/models/Message'); await C.init(); process.env.PRE_MEET_667 = 'on'; }, 180000);
afterEach(() => { for (const k of ['CHAT_PERSONNE_676', 'CHAT_VERIFIED_676', 'TEAM_CHAT_676']) delete process.env[k]; });

/** Toutes les routes GET montées sous /api/v1 (hors admin, hors pages publiques). */
const paths = () => {
  const app = require('../src/app'); const out = new Set();
  const clean = (re) => (re.fast_slash ? '' : re.source.replace('^', '').replace('\\/?(?=\\/|$)', '').replace(/\\\//g, '/').replace(/\$.*$/, ''));
  const walk = (stack, pre) => { for (const l of stack) {
    if (l.route) { for (const p of [].concat(l.route.path)) if (l.route.methods.get && typeof p === 'string') out.add(pre + p); }
    else if (l.handle && l.handle.stack) walk(l.handle.stack, pre + clean(l.regexp));
  } };
  walk(app._router.stack, '');
  return [...out].filter((p) => p.startsWith('/api/v1/')).map((p) => p.slice(7).replace(/\/$/, '')).filter((p) => !/^\/(admin|diagnostic|health|site-events)/.test(p));
};
const MARK = { nom: 'Zorglubova', mobile: '0699887766', adresse: '77 rue du Marqueur', animal: 'Zoubidachien', message: 'secretmessage', cloche: 'secretcloche', equipe: 'secretequipe', facture: 'Zfacturezz', iban: '4242', bio: 'biosecrete', transaction: '731.37', rencontre: '12 rue du Rendezvous', ami: 'Ytribulov' };
/** Claire : propriétaire + gardienne confirmées, avec tout ce qu'un compte peut porter. Jean : l'autre personne. */
async function claire() {
  n += 1; const e = `zc${n}@example.org`;
  const o = await mk('owner', `Claire ${MARK.nom}`, e, { mobile: MARK.mobile, address: MARK.adresse, bio: MARK.bio, billingInfo: { type: 'individual', legalName: MARK.facture, address: MARK.adresse, city: 'Paris', country: 'FR' }, location: { type: 'Point', coordinates: [2.35, 48.85], city: 'Paris' } });
  const s = await mk('sitter', `Claire ${MARK.nom}`, e, { mobile: MARK.mobile, address: MARK.adresse, walletBalance: 731.37, walletCurrency: 'EUR', ibanHolder: `Claire ${MARK.nom}`, ibanNumber: 'FR7630006000011234567894242', service: ['house_sitting'] });
  const jean = await mk('sitter', `Jean ${MARK.ami}`, `zj${n}@example.org`); const jo = await mk('owner', `Jean ${MARK.ami}`, `zj${n}@example.org`);
  const pet = await B.M.Pet.create({ ownerId: o.doc._id, petName: MARK.animal, petType: 'dog' });
  const ins = async (M, d) => (await M.collection.insertOne({ createdAt: new Date(), updatedAt: new Date(), ...d })).insertedId;
  const day = (k) => new Date(Date.now() + k * 86400000);
  const bk = await ins(B.M.Booking, { ownerId: o.doc._id, sitterId: jean.doc._id, walkerId: null, petIds: [pet._id], petName: MARK.animal, serviceType: 'house_sitting', startDate: day(1), endDate: day(3), date: day(1).toISOString().slice(0, 10), timeSlot: 'flexible', status: 'paid', paymentStatus: 'paid', pricing: { totalPrice: 731.37, currency: 'EUR' } });
  const bk2 = await ins(B.M.Booking, { ownerId: jo.doc._id, sitterId: s.doc._id, walkerId: null, petIds: [], petName: MARK.animal, serviceType: 'house_sitting', startDate: day(1), endDate: day(3), date: day(1).toISOString().slice(0, 10), timeSlot: 'flexible', status: 'paid', paymentStatus: 'paid', pricing: { totalPrice: 731.37, currency: 'EUR' } });
  const post = await ins(B.M.Post, { ownerId: o.doc._id, postType: 'request', status: 'open', hidden: false, body: 'Garde', petIds: [pet._id], petId: pet._id, serviceTypes: ['house_sitting'], startDate: day(5), endDate: day(6), location: { city: 'Paris', lat: 48.85, lng: 2.35 } });
  const app = await ins(B.M.Application, { ownerId: o.doc._id, sitterId: jean.doc._id, walkerId: null, postId: post, petIds: [pet._id], status: 'pending', serviceType: 'house_sitting', startDate: day(5), endDate: day(6), archivedAt: null, pricing: { totalPrice: 731.37, currency: 'EUR' } });
  const tx = await ins(B.M.WalletTransaction, { userId: s.doc._id, userRole: 'sitter', type: 'credit_booking', amount: 731.37, currency: 'EUR', balanceAfter: 731.37, status: 'completed', bookingId: bk2 });
  const inv = await ins(B.M.Invoice, { ownerId: o.doc._id, sitterId: jean.doc._id, bookingId: bk, invoiceNumber: `Z-${n}`, total: 731.37, currency: 'EUR', ownerBilling: { legalName: MARK.facture }, issuedAt: new Date() });
  const conv = await C.create({ ownerId: o.doc._id, sitterId: jean.doc._id, lastMessage: MARK.message, lastMessageAt: new Date(), ownerUnreadCount: 1 });
  await ins(Msg, { conversationId: conv._id, senderRole: 'sitter', senderId: jean.doc._id, body: MARK.message, attachments: [], type: 'text', readAt: null, deletedAt: null });
  const notif = await ins(B.M.Notification, { recipientRole: 'owner', recipientId: o.doc._id, type: 'NEW_MESSAGE', title: MARK.cloche, body: MARK.cloche, data: { conversationId: sid(conv) }, readAt: null });
  MARK.cloche = sid(notif); // la cloche traduit ses textes : on la reconnaît à l'identifiant
  const fr = await ins(require('../src/models/Friendship'), { requesterId: o.doc._id, requesterModel: 'Owner', addresseeId: jo.doc._id, addresseeModel: 'Owner', status: 'accepted' });
  const meet = await require('../src/models/PreMeet667').create({ conversationId: conv._id, ownerId: o.doc._id, providerId: jean.doc._id, providerRole: 'sitter', proposedBy: 'owner', status: 'ACCEPTED', active: true, startAt: day(1), placeLabel: 'Chez Claire', placeKind: 'home', homeAddress: MARK.rencontre });
  const T = require('../src/models/TeamThread676'); const TM = require('../src/models/TeamMessage676');
  const th = await T.create({ anchorId: o.doc._id, lastRole: 'owner', lastUserId: o.doc._id, lastFrom: 'team', lastText: MARK.equipe, lastAt: new Date(), hasTeam: true, unreadUser: 1 });
  await TM.create({ threadId: th._id, from: 'team', text: MARK.equipe });
  return { e, o, s, jean, jo, ids: { conv: sid(conv), owner: sid(o.doc), sitter: sid(s.doc), pet: sid(pet), booking: sid(bk), booking2: sid(bk2), post: sid(post), application: sid(app), invoice: sid(inv), tx: sid(tx), notif: sid(notif), friend: sid(fr), meet: sid(meet), team: sid(th) } };
}
/** Appelle chaque route de lecture ; rend { route: [marqueurs trouvés] }. */
async function probe(who, w) {
  const found = {}; let calls = 0;
  for (const p of paths()) {
    const urls = p.includes(':') ? Object.values(w.ids).map((id) => p.replace(/:[a-zA-Z0-9_]+(\([^)]*\))?\??/g, id)) : [p, `${p}?scope=person&lang=fr&par=personne`];
    for (const u of new Set(urls)) {
      const r = await call('get', u, who).timeout({ response: 15000, deadline: 20000 }).catch((e) => ({ status: 0, body: {}, text: '', err: e.code })); calls += 1;
      if (r.status !== 200) continue;
      const t = typeof r.text === 'string' && r.text ? r.text : JSON.stringify(r.body || '');
      for (const [k, v] of Object.entries(MARK)) if (t.includes(v)) (found[p] = found[p] || new Set()).add(k);
    }
  }
  return { calls, found: Object.fromEntries(Object.entries(found).map(([k, v]) => [k, [...v].sort()])) };
}
/** Ce qu'il lit de PLUS qu'un étranger complet, même rôle. */
const extra = (a, b) => Object.fromEntries(Object.entries(a.found).map(([k, v]) => [k, v.filter((x) => !(b.found[k] || []).includes(x))]).filter(([, v]) => v.length));
const CLOSED = /^\/(conversations|notifications|team-chat|pre-meet667|home663)|^\/users\/owners\/:id\/public/;

for (const role of ['owner', 'sitter', 'walker']) {
  test(`profil ${role} jamais confirmé, même adresse : rien du chat, de la cloche, de l'équipe, de la rencontre ni du nom`, async () => {
    process.env.TEAM_CHAT_676 = 'on'; process.env.CHAT_PERSONNE_676 = 'on';
    const w = await claire();
    // Une adresse ne sert qu'une fois par rôle : pour « owner » et « sitter », la vraie personne n'a que l'autre profil.
    if (role !== 'walker') { const lien = new mongoose.Types.ObjectId(); await B.M[MODEL[role]].collection.updateOne({ _id: w[role[0]].doc._id }, { $set: { email: `autre-${w.e}`, oldId: lien } }); await B.M[MODEL[role === 'owner' ? 'sitter' : 'owner']].collection.updateOne({ _id: w[role === 'owner' ? 's' : 'o'].doc._id }, { $set: { oldId: lien } }); }
    const faux = await mk(role, 'Faux Profil', w.e, { verified: false, mobile: '', address: 'x', bio: 'x' });
    const etranger = await mk(role, 'Etranger', `zz${n}${role}@example.org`, { mobile: '', address: 'x', bio: 'x' });
    const ref = await probe(etranger, w); const got = await probe(faux, w); const more = extra(got, ref);
    if (process.env.ZOE_LISTE) require('fs').writeFileSync(`${process.env.ZOE_LISTE}.${role}.json`, JSON.stringify({ calls: got.calls, etranger: ref.found, plus: more }, null, 1));
    expect(got.calls).toBeGreaterThan(300);
    expect(Object.fromEntries(Object.entries(more).filter(([k]) => CLOSED.test(k)))).toEqual({});
  });
}

test('témoin : la vraie personne, elle, lit tout cela ; et sans la règle (CHAT_VERIFIED_676=off) le faux profil lirait le chat et la cloche', async () => {
  process.env.TEAM_CHAT_676 = 'on'; process.env.CHAT_PERSONNE_676 = 'on';
  const w = await claire(); const real = await probe(w.o, w);
  const has = (re, k) => Object.entries(real.found).some(([u, v]) => re.test(u) && v.includes(k));
  expect([has(/^\/conversations/, 'message'), has(/^\/notifications/, 'cloche'), has(/^\/team-chat/, 'equipe'), has(/^\/pre-meet667/, 'rencontre'), has(/^\/users\/owners/, 'nom')]).toEqual([true, true, true, true, true]);
  process.env.CHAT_VERIFIED_676 = 'off';
  const faux = await mk('walker', 'Faux Profil', w.e, { verified: false, mobile: '', address: 'x', bio: 'x' });
  const got = await probe(faux, w);
  expect(Object.keys(got.found).filter((k) => CLOSED.test(k)).length).toBeGreaterThan(4);
});

describe('une personne EN RÈGLE ne perd RIEN : mêmes réponses, règle allumée ou coupée', () => {
  const cases = {
    'un seul profil confirmé': async (w) => { await B.M.Sitter.deleteOne({ _id: w.s.doc._id }); return [w.o]; },
    'trois profils confirmés': async (w) => [w.o, w.s, await mk('walker', 'Claire Zorglubova', w.e)],
    'profils reliés par « Mes profils », dont un jamais confirmé': async (w) => { const l = new mongoose.Types.ObjectId(); await B.M.Owner.collection.updateOne({ _id: w.o.doc._id }, { $set: { oldId: l } }); await B.M.Sitter.collection.updateOne({ _id: w.s.doc._id }, { $set: { oldId: l, verified: false } }); return [w.o, w.s]; },
    'adresse jamais confirmée nulle part': async (w) => { for (const M of ['Owner', 'Sitter']) await B.M[M].collection.updateMany({ email: w.e }, { $set: { verified: false } }); return [w.o, w.s]; },
    'ancien compte sans le champ « confirmé » sur un profil': async (w) => { await B.M.Sitter.collection.updateOne({ _id: w.s.doc._id }, { $unset: { verified: '' } }); return [w.o, w.s]; },
  };
  const urls = (w) => ['/conversations/list', '/conversations/list?par=personne', `/conversations/${w.ids.conv}/messages`, `/conversations/${w.ids.conv}/messages?par=personne`, `/conversations/${w.ids.conv}/context0812?par=personne`, '/notifications/my?scope=person&lang=fr', '/notifications/my/unread-count', '/team-chat', '/pre-meet667/mine', `/pre-meet667/conversation/${w.ids.conv}`, `/users/owners/${w.ids.owner}/public`, '/home663/unread'];
  for (const [name, prepare] of Object.entries(cases)) {
    test(name, async () => {
      process.env.TEAM_CHAT_676 = 'on'; process.env.CHAT_PERSONNE_676 = 'on';
      const w = await claire(); const people = await prepare(w);
      const read = async () => { const out = []; for (const who of people) for (const u of urls(w)) { const r = await call('get', u, who); out.push([who.role, u.replace(/[a-f0-9]{24}/g, 'id'), r.status, JSON.parse(JSON.stringify(r.body, (k, v) => (['updatedAt', 'readAt', 'deliveredAt', 'ownerLastReadAt', 'isOnline'].includes(k) ? undefined : v)))]); } return out; };
      const put = () => C.updateOne({ _id: w.ids.conv }, { $set: { ownerUnreadCount: 1 } });
      await read(); await put(); process.env.CHAT_VERIFIED_676 = 'off'; const before = await read();
      await put(); delete process.env.CHAT_VERIFIED_676; const after = await read();
      expect(after).toEqual(before);
      for (const who of people) { const mine = after.filter((x) => x[0] === who.role); expect(JSON.stringify(mine.find((x) => x[1] === '/conversations/list'))).toContain(MARK.message); expect(JSON.stringify(mine.find((x) => x[1] === '/team-chat'))).toContain(MARK.equipe); expect(JSON.stringify(mine.find((x) => x[1].startsWith('/notifications/my?')))).toContain(w.ids.conv); }
    });
  }
});

// DÉFAUTS ANCIENS (ces routes n'ont pas changé au 676), personne n'est exposé aujourd'hui (mesure de BOB : 0 vraie personne).
// Rouges exprès tant que ce n'est pas réparé : ZOE_ROUGES=1 les montre.
const attendu = process.env.ZOE_ROUGES ? test : test.failing;
describe('ce que « même adresse = même personne » donne encore au profil jamais confirmé', () => {
  test('PRISE DE COMPTE : il change SON adresse e-mail (boîte à lui) et celle de la vraie personne change avec, « confirmée »', async () => {
    const w = await claire(); const faux = await mk('walker', 'Faux Profil', w.e, { verified: false });
    const moi = `voleur${n}@example.org`; const code = '123456';
    await B.M.Walker.findById(faux.doc._id); // mot de passe : celui qu'il a choisi
    const spy = jest.spyOn(require('../src/utils/code'), 'generateVerificationCode').mockReturnValue(code);
    const a = await call('post', '/users/me/email-change', faux, { newEmail: moi, password: 'MotDePasse676!' });
    spy.mockRestore(); if (a.status !== 200) throw Object.assign(new Error(JSON.stringify(a.body)), {});
    const b = await call('post', '/users/me/email-change/confirm', faux, { code }); expect(b.status).toBe(200);
    expect((await B.M.Owner.findById(w.o.doc._id).lean()).email).toBe(w.e);
  });
  attendu('il change son nom et son téléphone : ceux de la vraie personne changent aussi', async () => {
    const w = await claire(); const faux = await mk('walker', 'Faux Profil', w.e, { verified: false });
    ok(await call('patch', '/walkers/me', faux, { name: 'Nom Volé', mobile: '0600000000' }));
    const o = await B.M.Owner.findById(w.o.doc._id).lean(); expect([o.name, o.mobile]).toEqual([`Claire ${MARK.nom}`, MARK.mobile]);
  });
  attendu('il lit le nom légal et l\'adresse de facturation', async () => {
    const w = await claire(); const faux = await mk('walker', 'Faux Profil', w.e, { verified: false });
    expect(JSON.stringify((await call('get', '/users/me/billing-info', faux)).body)).not.toContain(MARK.facture);
  });
  attendu('il passe pour membre de l\'équipe si la vraie personne l\'est', async () => {
    const w = await claire(); await B.M.Owner.updateOne({ _id: w.o.doc._id }, { $set: { isStaff: true } }); const faux = await mk('walker', 'Faux Profil', w.e, { verified: false });
    expect(await require('../src/utils/staffAccess589').isStaffPerson(sid(faux.doc))).toBe(false);
  });
  test('ARGENT : il ajoute SON compte bancaire, et les virements de la vraie gardienne partent vers lui', async () => {
    const w = await claire(); const faux = await mk('walker', 'Faux Profil', w.e, { verified: false }); process.env.MULTI_IBAN_661 = 'on';
    const last4 = async () => { const d = await B.M.Sitter.findById(w.s.doc._id).select('+ibanNumber').lean(); return require('../src/utils/encryption').decrypt(d.ibanNumber).slice(-4); };
    expect(await last4()).toBe('4242');
    const r = await call('post', '/bank-accounts', faux, { bankCountry: 'FR', accountHolder: 'Faux Profil', iban: 'FR7630006000011234567890189', bic: 'AGRIFRPP', makeDefault: true, street: '1 rue X', city: 'Paris', postcode: '75001' });
    delete process.env.MULTI_IBAN_661; if (r.status >= 300) throw new Error(`refusé : ${r.status} ${JSON.stringify(r.body)}`);
    expect(await last4()).toBe('4242');
  });
});
