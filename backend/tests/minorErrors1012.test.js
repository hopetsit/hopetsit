// 10/12 (BOB) — erreurs mineures hors « À traiter » + vignettes légères de la carte.
const { minorReason1012 } = require('../src/services/appLog655');
const { mapThumb0912, blankDeadInPayload } = require('../src/services/deadAvatars657');

describe('minorReason1012', () => {
  test('réseau du téléphone : mineur sous 10 comptes', () => {
    expect(minorReason1012({ kind: 'network', accounts24h: 4, route: '/conversations/list', screen: 'chat' })).toBe('reseau_telephone');
    expect(minorReason1012({ kind: 'network', accounts24h: 10, route: '/conversations/list', screen: 'chat' })).toBe('');
  });
  test('panne du serveur vue par 5 comptes ensemble : reste à traiter', () => {
    expect(minorReason1012({ kind: 'network', accounts24h: 5, together0712: { accounts: 5 }, screen: 'chat' })).toBe('');
    expect(minorReason1012({ kind: 'network', accounts24h: 3, together0712: { accounts: 3 }, screen: 'chat' })).toBe('reseau_telephone');
  });
  test('image PawMap sans route : mineure ; un vrai bug PawMap avec route reste', () => {
    expect(minorReason1012({ kind: 'bug', code: 'LOAD_FAILED', screen: 'pawmap', route: '', accounts24h: 3 })).toBe('image_pawmap');
    expect(minorReason1012({ kind: 'bug', code: 'LOAD_FAILED', screen: 'pawmap', route: '/friends/members/world', accounts24h: 3 })).toBe('');
  });
  test('écrans d\'argent et erreurs 500 : jamais mineurs', () => {
    expect(minorReason1012({ kind: 'network', accounts24h: 2, screen: 'payment', route: '/payments/x' })).toBe('');
    expect(minorReason1012({ kind: 'network', accounts24h: 2, screen: 'chat', status: 500 })).toBe('');
  });
});

describe('mapThumb0912', () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; });
  test('remplace la transformation 1600 px par une vignette 240 px, garde version et nom', () => {
    expect(mapThumb0912('https://res.cloudinary.com/knciqtl6/image/upload/c_limit,f_auto,h_1600,q_auto,w_1600/v17/hopetsit/a.jpg'))
      .toBe('https://res.cloudinary.com/knciqtl6/image/upload/c_fill,g_face,w_240,h_240,q_auto,f_auto/v17/hopetsit/a.jpg');
  });
  test('Google et coupe-circuit : adresse inchangée', () => {
    expect(mapThumb0912('https://lh3.googleusercontent.com/a/x=s96-c')).toBe('https://lh3.googleusercontent.com/a/x=s96-c');
    process.env.AVATAR_THUMB_0912 = 'off';
    const u = 'https://res.cloudinary.com/k/image/upload/v1/a.jpg';
    expect(mapThumb0912(u)).toBe(u);
  });
  test('la charge de la carte reçoit les vignettes', () => {
    const out = blankDeadInPayload({ members: [{ id: 1, avatar: 'https://res.cloudinary.com/k/image/upload/v1/a.jpg' }, { id: 2, avatar: '' }] });
    expect(out.members[0].avatar).toContain('w_240,h_240');
    expect(out.members[1].avatar).toBe('');
  });
});

describe('minorReason1012 — vrais signaux gardés', () => {
  test('route lente pour 3 comptes et connexion Apple/Google : restent à traiter', () => {
    expect(minorReason1012({ kind: 'network', accounts24h: 3, alone24h: 3, route: '/posts/media', screen: 'mes_demandes' })).toBe('');
    expect(minorReason1012({ kind: 'network', accounts24h: 3, code: 'SIGNIN_APPLE_FAILED', screen: 'connexion' })).toBe('');
  });
});

// 15/12/2026 (BOB, « 2 erreurs à traiter » de Daniel).
describe('1512 — appel sans compte, page regroupée « ×5 » pendant une coupure', () => {
  const { minorReason1012, networkVerdict0712 } = require('../src/services/appLog655');
  test('« jeton manquant » sans aucun compte = mineur ; avec un vrai compte, ou 10 téléphones = à traiter', () => {
    const r = { kind: 'bug', code: 'LOAD_FAILED', screen: 'demarrage', route: '', message: 'ApiException(-) jeton manquant', accounts24h: 5, userAccounts24h: 0 };
    expect(minorReason1012(r)).toBe('sans_compte');
    expect(minorReason1012({ ...r, userAccounts24h: 1 })).toBe('');
    expect(minorReason1012({ ...r, accounts24h: 10 })).toBe('');
    expect(minorReason1012({ ...r, message: 'ApiException(500) panne' })).toBe('');
  });
  const c = Date.UTC(2026, 11, 14, 18, 0); const MIN = 60000;
  const doc = (who, route, at, got) => ({ fp: route, who, at: new Date(at), createdAt: new Date(got), code: 'LOAD_FAILED', screen: 'x', route, message: 'ApiTimeoutException' });
  test('même envoi avec 3 autres pages en panne : téléphone coupé, même si la page regroupée a une heure plus ancienne', () => {
    const docs = [];
    for (const who of ['a', 'b', 'c']) {
      docs.push(doc(who, '/bookings/my', c - 40 * MIN, c)); // « ×5 », datée du premier échec
      for (const r of ['/posts', '/friends', '/conversations/list']) docs.push(doc(who, r, c - MIN, c + 200));
    }
    expect(networkVerdict0712(docs).perFp.get('/bookings/my').alone).toBe(0);
  });
  test('une vraie route lente reste vue : le reste du téléphone répond (ou 2 autres pages seulement)', () => {
    const docs = [];
    for (const who of ['a', 'b', 'c']) {
      docs.push(doc(who, '/bookings/my', c - 40 * MIN, c));
      for (const r of ['/posts', '/friends']) docs.push(doc(who, r, c - MIN, c));
    }
    expect(networkVerdict0712(docs).perFp.get('/bookings/my').alone).toBe(3);
    expect(networkVerdict0712(['a', 'b', 'c'].map((w) => doc(w, '/bookings/my', c, c))).perFp.get('/bookings/my').alone).toBe(3);
  });
});
