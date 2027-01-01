// 01/01/2027 (LEO, build 676) — UNE CONVERSATION PAR PERSONNE et la conversation « HoPetSit », côté site : les règles pures et les
// garde-fous de branchement. Contrats : build_676/contrat_conversations.md (1.2) et contrat_equipe.md (1.1).
//   node scripts/test-conv676.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const load = async (rel) => import("data:text/javascript;base64," + Buffer.from(ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText).toString("base64"));
const P = await load("src/lib/pair676.ts"), T = await load("src/lib/teamChat676.ts"), N = await load("src/lib/notifRoute664.ts"), I = await load("src/lib/i18n/chat676.ts"), E = await load("src/lib/i18n/team676.ts");
let n = 0; const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };
const A = "a".repeat(24), B = "b".repeat(24), OLD = "c".repeat(24), X = "d".repeat(24);
const th = (id, side, role, other, extra = {}) => ({ conversationId: id, kind: "booking", viewerSide: side, viewerRole: role, otherRole: role === "owner" ? "sitter" : "owner", otherId: other, unreadCount: 1, aliases: [], ...extra });
const raw = { par: "personne", myIds: ["me-o", "me-s"], mainThreadId: A, threads: [th(A, "provider", "sitter", "john-o", { unreadCount: 2 }), th(B, "owner", "owner", "john-s", { aliases: [OLD] })] };
const pair = P.parsePair676(raw);

