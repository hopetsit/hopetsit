// 663 (lot FORMULAIRE, essai de Daniel du 12/12/2026) — départ de promenade déjà passé refusé, correction
// proposée, gardes et « jour seul » intacts, pas de deuxième annonce au renvoi, fuseau du lieu.
// VRAIE base Mongo en mémoire, vrais gestionnaires, zone fictive, aucun réseau.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');

jest.mock('../src/services/translationService', () => ({
  translateToAll: jest.fn(async (text) => ({ translations: { fr: text }, sourceLanguage: 'fr' })),
}));
jest.mock('../src/services/notificationService', () => ({ createNotificationSafe: jest.fn(async () => null) }));
jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => null) }));
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn() }) }));
jest.mock('../src/services/cloudinary', () => ({
  uploadMedia: jest.fn(async () => ({ url: 'https://example.test/p.jpg', secure_url: 'https://example.test/p.jpg', public_id: 'p', publicId: 'p' })),
}));
jest.mock('../src/services/contentModerationService', () => ({ rejectIfUnsafe: jest.fn(async () => null) }));

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const past = require('../src/utils/pastStart663');

let mongo;
let Post;
let postController;
let ownerId;

const mockRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn((b) => { res.body = b; return res; });
  return res;
};

const iso = (msFromNow) => new Date(Date.now() + msFromNow).toISOString();
const MIN = 60000;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  Post = require('../src/models/Post');
  const Owner = require('../src/models/Owner');
  postController = require('../src/controllers/postController');
  const r = await Owner.collection.insertOne({
    name: 'Formulaire 663', email: 'form663@example.test', language: 'fr', currency: 'EUR',
    location: { type: 'Point', coordinates: [-30, -35], city: 'Zone test' },
  });
  ownerId = r.insertedId.toString();
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  delete process.env.PAST_START_663;
  delete process.env.PAST_START_663_ALL;
  delete process.env.PAST_START_663_GRACE_S;
  delete process.env.PAST_START_663_LEGACY_TOLERANCE_MIN;
  delete process.env.PAST_START_663_DAYONLY;
  delete process.env.PAST_START_663_UPDATE;
  await Post.deleteMany({});
});

const APP663 = { 'x-app-version': '23.1.625+663', 'x-app-platform': 'ios' };
const APP662 = { 'x-app-version': '23.1.624+662', 'x-app-platform': 'ios' };

const publish = async (extra, headers = APP663) => {
  const res = mockRes();
  await postController.createPost({ user: { id: ownerId, role: 'owner' }, headers, body: {
    body: 'Promenade 663', serviceTypes: ['dog_walking'], serviceLocation: 'pickup',
    walkDurationMinutes: 60, dateMode: 'exact', dayOnly: false,
    location: { city: 'Zone test', lat: -35, lng: -30 }, ...extra,
  } }, res);
  return res;
};

