// 664 (LEO, 13/12/2026) — « Réservations » en 3 vues, jour au lieu de la prestation, pastille des actions.
//   node scripts/test-hub664.mjs       (à rejouer avec TZ=America/Chicago, TZ=Asia/Seoul : même résultat attendu)
// Charge les VRAIS fichiers du site (lib/hub664.ts, lib/hubText664.ts, lib/i18n/hub664.ts). L'ouverture du code est
// calculée ici par la VRAIE fonction du serveur (backend/src/utils/rdvDay661.js), pas recopiée.
import assert from "node:assert/strict";
import { registerHooks, createRequire } from "node:module";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) spec = pathToFileURL(join(here, "..", "src", spec.slice(2))).href;
    if ((spec.startsWith(".") || spec.startsWith("file:")) && !/\.[a-z]+$/i.test(spec)) {
      const base = spec.startsWith("file:") ? fileURLToPath(spec) : join(dirname(fileURLToPath(ctx.parentURL)), spec);
      for (const ext of [".ts", ".tsx"]) if (existsSync(base + ext)) return next(pathToFileURL(base + ext).href, ctx);
    }
    return next(spec, ctx);
  },
});
const H = await import(join(here, "..", "src", "lib", "hub664.ts"));
const T = await import(join(here, "..", "src", "lib", "hubText664.ts"));
const I = await import(join(here, "..", "src", "lib", "i18n", "hub664.ts"));
const rdv = createRequire(import.meta.url)(join(here, "..", "..", "backend", "src", "utils", "rdvDay661.js"));
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
let n = 0;
// Espaces et traits insécables (mise en page) ramenés à des caractères simples pour la comparaison.
const plain = (x) => (typeof x === "string" ? x.replace(/[\u00a0\u202f]/g, " ").replace(/[\u2060\ufeff]/g, "") : x);
const eq = (a, b, m) => { assert.deepEqual(plain(a), plain(b), m); n++; };
const ok = (c, m) => { assert.ok(c, m); n++; };

// Réservation « Toute la journée » telle que GET /bookings/my la renvoie : le serveur calcule l'ouverture du code.
const day = (o = {}) => {
  const doc = { dayOnly: true, serviceDay: "2026-12-14", endDay: o.endDay || "2026-12-14", timeSlot: "All Day", timeZone661: o.tz || "Europe/Paris", startDate: "2026-12-14T00:00:00.000Z", ...(o.doc || {}) };
  const { opensAt } = rdv.dayWindow(doc);
  return { id: o.id || "b1", status: "paid", paymentStatus: "paid", confirmationStatus: "none", serviceType: "house_sitting", dayOnly: true, dayOnly661: true, serviceDay: doc.serviceDay, endDay: doc.endDay,
    startDate: "2026-12-14T00:00:00.000Z", endDate: `${doc.endDay}T00:00:00.000Z`, timeSlot: "All Day", handoverOpensAt661: opensAt.toISOString(), pricing: { totalPrice: 24, netPayout: 20, currency: "EUR" },
    pets: [{ id: "p", petName: "Rex" }], otherParty: { id: "o", name: "Paul Martin" }, ...(o.b || {}) };
};
// Avec une heure : début réel − 2 h.
const timed = (startIso, slot, o = {}) => ({ id: "t1", status: "paid", paymentStatus: "paid", serviceType: "dog_walking", dayOnly: false, dayOnly661: false, timeSlot: slot, startDate: startIso,
  endDate: new Date(Date.parse(startIso) + 3600_000).toISOString(), handoverOpensAt661: new Date(Date.parse(startIso) - 2 * 3600_000).toISOString(), ...o });
const cls = (b, isOwner, now) => H.classifyBooking664(b, { isOwner, now: new Date(now) });

