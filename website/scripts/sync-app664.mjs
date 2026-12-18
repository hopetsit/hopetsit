// 664 (LEO, 13/12/2026 — règle de Daniel « le site et l'app font la même chose ») — MÊMES MOTS QUE L'APP pour
// « Réservations » (statuts, prochaine étape, code de remise) et pour les sons des notifications.
//   node scripts/sync-app664.mjs          → réécrit src/lib/i18n/app664.ts
//   node scripts/sync-app664.mjs --check  → sortie 1 si le fichier du site n'est plus à jour avec l'app
// Les textes sont écrits UNE fois, dans l'app (frontend/lib/localization/v565/…). On ne retouche jamais app664.ts à la
// main : on corrige l'app puis on relance. Les mots propres au site sont dans src/lib/i18n/hub664.ts.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const APP = join(here, "..", "..", "frontend", "lib", "localization", "v565");
const OUT = join(here, "..", "src", "lib", "i18n", "app664.ts");
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
const bh = (...k) => k.map((x) => `bh0812_${x}`);
// Ordre = celui de l'app (v565_i18n.dart) : rdv661 corrige quelques clés de bookinghub0812.
const FILES = {
  "bookinghub0812_i18n.dart": bh(
    "pinned", "pet_fallback",
    "o_request", "o_pay_failed", "o_handover", "o_pickup_confirm", "o_in_progress", "o_return_confirm", "o_rejected",
    "disputed", "done", "cancelled", "refund_pending", "refunded", "expired",
    "p_request", "p_to_pay", "p_pay_failed", "p_handover", "p_in_progress_walk", "p_in_progress_sit", "p_return_wait",
    "p_done", "p_cancelled", "p_rejected",
    "a_pay", "a_retry_pay", "a_see", "a_show_code", "a_enter_code", "a_confirm_return", "a_answer", "a_message",
    "code_title", "code_body",
    "n_o_request", "n_o_to_pay", "n_o_pay_failed", "n_o_confirmed", "n_o_handover", "n_o_pickup_confirm",
    "n_o_in_progress", "n_o_return", "n_o_disputed", "n_o_done", "n_o_closed", "n_o_refunded", "n_o_refund_pending",
    "n_p_request", "n_p_to_pay", "n_p_confirmed", "n_p_handover", "n_p_in_progress", "n_p_return", "n_p_disputed",
    "n_p_done", "n_p_closed",
  ),
  "profile_i18n.dart": [
    "notif_prefs_listen", "notif_prefs_load_error", "notif_prefs_save_error",
    "notif_sound_default", "notif_sound_frog", "notif_sound_bark", "notif_sound_meow", "notif_sound_tweet",
    "notif_sound_vibrate", "notif_sound_silent",
  ],
  // 664 — les mots de PAM (Réservations) et de BOB (zone, sons), lus tels quels.
  "resa664_i18n.dart": [
    "tab_meetings", "tab_requests", "tab_history", "all_day", "st_to_pay", "st_price_ok", "st_confirmed", "st_past",
    "wait_pay", "wait_pay_again", "past_sub", "past_next", "total", "total_paid", "paid_total", "net", "paid_net",
    "a_pay", "a_answer_request", "a_choose", "action_one", "action_many",
    "sec_upcoming", "sec_you", "sec_other",
    "empty_meetings_t", "empty_meetings_s", "empty_requests_t", "empty_requests_o", "empty_requests_p", "empty_history_t", "empty_history_s",
    "see_requests", "money",
  ].map((k) => `resa664_${k}`).concat("suivi661_answer_cta"),
  "bob664_i18n.dart": ["zone664_choose_city", "zone664_where_title", "zone664_where_body", "zone664_none_title", "zone664_change"],
  "rdv661_i18n.dart": [
    "rdv661_in_the_day", "rdv661_code_today", "rdv661_code_tomorrow", "rdv661_code_weekday", "rdv661_code_date",
    "rdv661_code_day_tomorrow", "rdv661_code_day_weekday", "rdv661_code_day_date", "rdv661_code_wrong",
    "rdv661_attempts_left", "rdv661_code_locked", "rdv661_follow_live", "rdv661_p_returned", "rdv661_validate",
    "bh0812_n_p_in_progress", "bh0812_n_p_confirmed", "e0812_too_early",
  ],
};
const all = Object.fromEntries(LANGS.map((l) => [l, {}]));
for (const [f, keys] of Object.entries(FILES)) {
  const p = join(APP, f);
  if (!existsSync(p)) { console.error(`absent : ${p}`); process.exit(2); }
  let lang = "";
  for (const line of readFileSync(p, "utf8").split("\n")) {
    const L = /^\s*'([a-z]{2})':\s*(?:const\s*)?(?:<String,\s*String>)?\{/.exec(line);
    if (L) { lang = L[1]; continue; }
    const K = /^\s*'([a-z0-9_]+)':\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'),?\s*(?:\/\/.*)?$/.exec(line);
    if (K && lang && all[lang] && keys.includes(K[1])) {
      all[lang][K[1]] = (K[2] ?? K[3]).replace(/\\(["\\n$'])/g, (_, c) => (c === "n" ? "\n" : c));
    }
  }
}
// 667 — l'anglais du site est AMÉRICAIN (Daniel, 17/12) : « canceled », « color »… Même orthographe à l'écriture et au contrôle.
const US_667 = [[/\b([Cc])ancelled\b/g, "$1anceled"], [/\b([Cc])olour/g, "$1olor"], [/\b([Ff])avourite/g, "$1avorite"], [/\b([Nn])eighbour/g, "$1eighbor"], [/\bmetres\b/g, "meters"], [/\b([Cc])entre\b/g, "$1enter"], [/\b([Cc])ustomise/g, "$1ustomize"]];
for (const k of Object.keys(all.en)) all.en[k] = US_667.reduce((s, [r, b]) => s.replace(r, b), all.en[k]);
const keys = [...new Set(Object.values(FILES).flat())];
const vars = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(",");
const gone = LANGS.flatMap((l) => keys.filter((k) => !all[l][k]).map((k) => `${l}.${k}`));
if (gone.length) { console.error(`clés absentes de l'app : ${gone.join(", ")}`); process.exit(2); }
for (const l of LANGS) for (const k of keys) {
  if (vars(all[l][k]) !== vars(all.fr[k])) console.warn(`variables différentes (à voir dans l'app) : ${l}.${k}`);
}
const body = LANGS.map((l) => `  ${l}: {\n${keys.map((k) => `    ${k}: ${JSON.stringify(all[l][k])},`).join("\n")}\n  },`).join("\n");
const out = `// FICHIER GÉNÉRÉ — ne pas modifier à la main : \`node scripts/sync-app664.mjs\`.
// 664 (LEO, 13/12/2026) — textes de « Réservations » et des sons, recopiés de l'app mot pour mot :
// ${Object.keys(FILES).join(", ")}. ${keys.length} clés × ${LANGS.length} langues.
import type { Lang } from "./langs";

export const APP_664: Record<Lang, Record<string, string>> = {
${body}
};
`;
if (process.argv.includes("--check")) {
  if ((existsSync(OUT) ? readFileSync(OUT, "utf8") : "") !== out) { console.error("app664.ts n'est plus à jour avec l'app : relance `node scripts/sync-app664.mjs`."); process.exit(1); }
  console.log(`app664.ts à jour : ${keys.length} clés × ${LANGS.length} langues.`);
} else { writeFileSync(OUT, out); console.log(`écrit ${OUT} : ${keys.length} clés × ${LANGS.length} langues.`); }