describe('pastStart663 — règle pure', () => {
  const now = new Date('2026-12-12T14:53:03.000Z');

  test('cas réel du 12/12 : début 14:52:00 publié à 14:53:03 → refusé', () => {
    expect(past.isPastStart({ startDate: '2026-12-12T14:52:00.000Z', dayOnly: false }, ['dog_walking'], now)).toBe(true);
  });

  test('tolérance de 30 s (horloge du téléphone) ; au-delà refusé', () => {
    expect(past.isPastStart({ startDate: '2026-12-12T14:52:40.000Z', dayOnly: false }, ['dog_walking'], now)).toBe(false);
    expect(past.isPastStart({ startDate: '2026-12-12T14:52:30.000Z', dayOnly: false }, ['dog_walking'], now)).toBe(true);
  });

  test('jour seul et minuit UTC sans heure : jamais refusés (aujourd\'hui reste permis)', () => {
    expect(past.isPastStart({ startDate: '2026-12-12T00:00:00.000Z', dayOnly: true }, ['dog_walking'], now)).toBe(false);
    expect(past.isPastStart({ startDate: '2026-12-12T00:00:00.000Z', dayOnly: null }, ['dog_walking'], now)).toBe(false);
    // dayOnly inconnu mais vraie heure (ancienne app) : contrôlé.
    expect(past.isPastStart({ startDate: '2026-12-12T09:00:00.000Z' }, ['dog_walking'], now)).toBe(true);
  });

  test('gardes non concernées par défaut ; PAST_START_663_ALL=on les inclut', () => {
    const p = { startDate: '2026-12-12T08:00:00.000Z', dayOnly: false };
    expect(past.isPastStart(p, ['pet_sitting'], now)).toBe(false);
    process.env.PAST_START_663_ALL = 'on';
    expect(past.isPastStart(p, ['pet_sitting'], now)).toBe(true);
  });

  test('dates à prévoir / approximatives : jamais refusées', () => {
    expect(past.isPastStart({ dateMode: 'tbd', startDate: null }, ['dog_walking'], now)).toBe(false);
    expect(past.isPastStart({ dateMode: 'approx', startDate: '2026-12-12T09:00:00.000Z', dayOnly: false }, ['dog_walking'], now)).toBe(false);
  });

  test('coupe-circuit PAST_START_663=off', () => {
    process.env.PAST_START_663 = 'off';
    expect(past.isPastStart({ startDate: '2026-12-12T14:00:00.000Z', dayOnly: false }, ['dog_walking'], now)).toBe(false);
  });

  test('correction proposée = maintenant + 15 min, arrondi aux 5 minutes suivantes', () => {
    expect(past.suggestedStart(now).toISOString()).toBe('2026-12-12T15:10:00.000Z');
    expect(past.suggestedStart(new Date('2026-12-12T23:50:00.000Z')).toISOString()).toBe('2026-12-13T00:05:00.000Z');
  });

  // 663 (FINITIONS, relevé par LEO) — avant : secondes coupées AVANT l'arrondi → 15:05:30 + 15 min = 15:20:30 → 15:20,
  // alors que l'app et le site disent 15:25. Règle unique : la minute entamée compte, puis 5 minutes supérieures.
  test('« Dès que possible » identique à l\'app et au site (secondes entamées comptées), 1 440 instants', () => {
    expect(past.suggestedStart(new Date('2026-12-12T15:05:30.000Z')).toISOString()).toBe('2026-12-12T15:25:00.000Z');
    expect(past.suggestedStart(new Date('2026-12-12T15:05:00.000Z')).toISOString()).toBe('2026-12-12T15:20:00.000Z');
    expect(past.suggestedStart(new Date('2026-12-12T15:05:00.001Z')).toISOString()).toBe('2026-12-12T15:25:00.000Z');
    expect(past.suggestedStart(new Date('2026-12-12T23:45:59.000Z')).toISOString()).toBe('2026-12-13T00:05:00.000Z');
    // Copie conforme de roundUp5_663 (frontend/lib/utils/slot663.dart = website/src/lib/slot663.ts), en UTC.
    const appRule = (now) => {
      const t = new Date(now.getTime() + 15 * MIN);
      const base = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes());
      const extra = t.getUTCSeconds() > 0 || t.getUTCMilliseconds() > 0 ? 1 : 0;
      const m = t.getUTCMinutes() + extra;
      const up = (5 - (m % 5)) % 5;
      return new Date(base + (extra + up) * MIN);
    };
    let n = 0;
    for (let i = 0; i < 1440; i += 1) {
      const t = new Date(Date.UTC(2026, 11, 12, 13, 0, 0) + i * 37 * 1000 + (i % 7) * 13);
      expect(past.suggestedStart(t).toISOString()).toBe(appRule(t).toISOString());
      n += 1;
    }
    expect(n).toBe(1440);
  });

  test('message dans les 9 langues, anglais sinon', () => {
    for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl']) expect(past.MESSAGES[l]).toBeTruthy();
    expect(past.pastStartResponse({ language: 'es' }, now).error).toBe(past.MESSAGES.es);
    expect(past.pastStartResponse({ language: 'xx' }, now).error).toBe(past.MESSAGES.en);
    expect(past.pastStartResponse({ language: 'fr' }, now).code).toBe('START_IN_PAST');
  });
});

