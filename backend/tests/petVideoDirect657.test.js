// 657 (07/12/2026) — vidéos de la galerie de l'animal : envoi direct au stockage (sign → envoi → attach).
// Vraies routes, Mongo en mémoire ; Cloudinary n'est jamais appelé : sa lecture (`api.resource`) et son effacement
// (`uploader.destroy`) sont remplacés, la signature est calculée par le vrai SDK.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_'.padEnd(64, 'x');
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'fa6e6fa345a9f83cb9f350828e1308f5cb9b7d7750202fb316dce12ed3702113';
process.env.CLOUDINARY_CLOUD_NAME = 'banc657';
process.env.CLOUDINARY_API_KEY = '123456789012345';
process.env.CLOUDINARY_API_SECRET = 'secret_de_test_657';

jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('express-rate-limit', () => () => (req, res, next) => next());

const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const cloudinary = require('cloudinary').v2;

let mongo; let app; let Pet; let svc; let Upload;
let destroyImpl = async () => ({ result: 'ok' });
const oid = () => new mongoose.Types.ObjectId();
const O = oid(); const OTHER = oid(); const S = oid();
let pet; let otherPet;
const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
const post = (path, id = O, role = 'owner', body = {}) => request(app).post(`/api/v1${path}`).set('Authorization', tok(id, role)).send(body);

let stored; // ce que « Cloudinary » dit du fichier
const destroyed = [];
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../src/app');
  Pet = require('../src/models/Pet');
  svc = require('../src/services/petVideoDirect657');
  const db = mongoose.connection.db;
  await db.collection('owners').insertMany([{ _id: O, name: 'Camille Durand', email: 'o@video657.test', status: 'active' }, { _id: OTHER, name: 'Autre', email: 'x@video657.test', status: 'active' }]);
  await db.collection('sitters').insertOne({ _id: S, name: 'Sarah', email: 's@video657.test', status: 'active' });
  pet = (await db.collection('pets').insertOne({ ownerId: O, petName: 'Rex', category: 'dog', videos: [] })).insertedId;
  otherPet = (await db.collection('pets').insertOne({ ownerId: OTHER, petName: 'Mia', category: 'cat', videos: [] })).insertedId;
  jest.spyOn(cloudinary.api, 'resource').mockImplementation(async (publicId) => {
    if (!stored) { const e = new Error('not found'); e.http_code = 404; throw { error: { http_code: 404, message: 'Resource not found' }, http_code: 404 }; }
    return { public_id: publicId, version: 1790000000, secure_url: `https://res.cloudinary.com/banc657/video/upload/v1790000000/${publicId}.mov`, ...stored };
  });
  Upload = require('../src/models/PetVideoUpload657');
  jest.spyOn(cloudinary.uploader, 'destroy').mockImplementation(async (id, opts) => { const r = await destroyImpl(id, opts); destroyed.push(id); return r; });
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 60000);
beforeEach(async () => {
  svc.resetLimits(); destroyed.length = 0; delete process.env.PET_VIDEO_DIRECT_657; delete process.env.PET_VIDEO_CLEANUP_657;
  destroyImpl = async () => ({ result: 'ok' });
  await Upload.deleteMany({});
  stored = { resource_type: 'video', type: 'upload', format: 'mov', bytes: 48 * 1024 * 1024, duration: 41.3, width: 1920, height: 1080, derived: [] };
  await Pet.collection.updateOne({ _id: pet }, { $set: { videos: [] } });
});

