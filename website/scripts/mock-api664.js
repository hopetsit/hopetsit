// 664 (LEO, 13/12/2026) — FAUX SERVEUR LOCAL pour ouvrir les pages connectées du lot 664 sans compte réel, sans rien
// écrire en production et sans prévenir personne :
//   PORT=8664 node scripts/mock-api664.js
//   NEXT_PUBLIC_API_BASE=http://localhost:8664/api/v1 npx next dev -p 3164
// VRAI (chargé depuis le dépôt) : ouverture du code de remise et fuseau du lieu (backend utils/rdvDay661), filtre de
// rayon (utils/searchRadius), liste des sons et défauts (recopiés du schéma), socket.io du serveur.
// SIMULÉ : comptes, réservations, candidatures, gardiens, portefeuille, factures. Aucune donnée réelle.
// Pilotage : POST /__ctl { notif: { role, payload } } = émet `notification.new` au profil ; { slow: { key, ms } } = retarde
// les réponses /nearby dont la latitude commence par `key` ; { patch: { role, booking } } ; { failPrefs: true }.
// GET /__log = toutes les requêtes reçues (chemin + paramètres).
const http = require("http");
const path = require("path");
const BACK = path.join(__dirname, "..", "..", "backend");
const rdv = require(path.join(BACK, "src", "utils", "rdvDay661.js"));
const radius = require(path.join(BACK, "src", "utils", "searchRadius.js"));
const { Server } = require(path.join(BACK, "node_modules", "socket.io"));
const PORT = Number(process.env.PORT || 8664);
const PREFIX = "/api/v1";
const PEOPLE = {
  owner: { id: "aaaaaaaaaaaaaaaaaaaa0001", name: "Camille Test", email: "camille@test.invalid", role: "owner" },
  sitter: { id: "aaaaaaaaaaaaaaaaaaaa0002", name: "Camille Test", email: "camille@test.invalid", role: "sitter" },
  walker: { id: "aaaaaaaaaaaaaaaaaaaa0003", name: "Camille Test", email: "camille@test.invalid", role: "walker" },
};
const REX = { id: "ffffffffffffffffffff0001", petName: "Rex", breed: "Corgi", category: "dog", age: 3 };
const MIA = { id: "ffffffffffffffffffff0002", petName: "Mia", breed: "Européen", category: "cat", age: 2 };
const PAUL = { id: "bbbbbbbbbbbbbbbbbbbb0001", name: "Paul Martin", rating: 4.8, reviewsCount: 12 };
const LEA = { id: "bbbbbbbbbbbbbbbbbbbb0002", name: "Léa Durand", rating: 5, reviewsCount: 4 };
const OWN = { id: "bbbbbbbbbbbbbbbbbbbb0003", name: "Nora Petit" };
const price = (base) => ({ basePrice: base, totalPrice: Math.round(base * 120) / 100, netPayout: base, platformFee: Math.round(base * 20) / 100, currency: "EUR", commissionRate: 0.2 });
const addDay = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const BASE = process.env.DAY || "2026-12-14"; // « lundi 14 décembre 2026 » du cahier de Daniel
/** Réservation « Toute la journée », comme GET /bookings/my la renvoie (ouverture du code : vraie fonction du serveur). */
function allDay(id, day, x = {}) {
  const endDay = x.endDay || day;
  const doc = { dayOnly: true, serviceDay: day, endDay, timeSlot: "All Day", timeZone661: x.tz || "Europe/Paris" };
  return { id, status: "paid", paymentStatus: "paid", confirmationStatus: "none", serviceType: "house_sitting", dayOnly: true, dayOnly661: true, serviceDay: day, endDay, timeSlot: "All Day",
    date: `${day}T00:00:00.000Z`, startDate: `${day}T00:00:00.000Z`, endDate: `${endDay}T00:00:00.000Z`, handoverOpensAt661: rdv.dayWindow(doc).opensAt.toISOString(), handoverCode: null, handover: {}, timeline: [],
    pets: [REX], otherParty: PAUL, pricing: price(20), createdAt: "2026-12-10T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z", ...x, tz: undefined };
}
function timed(id, startIso, slot, minutes, x = {}) {
  return { id, status: "paid", paymentStatus: "paid", confirmationStatus: "none", serviceType: "dog_walking", dayOnly: false, dayOnly661: false, serviceDay: startIso.slice(0, 10), endDay: startIso.slice(0, 10), timeSlot: slot, duration: minutes,
    date: startIso, startDate: startIso, endDate: new Date(Date.parse(startIso) + minutes * 6e4).toISOString(), handoverOpensAt661: new Date(Date.parse(startIso) - 72e5).toISOString(), handoverCode: null, handover: {}, timeline: [],
    pets: [REX], otherParty: LEA, pricing: price(10), createdAt: "2026-12-10T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z", ...x };
}
const req = (id, day, x = {}) => ({ id, postType: "request", status: "open", serviceTypes: ["house_sitting"], dateMode: "exact", startDate: `${day}T00:00:00.000Z`, endDate: `${day}T00:00:00.000Z`, dayOnly: true, startDay: day, endDay: day, pets: [{ id: REX.id, petName: "Rex", breed: "Corgi", category: "dog" }], location: { city: "Alhama de Murcia", lat: 37.85, lng: -1.42 }, createdAt: "2026-12-12T10:00:00.000Z", ...x });
const app = (id, postId, day, x = {}) => ({ id, postId, status: "pending", serviceType: "house_sitting", startDate: `${day}T00:00:00.000Z`, endDate: `${day}T00:00:00.000Z`, serviceDay: day, endDay: day, dayOnly: true, petName: "Rex", createdAt: "2026-12-12T12:00:00.000Z", pricing: price(20), ...x });
const offerTill = () => new Date(Date.now() + 20 * 36e5).toISOString();
function seed() {
  const D = BASE;
  return {
    owner: {
      bookings: [
        allDay("cccccccccccccccccccc0001", D, { handoverCode: "4821" }),
        timed("cccccccccccccccccccc0002", `${addDay(D, 4)}T09:30:00.000Z`, "10:30", 60, { handoverCode: "7310" }),
        allDay("cccccccccccccccccccc0003", addDay(D, 6), { status: "agreed", paymentStatus: "pending", otherParty: LEA, pets: [REX, MIA], endDay: addDay(D, 8), pricing: price(75) }),
        allDay("cccccccccccccccccccc0004", addDay(D, -9), { status: "completed", confirmationStatus: "confirmed", serviceEndedAt: `${addDay(D, -9)}T18:00:00.000Z` }),
        allDay("cccccccccccccccccccc0005", addDay(D, -20), { status: "cancelled", paymentStatus: "refunded", cancelledAt: `${addDay(D, -22)}T18:00:00.000Z`, otherParty: LEA }),
      ],
      posts: [req("dddddddddddddddddddd0001", addDay(D, 10)), req("dddddddddddddddddddd0002", addDay(D, 15), { serviceTypes: ["dog_walking"] })],
      apps: [
        app("eeeeeeeeeeeeeeeeeeee0001", "dddddddddddddddddddd0001", addDay(D, 10), { sitter: { ...PAUL, city: "Murcie" } }),
        app("eeeeeeeeeeeeeeeeeeee0002", "dddddddddddddddddddd0001", addDay(D, 10), { sitter: { ...LEA, city: "Lorca" }, pricing: price(25) }),
      ],
    },
    sitter: {
      bookings: [
        allDay("cccccccccccccccccccc0011", D, { otherParty: OWN }),
        allDay("cccccccccccccccccccc0012", addDay(D, 3), { status: "pending", paymentStatus: "pending", otherParty: { id: "x", name: "Hugo Leroy" }, pets: [MIA] }),
        allDay("cccccccccccccccccccc0013", addDay(D, 5), { status: "agreed", paymentStatus: "pending", otherParty: OWN }),
      ],
      posts: [],
      apps: [
        app("eeeeeeeeeeeeeeeeeeee0011", "dddddddddddddddddddd0011", addDay(D, 7), { owner: { id: "y", name: "Inès Moreau" }, priceOffer2211: { offers: [{ status: "pending", amount: 18, currency: "EUR", expiresAt: offerTill() }] } }),
        app("eeeeeeeeeeeeeeeeeeee0012", "dddddddddddddddddddd0012", addDay(D, 9), { owner: { id: "z", name: "Tom Blanc" }, petName: "Nala" }),
        app("eeeeeeeeeeeeeeeeeeee0013", "dddddddddddddddddddd0013", addDay(D, -3), { status: "rejected", owner: { id: "z", name: "Tom Blanc" }, petName: "Nala" }),
      ],
    },
    walker: { bookings: [], posts: [], apps: [] },
  };
}
// Gardiens et promeneurs de test : près d'Alhama de Murcia, juste hors de 50 km, à Paris.
const at = (id, name, lat, lng, city, x = {}) => ({ id: `99999999999999999999${id}`, name, location: { city, coordinates: [lng, lat] }, rating: 4.7, reviewsCount: 6, dailyRate: 20, hourlyRate: 0, currency: "EUR", bio: "Profil de test.", walkRates: [{ durationMinutes: 60, basePrice: 10, enabled: true }], ...x });
const SITTERS = [at("0001", "Ana R.", 37.86, -1.41, "Alhama de Murcia"), at("0002", "Luis P.", 37.99, -1.13, "Murcia"), at("0003", "Elche Test G.", 38.27, -0.70, "Elche"), at("0004", "Claire D.", 48.86, 2.35, "Paris"), at("0005", "Marc B.", 48.85, 2.37, "Paris")];
const WALKERS = [at("0006", "Pablo M.", 37.84, -1.45, "Alhama de Murcia"), at("0007", "Julie F.", 48.87, 2.34, "Paris")];
const CITIES = [["Alhama de Murcia", "Région de Murcie", "Espagne", 37.8516, -1.4256], ["Paris", "Île-de-France", "France", 48.8566, 2.3522], ["Teruel", "Aragon", "Espagne", 40.3456, -1.1065]];
const state = { data: seed(), log: [], prefs: { sound: "frog", categories: {} }, slow: [], failPrefs: false, profileCity: true, notifs: [] };

