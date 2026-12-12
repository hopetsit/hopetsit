// 663 (LEO, 12/12/2026 — lot ACCUEIL repris sur le site) — carte « N gardiens t'ont écrit » :
//   node scripts/test-unread663.mjs
// Charge les VRAIS fichiers du site (src/lib/homeUnread663.ts, src/lib/i18n/app663.ts, src/lib/i18n/dash3110.ts).
// Les cas et les chaînes attendues sont ceux des tests de l'app (frontend/test/accueil663_test.dart), mot pour mot.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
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
const U = await import(join(here, "..", "src", "lib", "homeUnread663.ts"));
const { w663 } = await import(join(here, "..", "src", "lib", "slot663.ts"));
const { dz } = await import(join(here, "..", "src", "lib", "i18n", "dash3110.ts"));
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
let n = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const ok = (c, m) => { assert.ok(c, m); n++; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const text = (list, lang = "fr") => U.unreadCardText663(list, { tr: (k, v) => w663(lang, k, v), roleWord: (r) => cap(dz(lang, `role_${r}`)) });
const w = (id, role, name, extra = {}) => ({ conversationId: `c${id}`, otherId: id, otherRole: role, mySide: role === "owner" ? "provider" : "owner", name, avatar: "", unread: 1, lastAt: null, ...extra });

// ── 1. Les textes (cas des tests de l'app) ──
eq(text([]), { title: "", sub: "", cta: "" }, "personne : rien");
eq(text([w("1", "sitter", "Paul D.", { unread: 2 })]), { title: "Paul t'a écrit", sub: "Gardien · 2 messages non lus", cta: "Lire le message" }, "1 gardien : prénom, rôle, nombre de messages");
eq(text([w("1", "walker", "")]), { title: "Un promeneur t'a écrit", sub: "Promeneur · 1 message non lu", cta: "Lire le message" }, "1 promeneur sans nom connu");
eq(text([w("1", "sitter", "")]).title, "Un gardien t'a écrit", "1 gardien sans nom connu");
eq(text([w("1", "sitter", "Paul D."), w("2", "sitter", "Nina R.")]), { title: "2 gardiens t'ont écrit", sub: "Paul, Nina", cta: "Lire les messages" }, "2 gardiens");
eq(text([w("1", "walker", "Léa M."), w("2", "walker", "Tom B.")]).title, "2 promeneurs t'ont écrit", "2 promeneurs");
eq(text([w("1", "sitter", "Paul D."), w("2", "walker", "Léa M."), w("3", "sitter", "Nina")]).title, "3 gardiens et promeneurs t'ont écrit", "mélangés");
eq(text([w("1", "sitter", "Paul D."), w("2", "walker", "Léa M."), w("3", "sitter", "Nina"), w("4", "sitter", "Marc")]).sub, "Paul, Léa, Nina…", "4 personnes : 3 prénoms puis « … »");
eq(text([w("1", "owner", "Camille F.", { unread: 3 })]), { title: "Camille t'a écrit", sub: "Propriétaire · 3 messages non lus", cta: "Lire le message" }, "côté prestataire : 1 propriétaire");
eq(text([w("1", "owner", "Camille F."), w("2", "owner", "Hugo L.")]).title, "2 propriétaires t'ont écrit", "côté prestataire : 2 propriétaires");

// ── 2. Chaque tableau de bord ne compte que son côté ──
{
  const all = [w("1", "sitter", "Paul D."), w("2", "owner", "Camille F."), w("3", "owner", "Hugo L.")];
  eq(U.unreadFor663(all, "owner").map((x) => x.otherId), ["1"], "propriétaire : les gardiens et promeneurs qui m'ont écrit");
  eq(U.unreadFor663(all, "walker").map((x) => x.otherId), ["2", "3"], "promeneur : les propriétaires qui m'ont écrit");
  eq(text(U.unreadFor663(all, "sitter")).title, "2 propriétaires t'ont écrit", "gardien : 2 propriétaires");
  eq(U.unreadFor663([], "owner"), [], "rien à lire : liste vide (la carte disparaît)");
}

// ── 3. Réponse du serveur ──
{
  const list = U.parseUnreadWriters663({ on: true, items: [
    { conversationId: "c1", otherId: "o1", otherRole: "walker", mySide: "owner", name: "Léa M.", unread: 3, avatar: "https://exemple.test/lea.jpg", lastAt: "2026-12-12T14:00:00.000Z" },
    { conversationId: "", otherRole: "walker", mySide: "owner" },
    { conversationId: "c3", otherRole: "admin", mySide: "owner" },
    { conversationId: "c4", otherRole: "sitter", mySide: "ailleurs" },
    "n'importe quoi", null,
    { conversationId: "c5", otherRole: "SITTER", mySide: "OWNER", unread: 0, avatar: "javascript:alert(1)" },
  ] });
  eq(list.map((x) => x.conversationId), ["c1", "c5"], "entrées illisibles ignorées");
  eq([list[0].unread, list[0].avatar, list[0].lastAt], [3, "https://exemple.test/lea.jpg", "2026-12-12T14:00:00.000Z"], "champs lus");
  eq([list[1].unread, list[1].avatar, list[1].otherRole, list[1].mySide], [1, "", "sitter", "owner"], "compteur à 1 au moins, photo non http refusée, casse tolérée");
  eq(U.parseUnreadWriters663({ on: false, items: [{ conversationId: "c1", otherRole: "walker", mySide: "owner" }] }), [], "coupe-circuit HOME_UNREAD_663=off : aucune carte");
  for (const bad of [null, undefined, "", 404, { error: "Not found" }, { items: "x" }, []]) eq(U.parseUnreadWriters663(bad), [], `réponse inattendue (${JSON.stringify(bad)}) : aucune carte, aucune erreur`);
}

// ── 4. Où mène la carte ──
eq(U.unreadHref663([w("1", "sitter", "Paul D.", { conversationId: "abc123" })]), "/chat?c=abc123", "une personne : sa conversation");
eq(U.unreadHref663([w("1", "sitter", "Paul D."), w("2", "walker", "Léa M.")]), "/chat", "plusieurs : la liste des messages");
eq(U.unreadHref663([]), "/chat", "liste vide : la liste des messages");
eq(U.firstName663("  Jean-Baptiste   Durand "), "Jean-Baptiste", "prénom seul");

// ── 5. Les 9 langues ──
for (const l of LANGS) {
  for (const list of [[w("1", "sitter", "Paul D.", { unread: 2 })], [w("1", "walker", "")], [w("1", "sitter", "A"), w("2", "walker", "B")], [w("1", "owner", "A"), w("2", "owner", "B")]]) {
    const t = text(list, l);
    ok(t.title && !t.title.includes("acc663_") && !t.title.includes("{") && !t.sub.includes("role_") && !t.sub.includes("{") && t.cta && !t.cta.includes("acc663_"), `${l} : ${JSON.stringify(t)}`);
  }
  ok(w663(l, "acc663_msg_chip").length > 0 && !w663(l, "acc663_msg_chip").includes("acc663_"), `${l} : pastille`);
}
console.log(`test-unread663 : ${n} contrôles, 0 échec.`);
