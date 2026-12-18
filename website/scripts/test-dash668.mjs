// 18/12/2026 (DASH, refonte « 668 ») — garde-fous du nouveau tableau de bord /dashboard.
//   node scripts/test-dash668.mjs        (sortie 0 = vert)
// 1. Textes : src/lib/i18n/dash668.ts complet dans les 9 langues (mêmes clés, mêmes variables, rien de vide, pluriels
//    polonais one/few/many), et CHAQUE clé réellement employée par la page et components/dash668 existe dans les 9
//    langues de son dictionnaire (web668, dash668, dash3110, hub664, translations) — sans repli caché sur le français.
// 2. Hooks : dans page.tsx et components/dash668/*, aucun appel use…() après le premier `return` d'un composant
//    (piège qui a déjà cassé CETTE page en production).
// 3. Rien perdu : chaque lien, bloc et fonction de l'ancien tableau de bord (liste AVANT) est encore là (APRÈS).
// 4. Logique (vrais fichiers) : compteurs, ordre de « À suivre », destinations des cartes (jamais une opération sensible,
//    jamais le code de remise), menu selon les droits du rôle.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { SITE, LANGS, lib, comp } from "./hooks667.mjs";

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const read = (p) => readFileSync(join(SITE, p), "utf8");
const PAGE = "src/app/(site)/dashboard/page.tsx";
const DIR = "src/components/dash668";
const FILES = [PAGE, ...readdirSync(join(SITE, DIR)).filter((f) => /\.tsx?$/.test(f)).map((f) => `${DIR}/${f}`)];
const SRC = Object.fromEntries(FILES.map((f) => [f, read(f)]));
const ALL = Object.values(SRC).join("\n");

// ───────────────────────── 1. Textes ─────────────────────────
const { DASH668, d668n, itemTitle668 } = await lib("i18n/dash668.ts");
const { W668, w668n } = await lib("i18n/web668.ts");
const { DASH3110 } = await lib("i18n/dash3110.ts");
const { h664 } = await lib("i18n/hub664.ts");
const { t: TR } = await lib("i18n/translations.ts");

eq(Object.keys(DASH668).sort(), [...LANGS].sort(), "dash668 : les 9 langues");
const vars = (s) => (s.match(/\{(\w+)\}/g) || []).sort().join(",");
const baseOf = (k) => k.replace(/\.(one|few|many|other)$/, "");
const frKeys = Object.keys(DASH668.fr);
for (const lang of LANGS) {
  const d = DASH668[lang];
  for (const k of Object.keys(d)) ok(String(d[k]).trim().length > 0, `dash668 ${lang}.${k} vide`);
  // Clés simples : identiques partout ; clés de pluriel : au moins « .other » pour chaque base.
  for (const k of frKeys.filter((x) => !/\.(one|other)$/.test(x))) ok(k in d, `dash668 : ${lang} n'a pas « ${k} »`);
  for (const b of new Set(frKeys.filter((x) => /\.(one|other)$/.test(x)).map(baseOf))) ok(`${b}.other` in d, `dash668 : ${lang} n'a pas « ${b}.other »`);
  for (const k of Object.keys(d)) ok(frKeys.includes(k) || /\.(few|many)$/.test(k), `dash668 : clé inconnue ${lang}.${k}`);
  for (const k of Object.keys(d)) { const ref = DASH668.fr[k] ?? DASH668.fr[`${baseOf(k)}.other`]; ok(vars(d[k]) === vars(ref), `dash668 ${lang}.${k} : variables ${vars(d[k])} ≠ ${vars(ref)}`); }
}
for (const b of ["count.apps", "count.sits", "count.walks", "count.actions"]) for (const c of ["one", "few", "many", "other"]) ok(`${b}.${c}` in DASH668.pl, `dash668 pl.${b}.${c} (pluriel polonais)`);
// Pluriels choisis par la langue (0, 1, 2, 4, 5, 22).
eq(d668n("fr", "count.apps", 1), "1 candidature en cours", "fr 1");
eq(d668n("fr", "count.apps", 4), "4 candidatures en cours", "fr 4");
eq(d668n("fr", "count.apps", 0), "0 candidature en cours", "fr 0 (règle française : 0 au singulier)");
eq(d668n("en", "count.walks", 0), "0 upcoming walks", "en 0");
eq(d668n("pl", "count.sits", 1), "1 nadchodząca opieka", "pl 1");
eq(d668n("pl", "count.sits", 4), "4 nadchodzące opieki", "pl 4");
eq(d668n("pl", "count.sits", 5), "5 nadchodzących opiek", "pl 5");
eq(d668n("pl", "count.sits", 22), "22 nadchodzące opieki", "pl 22");
eq(w668n("fr", "count.view", 4), "Voir les 4 candidats", "web668 « Voir les N candidats »");
eq(w668n("de", "count.messages", 1), "1 ungelesene Nachricht", "de 1");
eq(itemTitle668("fr", "Promenade", "Oscar"), "Promenade d’Oscar", "élision française");
eq(itemTitle668("fr", "Garde à domicile", "Rex"), "Garde à domicile de Rex", "titre de carte");
eq(itemTitle668("ja", "お散歩", "Rex"), "Rexのお散歩", "ordre japonais");
eq(itemTitle668("en", "Dog walking", ""), "Dog walking", "sans animal : le service seul");

