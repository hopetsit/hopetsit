// 17/11/2026 (BOB, ordre de Daniel) — alerte « messages suspects » de l'admin.
const { detectSuspect, groupSuspects, reasonText, PREFILTER_SOURCE } = require('../src/utils/suspectMessages1711');

describe('detectSuspect', () => {
  test('cas réel du 13/11 : une propriétaire demande Telegram → niveau fort', () => {
    const a = detectSuspect('You’re on telegram', 'owner');
    expect(a).toMatchObject({ level: 'fort', reasons: ['hors_app'], apps: ['Telegram'] });
    const b = detectSuspect('No,Telegram will be preferable', 'owner');
    expect(b.level).toBe('fort');
  });
  test('un gardien qui cite ses messageries → niveau moyen', () => {
    const h = detectSuspect('I have WhatsApp, facebook, instagram and Snapchat.', 'sitter');
    expect(h.level).toBe('moyen');
    expect(h.apps).toEqual(['WhatsApp', 'Snapchat', 'Instagram', 'Facebook / Messenger']);
  });
  test('paiement hors app → fort, quel que soit le rôle', () => {
    expect(detectSuspect('I will send you a check by mail, then you send back the rest', 'owner').level).toBe('fort');
    expect(detectSuspect('Tu peux me payer par PayPal ou en espèces', 'sitter')).toMatchObject({ level: 'fort', payments: ['PayPal', 'Espèces'] });
    expect(detectSuspect('buy a gift card for me', 'owner').payments).toEqual(['Carte cadeau']);
  });
  test('coordonnées masquées seules : jamais une alerte', () => {
    expect(detectSuspect('You can call me at [MASQUÉ] when you get some time.', 'sitter')).toBeNull();
    const h = detectSuspect('écris-moi sur whatsapp [MASQUÉ]', 'sitter');
    expect(h.reasons).toEqual(['hors_app', 'coordonnees']);
  });
  test('messages normaux : rien', () => {
    for (const t of [
      'Bonjour ! Je suis disponible pour ton animal 🐾',
      'Bonjour Madame je pourrais le prendre en garde votre chien, je souhaiterais savoir la race svp',
      'Where do you stay now', 'I do long term sits', '', null,
      'Je vous enverrai des photos et des nouvelles chaque jour',
      'Le signal GPS était faible pendant la promenade', 'Il adore jouer avec les instants de calme',
    ]) expect(detectSuspect(t, 'owner')).toBeNull();
  });
  test('la présélection en base attrape tout ce que la détection attrape', () => {
    const re = new RegExp(PREFILTER_SOURCE, 'i');
    for (const t of ['You’re on telegram', 'par paypal', 'cash app me', 'on WhatsApp', 'wire transfer']) {
      expect(re.test(t)).toBe(true);
      expect(detectSuspect(t)).not.toBeNull();
    }
    expect(re.test('Bonjour, je suis disponible')).toBe(false);
  });
  test('phrase pour l\'admin', () => {
    expect(reasonText(detectSuspect('telegram or paypal [MASQUÉ]', 'owner')))
      .toBe("demande de passer sur Telegram · paiement hors de l'app (PayPal) · coordonnées envoyées");
  });
});

describe('groupSuspects', () => {
  const C1 = 'a'.repeat(24); const C2 = 'b'.repeat(24); const O = 'c'.repeat(24); const S = 'd'.repeat(24);
  const msgs = [
    { conversationId: C1, senderRole: 'owner', senderId: O, body: 'You’re on telegram', createdAt: '2026-11-13T20:58:00Z' },
    { conversationId: C1, senderRole: 'owner', senderId: O, body: 'Am here for you to petsit my baby', createdAt: '2026-11-13T21:00:00Z' },
    { conversationId: C1, senderRole: 'sitter', senderId: S, body: 'I have WhatsApp, facebook', createdAt: '2026-11-14T05:26:00Z' },
    { conversationId: C2, senderRole: 'owner', senderId: O, body: 'No,Telegram will be preferable', createdAt: '2026-11-13T21:01:00Z' },
    { conversationId: C2, senderRole: 'owner', senderId: O, body: 'telegram please', createdAt: '2026-11-13T21:05:00Z' },
  ];
  const g = groupSuspects(msgs);
  test('une ligne par expéditeur et par conversation, forts d\'abord', () => {
    expect(g.map((x) => [x.conversationId[0], x.senderRole, x.level, x.count])).toEqual([
      ['b', 'owner', 'fort', 2], ['a', 'owner', 'fort', 1], ['a', 'sitter', 'moyen', 1],
    ]);
  });
  test('extrait = dernier message suspect, dates et clé', () => {
    expect(g[0].excerpt).toBe('telegram please');
    expect(g[0].firstAt).toBe('2026-11-13T21:01:00.000Z');
    expect(g[0].lastAt).toBe('2026-11-13T21:05:00.000Z');
    expect(g[0].key).toBe(`${C2}:owner:${O}`);
    expect(g[0].reason).toBe('demande de passer sur Telegram');
  });
  test('liste vide', () => { expect(groupSuspects([])).toEqual([]); expect(groupSuspects(null)).toEqual([]); });
});

