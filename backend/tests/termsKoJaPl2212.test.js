// 22/12/2026 (BOB, ordre de Daniel : « corrige les conditions de l'app ») — GET /terms/:lang.
// L'app existe en 9 langues, les Conditions en 6. En coréen, japonais et polonais l'app
// affiche l'anglais. Avant ce jour le serveur répondait 400 à ko / ja / pl : l'app montrait
// alors son texte EMBARQUÉ, donc une correction du texte en ligne (la phrase « séquestre »)
// n'arrivait pas dans ces trois langues sans nouveau build. Le serveur leur sert maintenant
// le document anglais. Vraie base Mongo en mémoire, vraie route.
process.env.NODE_ENV = 'test';

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const EN = '# Terms\n\nHoPetSit collects the payment through its payment processor (Airwallex) and keeps it on hold.';
const FR = '# Conditions\n\nHoPetSit encaisse le paiement par son processeur de paiement (Airwallex) et le garde en attente.';

describe('GET /terms/:lang — ko / ja / pl reçoivent le document anglais', () => {
  let mongo; let app; let TermsDocument;
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    TermsDocument = require('../src/models/TermsDocument');
    await TermsDocument.create({ language: 'en', content: EN, version: '2.5', updatedBy: 'test' });
    await TermsDocument.create({ language: 'fr', content: FR, version: '2.5', updatedBy: 'test' });
    app = express();
    app.use(express.json());
    app.use('/terms', require('../src/routes/termsRoutes'));
  }, 60000);
  afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); }, 30000);

  test.each(['ko', 'ja', 'pl', 'ko-KR', 'ja_JP', 'PL', 'pl-PL'])('%s : 200, le texte anglais en ligne, sa version', async (lang) => {
    const res = await request(app).get(`/terms/${lang}`);
    expect(res.status).toBe(200);
    expect(res.body.content).toBe(EN);
    expect(res.body.language).toBe('en');
    expect(res.body.version).toBe('2.5');
    expect(res.body.updatedAt).toBeTruthy();
  });

  test('les 6 langues des Conditions ne changent pas : en → anglais, fr et fr-FR → français', async () => {
    expect((await request(app).get('/terms/en')).body.content).toBe(EN);
    for (const lang of ['fr', 'fr-FR', 'FR']) {
      const res = await request(app).get(`/terms/${lang}`);
      expect(res.status).toBe(200);
      expect(res.body.language).toBe('fr');
      expect(res.body.content).toBe(FR);
    }
  });

  test('une langue des Conditions sans document reste 404 (l\'app montre son texte embarqué)', async () => {
    for (const lang of ['es', 'de', 'it', 'pt']) {
      expect((await request(app).get(`/terms/${lang}`)).status).toBe(404);
    }
  });

  test('une langue inconnue répond toujours 400, jamais l\'anglais', async () => {
    for (const lang of ['xx', 'zh', 'kor', 'p', 'ko1', '%20']) {
      const res = await request(app).get(`/terms/${lang}`);
      expect(res.status).toBe(400);
      expect(res.body.content).toBeUndefined();
    }
  });

  test('sans document anglais : ko / ja / pl → 404, comme l\'anglais (texte embarqué)', async () => {
    await TermsDocument.deleteOne({ language: 'en' });
    for (const lang of ['en', 'ko', 'ja', 'pl']) {
      expect((await request(app).get(`/terms/${lang}`)).status).toBe(404);
    }
    await TermsDocument.create({ language: 'en', content: EN, version: '2.5', updatedBy: 'test' });
    expect((await request(app).get('/terms/ja')).body.content).toBe(EN);
  });
});
