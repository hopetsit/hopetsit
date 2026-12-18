// 667 (LEO, 17/12/2026) — FAUX SERVEUR LOCAL pour ouvrir TOUTES les pages connectées du site, en deux mondes :
//   · « us » : Craig (propriétaire, Dallas, dollars) et Alex (gardien) — le cas réel du 16/12, données simulées ;
//   · « fr » : Camille (propriétaire, Paris, euros) et ses trois candidats.
//   PORT=8667 node scripts/mock-api667.js        NEXT_PUBLIC_API_BASE=http://localhost:8667/api/v1 npx next dev -p 3167
// Jeton local : « jeton-667-<owner|sitter|walker>-<us|fr> ». Rien n'est écrit en production, personne n'est prévenu.
// VRAI (chargé depuis le dépôt) : moteur de prix (pricingEngine620, applicationRepricing620.priceApplication, pricing),
// proposition de prix (priceOffer2211), règles de jours (postExtras1011), textes des messages de paiement, catalogue des
// PawPoints. SIMULÉ : comptes, base, paiement (aucune carte, aucun débit), positions.
// GET /__log = écritures reçues ; POST /__ctl { reset } ; { empty: true } = compte neuf ; { fail: "/chemin" } = panne 500.
const http = require("http");
const path = require("path");
const BACK = path.join(__dirname, "..", "..", "backend", "src");
process.env.OWNER_PRICE_661 = process.env.OWNER_PRICE_661 || "on";
process.env.DAY_RULE_667_FROM = process.env.DAY_RULE_667_FROM || "2026-01-01T00:00:00Z"; // « 2 jours partout » allumé, comme à la mise en ligne
const need = (p) => { try { return require(path.join(BACK, p)); } catch (e) { console.error("absent :", p, e.message.split("\n")[0]); return null; } };
const engine = need("utils/pricingEngine620.js");
const reprice = need("services/applicationRepricing620.js");
const pricingU = need("utils/pricing.js");
const offer2211 = need("services/priceOffer2211.js");
const extras = need("utils/postExtras1011.js");
const catalog = need("services/serviceCatalogService.js");
const cat607 = need("services/pawPointsCatalog607.js");
const ranks = need("services/ranks611.js") || need("utils/ranks611.js");
const paychat = need("services/paymentChatMessages667.js");
const PORT = Number(process.env.PORT || 8667);
const PREFIX = "/api/v1";
const DAY = process.env.DAY || new Date().toISOString().slice(0, 10);
const plus = (n) => new Date(Date.parse(`${DAY}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const iso = (d) => `${d}T00:00:00.000Z`;
const PIC = (n) => `http://localhost:${PORT}/pic/${n}.svg`;
const svg = (n) => { const c = [["#FFB58A", "#7A3B1E"], ["#9CC2FF", "#1B3F8F"], ["#A9E5C2", "#0B5A33"], ["#FFD98A", "#7A4A00"], ["#FFB3C8", "#8A1840"]][n % 5]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${c[0]}"/><circle cx="100" cy="82" r="38" fill="${c[1]}"/><path d="M28 200c0-46 32-72 72-72s72 26 72 72z" fill="${c[1]}"/></svg>`; };
const oid = (a, n) => a.repeat(20) + String(n).padStart(4, "0");

function world(w) {
  const us = w === "us";
  const cur = us ? "USD" : "EUR";
  const at = (lat, lng) => (us ? { lat: 32.7767 + lat, lng: -96.797 + lng, city: "Dallas" } : { lat: 48.8566 + lat, lng: 2.3522 + lng, city: "Paris" });
  const me = { name: us ? "Craig Miller" : "Camille Durand", email: us ? "craig@test.invalid" : "camille@test.invalid", city: us ? "Dallas" : "Paris", country: us ? "US" : "FR", currency: cur, language: us ? "en" : "fr" };
  const rex = { id: oid("f", 1), petName: "Rex", breed: "Corgi", category: "dog", age: 3, weight: "12", height: "30", avatar: { url: PIC(3) } };
  const people = [
    { id: oid("b", 1), name: us ? "Alex Brown" : "Léa Martin", rating: 4.7, reviewsCount: 8, identityVerified: true, avatar: PIC(0), dailyRate: us ? 80 : 28, location: { ...at(0.012, 0.01), coordinates: [at(0, 0.01).lng, at(0.012, 0).lat] }, distanceKm655: 2 },
    { id: oid("b", 2), name: us ? "Maria Lopez" : "Inès Petit", rating: 4.9, reviewsCount: 12, identityVerified: true, avatar: PIC(4), dailyRate: us ? 60 : 30, location: { ...at(-0.02, 0.014) }, distanceKm655: 3 },
    { id: oid("b", 3), name: us ? "Sarah Cohen" : "Sarah Cohen", rating: 0, reviewsCount: 0, avatar: "", dailyRate: us ? 55 : 34, location: { ...at(0.03, -0.03) }, distanceKm655: 4 },
  ].map((p) => ({ ...p, city: me.city, country: me.country, currency: cur, extraPetRate: 5, walkRates: [{ durationMinutes: 60, basePrice: us ? 25 : 12, enabled: true, currency: cur }], bio: us ? "I have looked after dogs for six years. Daily walks and lots of play." : "Je garde des chiens depuis 6 ans, promenades quotidiennes et jeux." }));
  const post = { _id: oid("d", 1), id: oid("d", 1), ownerId: oid("a", 1), body: us ? "Looking for someone to take care of Rex." : "Je cherche quelqu'un pour garder Rex.", postType: "request", status: "open", serviceTypes: ["house_sitting"], houseSittingVenue: "owners_home", serviceLocation: "at_owner", dateMode: "exact", startDate: iso(plus(7)), endDate: iso(plus(10)), dayOnly: true, startDay: plus(7), endDay: plus(10), animalTypes: ["dog"], animalCount: 1, pets: [rex], petIds: [rex.id], location: at(0, 0), createdAt: new Date().toISOString(), currency: cur };
  const priced = (a) => {
    const doc = { serviceType: "house_sitting", pricing: a._pricing || null, duration: null };
    const out = reprice && reprice.priceApplication ? reprice.priceApplication({ application: doc, post, provider: a._who, providerRole: "sitter" }) : null;
    if (!out) return null;
    return { ...out, ownerUnitRate: Math.round(out.appliedRate * (1 + out.commissionRate) * 100) / 100 };
  };
  const apps = people.map((p, i) => ({ id: oid("e", i + 1), postId: post.id, status: "pending", createdAt: new Date(Date.now() - i * 36e5).toISOString(), serviceType: "house_sitting", startDate: post.startDate, endDate: post.endDate, serviceDay: post.startDay, endDay: post.endDay, dayOnly: true, petName: "Rex", description: p.bio, sitter: p, _who: p }));
  for (const a of apps) a._pricing = priced(a);
  // Alex / Léa a augmenté son tarif depuis sa candidature : le tarif ANNONCÉ reste (Daniel, 16/12).
  apps[1]._who = { ...apps[1]._who, dailyRate: apps[1]._who.dailyRate + 15 };
  const slot = { serviceDay: plus(1), endDay: plus(3), startDate: `${plus(1)}T16:00:00.000Z`, timeSlot: "10:00 AM", serviceType: "house_sitting" };
  const bk = (id, o) => ({ id: oid("c", id), status: "paid", paymentStatus: "paid", confirmationStatus: "none", serviceType: "house_sitting", dayOnly: true, dayOnly661: true, timeSlot: "All Day", timeZone661: us ? "America/Chicago" : "Europe/Paris", handover: {}, timeline: [], pets: [rex], otherParty: people[0], createdAt: iso(plus(-6)), updatedAt: iso(plus(-1)), ...o, date: iso(o.serviceDay), startDate: iso(o.serviceDay), endDate: iso(o.endDay || o.serviceDay), endDay: o.endDay || o.serviceDay, handoverOpensAt661: `${o.serviceDay}T0${us ? 6 : 0}:00:00.000Z` });
  const price = (b) => { const x = pricingU.calculateTotalWithAddOns(b, [], cur, 0.2); return { ...x, basePrice: b }; };
  const bookings = [
    bk(1, { serviceDay: DAY, endDay: plus(2), handoverCode: "4821", pricing: price(us ? 160 : 84) }),
    bk(2, { serviceDay: plus(9), status: "agreed", paymentStatus: "pending", otherParty: people[1], pricing: price(us ? 60 : 30) }),
    bk(3, { serviceDay: plus(-12), endDay: plus(-10), status: "completed", confirmationStatus: "confirmed", serviceEndedAt: `${plus(-10)}T18:00:00.000Z`, pricing: price(us ? 240 : 112) }),
    bk(4, { serviceDay: plus(-30), status: "cancelled", paymentStatus: "refunded", otherParty: people[2], cancelledAt: `${plus(-31)}T18:00:00.000Z`, pricing: price(us ? 55 : 34) }),
  ];
  const sys = (kind, mins, body) => ({ id: oid("7", kind === "payment_confirmed" ? 1 : 2), conversationId: oid("9", 1), senderRole: "system", senderId: oid("a", 1), body, type: "text", createdAt: new Date(Date.now() - mins * 6e4).toISOString(), metadata: { kind, bookingId: oid("c", 1), intentId: "int_x", ...slot } });
  const messages = [
    // Textes réels écrits en FRANÇAIS par le serveur, dans une conversation entre deux Américains (16/12).
    sys("payment_confirmed", 95, "✅ Paiement confirmé. La réservation est active — vous pouvez désormais discuter ici."),
    sys("rendezvous_prompt", 94, "👋 Bonjour ! Discutons ici pour convenir du lieu et de l'heure de rencontre."),
    { id: oid("7", 3), senderRole: "owner", senderId: oid("a", 1), type: "text", body: us ? "Why is everything in French?" : "Bonjour Léa ! Rex adore les longues balades.", createdAt: new Date(Date.now() - 80 * 6e4).toISOString(), deliveredAt: new Date().toISOString(), readAt: new Date().toISOString() },
    { id: oid("7", 4), senderRole: "sitter", senderId: people[0].id, type: "text", body: us ? "Ha, no idea! See you tomorrow at 10 AM." : "Parfait, à demain à 10 h !", createdAt: new Date(Date.now() - 60 * 6e4).toISOString() },
  ];
  const conversations = [
    { id: oid("9", 1), ownerId: oid("a", 1), sitterId: people[0].id, participantName: people[0].name, participantAvatar: people[0].avatar, otherParty: { id: people[0].id, name: people[0].name, role: "sitter", email: "", avatar: people[0].avatar }, lastMessage: "👋 Bonjour ! Discutons ici pour convenir du lieu et de l'heure de rencontre.", lastMessageKind: "", lastMessageAt: new Date(Date.now() - 60 * 6e4).toISOString(), unreadCount: 2, isOnline: true },
    { id: oid("9", 2), ownerId: oid("a", 1), sitterId: people[1].id, participantName: people[1].name, participantAvatar: people[1].avatar, otherParty: { id: people[1].id, name: people[1].name, role: "sitter", email: "", avatar: people[1].avatar }, lastMessage: "Sent a photo", lastMessageKind: "image", lastMessageAt: new Date(Date.now() - 26 * 36e5).toISOString(), unreadCount: 0, isOnline: false },
    { id: oid("9", 3), ownerId: oid("a", 1), sitterId: people[2].id, participantName: people[2].name, participantAvatar: "", otherParty: { id: people[2].id, name: people[2].name, role: "sitter", email: "", avatar: "" }, lastMessage: "🎤 Message vocal", lastMessageKind: "audio", lastMessageAt: new Date(Date.now() - 50 * 36e5).toISOString(), unreadCount: 0 },
  ];
  const notifs = us
    ? [["booking_paid_owner", "Payment confirmed", "Your booking with Alex is confirmed."], ["application_received", "New candidate", "Maria answered your request."], ["friend_request", "Friend request", "Sarah wants to be your friend."]]
    : [["booking_paid_owner", "Paiement confirmé", "Ta réservation avec Léa est confirmée."], ["application_received", "Nouveau candidat", "Inès a répondu à ta demande."], ["friend_request", "Demande d'ami", "Sarah veut être ton ami."]];
  return { us, cur, me, rex, people, post, apps, bookings, messages, conversations, priced, at,
    notifications: notifs.map(([type, title, body], i) => ({ id: oid("8", i + 1), type, title, body, data: {}, createdAt: new Date(Date.now() - (i + 1) * 31 * 6e4).toISOString(), readAt: i === 2 ? new Date().toISOString() : null })) };
}
let W = { us: world("us"), fr: world("fr") };
const st = { log: [], empty: false, fail: "" };
const pubApp = ({ _who, _pricing, ...a }, w) => ({ ...a, pricing: _pricing, priceOffer2211View: offer2211 && offer2211.ownerView ? offer2211.ownerView({ status: a.status, pricing: _pricing, priceOffer2211: { offers: [] } }, Date.now(), { booking: null, blocker: null, endAt: new Date(w.post.endDate) }) : null });
const PLANS = [["monthly", 6.99, 30], ["yearly", 49.99, 365], ["family", 9.99, 30], ["family_yearly", 69.99, 365], ["premium_monthly", 7.99, 30], ["premium_yearly", 59.99, 365]];
const BOOST = [["bronze", 3.99, 3], ["silver", 7.99, 7], ["gold", 11.99, 15], ["platinum", 19.99, 30]];

http.createServer(async (rq, rs) => {
  const send = (s, b) => { rs.writeHead(s, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" }); rs.end(b === undefined ? "" : JSON.stringify(b)); };
  if (rq.method === "OPTIONS") return send(204);
  const u = new URL(rq.url, `http://localhost:${PORT}`);
  const pic = /^\/pic\/(\d+)\.svg$/.exec(u.pathname);
  if (pic) { rs.writeHead(200, { "Content-Type": "image/svg+xml", "Access-Control-Allow-Origin": "*", "Cache-Control": "max-age=3600" }); return rs.end(svg(Number(pic[1]))); }
  if (u.pathname.startsWith("/socket.io")) return send(400, { code: 0, message: "pas de temps réel ici" });
  const p = u.pathname.replace(PREFIX, "");
  const tok = /jeton-667-(owner|sitter|walker)-(us|fr)/.exec(String(rq.headers.authorization || "")) || [];
  const role = tok[1] || "";
  const w = W[tok[2] || "fr"];
  const body = await new Promise((ok) => { let t = ""; rq.on("data", (c) => { t += c; }); rq.on("end", () => { try { ok(JSON.parse(t || "{}")); } catch { ok({}); } }); });
  if (p === "/__ctl") { if (body.reset) { W = { us: world("us"), fr: world("fr") }; st.log = []; st.empty = false; st.fail = ""; } if (body.empty !== undefined) st.empty = body.empty; if (body.fail !== undefined) st.fail = body.fail; if (body.meetOn !== undefined) st.meetOn = body.meetOn; if (body.payCode !== undefined) st.payCode = body.payCode; if (body.payState !== undefined) st.payState = body.payState; if (body.meetPast) for (const k of ["us", "fr"]) if (W[k].meet) { W[k].meet.startAt = new Date(Date.now() - 2 * 3600e3); } return send(200, { ok: true }); }
  if (p === "/__log") return send(200, st.log);
  if (rq.method !== "GET" && !/site-events|analytics|app-locale|viewed|candidates-viewed/.test(p)) st.log.push({ m: rq.method, p, role, body });
  if (st.fail && p.startsWith(st.fail)) return send(500, { error: "panne simulée" });
  const myId = { owner: oid("a", 1), sitter: oid("a", 2), walker: oid("a", 3) }[role];
  const E = st.empty;
  const priv = /^\/(bookings|applications\/my|posts\/my|conversations|users\/me|wallet|invoices|notifications|friends|pets|subscriptions\/status|boost\/status|map-boost\/status|pawpoints\/(me|history))/;
  if (priv.test(p) && !role) return send(401, { error: "Authentication required." });
  // ── rencontre gratuite (667) : états calculés par le VRAI serveur (services/preMeet667.view), rien en base ──
  if (p.startsWith("/pre-meet667")) {
    const svc = require(require("path").join(__dirname, "..", "..", "backend", "src", "services", "preMeet667.js"));
    if (p === "/pre-meet667/status") return send(200, { enabled: st.meetOn === true });
    if (!role) return send(401, { error: "Authentication required." });
    if (!st.meetOn) return send(404, { error: "Not available.", code: "PRE_MEET_OFF", enabled: false });
    const side = role === "owner" ? "owner" : "provider", other = side === "owner" ? "provider" : "owner", conv = oid("9", 1), tz = w.us ? "America/Chicago" : "Europe/Paris";
    const a = w.apps[0], net = a._pricing || {};
    const ctx = { state: a.status === "accepted" ? "booking_waiting_payment" : "application_waiting_owner", viewerSide: side, applicationId: a.id, bookingId: a.booking ? a.booking.id : null, postId: w.post.id, serviceType: "house_sitting", slot: { startDay: w.post.startDay, endDay: w.post.endDay, tbd: false }, price: { amount: side === "owner" ? net.totalPrice : net.netPayout, currency: w.cur }, petNames: ["Rex"], petPhoto: "" };
    const meta = (m) => ({ kind: "pre_meet_667", meetId: m._id, status: m.status, turn: m.turn, proposedBy: m.proposedBy, providerRole: m.providerRole, startAt: new Date(m.startAt).toISOString(), durationMin: m.durationMin, tz: m.tz, placeLabel: m.placeLabel, lat: m.lat, lng: m.lng });
    const sync = (m) => { const x = w.messages.find((y) => y.metadata && y.metadata.meetId === m._id); const body = svc.plainText(m, w.us ? "en" : "fr"); if (x) { x.metadata = meta(m); x.body = body; } else w.messages.push({ id: oid("7", 900 + w.messages.length), senderRole: role, senderId: myId667, type: "text", body, metadata: meta(m), createdAt: new Date().toISOString() }); };
    const myId667 = { owner: oid("a", 1), sitter: oid("a", 2), walker: oid("a", 3) }[role];
    const slot = (b, cur) => { const at = svc.toInstant(b.day, b.time, tz); if (!at) return { err: [400, "MEET_DATE_INVALID"] }; if (at < Date.now() + 9e5) return { err: [400, "MEET_DATE_PAST"] }; if (!String(b.placeLabel || cur || "").trim()) return { err: [400, "MEET_PLACE_REQUIRED"] }; return { startAt: at, durationMin: b.durationMin || 30, placeLabel: b.placeLabel || cur, lat: b.lat ?? null, lng: b.lng ?? null, tz }; };
    const no = ([c, code]) => send(c, { error: "english server text", code });
    const m = w.meet;
    if (p === "/pre-meet667/mine") return send(200, { enabled: true, items: m && m.active ? [{ ...svc.view(m, side), otherName: side === "owner" ? w.people[0].name.split(" ")[0] : w.me.name.split(" ")[0], otherPhoto: side === "owner" ? w.people[0].avatar : PIC(2), otherId: side === "owner" ? w.people[0].id : oid("a", 1), otherRole: side === "owner" ? "sitter" : "owner", petName: "Rex" }] : [] });
    if (p.startsWith("/pre-meet667/conversation/")) {
      if (rq.method === "GET") { const v = p.endsWith(conv) ? svc.view(m, side) : null; const live = !!(m && m.active && !(v && v.after)); return p.endsWith(conv) ? send(200, { enabled: true, side, canPropose: !live, meet: v, context: ctx, tz }) : no([409, "MEET_NOT_AVAILABLE"]); }
      if (m && m.active && !svc.view(m, side).after) return no([409, "MEET_ALREADY_ACTIVE"]);
      const s1 = slot(body); if (s1.err) return no(s1.err);
      w.meet = { _id: oid("b", 700 + st.log.length), conversationId: conv, ownerId: oid("a", 1), providerId: w.people[0].id, providerRole: "sitter", proposedBy: side, turn: other, status: "PENDING", active: true, outcome: "", note: String(body.note || ""), ...s1, createdAt: new Date(), history: [{ ...s1, by: side }] };
      sync(w.meet); return send(200, { meet: svc.view(w.meet, side) });
    }
    const action = p.split("/").pop(); if (!m) return no([404, "MEET_NOT_FOUND"]);
    if (!svc.view(m, side).can[action]) return no([409, "MEET_NOT_ALLOWED"]);
    if (action === "accept") Object.assign(m, { status: "ACCEPTED", turn: "" });
    else if (action === "decline" || action === "cancel") Object.assign(m, { status: action === "decline" ? "DECLINED" : "CANCELLED", turn: "", active: false });
    else if (action === "reschedule") { const s2 = slot(body, m.placeLabel); if (s2.err) return no(s2.err); Object.assign(m, s2, { status: "RESCHEDULE_PROPOSED", turn: other }); m.history.push({ ...s2, by: side }); }
    else { // une réponse par côté ; celle du propriétaire clôt la rencontre (preMeet667.act)
      m.outcomes = { ...(m.outcomes || {}), [side]: body.outcome };
      if (side === "owner") Object.assign(m, { active: false, status: body.outcome === "happened" || body.outcome === "stop" ? "COMPLETED" : "NO_SHOW" });
    }
    sync(m); return send(200, { meet: svc.view(m, side) });
  }
  switch (true) {
    case p === "/users/me/profile": {
      const base = { id: myId, role, ...w.me, emailVerified: true, verified: true, identityVerified: role !== "owner", createdAt: iso(plus(-60)), avatar: { url: PIC(2) }, bio: w.us ? "Rex and I live near White Rock Lake." : "Rex et moi habitons près du canal.", location: { city: w.me.city, coordinates: [w.at(0, 0).lng, w.at(0, 0).lat] }, mobile: "0600000000", countryCode: w.us ? "+1" : "+33", preferences: { hideFromMap: false } };
      const pro = role === "owner" ? {} : { dailyRate: w.us ? 80 : 28, hourlyRate: 0, weeklyRate: w.us ? 480 : 170, monthlyRate: 0, visitRate: w.us ? 25 : 12, visitDurationMinutes: 30, walkRates: [{ durationMinutes: 30, basePrice: w.us ? 18 : 8, enabled: true, currency: w.cur }, { durationMinutes: 60, basePrice: w.us ? 25 : 12, enabled: true, currency: w.cur }], rating: 4.7, reviewsCount: 8 };
      return send(200, { profile: { ...base, ...pro, ...(rq.method === "PUT" ? body : {}) }, user: { ...base, ...pro } });
    }
    case p === "/users/me/roles": return send(200, { roles: ["owner", "sitter", "walker"] });
    case p === "/users/switch-role": return send(200, { token: `jeton-667-${body.targetRole}-${tok[2]}`, role: body.targetRole, user: { id: myId, ...w.me } });
    case p === "/users/me/benefits": return send(200, { pawFollowActive: !E, familyActive: false, pawspotActive: !E, premiumActive: !E, isPremium: !E, boostExpiry: null });
    case p === "/users/me/notification-prefs": return send(200, { sound: "frog", categories: {}, email: true });
    case p === "/users/me/billing-info": return send(200, { billingInfo: {} });
    case p.startsWith("/users/me/favorites"): return send(200, { favorites: [], items: [], ids: [] });
    case p.startsWith("/users/me/viewed-providers"): return send(200, { items: [], providers: [] });
    case p === "/users/me/presentation-video": return send(200, { video: null });
    case p === "/users/me/map-prefs": return send(200, { prefs: {} });
    case p.startsWith("/users/me"): return send(200, { ok: true });
    case p === "/pets/my-pets" || p === "/pets" || p === "/pets/me": return send(200, { pets: E ? [] : [w.rex] });
    case p === "/posts/my": return send(200, { posts: E || role !== "owner" ? [] : [{ ...w.post, ...extras.publicExtras(w.post) }] });
    case p === "/posts/requests": return send(200, { posts: E ? [] : [{ ...w.post, owner: { id: oid("a", 1), name: w.me.name, avatar: PIC(2) }, distanceKm655: 3 }], count: 1, applyMaxKm: 250 });
    case p.startsWith("/posts/by-id/"): return send(200, { post: { ...w.post, ...extras.publicExtras(w.post), owner: { id: oid("a", 1), name: w.me.name, avatar: PIC(2) } } });
    case /^\/posts\/[a-f0-9]{24}$/.test(p) && rq.method === "PATCH": {
      const t = w.post;
      if (body.startDate) t.startDate = new Date(body.startDate).toISOString();
      if (body.endDate) t.endDate = new Date(body.endDate).toISOString();
      if (body.dateMode) t.dateMode = body.dateMode;
      if (Number(body.animalCount) > 0) t.animalCount = Math.min(50, Math.round(Number(body.animalCount)));
      if (body.startDate) Object.assign(t, extras.resolveExtras(body, t));
      for (const a of w.apps) if (a.status === "pending") { a._pricing = w.priced(a); a.startDate = t.startDate; a.endDate = t.endDate; a.serviceDay = t.startDay; a.endDay = t.endDay; }
      const ch = w.apps.find((a) => a.status === "accepted"); let c667 = null;
      if (ch) { const before = ch._pricing.totalPrice; ch._pricing = w.priced(ch); if (ch.booking) ch.booking.pricing = ch._pricing; c667 = { applicationId: ch.id, bookingId: ch.booking ? ch.booking.id : "", before, after: ch._pricing.totalPrice, released: false, updated: true }; }
      return send(200, { message: "ok", post: { ...t, ...extras.publicExtras(t) }, repricedApplications: w.apps.length, ...(c667 ? { chosenRepriced667: c667, negotiationsCancelled667: 1 } : {}) });
    }
    case p === "/applications/my": return send(200, { applications: E ? [] : role === "owner" ? w.apps.map((a) => pubApp(a, w)) : [{ ...pubApp(w.apps[0], w), owner: { id: oid("a", 1), name: w.me.name } }] });
    case /^\/applications\/[^/]+\/respond$/.test(p): {
      const a = w.apps.find((x) => p.includes(x.id)); if (!a) return send(404, {});
      a.status = body.action === "accept" ? "accepted" : "rejected";
      if (a.status === "accepted") a.booking = { id: oid("c", 9), status: "agreed", paymentStatus: "pending", pricing: a._pricing };
      return send(200, { application: pubApp(a, w), booking: a.booking || null });
    }
    // 667 — refus du serveur de paiement (vrais textes : utils/intentState667.refusal) et lecture de l'état.
    case /create-payment-intent$/.test(p) && !!st.payCode: { const r = { PAYMENT_ALREADY_SUCCEEDED: [400, "paid"], PAYMENT_PROCESSING: [409, "processing"], PAYMENT_STATUS_UNKNOWN: [503, "unknown"] }[st.payCode]; const b = r ? require(require("path").join(__dirname, "..", "..", "backend", "src", "utils", "intentState667.js")).refusal(r[1], "int_local_667") : null; return b ? send(b.status, b.body) : send(409, { error: "busy", code: st.payCode }); }
    case /\/payment-status$/.test(p): return send(200, { status: st.payState === "PAID" ? "paid" : "agreed", paid: st.payState === "PAID", settling: st.payState === "SUCCEEDED", paymentIntentId: "int_local_667", paymentIntentStatus: st.payState || "PENDING" });
    case /\/confirm-payment\//.test(p): return send(200, { booking: { id: oid("c", 9), paymentStatus: "paid" } });
    case /create-payment-intent|payment-intent/.test(p): return send(200, { clientSecret: "secret_local_667", paymentIntentId: "int_local_667", currency: w.cur, amount: 13440, booking: { id: oid("c", 9), pricing: w.apps[0]._pricing } });
    case p === "/bookings/my": return send(200, { bookings: E ? [] : role === "owner" ? w.bookings : w.bookings.map((b) => ({ ...b, otherParty: { id: oid("a", 1), name: w.me.name, avatar: PIC(2) }, handoverCode: undefined })) });
    case /^\/bookings\/[a-f0-9]{24}\/agreement$/.test(p): return send(200, { booking: w.bookings.find((b) => p.includes(b.id)) || w.bookings[0] });
    case /^\/bookings\/[a-f0-9]{24}\/provider-location$/.test(p): return send(200, { location: null, active: false });
    case /^\/bookings\/[a-f0-9]{24}$/.test(p): return send(200, { booking: w.bookings.find((b) => p.includes(b.id)) || w.bookings[0] });
    case p === "/conversations/list": return send(200, { conversations: E ? [] : w.conversations });
    case /^\/conversations\/[^/]+\/messages$/.test(p):
      if (rq.method === "POST") { const m = { id: oid("7", 50 + st.log.length), senderRole: role, senderId: myId, type: "text", body: body.body, createdAt: new Date().toISOString() }; w.messages.push(m); return send(201, { message: m }); }
      return send(200, { messages: p.includes(oid("9", 1)) ? w.messages : [] });
    case p.startsWith("/conversations/start"): return send(201, { conversation: { id: oid("9", 1) } });
    case p === "/notifications/my": return send(200, { notifications: E ? [] : w.notifications });
    case p.startsWith("/notifications/"): return send(200, { ok: true });
    case p === "/home663/unread": return send(200, { on: true, items: E ? [] : [{ conversationId: oid("9", 1), otherId: w.people[0].id, otherRole: "sitter", mySide: role === "owner" ? "owner" : "provider", name: w.people[0].name, avatar: w.people[0].avatar, unread: 2, lastAt: new Date().toISOString() }] });
    case p === "/wallet": return role === "owner" ? send(403, {}) : send(200, { balance: E ? 0 : 142.5, currency: w.cur, pendingAmount: 0, pendingEscrowTotal: E ? 0 : 160 });
    case p === "/invoices/my": return send(200, { invoices: E ? [] : [{ id: oid("6", 1), invoiceNumber: "HPS-2026-000123", issuedAt: `${plus(-10)}T18:00:00.000Z`, serviceType: "house_sitting", grossAmount: w.us ? 288 : 134.4, total: w.us ? 288 : 134.4, currency: w.cur, providerName: w.people[0].name, ownerName: w.me.name }] });
    case p === "/subscriptions/plans": return send(200, { plans: PLANS.map(([id, amount, d]) => ({ id, plan: id, amount, currency: w.cur, intervalDays: d, amountPerDay: amount / d, features: {} })) });
    case p === "/subscriptions/status": return send(200, E ? { plan: "free", status: "inactive", isPremium: false, features: {}, payments: [] } : { plan: "premium_monthly", status: "active", isPremium: true, currentPeriodStart: iso(plus(-6)), currentPeriodEnd: iso(plus(84)), cancelAtPeriodEnd: true, features: {}, payments: [], isGift: true });
    case p === "/pawspots/plans": return send(200, { plans: [{ plan: "monthly", amount: 4.99, currency: w.cur, intervalDays: 30 }, { plan: "yearly", amount: 39.99, currency: w.cur, intervalDays: 365 }] });
    case p === "/boost/packages" || p === "/map-boost/packages": return send(200, { packages: BOOST.map(([tier, amount, days]) => ({ tier, amount, days, currency: w.cur })) });
    case p === "/boost/status" || p === "/map-boost/status": return send(200, { isActive: false });
    case p === "/pawpoints/catalog": return send(200, { catalog607: cat607 && cat607.buildCatalog607 ? cat607.buildCatalog607([]) : null, ranks611: ranks && ranks.catalog ? ranks.catalog() : null, subscriptionRewards: [], rewards: [], levels: [], earnRules: [], goldCreatorMin: 1000 });
    case p === "/pawpoints/me": return send(200, { points: 2400, lifetime: 2400, spendable: 1600, contributions: 12, spotsLiked: 3, level: null, nextLevel: null, bonusPct: 0, isGoldCreator: false, goldCreatorMin: 1000, levels: [], earnRules: [], claimedRewardKeys: [] });
    case p === "/pawpoints/history": return send(200, { items: [], history: [] });
    case p === "/pawpoints/pins": return send(200, { podium: [] });
    case p === "/app-config/services": return send(200, catalog.getServices620());
    case p === "/app-config/chat-features": return send(200, { media: true, voice: true, reply: true });
    case p === "/app-config/public-promo": return send(200, { code: "", enabled: false });
    case p === "/friends": return send(200, { friends: E ? [] : [{ id: oid("5", 1), status: "accepted", iShare: true, theyShare: true, other: { id: w.people[2].id, name: w.people[2].name, model: "Owner", avatar: "" } }] });
    case p === "/friends/requests": return send(200, { incoming: [], outgoing: [], requests: [] });
    case p === "/friends/family/members": return send(200, { members: [], maxMembers: 5, remainingSlots: 5, isFamily: false });
    case p === "/friends/live-state": return send(200, { active: false, startedAt: null, followers: 0 });
    case p === "/friends/live-positions": return send(200, { positions: [] });
    case p === "/friends/members/world" || p === "/friends/members/nearby": return send(200, { members: w.people.map((x, i) => ({ id: x.id, name: x.name, role: "sitter", roles: [{ id: x.id, role: "sitter" }], avatar: x.avatar, location: { coordinates: [x.location.lng, x.location.lat] }, city: x.city, approx: true, approxKm: 1, priceFrom: x.dailyRate, priceUnit: "day", currency: w.cur, rating: x.rating, reviewsCount: x.reviewsCount, identityVerified: !!x.identityVerified, online: i === 0 })) });
    case p === "/map-pois/nearby": return send(200, { pois: [{ _id: oid("4", 1), title: w.us ? "White Rock Vet" : "Clinique du Canal", category: "vet", address: w.us ? "2 Main St" : "2 quai de Valmy", openingHours: "Mo-Su 08:00-20:00", location: { type: "Point", coordinates: [w.at(0, 0.006).lng, w.at(0.004, 0).lat] }, status: "approved" }] });
    case p.startsWith("/map-reports"): return send(200, { reports: [] });
    case p.startsWith("/pawspots"): return send(200, { spots: [], items: [] });
    case p.startsWith("/plush"): return send(200, { plush: [], items: [], collection: [] });
    case /^\/(sitters|walkers)\/nearby$/.test(p) || p === "/sitters" || p === "/walkers": return send(200, { [p.split("/")[1]]: w.people.map((x) => ({ ...x, id: p.startsWith("/walkers") ? x.id.replace(/^b{4}/, "7777") : x.id, location: { city: x.city, coordinates: [x.location.lng, x.location.lat] }, distanceInMeters: (x.distanceKm655 || 2) * 1000 })) });
    case /^\/(sitters|walkers)\/[^/]+$/.test(p): { const k = p.split("/")[1].slice(0, -1); const x = [...W.us.people, ...W.fr.people].find((y) => p.replace("/7777", "/bbbb").endsWith(y.id)) || w.people[0]; return send(200, { [k]: { ...x, reviews: [{ id: "r1", verifiedBooking: true, rating: 5, comment: w.us ? "Great with Rex!" : "Parfait avec Rex !", authorName: "Tom", createdAt: iso(plus(-20)) }], createdAt: iso(plus(-200)) } }); }
    case p === "/pricing/estimate" || p === "/pricing/estimate/public": {
      const post = body.post || (body.postId ? w.post : body);
      const serviceType = engine.serviceKey(body.serviceType) || engine.mainService(post);
      if (body.direct === true && body.providerId) { // aperçu d'une réservation directe : le vrai calcul (utils/directPrice667)
        const who = [...W.us.people, ...W.fr.people].find((x) => x.id === String(body.providerId).replace(/^7777/, "bbbb")) || w.people[0], D = need("utils/directPrice667.js"), walk = body.providerRole === "walker"; let t = null;
        try { t = D.directTier({ provider: walk ? D.walkerRates(who, Number(body.durationMinutes)) : who, providerType: walk ? "walker" : "sitter", owner: null, serviceType, houseSittingVenue: post.houseSittingVenue, serviceLocation: post.serviceLocation, startDate: post.startDate, endDate: post.endDate, serviceDate: post.startDate, durationMinutes: Number(body.durationMinutes) || undefined }); } catch { /* aucun tarif */ }
        const x = t && D.directTotals({ basePrice: t.basePrice, currency: w.cur, commissionRate: 0.2, extraPets: D.extraPetsFor({ provider: who, petCount: body.petCount ?? 1, currency: w.cur }) });
        return send(200, { serviceType, direct: true, unit: post.houseSittingVenue === "sitters_home" ? "night" : engine.unitFor(serviceType), currency: w.cur, quantity: t ? t.quantity : null, days: t ? t.totalDays : null, unitTotal: x ? x.basePrice : null, commission: x ? x.commission : null, ownerTotal: x ? x.totalPrice : null, extraPets: x ? x.extraPets : null, indicative: !x });
      }
      let rate = Number(body.rate), cr = 0.2, weekly = null, src = "body";
      if (!(rate > 0) && body.providerId) {
        const a = [...W.us.apps, ...W.fr.apps].find((x) => x._who.id === body.providerId); const who = a ? a._who : w.people[0];
        const r = engine.rateFor(who, serviceType, { durationMinutes: Number(post.walkDurationMinutes) || undefined }); if (!r) return send(200, { rateSource: "none", code: "NO_RATE", unitRate: 0, ownerTotal: null });
        rate = r.rate; weekly = Number(who.weeklyRate) || null; src = r.source; cr = pricingU.commissionRateForProvider(who.isTopSitter === true);
      }
      if (!(rate > 0)) { const q = engine.quantityFor(post || {}, serviceType); const min = Math.min(...w.people.map((x) => (serviceType === "dog_walking" ? x.walkRates[0].basePrice : x.dailyRate))); return send(200, { serviceType, indicative: true, fromRate: min, unit: q.unit, quantity: q.quantity, ownerTotalFrom: q.quantity ? Math.round(min * q.quantity * 120) / 100 : null, basedOn: 3, currency: w.cur, rateSource: "market", unitRate: min, unitTotal: null, ownerTotal: null, commissionRate: 0.2 }); }
      return send(200, { serviceType, ...engine.estimate({ serviceType, rate, post, commissionRate: cr, currency: body.currency || w.cur, weeklyRate: weekly }), rateSource: src });
    }
    case p.startsWith("/supply/city"): return send(200, { city: u.searchParams.get("city") || "", sitters: 8, walkers: 6, total: 14, radiusKm: 25 });
    case p.startsWith("/geo/cities"): return send(200, [{ name: w.me.city, admin: w.us ? "Texas" : "Île-de-France", country: w.us ? "United States" : "France", countryCode: w.me.country, lat: w.at(0, 0).lat, lng: w.at(0, 0).lng }]);
    case p.startsWith("/geo/postal"): return send(200, { ok: true, code: u.searchParams.get("code"), country: u.searchParams.get("country"), places: [{ city: w.me.city, country: w.me.country, lat: w.at(0, 0).lat, lng: w.at(0, 0).lng }] });
    case p === "/reviews" && rq.method === "POST": return send(400, { error: "You can leave a review once the service is over.", code: "REVIEW_TOO_EARLY" });
    case p.startsWith("/reviews"): return send(200, { reviews: [], review: null });
    case p.startsWith("/public/providers"): return send(200, { providers: w.people.map((x) => ({ id: x.id, role: "sitter", name: x.name, avatar: x.avatar, city: x.city, rating: x.rating, reviewsCount: x.reviewsCount, dailyRate: x.dailyRate, currency: w.cur, location: { coordinates: [x.location.lng, x.location.lat] }, lat: x.location.lat, lng: x.location.lng })), total: 3 });
    case p.startsWith("/walks") || p.startsWith("/site-events") || p.startsWith("/analytics"): return send(200, { ok: true, walks: [] });
    case p === "/app-config/announcements": return send(200, { announcements: [] });
    case p === "/posts/requests/public-stats": return send(200, { city: u.searchParams.get("city") || "", radiusKm: 25, requests30d: 12, openNow: 4, total: 12 });
    case p.endsWith("/iban/bank-fields"): return send(200, { defaultCountry: w.me.country, walletCurrency: w.cur, prefill: { city: w.me.city, postcode: w.us ? "75201" : "75010", state: w.us ? "TX" : "" } });
    case p.endsWith("/iban"): return send(200, {});
    case p.endsWith("/me/availability"): return send(200, { availableDates: [], unavailableDates: [], availableTimeSlots: [] });
    case p.startsWith("/owner-signals"): return send(200, { ok: true });
    case /^\/(sitters|walkers)\/[^/]+\/availability$/.test(p): return send(200, { availableDates: [], unavailableDates: [], availableTimeSlots: [] });
    default: st.log.push({ m: "404 " + rq.method, p }); return send(404, { error: `mock667 : route non simulée ${rq.method} ${p}` });
  }
}).listen(PORT, "127.0.0.1", () => console.log(`mock-api667 sur http://127.0.0.1:${PORT}${PREFIX} (aujourd'hui : ${DAY}) · messages de paiement du serveur : ${paychat ? "lus" : "absents"}`));