ok("vue absente (éteinte, ancien serveur, réponse illisible) : pas de paire", () => {
  for (const r of [null, undefined, "", [], {}, { conversations: [] }, { par: "fil" }, { par: true }]) assert.equal(P.isPerson676(r), false);
  for (const r of [null, {}, { threads: [] }, { threads: [{}] }, { threads: "x" }]) assert.equal(P.parsePair676(r), null);
});
ok("sans paire, tout se comporte comme avant : un identifiant ne vaut que lui-même", () => {
  assert.equal(P.same676(null, A, A), true); assert.equal(P.same676(null, A, B), false); assert.equal(P.same676(null, null, null), false);
  assert.equal(P.writeId676(null, A), A); assert.equal(P.messageThread676(null, { conversationId: B }, A), A);
  assert.equal(P.isMine676(null, { senderId: "me-s", mine: true }, "me-o"), false); assert.equal(P.isMine676(null, { senderId: "me-o" }, "me-o"), true);
  const row = { id: A, unreadCount: 3 };
  assert.equal(P.rowHas676(row, A), true); assert.equal(P.rowHas676(row, B), false); assert.equal(P.rowHas676(row, null), false);
  assert.deepEqual(P.rowRead676(row, A), { id: A, unreadCount: 0 }); assert.deepEqual(P.rowBump676(row, A), { id: A, unreadCount: 4 });
  assert.equal(P.rowDrop676(row, A), null); assert.equal(P.rowDrop676(row, B), row);
  assert.equal(P.needsLine676(null, null, { conversationId: A }), false); assert.equal(P.shown676(null), null);
});
ok("un fil se reconnaît à son identifiant ou à un ancien", () => { assert.equal(P.threadOf676(pair, OLD).id, B); assert.equal(P.same676(pair, OLD, A), true); assert.equal(P.same676(pair, A, X), false); });
ok("écrire : le fil dit par le serveur, sinon le plus récent ; répondre : le fil DU MESSAGE", () => {
  assert.equal(P.writeId676(pair, X), A);
  const w = P.parsePair676({ ...raw, writeThreadId: OLD }); assert.equal(P.writeId676(w, A), B);
  assert.equal(P.messageThread676(w, { conversationId: A }, B), A); assert.equal(P.messageThread676(pair, { conversationId: OLD }, A), B); assert.equal(P.messageThread676(w, {}, A), B);
  assert.equal(P.writeId676(P.parsePair676({ ...raw, writeThreadId: X }), A), A, "un fil inconnu n'est jamais écrit");
});
ok("« c'est moi » : tous mes profils, jamais l'autre personne", () => {
  assert.equal(P.isMine676(pair, { senderId: "me-s" }, "me-o"), true); assert.equal(P.isMine676(pair, { senderId: "x", mine: true }, "me-o"), true); assert.equal(P.isMine676(pair, { senderId: "john-o", mine: false }, "me-o"), false);
});
ok("relecture : le fil d'écriture, les sujets, les anciens identifiants et la règle des numéros restent connus", () => {
  const c = P.parsePair676({ ...raw, myIds: undefined, writeThreadId: B, threads: [th(A, "provider", "sitter", "john-o", { safeNotice669: false, subject: { serviceType: "house_sitting", petNames: ["Rex"] } }), th(B, "owner", "owner", "john-s", { aliases: [OLD], safeNotice669: true })] });
  const m = P.mergePair676(c, P.parsePair676({ ...raw, threads: [raw.threads[0], { ...raw.threads[1], aliases: [] }] }));
  assert.equal(m.writeId, B); assert.equal(P.threadOf676(m, OLD).id, B); assert.deepEqual(m.threads[0].subject.petNames, ["Rex"]); assert.equal(m.threads[0].safeNotice, false); assert.equal(m.threads[1].safeNotice, true); assert.deepEqual(m.myIds, ["me-o", "me-s"]);
  assert.deepEqual(P.mergePair676(m, c).myIds, ["me-o", "me-s"]); assert.equal(P.mergePair676(m, null), null);
  const other = P.parsePair676({ threads: [th(X, "owner", "owner", "paul")] }); assert.equal(P.mergePair676(m, other), other, "jamais mêlé à une autre personne");
});
ok("non-lus : la somme des fils ; lire un fil ne vide que le sien, lire la conversation vide tout", () => {
  const row = { id: A, unreadCount: 3, pair676: pair };
  assert.equal(P.rowRead676(row, OLD).unreadCount, 2); assert.equal(P.rowRead676(row, A).unreadCount, 1); assert.equal(P.rowRead676(row).unreadCount, 0);
  const b = P.rowBump676(row, B); assert.equal(b.unreadCount, 4); assert.equal(P.threadOf676(b.pair676, B).unread, 2);
});
ok("un fil effacé sort de la paire ; le dernier emporte la ligne", () => {
  const row = { id: A, unreadCount: 3, pair676: pair }; const r = P.rowDrop676(row, A);
  assert.equal(r.id, B); assert.equal(r.unreadCount, 1); assert.equal(P.rowDrop676(r, B), null); assert.equal(P.rowDrop676(row, X), row);
  const w = P.dropThread676(P.parsePair676({ ...raw, writeThreadId: A }), A); assert.equal(P.writeId676(w, A), B);
});
ok("ouvrir la conversation d'une réservation : le fil EXACT de cette personne dans ce sens", () => {
  const rows = [{ id: X, otherParty: { id: "paul" } }, { id: A, otherParty: { id: "john-o" }, pair676: pair }];
  assert.equal(P.conversationWith676(rows, "john-s"), B); assert.equal(P.conversationWith676(rows, "john-o"), A); assert.equal(P.conversationWith676(rows, "paul"), X); assert.equal(P.conversationWith676(rows, ""), ""); assert.equal(P.conversationWith676(rows, "zz"), "");
  assert.equal(P.conversationWith676([{ id: A, sitterId: "s" }], "s"), A);
});
ok("séparateur : seulement quand la réservation change, jamais avec un seul fil", () => {
  assert.equal(P.needsLine676(pair, null, { conversationId: A }), true); assert.equal(P.needsLine676(pair, { conversationId: A }, { conversationId: A }), false); assert.equal(P.needsLine676(pair, { conversationId: B }, { conversationId: OLD }), false); assert.equal(P.needsLine676(pair, { conversationId: A }, { conversationId: B }), true);
  assert.equal(P.needsLine676(P.parsePair676({ threads: [th(A, "owner", "owner", "x")] }), null, { conversationId: A }), false);
});
const line = (o, lang, ctx) => P.lineText676(P.parseThread676(th(A, o.side || "provider", o.role || "sitter", "x", { ...(o.kind ? { kind: o.kind } : {}), subject: o.pets || o.svc ? { petNames: o.pets || [], serviceType: o.svc || "", bookingId: "bk" } : null })), lang, (k) => I.c676(lang, k), ctx);
ok("« Garde de Rex · tu es le gardien » : mots de l'app, élision, promenade, amis, terminée", () => {
  assert.equal(line({ pets: ["Rex"], svc: "house_sitting" }, "fr"), "Garde de Rex · tu es le gardien"); assert.equal(line({ pets: ["Iris"], svc: "pet_sitting" }, "fr"), "Garde d'Iris · tu es le gardien");
  assert.equal(line({ pets: ["Rex", "Mia"], svc: "dog_walking", role: "owner", side: "owner" }, "fr"), "Promenade de Rex et Mia · tu es le propriétaire"); assert.equal(line({ role: "walker" }, "fr"), "Promenade · tu es le promeneur"); assert.equal(line({ kind: "friend" }, "fr"), "Entre vous");
  assert.equal(line({ pets: ["Rex"], svc: "pet_sitting" }, "fr", { done: true, bookingId: "bk" }), "Garde de Rex · tu es le gardien · Prestation terminée"); assert.equal(line({ pets: ["Rex"], svc: "pet_sitting" }, "fr", { done: true, bookingId: "autre" }), "Garde de Rex · tu es le gardien");
  for (const l of Object.keys(I.CHAT676)) for (const role of ["owner", "sitter", "walker"]) { const s = line({ pets: ["Rex"], svc: "pet_sitting", role }, l); assert.ok(s.includes("Rex") && !/[{}]|c676_/.test(s), l + s); }
});
ok("demande masquée ou close : aucun bouton pour CETTE candidature, les autres gardent le leur", () => {
  const c = P.parseContext676({ context: { applicationId: "ap", requestOffline676: true, state: "application_waiting_owner", nextAction: "choose" } });
  assert.equal(P.offlineChoice676(c, "ap"), true); assert.equal(P.offlineChoice676(c, "autre"), false); assert.equal(P.offlineChoice676(c, ""), false); assert.equal(P.offlineChoice676(null, "ap"), false);
  const h = (o) => P.parseContext676({ context: { state: "application_waiting_owner", viewerSide: "owner", applicationId: "ap", nextAction: null, ...o } }).offline;
  assert.equal(h({}), true, "masquée : aucune action au propriétaire"); assert.equal(h({ nextAction: "choose" }), false); assert.equal(h({ state: "offer_waiting_provider" }), false, "au gardien de répondre : normal"); assert.equal(h({ viewerSide: "provider" }), false);
  assert.equal(P.parseContext676({ context: { applicationId: "ap", state: "application_waiting_owner", viewerSide: "owner" } }).offline, false, "champ absent : rien ne change"); assert.equal(P.parseContext676({}), null); assert.equal(P.parseContext676({ context: { serviceDone676: true } }).done, true);
});
// 677 — « Garde » a un seul mot par langue (svc677_care) : le portugais et le japonais du chat s'alignent dessus (l'app les recouvre dans mots677_i18n.dart).
const neuf677 = (l, k) => ({ pt: { c676_care: "Guarda de {pet}", c676_care0: "Guarda" }, ja: { c676_care: "{pet}のお世話", c676_care0: "お世話" } })[l]?.[k];
ok("textes : 9 langues, mêmes clés, mot pour mot ceux de l'app", () => {
  for (const M of [I.CHAT676, E.TEAM676]) { const k = Object.keys(M.fr); assert.deepEqual(Object.keys(M).sort(), ["de", "en", "es", "fr", "it", "ja", "ko", "pl", "pt"]); for (const l of Object.keys(M)) { assert.deepEqual(Object.keys(M[l]), k, l); for (const v of Object.values(M[l])) assert.ok(v.trim() && !/wallet|séquestre/i.test(v)); } }
  const dir = path.join(process.env.FRONT676 || path.join(here, "../../frontend"), "lib/localization/v565"); if (!fs.existsSync(dir)) return;
  for (const [M, file] of [[I.CHAT676, "chat676_i18n.dart"], [E.TEAM676, "equipe676_i18n.dart"]]) {
    const f = path.join(dir, file); if (!fs.existsSync(f)) { console.log("      (" + file + " absent de cet arbre : comparaison non faite)"); continue; }
    const dart = fs.readFileSync(f, "utf8").replace(/\\'/g, "'").replace(/\\"/g, '"');
    for (const l of Object.keys(M)) for (const [k, v] of Object.entries(M[l])) if (dart.includes(`'${k}'`)) assert.ok(dart.includes(v) || neuf677(l, k) === v, `${file} ${l} ${k}`);
  }
});

