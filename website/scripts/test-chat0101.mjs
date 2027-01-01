// 01/01/2027 (BOB — deux défauts du chat du site relevés par ZOE le 30/12/2026 ; accord écrit de Daniel : « Oui, corrige »).
//   1. « Choisir <prénom> et payer » du chat amène le bouton de CE candidat à l'écran (avant : haut de la page, bouton à 1 134 px).
//   2. Une conversation avec une rencontre reste en bas pendant son ouverture (avant : « Accepter la rencontre » caché, 305 px).
//   3. Retouche de ZOE : sur un petit téléphone, le bouton « Accepter la rencontre » passe avant « Refuser » (il était coupé).
//   4. Même jour, 2e accord de Daniel : le bouton « Choisir <prénom> » de nos E-MAILS amène lui aussi au bouton du candidat.
//   5. Même jour, 3e accord (« Oui, ajoute-les », idée de ZOE) : les dates de la garde sur la fiche du candidat.
// Ici : les deux règles pures + les garde-fous de branchement. Le comportement à l'écran est mesuré dans Chrome par
// ~/hopetsit-social/preuves/site_chat_choisir_0101/mesure.mjs (375 et 768 px, image par image).
//   node scripts/test-chat0101.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const load = async (rel) => {
  const js = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const lib = await load("src/lib/chat0101.ts");
const chat = read("src/app/(site)/chat/page.tsx");
const cand = read("src/components/OwnerCandidatesPay3110.tsx");
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };

ok("le lien du chat est reconnu, avec ou sans « ? », quel que soit l'ordre", () => {
  for (const s of ["?choose=1&from=chat", "choose=1&from=chat", "?from=chat&choose=1", "?choose=1&from=chat&utm_source=x"]) assert.equal(lib.chooseFromChat0101(s), true, s);
});
ok("les autres arrivées ne changent pas : e-mail, profil, adresse nue, paramètre seul", () => {
  for (const s of ["", null, undefined, "?", "?from=email&choose=1", "?choose=1", "?from=chat", "?from=profil", "?choose=0&from=chat", "?choose=1&from=Chat", "?choose=true&from=chat", "?from=email", "?from=sms&choose=1"])
    assert.equal(lib.chooseFromChat0101(s), false, String(s));
});
ok("une intention plus précise garde la main : question, autre prix, dates", () => {
  for (const s of ["?choose=1&from=chat&ask=1", "?choose=1&from=chat&prix=1", "?choose=1&from=chat&dates=1"]) assert.equal(lib.chooseFromChat0101(s), false, s);
  assert.equal(lib.chooseFromChat0101("?choose=1&from=chat&ask=0"), true);
});
ok("d'où vient l'arrivée « Choisir » : chat, e-mail, ou rien", () => {
  assert.equal(lib.chooseFrom0101("?choose=1&from=chat"), "chat");
  for (const s of ["?from=email&choose=1", "from=email&choose=1", "?choose=1&from=email&utm_medium=email", "?from=email&choose=1&k=abc.def"]) assert.equal(lib.chooseFrom0101(s), "email", s);
  for (const s of ["", null, undefined, "?choose=1", "?from=email", "?from=sms&choose=1", "?from=profil&choose=1", "?from=profils&choose=1", "?from=Email&choose=1", "?from=email&choose=0", "?from=email&choose=true", "?from=email&from=chat"])
    assert.equal(lib.chooseFrom0101(s), "", String(s));
  for (const s of ["?from=email&choose=1&ask=1", "?from=email&choose=1&prix=1", "?from=email&choose=1&dates=1", "?from=email&ask=1"]) assert.equal(lib.chooseFrom0101(s), "", s);
  assert.equal(lib.chooseFromChat0101("?from=email&choose=1"), false, "l'ancienne règle reste celle du chat seul");
});
ok("fil collé en bas : on redescend si une hauteur a changé, jamais sinon", () => {
  const a = { content: 1164, view: 405 };
  assert.equal(lib.mustStayDown0101(a, { content: 1164, view: 405 }), false, "rien n'a changé : on laisse le défilement en cours");
  assert.equal(lib.mustStayDown0101(a, { content: 1469, view: 405 }), true, "la carte de la rencontre a pris sa hauteur");
  assert.equal(lib.mustStayDown0101(a, { content: 1164, view: 338 }), true, "un bandeau du haut a réduit le fil");
  assert.equal(lib.mustStayDown0101(a, { content: 1100, view: 405 }), true, "le contenu a rétréci");
  assert.equal(lib.mustStayDown0101(null, a), true, "jamais placé : on descend");
  assert.equal(lib.mustStayDown0101(undefined, a), true);
});
ok("petit téléphone : on remonte juste assez pour montrer « Accepter » en entier, jamais loin", () => {
  assert.equal(lib.acceptShift0101(339, 298, 141), 49, "coupé de 41 px → 41 + 8 de marge");
  assert.equal(lib.acceptShift0101(339, 298.8, 141), 49, "coupé de 40,2 px → arrondi au pixel du dessus");
  assert.equal(lib.acceptShift0101(339, 339, 141), 0, "pile au bord : entier");
  assert.equal(lib.acceptShift0101(339, 562, 405), 0, "déjà entier (grand écran)");
  assert.equal(lib.acceptShift0101(339, 198, 141), 0, "plus haut qu'un écran de fil : on ne remonte pas");
  assert.equal(lib.acceptShift0101(339, 199, 141), 148, "juste sous un écran de fil");
  for (const bad of [[NaN, 10, 100], [10, NaN, 100], [10, 5, NaN], [10, 5, Infinity * 0]]) assert.equal(lib.acceptShift0101(...bad), 0);
});