describe('groupMass (15/12, cas Kate et gabby)', () => {
  const { groupMass, normalizeMass } = require('../src/utils/suspectMessages1711');
  const O = 'c'.repeat(24);
  const id = (n) => String(n).padStart(24, '0');
  const send = (n, body, extra = {}) => Array.from({ length: n }, (_, i) => ({ conversationId: id(i + 1), senderRole: 'owner', senderId: O, body, createdAt: new Date(Date.UTC(2026, 11, 14, 0, i)).toISOString(), ...extra }));
  test('salutation, accents et ponctuation ne changent pas le texte', () => {
    expect(normalizeMass('Hello,do you have any experience about pet sitting?')).toBe(normalizeMass('Do you have any experience about pet sitting ?'));
  });
  test('4 personnes : rien ; 5 : moyen ; 10 : fort', () => {
    const t = 'Do you have any experience about pet sitting?';
    expect(groupMass(send(4, t))).toEqual([]);
    expect(groupMass(send(5, t))[0]).toMatchObject({ level: 'moyen', recipients: 5, senderId: O, key: `${id(1)}:owner:${O}` });
    expect(groupMass(send(10, t))[0].level).toBe('fort');
  });
  test('même personne relancée, message court, textes différents, gardien : jamais', () => {
    expect(groupMass(send(8, 'Do you have any experience?', { conversationId: id(1) }))).toEqual([]);
    expect(groupMass(send(8, 'Bonjour !'))).toEqual([]);
    expect(groupMass(send(8, 'x').map((m, i) => ({ ...m, body: `Message vraiment différent numéro ${i}` })))).toEqual([]);
    expect(groupMass(send(8, 'Je suis disponible pour votre garde', { senderRole: 'sitter' }))).toEqual([]);
    expect(groupMass(null)).toEqual([]);
  });
});

describe('groupMassPhotos (18/12, affiches publicitaires)', () => {
  const { groupMassPhotos } = require('../src/utils/suspectMessages1711');
  const S = 'd'.repeat(24);
  const id = (n) => String(n).padStart(24, '0');
  const at = (i, j) => new Date(Date.UTC(2026, 11, 14, i, j)).toISOString();
  // n conversations, p photos chacune, un message par photo (texte vide), comme dans le cas réel
  const send = (n, p, extra = {}) => Array.from({ length: n * p }, (_, k) => ({ conversationId: id(Math.floor(k / p) + 1), senderRole: 'sitter', senderId: S, attachments: [{ resourceType: 'image' }], createdAt: at(Math.floor(k / p), k % p), ...extra }));
  test('4 propriétaires : rien ; 5 : moyen ; 10 : fort', () => {
    expect(groupMassPhotos(send(4, 6))).toEqual([]);
    expect(groupMassPhotos(send(5, 3))[0]).toMatchObject({ level: 'moyen', recipients: 5, count: 15, mass: true, senderRole: 'sitter', key: `${id(1)}:sitter:${S}`, conversationId: id(5), lastAt: at(4, 2) });
    expect(groupMassPhotos(send(10, 3, { senderRole: 'walker' }))[0]).toMatchObject({ level: 'fort', senderRole: 'walker' });
  });
  test('une ou deux photos, vocaux, propriétaire, réponse déjà reçue : jamais', () => {
    expect(groupMassPhotos(send(9, 2))).toEqual([]);
    expect(groupMassPhotos(send(9, 5, { attachments: [{ resourceType: 'audio' }] }))).toEqual([]);
    expect(groupMassPhotos(send(9, 5, { senderRole: 'owner' }))).toEqual([]);
    expect(groupMassPhotos(send(5, 3), new Map([[id(1), at(0, 0)]]))).toEqual([]);
    expect(groupMassPhotos(null)).toEqual([]);
  });
  test('réponse arrivée APRÈS les photos : compte quand même', () => {
    expect(groupMassPhotos(send(5, 3), new Map([[id(1), at(0, 30)]])).length).toBe(1);
  });
});
