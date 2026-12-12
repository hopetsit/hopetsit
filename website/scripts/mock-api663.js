// 663 (LEO, 12/12/2026) — FAUX SERVEUR LOCAL pour vérifier les pages du site touchées par le build 663 sans compte
// réel, sans rien écrire en production et sans prévenir personne (données simulées uniquement) :
//   PORT=8663 node scripts/mock-api663.js
//   NEXT_PUBLIC_API_BASE=http://localhost:8663/api/v1 npx next dev -p 3163
// Ce qui est VRAI ici : les règles du serveur sont celles du dépôt, chargées telles quelles —
//   backend/src/utils/pastStart663.js (départ passé : recalage ≤ 15 min pour le site, refus 400 START_IN_PAST au-delà),
//   backend/src/utils/postExtras1011.js (dayOnly, startDay, endDay), backend/src/utils/applicationDistance1610.js
//   (limite de candidature et phrase du refus), backend/src/services/serviceCatalogService.js (catalogue).
// Ce qui est SIMULÉ : comptes, base de données, alertes, paiement, géocodage (2 codes postaux et 3 villes en dur).
// Pilotage : POST /__ctl { dropNext: N } = les N prochaines publications sont TRAITÉES (enregistrées) mais la
// réponse est perdue (coupure après acceptation ; 1 = le navigateur réessaie seul et reçoit « déjà publiée »,
// 2 = la page voit une vraie panne de réseau) ; { clockSkewMin: 20 } = horloge du serveur décalée ; { reset: true }.
// GET /__log = ce que le site a envoyé (corps des POST /posts).
// Proposition de prix (G7) : POST /__ctl { scenario: "candidats", base: 6, currency: "EUR", rate: 0.2, v663: true,
// names: ["Paul Martin", "Léa Martin"] } ; { answerOffer: { id, answer: "accept" | "decline" } } = le prestataire
// répond (le prix accepté est redécoupé par la VRAIE fonction du serveur).
const http = require("http");
const path = require("path");
const BACK = path.join(__dirname, "..", "..", "backend", "src");
const past663 = require(path.join(BACK, "utils", "pastStart663.js"));
const extras1011 = require(path.join(BACK, "utils", "postExtras1011.js"));
const dist1610 = require(path.join(BACK, "utils", "applicationDistance1610.js"));
const catalog = require(path.join(BACK, "services", "serviceCatalogService.js"));
// 663 (G7) — proposition de prix : les VRAIES fonctions du serveur (pures : aucune base, aucun réseau) —
// ownerView (vue 663 : taux, bornes, prestation / frais), minAmountFor / maxAmountFor (bornes), negotiatedPricing
// (découpage du total accepté). Le faux serveur reçoit le TOTAL, comme le vrai.
const offer2211 = require(path.join(BACK, "services", "priceOffer2211.js"));

const PORT = Number(process.env.PORT || 8663);
const PREFIX = "/api/v1";
const state = { posts: [], log: [], dropNext: 0, clockSkewMin: 0, seq: 0, apps: null, bookings: null, respondTooFar: false, offerError: null, user: null, unread: null };
const now = () => new Date(Date.now() + state.clockSkewMin * 60000);
const oid = () => (0x663000000000 + ++state.seq).toString(16).padStart(24, "a");
const OWNER = { id: "aaaaaaaaaaaaaaaaaaaa0001", name: "Camille Test", email: "camille@test.invalid", role: "owner", city: "Alhama de Murcia", currency: "EUR", language: "fr" };

const GEO_POSTAL = {
  "ES:03780": [{ city: "Pego", country: "ES", lat: 38.8429, lng: -0.1171 }],
  "FR:75011": [{ city: "Paris", country: "FR", lat: 48.8594, lng: 2.3765 }],
  "FR:06700": [{ city: "Saint-Laurent-du-Var", country: "FR", lat: 43.6736, lng: 7.19 }],
};
const GEO_CITIES = [
  { name: "Pego", admin: "Communauté valencienne", country: "Espagne", countryCode: "ES", lat: 38.8429, lng: -0.1171 },
  { name: "Paris", admin: "Île-de-France", country: "France", countryCode: "FR", lat: 48.8566, lng: 2.3522 },
  { name: "Alhama de Murcia", admin: "Région de Murcie", country: "Espagne", countryCode: "ES", lat: 37.8516, lng: -1.4256 },
];

