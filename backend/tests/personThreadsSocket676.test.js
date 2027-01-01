// 01/01/2027 (NEO, build 676, lot K) — le direct de la vue « par personne » : toutes les salles du groupe, plusieurs fils
// « ouverts à l'écran » (le téléphone ne sonne pour aucun). VRAI serveur socket.io, vraie base en mémoire, vrais clients
// websocket (le petit client ci-dessous parle le protocole de socket.io : sa bibliothèque cliente n'est pas installée ici).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_'.padEnd(64, 'x');
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: async () => 'x' }) }));
const http = require('http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { Server } = require('socket.io');
const WebSocket = require('ws');

jest.setTimeout(120000);
let mongo; let M; let emitter; let io; let server; let url; const clients = [];
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(mongo.getUri());
  M = Object.fromEntries(['Owner', 'Sitter', 'Walker', 'Conversation', 'Message'].map((m) => [m, require(`../src/models/${m}`)]));
  await Promise.all(Object.values(M).map((m) => m.init()));
  emitter = require('../src/sockets/emitter');
  const register = require('../src/sockets/chatSocket');
  server = http.createServer(); io = new Server(server);
  io.use((s, next) => { s.data.user = s.handshake.auth; next(); });
  io.on('connection', (s) => register(io, s));
  emitter.setSocketServer(io);
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
  url = `http://127.0.0.1:${server.address().port}`;
}, 180000);
afterAll(async () => {
  clients.forEach((c) => c.close()); emitter.setSocketServer(null); if (io) await new Promise((ok) => { io.close(ok); });
  await new Promise((r) => { setTimeout(r, 5500); }); // délai de grâce de la présence (5 s)
  await mongoose.disconnect(); await mongo.stop();
}, 60000);
beforeEach(() => { process.env.CHAT_PERSONNE_676 = 'on'; });
afterEach(() => { delete process.env.CHAT_PERSONNE_676; });

const connect = async (role, doc) => {
  const ws = new WebSocket(`${url.replace('http', 'ws')}/socket.io/?EIO=4&transport=websocket`);
  const c = new (require('events').EventEmitter)(); const acks = new Map(); let seq = 0;
  c.close = () => ws.close();
  c.ask = (ev, p) => new Promise((ok) => { seq += 1; acks.set(seq, ok); ws.send(`42${seq}${JSON.stringify([ev, p])}`); });
  const ready = new Promise((ok) => {
    ws.on('message', (raw) => {
      const t = String(raw);
      if (t[0] === '0') ws.send(`40${JSON.stringify({ id: String(doc._id), role })}`);
      else if (t === '2') ws.send('3');
      else if (t.startsWith('40')) ok();
      else if (t.startsWith('43')) { const [, id, body] = /^43(\d+)(.*)$/s.exec(t); acks.get(Number(id))(JSON.parse(body)[0]); }
      else if (t.startsWith('42')) c.emit(...JSON.parse(t.slice(2)));
    });
  });
  clients.push(c); await ready; return c;
};
const ask = (c, ev, p) => c.ask(ev, p);
let n = 0;
const world = async () => {
  n += 1;
  const mk = (m, who, x = {}) => M[m].create({ name: who, email: `${who}s${n}@example.test`, password: 'MotDePasse676!', verified: true, ...x });
  const w = { dO: await mk('Owner', 'daniel'), dS: await mk('Sitter', 'daniel'), jO: await mk('Owner', 'john'), jS: await mk('Sitter', 'john'), lea: await mk('Sitter', 'lea') };
  const at = (h) => new Date(Date.now() - h * 3600e3);
  w.A = await M.Conversation.create({ ownerId: w.jO._id, sitterId: w.dS._id, lastMessageAt: at(1) });
  w.B = await M.Conversation.create({ ownerId: w.dO._id, sitterId: w.jS._id, lastMessageAt: at(2) });
  w.L = await M.Conversation.create({ ownerId: w.dO._id, sitterId: w.lea._id, lastMessageAt: at(3) });
  for (const k of ['A', 'B', 'L']) w[k] = String(w[k]._id);
  w.me = [String(w.dO._id), String(w.dS._id)];
  w.open = async () => Promise.all([w.A, w.B, w.L].map((c) => emitter.isConversationOpenFor(c, w.me)));
  return w;
};