// ── la conversation « HoPetSit » ──
const team = { canWrite: true, hasMessages: false, unread: 0, lastFrom: "", lastText: "", lastAt: "", messages: [] };
const msg = (id, from, at, text = "x") => ({ id, from, text, createdAt: at });
ok("éteinte : RIEN ; sinon la ligne, l'entrée discrète, ou rien", () => { assert.equal(T.teamEntry676(null), "none"); assert.equal(T.teamEntry676({ hasMessages: false, canWrite: false }), "none"); assert.equal(T.teamEntry676({ hasMessages: false, canWrite: true }), "start"); assert.equal(T.teamEntry676({ hasMessages: true, canWrite: false }), "row"); });
ok("un message reçu deux fois ne compte qu'une fois, l'ordre est gardé, l'aperçu suit le dernier", () => {
  let t = T.addTeam676(team, msg("2", "team", "2027-01-01T10:00:00Z", "deux\nlignes"), { unread: 1, canWrite: true }); t = T.addTeam676(t, msg("2", "team", "2027-01-01T10:00:00Z", "deux\nlignes"), { unread: 1 }); t = T.addTeam676(t, msg("1", "user", "2027-01-01T09:00:00Z", "un"));
  assert.deepEqual(t.messages.map((m) => m.id), ["1", "2"]); assert.equal(t.unread, 1); assert.equal(t.lastText, "deux lignes"); assert.equal(t.lastFrom, "team"); assert.equal(t.hasMessages, true);
});
ok("refus : la bonne phrase ; clé d'envoi au bon format", () => { assert.equal(T.teamErrKey676("TEAM_CHAT_LIMIT"), "team676_limit"); assert.equal(T.teamErrKey676("TEAM_CHAT_TOO_LONG"), "team676_too_long"); assert.equal(T.teamErrKey676("TEAM_CHAT_OFF"), ""); assert.equal(T.teamErrKey676("TEAM_CHAT_KEY"), "team676_error"); assert.equal(T.teamErrKey676(""), "team676_error"); for (let i = 0; i < 50; i++) assert.match(T.teamKey676(), /^[\w-]{8,80}$/); });
ok("notification : la conversation de l'équipe avec `teamChat`, la cloche sans ; réglage « messages »", () => {
  for (const r of ["owner", "sitter", "walker"]) { assert.equal(N.notifRoute664({ type: "admin_private_2712", data: { teamChat: "1" } }, r), "/chat?equipe=1"); assert.equal(N.notifRoute664({ type: "admin_private_2712", data: { text: "x" } }, r), null); }
  assert.equal(N.notifCategory664("admin_private_2712"), "messages");
});

