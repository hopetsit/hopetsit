// 27/12/2026 (LEO pour SAM, ordre écrit de Daniel : « Oui, sur le site ») — le dernier message du candidat sur sa carte.
// Textes 9 langues complets et tutoyés, lecture du champ `providerMessage`, date « il y a 2 jours », un seul envoi pour
// la page, bloc monté seulement s'il y a un message, hooks en tête.
//   node scripts/test-candmsg2712.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const load = async (rel, stubs = "") => {
  const src = read(rel).replace(/^import .*$/gm, "");
  const js = ts.transpileModule(stubs + src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const i18n = await load("src/lib/i18n/candMsg2712.ts");
const calls = `globalThis.__calls = []; const locale667 = (l) => ({ fr: "fr-FR", en: "en-US", es: "es-ES", de: "de-DE", it: "it-IT", pt: "pt-PT", ko: "ko-KR", ja: "ja-JP", pl: "pl-PL" }[l] || "fr-FR");
const startProviderConversation = async (role, id) => { globalThis.__calls.push(["start", role, id]); return globalThis.__startReturns ?? "conv-nouvelle"; };
const sendMessage = async (conv, body) => { globalThis.__calls.push(["send", conv, body]); if (globalThis.__sendFails) throw new Error("panne"); return { id: "m1" }; };\n`;
const lib = await load("src/lib/candMsg2712.ts", calls);
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log("OK    " + name); };

