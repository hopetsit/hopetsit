// 667 (LEO, 17/12/2026) — RENCONTRE GRATUITE sur le site : règles, heure du lieu, et UN TEST PAR ÉCRAN (rendu réel des
// composants, 9 langues). Les états viennent du vrai serveur (backend/src/services/preMeet667.view) quand il est là.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { comp, lib, LANGS, REPO, SITE } from "./hooks667.mjs";

if (!process.env.MEET667_TZ) {
  let n = 0;
  for (const tz of ["America/Chicago", "Europe/Paris", "Asia/Tokyo"]) {
    const r = spawnSync(process.execPath, ["--no-warnings", fileURLToPath(import.meta.url)], { env: { ...process.env, TZ: tz, MEET667_TZ: tz }, encoding: "utf8" });
    if (r.status !== 0) { console.error(`ÉCHEC (${tz})\n${r.stdout}${r.stderr}`); process.exit(1); }
    n += Number(r.stdout.trim().split("\n").pop());
  }
  const c = spawnSync(process.execPath, [join(SITE, "scripts/sync-meet667.mjs"), "--check"], { encoding: "utf8" });
  if (c.status !== 0) { console.error(c.stderr || c.stdout); process.exit(1); }
  console.log(`test-meet667 : ${n} contrôles, 0 échec (3 fuseaux, 9 langues). ${c.stdout.trim()}`);
  process.exit(0);
}
const M = await lib("preMeet667.ts"), { m667 } = await lib("i18n/meetSite667.ts"), { MEET667 } = await lib("i18n/meet667.ts"), { ApiError } = await lib("api.ts"), { notifRoute664 } = await lib("notifRoute664.ts"), { previewText667 } = await lib("chatSystem667.ts");
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n += 1; }; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const sp = (s) => String(s).replace(/[  ]/g, " ");
const now = new Date("2026-12-17T20:00:00Z"), START = "2026-12-19T00:00:00.000Z"; // 18 déc., 18 h à Dallas (1 h du matin le 19 à Paris)
const real = join(REPO, "backend/src/services/preMeet667.js");
const srv = existsSync(real) ? createRequire(import.meta.url)(real) : null;
const base = { _id: "m1", conversationId: "c1", postId: "p1", active: true, status: "PENDING", proposedBy: "owner", turn: "provider", providerRole: "sitter", startAt: new Date(START), durationMin: 30, tz: "America/Chicago", placeLabel: "White Rock Lake Park", lat: null, lng: null, note: "Rex is shy", history: [], outcome: "" };
/** Vue du serveur ; sans le dépôt du serveur, la même forme écrite à la main. */
const view = (o, side, at = now) => {
  const m = { ...base, ...o };
  if (srv) return M.parseMeet667(JSON.parse(JSON.stringify(srv.view(m, side, at))));
  const after = m.status === "ACCEPTED" && at - new Date(m.startAt) >= 18e5, open = ["PENDING", "RESCHEDULE_PROPOSED"].includes(m.status), said = (m.outcomes || {})[side] || "";
  return M.parseMeet667({ ...m, id: m._id, side, startAt: START, outcome: said, after: after || !!said, can: { accept: open && m.turn === side, decline: open && m.turn === side, reschedule: open || (m.status === "ACCEPTED" && !after), cancel: (open || m.status === "ACCEPTED") && !after, outcome: after && !said } });
};
const ctx = (state, o = {}) => ({ enabled: true, side: "owner", canPropose: true, tz: "America/Chicago", meet: null, context: { state, applicationId: "a1", bookingId: "b1", postId: "p1", serviceType: "house_sitting", slot: { startDay: "2026-12-24", endDay: "2026-12-27" }, price: { amount: 384, currency: "USD" }, petNames: ["Rex"] }, ...o });
const conv = (state, o) => M.parseMeetConv667(ctx(state, o));
const peer = { id: "s1", role: "sitter", name: "Alex Brown" };

