// 677 (LEO, 01/01/2027 — ordre écrit de Daniel) — « GARDE » + LE LIEU, « POSTULER », « L'ANIMAL ».  node scripts/test-mots677.mjs
//   1. les valeurs = celles du contrat (build_677/contrat_mots.md, recopiées ici), et celles de l'app quand ses fichiers sont là ;
//   2. les deux rôles × chaque valeur du lieu × « choisi ou non » × 9 langues : jamais « chez moi » lu par un prestataire, jamais un
//      lieu que personne n'a choisi, « Garde en journée » garde son nom ;
//   3. les écrans : réservations, tableau de bord, ligne « Lieu », carte du code ; pages ville inchangées.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { lib, comp, LANGS, SITE, REPO } from "./hooks667.mjs";

const ORDER = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
const T = {
  svc677_care: ["Garde", "Pet sitting", "Cuidado", "Betreuung", "Custodia", "Guarda", "Opieka", "돌봄", "お世話"],
  svc677_at_mine: ["chez moi", "at my home", "en mi casa", "bei mir zu Hause", "a casa mia", "em minha casa", "u mnie w domu", "우리 집", "自宅"],
  svc677_at_sitter: ["chez le gardien", "at the sitter's home", "en casa del cuidador", "beim Tiersitter", "a casa del pet sitter", "em casa do pet sitter", "u opiekuna", "펫시터 집", "シッターの自宅"],
  svc677_at_yours: ["chez toi", "at your home", "en tu casa", "bei dir zu Hause", "a casa tua", "em tua casa", "u ciebie w domu", "내 집", "自宅"],
  svc677_at_owner: ["chez le propriétaire", "at the owner's home", "en casa del dueño", "beim Tierhalter", "a casa del proprietario", "em casa do dono", "u właściciela", "반려인 집", "飼い主の自宅"],
  publish_request_service_pet_sitting: ["Garde multi-jours", "Multi-day sitting", "Cuidado de varios días", "Mehrtägige Betreuung", "Custodia di più giorni", "Guarda de vários dias", "Opieka wielodniowa", "여러 날 돌봄", "数日のお世話"],
  pet_any677: ["l'animal", "the pet", "la mascota", "das Tier", "l'animale", "o animal", "zwierzę", "반려동물", "ペット"],
};
const DAY = ["Garde en journée", "Daytime care", "Cuidado de día", "Tagesbetreuung", "Custodia diurna", "Guarda durante o dia", "Opieka dzienna", "주간 돌봄", "日中のお預かり"];
const APPLY = ["Postuler", "Apply", "Postularme", "Bewerben", "Candidati", "Candidatar-me", "Zgłoś się", "지원하기", "応募する"];
const PHRASES = {
  todo_nearby_sub: ["Postule en 1 clic", "Apply in 1 click", "Postúlate en 1 clic", "Bewirb dich mit 1 Klick", "Candidati in 1 clic", "Candidata-te em 1 clique", "Zgłoś się jednym kliknięciem", "클릭 한 번으로 지원", "ワンクリックで応募"],
  m586_req_no_price: ["Ajoute tes tarifs dans ton profil pour postuler.", "Add your rates to your profile to apply.", "Añade tus tarifas en tu perfil para postularte.", "Füge deine Preise im Profil hinzu, um dich zu bewerben.", "Aggiungi le tue tariffe al profilo per candidarti.", "Adiciona os teus preços ao perfil para te candidatares.", "Dodaj stawki w profilu, aby się zgłosić.", "지원하려면 프로필에 요금을 추가하세요.", "応募するには、プロフィールに料金を追加してください。"],
  m586_req_login: ["Connecte-toi en gardien ou promeneur pour postuler.", "Sign in as a sitter or walker to apply.", "Inicia sesión como cuidador o paseador para postularte.", "Melde dich als Tiersitter oder Gassigeher an, um dich zu bewerben.", "Accedi come pet sitter o dog walker per candidarti.", "Inicia sessão como pet sitter ou passeador para te candidatares.", "Zaloguj się jako opiekun lub wyprowadzacz psów, aby się zgłosić.", "지원하려면 펫시터 또는 산책 도우미로 로그인하세요.", "応募するには、シッターまたはドッグウォーカーとしてログインしてください。"],
};
const CITY = ["Garde à domicile", "House sitting", "Cuidado a domicilio", "Betreuung zu Hause", "Custodia a domicilio", "Cuidado ao domicílio", "Opieka w domu", "펫시팅", "自宅でのお世話"];
const at = (row, l) => row[ORDER.indexOf(l)];