// ── 1. LE CAS DE DANIEL : garde payée et confirmée pour le lundi 14 décembre 2026, regardée le dimanche 13 ──
{
  const b = day({ b: { handoverCode: "4821" } });
  const now = new Date("2026-12-13T19:00:00Z"); // 20 h à Paris
  for (const isOwner of [true, false]) {
    const s = cls(b, isOwner, now);
    eq([s.view, s.situation, s.needsAction], ["rdv", "confirmed", false], "confirmée demain : Rendez-vous, aucune action");
  }
  const hub = H.buildHub664({ role: "owner", bookings: [b], now });
  eq([hub.rdv.length, hub.asks.length, hub.history.length, hub.actions.length], [1, 0, 0, 0], "visible sous Rendez-vous, pastille à 0");
  const st = T.status664(hub.rdv[0], { isOwner: true, lang: "fr", now, name: "Paul", pet: "Rex", walk: false });
  eq([st.text, st.line], ["Confirmée", "Code disponible demain"], "Confirmée + Code disponible demain");
  eq(T.bookingWhen664(b, { now, lang: "fr" }), "Demain, lundi 14 décembre · Toute la journée", "Demain · Toute la journée");
  // Le lendemain : chacun a SON instruction, l'action compte.
  const j = new Date("2026-12-14T08:00:00Z");
  const o = H.buildHub664({ role: "owner", bookings: [b], now: j });
  eq([o.rdv[0].situation, o.actions.length], ["handoverDue", 1], "jour J, propriétaire : action");
  eq(T.status664(o.rdv[0], { isOwner: true, lang: "fr", now: j, name: "Paul", pet: "Rex", walk: false }).line, "Montre ton code à Paul en confiant Rex", "instruction du propriétaire");
  const p = H.buildHub664({ role: "sitter", bookings: [{ ...b, handoverCode: null }], now: j });
  eq(T.status664(p.rdv[0], { isOwner: false, lang: "fr", now: j, name: "Camille", pet: "Rex", walk: false }).line, "C’est l’heure : saisis le code de Camille", "instruction du gardien");
  ok(T.bookingWhen664(b, { now: j, lang: "fr" }).startsWith("Aujourd'hui, lundi 14 décembre"), "jour J = Aujourd'hui");
  // 5 jours après, remise jamais enregistrée : rangée dans l'Historique, plus « saisis le code ».
  eq([cls(b, false, "2026-12-17T12:00:00Z").view, cls(b, false, "2026-12-18T12:00:00Z").view, cls(b, false, "2026-12-18T12:00:00Z").situation], ["rdv", "history", "paidPast"], "payée, remise jamais enregistrée : 3 jours puis Historique");
  eq(T.bookingWhen664(b, { now: j, lang: "fr", withYear: true }), "lun. 14 déc. 2026", "historique : date avec l'année");
  const multi = { ...b, serviceDay: "2026-12-25", endDay: "2026-12-28", startDate: "2026-12-25T00:00:00.000Z", endDate: "2026-12-28T00:00:00.000Z" }, n27 = new Date("2027-01-02T12:00:00Z");
  eq(T.bookingWhen664(multi, { now: n27, lang: "fr" }), "ven. 25 déc. – lun. 28 déc. 2026", "676 : une autre année, écrite une fois");
  eq(T.bookingWhen664(multi, { now: j, lang: "fr" }), "ven. 25 déc. – lun. 28 déc.", "676 : rien dans l'année en cours");
  eq(T.bookingWhen664({ ...multi, endDay: "2027-01-02", endDate: "2027-01-02T00:00:00.000Z" }, { now: n27, lang: "fr", withYear: true }), "ven. 25 déc. 2026 – sam. 2 janv. 2027", "676 : deux années, les deux");
  // Sans code reçu, le propriétaire n'a pas de bouton « montrer mon code ».
  eq(cls(day(), true, j).needsAction, false, "pas de code envoyé : pas d'action");
}