// Clés réellement employées (littéraux) → présentes dans les 9 langues de LEUR dictionnaire.
const used = (fn) => [...new Set([...ALL.matchAll(new RegExp(`\\b${fn}\\(lang, "([^"]+)"`, "g"))].map((m) => m[1]))];
const usedRole = ["role.owner", "role.sitter", "role.walker"]; // w668(lang, `role.${role}`)
for (const k of [...used("w668"), ...usedRole]) for (const l of LANGS) ok(typeof W668[l][k] === "string" && W668[l][k].length > 0, `web668 ${l} « ${k} » manquant`);
for (const b of used("w668n")) for (const l of LANGS) ok(`${b}.other` in W668[l] || `${b}.one` in W668[l], `web668 ${l} « ${b} » (pluriel) manquant`);
for (const k of used("d668")) for (const l of LANGS) ok(k in DASH668[l], `dash668 ${l} « ${k} » manquant`);
for (const b of used("d668n")) for (const l of LANGS) ok(`${b}.other` in DASH668[l], `dash668 ${l} « ${b} » manquant`);
const dzKeys = [...used("dz"), "role_owner", "role_sitter", "role_walker", "nearby_sub_1", "nearby_sub_n", "nearby_sub_0"];
for (const k of dzKeys) for (const l of LANGS) ok(k in DASH3110[l], `dash3110 ${l} « ${k} » manquant`);
for (const k of used("h664")) for (const l of LANGS) ok(h664(l, k) !== k, `hub664 ${l} « ${k} » manquant`);
const tKeys = [...new Set([...ALL.matchAll(/\bt\("([a-z0-9_]+)"\)/g)].map((m) => m[1]))];
ok(tKeys.length >= 6, `clés t() lues (${tKeys.length})`);
for (const k of tKeys) for (const l of LANGS) ok(typeof TR[l]?.[k] === "string" && TR[l][k].length > 0, `translations ${l} « ${k} » manquant`);
// Aucun texte en dur visible dans le JSX (lettres entre balises) hors marques.
for (const [f, s] of Object.entries(SRC)) {
  const jsxText = [...s.matchAll(/(?<![=])>\s*([A-Za-zÀ-ÿ][^<>{}\n]{2,})\s*</g)].map((m) => m[1].trim()).filter((x) => !/^(PawPremium|PawMap)$/.test(x));
  eq(jsxText, [], `${f} : texte en dur dans le JSX`);
}

// ───────────────────────── 2. Hooks en tête ─────────────────────────
const ts = createRequire(import.meta.url)(join(SITE, "node_modules", "typescript"));
for (const [f, s] of Object.entries(SRC)) {
  const sf = ts.createSourceFile(f, s, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const fns = [];
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text) && node.body) fns.push(node);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  for (const fn of fns) {
    let returned = false;
    for (const st of fn.body.statements) {
      const hasReturn = (x) => { let r = false; const v = (y) => { if (r) return; if (ts.isReturnStatement(y)) { r = true; return; } if (ts.isFunctionLike(y)) return; ts.forEachChild(y, v); }; v(x); return r; };
      const hooks = [];
      const findHooks = (y) => { if (ts.isFunctionLike(y) && y !== fn) return; if (ts.isCallExpression(y) && ts.isIdentifier(y.expression) && /^use[A-Z]/.test(y.expression.text)) hooks.push(y.expression.text); ts.forEachChild(y, findHooks); };
      findHooks(st);
      ok(!(returned && hooks.length), `${f} › ${fn.name.text} : hook ${hooks.join(", ")} APRÈS un return`);
      if (hasReturn(st)) returned = true;
    }
  }
}