await ok("9 langues, mêmes clés que le français, aucun texte vide", () => {
  const keys = Object.keys(i18n.CAND_MSG_2712.fr).sort();
  assert.deepEqual(keys, ["error", "head", "label", "less", "more", "placeholder", "reply", "send", "sent", "unread"]);
  assert.deepEqual(Object.keys(i18n.CAND_MSG_2712).sort(), [...LANGS].sort());
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(i18n.CAND_MSG_2712[l]).sort(), keys, l);
    for (const k of keys) assert.ok(i18n.CAND_MSG_2712[l][k].trim().length > 0, `${l}.${k}`);
  }
});
await ok("{name} jamais traduit, remplacé par cm2712 ; aucun texte ne reste avec une accolade", () => {
  for (const l of LANGS) {
    for (const k of ["head", "label"]) assert.ok(i18n.CAND_MSG_2712[l][k].includes("{name}"), `${l}.${k}`);
    for (const k of Object.keys(i18n.CAND_MSG_2712[l])) {
      const s = i18n.cm2712(l, k, { name: "Inès" });
      assert.equal(/[{}]/.test(s), false, `${l}.${k} : ${s}`);
      assert.equal((i18n.CAND_MSG_2712[l][k].match(/\{(\w+)\}/g) || []).every((v) => v === "{name}"), true, `${l}.${k}`);
    }
    assert.ok(i18n.cm2712(l, "head", { name: "Inès" }).includes("Inès"));
  }
  assert.equal(i18n.cm2712("xx", "unread"), "Pas encore lu"); // langue inconnue → français
});
await ok("mots de Daniel : « Répondre », « Lire la suite », « Pas encore lu » ; tutoiement, jamais « séquestre » ni « wallet »", () => {
  const fr = i18n.CAND_MSG_2712.fr;
  assert.equal(fr.reply, "Répondre à {name}");
  assert.equal(fr.more, "Lire la suite");
  assert.equal(fr.unread, "Pas encore lu");
  const all = (l) => Object.values(i18n.CAND_MSG_2712[l]).join(" | ");
  assert.equal(/\b(vous|votre|vos|veuillez)\b/i.test(all("fr")), false);
  assert.equal(/\b(usted|su respuesta|le ha escrito)\b/i.test(all("es")), false);
  assert.equal(/\b(Sie|Ihnen|Ihre)\b/.test(all("de")), false);
  assert.equal(/\b(Lei|La sua|Le ha)\b/.test(all("it")), false);
  for (const l of LANGS) assert.equal(/s[ée]questre|escrow|wallet/i.test(all(l)), false, l);
  // Court sur un téléphone : le repère tient dans une pastille, le bouton sur une ligne.
  for (const l of LANGS) { assert.ok(i18n.CAND_MSG_2712[l].unread.length <= 24, `${l}.unread`); assert.ok(i18n.cm2712(l, "reply", { name: "Maximilien" }).length <= 30, `${l}.reply`); }
});
await ok("lecture du champ : complet → rendu ; absent, vide ou sans fil → null (la carte ne change pas)", () => {
  const m = { text: "  Bonjour !  ", at: "2026-12-25T10:00:00.000Z", unread: true, conversationId: "c1" };
  assert.deepEqual(lib.providerMessageOf2712({ providerMessage: m }), { text: "Bonjour !", at: "2026-12-25T10:00:00.000Z", unread: true, conversationId: "c1" });
  assert.deepEqual(lib.providerMessageOf2712({ providerMessage: { ...m, unread: "oui", more: true } }), { text: "Bonjour !", at: m.at, unread: false, conversationId: "c1", more: true });
  for (const bad of [null, undefined, {}, { providerMessage: null }, { providerMessage: "x" }, { providerMessage: { ...m, text: "   " } }, { providerMessage: { ...m, text: 12 } }, { providerMessage: { ...m, conversationId: "" } }, { providerMessage: { text: "a" } }])
    assert.equal(lib.providerMessageOf2712(bad), null, JSON.stringify(bad));
});
await ok("« il y a 2 jours » dans les 9 langues, jamais vide pour une vraie date, vide sans date", () => {
  const now = Date.parse("2026-12-27T12:00:00.000Z");
  const ago = (ms, l) => lib.ago2712(new Date(now - ms).toISOString(), l, now);
  const H = 36e5; const D = 24 * H;
  assert.equal(ago(3 * D, "fr"), "il y a 3 jours");
  assert.equal(ago(2 * D, "en"), "2 days ago");
  assert.equal(ago(1 * D, "fr"), "hier");
  assert.equal(ago(5 * H, "fr"), "il y a 5 heures");
  assert.equal(ago(12 * 60000, "fr"), "il y a 12 minutes");
  assert.equal(ago(10 * 1000, "fr"), "à l'instant");
  assert.equal(ago(10 * 1000, "en"), "just now");
  assert.equal(new Set(LANGS.map((l) => ago(0, l))).size, 9); // une formule par langue
  assert.equal(ago(15 * D, "fr"), "il y a 2 semaines");
  assert.equal(ago(70 * D, "fr"), "il y a 2 mois");
  assert.equal(ago(-5 * H, "fr"), "à l'instant"); // horloge du visiteur en retard : jamais « dans 5 heures »
  for (const l of LANGS) for (const ms of [0, 30 * 60000, 5 * H, 2 * D, 20 * D, 100 * D, 500 * D]) assert.ok(ago(ms, l).length > 0, `${l} ${ms}`);
  assert.equal(lib.ago2712("", "fr", now), "");
  assert.equal(lib.ago2712("pas une date", "fr", now), "");
});
await ok("un seul envoi : fil connu → message seul ; fil inconnu → conversation créée ou retrouvée puis message", async () => {
  globalThis.__calls.length = 0;
  assert.equal(await lib.sendToProvider2712({ role: "sitter", providerId: "p1", text: "  Oui, demain 18 h  ", conversationId: "c-du-message" }), "c-du-message");
  assert.deepEqual(globalThis.__calls, [["send", "c-du-message", "Oui, demain 18 h"]]);
  globalThis.__calls.length = 0;
  assert.equal(await lib.sendToProvider2712({ role: "walker", providerId: "p2", text: "Bonjour" }), "conv-nouvelle");
  assert.deepEqual(globalThis.__calls, [["start", "walker", "p2"], ["send", "conv-nouvelle", "Bonjour"]]);
  globalThis.__calls.length = 0;
  await assert.rejects(lib.sendToProvider2712({ role: "sitter", providerId: "p1", text: "   ", conversationId: "c" }));
  assert.deepEqual(globalThis.__calls, []); // message vide : rien ne part
  globalThis.__startReturns = "";
  await assert.rejects(lib.sendToProvider2712({ role: "sitter", providerId: "p1", text: "Bonjour" }));
  assert.deepEqual(globalThis.__calls, [["start", "sitter", "p1"]]); // pas de conversation : aucun message envoyé dans le vide
  globalThis.__startReturns = undefined; globalThis.__sendFails = true; globalThis.__calls.length = 0;
  await assert.rejects(lib.sendToProvider2712({ role: "sitter", providerId: "p1", text: "Bonjour", conversationId: "c" })); // l'échec remonte : la page le dit
  globalThis.__sendFails = false;
});
await ok("les deux pages des candidats : bloc monté seulement s'il y a un message, et envoi par sendToProvider2712", () => {
  for (const f of ["src/components/OwnerCandidatesPay3110.tsx", "src/components/PostCandidates1610.tsx"]) {
    const s = read(f);
    assert.ok(/return pm \? <CandMessage2712 message=\{pm\}/.test(s), `${f} : le bloc dépend du message`);
    assert.ok(s.includes("sendToProvider2712("), f);
    assert.equal((s.match(/<CandMessage2712 /g) || []).length, 1, f);
  }
  const page = read("src/components/OwnerCandidatesPay3110.tsx");
  // « Lui parler » et « Répondre » : le même envoi ; plus aucun envoi de message écrit à la main dans la page.
  assert.equal(/sendChatMessage|sendMessage\(/.test(page), false);
  assert.equal((page.match(/sendToProvider2712\(/g) || []).length, 2);
  // Le bloc est AVANT la fiche dépliable : visible même quand la ligne du candidat est repliée.
  assert.ok(page.indexOf("<CandMessage2712 ") < page.indexOf('data-cand-body-0512=""'));
  assert.ok(page.indexOf("<CandMessage2712 ") > page.indexOf('data-cand-head-0512=""'));
});
await ok("composant : tous les hooks avant le premier retour, pas de gris, pas de lien qui quitte la page pour répondre", () => {
  const s = read("src/components/CandMessage2712.tsx");
  const body = s.slice(s.indexOf("export function CandMessage2712"));
  const firstReturn = body.search(/\n {2}return \(/);
  const lastHook = Math.max(...[...body.matchAll(/\buse(State|Effect|Ref|T)\(/g)].map((m) => m.index));
  assert.ok(lastHook > 0 && lastHook < firstReturn, "un hook après le retour planterait la page en production");
  assert.equal(/\n {2}if \([^)]*\) return\b/.test(body.slice(0, lastHook)), false, "aucun retour anticipé avant les hooks");
  assert.equal(/\b(?:bg|text|border|ring)-(?:gray|slate|zinc|neutral|stone)-\d/.test(s), false);
  assert.ok(s.includes("data-cand-msg-2712-reply") && s.includes("data-cand-msg-2712-input") && s.includes("line-clamp-3"));
  // « Répondre » est un bouton (zone sur place), jamais un lien vers /chat.
  assert.ok(/<button type="button"[^>]*\n?[^>]*onClick=\{openReply\} data-cand-msg-2712-reply=""/.test(s));
});
console.log(`\n${n} contrôles verts — test-candmsg2712`);