test('entrer une fois : les deux fils sont ouverts et reçoivent ; sortir une fois : plus aucun', async () => {
  const w = await world(); const c = await connect('owner', w.dO);
  const joined = new Promise((ok) => { c.once('conversation:joined', ok); });
  const r = await ask(c, 'conversation:join', { conversationId: w.B, par: 'personne' });
  expect(r).toMatchObject({ status: 'ok', par: 'personne', threadIds: [w.A, w.B], lockedThreadIds: [] });
  expect(r.conversation.id).toBe(w.B);
  expect(await joined).toEqual({ conversationId: w.B, par: 'personne', threadIds: [w.A, w.B] });
  expect(await w.open()).toEqual([true, true, false]);
  const got = []; c.on('message:deleted', (x) => got.push(x.conversationId));
  for (const id of [w.A, w.B, w.L]) emitter.emitToConversation(id, 'message:deleted', { conversationId: id });
  await ask(c, 'presence:state', { foreground: true });
  expect(got).toEqual([w.A, w.B]);
  expect(await emitter.touchConversationOpen(w.A, w.me)).toBe(1);
  // Entrer dans le groupe suivant AVANT de quitter l'ancien.
  await ask(c, 'conversation:join', { conversationId: w.L, par: 'personne' });
  expect(await w.open()).toEqual([false, false, true]);
  await ask(c, 'conversation:leave', { conversationId: w.A, par: 'personne' });
  expect(await w.open()).toEqual([false, false, true]);
  emitter.emitToConversation(w.B, 'message:deleted', { conversationId: w.B });
  await ask(c, 'conversation:leave', { conversationId: w.L, par: 'personne' });
  expect(await w.open()).toEqual([false, false, false]);
  expect(got).toEqual([w.A, w.B]);
});

test('sans le paramètre, ou interrupteur éteint : un seul fil ouvert, mêmes réponses qu\'aujourd\'hui', async () => {
  const w = await world(); const c = await connect('owner', w.dO);
  for (const [sw, par] of [['on', undefined], ['', 'personne']]) {
    process.env.CHAT_PERSONNE_676 = sw;
    const joined = new Promise((ok) => { c.once('conversation:joined', ok); });
    const r = await ask(c, 'conversation:join', { conversationId: w.B, par }); // eslint-disable-line no-await-in-loop
    expect(Object.keys(r).sort()).toEqual(['conversation', 'status']);
    expect(await joined).toEqual({ conversationId: w.B }); // eslint-disable-line no-await-in-loop
    expect(await w.open()).toEqual([false, true, false]); // eslint-disable-line no-await-in-loop
    await ask(c, 'conversation:leave', { conversationId: w.B, par }); // eslint-disable-line no-await-in-loop
    expect(await w.open()).toEqual([false, false, false]); // eslint-disable-line no-await-in-loop
  }
  // Un écran 676 remplacé par une entrée simple : seul le nouveau fil compte.
  process.env.CHAT_PERSONNE_676 = 'on';
  await ask(c, 'conversation:join', { conversationId: w.A, par: 'personne' });
  await ask(c, 'conversation:join', { conversationId: w.L });
  expect(await w.open()).toEqual([false, false, true]);
});

test('un tiers n\'entre nulle part ; un profil jamais confirmé de la même adresse non plus, et ne reçoit pas le texte des messages', async () => {
  const w = await world();
  const x = await connect('sitter', w.lea);
  expect((await ask(x, 'conversation:join', { conversationId: w.A, par: 'personne' })).status).toBe('error');
  const faux = await M.Walker.create({ name: 'faux', email: `daniels${n}@example.test`, password: 'MotDePasse676!', verified: false });
  const f = await connect('walker', faux); const o = await connect('owner', w.dO);
  expect((await ask(f, 'conversation:join', { conversationId: w.A, par: 'personne' })).status).toBe('error');
  expect((await ask(f, 'conversation:join', { conversationId: w.A })).status).toBe('error');
  const seen = { f: 0, x: 0, o: 0 };
  f.on('message:new', () => { seen.f += 1; }); x.on('message:new', () => { seen.x += 1; });
  const real = new Promise((ok) => { o.on('message:new', () => { seen.o += 1; ok(); }); });
  emitter.emitChatMessage(await M.Conversation.findById(w.A).lean(), 'message:new', { conversationId: w.A, message: { id: 'm', senderId: String(w.jO._id), body: 'secret' }, triggeredBy: { userId: String(w.jO._id) } });
  await real;
  await new Promise((r) => { setTimeout(r, 300); });
  expect(seen).toEqual({ f: 0, x: 0, o: 1 });
});