describe('POST /pets/:id/media/sign', () => {
  test('signature valable pour UN emplacement imposé, vidéo seulement ; le secret ne sort pas', async () => {
    const r = await post(`/pets/${pet}/media/sign`, O, 'owner', { kind: 'video' });
    expect(r.status).toBe(200);
    expect(r.body.uploadUrl).toBe('https://api.cloudinary.com/v1_1/banc657/video/upload');
    expect(r.body).toMatchObject({ method: 'POST', fileField: 'file', videos: 0, limits: { maxBytes: 60 * 1024 * 1024, maxMb: 60, maxSeconds: 60, maxVideos: 5 } });
    expect(r.body.publicId).toMatch(new RegExp(`^petsinsta/pets/${pet}/v657/v_[a-f0-9]{16}$`));
    const f = r.body.fields;
    expect(Object.keys(f).sort()).toEqual(['allowed_formats', 'api_key', 'eager', 'eager_async', 'overwrite', 'public_id', 'signature', 'timestamp']);
    expect(f).toMatchObject({ public_id: r.body.publicId, overwrite: 'false', allowed_formats: 'mp4,mov,m4v,webm', eager_async: 'true', eager: 'c_limit,h_1280,q_auto,vc_h264,w_1280/mp4', api_key: '123456789012345' });
    // La signature est celle que Cloudinary recalcule : tous les champs sauf api_key et signature, triés, + secret.
    const { signature, api_key: _k, ...signed } = f;
    const base = Object.keys(signed).sort().map((k) => `${k}=${signed[k]}`).join('&');
    expect(signature).toBe(require('crypto').createHash('sha1').update(base + process.env.CLOUDINARY_API_SECRET).digest('hex'));
    expect(JSON.stringify(r.body)).not.toContain('secret_de_test_657');
    expect(new Date(r.body.expiresAt).getTime() - Date.now()).toBeLessThanOrEqual(15 * 60 * 1000);
    expect(new Date(r.body.expiresAt).getTime() - Date.now()).toBeGreaterThan(14 * 60 * 1000);
    // Deux signatures = deux emplacements.
    const r2 = await post(`/pets/${pet}/media/sign`);
    expect(r2.body.publicId).not.toBe(r.body.publicId);
  });
  test('refus : sans jeton 401, gardien 403, animal d’un autre 404, identifiant illisible 400, autre chose qu’une vidéo 400', async () => {
    expect((await request(app).post(`/api/v1/pets/${pet}/media/sign`).send({})).status).toBe(401);
    expect((await post(`/pets/${pet}/media/sign`, S, 'sitter')).status).toBe(403);
    expect((await post(`/pets/${otherPet}/media/sign`)).body).toMatchObject({ code: 'PET_NOT_FOUND' });
    expect((await post(`/pets/${pet}/media/sign`, OTHER, 'owner')).status).toBe(404);
    const bad = await post('/pets/pas-un-id/media/sign');
    expect([bad.status, bad.body.code]).toEqual([400, 'INVALID_PET_ID']);
    const img = await post(`/pets/${pet}/media/sign`, O, 'owner', { kind: 'photo' });
    expect([img.status, img.body.code]).toEqual([400, 'VIDEO_ONLY']);
  });
  test('5 vidéos déjà là : 409 VIDEO_LIMIT ; 13e signature de l’heure : 429 TOO_MANY', async () => {
    await Pet.collection.updateOne({ _id: pet }, { $set: { videos: Array.from({ length: 5 }, (_, i) => ({ url: `u${i}`, publicId: `p${i}` })) } });
    const full = await post(`/pets/${pet}/media/sign`);
    expect([full.status, full.body.code, full.body.maxVideos]).toEqual([409, 'VIDEO_LIMIT', 5]);
    await Pet.collection.updateOne({ _id: pet }, { $set: { videos: [] } });
    for (let i = 0; i < 12; i += 1) expect((await post(`/pets/${pet}/media/sign`)).status).toBe(200); // eslint-disable-line no-await-in-loop
    const many = await post(`/pets/${pet}/media/sign`);
    expect([many.status, many.body.code]).toEqual([429, 'TOO_MANY']);
    expect(many.body.retryAfterSeconds).toBeGreaterThan(0);
  });
  test('coupe-circuit PET_VIDEO_DIRECT_657=off : 404 DIRECT_UPLOAD_OFF sur les deux routes, ancienne voie intacte', async () => {
    process.env.PET_VIDEO_DIRECT_657 = 'off';
    expect((await post(`/pets/${pet}/media/sign`)).body).toMatchObject({ code: 'DIRECT_UPLOAD_OFF' });
    expect((await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: 'x.y' })).body).toMatchObject({ code: 'DIRECT_UPLOAD_OFF' });
    // PUT /pets/:id/media (apps 654-656) répond toujours : ici une suppression sans cible, 200 et rien ne change.
    const old = await request(app).put(`/api/v1/pets/${pet}/media`).set('Authorization', tok(O, 'owner')).send({ action: 'delete', mediaType: 'video', publicId: 'inexistant' });
    expect(old.status).toBe(200);
  });
});

