// Réservation directe : créneau envoyé, et AUCUN prix calculé par le site (lib/bookingEstimate.ts).
//   node scripts/test-bookingEstimate.mjs
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "be585-"));
writeFileSync(join(dir, "bookingEstimate.ts"), readFileSync(join(here, "..", "src", "lib", "bookingEstimate.ts"), "utf8"));
const E = await import(join(dir, "bookingEstimate.ts"));

let n = 0;
const ok = (name, fn) => { fn(); n += 1; console.log("ok -", name); };
ok("créneau envoyé : fin avant début refusée, garderie = 8 h, visite = sa durée", () => {
  const w = (o) => E.bookingWindow({ role: "sitter", startDate: "2026-10-10", startTime: "10:00", pets: 1, ...o });
  assert.equal(w({ service: "house_sitting", endDate: "2026-10-09" }), null);
  assert.equal(w({ service: "day_care" }).end - w({ service: "day_care" }).start, 8 * 3600000);
  assert.equal(w({ service: "home_visit", durationMinutes: 30 }).end - w({ service: "home_visit" }).start, 30 * 60000);
});
ok("promenade : la durée choisie, exactement", () => {
  for (const m of [30, 60, 120]) { const w = E.bookingWindow({ role: "walker", service: "dog_walking", startDate: "2026-10-10", startTime: "10:00", durationMinutes: m, pets: 1 }); assert.equal(w.end - w.start, m * 60000); }
});
ok("667 : AUCUN calcul de prix ici, ni supplément par animal (POST /pricing/estimate, direct)", () => {
  assert.deepEqual(Object.keys(E).sort(), ["SITTER_SERVICES", "VISIT_DURATIONS", "WALK_DURATIONS", "bookingWindow"]);
  assert.ok(!/Rate|basePrice/.test(readFileSync(join(here, "..", "src", "lib", "bookingEstimate.ts"), "utf8").replace(/^\/\/.*$/gm, "")));
});
console.log(`\n${n} tests OK`);