describe('« Lu » et « remis » en direct, connecté sous un autre de mes profils', () => {
  const settle = () => new Promise((r) => { setTimeout(r, 250); });
  /** Daniel a écrit en GARDIEN dans le fil A ; ses prises sont ouvertes sous d'autres profils ; John reçoit puis lit. */
  const run = async (w, clients_, { reader }) => {
    const receipts = require('../src/services/messageReceiptService');
    const got = {};
    for (const [k, c] of Object.entries(clients_)) { got[k] = []; for (const ev of ['message:delivered', 'message:read']) c.on(ev, (p) => got[k].push([ev, p])); }
    const m = await M.Message.create({ conversationId: w.A, senderRole: 'sitter', senderId: w.dS._id, body: 'oui' });
    await receipts.markMessagesDelivered({ conversationId: w.A, messageIds: [String(m._id)], recipientId: String(reader._id) });
    await settle();
    await receipts.markMessagesRead({ conversationId: w.A, readerId: String(reader._id) });
    await settle();
    return { got, id: String(m._id) };
  };
  test('connecté en propriétaire, vue « par personne » : les deux accusés arrivent, une seule fois, même forme que chez le profil du fil', async () => {
    const w = await world();
    const o = await connect('owner', w.dO); const s = await connect('sitter', w.dS); const old = await connect('owner', w.dO);
    const john = await connect('owner', w.jO); const lea = await connect('sitter', w.lea);
    const faux = await M.Walker.create({ name: 'faux', email: `daniels${n}@example.test`, password: 'MotDePasse676!', verified: false });
    const f = await connect('walker', faux);
    for (const c of [o, s, john, lea]) expect((await ask(c, 'conversation:join', { conversationId: c === lea ? w.L : w.A, par: 'personne' })).status).toBe('ok'); // eslint-disable-line no-await-in-loop
    f.ask('conversation:join', { conversationId: w.A, par: 'personne' });
    await ask(old, 'conversation:join', { conversationId: w.A }); // app 675 : même profil, sans la vue
    for (const x of await io.fetchSockets()) if (String(x.data.user.id) === String(faux._id)) x.data.par676 = true; // même s'il se prétend en 676
    const { got, id } = await run(w, { o, s, old, john, lea, f }, { reader: w.jO });
    expect(got.s.map(([ev]) => ev)).toEqual(['message:delivered', 'message:read']);
    expect(got.o).toEqual(got.s);
    expect(got.o[1][1]).toEqual({ conversationId: w.A, readerId: String(w.jO._id), readAt: expect.any(String), messageIds: [id] });
    expect([got.old, got.john, got.lea, got.f]).toEqual([[], [], [], []]);
    // Fil quitté, app encore ouverte : la ligne de la liste se met à jour aussi.
    await ask(o, 'conversation:leave', { conversationId: w.A, par: 'personne' });
    expect((await run(w, { o }, { reader: w.jS })).got.o).toHaveLength(2);
  });
  test('sans `par`, ou interrupteur éteint : événement pour événement, destinataire pour destinataire, comme avant', async () => {
    for (const [sw, par] of [['on', undefined], ['', 'personne'], ['off', 'personne']]) {
      process.env.CHAT_PERSONNE_676 = sw;
      const w = await world(); // eslint-disable-line no-await-in-loop
      const c = { o: await connect('owner', w.dO), s: await connect('sitter', w.dS), john: await connect('owner', w.jO) }; // eslint-disable-line no-await-in-loop
      for (const x of Object.values(c)) await ask(x, 'conversation:join', { conversationId: w.A, par }); // eslint-disable-line no-await-in-loop
      const { got, id } = await run(w, c, { reader: w.jO }); // eslint-disable-line no-await-in-loop
      expect([got.o, got.john]).toEqual([[], []]);
      expect(got.s).toEqual([
        ['message:delivered', { conversationId: w.A, messageId: id, messageIds: [id], deliveredAt: expect.any(String) }],
        ['message:read', { conversationId: w.A, readerId: String(w.jO._id), readAt: expect.any(String), messageIds: [id] }]]);
    }
  });
  test('allumé puis éteint : une prise restée ouverte ne reçoit plus rien en plus', async () => {
    const w = await world(); const o = await connect('owner', w.dO);
    await ask(o, 'conversation:join', { conversationId: w.A, par: 'personne' });
    delete process.env.CHAT_PERSONNE_676;
    expect((await run(w, { o }, { reader: w.jO })).got.o).toEqual([]);
  });
});