// ── interrupteur et lecture ──
eq(M.parseMeetConv667({ enabled: false }), null, "éteint : rien"); eq(M.parseMeetConv667(null), null, "pas de réponse : rien"); eq(M.parseMeet667({ id: "x" }), null, "sans heure : rien");
// ── invitation ──
for (const s of ["application_waiting_owner", "offer_waiting_provider", "booking_waiting_payment", "none"]) ok(M.showInvite667(conv(s), now), s);
for (const s of ["booking_paid", "booking_done", "booking_closed", "application_not_chosen"]) ok(!M.showInvite667(conv(s), now), `${s} : pas d'invitation`);
ok(!M.showInvite667(conv("none", { canPropose: false }), now), "le serveur refuse"); ok(!M.showInvite667(conv("none", { context: { ...ctx("none").context, slot: { startDay: "2026-12-01", endDay: "2026-12-02" } } }), now), "dates passées");
// ── réserver SANS rencontre : toujours possible, par l'écran qui existe ──
eq(M.bookHref667(conv("application_waiting_owner"), peer), "/application/a1", "candidat"); eq(M.bookHref667(conv("booking_waiting_payment"), peer), "/pay?bookingId=b1", "déjà choisi : payer");
eq(M.bookHref667(conv("none", { context: null }), peer), "/book/sitter/s1", "aucune demande : réservation directe"); eq(M.bookHref667(conv("booking_closed"), peer), "/book/sitter/s1", "réserver à nouveau");
eq(M.bookHref667(conv("booking_paid"), peer), null, "déjà payé"); eq(M.bookHref667(conv("application_waiting_owner", { side: "provider" }), peer), null, "un gardien ne réserve pas");
// ── heure du lieu, lue de partout ──
const there = process.env.TZ === "America/Chicago" ? "" : " (local time there)";
eq(sp(M.meetWhen667(START, "America/Chicago", "en", { now })), `Tomorrow at 6:00 PM${there}`, "Dallas lu d'ici");
eq(sp(M.meetWhen667(START, "America/Chicago", "fr", { now, full: false })), "Demain à 18 h", "en français");
eq(sp(M.meetWhen667("2026-12-25T00:00:00.000Z", "America/Chicago", "en", { now, full: false })), "Thu, Dec 24 at 6:00 PM", "plus tard : jour et date");
eq(M.slotOf667(START, "America/Chicago"), { day: "2026-12-18", time: "18:00" }, "jour et heure du lieu"); eq(M.dayAt667("Asia/Tokyo", new Date("2026-12-17T16:00:00Z")), "2026-12-18", "à Tokyo c'est déjà demain");
ok(M.tooSoon667("2026-12-17", "14:10", "America/Chicago", now), "10 minutes : trop tôt"); ok(!M.tooSoon667("2026-12-17", "14:20", "America/Chicago", now), "20 minutes : possible"); ok(M.tooSoon667("", "", "America/Chicago", now), "vide");
eq(sp(M.contextDates667(conv("none").context, "en", now)), "Dec 24 – Dec 27", "dates jamais décalées d'un jour");
{ // 676 — « Voir l'itinéraire » chez le propriétaire : sa position donnée par le serveur, sinon son adresse, jamais « Chez Max »
  const h = (o) => decodeURIComponent(M.routeHref667(M.parseMeet667({ id: "m", startAt: START, placeKind: "home", placeLabel: "Chez Max", homeAddress: "12 rue de Passy", ...o })).split("destination=")[1]);
  eq(h({ homeLat676: 48.857, homeLng676: 2.28 }), "48.857,2.28", "position du domicile"); eq(h({}), "12 rue de Passy", "sans position : l'adresse"); eq(h({ homeLat676: 48.857 }), "12 rue de Passy", "position incomplète ignorée");
  eq(h({ placeKind: "", lat: 48.8, lng: 2.3, homeLat676: 1, homeLng676: 1 }), "48.8,2.3", "lieu public : son point");
  eq(M.bookHref667(M.parseMeetConv667({ enabled: true, side: "owner", context: { state: "application_waiting_owner", applicationId: "ap", requestOffline676: true } }), peer), null, "676 : demande masquée ou close, rien à réserver");
}
eq(sp(M.contextDates667(conv("none").context, "en", new Date("2027-01-02T12:00:00Z"))), "Dec 24 – Dec 27, 2026", "676 : une autre année, écrite une fois");
// ── une seule carte sur le tableau de bord : la plus utile ──
const a1 = view({ status: "ACCEPTED", turn: "" }, "owner"), p1 = { ...view({ turn: "owner", proposedBy: "provider" }, "owner"), id: "m2" };
eq(M.pickMeet667([a1, p1]).id, "m2", "ma réponse d'abord"); eq(M.pickMeet667([]), null, "aucune");
// ── 17/12 au soir : CHACUN SA RÉPONSE, jamais celle de l'autre ──
const late = new Date("2026-12-19T02:00:00Z"), past = (outcomes, side, o = {}) => view({ status: "ACCEPTED", turn: "", outcomes, ...o }, side, late);
const asked = past({}, "owner"); ok(asked.after && asked.can.outcome && M.isFollowUp667(asked) && !M.isClosed667(asked), "passée, rien dit : la question");
for (const o of ["postponed", "not_happened"]) {
  const mine = past({ provider: o }, "provider"), other = past({ provider: o }, "owner");
  ok(M.isClosed667(mine) && !M.isFollowUp667(mine) && !mine.can.outcome, `gardien, « ${o} » : finie pour lui`); eq(M.closedText667(mine, "fr"), m667("fr", o === "postponed" ? "st_postponed" : "st_not_happened"), "sa réponse, dite à lui");
  ok(other.outcome === "" && other.can.outcome && M.isFollowUp667(other), `propriétaire : « ${o} » de l'autre n'est pas annoncé, sa question reste`);
}
const yesP = past({ provider: "happened" }, "provider"); ok(M.isFollowUp667(yesP) && !yesP.can.outcome, "gardien, « elle a eu lieu » : la carte reste, la question disparaît");
eq(M.pickMeet667([yesP]), null, "déjà répondu : rien sur le tableau de bord");
const yesO = past({ owner: "happened" }, "owner", { status: "COMPLETED", active: false }); ok(M.isFollowUp667(yesO), "propriétaire, « elle a eu lieu » : il peut réserver");
const stop = past({ owner: "stop" }, "owner", { status: "COMPLETED", active: false }); ok(M.isClosed667(stop) && !M.isFollowUp667(stop), "propriétaire, « je ne continue pas » : close");
const seen = past({ owner: "stop" }, "provider", { status: "COMPLETED", active: false }), noshow = past({ owner: "not_happened" }, "provider", { status: "NO_SHOW", active: false });
for (const m of [seen, noshow]) { eq(m.outcome, "", "le gardien ne reçoit pas la réponse du propriétaire"); ok(!M.isFollowUp667(m)); for (const l of LANGS) eq(M.closedText667(m, l), m667(l, "st_done"), `${l} : « terminée », rien de plus`); }
// ── profils : le serveur rend les rencontres des trois profils de la même personne ──
const prov = view({}, "provider"); eq(M.forRole667([a1, prov], "owner").length, 1, "propriétaire"); eq(M.forRole667([a1, prov], "sitter")[0].side, "provider", "gardien"); eq(M.forRole667([a1, prov], "walker").length, 0, "promeneur : rien");
// ── notifications ──
eq(notifRoute664({ type: "pre_meet_proposed", data: { conversationId: "c1" } }, "sitter"), "/chat?c=c1", "invitation → la conversation"); eq(notifRoute664({ type: "pre_meet_after_owner_pet", data: { conversationId: "c1" } }, "owner"), "/chat?c=c1&rencontre=suite", "après → l'écran"); eq(notifRoute664({ type: "pre_meet_after_sitter", data: { conversationId: "c1" } }, "sitter"), "/chat?c=c1", "gardien → la conversation");
// ── refus du serveur : jamais son anglais ; tous les codes du vrai serveur ont une phrase ──
const codes = srv ? [...new Set([...readFileSync(real, "utf8").matchAll(/'(MEET_[A-Z_]+)'/g)].map((x) => x[1]))].filter((c) => !["MEET_BAD_ID", "MEET_BAD_OUTCOME", "MEET_ERROR"].includes(c)) : ["MEET_DATE_PAST"];
for (const l of LANGS) for (const c of codes) ok(M.meetErr667(new ApiError("english", 409, { code: c }), l) !== m667(l, "err_generic"), `${l} ${c} sans phrase`);
for (const l of LANGS) { const t = previewText667({ lastMessage: "Rencontre gratuite proposée : dem. 18 h", lastMessageKind: "pre_meet_667" }, l); eq(t, MEET667[l].eyebrow, `${l} : aperçu dans MA langue`); }
for (const k of Object.keys(MEET667.fr)) ok(!/\b(vous|votre|vos)\b/i.test(MEET667.fr[k].replace(/rendez-vous/gi, "")), `tutoiement ${k}`);

