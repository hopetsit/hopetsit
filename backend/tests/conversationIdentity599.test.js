// v599 (ZOE, 29/09/2026) — UNE conversation par paire de PERSONNES.
// Reproduit le cas de la prod : John (owner J1 = walker J1, sitter J2) et
// Daniel (owner D1, sitter D2, walker D3) avaient TROIS fils :
//   A) réservation  ownerId J1 / sitterId D2   (« Demande de suivi en direct »)
//   B) réservation  ownerId D1 / walkerId J1   (juillet)
//   F) ami          participants [D1, J1]      (les vocaux)
// → deux « Daniel C » dans la liste de John, et des messages invisibles pour
// Daniel depuis son profil propriétaire. Sans base : modèles en mémoire.

process.env.NODE_ENV = 'test';

const PEOPLE = {
  J1: { _id: 'J1', email: 'john@example.test' },
  J2: { _id: 'J2', email: 'john@example.test' },
  D1: { _id: 'D1', email: 'daniel@example.test' },
  D2: { _id: 'D2', email: 'daniel@example.test' },
  D3: { _id: 'D3', email: 'daniel@example.test' },
  L1: { _id: 'L1', email: 'lea@example.test' },
};
const ROLE_OF = { J1: ['Owner', 'Walker'], J2: ['Sitter'], D1: ['Owner'], D2: ['Sitter'], D3: ['Walker'], L1: ['Sitter'] };

const mockStores = { Conversation: [], Message: [] };

const mockEq = (a, b) => {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return String(a) === String(b);
};
const getPath = (doc, path) => {
  if (path === 'participants.userId') return (doc.participants || []).map((p) => p.userId);
  if (path.includes('.')) return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), doc);
  return doc[path];
};
const matchVal = (val, v) => {
  if (Array.isArray(val)) return val.some((x) => matchVal(x, v));
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    return Object.entries(v).every(([op, arg]) => {
      if (op === '$in') return arg.some((x) => mockEq(val, x));
      if (op === '$nin') return !arg.some((x) => mockEq(val, x));
      if (op === '$ne') return !mockEq(val, arg);
      throw new Error(`opérateur non simulé : ${op}`);
    });
  }
  return mockEq(val, v);
};
const mockMatches = (doc, filter) =>
  Object.entries(filter || {}).every(([k, v]) => {
    if (k === '$or') return v.some((f) => mockMatches(doc, f));
    if (k === '$and') return v.every((f) => mockMatches(doc, f));
    if (k === 'mergedInto' && v === null) return doc.mergedInto == null;
    return matchVal(getPath(doc, k), v);
  });

const chain = (rows) => {
  let out = rows;
  const api = {
    select: () => api,
    populate: () => api,
    sort: (spec) => {
      const [[key, dir]] = Object.entries(spec);
      if (Array.isArray(out)) out = [...out].sort((a, b) => (new Date(a[key] || 0) - new Date(b[key] || 0)) * dir);
      return api;
    },
    lean: () => api,
    then: (res, rej) => Promise.resolve(out).then(res, rej),
  };
  return api;
};
const mockModel = (name) => ({
  find: jest.fn((filter) => chain(mockStores[name].filter((d) => mockMatches(d, filter)))),
  findById: jest.fn((id) => chain(mockStores[name].find((d) => String(d._id) === String(id)) || null)),
  findOne: jest.fn((filter) => chain(mockStores[name].find((d) => mockMatches(d, filter)) || null)),
  updateOne: jest.fn(async (filter, update) => {
    const doc = mockStores[name].find((d) => mockMatches(d, filter));
    if (!doc) return { modifiedCount: 0 };
    for (const [k, v] of Object.entries(update.$set || {})) doc[k] = v;
    for (const [k, v] of Object.entries(update.$inc || {})) {
      const m = /^participants\.(\d+)\.unreadCount$/.exec(k);
      if (m) doc.participants[Number(m[1])].unreadCount = (doc.participants[Number(m[1])].unreadCount || 0) + v;
      else doc[k] = (doc[k] || 0) + v;
    }
    return { modifiedCount: 1 };
  }),
  updateMany: jest.fn(async (filter, update) => {
    let n = 0;
    for (const doc of mockStores[name]) {
      if (!mockMatches(doc, filter)) continue;
      for (const [k, v] of Object.entries(update.$set || {})) doc[k] = v;
      n += 1;
    }
    return { modifiedCount: n };
  }),
});
const userModel = (model) => ({
  find: jest.fn((q) => {
    let rows = Object.values(PEOPLE).filter((d) => ROLE_OF[d._id].includes(model));
    if (q && q._id && q._id.$in) rows = rows.filter((d) => q._id.$in.map(String).includes(d._id));
    if (q && q.$or) rows = rows.filter((d) => q.$or.some((c) => (c.email ? c.email === d.email : false)));
    return chain(rows);
  }),
  findById: jest.fn((id) => {
    const d = PEOPLE[id];
    return { select: () => ({ lean: () => ({ catch: () => Promise.resolve(d && ROLE_OF[id].includes(model) ? d : null) }) }) };
  }),
});

