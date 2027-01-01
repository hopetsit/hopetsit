// 667 (LEO, 17/12/2026) — messages automatiques du chat dans la langue du lecteur :  node scripts/test-chat667.mjs
// Cas réel : conversation Craig ↔ Alex (Dallas), messages écrits en français par le serveur, lus par deux Américains.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { lib, REPO, LANGS } from "./hooks667.mjs";

const C = await lib("chatSystem667.ts");
const { US667, u667 } = await lib("i18n/us667.ts");
let n = 0;
// 677 — les dates portent des espaces insécables (jamais coupées) : on compare les mots.
const mots = (v) => (typeof v === "string" ? v.replace(/\u00a0/g, " ").replace(/\u2060/g, "") : v);
const eq = (a, b, m) => { assert.deepEqual(mots(a), mots(b), m); n++; };
const ok = (c, m) => { assert.ok(c, m); n++; };
const BID = "6940aaaaaaaaaaaaaaaaaaaa";
const paid = { senderRole: "system", senderId: "owner1", body: "✅ Paiement confirmé. La réservation est active — vous pouvez désormais discuter ici.", metadata: { kind: "payment_confirmed", bookingId: BID, serviceDay: "2026-12-18", endDay: "2026-12-20", timeSlot: "10:00 AM" } };
const meet = { senderRole: "system", senderId: "owner1", body: "👋 Bonjour ! Discutons ici pour convenir du lieu et de l'heure de rencontre.", metadata: { kind: "rendezvous_prompt", bookingId: BID, serviceDay: "2026-12-20", timeSlot: "8:00 PM" } };

// ── 1. Le cas de Dallas : plus un mot de français ──
eq(C.messageText667(paid, "en"), "Payment confirmed. Your booking is active — you can now chat here.", "paiement, en anglais");
eq(C.messageText667(meet, "en"), "Hello! Let's chat here to agree on the meeting place and time.", "rendez-vous, en anglais");
for (const l of LANGS) for (const m of [paid, meet]) {
  const s = C.messageText667(m, l);
  ok(s && (l === "fr" || !/Paiement|Discutons/.test(s)), `${l} : traduit`);
}
// ── 2. Anciens messages SANS type : reconnus à leur texte, dans toutes les langues écrites par le serveur ──
const server = join(REPO, "backend", "src");
const bodies = { payment_confirmed: new Set([paid.body]), rendezvous_prompt: new Set([meet.body]) };
for (const f of ["controllers/bookingController.js", "controllers/airwallexWebhookController.js", "services/paymentChatMessages667.js"]) {
  const p = join(server, f);
  if (!existsSync(p)) continue;
  for (const m of readFileSync(p, "utf8").matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
    const t = m[1].replace(/\\'/g, "'");
    if (/^(✅ )?(Paiement confirmé|Payment confirmed|Pago confirmado|Zahlung bestätigt|Pagamento conferm|Pagamento confirm|결제가 완료|お支払いが|Płatność potw)/.test(t)) bodies.payment_confirmed.add(t);
    if (/^👋 /.test(t)) bodies.rendezvous_prompt.add(t);
  }
}
ok(bodies.payment_confirmed.size >= 6 && bodies.rendezvous_prompt.size >= 6, "textes du serveur lus dans le dépôt");
for (const [k, set] of Object.entries(bodies)) for (const body of set) {
  eq(C.systemKind667({ senderRole: "system", body }), k, `reconnu sans type : ${body.slice(0, 40)}`);
  eq(C.messageText667({ senderRole: "system", body, metadata: null }, "en"), u667("en", k === "payment_confirmed" ? "sys_paid" : "sys_meet"), "puis traduit");
  eq(C.previewText667({ lastMessage: body }, "en"), u667("en", k === "payment_confirmed" ? "sys_paid" : "sys_meet"), "aperçu de la liste traduit aussi");
}
// ── 3. Jamais le message d'une PERSONNE ──
eq(C.messageText667({ senderRole: "owner", body: paid.body, metadata: null }, "en"), paid.body, "une personne qui écrit ce texte garde son texte");
eq(C.isSystem667({ senderRole: "sitter", body: "Hi" }), false);
eq(C.messageText667({ senderRole: "owner", body: "On se voit à 18 h ?" }, "en"), "On se voit à 18 h ?");
// ── 4. Type inconnu (serveur plus récent) : texte lisible, jamais vide ──
eq(C.messageText667({ senderRole: "system", body: "Rencontre proposée", metadata: { kind: "autre_667" } }, "en"), "Rencontre proposée");
// ── 5. Créneau à l'heure du lieu ──
eq(C.systemSlot667(paid, "en"), "Dec 18 → 20, 2026");
eq(C.systemSlot667(meet, "en"), "Sun, Dec 20 · 8:00 PM");
eq(C.systemSlot667(meet, "fr"), "dim. 20 déc. · 20 h");
eq(C.systemSlot667({ ...meet, metadata: { ...meet.metadata, timeSlot: "All Day" } }, "en"), "Sun, Dec 20");
eq(C.systemSlot667({ ...meet, metadata: { kind: "rendezvous_prompt" } }, "en"), "", "rien de sûr : rien d'affiché");
eq(C.systemBooking667(paid), BID);
// ── 6. Aperçus de la liste ──
eq(C.previewText667({ lastMessage: "🎤 Message vocal", lastMessageKind: "audio" }, "en"), "Voice message", "aperçu sans emoji (règle de design)");
eq(C.previewText667({ lastMessage: "Sent a photo", lastMessageKind: "image" }, "fr"), "Photo", "photo");
eq(C.previewText667({ lastMessage: "Sent 3 photos" }, "de"), "Anhang", "pièces jointes");
eq(C.previewText667({ lastMessage: "📍 Demande de suivi en direct" }, "en", "Live tracking request"), "Live tracking request", "suivi");
eq(C.previewText667({ lastMessage: meet.body, lastMessageKind: "image" }, "en"), u667("en", "sys_meet"), "type périmé : le texte l'emporte");
eq(C.previewText667({ lastMessage: "See you at 5", lastMessageKind: "image" }, "en"), "See you at 5", "type périmé + vrai texte");
eq(C.previewText667({ lastMessage: "", lastMessageKind: "video" }, "pl"), "Wideo", "vidéo");
// ── 7. Mêmes mots que l'APP, et 9 langues complètes ──
const app = join(REPO, "frontend", "lib", "localization");
const unq = (s) => s.replace(/\\(['"$\\])/g, "$1");
for (const l of LANGS) {
  const d = readFileSync(join(app, "translations", `${l}.dart`), "utf8");
  for (const [k, u] of [["chat_system_payment_confirmed", "sys_paid"], ["chat_system_rendezvous_prompt", "sys_meet"]]) {
    const m = new RegExp(`'${k}':\\s*(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`).exec(d);
    eq(US667[l][u], unq(m[1] ?? m[2]), `${l} : ${k} = app`);
  }
  eq(Object.keys(US667[l]).sort(), Object.keys(US667.fr).sort(), `${l} : mêmes clés`);
  for (const [k, v] of Object.entries(US667[l])) eq((v.match(/\{\w+\}/g) || []).sort(), (US667.fr[k].match(/\{\w+\}/g) || []).sort(), `${l}.${k} : variables`);
}
console.log(`test-chat667 : ${n} contrôles, 0 échec.`);