// ── 2. Aujourd'hui / Demain dans le fuseau du LIEU (serveur sans `timeZone661` : déduit de l'ouverture du code) ──
{
  const CASES = [["America/Chicago", -360], ["Asia/Seoul", 540], ["Europe/Paris", 60], ["America/New_York", -300], ["Pacific/Auckland", 780], ["Europe/London", 0], ["Asia/Kolkata", 330]];
  for (const [tz, off] of CASES) eq(H.placeOffset664(day({ tz }), new Date("2026-12-13T12:00:00Z")), off, `décalage déduit ${tz}`);
  const dallas = day({ tz: "America/Chicago" });
  // 14/12 05:30 UTC = encore le dimanche 13 à 23 h 30 à Dallas, déjà lundi à Paris et à Séoul.
  eq(T.bookingWhen664(dallas, { now: new Date("2026-12-14T05:30:00Z"), lang: "fr" }), "Demain, lundi 14 décembre · Toute la journée", "Dallas : encore demain");
  eq(cls(dallas, false, "2026-12-14T05:30:00Z").needsAction, false, "Dallas : code pas ouvert la veille");
  eq(cls(dallas, false, "2026-12-14T06:01:00Z").needsAction, true, "Dallas : code ouvert à 0 h locale");
  const seoul = day({ tz: "Asia/Seoul" });
  eq(T.bookingWhen664(seoul, { now: new Date("2026-12-13T15:30:00Z"), lang: "fr" }), "Aujourd'hui, lundi 14 décembre · Toute la journée", "Séoul : déjà aujourd'hui");
  // Le fuseau du serveur prime s'il arrive un jour dans /bookings/my.
  eq(H.placeOffset664({ ...day(), timeZone661: "America/Chicago" }, new Date("2026-12-13T12:00:00Z")), -360, "timeZone661 prime");
  // Avec une heure : 14 h à Dallas = 20 h UTC.
  const w = timed("2026-12-14T20:00:00.000Z", "14:00", { serviceDay: "2026-12-14", endDay: "2026-12-14" });
  eq(H.placeOffset664(w, new Date("2026-12-13T12:00:00Z")), -360, "décalage déduit du créneau");
  eq(T.bookingWhen664(w, { now: new Date("2026-12-14T03:00:00Z"), lang: "fr" }).replace(/ /g, " "), "Demain, lundi 14 décembre · 14 h–15 h · 1 h", "promenade à 14 h, heure du lieu");
  eq(T.codeOpens664(w, { now: new Date("2026-12-14T03:00:00Z"), lang: "fr" }).replace(/ /g, " "), "Code disponible demain dès 12 h", "ouverture 2 h avant, heure du lieu");
  eq(T.codeOpens664(w, { now: new Date("2026-12-14T15:00:00Z"), lang: "fr" }).replace(/ /g, " "), "Code disponible dès 12 h", "jour J avant l'ouverture");
  eq(T.codeOpens664(w, { now: new Date("2026-12-14T18:00:00Z"), lang: "fr" }), "", "code ouvert : plus d'annonce");
}