const server = http.createServer(async (rq, rs) => {
  const send = (st, body) => { rs.writeHead(st, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" }); rs.end(body === undefined ? "" : JSON.stringify(body)); };
  if (rq.url.startsWith("/socket.io")) return;
  if (rq.method === "OPTIONS") return send(204);
  const u = new URL(rq.url, `http://localhost:${PORT}`);
  const p = u.pathname.replace(PREFIX, "");
  const role = (/jeton-664-(owner|sitter|walker)/.exec(String(rq.headers.authorization || "")) || [])[1] || "";
  const body = await new Promise((ok) => { let t = ""; rq.on("data", (c) => { t += c; }); rq.on("end", () => { try { ok(JSON.parse(t || "{}")); } catch { ok({}); } }); });
  if (p === "/__ctl") {
    if (body.reset) { state.data = seed(); state.log = []; state.prefs = { sound: "frog", categories: {} }; state.slow = []; state.failPrefs = false; state.profileCity = true; state.notifs = []; state.oldServer = false; state.live = null; }
    if (body.slow) state.slow.push(body.slow);
    if (body.failPrefs !== undefined) state.failPrefs = body.failPrefs;
    if (body.profileCity !== undefined) state.profileCity = body.profileCity;
    if (body.oldServer !== undefined) state.oldServer = body.oldServer; // serveur d'avant le réglage « e-mail »
    if (body.live !== undefined) state.live = body.live; // { startedAt } = balade en direct de la personne
    if (body.empty) state.data[body.empty] = { bookings: [], posts: [], apps: [] };
    if (body.patch) { const b = state.data[body.patch.role].bookings.find((x) => x.id === body.patch.id); if (b) Object.assign(b, body.patch.set); }
    if (body.notif) { const n = { id: body.notif.id || `n${Date.now()}`, createdAt: new Date().toISOString(), readAt: null, ...body.notif.payload }; state.notifs.unshift({ ...n, role: body.notif.role }); for (let i = 0; i < (body.notif.times || 1); i++) io.to(`user:${body.notif.role}`).emit("notification.new", n); }
    const rooms = Object.fromEntries(["owner", "sitter", "walker"].map((r) => [r, (io.sockets.adapter.rooms.get(`user:${r}`) || new Set()).size]));
    return send(200, { ok: true, rooms });
  }
  if (p === "/__log") return send(200, state.log);
  if (!/site-events|analytics/.test(p)) state.log.push({ m: rq.method, p, q: Object.fromEntries(u.searchParams), role, body: Object.keys(body).length ? body : undefined });
  const d = state.data[role] || { bookings: [], posts: [], apps: [] };
  if (p === "/bookings/my") return role ? send(200, { bookings: d.bookings }) : send(401, { error: "no" });
  if (p === "/applications/my") return send(200, { applications: d.apps });
  if (p === "/posts/my") return send(200, { posts: d.posts });
  if (p === "/posts/requests") return send(200, { posts: [] });
  if (p === "/users/me/profile") return send(200, { profile: { ...(PEOPLE[role] || PEOPLE.owner), currency: "EUR", language: "fr", ...(state.profileCity ? { city: "Alhama de Murcia", location: { city: "Alhama de Murcia", coordinates: [-1.4256, 37.8516] } } : {}) } });
  if (p === "/users/me/notification-prefs") {
    if (rq.method === "PATCH") { if (state.failPrefs) return send(500, { error: "x" }); if (body.sound !== undefined && !["default", "frog", "bark", "meow", "tweet", "vibrate", "silent"].includes(body.sound)) return send(400, { error: "sound" }); if (state.oldServer) { const { email, ...rest } = body; state.prefs = { ...state.prefs, ...rest }; } else state.prefs = { ...state.prefs, ...body }; }
    return send(200, state.prefs);
  }
  if (p === "/users/me/roles") return send(200, { roles: ["owner", "sitter", "walker"] });
  if (p === "/users/switch-role") return send(200, { token: `jeton-664-${body.targetRole}`, role: body.targetRole, user: PEOPLE[body.targetRole] });
  if (p === "/pets/my-pets" || p === "/pets") return send(200, { pets: [REX] });
  if (p === "/notifications/my") return send(200, { notifications: state.notifs.filter((n) => n.role === role) });
  if (/^\/notifications\//.test(p)) return send(200, { ok: true });
  if (p === "/wallet") return role === "owner" ? send(403, {}) : send(200, { balance: 42.5, currency: "EUR", pendingAmount: 0, pendingEscrowTotal: 20 });
  if (p === "/invoices/my") return send(200, { invoices: role === "owner" ? [{ id: "i1", invoiceNumber: "HPS-2026-000123", issuedAt: "2026-12-05T18:00:00.000Z", serviceType: "house_sitting", grossAmount: 24, currency: "EUR", providerName: "Paul Martin", ownerName: "Camille Test" }] : [] });
  if (/\/service\/start$/.test(p)) {
    const b = d.bookings.find((x) => p.includes(x.id));
    if (Date.now() < Date.parse(b.handoverOpensAt661) && !body.force && !state.dayJ) return send(409, { error: "Service has not started yet.", code: "SERVICE_NOT_STARTED_YET" });
    if (body.code !== "4821") return send(422, { error: "Wrong handover code.", code: "HANDOVER_CODE_INVALID", attemptsLeft: 4 });
    Object.assign(b, { confirmationStatus: "in_progress", serviceStartedAt: new Date().toISOString(), handover: { pickupProviderAt: new Date().toISOString() } });
    return send(200, { success: true, confirmationStatus: "in_progress" });
  }
  if (/\/respond$/.test(p) && p.startsWith("/bookings/")) { const b = d.bookings.find((x) => p.includes(x.id)); b.status = body.action === "accept" ? "agreed" : "rejected"; return send(200, { booking: { id: b.id, status: b.status } }); }
  if (/price-offer\/answer$/.test(p)) { const a = d.apps.find((x) => p.includes(x.id)); a.priceOffer2211.offers[0].status = body.answer === "accept" ? "accepted" : "declined"; return send(200, { ok: true }); }
  const near = /^\/(sitters|walkers)\/nearby$/.exec(p);
  if (near) {
    const lat = Number(u.searchParams.get("lat")), lng = Number(u.searchParams.get("lng")), km = radius.parseRadiusKm ? radius.parseRadiusKm(Object.fromEntries(u.searchParams), { defaultKm: 10 }) : Number(u.searchParams.get("radiusInMeters")) / 1000;
    const list = (near[1] === "sitters" ? SITTERS : WALKERS).map((s) => ({ ...s, distanceInMeters: radius.haversineKm(lat, lng, s.location.coordinates[1], s.location.coordinates[0]) * 1000 })).filter((s) => radius.withinRadiusKm(s.distanceInMeters / 1000, km)).sort((a, b) => a.distanceInMeters - b.distanceInMeters);
    const i = state.slow.findIndex((x) => String(lat).startsWith(x.key));
    const wait = i >= 0 ? state.slow.splice(i, 1)[0].ms : 0;
    setTimeout(() => send(200, { [near[1]]: list, count: list.length }), wait);
    return;
  }
  if (p === "/sitters" || p === "/walkers") return send(200, { [p.slice(1)]: p === "/sitters" ? SITTERS : WALKERS }); // la liste MONDIALE : le journal dit si le site l'appelle encore
  if (p === "/geo/cities") { const q = String(u.searchParams.get("q") || "").toLowerCase(); return send(200, CITIES.filter((c) => c[0].toLowerCase().startsWith(q)).map(([name, admin, country, la, ln]) => ({ name, admin, country, lat: la, lng: ln }))); }
  if (p === "/friends/members/nearby" || p === "/friends/members/world") {
    const all = [...SITTERS.map((s) => ({ ...s, role: "sitter" })), ...WALKERS.map((s) => ({ ...s, role: "walker" }))].map((s) => ({ id: s.id, name: s.name, role: s.role, roles: [{ id: s.id, role: s.role }], avatar: "", location: s.location, approx: true, approxKm: 1 }));
    const lat = Number(u.searchParams.get("lat")), lng = Number(u.searchParams.get("lng"));
    return send(200, { members: p.endsWith("world") ? all : all.filter((s) => radius.haversineKm(lat, lng, s.location.coordinates[1], s.location.coordinates[0]) <= 25) });
  }
  if (p === "/conversations/list") return send(200, { conversations: [{ id: "conv0000000000000000001", otherParty: { id: PAUL.id, name: PAUL.name, role: "sitter", email: "", avatar: "" }, lastMessage: "Bonjour", lastMessageAt: "2026-12-13T10:00:00.000Z", unreadCount: 0 }] });
  if (/^\/conversations\/[^/]+\/messages/.test(p)) return send(200, { messages: [] });
  if (p === "/map-pois/nearby") return send(200, { pois: [] });
  if (p === "/friends") return send(200, { friends: [] });
  if (p === "/friends/live-state") return send(200, state.live ? { active: true, startedAt: state.live.startedAt || null, followers: 2 } : { active: false, startedAt: null, followers: 0 });
  return send(404, { error: `mock664 : route non simulée ${rq.method} ${p}` });
});
const io = new Server(server, { cors: { origin: "*" } });
io.on("connection", (s) => {
  s.on("user:identify", () => { const r = (/jeton-664-(owner|sitter|walker)/.exec(String(s.handshake.auth?.token || "")) || [])[1]; if (r) s.join(`user:${r}`); });
  s.on("presence:state", (x) => state.log.push({ m: "SOCKET", p: "presence:state", body: x }));
});
server.listen(PORT, "127.0.0.1", () => console.log(`mock-api664 sur http://127.0.0.1:${PORT}${PREFIX} (jour de référence : ${BASE})`));
