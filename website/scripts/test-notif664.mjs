// 664 (LEO, 13/12/2026) — où mène chaque notification sur le site, sa catégorie, et la zone de recherche.
//   node scripts/test-notif664.mjs
// Charge les VRAIS fichiers du site ; la liste des types et les catégories viennent du serveur (locales/fr, notificationSender).
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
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
const R = await import(join(here, "..", "src", "lib", "notifRoute664.ts"));
const Z = await import(join(here, "..", "src", "lib", "zone664.ts"));
let n = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const ok = (c, m) => { assert.ok(c, m); n++; };
const back = join(here, "..", "..", "backend", "src");
const types = Object.keys(JSON.parse(readFileSync(join(back, "locales", "fr", "notifications.json"), "utf8")));

// 1. Chaque type du serveur ouvre une page QUI EXISTE sur le site, pour les 3 profils, avec ou sans identifiants.
const page = (href) => { const p = href.split(/[?#]/)[0].split("/").filter(Boolean); const base = join(here, "..", "src", "app", "(site)"); return existsSync(join(base, p[0], "page.tsx")) && p.length === 1 || (p.length === 2 && (existsSync(join(base, p[0], "[id]", "page.tsx")) || existsSync(join(base, p[0], "[bookingId]", "page.tsx")) || existsSync(join(base, p[0], p[1], "page.tsx")))); };
for (const type of [...types, "post_published_617"]) for (const role of ["owner", "sitter", "walker"]) for (const data of [{}, { bookingId: "b1" }, { applicationId: "a1", postId: "p1" }, { conversationId: "c1" }]) {
  const to = R.notifRoute664({ type, data }, role);
  if (type === "push_generic_663" && !to) continue;
  if (type === "admin_private_2712" && !to) continue; // ancien message privé : il se lit dans la cloche ; avec `teamChat`, test-conv676
  ok(to && page(to), `${type} (${role}) → ${to}`);
}
// 2. Le bon dossier.
eq(R.notifRoute664({ type: "application_new_617", data: { applicationId: "a1", postId: "p1" } }, "owner"), "/application/a1", "nouveau candidat : la candidature");
eq(R.notifRoute664({ type: "application_accepted", data: { applicationId: "a1", bookingId: "b1" } }, "sitter"), "/bookings?id=b1", "candidature acceptée : la réservation");
eq(R.notifRoute664({ type: "application_new", data: { applicationId: "a1" } }, "walker"), "/bookings?id=a1", "offre de prix reçue : ma candidature");
eq(R.notifRoute664({ type: "handover_returned", data: { bookingId: "b1" } }, "owner"), "/bookings?id=b1", "retour à confirmer");
eq(R.notifRoute664({ type: "NEW_MESSAGE", data: { conversationId: "c1", bookingId: "b1" } }, "owner"), "/chat?c=c1", "message : la conversation");
eq(R.notifRoute664({ type: "new_request_nearby", data: { postId: "p1" } }, "sitter"), "/posts?open=p1", "demande près de moi : ouverte");
eq(R.notifRoute664({ type: "wallet_credited", data: {} }, "sitter"), "/invoices", "argent : paiements et factures");
// 3. Catégories : même résultat que la table du serveur (lue dans son code, sans le charger).
const src = readFileSync(join(back, "services", "notificationSender.js"), "utf8");
const exact = new Function(`${/const EXACT_CATEGORY = \{[\s\S]*?\n\};/.exec(src)[0]} return EXACT_CATEGORY;`)();
const prefix = new Function(`${/const PREFIX_CATEGORY = \[[\s\S]*?\n\];/.exec(src)[0]} return PREFIX_CATEGORY;`)();
for (const t of types) { const want = exact[t] || (prefix.find(([p]) => t.startsWith(p)) || [])[1] || (Object.entries(exact).find(([k]) => k.toLowerCase() === t.toLowerCase()) || [])[1] || (prefix.find(([p]) => t.toLowerCase().startsWith(p.toLowerCase())) || [])[1] || "bookings"; eq(R.notifCategory664(t), want, `catégorie ${t}`); }
eq(R.cleanNotifText664("🎉  Tu es Top Petsitter ! 🏆"), "Tu es Top Petsitter !", "titre sans emoji");
ok(R.notifSubject664({ type: "booking_paid_owner", data: { bookingId: "b1" } }) === R.notifSubject664({ type: "BOOKING_PAID_CHAT_UNLOCKED", data: { bookingId: "b1" } }), "même dossier = une bannière");
// 4. Zone : ordre du point de départ, jamais Paris par défaut, réponses périmées.
const z = (source, lat) => ({ lat, lng: 1, label: source, source });
eq(Z.pickZone664({ picked: z("picked", 1), phone: z("phone", 2), lastPicked: z("lastPicked", 3), profile: z("profile", 4) }).source, "picked", "ville choisie d'abord");
eq(Z.pickZone664({ phone: z("phone", 2), lastPicked: z("lastPicked", 3) }).source, "phone", "puis la position");
eq(Z.pickZone664({ lastPicked: z("lastPicked", 3), profile: z("profile", 4) }).source, "lastPicked", "puis la dernière ville");
eq(Z.pickZone664({ profile: { lat: 0, lng: 0, label: "", source: "profile" } }), null, "(0, 0) n'est pas un lieu : on demande la ville");
eq(Z.pickZone664({}), null, "rien de connu : pas de repli");
eq(Z.zoneOfProfile664({ city: "Alhama de Murcia", location: { coordinates: [-1.4256, 37.8516] } }), { lat: 37.8516, lng: -1.4256, label: "Alhama de Murcia", source: "profile" }, "ville du profil");
{ const g = new Z.RequestGuard664(); const a = g.start(), b = g.start(); eq([g.isCurrent(a), g.isCurrent(b)], [false, true], "réponse de l'ancienne zone ignorée"); g.invalidate(); eq(g.isCurrent(b), false, "changement de profil : tout est périmé"); }
console.log(`test-notif664 : ${n} contrôles verts (${types.length} types de notification du serveur).`);