// ── Branchement dans la page de chat
const between = (src, from, to) => { const i = src.indexOf(from); assert.ok(i >= 0, "repère absent : " + from); const j = src.indexOf(to, i + from.length); assert.ok(j > i, "fin absente : " + to); return src.slice(i, j); };
ok("le bouton du chat porte toujours choose=1&from=chat (contrat entre les deux pages)", () => {
  assert.ok(chat.includes("?choose=1&from=chat`"), "lien du bandeau « Choisir … et payer »");
});
ok("ouvrir une conversation colle le fil en bas ; toutes les ouvertures passent par openConversation", () => {
  const open = between(chat, "async function openConversation(id: string) {", "setLoadingMessages(true);");
  assert.ok(open.includes("pinned0101.current = id;") && open.includes("placed0101.current = null;"));
  assert.equal((chat.match(/setActiveId\((?!null\))/g) || []).length, 1, "un seul setActiveId(<id>), dans openConversation");
});
ok("le placement en bas d'origine note les hauteurs du fil", () => {
  const eff = between(chat, "// Auto-scroll vers le bas quand de nouveaux messages arrivent.", "}, [messages]);");
  assert.ok(/box\.scrollTo\(\{ top: box\.scrollHeight, behavior: mode \}\);\s*placed0101\.current = \{ content: box\.scrollHeight, view: box\.clientHeight \};/.test(eff));
});
ok("l'effet « reste en bas » : fil + chaque message observés, 4 gestes qui libèrent, nettoyage complet", () => {
  const eff = between(chat, "LE FIL RESTE EN BAS", "}, [activeId, messages, loadingMessages]);");
  assert.ok(eff.includes('typeof ResizeObserver === "undefined"'), "vieux navigateur : rien ne casse");
  assert.ok(eff.includes("pinned0101.current !== key"), "seulement pendant l'ouverture de CETTE conversation");
  assert.ok(eff.includes("ro.observe(box);") && eff.includes("for (const el of Array.from(box.children)) ro.observe(el);"));
  assert.ok(eff.includes("mustStayDown0101(placed0101.current, now)") && eff.includes("box.scrollTop = box.scrollHeight;"));
  for (const g of ["pointerdown", "wheel", "touchstart", "keydown"]) assert.ok(eff.includes(`"${g}"`), g);
  assert.ok(eff.includes('pinned0101.current = "";') && eff.includes("panel.removeEventListener(g, release)") && (eff.match(/ro\.disconnect\(\)/g) || []).length >= 2);
  assert.ok(!/setMessages|setDraft|sendMessage|actMeet667/.test(eff), "aucune action : seulement le défilement du fil");
});
ok("petit téléphone : le bouton « Accepter » du DERNIER message seulement, aux deux placements de l'ouverture", () => {
  const fn = between(chat, "function showAccept0101(box: HTMLElement) {", "\n}\n");
  assert.ok(chat.indexOf("function showAccept0101(") < chat.indexOf("export default function ChatPage()"), "fonction simple, hors du composant (pas un hook)");
  assert.ok(fn.includes("box.lastElementChild?.previousElementSibling"), "la carte doit être le dernier message du fil");
  assert.ok(fn.includes('querySelector<HTMLElement>("[data-meet-accepter-667]")') && fn.includes("acceptShift0101(box.getBoundingClientRect().top, acc.getBoundingClientRect().top, box.clientHeight)"));
  assert.ok(fn.includes("if (up > 0) box.scrollTop -= up;") && !/scrollIntoView|click\(|actMeet667/.test(fn), "on fait défiler, on n'accepte rien à la place de la personne");
  const first = between(chat, "// Auto-scroll vers le bas quand de nouveaux messages arrivent.", "}, [messages]);");
  assert.ok(first.includes('if (mode === "auto" && pinned0101.current === key) showAccept0101(box);'), "premier placement seulement, jamais sur un nouveau message");
  const eff = between(chat, "LE FIL RESTE EN BAS", "}, [activeId, messages, loadingMessages]);");
  assert.ok(/box\.scrollTop = box\.scrollHeight;\s*showAccept0101\(box\);/.test(eff), "après chaque retour en bas de l'ouverture");
  assert.equal((chat.match(/showAccept0101\(box\)/g) || []).length, 2);
});
ok("hooks du chat : tout est avant le premier rendu de la page", () => {
  const start = chat.indexOf("export default function ChatPage()");
  const firstReturn = chat.indexOf("\n  return (", start);
  assert.ok(start > 0 && firstReturn > start);
  for (const mark of ["const pinned0101 = useRef(", "const placed0101 = useRef<", "LE FIL RESTE EN BAS"]) { const i = chat.indexOf(mark); assert.ok(i > start && i < firstReturn, mark); }
  assert.equal(chat.slice(start, firstReturn).split("\n").filter((l) => /^  if \(.*\) return\b/.test(l)).length, 0, "aucun retour anticipé avant les hooks");
});

// ── Branchement dans la page des candidats
ok("page des candidats : la règle du chat est lue dans l'adresse, avant les autres arrivées", () => {
  const i = cand.indexOf("const from0101 = chooseFrom0101(window.location.search);");
  assert.ok(i > 0);
  assert.ok(cand.includes('import { chooseFrom0101 } from "@/lib/chat0101";') && !cand.includes("chooseFromChat0101"), "une seule règle, lue dans la lib");
  assert.ok(i < cand.indexOf('q.get("from") === "profil"') && i < cand.indexOf('q.get("prix") === "1"'), "placée avant le retour du profil et l'autre prix");
  assert.ok(i < cand.indexOf("à partir d'ici, plus aucun hook"), "dans l'effet existant : aucun nouveau hook");
});
ok("page des candidats : on amène le bouton à l'écran, on ne choisit ni ne paie rien à la place de la personne", () => {
  const br = between(cand, "const from0101 = chooseFrom0101(window.location.search);", "\n      return;\n    }");
  assert.ok(br.includes('if (from0101 && !(from0101 === "email" && !!post && dateModeOf620(post) === "tbd")) {'), "e-mail + « dates à prévoir » : on laisse l'éditeur de dates s'ouvrir, comme avant");
  assert.ok(br.includes('querySelector<HTMLElement>(".cand-choisir-0101")') && br.includes('scrollIntoView({ behavior: "smooth", block: "center" })'));
  assert.ok(br.includes('card?.scrollIntoView({ behavior: "smooth", block: "start" })'), "repli : la fiche, si le bouton n'est pas là (déjà payé)");
  assert.ok(br.includes('trackSiteEvent("cta_click", { label: from0101 === "email" ? "cand_choisir_email_0101" : "cand_choisir_chat_0101" })'), "mesure de l'arrivée, par origine");
  assert.ok(!/chooseAndPay|respondToApplication|createBookingPaymentIntent|setPickId|setStep|laterConfirm|offerSend/.test(br), "aucun choix, aucun paiement, aucune proposition");
});
ok("page des candidats : un seul bouton porte le repère, le bouton principal « Choisir à … »", () => {
  assert.equal((cand.match(/className="cand-choisir-0101"/g) || []).length, 1);
  const btn = between(cand, "<SignatureButton\n                          tone=\"owner\"\n                          icon=\"wallet\"", "/>");
  assert.ok(btn.includes('className="cand-choisir-0101"') && btn.includes("onClick={() => void chooseAndPay(a)}") && btn.includes("label={mainLabel}"));
});

// ── Les dates sur la fiche du candidat
ok("fiche du candidat : une pastille de dates, en tête des pastilles, mêmes mots que le haut de page", () => {
  assert.ok(cand.includes('const dayPill0101 = tbd ? "" : daySpan667(post?.startDate, post?.endDate, lang, { startDay: post?.startDay, endDay: post?.endDay });'), "mêmes dates que le haut de page, rien si « dates à prévoir »");
  assert.ok(cand.indexOf("const dayPill0101 =") > cand.indexOf("à partir d'ici, plus aucun hook"), "simple valeur, après les hooks");
  const row = between(cand, 'data-cand-badges-0512="">', "{detailLabel && <span");
  assert.ok(row.includes("{dayPill0101 && (") && row.includes('data-dates-0101=""') && row.includes('<AppIcon name="calendar" size={11} color="#6A3825" /><Tenu677 text={dayPill0101} />'), "première pastille, avant « 3 jours × 42,00 € »");
  assert.ok(!/whitespace-nowrap[^>]*data-dates-0101/.test(row) && row.includes('background: "#FFF2E7", color: "#6A3825"'), "coupée seulement après la flèche (Tenu677), ton chaud du propriétaire (pas de gris)");
  assert.equal((cand.match(/data-dates-0101/g) || []).length, 1);
});
{
  const { lib: vraie, LANGS } = await import("./hooks667.mjs");
  const fmt = await vraie("fmt667");
  ok("les dates dans les 9 langues : du 9 au 12 janvier, sans l'année ; un seul jour ; rien sans date", () => {
    const vus = new Set(), janv = new Date("2027-01-02T12:00:00Z"); // 676 : l'année seulement si ce n'est pas l'année en cours
    for (const l of LANGS) {
      const s = fmt.plain677(fmt.daySpan667("2027-01-09T00:00:00.000Z", "2027-01-12T00:00:00.000Z", l, { startDay: "2027-01-09", endDay: "2027-01-12", now: janv }));
      assert.ok(s && /9/.test(s) && /12/.test(s) && !/2027/.test(s) && s.length <= 24, `${l} : « ${s} »`);
      const un = fmt.plain677(fmt.daySpan667("2027-01-11T12:00:00.000Z", "2027-01-11T12:30:00.000Z", l, { startDay: "2027-01-11", endDay: "2027-01-11", now: janv }));
      assert.ok(un && /11/.test(un) && !/–/.test(un) && !/2027/.test(un), `${l} un jour : « ${un} »`);
      vus.add(s);
    }
    assert.ok(vus.size >= 7, "des écritures différentes selon la langue");
    assert.equal(fmt.daySpan667(null, null, "fr"), "");
  });
}

console.log(`\n${n} contrôles OK`);