// ───────────────────────── 3. Rien perdu (AVANT → APRÈS) ─────────────────────────
const M = await comp("dash668/model668.ts");
const navOwner = M.navLinks668("owner"), navSitter = M.navLinks668("sitter"), navWalker = M.navLinks668("walker");
const hrefs = (nv) => [...nv.main, ...nv.more, nv.download].map((x) => x.href);
const AVANT = {
  menu_proprietaire: ["/posts", "/bookings", "/chat", "/pets", "/profile", "/map", "/boutique"],
  menu_prestataire: ["/posts", "/bookings", "/chat", "/sitter-setup", "/profile", "/map", "/boutique"],
  plus: ["/pawpoints", "/family", "/friends", "/invoices", "#promo"],
};
for (const h of [...AVANT.menu_proprietaire, ...AVANT.plus, "/download"]) ok(hrefs(navOwner).includes(h), `menu propriétaire : ${h} perdu`);
for (const nv of [navSitter, navWalker]) for (const h of [...AVANT.menu_prestataire, ...AVANT.plus, "/download"]) ok(hrefs(nv).includes(h), `menu prestataire : ${h} perdu`);
ok(hrefs(navSitter).includes("/wallet") && hrefs(navSitter).includes("/bookings?vue=demandes"), "prestataire : revenus et candidatures");
ok(!hrefs(navSitter).includes("/pets"), "prestataire : pas de « Mes animaux » (droits du rôle)");
// Adresses et ancres écrites dans la page et ses blocs.
for (const h of ['"/posts/create"', '"/download"', "`/posts?open=${", '"/profile"', '"/map"', '"/boutique"', '"/pawpoints"', 'id="tarifs"', 'id="promo"', 'id="feedback"', '"/bookings"'])
  ok(ALL.includes(h) || JSON.stringify([navOwner, navSitter]).includes(h.replace(/"/g, "")), `adresse ${h} perdue`);
// Blocs et fonctions de l'ancien tableau de bord.
const BLOCS = ["UnreadCard663", "NotificationBanner", "MyMeetsGate667", "MyProfiles0512", "MyVideoBlock0512", "RatesGrid620", "VehicleToggle1011",
  "RankProgress611", "PinChips1910", "FeedbackBox", "PetNudge0612", "PetThumbs0612", "PageTitle", "redeemPromo", "switchRole", "getMyRoles",
  "disconnectSocket", "clearAuth", "saveActionCount664", "buildHub664", "useSocket(", "useSocketEvent(\"notification.new\"", "getSubscriptionStatus",
  "getMyPawPoints", "getHomeUnread663", "getConversations", "getRequestPosts", "getMyProfile", "parseReach0512", "PawMapLogo", "pawpremium_logo.svg",
  "trackSiteEvent", "dash_switch_confirm", "todo_profile", "nearby_title"];
for (const b of BLOCS) ok(ALL.includes(b), `bloc ou fonction perdu : ${b}`);

// ───────────────────────── 4. Logique ─────────────────────────
const H = await lib("hub664.ts");
const now = new Date("2026-12-18T10:00:00Z");
const day = (n) => new Date(Date.parse("2026-12-18T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const bk = (id, o) => ({ id, status: "paid", paymentStatus: "paid", confirmationStatus: "none", serviceType: "house_sitting", dayOnly: true, dayOnly661: true, timeSlot: "All Day", timeZone661: "Europe/Paris", handover: {}, timeline: [], pets: [{ id: "p1", petName: "Rex" }], otherParty: { id: "s1", name: "Léa Martin" }, createdAt: `${day(-6)}T00:00:00Z`, ...o, startDate: `${o.serviceDay}T00:00:00.000Z`, endDate: `${o.endDay || o.serviceDay}T00:00:00.000Z`, endDay: o.endDay || o.serviceDay, handoverOpensAt661: `${o.serviceDay}T00:00:00.000Z` });
const post = { id: "d1", _id: "d1", postType: "request", status: "open", serviceTypes: ["house_sitting"], startDate: `${day(7)}T00:00:00Z`, endDate: `${day(10)}T00:00:00Z`, startDay: day(7), endDay: day(10), location: { city: "Paris", label: "12 rue Secrète", lat: 48.85, lng: 2.35 }, pets: [{ id: "p1", petName: "Rex" }] };
const oldPost = { ...post, id: "d0", _id: "d0", startDate: `${day(-9)}T00:00:00Z`, endDate: `${day(-8)}T00:00:00Z`, startDay: day(-9), endDay: day(-8) };
const closedPost = { ...post, id: "d9", _id: "d9", status: "closed" };
const cand = (i, lat) => ({ id: `e${i}`, postId: "d1", status: "pending", serviceType: "house_sitting", startDate: post.startDate, sitter: { id: `s${i}`, name: `Cand ${i}`, location: { lat, lng: 2.35 } }, pricing: { totalPrice: 100 + i, netPayout: 80, currency: "EUR" } });
const ownerBookings = [
  bk("c1", { serviceDay: day(0), endDay: day(2), handoverCode: "4821" }),       // code ouvert aujourd'hui → action
  bk("c2", { serviceDay: day(9), status: "agreed", paymentStatus: "pending" }), // à payer → action
  bk("c3", { serviceDay: day(14) }),                                            // prochain rendez-vous sans action
  bk("c4", { serviceDay: day(-30), status: "cancelled", paymentStatus: "refunded" }),
];
const ownerApps = [cand(1, 48.95), cand(2, 48.851), cand(3, 48.9)];
const hub = H.buildHub664({ role: "owner", bookings: ownerBookings, apps: ownerApps, posts: [post, oldPost, closedPost], now });
const st = M.stats668({ role: "owner", hub, posts: [post, oldPost, closedPost], unread: 2, now });
eq(st.map((s) => [s.key, s.count, s.href]), [["requests", 1, "/posts"], ["upcoming", 2, "/bookings"], ["messages", 2, "/chat"]], "indicateurs propriétaire (demande passée et demande close exclues)");
eq(M.stats668({ role: "owner", hub: null, posts: [], unread: null, now }).map((s) => s.count), [null, null, null], "panne : aucun nombre inventé");
const fu = M.followUp668(hub);
ok(fu.slice(0, hub.actions.length).every((i) => i.needsAction), "À suivre : les actions d'abord");
const firstRdvNoAction = fu.findIndex((i) => i.view === "rdv" && !i.needsAction);
ok(firstRdvNoAction === hub.actions.length, "À suivre : puis le prochain rendez-vous");
eq(fu.filter((i) => i.view === "history").length, 0, "À suivre : jamais l'historique");
for (const i of fu) {
  const L = M.link668(i);
  ok(!/\/pay\b|handover|4821|code=/i.test(L.href), `carte ${i.key} : aucune opération sensible ni code (${L.href})`);
  ok(L.href.startsWith("/bookings?id=") || L.href.startsWith("/application/") || L.href === "/posts", `carte ${i.key} : ouvre un parcours existant (${L.href})`);
}
const choose = fu.find((i) => i.situation === "chooseCandidate");
ok(choose, "demande avec candidats : à choisir");
const { sortCandidates3110, point3110 } = await lib("cand3110.ts");
const best = sortCandidates3110(choose.apps, point3110(post.location))[0];
eq(M.link668(choose, best.id), { kind: "candidates", href: "/application/e2", primary: true, count: 3 }, "« Voir les 3 candidats » → comparaison, le plus proche d'abord");
const pay = fu.find((i) => i.key === "b:c2");
eq(M.link668(pay).href, "/bookings?id=b%3Ac2", "à payer : la fiche s'ouvre, rien n'est débité depuis la carte");
eq(M.city668(choose, "owner", [post]), "Paris", "ville de la demande (jamais l'adresse)");
ok(!JSON.stringify(M.city668(choose, "owner", [post])).includes("rue"), "jamais l'adresse exacte");
eq(M.city668(choose, "sitter", [post]), "", "prestataire : pas de lieu affiché");
// Gardien : candidatures, gardes à venir.
const sitterApps = [{ id: "e1", postId: "d1", status: "pending", serviceType: "house_sitting", startDate: post.startDate, owner: { name: "Camille" } }, { id: "e5", postId: "d5", status: "rejected", serviceType: "house_sitting", startDate: post.startDate }];
const sitterBookings = [bk("c1", { serviceDay: day(0), endDay: day(2), otherParty: { name: "Camille" } }), bk("c3", { serviceDay: day(14) })];
const hubS = H.buildHub664({ role: "sitter", bookings: sitterBookings, apps: sitterApps, posts: [], now });
eq(M.stats668({ role: "sitter", hub: hubS, posts: [], unread: 0, now }).map((s) => [s.key, s.count, s.href]), [["applications", 1, "/bookings?vue=demandes"], ["upcoming", 2, "/bookings"], ["messages", 0, "/chat"]], "indicateurs gardien (candidature refusée exclue)");
// Rôles : couleurs de l'app 667, mascottes demandées.
eq([M.ROLE668.owner.main, M.ROLE668.sitter.main, M.ROLE668.walker.main], ["#e53715", "#255be0", "#058547"], "couleurs des rôles");
eq([M.ROLE668.owner.rex, M.ROLE668.sitter.rex, M.ROLE668.walker.rex], ["/rex668/rex-heart.webp", "/rex668/rex-house.webp", "/rex668/rex-leash.webp"], "mascottes");
ok(!/maps\.google|google\.com\/maps/i.test(ALL), "aucun lien Google Maps");
ok(!/handoverCode/.test(ALL), "le code de remise n'est jamais lu par le tableau de bord");

console.log(`test-dash668 : ${n} contrôles OK`);