// ── 3. Prix accepté ≠ paiement confirmé ≠ terminé ──
{
  const now = new Date("2026-12-13T12:00:00Z");
  const unpaid = day({ b: { status: "agreed", paymentStatus: "pending" } });
  eq([cls(unpaid, true, now).view, cls(unpaid, true, now).situation, cls(unpaid, true, now).needsAction], ["asks", "toPay", true], "acceptée non payée = Demandes, propriétaire paie");
  eq([cls(unpaid, false, now).view, cls(unpaid, false, now).needsAction], ["asks", false], "prestataire : attend, aucune action");
  eq(cls(day({ b: { status: "agreed", paymentStatus: "failed" } }), true, now).situation, "paymentFailed", "paiement refusé");
  eq(cls(day({ b: { status: "pending", paymentStatus: "pending" } }), false, now).needsAction, true, "demande reçue : répondre");
  eq(cls(day({ b: { status: "pending", paymentStatus: "pending" } }), true, now).needsAction, false, "demande envoyée : attendre");
  eq(cls(unpaid, true, "2026-12-15T12:00:00Z").situation, "expired", "jamais payée, date passée = Historique");
  eq(cls(unpaid, true, "2026-12-14T20:00:00Z").situation, "toPay", "le jour même : encore payable");
  for (const [b, s] of [[{ status: "completed" }, "done"], [{ status: "completed", paymentStatus: undefined }, "done"], [{ status: "expired", paymentStatus: "pending" }, "expired"], [{ status: "declined", paymentStatus: "pending" }, "rejected"], [{ confirmationStatus: "confirmed" }, "done"], [{ status: "cancelled", paymentStatus: "refund" }, "refundPending"], [{ status: "cancelled", paymentStatus: "cancelled" }, "cancelled"], [{ paymentStatus: "refunded" }, "refunded"], [{ status: "rejected", paymentStatus: "pending" }, "rejected"]]) {
    const r = cls(day({ b }), true, now);
    eq([r.view, r.situation], ["history", s], `historique : ${s}`);
  }
  const i = H.buildHub664({ role: "owner", bookings: [unpaid], now }).asks[0];
  eq(T.amount664(i, true), { value: 24, currency: "EUR", paid: false }, "propriétaire : total");
  eq(T.amount664(i, false)?.value, 20, "prestataire : gain net");
}

// ── 4. Pendant et après le service ──
{
  const now = "2026-12-14T12:00:00Z";
  const h = { pickupProviderAt: "2026-12-14T08:00:00Z" };
  eq([cls(day({ b: { confirmationStatus: "in_progress", handover: h } }), true, now).situation, cls(day({ b: { confirmationStatus: "in_progress", handover: h } }), true, now).ongoing], ["pickupToConfirm", true], "propriétaire confirme la remise");
  eq(cls(day({ b: { confirmationStatus: "in_progress", handover: { ...h, pickupOwnerConfirmedAt: now } } }), true, now).needsAction, false, "remise confirmée : rien à faire");
  eq(cls(day({ b: { confirmationStatus: "in_progress", handover: h } }), false, now).needsAction, false, "gardien : l'animal est là, rien avant la fin");
  eq(cls(day({ b: { confirmationStatus: "in_progress", handover: h } }), false, "2026-12-14T20:45:00Z").needsAction, true, "gardien : 30 min avant 22 h (heure du lieu)");
  eq(cls(day({ b: { confirmationStatus: "awaiting_confirmation", handover: { ...h, returnProviderAt: now } } }), true, now).needsAction, true, "propriétaire confirme le retour");
  eq(cls(day({ b: { confirmationStatus: "awaiting_confirmation", handover: { ...h, returnProviderAt: now } } }), false, now).needsAction, false, "gardien attend");
  eq([cls(day({ b: { confirmationStatus: "disputed" } }), true, now).view, cls(day({ b: { confirmationStatus: "disputed" } }), true, now).needsAction], ["rdv", false], "litige : visible, sans bouton");
  const w = day({ b: { serviceType: "dog_walking", duration: 60, confirmationStatus: "in_progress", handover: h } });
  eq([cls(w, false, "2026-12-14T08:20:00Z").needsAction, cls(w, false, "2026-12-14T08:31:00Z").needsAction], [false, true], "promenade d'1 h sans heure : 30 min avant la fin de SA durée");
  eq(H.placeOffset664({ ...day(), dayOnly: false, dayOnly661: false, timeSlot: "10:00", handoverOpensAt661: "2026-12-13T22:00:00.000Z" }, new Date("2026-12-13T12:00:00Z")), -new Date("2026-12-13T12:00:00Z").getTimezoneOffset(), "ancien dossier daté à minuit UTC : pas de fuseau inventé");
}