function send(res, status, body) {
  const txt = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  });
  res.end(txt);
}
function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const ct = String(req.headers["content-type"] || "");
      if (ct.includes("application/json")) { try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); } return; }
      if (ct.includes("multipart/form-data")) {
        // Lecture simple des champs texte (les photos sont ignorées).
        const b = /boundary=(.+)$/.exec(ct);
        const out = {};
        if (b) for (const part of raw.split(`--${b[1]}`)) {
          const m = /name="([^"]+)"(?:; filename="[^"]*")?\r\n(?:Content-Type:[^\r\n]*\r\n)?\r\n([\s\S]*?)\r\n$/.exec(part);
          if (!m || /filename=/.test(part.split("\r\n\r\n")[0])) continue;
          if (out[m[1]] === undefined) out[m[1]] = m[2]; else out[m[1]] = [].concat(out[m[1]], m[2]);
        }
        resolve(out);
        return;
      }
      resolve({});
    });
  });
}
const DUP_MSG = { fr: "Tu as déjà une demande en ligne pour ces dates dans cette ville.", en: "You already have a request live for these dates in this city." };

/** Vue « proposition de prix » d'une candidature simulée, calculée par la VRAIE fonction du serveur (ownerView). */
function offerViewOf(a) {
  const d = a._doc;
  const doc = { status: a.status, pricing: d.pricing, priceOffer2211: { offers: d.offers } };
  if (!d.v663) return offer2211.ownerView(doc, Date.now()); // serveur d'avant le 663 : vue sans taux ni phase
  return offer2211.ownerView(doc, Date.now(), { booking: a.status === "accepted" ? { _id: a.booking.id, status: "agreed", paymentStatus: "pending" } : null, blocker: null, endAt: d.endAt });
}
/** Candidature telle que le site la reçoit (GET /applications/my, côté propriétaire). */
function publicApp(a) {
  if (!a._doc) return a;
  const { _doc, ...rest } = a;
  return { ...rest, pricing: _doc.pricing, priceOffer2211View: offerViewOf(a) };
}

/** Scénario « page des candidats » : une promenade demain 10 h 30 (1 h, prix fixé par le propriétaire) et deux
 *  candidatures — la 1re en attente (vue 663, phase « candidate ») et la 2e déjà choisie, pas encore payée (phase
 *  « chosen »). `base` = le prix publié (ce que touche le promeneur) ; le total suit le taux. Tout est simulé. */
function scenarioCandidats(o = {}) {
  const base = Number(o.base) > 0 ? Number(o.base) : 10;
  const currency = String(o.currency || "EUR").toUpperCase();
  const rate = typeof o.rate === "number" ? o.rate : 0.2;
  const v663 = o.v663 !== false;
  const names = Array.isArray(o.names) && o.names.length >= 2 ? o.names : ["Marc Dubois", "Léa Martin"];
  const unit = currency === "KRW" || currency === "JPY";
  const rd = (v) => (unit ? Math.round(v) : Math.round(v * 100 + 1e-9) / 100);
  const total = rd(base * (1 + rate));
  const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(10, 30, 0, 0);
  const end = new Date(t.getTime() + 3600000);
  const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const postId = "bbbbbbbbbbbbbbbbbbbb0001";
  const post = { _id: postId, ownerId: OWNER.id, body: "Promenade de test pour mon chien", postType: "request", status: "open", serviceTypes: ["dog_walking"], dateMode: "exact",
    startDate: t, endDate: end, dayOnly: false, startDay: day(t), endDay: day(end), walkDurationMinutes: 60, budget: base, budgetCurrency: currency, ownerPriceFixed: true,
    location: { city: "Paris", lat: 48.8594, lng: 2.3765, postalCode: "75011" }, createdAt: new Date().toISOString(), animalTypes: ["dog"], animalCount: 1 };
  const pricing = () => ({ basePrice: base, totalPrice: total, commission: rd(total - base), netPayout: base, commissionRate: rate, currency, quantity: 1, unit: "walk", appliedRate: base, ownerUnitRate: total });
  const doc = () => ({ pricing: pricing(), offers: [], v663, endAt: end });
  const apps = [
    { id: "dddddddddddddddddddd0001", postId, status: "pending", createdAt: new Date().toISOString(), serviceType: "dog_walking", startDate: t.toISOString(), endDate: end.toISOString(),
      walker: { id: "eeeeeeeeeeeeeeeeeeee0001", name: names[0], city: "Paris", rating: 4.6, reviewsCount: 7, identityVerified: true, location: { lat: 48.87, lng: 2.36, city: "Paris" }, distanceKm655: 2 }, _doc: doc() },
    { id: "dddddddddddddddddddd0002", postId, status: "accepted", createdAt: new Date().toISOString(), serviceType: "dog_walking", startDate: t.toISOString(), endDate: end.toISOString(),
      walker: { id: "eeeeeeeeeeeeeeeeeeee0002", name: names[1], city: "Paris", rating: 5, reviewsCount: 3, location: { lat: 48.85, lng: 2.38, city: "Paris" }, distanceKm655: 1 },
      booking: { id: "cccccccccccccccccccc0001", status: "agreed", paymentStatus: "pending" }, _doc: doc() },
  ];
  return { posts: [post], apps };
}