describe('POST /pets/:id/media/attach', () => {
  const signed = async () => (await post(`/pets/${pet}/media/sign`)).body;
  test('fichier présent et dans les limites : ajouté à pet.videos, relu par GET /pets/:id', async () => {
    const s = await signed();
    const r = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken });
    expect(r.status).toBe(200);
    expect(cloudinary.api.resource).toHaveBeenLastCalledWith(s.publicId, { resource_type: 'video', type: 'upload', media_metadata: true });
    expect(r.body).toMatchObject({ alreadyAttached: false, videos: 1, processing: true, bytes: 48 * 1024 * 1024, seconds: 41.3 });
    expect(r.body.video.publicId).toBe(s.publicId);
    // 48 Mo, version 720p encore en fabrication : l'adresse enregistrée est QUAND MÊME la version mp4 / H.264
    // (lisible partout), jamais l'original .mov ; l'original est donné à part, pour dépanner.
    expect(r.body.playUrl).toBe(`https://res.cloudinary.com/banc657/video/upload/c_limit,h_1280,q_auto,vc_h264,w_1280/v1790000000/${s.publicId}.mp4`);
    expect(r.body.video.url).toBe(r.body.playUrl);
    expect(r.body.originalUrl).toBe(`https://res.cloudinary.com/banc657/video/upload/v1790000000/${s.publicId}.mov`);
    // La signature demandait exactement cette version au stockage : même transformation des deux côtés.
    expect(r.body.playUrl).toContain(s.fields.eager.split('/')[0]);
    expect(r.body.thumbUrl).toMatch(/\.jpg$/);
    const doc = await Pet.findById(pet).lean();
    expect(doc.videos).toHaveLength(1);
    expect(doc.videos[0]).toMatchObject({ publicId: s.publicId, url: r.body.video.url });
    const get = await request(app).get(`/api/v1/pets/${pet}`).set('Authorization', tok(O, 'owner'));
    expect(JSON.stringify(get.body)).toContain(s.publicId);
    // Un lecteur sans réservation payée ne reçoit aucune vidéo (règle petPrivate655 inchangée).
    const stranger = await request(app).get(`/api/v1/pets/${pet}`).set('Authorization', tok(S, 'sitter'));
    expect(JSON.stringify(stranger.body)).not.toContain(s.publicId);
  });
  test('petite vidéo, ou version 720p déjà prête : l’adresse enregistrée est la version mp4 720p', async () => {
    stored = { ...stored, bytes: 12 * 1024 * 1024, format: 'mp4' };
    const a = await signed();
    const ra = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: a.uploadToken });
    expect(ra.body).toMatchObject({ processing: false });
    expect(ra.body.video.url).toBe(ra.body.playUrl);
    stored = { ...stored, bytes: 55 * 1024 * 1024, derived: [{ format: 'mp4', transformation: 'c_limit,h_1280,q_auto,vc_h264,w_1280' }] };
    const b = await signed();
    const rb = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: b.uploadToken });
    expect(rb.body).toMatchObject({ processing: false, videos: 2 });
    expect(rb.body.video.url).toMatch(/c_limit,h_1280,q_auto,vc_h264,w_1280\/.*\.mp4$/);
  });
  test('rejouée : même réponse, pas de doublon, rien d’effacé', async () => {
    const s = await signed();
    await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken });
    const again = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken });
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ alreadyAttached: true, videos: 1 });
    expect((await Pet.findById(pet).lean()).videos).toHaveLength(1);
    expect(destroyed).toEqual([]);
  });
  test.each([
    ['plus de 60 Mo', { bytes: 60 * 1024 * 1024 + 1 }, 413, 'VIDEO_TOO_LARGE'],
    ['plus de 60 s', { duration: 75 }, 422, 'VIDEO_TOO_LONG'],
    ['une image envoyée comme vidéo', { resource_type: 'image' }, 422, 'NOT_A_VIDEO'],
    ['un son sans image', { width: 0, height: 0, is_audio: true }, 422, 'NOT_A_VIDEO'],
    ['durée illisible', { duration: undefined }, 422, 'NOT_A_VIDEO'],
    ['format refusé', { format: 'avi' }, 422, 'FORMAT_REFUSED'],
  ])('hors limites (%s) : refusé, fichier effacé du stockage, rien d’ajouté', async (_, over, status, code) => {
    stored = { ...stored, ...over };
    const s = await signed();
    const r = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken });
    expect([r.status, r.body.code]).toEqual([status, code]);
    expect(destroyed).toEqual([s.publicId]);
    expect((await Pet.findById(pet).lean()).videos).toHaveLength(0);
  });
  test('60 s pile et 60 Mo pile : acceptés', async () => {
    stored = { ...stored, bytes: 60 * 1024 * 1024, duration: 60.4 };
    const s = await signed();
    expect((await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken })).status).toBe(200);
  });
  test('fichier jamais arrivé au stockage : 404 FILE_NOT_FOUND, rien d’ajouté ni d’effacé', async () => {
    const s = await signed();
    stored = null;
    const r = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken });
    expect([r.status, r.body.code]).toEqual([404, 'FILE_NOT_FOUND']);
    expect(destroyed).toEqual([]);
  });
  test('jeton : absent, falsifié, d’un autre animal, d’un autre propriétaire, expiré', async () => {
    const s = await signed();
    expect((await post(`/pets/${pet}/media/attach`, O, 'owner', {})).body.code).toBe('INVALID_TOKEN');
    const [p, m] = s.uploadToken.split('.');
    expect((await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: `${p}.${m.slice(0, -2)}AA` })).body.code).toBe('INVALID_TOKEN');
    // Charge modifiée (autre emplacement) avec l'ancienne empreinte : refusée.
    const forged = Buffer.from(JSON.stringify({ p: String(pet), o: String(O), i: 'presentation_videos_655/owner_x', e: Date.now() + 60000 })).toString('base64url');
    expect((await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: `${forged}.${m}` })).body.code).toBe('INVALID_TOKEN');
    // Jeton valable mais pour un autre animal / un autre propriétaire.
    const otherTok = svc.makeToken({ petId: otherPet, ownerId: OTHER, publicId: `${svc.folderFor(otherPet)}/v_abc`, exp: Date.now() + 60000 });
    const mm = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: otherTok });
    expect([mm.status, mm.body.code]).toEqual([403, 'TOKEN_MISMATCH']);
    const stolen = await post(`/pets/${pet}/media/attach`, OTHER, 'owner', { uploadToken: s.uploadToken });
    expect([stolen.status, stolen.body.code]).toEqual([403, 'TOKEN_MISMATCH']);
    // Jeton signé par le serveur mais pour un emplacement hors du dossier de l'animal : refusé.
    const outside = svc.makeToken({ petId: pet, ownerId: O, publicId: 'petsinsta/pets/autre/v657/v_abc', exp: Date.now() + 60000 });
    expect((await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: outside })).body.code).toBe('INVALID_TOKEN');
    const old = svc.makeToken({ petId: pet, ownerId: O, publicId: `${svc.folderFor(pet)}/v_abc`, exp: Date.now() - 1000 });
    const exp = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: old });
    expect([exp.status, exp.body.code]).toEqual([410, 'SIGNATURE_EXPIRED']);
    expect((await Pet.findById(pet).lean()).videos).toHaveLength(0);
  });
  test('6e vidéo : 409 VIDEO_LIMIT et fichier effacé, même avec une signature obtenue avant', async () => {
    const s = await signed(); // obtenue alors qu'il y avait de la place
    await Pet.collection.updateOne({ _id: pet }, { $set: { videos: Array.from({ length: 5 }, (_, i) => ({ url: `u${i}`, publicId: `p${i}` })) } });
    const r = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken });
    expect([r.status, r.body.code]).toEqual([409, 'VIDEO_LIMIT']);
    expect(destroyed).toEqual([s.publicId]);
    expect((await Pet.findById(pet).lean()).videos).toHaveLength(5);
  });
  test('deux rattachements en même temps de deux fichiers quand il reste UNE place : un seul passe', async () => {
    await Pet.collection.updateOne({ _id: pet }, { $set: { videos: Array.from({ length: 4 }, (_, i) => ({ url: `u${i}`, publicId: `p${i}` })) } });
    const a = await signed(); const b = await signed();
    const [ra, rb] = await Promise.all([a, b].map((s) => post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken })));
    expect([ra.status, rb.status].sort()).toEqual([200, 409]);
    expect((await Pet.findById(pet).lean()).videos).toHaveLength(5);
  });
});