// ── 5. Tri : en cours d'abord, puis du plus proche au plus lointain ; l'historique le plus récent d'abord ──
{
  const now = new Date("2026-12-13T12:00:00Z");
  const at = (id, d, x = {}) => day({ id, endDay: d, doc: { serviceDay: d, startDate: `${d}T00:00:00.000Z` }, b: { startDate: `${d}T00:00:00.000Z`, serviceDay: d, ...x } });
  const hub = H.buildHub664({ role: "owner", now, bookings: [at("far", "2026-12-20"), at("near", "2026-12-14"), at("live", "2026-12-13", { confirmationStatus: "in_progress" }), at("near", "2026-12-14")] });
  eq(hub.rdv.map((i) => i.booking.id), ["live", "near", "far"], "ordre des rendez-vous, sans doublon");
}

// ── 6. Demandes et candidatures ──
{
  const now = new Date("2026-12-13T12:00:00Z");
  const post = (id, d, x = {}) => ({ id, postType: "request", status: "open", serviceTypes: ["house_sitting"], startDate: `${d}T00:00:00.000Z`, endDate: `${d}T00:00:00.000Z`, dayOnly: true, startDay: d, endDay: d, ...x });
  const app = (id, postId, x = {}) => ({ id, postId, status: "pending", startDate: "2026-12-20T00:00:00.000Z", sitter: { id: "s", name: "Paul Martin" }, pricing: { totalPrice: 24, netPayout: 20, currency: "EUR" }, ...x });
  const later = "2026-12-14T12:00:00Z";
  const hub = H.buildHub664({ role: "owner", now, bookings: [], posts: [post("p1", "2026-12-20"), post("p2", "2026-12-18"), post("p3", "2026-12-25"), post("p4", "2026-12-10"), post("p5", "2026-12-21", { status: "closed" })],
    apps: [app("a1", "p1"), app("a2", "p1"), app("a3", "p3", { priceOffer2211View: { status: "pending", expiresAt: later } })] });
  eq(hub.asks.map((i) => [i.post.id, i.situation]), [["p1", "chooseCandidate"], ["p2", "waitCandidates"], ["p3", "offerWaiting"]], "à moi d'agir d'abord, puis par date");
  eq(hub.history.map((i) => [i.post.id, i.situation]), [["p4", "askExpired"]], "demande passée = Historique ; demande fermée absente");
  eq(hub.actions.length, 1, "une seule action : choisir");
  eq(T.status664(hub.asks[0], { isOwner: true, lang: "fr", now, name: "Paul", pet: "Rex", walk: false }).text, "2 candidats attendent ton choix", "qui attend");
  eq(T.status664(hub.asks[2], { isOwner: true, lang: "fr", now, name: "Paul", pet: "Rex", walk: false }).text, "Paul doit répondre à ton offre", "qui doit agir");
  // Choisi, réservation non payée : UNE carte (la réservation), pas deux.
  const bk = day({ id: "bk", endDay: "2026-12-20", doc: { serviceDay: "2026-12-20", startDate: "2026-12-20T00:00:00.000Z" }, b: { status: "agreed", paymentStatus: "pending", startDate: "2026-12-20T00:00:00.000Z", serviceDay: "2026-12-20" } });
  const one = H.buildHub664({ role: "owner", now, bookings: [bk], posts: [post("p1", "2026-12-20")], apps: [app("a1", "p1", { status: "accepted", booking: { id: "bk" } })] });
  eq(one.asks.map((i) => [i.key, i.situation]), [["b:bk", "toPay"]], "un dossier = une carte");
  const pay = H.buildHub664({ role: "owner", now, bookings: [{ ...bk, status: "paid", paymentStatus: "paid" }], posts: [post("p1", "2026-12-20")], apps: [app("a1", "p1", { status: "accepted", booking: { id: "bk", paymentStatus: "paid" } })] });
  eq([pay.rdv.length, pay.asks.length], [1, 0], "payée : passe dans Rendez-vous, plus rien dans Demandes");
  // Réservation annulée, demande rouverte : la demande revient.
  const back = H.buildHub664({ role: "owner", now, bookings: [{ ...bk, status: "cancelled" }], posts: [post("p1", "2026-12-20")], apps: [app("a1", "p1", { status: "cancelled", booking: { id: "bk", status: "cancelled" } }), app("a2", "p1")] });
  eq([back.asks.map((i) => i.situation), back.history.map((i) => i.situation)], [["chooseCandidate"], ["cancelled"]], "annulée : historique + demande à nouveau ouverte");
  // Prestataire.
  const offer = { priceOffer2211: { offers: [{ status: "pending", amount: 18, expiresAt: later }] } };
  const prov = H.buildHub664({ role: "sitter", now, bookings: [{ ...bk, id: "b9" }], apps: [app("x1", "q1"), app("x2", "q2", offer), app("x3", "q3", { otherChosen655: true }), app("x4", "q4", { status: "rejected" }), app("x5", "q5", { status: "accepted", booking: { id: "b9" }, ...offer }), app("x6", "q6", { startDate: "2026-12-01T00:00:00.000Z" })] });
  eq(prov.asks.map((i) => [i.key, i.situation, i.needsAction]).sort(), [["a:x1", "appSent", false], ["a:x2", "offerToAnswer", true], ["a:x3", "appOtherChosen", false], ["b:b9", "offerToAnswer", true]], "prestataire : offres à répondre, candidatures en attente");
  eq(prov.asks.slice(0, 2).every((i) => i.needsAction), true, "les actions en premier");
  eq(prov.history.map((i) => i.situation).sort(), ["appRejected", "askExpired"], "non retenue et passée = Historique");
  eq(prov.actions.length, 2, "pastille du prestataire");
  // Offre échue : plus rien à répondre.
  eq(H.offerPending664(app("z", "z", { priceOffer2211: { offers: [{ status: "pending", expiresAt: "2026-12-12T00:00:00Z" }] } }), now), false, "offre échue");
  eq([H.findItem664(prov, "b9")?.key, H.findItem664(prov, "x5")?.key, H.findItem664(prov, "a:x1")?.key, H.findItem664(prov, "zz")], ["b:b9", "b:b9", "a:x1", null], "lien direct d'une notification");
}