describe('createPost — départ passé (vraie base)', () => {
  test('app 663 : départ passé d\'une minute → 400 START_IN_PAST, rien en base', async () => {
    const res = await publish({ startDate: iso(-63 * 1000), endDate: iso(-63 * 1000 + 60 * MIN) });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body.code).toBe('START_IN_PAST');
    expect(res.body.error).toBe(past.MESSAGES.fr);
    expect(new Date(res.body.suggestedStart).getTime()).toBeGreaterThan(Date.now() + 14 * MIN);
    expect(await Post.countDocuments({})).toBe(0);
  });

  test('app 662 (essai réel : « maintenant » publié 63 s plus tard) → ACCEPTÉE et recalée sur « dès que possible »',
    async () => {
      const t0 = Date.now();
      const res = await publish({ startDate: iso(-63 * 1000), endDate: iso(-63 * 1000 + 60 * MIN) }, APP662);
      expect(res.status).toHaveBeenCalledWith(201);
      const p = await Post.findOne({}).lean();
      const start = new Date(p.startDate).getTime();
      expect(start).toBeGreaterThanOrEqual(t0 + 15 * MIN - 1000);
      expect(start).toBeLessThanOrEqual(t0 + 21 * MIN);
      expect(new Date(p.startDate).getUTCMinutes() % 5).toBe(0);
      expect(new Date(p.endDate).getTime() - start).toBe(60 * MIN); // même durée
    });

  test('site / en-tête absent : même recalage ; app 663 : refus avec le code', async () => {
    const site = await publish({ startDate: iso(-5 * MIN), endDate: iso(55 * MIN) }, {});
    expect(site.status).toHaveBeenCalledWith(201);
    await Post.deleteMany({});
    const app = await publish({ startDate: iso(-5 * MIN), endDate: iso(55 * MIN) }, APP663);
    expect(app.status).toHaveBeenCalledWith(400);
    expect(app.body.code).toBe('START_IN_PAST');
  });

  test('app 662 : départ FRANCHEMENT passé (> 15 min) → refusé aussi', async () => {
    const res = await publish({ startDate: iso(-20 * MIN), endDate: iso(40 * MIN) }, APP662);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body.code).toBe('START_IN_PAST');
    expect(await Post.countDocuments({})).toBe(0);
  });

  test('PAST_START_663_LEGACY_TOLERANCE_MIN=0 → plus de recalage, refus pour tous', async () => {
    process.env.PAST_START_663_LEGACY_TOLERANCE_MIN = '0';
    const res = await publish({ startDate: iso(-2 * MIN), endDate: iso(58 * MIN) }, APP662);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('promenade dans 30 min → publiée (201)', async () => {
    const res = await publish({ startDate: iso(30 * MIN), endDate: iso(90 * MIN) });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(await Post.countDocuments({})).toBe(1);
  });

  test('promenade « jour seul » d\'aujourd\'hui → publiée (minuit UTC, dayOnly)', async () => {
    const d = new Date().toISOString().slice(0, 10);
    const res = await publish({ startDate: `${d}T00:00:00.000Z`, endDate: `${d}T00:00:00.000Z`, dayOnly: true, startDay: d, endDay: d });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('garde commencée ce matin (vraie heure) → toujours publiée (gardes non touchées)', async () => {
    const res = await publish({
      serviceTypes: ['pet_sitting'], serviceLocation: 'at_sitter', walkDurationMinutes: undefined,
      startDate: iso(-2 * 60 * MIN), endDate: iso(48 * 60 * MIN),
    });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('coupe-circuit PAST_START_663=off → la promenade passée repart comme avant', async () => {
    process.env.PAST_START_663 = 'off';
    const res = await publish({ startDate: iso(-5 * MIN), endDate: iso(55 * MIN) });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('renvoi après une coupure (même demande) → 409 DUPLICATE_REQUEST avec existingPostId, une seule annonce', async () => {
    // 24/12 (BOB) — les deux envois doivent tomber le MÊME jour (heure universelle), comme le dit le cas. Entre 23 h 17 et
    // 23 h 20 UTC, « dans 40 min » et « dans 43 min » encadraient minuit : le serveur y voit deux jours, donc deux demandes,
    // et ce test rougissait trois minutes par jour. On décale alors le départ de 10 minutes.
    const jour = (m) => iso(m * MIN).slice(0, 10);
    const d0 = jour(40) === jour(43) ? 40 : 50;
    const body = { startDate: iso(d0 * MIN), endDate: iso((d0 + 60) * MIN) };
    const first = await publish(body);
    expect(first.status).toHaveBeenCalledWith(201);
    const id = String(first.body.post.id || first.body.post._id);
    // « Dès que possible » recalculé au renvoi : quelques minutes plus tard, même jour.
    const again = await publish({ startDate: iso((d0 + 3) * MIN), endDate: iso((d0 + 63) * MIN) });
    expect(again.status).toHaveBeenCalledWith(409);
    expect(again.body.code).toBe('DUPLICATE_REQUEST');
    expect(again.body.existingPostId).toBe(id);
    expect(await Post.countDocuments({})).toBe(1);
  });
});

// ─── 663 (FINITIONS) — « jour seul » + heure (formulaire court du site) et modification d'une demande ───
const PEGO = { city: 'Pego', lat: 38.8429, lng: -0.0585 }; // fuseau Europe/Paris
const wallParis = (ms) => {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const g = (t) => parts.find((x) => x.type === t).value;
  return { day: `${g('year')}-${g('month')}-${g('day')}`, hm: `${String(Number(g('hour')) % 24).padStart(2, '0')}:${g('minute')}` };
};
const dayOnlyAt = (ms) => {
  const w = wallParis(ms);
  return { startDate: `${w.day}T00:00:00.000Z`, endDate: `${w.day}T00:00:00.000Z`, dayOnly: true, startDay: w.day, endDay: w.day, timeFrom: w.hm, location: PEGO };
};

describe('663 FINITIONS — « jour seul » + heure de départ (règle pure)', () => {
  const now = new Date('2026-12-12T14:53:03.000Z'); // 15 h 53 à Pego
  const base = { dayOnly: true, startDate: '2026-12-12T00:00:00.000Z', startDay: '2026-12-12', location: PEGO, dateMode: 'exact' };
  const legacy = { headers: { 'x-app-version': '23.1.624+662' } };
  const strict = { headers: { 'x-app-version': '23.1.625+663' } };

  test('départ réel = jour + heure au fuseau du lieu', () => {
    const dt = past.dayOnlyTimedStart({ ...base, timeFrom: '15:30' }, ['dog_walking'], null);
    expect(dt.instant.toISOString()).toBe('2026-12-12T14:30:00.000Z');
    expect(['Europe/Paris', 'Europe/Madrid']).toContain(dt.tz); // 663 (G6) — vrai fuseau du lieu : même heure que Paris
    expect(past.dayOnlyTimedStart({ ...base, timeFrom: '' }, ['dog_walking'], null)).toBeNull(); // pas d'heure : jour seul
    expect(past.dayOnlyTimedStart({ ...base, dayOnly: false, timeFrom: '15:30' }, ['dog_walking'], null)).toBeNull();
    expect(past.dayOnlyTimedStart({ ...base, timeFrom: '15:30' }, ['pet_sitting'], null)).toBeNull(); // gardes non touchées
  });

  test('app 663 : 15:30 publié à 15:53 → refus START_IN_PAST ; 16:30 → ok', () => {
    const r = past.resolvePastStart({ payload: { ...base, timeFrom: '15:30' }, services: ['dog_walking'], owner: { language: 'fr' }, req: strict, now });
    expect(r.action).toBe('refuse');
    expect(r.body.code).toBe('START_IN_PAST');
    expect(past.resolvePastStart({ payload: { ...base, timeFrom: '16:30' }, services: ['dog_walking'], owner: null, req: strict, now }).action).toBe('ok');
    expect(past.checkPastStart({ payload: { ...base, timeFrom: '15:30' }, services: ['dog_walking'], owner: null, now })).toMatchObject({ code: 'START_IN_PAST' });
  });

  test('site / app < 663 : retard ≤ 15 min → heure recalée sur « dès que possible » (heure du lieu), fin décalée', () => {
    const payload = { ...base, timeFrom: '15:45', timeTo: '16:45' };
    const r = past.resolvePastStart({ payload, services: ['dog_walking'], owner: null, req: legacy, now });
    expect(r.action).toBe('shift');
    expect(payload.timeFrom).toBe('16:10'); // 15:53:03 + 15 min → 16:08:03 → 16:10
    expect(payload.timeTo).toBe('17:10');
    expect(payload.startDay).toBe('2026-12-12'); // le jour ne change pas
    const site = { ...base, timeFrom: '15:45' };
    expect(past.resolvePastStart({ payload: site, services: ['dog_walking'], owner: null, req: {}, now }).action).toBe('shift');
    // retard > 15 min : refus pour tout le monde
    expect(past.resolvePastStart({ payload: { ...base, timeFrom: '15:30' }, services: ['dog_walking'], owner: null, req: legacy, now }).action).toBe('refuse');
  });

  test('recalage qui changerait de jour (vers minuit) → refus', () => {
    const late = new Date('2026-12-12T22:50:00.000Z'); // 23 h 50 à Pego
    const r = past.resolvePastStart({ payload: { ...base, timeFrom: '23:45' }, services: ['dog_walking'], owner: null, req: legacy, now: late });
    expect(r.action).toBe('refuse');
  });

  test('coupe-circuits : PAST_START_663_DAYONLY=off et PAST_START_663=off', () => {
    process.env.PAST_START_663_DAYONLY = 'off';
    expect(past.resolvePastStart({ payload: { ...base, timeFrom: '15:30' }, services: ['dog_walking'], owner: null, req: strict, now }).action).toBe('ok');
    delete process.env.PAST_START_663_DAYONLY;
    process.env.PAST_START_663 = 'off';
    expect(past.resolvePastStart({ payload: { ...base, timeFrom: '15:30' }, services: ['dog_walking'], owner: null, req: strict, now }).action).toBe('ok');
  });
});

describe('663 FINITIONS — createPost « jour seul » + heure (vraie base)', () => {
  test('app 663 : jour seul + heure passée d\'une heure → 400, rien en base', async () => {
    const res = await publish({ ...dayOnlyAt(Date.now() - 60 * MIN) });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body.code).toBe('START_IN_PAST');
    expect(await Post.countDocuments({})).toBe(0);
  });

  test('site (sans en-tête) : jour seul + heure passée de 5 min → publiée, heure recalée', async () => {
    const t0 = Date.now();
    const target = wallParis(t0 + 25 * MIN);
    const body = dayOnlyAt(t0 - 5 * MIN);
    const res = await publish(body, {});
    if (target.day !== body.startDay) { expect(res.status).toHaveBeenCalledWith(400); return; } // test lancé vers minuit
    expect(res.status).toHaveBeenCalledWith(201);
    const p = await Post.findOne({}).lean();
    expect(p.dayOnly).toBe(true);
    expect(p.timeFrom).not.toBe(body.timeFrom);
    expect(Number(p.timeFrom.slice(3)) % 5).toBe(0);
    expect(p.timeFrom > wallParis(t0 + 14 * MIN).hm || wallParis(t0 + 14 * MIN).day !== body.startDay).toBe(true);
  });

  test('jour seul + heure à venir → publiée telle quelle', async () => {
    const body = dayOnlyAt(Date.now() + 2 * 60 * MIN);
    const res = await publish(body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect((await Post.findOne({}).lean()).timeFrom).toBe(body.timeFrom);
  });
});

describe('663 FINITIONS — updatePost : même contrôle quand le jour ou l\'heure change (vraie base)', () => {
  const edit = async (id, body, headers = APP663) => {
    const res = mockRes();
    await postController.updatePost({ params: { id }, user: { id: ownerId, role: 'owner' }, headers, body }, res);
    return res;
  };
  const created = async () => {
    const res = await publish({ startDate: iso(60 * MIN), endDate: iso(120 * MIN), location: PEGO });
    expect(res.status).toHaveBeenCalledWith(201);
    return String(res.body.post.id || res.body.post._id);
  };

  test('app 663 : départ déplacé 10 min dans le passé → 400 START_IN_PAST, demande inchangée', async () => {
    const id = await created();
    const before = (await Post.findById(id).lean()).startDate.getTime();
    const res = await edit(id, { startDate: iso(-10 * MIN), endDate: iso(50 * MIN), dayOnly: false });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body.code).toBe('START_IN_PAST');
    expect((await Post.findById(id).lean()).startDate.getTime()).toBe(before);
  });

  test('app 662 : retard de 3 min → enregistré mais recalé sur « dès que possible » (même durée)', async () => {
    const id = await created();
    const t0 = Date.now();
    const res = await edit(id, { startDate: iso(-3 * MIN), endDate: iso(57 * MIN), dayOnly: false }, APP662);
    expect(res.status).not.toHaveBeenCalledWith(400);
    const p = await Post.findById(id).lean();
    expect(p.startDate.getTime()).toBeGreaterThanOrEqual(t0 + 15 * MIN - 1000);
    expect(p.endDate.getTime() - p.startDate.getTime()).toBe(60 * MIN);
  });

  test('jour seul + heure passée en modification → 400', async () => {
    const id = await created();
    const res = await edit(id, { ...dayOnlyAt(Date.now() - 60 * MIN) });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.body.code).toBe('START_IN_PAST');
  });

  test('demande déjà commencée : modifier autre chose que le créneau reste permis', async () => {
    const id = await created();
    await Post.updateOne({ _id: id }, { $set: { startDate: new Date(Date.now() - 20 * MIN), endDate: new Date(Date.now() + 40 * MIN) } });
    const res = await edit(id, { notes: 'Laisse-le renifler.' });
    expect(res.status).not.toHaveBeenCalledWith(400);
    expect((await Post.findById(id).lean()).notes).toBe('Laisse-le renifler.');
  });

  test('coupe-circuit PAST_START_663_UPDATE=off → la modification passe comme avant', async () => {
    const id = await created();
    process.env.PAST_START_663_UPDATE = 'off';
    const res = await edit(id, { startDate: iso(-10 * MIN), endDate: iso(50 * MIN), dayOnly: false });
    expect(res.status).not.toHaveBeenCalledWith(400);
  });
});

describe('fuseau du lieu', () => {
  test('Pego (Espagne) : « Europe/Paris » enregistré = même décalage que Madrid (hiver et été)', () => {
    const { timeZoneFor } = require('../src/services/plushService607');
    const tz = timeZoneFor(38.8429, -0.0585);
    expect(tz).toBe('Europe/Paris');
    const fmt = (zone, d) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
    for (const d of [new Date('2026-12-12T14:52:00Z'), new Date('2026-07-12T14:52:00Z')]) {
      expect(fmt(tz, d)).toBe(fmt('Europe/Madrid', d));
    }
    expect(fmt(tz, new Date('2026-12-12T14:52:00Z'))).toBe('15:52');
  });
});
