'use strict';

/**
 * 667 — BANC « ARGENT » partagé par argentChaine667 et argentCas667 (ce fichier n'est pas un test).
 * Vraie application Express, vraie base Mongo en mémoire. Airwallex, Firebase, sockets, e-mails : simulés (jest.mock dans
 * chaque test). Aucun réseau, aucun argent, aucune base réelle.
 */
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const API = '/api/v1';
const PASS = 'MotDePasseTest667!';
const inDays = (n) => new Date(Date.now() + n * 86400000);
const dayStr = (n) => inDays(n).toISOString().slice(0, 10);
const day = (n) => `${dayStr(n)}T00:00:00.000Z`;
const PLACES = {
  EUR: { city: 'Paris', country: 'FR', lat: 48.8566, lng: 2.3522, lang: 'fr' },
  USD: { city: 'Dallas', country: 'US', lat: 32.7763, lng: -96.7969, lang: 'en' },
  GBP: { city: 'London', country: 'GB', lat: 51.5072, lng: -0.1276, lang: 'en' },
  CHF: { city: 'Geneva', country: 'CH', lat: 46.2044, lng: 6.1432, lang: 'fr' },
  KRW: { city: 'Seoul', country: 'KR', lat: 37.5665, lng: 126.978, lang: 'ko' },
  JPY: { city: 'Tokyo', country: 'JP', lat: 35.6762, lng: 139.6503, lang: 'ja' },
};
const B = { M: {}, app: null, mongo: null, seq: 0 };

async function start() {
  B.mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  await mongoose.connect(B.mongo.getUri());
  for (const m of ['Owner', 'Sitter', 'Walker', 'Pet', 'Post', 'Application', 'Booking', 'WalletTransaction', 'Invoice', 'PaymentAttempt0412', 'PaymentAlert0410', 'ProcessedWebhook', 'Notification', 'Block']) {
    try { B.M[m] = require(`../../src/models/${m}`); await B.M[m].init(); } catch (_) { /* modèle facultatif */ } // eslint-disable-line
  }
  // Un seul serveur, sur 127.0.0.1 : supertest en ouvrait un par appel, parfois sur un port déjà pris en local par un autre
  // programme du Mac, qui répondait 403 ou 404 à notre place (mesuré : 7 fois sur 60 000).
  const server = require('http').createServer(require('../../src/app'));
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
  B.app = server;
  return B;
}
async function stop() { if (B.app) await new Promise((ok) => { B.app.close(ok); if (B.app.closeAllConnections) B.app.closeAllConnections(); }); await mongoose.disconnect(); if (B.mongo) await B.mongo.stop(); }

const hdr = (id, role) => ({ 'x-test-user': String(id), 'x-test-role': role, 'X-App-Version': '23.1.660+667' });
const ADMIN = { 'x-test-user': String(new mongoose.Types.ObjectId()), 'x-test-role': 'admin' };
const geo = (p) => ({ type: 'Point', coordinates: [p.lng, p.lat], city: p.city });

/** Propriétaire comme Google / Apple l'inscrit : EUR par défaut, ni pays ni téléphone ; sa position seule le situe. */
async function owner(cur, extra = {}) {
  const p = PLACES[cur]; B.seq += 1;
  const o = await B.M.Owner.create({ name: `Proprio ${B.seq}`, email: `argent667.o${B.seq}@example.org`, password: PASS, city: p.city, currency: 'EUR', verified: true, acceptedTerms: true, appLocale: p.lang, location: geo(p), ...extra });
  const pet = await B.M.Pet.create({ ownerId: o._id, petName: 'Rex', petType: 'dog' });
  return { _id: o._id, pet: pet._id, cur };
}
async function provider(role, cur, extra = {}) {
  const p = PLACES[cur]; B.seq += 1;
  const base = { name: `Presta ${B.seq}`, email: `argent667.p${B.seq}@example.org`, password: PASS, city: p.city, country: p.country, currency: cur, verified: true, appLocale: p.lang, location: geo(p) };
  const M = role === 'walker' ? B.M.Walker : B.M.Sitter;
  const d = await M.create({ ...base, ...(role === 'sitter' ? { service: ['house_sitting', 'pet_sitting', 'home_visit'] } : {}), ...extra });
  return { _id: d._id, role, cur };
}
const api = {
  get: (url, who, role) => request(B.app).get(`${API}${url}`).set(who === 'admin' ? ADMIN : hdr(who, role)),
  /** Même appel avec une autre version d'app (« 23.1.660+666 », « web », '' = aucun en-tête). */
  as: (version, method, url, who, role, body = {}) => {
    const h = hdr(who, role); if (version) h['X-App-Version'] = version; else delete h['X-App-Version'];
    const r = request(B.app)[method](`${API}${url}`).set(h); return method === 'get' ? r : r.send(body);
  },
  post: (url, who, role, body = {}) => request(B.app).post(`${API}${url}`).set(who === 'admin' ? ADMIN : hdr(who, role)).send(body),
  patch: (url, who, role, body = {}) => request(B.app).patch(`${API}${url}`).set(hdr(who, role)).send(body),
};
const must = (r, code) => {
  const ok = Array.isArray(code) ? code.includes(r.status) : r.status === code;
  if (!ok) throw new Error(`${r.request.method} ${r.request.url} → ${r.status} ${JSON.stringify(r.body).slice(0, 400)}`);
  return r.body;
};
async function publish(o, body) {
  const p = PLACES[o.place || o.cur];
  const r = must(await api.post('/posts', o._id, 'owner', { body: 'Garde de test.', language: p.lang, animalCount: 1, animalTypes: ['dog'], petIds: [String(o.pet)], location: { city: p.city, lat: p.lat, lng: p.lng }, ...body }), [200, 201]);
  const post = r.post || r;
  return String(post.id || post._id);
}
async function apply(o, postId, who, body = {}) {
  const post = await B.M.Post.findById(postId).lean();
  const d = (v) => (v ? new Date(v).toISOString() : undefined);
  const st = post.serviceTypes[0];
  const r = await api.post(`/applications?ownerId=${o._id}`, who._id, who.role, {
    postId, petIds: [String(o.pet)], serviceType: st, serviceDate: d(post.startDate), startDate: d(post.startDate), endDate: d(post.endDate), timeSlot: 'flexible',
    ...(st === 'house_sitting' ? { houseSittingVenue: post.houseSittingVenue || 'owners_home' } : {}), ...body,
  });
  return r;
}
const applied = async (...a) => { const b = must(await apply(...a), 201); return String(b.application.id || b.application._id); };
const rowOf = async (who, role, id) => (must(await api.get('/applications/my', who, role), 200).applications || []).find((a) => String(a.id || a._id) === id);
const choose = (o, id) => api.post(`/applications/${id}/respond`, o._id, 'owner', { action: 'accept' });
const freshApp = (id) => B.M.Application.findById(id).lean();
const bookingOfApp = async (id) => B.M.Booking.findById((await freshApp(id)).bookingId).lean();
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

module.exports = { B, start, stop, owner, provider, api, must, publish, apply, applied, rowOf, choose, freshApp, bookingOfApp, wait, day, dayStr, inDays, PLACES, hdr, ADMIN, geo, API };