jest.mock('../src/models/Conversation', () => mockModel('Conversation'));
jest.mock('../src/models/Message', () => mockModel('Message'));
jest.mock('../src/models/Owner', () => userModel('Owner'));
jest.mock('../src/models/Sitter', () => userModel('Sitter'));
jest.mock('../src/models/Walker', () => userModel('Walker'));
const mockBookings = [{ _id: 'bk1', ownerId: 'J1', sitterId: 'D2' }];
jest.mock('../src/models/Booking', () => ({
  find: jest.fn((q) => chain(mockBookings.filter((b) => String(b.ownerId) === String(q.ownerId)
    && (q.sitterId ? String(b.sitterId) === String(q.sitterId) : String(b.walkerId) === String(q.walkerId))))),
}));
jest.mock('../src/utils/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));

const id599 = require('../src/utils/conversationIdentity599');

const JOHN = new Set(['J1', 'J2']);
const DANIEL = new Set(['D1', 'D2', 'D3']);

const seed = () => {
  mockStores.Conversation = [
    { _id: 'A', ownerId: 'J1', sitterId: 'D2', lastMessage: 'Tu vois les msg ???', lastMessageAt: '2026-09-28T22:44:00Z', ownerUnreadCount: 0, sitterUnreadCount: 4, mergedInto: null },
    { _id: 'B', ownerId: 'D1', walkerId: 'J1', lastMessage: '📍 Demande de suivi en direct', lastMessageAt: '2026-07-09T21:11:00Z', ownerUnreadCount: 2, sitterUnreadCount: 0, mergedInto: null },
    { _id: 'F', friendChat: true, participants: [{ userId: 'D1', userModel: 'Owner', unreadCount: 1 }, { userId: 'J1', userModel: 'Owner', unreadCount: 3 }], lastMessage: 'Regarde ton whatsapp', lastMessageAt: '2026-09-28T22:45:42Z', mergedInto: null },
    { _id: 'L', ownerId: 'D1', sitterId: 'L1', lastMessage: 'bonjour', lastMessageAt: '2026-07-19T10:49:00Z', ownerUnreadCount: 0, sitterUnreadCount: 0, mergedInto: null },
  ];
  mockStores.Message = [
    { _id: 'm1', conversationId: 'A', senderId: 'J1', senderRole: 'owner', body: 'Test' },
    { _id: 'm2', conversationId: 'A', senderId: 'J1', senderRole: 'owner', body: 'Tu vois les msg ???' },
    { _id: 'm3', conversationId: 'B', senderId: 'D1', senderRole: 'owner', body: 'superrr' },
    { _id: 'm4', conversationId: 'B', senderId: 'J1', senderRole: 'walker', body: 'youpi' },
    { _id: 'm5', conversationId: 'F', senderId: 'D1', senderRole: 'owner', body: '', type: 'voice' },
    { _id: 'm6', conversationId: 'F', senderId: 'J1', senderRole: 'owner', body: 'Regarde ton whatsapp' },
    { _id: 'm7', conversationId: 'L', senderId: 'L1', senderRole: 'sitter', body: 'bonjour' },
  ];
};

describe('sideOf — de quel côté suis-je (par personne)', () => {
  beforeEach(seed);
  test('Daniel connecté en PROPRIÉTAIRE est côté prestataire du fil A (il y est gardien)', () => {
    const s = id599.sideOf(mockStores.Conversation[0], DANIEL);
    expect(s.side).toBe('provider');
    expect(s.otherIds).toEqual(['J1']);
    expect(s.otherRole).toBe('owner');
  });
  test('John est côté propriétaire du fil A et côté prestataire du fil B', () => {
    expect(id599.sideOf(mockStores.Conversation[0], JOHN).side).toBe('owner');
    const b = id599.sideOf(mockStores.Conversation[1], JOHN);
    expect(b.side).toBe('provider');
    expect(b.otherRole).toBe('owner');
  });
  test('fil ami : participant, l\'autre = celui qui n\'est pas moi', () => {
    const s = id599.sideOf(mockStores.Conversation[2], DANIEL);
    expect(s.side).toBe('participant');
    expect(s.otherIds).toEqual(['J1']);
    expect(s.participantIndexes).toEqual([0]);
  });
  test('étranger au fil → aucun côté', () => {
    expect(id599.sideOf(mockStores.Conversation[0], new Set(['L1'])).side).toBeNull();
    expect(id599.isMemberByIdentity(mockStores.Conversation[0], ['L1'])).toBe(false);
    expect(id599.isMemberByIdentity(mockStores.Conversation[0], ['D3', 'D2'])).toBe(true);
  });
});

describe('pickCanonical — le fil gardé est le plus récent', () => {
  beforeEach(seed);
  test('F (22:45) gagne sur A (22:44) et B (juillet)', () => {
    const c = id599.pickCanonical(mockStores.Conversation.slice(0, 3));
    expect(c._id).toBe('F');
  });
  test('à date égale, la réservation passe avant le fil ami', () => {
    const t = '2026-09-28T22:45:42Z';
    const c = id599.pickCanonical([
      { _id: 'x', friendChat: true, lastMessageAt: t },
      { _id: 'y', ownerId: 'a', sitterId: 'b', lastMessageAt: t },
    ]);
    expect(c._id).toBe('y');
  });
});

// 21/12/2026 — UN FIL PAR SENS (Daniel : « plusieurs réservations entre les mêmes propriétaire, gardien et promeneur,
// faut pas que ça bug »). A (John propriétaire ↔ Daniel gardien) et B (Daniel propriétaire ↔ John promeneur) restent
// deux fils ; le fil ami F rejoint le fil réservation le plus récent (A), qui reste le canonique.
describe('mergeDuplicatesFor — un fil par sens, sans perte de messages', () => {
  beforeEach(() => { delete process.env.CHAT_SENS_2112; seed(); });
  test('John : F rejoint A ; B (autre sens) reste à part ; non lus reportés', async () => {
    const r = await id599.mergeDuplicatesFor(JOHN);
    expect(r).toMatchObject({ merged: 1, moved: 2 });
    const byId = Object.fromEntries(mockStores.Conversation.map((c) => [c._id, c]));
    expect(byId.F.mergedInto).toBe('A');
    expect(byId.A.mergedInto).toBeNull();
    expect(byId.B.mergedInto).toBeNull();
    expect(byId.L.mergedInto).toBeNull();
    const inConv = (c) => mockStores.Message.filter((m) => m.conversationId === c).map((m) => m._id).sort();
    expect(inConv('A')).toEqual(['m1', 'm2', 'm5', 'm6']);
    expect(inConv('B')).toEqual(['m3', 'm4']);
    // A : Daniel côté gardien 4 + 1 (F) ; John côté propriétaire 0 + 3 (F).
    expect(byId.A.sitterUnreadCount).toBe(5);
    expect(byId.A.ownerUnreadCount).toBe(3);
  });
  test('idempotent : une 2e passe ne bouge plus rien', async () => {
    await id599.mergeDuplicatesFor(JOHN);
    const r2 = await id599.mergeDuplicatesFor(DANIEL);
    expect(r2).toMatchObject({ merged: 0, moved: 0 });
  });
  test('un message posé ensuite dans le fil ami fusionné est ramené dans A', async () => {
    await id599.mergeDuplicatesFor(JOHN);
    mockStores.Message.push({ _id: 'm8', conversationId: 'F', senderId: 'J1', senderRole: 'owner', body: 'après' });
    expect((await id599.mergeDuplicatesFor(JOHN)).moved).toBe(1);
    expect(mockStores.Message.find((m) => m._id === 'm8').conversationId).toBe('A');
  });
  test('fusion v599 déjà faite entre les deux sens (A dans B) : défaite, chaque message revient dans son fil', async () => {
    const byId = Object.fromEntries(mockStores.Conversation.map((c) => [c._id, c]));
    byId.A.mergedInto = 'B';
    for (const m of mockStores.Message) if (m.conversationId === 'A') m.conversationId = 'B';
    mockStores.Message.push({ _id: 's1', conversationId: 'B', senderId: 'J1', senderRole: 'system', body: '✅ Paiement confirmé', metadata: { bookingId: 'bk1' } });
    mockStores.Message.push({ _id: 'm9', conversationId: 'B', senderId: 'D2', senderRole: 'sitter', body: 'Garde' });
    const c = await id599.resolveConversation('A');
    expect(c._id).toBe('A');
    expect(byId.A.mergedInto).toBeNull();
    const inConv = (x) => mockStores.Message.filter((m) => m.conversationId === x).map((m) => m._id).sort();
    expect(inConv('A')).toEqual(['m1', 'm2', 'm9', 's1']);
    expect(inConv('B')).toEqual(['m3', 'm4']);
  });
  test('la même défusion passe aussi par la lecture de la liste', async () => {
    const byId = Object.fromEntries(mockStores.Conversation.map((c) => [c._id, c]));
    byId.A.mergedInto = 'B';
    for (const m of mockStores.Message) if (m.conversationId === 'A') m.conversationId = 'B';
    await id599.mergeDuplicatesFor(DANIEL);
    expect(byId.A.mergedInto).toBeNull();
    expect(mockStores.Message.filter((m) => m.conversationId === 'A').map((m) => m._id).sort()).toEqual(['m1', 'm2', 'm5', 'm6']);
  });
  test('promeneurs : John propriétaire ↔ Daniel promeneur rejoint A (même sens), Daniel propriétaire ↔ John promeneur (B) reste à part', async () => {
    mockStores.Conversation.push({ _id: 'W', ownerId: 'J1', walkerId: 'D3', lastMessage: 'balade', lastMessageAt: '2026-09-20T10:00:00Z', ownerUnreadCount: 0, sitterUnreadCount: 0, mergedInto: null });
    mockStores.Message.push({ _id: 'w1', conversationId: 'W', senderId: 'D3', senderRole: 'walker', body: 'balade' });
    await id599.mergeDuplicatesFor(DANIEL);
    const byId = Object.fromEntries(mockStores.Conversation.map((c) => [c._id, c]));
    expect(byId.W.mergedInto).toBe('A');
    expect(byId.B.mergedInto).toBeNull();
    expect(mockStores.Message.find((m) => m._id === 'w1').conversationId).toBe('A');
    expect(mockStores.Message.filter((m) => m.conversationId === 'B').map((m) => m._id).sort()).toEqual(['m3', 'm4']);
    expect((await id599.findConversationBetweenPersons(DANIEL, JOHN, { ownerSide: 'a' }))._id).toBe('B');
  });
  test('CHAT_SENS_2112=off : comportement v599 (tout dans F)', async () => {
    process.env.CHAT_SENS_2112 = 'off';
    const r = await id599.mergeDuplicatesFor(JOHN);
    expect(r).toMatchObject({ merged: 2, moved: 4 });
    delete process.env.CHAT_SENS_2112;
  });
});

describe('resolveConversation / findConversationBetweenPersons', () => {
  beforeEach(() => { delete process.env.CHAT_SENS_2112; seed(); });
  test('un ancien id mène au fil canonique', async () => {
    await id599.mergeDuplicatesFor(JOHN);
    expect(String((await id599.resolveConversation('F'))._id)).toBe('A');
    expect(await id599.canonicalIdOf('B')).toBe('B');
    expect(await id599.canonicalIdOf('L')).toBe('L');
  });
  test('sens imposé : Daniel propriétaire → B, John propriétaire → A ; sans sens, un fil réservation', async () => {
    expect((await id599.findConversationBetweenPersons(DANIEL, JOHN, { ownerSide: 'a' }))._id).toBe('B');
    expect((await id599.findConversationBetweenPersons(JOHN, DANIEL, { ownerSide: 'a' }))._id).toBe('A');
    expect(['A', 'B']).toContain((await id599.findConversationBetweenPersons(DANIEL, JOHN))._id);
    expect(await id599.findConversationBetweenPersons(JOHN, new Set(['L1']))).toBeNull();
  });
});

describe('personalizeMessage — « à moi » vu par le lecteur', () => {
  test('mon message envoyé depuis mon autre profil reste à moi (senderId = mon id courant)', () => {
    const m = id599.personalizeMessage({ id: 'm', senderId: 'D2', senderRole: 'sitter', body: 'x' }, DANIEL, 'D1');
    expect(m.mine).toBe(true);
    expect(m.senderId).toBe('D1');
  });
  test('le message de l\'autre n\'est pas à moi et garde son senderId', () => {
    const m = id599.personalizeMessage({ id: 'm', senderId: 'J1', senderRole: 'owner', body: 'x' }, DANIEL, 'D1');
    expect(m.mine).toBe(false);
    expect(m.senderId).toBe('J1');
  });
  test('un message système n\'est jamais à moi', () => {
    const m = id599.personalizeMessage({ id: 'm', senderId: 'D1', senderRole: 'system', body: 'x' }, DANIEL, 'D1');
    expect(m.mine).toBe(false);
  });
});