const S = await load("src/lib/session676.ts");
ok("accès coupé : seulement 401 SESSION_REVOKED ; l'espace membre mène à la connexion et revient, le reste ne bouge pas", () => {
  assert.equal(S.isRevoked676(401, { code: "SESSION_REVOKED" }), true); for (const [s, d] of [[401, { code: "X" }], [401, null], [401, "SESSION_REVOKED"], [403, { code: "SESSION_REVOKED" }], [0, null]]) assert.equal(S.isRevoked676(s, d), false);
  assert.equal(S.revokedHref676("/chat", "?c=1"), "/login?redirect=%2Fchat%3Fc%3D1&acces=coupe"); for (const p of ["/dashboard", "/friends/live", "/family", "/boutique", "/pawpoints", "/posts", "/posts/create", "/book/sitter/1", "/map"]) assert.ok(S.revokedHref676(p, ""), p);
  for (const p of ["/", "/login", "/garde-animaux/paris", "/application/1", "/posts/merci", "/posts/confirmer", "/pawmap", "/pay-later", "/forgot-password"]) assert.equal(S.revokedHref676(p, ""), null, p);
});

ok("coréen : plus aucune particule laissée au choix ; japonais : « 応募者 »", () => {
  const dir = path.join(here, "../src/lib/i18n"); for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".ts"))) { const s = fs.readFileSync(path.join(dir, f), "utf8"); assert.ok(!/을\(를\)|이\(가\)|은\(는\)|와\(과\)|\(으\)로|候補者/.test(s), f); }
});

// ── branchement ──
const api = read("src/lib/api.ts"), chat = read("src/app/(site)/chat/page.tsx"), tc = read("src/components/TeamChat676.tsx");
ok("la vue par personne est TOUJOURS demandée (liste, messages, contexte, écrire, photo, lu, aide, supprimer, prise)", () => {
  assert.match(api, /PAR676 = "\?par=personne"/);
  for (const s of ["/conversations/list${PAR676}", "/messages${PAR676}", "/context0812${PAR676}", "/messages/attachments${PAR676}", "/read${PAR676}", "/help669${PAR676}", "/conversations/${conversationId}${PAR676}"]) assert.ok(api.includes(s), s);
  assert.equal((api.match(/\/messages\$\{PAR676\}/g) || []).length, 2); assert.ok(!/conversations\/\$\{conversationId\}\/messages`/.test(api));
  assert.match(chat, /conversation:join", payload/); assert.match(chat, /conversation:leave", \{ conversationId: payload\.conversationId, par: "personne" \}/);
});
ok("la page ne compare plus un identifiant de conversation à la main, et une réponse en retard n'écrit pas ailleurs", () => {
  assert.ok(!/c\.id === (activeId|msg\.conversationId|cid|conversationId)/.test(chat)); assert.ok(!/senderId === user\?\.id/.test(chat)); assert.match(chat, /activeRef\.current !== id\) return false/);
});
ok("les hooks de la page et du fil de l'équipe sont avant tout retour anticipé", () => {
  const body = chat.slice(chat.indexOf("export default function ChatPage")), first = body.indexOf("  if (loading) {"); assert.ok(first > 0); assert.ok(!/\buse(State|Effect|Ref|Memo|Callback|LayoutEffect|TeamChat676|SocketEvent)\b/.test(body.slice(first)));
});
ok("fil de l'équipe : texte simple, ni lien, ni photo, ni suppression", () => { assert.ok(!/dangerouslySetInnerHTML|<a |deleteConversation|type="file"|Face667/.test(tc)); assert.match(tc, /<Logo size=\{44\}/); });
console.log(`\n${n} contrôles, tous verts.`);