// ── UN TEST PAR ÉCRAN : rendu réel, dans les 9 langues ──
const React = createRequire(join(SITE, "package.json"))("react"), { renderToStaticMarkup } = createRequire(join(SITE, "package.json"))("react-dom/server");
const C = await comp("Meet667.tsx"); const noop = () => {};
const { LanguageProvider } = await lib("i18n/LanguageProvider.tsx");
const DICT = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(join(SITE, `src/lib/i18n/generated/${l}.json`), "utf8"))]));
const html = (c, p) => { const h = renderToStaticMarkup(React.createElement(LanguageProvider, { base: p.lang, baseDict: DICT[p.lang], locked: true }, React.createElement(c, p))); return { h, t: sp(h.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ")).trim() }; };
const PLACE = "White Rock Lake Park", HOME_ADDR = "12 rue Jean Robert, 75018 Paris";
const SCREENS = {
  "1 invitation": [(l) => html(C.MeetInvite667, { lang: l, conversationId: "c1", conv: conv("application_waiting_owner"), peer, onChanged: noop, onHide: noop }), (l) => [m667(l, "invite_title"), m667(l, "invite_cta"), m667(l, "book_direct")], ["data-meet-reserver-667"]],
  "2 proposer": [(l) => html(C.MeetSheet667, { lang: l, conversationId: "c1", conv: conv("none"), peer, onClose: noop, onDone: noop }), (l) => [m667(l, "sheet_title"), m667(l, "place_safe"), m667(l, "send"), m667(l, "free")], ["data-meet-jour-667", "data-meet-heure-667", "data-meet-lieu-667", 'role="dialog"']],
  "3 déplacer": [(l) => html(C.MeetSheet667, { lang: l, conversationId: "c1", conv: conv("none"), peer, move: a1, onClose: noop, onDone: noop }), (l) => [m667(l, "sheet_move"), m667(l, "send_move")], [PLACE]],
  // 23/12/2026 — rencontre « chez moi » (vente perdue le 22/12 : lieu public obligatoire).
  "2c le propriétaire choisit le lieu : public ou chez moi": [(l) => html(C.MeetSheet667, { lang: l, conversationId: "c1", conv: conv("none"), peer, onClose: noop, onDone: noop }), (l) => [m667(l, "where"), m667(l, "place_public"), m667(l, "home_chip")], ["data-meet-chez-moi-667", 'data-meet-ou-667="public"']],
  "3c déplacer une rencontre chez moi : mon adresse, et la promesse": [(l) => html(C.MeetSheet667, { lang: l, conversationId: "c1", conv: conv("none"), peer, move: view({ placeKind: "home", placeLabel: "Chez Craig", homeAddress: HOME_ADDR }, "owner"), onClose: noop, onDone: noop }), (l) => [m667(l, "home_safe", { name: "Alex" })], ["data-meet-adresse-667", `value="${HOME_ADDR}"`, 'data-meet-ou-667="home"']],
  "3d le gardien déplace l'heure d'une rencontre chez le propriétaire : le lieu reste, il n'a pas le choix « chez moi »": [(l) => html(C.MeetSheet667, { lang: l, conversationId: "c1", conv: conv("none", { side: "provider" }), peer, move: view({ placeKind: "home", placeLabel: "Chez Craig", homeAddress: HOME_ADDR }, "provider"), onClose: noop, onDone: noop }), (l) => [m667(l, "sheet_move"), m667(l, "place")], ['value="Chez Craig"', "data-meet-lieu-667"]],
  "5c chez le propriétaire, vu par le gardien avant l'accord : pas d'adresse": [(l) => html(C.MeetCard667, { lang: l, meet: view({ placeKind: "home", placeLabel: "Chez Craig", homeAddress: HOME_ADDR }, "provider"), conv: conv("application_waiting_owner", { side: "provider" }), peer, onChanged: noop, now }), (l) => [m667(l, "st_invite", { name: "Alex" }), m667(l, "home_wait"), "Chez Craig", m667(l, "accept")], ["data-meet-adresse-cachee-667"]],
  "7c chez le propriétaire, acceptée : le gardien lit l'adresse": [(l) => html(C.MeetCard667, { lang: l, meet: view({ status: "ACCEPTED", turn: "", placeKind: "home", placeLabel: "Chez Craig", homeAddress: HOME_ADDR }, "provider"), conv: conv("application_waiting_owner", { side: "provider" }), peer, onChanged: noop, now }), (l) => [`Chez Craig · ${HOME_ADDR}`, m667(l, "route")], [encodeURIComponent(HOME_ADDR)]],
  "4 en attente de l'autre": [(l) => html(C.MeetCard667, { lang: l, meet: view({}, "owner"), conv: conv("application_waiting_owner"), peer, onChanged: noop, now }), (l) => [m667(l, "st_waiting", { name: "Alex" }), m667(l, "cancel"), PLACE], ["data-meet-reserver-667"]],
  "4b c'est moi qui ai proposé : je corrige mon horaire": [(l) => html(C.MeetCard667, { lang: l, meet: view({}, "owner"), conv: conv("application_waiting_owner"), peer, onChanged: noop, now }), (l) => [m667(l, "edit"), m667(l, "cancel")], ['data-meet-geste-667="deplacer"']],
  "8b le propriétaire a dit non, vu par le gardien": [(l) => html(C.MeetCard667, { lang: l, meet: noshow, conv: { ...conv("application_waiting_owner", { side: "provider" }), meet: noshow }, peer, onChanged: noop, now: late }), (l) => [m667(l, "st_done")], []],
  "12b photo de l'autre personne": [(l) => html(C.MeetCard667, { lang: l, meet: a1, conv: null, thread: false, peer: { name: "Alex", avatar: "https://x.test/a.jpg", id: "s1", role: "sitter" }, onChanged: noop, now }), (l) => [m667(l, "with", { name: "Alex" })], ['data-meet-photo-667', "https://x.test/a.jpg"]],
  "5 à moi de répondre": [(l) => html(C.MeetCard667, { lang: l, meet: view({}, "provider"), conv: conv("application_waiting_owner", { side: "provider" }), peer, onChanged: noop, now }), (l) => [m667(l, "accept"), m667(l, "other_time"), m667(l, "decline"), "Rex is shy"], []],
  "6 autre créneau": [(l) => html(C.MeetCard667, { lang: l, meet: view({ status: "RESCHEDULE_PROPOSED", turn: "owner", history: [{ startAt: new Date("2026-12-18T21:00:00Z"), placeLabel: PLACE, by: "owner" }, { startAt: new Date(START), placeLabel: PLACE, by: "provider" }] }, "owner"), conv: conv("application_waiting_owner"), peer, onChanged: noop, now }), (l) => [m667(l, "st_new_slot", { name: "Alex" }), m667(l, "accept")], []],
  "7 confirmée": [(l) => html(C.MeetCard667, { lang: l, meet: a1, conv: conv("application_waiting_owner"), peer, onChanged: noop, now }), (l) => [m667(l, "st_confirmed"), m667(l, "route"), m667(l, "edit"), m667(l, "pay_note_owner")], ["data-meet-reserver-667"]],
  "8 annulée": [(l) => html(C.MeetCard667, { lang: l, meet: { ...view({ status: "CANCELLED", active: false, turn: "" }, "owner") }, conv: { ...conv("none"), meet: view({ status: "CANCELLED", active: false, turn: "" }, "owner") }, peer, onChanged: noop, now }), (l) => [m667(l, "st_cancelled"), m667(l, "again")], []],
  "9 après, propriétaire": [(l) => html(C.MeetCard667, { lang: l, meet: view({ status: "ACCEPTED", turn: "" }, "owner", new Date("2026-12-19T02:00:00Z")), conv: conv("application_waiting_owner"), peer, onChanged: noop, now }), (l) => [m667(l, "after_title", { name: "Alex" }), m667(l, "after_open")], ['data-meet-suite-667="1"']],
  "10 après, gardien": [(l) => html(C.MeetCard667, { lang: l, meet: view({ status: "ACCEPTED", turn: "" }, "provider", new Date("2026-12-19T02:00:00Z")), conv: conv("application_waiting_owner", { side: "provider" }), peer: { ...peer, name: "Craig Miller", role: "owner" }, onChanged: noop, onDraft: noop, now }), (l) => [m667(l, "after_p_title", { name: "Craig" }), m667(l, "after_available"), m667(l, "o_postponed")], []],
  "11 « Alors, cette rencontre ? »": [(l) => html(C.MeetAfter667, { lang: l, meet: view({ status: "ACCEPTED", turn: "" }, "owner", new Date("2026-12-19T02:00:00Z")), conv: conv("application_waiting_owner"), peer, onClose: noop, onChanged: noop }), (l) => [m667(l, "continue"), m667(l, "nodebit"), m667(l, "a_dates"), m667(l, "a_price"), m667(l, "a_others"), m667(l, "a_postponed"), m667(l, "a_stop")], ['href="/application/a1"', "data-meet-total-667"]],
  "12 tableau de bord et Réservations": [(l) => html(C.MeetCard667, { lang: l, meet: { ...a1, otherName: "Alex", petName: "Rex" }, conv: null, thread: false, peer: { ...peer, id: "" }, onChanged: noop, now }), (l) => [m667(l, "pair", { pet: "Rex", name: "Alex" }), m667(l, "see"), PLACE], ["/chat?c=c1"]],
};
for (const [name, [render, texts, marks]] of Object.entries(SCREENS)) for (const l of LANGS) {
  const { h, t } = render(l);
  for (const x of texts(l)) ok(t.includes(sp(x)), `écran ${name} (${l}) : manque « ${x} »\n${t}`);
  for (const x of marks) ok(h.includes(x), `écran ${name} (${l}) : manque ${x}`);
  ok(!/\{\w+\}|undefined|NaN|\[object/.test(t), `écran ${name} (${l}) : variable non remplacée\n${t}`);
  if (l === "en") ok(!/[éèêàçœ]|€/.test(t), `écran ${name} : français ou euro en anglais\n${t}`);
}
ok(!SCREENS["5 à moi de répondre"][0]("en").h.includes("data-meet-reserver-667"), "un gardien n'a pas « Réserver »");
{ const g = SCREENS["3d le gardien déplace l'heure d'une rencontre chez le propriétaire : le lieu reste, il n'a pas le choix « chez moi »"][0]("fr").h; ok(!g.includes("data-meet-chez-moi-667") && !g.includes("Jean Robert"), "le gardien ne choisit jamais le domicile et ne lit pas l'adresse avant l'accord"); }
ok(!SCREENS["5c chez le propriétaire, vu par le gardien avant l'accord : pas d'adresse"][0]("fr").h.includes("Jean Robert"), "avant l'accord, l'adresse du propriétaire n'est nulle part dans l'écran du gardien");
ok(/\$384\.00/.test(SCREENS["11 « Alors, cette rencontre ? »"][0]("en").t), "total exact du serveur, en dollars");
ok(!SCREENS["4b c'est moi qui ai proposé : je corrige mon horaire"][0]("fr").t.includes(m667("fr", "other_time")), "« Autre horaire » seulement quand c'est à moi de répondre");
ok(!SCREENS["8b le propriétaire a dit non, vu par le gardien"][0]("fr").t.includes(m667("fr", "st_not_happened")), "la réponse de l'autre n'est jamais dite");
eq(M.parseMeet667({ id: "x", startAt: START, otherPhoto: "p.jpg", otherId: "o1", otherRole: "walker" }).otherRole, "walker", "photo, compte et rôle lus");
console.log(n);