let n = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const ok = (v, m) => { assert.ok(v, m); n++; };
const read = (p) => readFileSync(join(SITE, "src", p), "utf8");
const plain = (s) => s.replace(/\u00a0/g, " ").replace(/\u2060/g, "");

const M = await lib("i18n/mots677.ts"), C = await lib("care677.ts"), P = await lib("pet677.ts"), F7 = await lib("fmt667.ts"), D = await lib("i18n/dates620.ts"), TR = await lib("i18n/translations.ts"), L = await lib("i18n/publish587.ts"), Q = await lib("i18n/demande676.ts");
const H = await lib("hubText664.ts"), B = await lib("i18n/dash668.ts"), K = await lib("i18n/chat676.ts"), DZ = await lib("i18n/dash3110.ts");

// ── 1. les mots ──
for (const [k, row] of Object.entries(T)) for (const l of LANGS) eq(M.MOTS677[l][k], at(row, l), `${l} ${k}`);
for (const l of LANGS) {
  eq(Object.keys(M.MOTS677[l]), Object.keys(M.MOTS677.fr), `clés ${l}`);
  for (const k of ["svc_house_sitting", "svc_pet_sitting", "rates_sitting"]) eq(D.d620(l, k), at(T.svc677_care, l), `${l} ${k}`);
  for (const k of ["posts_svc_house_sitting", "book_svc_house_sitting"]) eq(TR.t[l][k], at(T.svc677_care, l), `${l} ${k}`);
  for (const k of ["map_request_offer", "m586_req_offer"]) eq(TR.t[l][k], at(APPLY, l), `${l} ${k}`);
  for (const k of ["m586_req_no_price", "m586_req_login"]) eq(TR.t[l][k], at(PHRASES[k], l), `${l} ${k}`);
  eq(DZ.dz(l, "todo_nearby_sub"), at(PHRASES.todo_nearby_sub, l), `${l} todo_nearby_sub`);
  eq(K.CHAT676[l].c676_care0, at(T.svc677_care, l), `${l} c676_care0`);
  eq(D.d620(l, "city2410_house_sitting"), at(CITY, l), `${l} page ville : ancien mot`);
}
ok(/d620\(lang, "city2410_house_sitting"\)/.test(read("components/FromRateCity2410.tsx")) && !/svc_house_sitting/.test(read("components/FromRateCity2410.tsx")), "pages ville : leur clé à elles");
// L'app, clé par clé, si ses fichiers sont dans cet arbre.
for (const f of ["mots677_i18n.dart", "pam672_i18n.dart"]) {
  const p = join(REPO, "frontend", "lib", "localization", "v565", f);
  if (!existsSync(p)) { console.log(`      (${f} absent de cet arbre : comparaison avec l'app non faite)`); continue; }
  let lang = "";
  for (const line of readFileSync(p, "utf8").split("\n")) {
    lang = /^\s*'([a-z]{2})':\s*(?:const\s*)?(?:<String,\s*String>)?\{/.exec(line)?.[1] || lang;
    const kv = /^\s*'(\w+)':\s*(["'])(.*)\2,?\s*$/.exec(line);
    if (kv && lang && M.MOTS677[lang]?.[kv[1]] !== undefined) eq(M.MOTS677[lang][kv[1]], kv[3].replace(/\\(['"])/g, "$1"), `app ${f} ${lang} ${kv[1]}`);
  }
}

// ── 2. qui lit quoi ──
const SURE = { at_sitter: "sitter", sitters_home: "sitter" }, IF = { at_owner: "owner", owners_home: "owner" };
for (const l of LANGS) for (const isOwner of [true, false]) for (const loc of ["at_sitter", "sitters_home", "at_owner", "owners_home", "both", "", null, undefined, "pickup", "meeting_point", "AT_SITTER", "nimporte"]) for (const chosen of [true, false, null, undefined]) {
  const house = SURE[String(loc).toLowerCase()] || (chosen === true ? IF[loc] : undefined);
  const want = !house ? "" : at(T[isOwner ? (house === "owner" ? "svc677_at_mine" : "svc677_at_sitter") : house === "owner" ? "svc677_at_owner" : "svc677_at_yours"], l);
  const m = `${l} ${isOwner ? "propriétaire" : "prestataire"} ${loc} choisi=${chosen}`;
  for (const p of [{ location: loc, chosen }, { venue: loc, chosen }]) {
    eq(C.home677(l, p, isOwner), want, m);
    for (const s of ["house_sitting", "pet_sitting"]) eq(plain(C.service677(l, [s], p, isOwner)), [at(T.svc677_care, l), want].filter(Boolean).join(" · "), m);
    eq(plain(C.service677(l, ["day_care"], p, isOwner)), [at(DAY, l), want].filter(Boolean).join(" · "), `${m} journée`);
    for (const s of ["dog_walking", "home_visit"]) eq(C.where677(l, [s], p, isOwner), "", `${m} ${s} : pas de maison`);
  }
  // Le mot du propriétaire ne sort jamais chez un prestataire (en japonais les deux maisons s'écrivent 自宅), et inversement.
  const text = plain(C.service677(l, ["house_sitting"], { location: loc, chosen }, isOwner));
  if (l !== "ja") ok(!text.includes(at(T[isOwner ? "svc677_at_yours" : "svc677_at_mine"], l)), `${m} : « ${text} »`);
}
eq(C.home677("fr", { location: "at_sitter", venue: "owners_home", chosen: true }, true), "chez le gardien", "le lieu de la demande passe avant l'ancien champ");
eq(C.where677("fr", ["house_sitting", "dog_walking"], { location: "at_sitter" }, true), "", "deux services différents : pas de maison");
eq(C.service677("fr", ["inconnu"], null, true), "", "service inconnu : jamais une clé brute"); eq(C.service677("fr", null, null, true), ""); eq(C.names677("fr", ["overnight_stay"]), "Garde");
// D'un seul tenant : aucun endroit où la ligne peut se couper à l'intérieur du lieu.
for (const l of LANGS) for (const k of ["svc677_at_mine", "svc677_at_sitter", "svc677_at_yours", "svc677_at_owner"]) {
  const s = F7.solid677(at(T[k], l)); ok(!/ /.test(s), `${l} ${k}`); eq(plain(s), at(T[k], l));
  if (l === "ja" || l === "ko") ok(!/[\u3040-\u9fff\uac00-\ud7af][\u3040-\u9fff\uac00-\ud7af]/.test(s), `${l} ${k} signes tenus`);
}
// Les tuiles du choix restent des durées, et se distinguent.
for (const l of LANGS) { eq(C.tile677(l, "house_sitting"), at(T.publish_request_service_pet_sitting, l)); eq(C.tile677(l, "day_care"), at(DAY, l)); eq(C.tile677(l, "house_sitting", { [l]: " Serveur " }), "Serveur"); }

// ── 3. la ligne « Lieu » d'une demande ──
const lieu = (l, o, isOwner) => plain(L.locationDisplay(l, { serviceTypes: ["house_sitting"], ...o }, isOwner));
eq(lieu("fr", { serviceLocation: "at_owner", placeChosen667: true }, true), "Chez moi"); eq(lieu("fr", { serviceLocation: "at_owner", placeChosen667: true }, false), "Chez le propriétaire");
eq(lieu("fr", { serviceLocation: "at_sitter" }, true), "Chez le gardien"); eq(lieu("fr", { serviceLocation: "at_sitter" }, false), "Chez toi");
for (const l of LANGS) for (const who of [true, false]) for (const placeChosen667 of [false, null, undefined]) for (const o of [{ serviceLocation: "at_owner" }, { houseSittingVenue: "owners_home" }, { serviceLocation: "pickup", serviceTypes: ["dog_walking"] }]) eq(lieu(l, { ...o, placeChosen667 }, who), "", `${l} lieu par défaut : rien`);
eq(lieu("fr", { serviceTypes: ["home_visit"], serviceLocation: "at_owner" }, false), "Chez le propriétaire", "une visite a toujours lieu chez lui"); eq(lieu("fr", { serviceTypes: ["home_visit"], serviceLocation: "at_owner" }, true), "Chez moi");
ok(lieu("fr", { serviceLocation: "pickup", serviceTypes: ["dog_walking"], placeChosen667: true }, false)); eq(lieu("fr", { serviceLocation: "meeting_point", meetingPoint: "Parc Monceau", serviceTypes: ["dog_walking"] }, false).endsWith("Parc Monceau"), true);

// ── 4. les dossiers ──
const { facts664, action664 } = await comp("Hub664.tsx");
const resa = (o) => ({ kind: "booking", view: "rdv", situation: "confirmed", needsAction: false, apps: [], booking: { id: "b1", status: "paid", serviceType: "pet_sitting", ownerName: "Camille Durand", sitterName: "Paul Roy", pets: [{ id: "p", petName: "Rex", category: "dog" }], ...o } });
const title = (f, l) => plain([B.itemTitle668(l, f.care, f.pet), f.where].filter(Boolean).join(" · "));
for (const [role, loc, service, t] of [["owner", "at_sitter", "Garde · chez le gardien", "Garde de Rex · chez le gardien"], ["owner", "at_owner", "Garde · chez moi", "Garde de Rex · chez moi"], ["sitter", "at_sitter", "Garde · chez toi", "Garde de Rex · chez toi"], ["sitter", "at_owner", "Garde · chez le propriétaire", "Garde de Rex · chez le propriétaire"], ["owner", null, "Garde", "Garde de Rex"], ["sitter", undefined, "Garde", "Garde de Rex"]]) {
  const f = facts664(resa({ serviceLocation: loc }), role, "fr"); eq(plain(f.service), service, `${role} ${loc}`); eq(title(f, "fr"), t);
}
const post = (o) => ({ kind: "post", view: "asks", situation: "waitCandidates", needsAction: false, apps: [], post: { id: "d", serviceTypes: ["house_sitting"], serviceLocation: "at_owner", ...o } });
eq(plain(facts664(post({}), "owner", "fr").service), "Garde"); eq(plain(facts664(post({ placeChosen667: true }), "owner", "fr").service), "Garde · chez moi");
const app = (o) => { const a = { id: "a", postId: "d", status: "pending", serviceType: "pet_sitting", ...o }; return { kind: "app", view: "asks", situation: "appSent", needsAction: false, app: a, apps: [a] }; };
eq(plain(facts664(app({ serviceLocation: "at_sitter" }), "sitter", "fr").service), "Garde · chez toi"); eq(plain(facts664(app({ serviceLocation: "at_owner" }), "sitter", "fr").service), "Garde", "drapeau absent : pas choisi");
ok(/conv\?\.side === "owner"/.test(read("components/Meet667.tsx").match(/const svc = .*/)[0]), "rencontre : rôle du fil");
// Aucun écran ne choisit la maison tout seul, et aucun ne reprend l'ancienne clé.
for (const f of ["components/Hub664.tsx", "components/Meet667.tsx", "components/OwnerCandidatesPay3110.tsx", "components/OwnerRequestsCard.tsx", "components/dash668/Extras668.tsx", "components/dash668/FollowUp668.tsx", "app/(site)/posts/page.tsx", "app/(site)/map/page.tsx"]) ok(!/svc677_at_|svc587_show_at/.test(read(f)), f);

// ── 5. l'animal sans nom ──
const say = (l, k, isOwner, pet = "", name = "Camille") => H.say664(l, k, { name, pet, isOwner });
eq(say("fr", "rdv661_p_returned", false), "J'ai rendu l'animal"); eq(say("fr", "bh0812_p_in_progress_sit", false), "Garde en cours de l'animal"); eq(say("fr", "bh0812_o_in_progress", true), "Ton animal est avec Camille");
eq(say("fr", "bh0812_o_return_confirm", true, "Oscar"), "Retour d'Oscar : à confirmer"); eq(say("fr", "bh0812_o_return_confirm", true, "Rex"), "Retour de Rex : à confirmer");
eq(say("de", "bh0812_p_in_progress_sit", false), "Betreuung vom Tier läuft"); eq(say("de", "bh0812_p_in_progress_walk", false), "Spaziergang mit dem Tier läuft"); eq(say("de", "bh0812_o_in_progress", true), "Dein Tier ist bei Camille"); ok(say("de", "bh0812_n_o_return", true).includes("die Rückgabe von deinem Tier gemeldet"));
eq(say("it", "bh0812_p_in_progress_sit", false), "Custodia dell'animale in corso"); ok(say("it", "bh0812_n_o_return", true).includes("il rientro del tuo animale."));
eq(say("pt", "bh0812_p_in_progress_sit", false), "Guarda do animal a decorrer"); ok(say("pt", "bh0812_n_o_return", true).includes("o regresso do teu animal."));
const { codeCard676 } = await lib("sendCode676.ts"); const own = LANGS.map((l) => [l, P.pet677(l, true)]);
for (const [l, mine] of own) {
  const d = { ...Q.DEMANDE676[l] };
  for (const k of Object.keys(d).filter((x) => d[x].includes("{pet}"))) for (const who of [true, false]) ok(!/\{pet\}|von das|von dein |mit das|mit dein |\bdi il |\bdi l'|\bde o /.test(P.putPet677(d[k], "", l, who)), `${l} ${k}`);
  for (const k of ["bh0812_p_in_progress_walk", "bh0812_p_in_progress_sit", "bh0812_n_p_handover", "bh0812_n_p_in_progress", "rdv661_p_returned"]) { const s = say(l, k, false); ok(!/\{|von das|mit das|\bdi l'|\bde o /.test(s), `${l} ${k} : ${s}`); if (l !== "ko" && l !== "ja") ok(!s.toLowerCase().includes(mine.toLowerCase()), `${l} ${k} : ${s}`); }
  const a = action664({ ...resa({}), situation: "inProgress", needsAction: true }, "sitter", l, ""); ok(a.label.toLowerCase().includes(at(T.pet_any677, l).toLowerCase()), a.label);
}
// La carte du code, rendue : le prestataire lit la phrase de l'app, le propriétaire « ton animal ».
const { CodeCard676 } = await comp("SendCode676.tsx");
const msg = (step, pet) => ({ type: "handover_code", metadata: { kind: "handover_code", step, petName: pet, pet, status: "used", bookingId: "b1" } });
const src = read("lib/sendCode676.ts"); ok(src.includes("codeCard676"));
if (codeCard676(msg("pickup", ""))) for (const l of LANGS) for (const step of ["pickup", "return"]) {
  const html = (mine, pet) => renderToStaticMarkup(createElement(CodeCard676, { message: msg(step, pet), mine, lang: l, validate: () => null })).replace(/&#x27;/g, "'");
  ok(html(false, "").includes(M.MOTS677[l][`send677_card_${step}_any`]), `${l} ${step}`); ok(html(false, "Rex").includes("Rex"));
} else assert.fail("la carte du code n'a pas été rendue : message de test à refaire");

// ── 6. la date du bandeau des candidats, d'un seul tenant ──
// Composant Tenu677 : mêmes mots, un bloc par morceau tenu, coupure aux « · », puis après la flèche, puis à une espace.
const { Tenu677 } = await comp("Tenu677.tsx"); const rendu = (t) => renderToStaticMarkup(createElement(Tenu677, { text: t })).replace(/&#x27;/g, "'");
ok(read("components/OwnerCandidatesPay3110.tsx").includes('<Tenu677 text={[svcLabel, slotLabel663 || dateLabel, post.location?.city]'));
for (const l of LANGS) for (const k of ["svc677_at_sitter", "svc677_at_owner"]) {
  const t = [at(T.svc677_care, l), F7.solid677(at(T[k], l)), F7.range677("2026-12-29", "2027-01-02", l, { weekday: true }), "Paris 16e"].join(" · "), h = rendu(t);
  eq(plain(h.replace(/<[^>]+>/g, "")), plain(t), `${l} : mêmes mots`); ok(!/\u2060/.test(h) && /^<span (class="\[word-break:keep-all\]" )?data-tenu-677/.test(h) && h.includes("keep-all") === (l === "ko"), l);
  eq((h.match(/inline-block/g) || []).length, 5, `${l} : lieu, période, et ses deux dates`);
}
eq(rendu("Rex · Paris"), "Rex · Paris"); eq(rendu(""), "");
// La tuile « Localisation » : valeur seule, espaces ordinaires.
for (const l of LANGS) ok(!/[\u00a0\u2060]/.test(L.locationDisplay(l, { serviceTypes: ["house_sitting"], serviceLocation: "at_owner", placeChosen667: true }, false)), l);
// L'en-tête garde « Proposer mes services » (D5).
for (const f of ["nav668", "web668"]) ok(read(`lib/i18n/${f}.ts`).includes('"nav.offer": "Proposer mes services"'), f);
console.log(`test-mots677 : ${n} contrôles, 0 échec.`);
