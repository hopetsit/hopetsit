// 27/12/2026 (BOB, ordre de Daniel « Oui, corrige ») — photo de profil : le format se juge au CONTENU.
// Cas réel : PUT /sitters/me/avatar → 500 (Android, 671) quand l'app envoie un JPEG valable étiqueté
// « image/heic ». Ici : la fonction seule, le garde-fou derrière multer, puis les deux vraies routes
// (gardien ; propriétaire et promeneur) sur le vrai serveur, base Mongo en mémoire, faux Cloudinary.
process.env.NODE_ENV = 'test';
process.env.CLOUDINARY_CLOUD_NAME = 'banc-test';
process.env.CLOUDINARY_API_KEY = 'banc';
process.env.CLOUDINARY_API_SECRET = 'banc';

const mockCloud = { uploads: [], fail: null };
jest.mock('../src/config/firebaseAdmin', () => ({ messaging: () => ({ send: jest.fn(), sendEachForMulticast: jest.fn(async () => ({ successCount: 0, failureCount: 0, responses: [] })) }) }));
jest.mock('cloudinary', () => ({
  v2: {
    config: () => {},
    url: (publicId, o = {}) => `https://res.cloudinary.com/banc-test/image/upload/v${o.version || 1}/${publicId}.${o.format || 'jpg'}`,
    uploader: {
      upload: async (file, opts) => {
        if (mockCloud.fail) throw mockCloud.fail;
        mockCloud.uploads.push({ debut: String(file).slice(0, 30), folder: opts.folder });
        return { public_id: `${opts.folder}/p${mockCloud.uploads.length}`, secure_url: 'https://res.cloudinary.com/banc-test/image/upload/v1/p.jpg', version: 1, resource_type: 'image', format: 'jpg', bytes: 100, width: 10, height: 10, created_at: '2026-12-27T00:00:00Z' };
      },
      destroy: async () => ({ result: 'ok' }),
    },
  },
}));

const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const request = require('supertest');
const { sniffImage, realImageOnly } = require('../src/utils/imageContent2712');

const pad = (b, n = 64) => Buffer.concat([b, Buffer.alloc(n, 1)]);
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const WEBP = pad(Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x40, 0, 0, 0]), Buffer.from('WEBPVP8 ')]));
const GIF = pad(Buffer.from('GIF89a'));
const HEIC = pad(Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypheic')]));
const PDF = pad(Buffer.from('%PDF-1.7\n'));

describe('sniffImage — fonction pure', () => {
  test('JPEG, PNG, WebP reconnus à leurs premiers octets', () => {
    expect(sniffImage(JPEG)).toBe('image/jpeg');
    expect(sniffImage(PNG)).toBe('image/png');
    expect(sniffImage(WEBP)).toBe('image/webp');
  });
  test('GIF, HEIC, PDF, vide, trop court, autre chose qu\'un tampon : null', () => {
    for (const b of [GIF, HEIC, PDF, Buffer.alloc(0), Buffer.from([0xff, 0xd8]), 'data', null, undefined]) expect(sniffImage(b)).toBeNull();
  });
});

describe('realImageOnly — derrière multer', () => {
  const mini = express();
  const up = multer({ storage: multer.memoryStorage() });
  mini.put('/photo', up.single('avatar'), realImageOnly, (req, res) => res.json({ vu: req.file ? req.file.mimetype : null, annonce: req.file ? req.file.declaredMimetype2712 || null : null }));

  test('JPEG nommé .heic par Android : accepté, le type devient le vrai', async () => {
    const r = await request(mini).put('/photo').attach('avatar', JPEG, { filename: 'scaled_20261220_101010.heic', contentType: 'image/heic' });
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ vu: 'image/jpeg', annonce: 'image/heic' });
  });
  test('type annoncé juste : rien ne change', async () => {
    const r = await request(mini).put('/photo').attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' });
    expect(r.body).toEqual({ vu: 'image/png', annonce: null });
  });
  test('vrai GIF annoncé comme JPEG : 415 clair, en français puis en anglais', async () => {
    const fr = await request(mini).put('/photo').set('Accept-Language', 'fr-FR,fr;q=0.9').attach('avatar', GIF, { filename: 'a.jpg', contentType: 'image/jpeg' });
    expect(fr.status).toBe(415);
    expect(fr.body.code).toBe('UNSUPPORTED_IMAGE');
    expect(fr.body.error).toMatch(/JPEG, PNG ou WebP/);
    const en = await request(mini).put('/photo').attach('avatar', HEIC, { filename: 'a.heic', contentType: 'image/heic' });
    expect(en.status).toBe(415);
    expect(en.body.error).toMatch(/JPEG, PNG or WebP/);
    // Le texte anglais ne doit réveiller aucun mot-clé de l'app (« not found », « too many »…).
    expect(en.body.error.toLowerCase()).not.toMatch(/not found|too many|invalid email|permission/);
  });
  test('sans fichier : on laisse passer (le contrôleur répond son 400)', async () => {
    const r = await request(mini).put('/photo').field('x', '1');
    expect(r.status).toBe(200);
    expect(r.body.vu).toBeNull();
  });
});