function publicPost(p) {
  return { ...p, id: p._id, ...extras1011.publicExtras(p), owner: { id: OWNER.id, name: OWNER.name } };
}

async function createPost(req, res, body) {
  const services = [].concat(body.serviceTypes || []).map(String);
  let location = body.location;
  if (typeof location === "string") { try { location = JSON.parse(location); } catch { location = null; } }
  const payload = {
    _id: oid(), ownerId: OWNER.id, body: String(body.body || "").trim(), postType: "request", status: "open",
    serviceTypes: services, dateMode: body.dateMode || (body.startDate ? "exact" : "tbd"),
    startDate: body.startDate ? new Date(body.startDate) : null, endDate: body.endDate ? new Date(body.endDate) : null,
    location: location || {}, createdAt: now().toISOString(),
  };
  if (!payload.body) return send(res, 400, { error: "Post body is required." });
  if (body.walkDurationMinutes !== undefined && String(body.walkDurationMinutes).trim() !== "") {
    const n = Number(body.walkDurationMinutes);
    if (!(Number.isInteger(n) && n % 15 === 0 && n >= 15 && n <= 300)) return send(res, 400, { error: "walkDurationMinutes must be an integer multiple of 15, between 15 and 300.", code: "INVALID_WALK_DURATION" });
    payload.walkDurationMinutes = n;
  }
  if (body.postalCode) {
    // Comme le serveur (geocodePostal2310) : un code postal envoyé place la demande à ce code.
    const hit = (GEO_POSTAL[`ES:${body.postalCode}`] || GEO_POSTAL[`FR:${body.postalCode}`] || [])[0];
    payload.location = { ...payload.location, postalCode: String(body.postalCode), ...(hit ? { lat: hit.lat, lng: hit.lng } : {}) };
  }
  if (Number(body.budget) > 0) { payload.budget = Number(body.budget); payload.budgetCurrency = body.budgetCurrency || "EUR"; payload.ownerPriceFixed = body.ownerPriceFixed === true || body.ownerPriceFixed === "true"; }
  Object.assign(payload, extras1011.resolveExtras(body, payload));
  // Règle RÉELLE du serveur : départ passé (le site n'envoie pas de numéro de build → recalage ≤ 15 min, refus au-delà).
  const decision = past663.resolvePastStart({ payload, services, owner: { language: "fr" }, req, now: now() });
  const entry = { at: new Date().toISOString(), path: req.url, body, decision: decision.action };
  state.log.push(entry);
  // Coupure simulée : la demande est traitée (enregistrée ou refusée) mais la réponse n'arrive jamais.
  const reply = (status, payloadOut) => {
    if (state.dropNext > 0) { state.dropNext--; entry.dropped = true; entry.wouldAnswer = status; req.socket.destroy(); return; }
    entry.answered = status;
    send(res, status, payloadOut);
  };
  if (decision.action === "refuse") return reply(400, decision.body);
  // Anti-doublon (simulé comme utils/duplicateRequest1617 : même service, même ville, même jour, demande ouverte).
  const dayOf = (p) => p.startDay || (p.startDate ? new Date(p.startDate).toISOString().slice(0, 10) : "");
  const twin = state.posts.find((p) => p.status === "open" && String(p.serviceTypes) === String(services)
    && String((p.location || {}).city || "").toLowerCase() === String((payload.location || {}).city || "").toLowerCase() && dayOf(p) === dayOf(payload));
  if (twin) return reply(409, { error: DUP_MSG.fr, code: "DUPLICATE_REQUEST", existingPostId: twin._id });
  state.posts.push(payload);
  entry.saved = { startDate: payload.startDate, endDate: payload.endDate, dayOnly: payload.dayOnly, startDay: payload.startDay, endDay: payload.endDay, walkDurationMinutes: payload.walkDurationMinutes, location: payload.location };
  reply(201, { post: publicPost(payload), notified: 3, alertRadiusKm: 100 });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204);
  const u = new URL(req.url, `http://localhost:${PORT}`);
  const p = u.pathname.startsWith(PREFIX) ? u.pathname.slice(PREFIX.length) : u.pathname;
  try {
    if (p === "/__ctl" && req.method === "POST") {
      const b = await readBody(req);
      if (b.reset) { state.posts = []; state.log = []; state.dropNext = 0; state.clockSkewMin = 0; state.apps = null; state.unread = null; state.respondTooFar = false; state.offerError = null; state.bookings = null; }
      if (typeof b.dropNext === "number") state.dropNext = b.dropNext;
      if (typeof b.clockSkewMin === "number") state.clockSkewMin = b.clockSkewMin;
      if (Array.isArray(b.applications)) state.apps = b.applications;
      if (typeof b.respondTooFar === "boolean") state.respondTooFar = b.respondTooFar;
      if (b.offerError !== undefined) state.offerError = b.offerError; // { status, body } renvoyé à la prochaine proposition
      // Carte « N gardiens t'ont écrit » : { on, items } renvoyé par GET /home663/unread ; null = route absente (404,
      // le serveur de production d'avant le 663) ; { status: 500 } = panne.
      if (b.unread !== undefined) state.unread = b.unread;
      if (b.scenario === "candidats") Object.assign(state, scenarioCandidats(b));
      // Le prestataire répond à la proposition en attente (simulé) : accepté → le prix est redécoupé par la VRAIE
      // fonction du serveur (negotiatedPricing) ; refusé → le prix ne bouge pas.
      if (b.answerOffer && state.apps) {
        const a = state.apps.find((x) => x.id === b.answerOffer.id && x._doc);
        const last = a && a._doc.offers[a._doc.offers.length - 1];
        if (last && last.status === "pending") {
          last.status = b.answerOffer.answer === "accept" ? "accepted" : "declined";
          last.respondedAt = new Date();
          if (last.status === "accepted") a._doc.pricing = offer2211.negotiatedPricing(a._doc.pricing, last.amount);
          state.log.push({ at: new Date().toISOString(), path: "/__ctl answerOffer", answer: last.status, pricing: { basePrice: a._doc.pricing.basePrice, commission: a._doc.pricing.commission, totalPrice: a._doc.pricing.totalPrice, netPayout: a._doc.pricing.netPayout } });
        }
      }
      if (Array.isArray(b.posts)) state.posts = b.posts;
      // Réservations simulées (page /bookings : heure du créneau, échéance d'une réservation à payer).
      if (Array.isArray(b.bookings)) state.bookings = b.bookings;
      return send(res, 200, { ok: true, dropNext: state.dropNext, clockSkewMin: state.clockSkewMin, posts: state.posts.length });
    }
    if (p === "/__log") return send(res, 200, { log: state.log, posts: state.posts });
    if (p === "/app-config/services") return send(res, 200, catalog.getServices620());
    if (p === "/home663/unread") {
      if (!state.unread) return send(res, 404, { error: "Not found" });
      if (state.unread.status) return send(res, state.unread.status, { error: "Unable to load unread messages." });
      return send(res, 200, state.unread);
    }
    if (p === "/conversations/list") return send(res, 200, { conversations: [] });
    if (p === "/users/me/profile") {
      // Le rôle suit le jeton local : « jeton-local-663-walker » = promeneur de test, sinon propriétaire de test.
      const walker = String(req.headers.authorization || "").includes("walker");
      return send(res, 200, { profile: walker ? { id: "eeeeeeeeeeeeeeeeeeee0009", name: "Paul Test", role: "walker", city: "Paris", currency: "EUR", location: { city: "Paris", coordinates: [2.3522, 48.8566] } } : { ...OWNER, location: { city: OWNER.city, coordinates: [-1.4256, 37.8516] } } });
    }
    if (p.startsWith("/posts/requests/by-owner/")) {
      return send(res, 200, { posts: state.posts.map((x) => ({ id: x._id, ownerId: x.ownerId, serviceTypes: x.serviceTypes, serviceLocation: "pickup", startDate: x.startDate, endDate: x.endDate, city: (x.location || {}).city, distanceKm: 312,
        budget: x.budget, budgetCurrency: x.budgetCurrency, ownerPriceFixed: x.ownerPriceFixed, petIds: ["ffffffffffffffffffff0001"], pets: [{ id: "ffffffffffffffffffff0001", name: "Rex", category: "dog" }], myApplication: null,
        walkDurationMinutes: x.walkDurationMinutes || null, ...(() => { const e = extras1011.publicExtras(x); return { dayOnly: e.dayOnly, startDay: e.startDay, endDay: e.endDay, timeFrom: e.timeFrom, timeTo: e.timeTo }; })() })) });
    }
    if (p === "/applications" && req.method === "POST") {
      const b = await readBody(req);
      state.log.push({ at: new Date().toISOString(), path: p, body: b });
      // Refus « trop loin » tel que le serveur le renvoie au prestataire (403, phrase réelle, km et limitKm).
      return send(res, 403, { error: dist1610.tooFarMessage("fr", 312.4, dist1610.maxKm()), code: "TOO_FAR", km: 312.4, limitKm: dist1610.maxKm() });
    }
    if (/^\/(walkers|sitters)\/[^/]+$/.test(p)) return send(res, 200, { walker: { id: p.split("/")[2], name: "Paul Test", walkRates: [{ durationMinutes: 60, enabled: true, basePrice: 10 }] } });
    if (p === "/geo/postal") {
      const k = `${String(u.searchParams.get("country") || "").toUpperCase()}:${String(u.searchParams.get("code") || "").trim()}`;
      return GEO_POSTAL[k] ? send(res, 200, { ok: true, code: u.searchParams.get("code"), country: u.searchParams.get("country"), places: GEO_POSTAL[k] }) : send(res, 200, { ok: false, reason: "UNKNOWN" });
    }
    if (p === "/geo/cities") {
      const q = String(u.searchParams.get("q") || "").toLowerCase();
      return send(res, 200, GEO_CITIES.filter((c) => c.name.toLowerCase().startsWith(q)));
    }
    if (p === "/supply/city") return send(res, 200, { city: u.searchParams.get("city") || "", sitters: 0, walkers: 0, total: 0, radiusKm: 25 });
    if ((p === "/posts" || p === "/posts/with-media") && req.method === "POST") return createPost(req, res, await readBody(req));
    // Formulaire court (accueil, page de la pub) : un jour + une heure de départ, envoyés en « jour seul » + `timeFrom`
    // (comme backend/src/routes/adLeads2210.postInputFor). La VRAIE règle du serveur décide : recalage d'un léger
    // retard (`timeFrom` réécrit) ou refus 400 START_IN_PAST (pastStart663.resolveDayOnlyTimed, lot FINITIONS).
    // Simplifié : la demande est publiée tout de suite et une session de test est ouverte (comme le chemin
    // « e-mail prouvé » du vrai serveur) ; aucun compte, aucun e-mail, aucune alerte.
    if (p === "/ad-leads/site" && req.method === "POST") {
      const b = await readBody(req);
      const day = String(b.startDate || "").slice(0, 10);
      const endDay = String(b.endDate || b.startDate || "").slice(0, 10);
      const hit = (GEO_POSTAL[`FR:${b.postalCode}`] || GEO_POSTAL[`ES:${b.postalCode}`] || [])[0] || { lat: 48.8566, lng: 2.3522 };
      const services = b.service === "promenade" ? ["dog_walking"] : b.service === "visites" ? ["home_visit"] : b.service === "journee" ? ["day_care"] : ["house_sitting"];
      const payload = { _id: oid(), ownerId: OWNER.id, body: "Demande du formulaire court (test)", postType: "request", status: "open", serviceTypes: services, dateMode: "exact",
        startDate: new Date(`${day}T00:00:00.000Z`), endDate: new Date(`${endDay}T00:00:00.000Z`), dayOnly: true, startDay: day, endDay,
        ...(extras1011.cleanTime(b.timeFrom) ? { timeFrom: extras1011.cleanTime(b.timeFrom) } : {}), ...(extras1011.cleanTime(b.timeTo) ? { timeTo: extras1011.cleanTime(b.timeTo) } : {}),
        location: { city: b.city || "Paris", lat: hit.lat, lng: hit.lng, postalCode: b.postalCode || "" }, createdAt: now().toISOString() };
      const decision = past663.resolveDayOnlyTimed({ payload, services, owner: { language: "fr" }, req, now: now() });
      state.log.push({ at: new Date().toISOString(), path: p, body: { ...b, email: b.email ? "(adresse de test)" : "" }, decision: decision.action, saved: { startDay: payload.startDay, timeFrom: payload.timeFrom || "", dayOnly: payload.dayOnly } });
      if (decision.action === "refuse") return send(res, 400, decision.body);
      state.posts.push(payload);
      return send(res, 200, { id: oid(), existing: false, pending: false, accountCreated: true, postId: payload._id, published: true, notified: 2, token: "jeton-local-663", user: { id: OWNER.id, name: "Camille Test", email: "camille@test.invalid" } });
    }
    if (p === "/posts/my") return send(res, 200, { posts: state.posts.map(publicPost) });
    if (p === "/posts/requests") return send(res, 200, { posts: state.posts.map(publicPost), count: state.posts.length, applyMaxKm: dist1610.maxKm() });
    if (p.startsWith("/posts/by-id/")) { const x = state.posts.find((y) => y._id === p.split("/").pop()); return x ? send(res, 200, { post: publicPost(x) }) : send(res, 404, { error: "not found" }); }
    if (p === "/applications/my") return send(res, 200, { applications: (state.apps || []).map(publicApp) });
    if (p === "/bookings/my") return send(res, 200, { bookings: state.bookings || [] });
    if (/^\/applications\/[^/]+\/respond$/.test(p) && req.method === "POST") {
      // Refus « trop loin » tel que le serveur le renvoie (phrase réelle, distance et limite).
      if (state.respondTooFar) return send(res, 403, { error: dist1610.tooFarMessage("fr", 312.4, dist1610.maxKm()), code: "TOO_FAR", km: 312.4, limitKm: dist1610.maxKm() });
      return send(res, 409, { error: "mock663 : le paiement n'est pas simulé (aucune carte, aucun débit).", code: "MOCK_NO_PAYMENT" });
    }
    // Lot PRIX (FLO) — proposition de prix SIMULÉE avec les mêmes codes et la même vue que services/priceOffer2211.
    if (/^\/applications\/[^/]+\/price-offer$/.test(p) && req.method === "POST") {
      const b = await readBody(req);
      const id = p.split("/")[2];
      const app = (state.apps || []).find((a) => a.id === id);
      state.log.push({ at: new Date().toISOString(), path: p, body: b });
      if (state.offerError) { const e = state.offerError; state.offerError = null; return send(res, e.status || 409, e.body); }
      if (!app) return send(res, 404, { error: "Application not found.", code: "NOT_FOUND" });
      if (!app._doc) return send(res, 409, { error: "mock663 : candidature sans prix simulé.", code: "OFFER_NO_PRICE" });
      // Mêmes contrôles, dans le même ordre, que services/priceOffer2211.createOffer — avec SES bornes (des totaux).
      const cents = (n) => Math.round(Number(n) * 100);
      const pr = app._doc.pricing;
      const total = Number(pr.totalPrice);
      const currency = String(pr.currency || "EUR").toUpperCase();
      const raw = b.amount;
      const value = typeof raw === "string" ? Number(raw.replace(",", ".")) : Number(raw);
      if (typeof raw === "boolean" || raw == null || raw === "" || !Number.isFinite(value) || !(value > 0)) return send(res, 400, { error: "Invalid amount.", code: "OFFER_INVALID" });
      const offered = Math.round((value + Number.EPSILON) * 100) / 100;
      const offers = app._doc.offers;
      const last = offers[offers.length - 1];
      if (last && last.status === "pending" && cents(last.amount) === cents(offered)) return send(res, 200, { already: true, priceOffer2211View: offerViewOf(app) });
      if (last && last.status === "pending") return send(res, 409, { error: "An offer is already waiting for an answer.", code: "OFFER_LIMIT", reason: "pending" });
      if (pr.negotiated2211 === true) return send(res, 409, { error: "A price was already agreed.", code: "OFFER_LIMIT", reason: "negotiated" });
      if (offers.length >= offer2211.MAX_OFFERS) return send(res, 409, { error: "Too many offers.", code: "OFFER_LIMIT", reason: "max", max: offer2211.MAX_OFFERS });
      const minAmount = offer2211.minAmountFor(total);
      const maxAmount = offer2211.maxAmountFor(total);
      if (maxAmount == null) {
        if (cents(offered) >= cents(total)) return send(res, 400, { error: "The offer must be lower than the current total.", code: "OFFER_NOT_LOWER", currentTotal: total, minAmount, currency });
      } else {
        if (cents(offered) === cents(total)) return send(res, 400, { error: "The offer is the same as the current total.", code: "OFFER_SAME", currentTotal: total, minAmount, maxAmount, currency });
        if (cents(offered) > cents(maxAmount)) return send(res, 400, { error: "The offer is too high.", code: "OFFER_TOO_HIGH", currentTotal: total, minAmount, maxAmount, currency });
      }
      if (cents(offered) < cents(minAmount)) return send(res, 400, { error: "The offer is too low.", code: "OFFER_TOO_LOW", currentTotal: total, minAmount, ...(maxAmount != null ? { maxAmount } : {}), currency });
      offers.push({ status: "pending", amount: offered, currency, originalTotal: total, createdAt: new Date(), expiresAt: new Date(Date.now() + 24 * 3600 * 1000) });
      // Ce que le serveur ENREGISTRERA si le prestataire accepte (vraie fonction) : écrit au journal pour la preuve.
      const n = offer2211.negotiatedPricing(pr, offered);
      state.log.push({ at: new Date().toISOString(), path: "/__serveur découpage", total: n.totalPrice, prestation: n.basePrice, frais: n.commission, net: n.netPayout, currency });
      return send(res, 201, { offer: { amount: offered, currency, status: "pending" }, priceOffer2211View: offerViewOf(app) });
    }
    if (/^\/applications\/[^/]+\/price-offer\/answer$/.test(p) && req.method === "POST") {
      const b = await readBody(req);
      state.log.push({ at: new Date().toISOString(), path: p, body: b });
      if (state.offerError) { const e = state.offerError; state.offerError = null; return send(res, e.status || 409, e.body); }
      return send(res, 200, { ok: true, answer: b.answer });
    }
    if (p === "/pricing/estimate" || p === "/pricing/estimate/public") return send(res, 404, { error: "not in mock" });
    if (p === "/site-events" || p.startsWith("/analytics") || p.startsWith("/site/")) return send(res, 200, { ok: true });
    return send(res, 404, { error: `mock663 : route non simulée ${req.method} ${p}` });
  } catch (e) {
    send(res, 500, { error: String(e && e.message ? e.message : e) });
  }
});
server.listen(PORT, "127.0.0.1", () => console.log(`mock-api663 sur http://127.0.0.1:${PORT}${PREFIX} (limite de candidature : ${dist1610.maxKm()} km)`));