// ── 7. Les textes : 9 langues, mêmes clés, mêmes variables, rien de brut ──
{
  const vars = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(",");
  const keys = Object.keys(I.H664_ALL.fr);
  for (const l of LANGS) {
    eq(Object.keys(I.H664_ALL[l]).sort(), [...keys].sort(), `clés ${l}`);
    for (const k of keys) { ok(I.H664_ALL[l][k].trim(), `${l}.${k} vide`); eq(vars(I.H664_ALL[l][k]), vars(I.H664_ALL.fr[k]), `variables ${l}.${k}`); }
  }
  const now = new Date("2026-12-13T12:00:00Z");
  const sits = ["requestPending", "toPay", "paymentFailed", "confirmed", "handoverDue", "pickupToConfirm", "inProgress", "returnToConfirm", "disputed", "done", "cancelled", "rejected", "refunded", "refundPending", "expired", "chooseCandidate", "waitCandidates", "offerWaiting", "offerToAnswer", "appSent", "appOtherChosen", "appRejected", "appCancelled", "askExpired"];
  for (const lang of LANGS) for (const situation of sits) for (const isOwner of [true, false]) {
    const it = { situation, apps: [{}, {}], booking: day(), view: "rdv", kind: "booking", key: "b:1" };
    const s = T.status664(it, { isOwner, lang, now, name: "Paul", pet: "Rex", walk: false });
    const nx = T.nextStep664(it, { isOwner, lang, name: "Paul", pet: "Rex" });
    for (const x of [s.text, s.line, nx]) ok(!/\{|bh0812|rdv661|[a-z]_[a-z]/.test(x), `${lang}/${situation} : ${x}`);
    ok(s.text.length > 1, `${lang}/${situation} vide`);
  }
}
console.log(`test-hub664 : ${n} contrôles verts (fuseau de la machine : ${Intl.DateTimeFormat().resolvedOptions().timeZone}).`);