describe('vraies routes — gardien, propriétaire, promeneur', () => {
  const mongoose = require('mongoose');
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const jwt = require('jsonwebtoken');
  let mongo; let app; let Sitter; let Owner; let Walker; let s; let o; let w;
  const tok = (id, role) => `Bearer ${jwt.sign({ id: String(id), role }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;
  const mdp = () => `Banc-${Math.random().toString(36).slice(2)}-2712`;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    app = require('../src/app');
    Sitter = require('../src/models/Sitter'); Owner = require('../src/models/Owner'); Walker = require('../src/models/Walker');
    await Promise.all([Sitter.init(), Owner.init(), Walker.init()]);
    // Gardien créé comme par « Continuer avec Google » (photo Google, sans publicId).
    s = await Sitter.create({ name: 'Banc Gardien', email: 'banc2712-s@example.test', password: mdp(), countryCode: '+1', city: 'Arlington', currency: 'USD', language: 'en', verified: true, authProvider: 'google', avatar: { url: 'https://lh3.googleusercontent.com/a/banc', publicId: '' } });
    o = await Owner.create({ name: 'Banc Proprio', email: 'banc2712-o@example.test', password: mdp() });
    w = await Walker.create({ name: 'Banc Promeneur', email: 'banc2712-w@example.test', password: mdp() });
  }, 120000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
  beforeEach(() => { mockCloud.uploads.length = 0; mockCloud.fail = null; });

  test.each([
    ['scaled_20261220_101010.heic', 'image/heic'], ['scaled_IMG_0001.heif', 'image/heif'], ['scaled_funny.gif', 'image/gif'],
    ['scaled_photo.avif', 'image/avif'], ['scaled_scan.bmp', 'image/bmp'], ['scaled_1000012345.jpg', 'image/jpeg'],
  ])('gardien : JPEG envoyé sous le nom %s (%s) → 200, photo enregistrée', async (filename, contentType) => {
    const r = await request(app).put('/api/v1/sitters/me/avatar').set('Authorization', tok(s._id, 'sitter')).attach('avatar', JPEG, { filename, contentType });
    expect(r.status).toBe(200);
    expect(mockCloud.uploads).toHaveLength(1);
    expect(mockCloud.uploads[0].debut).toMatch(/^data:image\/jpeg;base64,/); // Cloudinary reçoit le VRAI type
    const doc = await Sitter.findById(s._id).lean();
    expect(doc.avatar.url).toMatch(/res\.cloudinary\.com/);
  });

  test('gardien : vrai GIF, vrai HEIC, PDF → 415 clair, rien n\'est envoyé à Cloudinary, photo inchangée', async () => {
    const avant = (await Sitter.findById(s._id).lean()).avatar.url;
    for (const [buf, filename, contentType] of [[GIF, 'a.gif', 'image/gif'], [HEIC, 'a.heic', 'image/heic'], [PDF, 'a.jpg', 'image/jpeg']]) {
      const r = await request(app).put('/api/v1/sitters/me/avatar').set('Authorization', tok(s._id, 'sitter')).attach('avatar', buf, { filename, contentType });
      expect(r.status).toBe(415);
      expect(r.body.code).toBe('UNSUPPORTED_IMAGE');
    }
    expect(mockCloud.uploads).toHaveLength(0);
    expect((await Sitter.findById(s._id).lean()).avatar.url).toBe(avant);
  });

  test('gardien : photo trop lourde → 413 comme avant ; sans fichier → 400 comme avant', async () => {
    const gros = Buffer.concat([JPEG, Buffer.alloc(6 * 1024 * 1024, 1)]);
    const r = await request(app).put('/api/v1/sitters/me/avatar').set('Authorization', tok(s._id, 'sitter')).attach('avatar', gros, { filename: 'gros.jpg', contentType: 'image/jpeg' });
    expect(r.status).toBe(413);
    expect(r.body.code).toBe('FILE_TOO_LARGE');
    const vide = await request(app).put('/api/v1/sitters/me/avatar').set('Authorization', tok(s._id, 'sitter')).field('x', '1');
    expect(vide.status).toBe(400);
  });

  test('gardien : panne de Cloudinary → toujours 500 pour l\'app, mais la raison est écrite au journal', async () => {
    const logger = require('../src/utils/logger');
    const vu = [];
    const espion = jest.spyOn(logger, 'error').mockImplementation((...a) => { vu.push(a); });
    mockCloud.fail = { message: 'Invalid image file', name: 'Error', http_code: 400 };
    const r = await request(app).put('/api/v1/sitters/me/avatar').set('Authorization', tok(s._id, 'sitter')).attach('avatar', JPEG, { filename: 'a.jpg', contentType: 'image/jpeg' });
    espion.mockRestore();
    expect(r.status).toBe(500);
    const ligne = vu.find((a) => a[1] === 'Update sitter avatar error');
    expect(ligne).toBeTruthy();
    expect(ligne[0].err.message).toBe('Invalid image file');
  });

  test.each([['owner'], ['walker']])('%s : JPEG nommé .heic → 200 ; vrai GIF → 415', async (role) => {
    const id = role === 'owner' ? o._id : w._id;
    const ok = await request(app).put('/api/v1/users/me/profile-picture').set('Authorization', tok(id, role)).attach('avatar', JPEG, { filename: 'scaled_x.heic', contentType: 'image/heic' });
    expect(ok.status).toBe(200);
    const non = await request(app).put('/api/v1/users/me/profile-picture').set('Authorization', tok(id, role)).attach('avatar', GIF, { filename: 'x.gif', contentType: 'image/gif' });
    expect(non.status).toBe(415);
    expect(non.body.code).toBe('UNSUPPORTED_IMAGE');
  });
});

describe('garde-fous de source', () => {
  const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
  test('les deux routes de photo de profil passent par realImageOnly, après multer', () => {
    expect(src('routes/sitterRoutes.js')).toMatch(/upload\.single\('avatar'\), realImageOnly, updateSitterAvatar/);
    expect(src('routes/userRoutes.js')).toMatch(/upload\.single\('avatar'\), require\('\.\.\/utils\/imageContent2712'\)\.realImageOnly, updateProfilePicture/);
  });
  test('plus de filtre multer qui lève une erreur ordinaire sur la route gardien', () => {
    expect(src('routes/sitterRoutes.js')).not.toMatch(/cb\(new Error\(/);
  });
});