describe('complément B de BOB — trace des envois et nettoyage des fichiers jamais rattachés', () => {
  const H = 3600 * 1000;
  const signedAt = async (agoMs) => {
    const s = (await post(`/pets/${pet}/media/sign`)).body;
    await Upload.updateOne({ publicId: s.publicId }, { $set: { signedAt: new Date(Date.now() - agoMs) } });
    return s;
  };
  const stateOf = async (publicId) => (await Upload.findOne({ publicId }).lean());

  test('chaque signature est notée : animal, propriétaire, emplacement, état « signed »', async () => {
    const s = (await post(`/pets/${pet}/media/sign`)).body;
    const d = await stateOf(s.publicId);
    expect(d).toMatchObject({ publicId: s.publicId, state: 'signed', stored: true, cleanTries: 0 });
    expect(String(d.petId)).toBe(String(pet));
    expect(String(d.ownerId)).toBe(String(O));
    expect(Date.now() - new Date(d.signedAt).getTime()).toBeLessThan(5000);
    // Une signature refusée (6e vidéo, mauvais animal) ne laisse aucune trace.
    await post(`/pets/${otherPet}/media/sign`);
    expect(await Upload.countDocuments({})).toBe(1);
  });
  test('rattachée → « attached » ; refusée → « rejected » avec son code, fichier effacé', async () => {
    const a = (await post(`/pets/${pet}/media/sign`)).body;
    await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: a.uploadToken });
    expect(await stateOf(a.publicId)).toMatchObject({ state: 'attached', stored: true });
    stored = { ...stored, duration: 300 };
    const b = (await post(`/pets/${pet}/media/sign`)).body;
    await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: b.uploadToken });
    expect(await stateOf(b.publicId)).toMatchObject({ state: 'rejected', rejectCode: 'VIDEO_TOO_LONG', stored: false });
  });
  test('orphelin de 3 h : effacé du stockage ; orphelin de 10 min : gardé ; rattaché : JAMAIS effacé, même vieux', async () => {
    const old = await signedAt(3 * H);
    const young = await signedAt(10 * 60 * 1000);
    const kept = await signedAt(5 * H);
    await Upload.updateOne({ publicId: kept.publicId }, { $set: { signedAt: new Date() } });
    await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: kept.uploadToken });
    await Upload.updateOne({ publicId: kept.publicId }, { $set: { signedAt: new Date(Date.now() - 5 * H) } });
    destroyed.length = 0;
    const out = await svc.cleanupOrphans657();
    expect(out).toMatchObject({ examined: 1, cleaned: 1, notFound: 0, keptAttached: 0, errors: 0 });
    expect(destroyed).toEqual([old.publicId]);
    expect(cloudinary.uploader.destroy).toHaveBeenLastCalledWith(old.publicId, { resource_type: 'video', invalidate: true });
    expect(await stateOf(old.publicId)).toMatchObject({ state: 'cleaned', stored: false, cleanFound: true });
    expect((await stateOf(old.publicId)).cleanedAt).toBeInstanceOf(Date);
    expect(await stateOf(young.publicId)).toMatchObject({ state: 'signed', stored: true, cleanedAt: null });
    expect(await stateOf(kept.publicId)).toMatchObject({ state: 'attached' });
    expect((await Pet.findById(pet).lean()).videos.map((v) => v.publicId)).toEqual([kept.publicId]);
    // Un 2e passage ne retouche à rien.
    destroyed.length = 0;
    expect(await svc.cleanupOrphans657()).toMatchObject({ examined: 0, cleaned: 0 });
    expect(destroyed).toEqual([]);
  });
  test('dernière vérification : un fichier noté « signed » mais présent sur une fiche est gardé et corrigé en « attached »', async () => {
    const s = await signedAt(4 * H);
    await Pet.collection.updateOne({ _id: pet }, { $push: { videos: { url: 'https://res.cloudinary.com/x.mp4', publicId: s.publicId, uploadedAt: new Date() } } });
    const out = await svc.cleanupOrphans657();
    expect(out).toMatchObject({ examined: 1, cleaned: 0, keptAttached: 1 });
    expect(destroyed).toEqual([]);
    expect(await stateOf(s.publicId)).toMatchObject({ state: 'attached', stored: true });
  });
  test('fichier jamais arrivé au stockage : noté nettoyé sans rien effacer', async () => {
    const s = await signedAt(3 * H);
    destroyImpl = async () => ({ result: 'not found' });
    expect(await svc.cleanupOrphans657()).toMatchObject({ examined: 1, cleaned: 0, notFound: 1, errors: 0 });
    expect(await stateOf(s.publicId)).toMatchObject({ state: 'cleaned', stored: false, cleanFound: false });
  });
  test('erreur du stockage : la ligne reste, réessayée au passage SUIVANT, une seule tentative par passage', async () => {
    const s = await signedAt(3 * H);
    let calls = 0;
    destroyImpl = async () => { calls += 1; throw new Error('Cloudinary 500\nsur deux lignes'); };
    const out1 = await svc.cleanupOrphans657();
    expect(out1).toMatchObject({ examined: 1, cleaned: 0, errors: 1 });
    expect(calls).toBe(1); // pas de boucle dans le passage
    expect(await stateOf(s.publicId)).toMatchObject({ state: 'signed', stored: true, cleanTries: 1, lastError: 'Cloudinary 500 sur deux lignes', claimedUntil: null });
    await svc.cleanupOrphans657();
    expect(calls).toBe(2);
    expect((await stateOf(s.publicId)).cleanTries).toBe(2);
    destroyImpl = async () => ({ result: 'ok' });
    expect(await svc.cleanupOrphans657()).toMatchObject({ cleaned: 1, errors: 0 });
    expect(await stateOf(s.publicId)).toMatchObject({ state: 'cleaned', stored: false, lastError: '' });
    // Réponse inattendue du stockage : comptée comme une erreur, rien n'est marqué effacé.
    const t = await signedAt(3 * H);
    destroyImpl = async () => ({ result: 'error' });
    expect(await svc.cleanupOrphans657()).toMatchObject({ cleaned: 0, errors: 1 });
    expect(await stateOf(t.publicId)).toMatchObject({ state: 'signed', stored: true, cleanTries: 1 });
  });
  test('30 essais ratés : la ligne n’est plus reprise (et la lecture admin la compte)', async () => {
    const s = await signedAt(3 * H);
    await Upload.updateOne({ publicId: s.publicId }, { $set: { cleanTries: svc.CLEAN_MAX_TRIES } });
    expect(await svc.cleanupOrphans657()).toMatchObject({ examined: 0 });
    expect(destroyed).toEqual([]);
    expect((await svc.adminState657()).givenUp).toBe(1);
  });
  test('refusée au rattachement mais effacement raté : le nettoyage finit le travail, sans attendre 2 h', async () => {
    stored = { ...stored, bytes: 90 * 1024 * 1024 };
    const s = (await post(`/pets/${pet}/media/sign`)).body;
    destroyImpl = async () => { throw new Error('stockage en panne'); };
    const r = await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: s.uploadToken });
    expect(r.body.code).toBe('VIDEO_TOO_LARGE');
    expect(await stateOf(s.publicId)).toMatchObject({ state: 'rejected', rejectCode: 'VIDEO_TOO_LARGE', stored: true });
    destroyImpl = async () => ({ result: 'ok' });
    destroyed.length = 0;
    expect(await svc.cleanupOrphans657()).toMatchObject({ examined: 1, cleaned: 1 });
    expect(destroyed).toEqual([s.publicId]);
    expect(await stateOf(s.publicId)).toMatchObject({ state: 'rejected', stored: false });
  });
  test('plafond : 50 fichiers par passage, les plus anciens d’abord ; une ligne réservée par une autre instance est sautée', async () => {
    const rows = Array.from({ length: 60 }, (_, i) => ({ publicId: `${svc.folderFor(pet)}/v_${String(i).padStart(16, '0')}`, /* ZOE 07/12 : forme exacte des noms que sign() fabrique (v_ + 16 hex) — le nettoyage refuse désormais tout autre nom */ petId: pet, ownerId: O, state: 'signed', signedAt: new Date(Date.now() - (200 - i) * H) }));
    await Upload.insertMany(rows);
    await Upload.updateOne({ publicId: rows[0].publicId }, { $set: { claimedUntil: new Date(Date.now() + 10 * 60 * 1000) } });
    const out = await svc.cleanupOrphans657();
    expect(out).toMatchObject({ examined: 50, cleaned: 50 });
    expect(destroyed).not.toContain(rows[0].publicId);
    expect(destroyed[0]).toBe(rows[1].publicId);
    expect(await Upload.countDocuments({ state: 'signed' })).toBe(10);
    expect(await svc.cleanupOrphans657()).toMatchObject({ examined: 9, cleaned: 9 }); // la ligne réservée attend la fin de sa réservation
  });
  test('deux passages lancés en même temps : un seul travaille', async () => {
    await signedAt(3 * H);
    const [a, b] = await Promise.all([svc.cleanupOrphans657(), svc.cleanupOrphans657()]);
    expect([a.skipped, b.skipped].filter(Boolean)).toEqual(['running']);
    expect(destroyed).toHaveLength(1);
  });
  test('coupe-circuit PET_VIDEO_CLEANUP_657=off : rien n’est effacé, les traces continuent', async () => {
    process.env.PET_VIDEO_CLEANUP_657 = 'off';
    const s = await signedAt(3 * H);
    expect(await svc.cleanupOrphans657()).toEqual({ skipped: 'off' });
    expect(destroyed).toEqual([]);
    expect(await stateOf(s.publicId)).toMatchObject({ state: 'signed' });
  });
  test('GET /admin/pet-video-uploads-657 : compteurs par état, en attente, derniers effacements ; admin seulement', async () => {
    const old = await signedAt(3 * H);
    await signedAt(60 * 1000);
    const ok = (await post(`/pets/${pet}/media/sign`)).body;
    await post(`/pets/${pet}/media/attach`, O, 'owner', { uploadToken: ok.uploadToken });
    const admin = `Bearer ${jwt.sign({ id: String(oid()), role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
    const before = await request(app).get('/api/v1/admin/pet-video-uploads-657').set('Authorization', admin);
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({ enabled: true, cleanupEnabled: true, counts: { signed: 2, attached: 1, rejected: 0, cleaned: 0 }, waitingCleanup: 1, givenUp: 0, orphanAfterHours: 2, everyHours: 6, batch: 50 });
    await svc.cleanupOrphans657();
    const after = (await request(app).get('/api/v1/admin/pet-video-uploads-657').set('Authorization', admin)).body;
    expect(after).toMatchObject({ counts: { signed: 1, attached: 1, cleaned: 1 }, waitingCleanup: 0, lastRun: { examined: 1, cleaned: 1, errors: 0 } });
    expect(after.lastCleaned).toHaveLength(1);
    expect(after.lastCleaned[0]).toMatchObject({ publicId: old.publicId, state: 'cleaned', cleanFound: true });
    expect((await request(app).get('/api/v1/admin/pet-video-uploads-657')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/pet-video-uploads-657').set('Authorization', tok(O, 'owner'))).status).toBe(403);
  });
  test('la minuterie ne démarre qu’une fois et ne retient pas le serveur', () => {
    jest.useFakeTimers();
    const spy = jest.spyOn(global, 'setInterval');
    svc.startCleanupScheduler657(); svc.startCleanupScheduler657();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][1]).toBe(6 * H);
    svc.stopCleanupScheduler657();
    spy.mockRestore();
    jest.useRealTimers();
  });
});
