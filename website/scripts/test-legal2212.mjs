// 22/12/2026 (LEO, sur demande de BOB) — Conditions § 4 et Remboursement § 1 : les phrases sur l'argent
// disent ce qui se passe vraiment, dans les 9 langues du site.
//   node scripts/test-legal2212.mjs            (sortie 0 = vert)
//   node scripts/test-legal2212.mjs <fichier>  (rejoue le contrôle sur une autre copie de legalContent.ts)
// Ce qui est vrai : HoPetSit encaisse le paiement par l'intermédiaire de son processeur de paiement (Airwallex),
// le garde en attente pendant le service, puis libère la part du prestataire dans son portefeuille quand le
// propriétaire confirme le service ou 48 heures après la fin prévue ; le prestataire la retire ensuite vers son
// compte bancaire. Le garde-fou échoue si l'on réécrit que l'argent est confié à un tiers, que HoPetSit n'y a
// pas accès, ou si l'un des deux passages perd un morceau de ce sens.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.argv[2] || path.join(here, "..", "src", "lib", "legalContent.ts");
const raw = fs.readFileSync(FILE, "utf8");
const js = ts.transpileModule(raw.replace(/^import .*$/gm, ""), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const { LEGAL_DOCS } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const LANGS = ["en", "fr", "es", "de", "it", "pt", "ko", "ja", "pl"];
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };

/** Le paragraphe qui suit le titre « <numéro>. … » d'un document, dans une langue. */
const para = (doc, lang, numero) => {
  const s = LEGAL_DOCS[doc][lang].sections;
  const i = s.findIndex((x) => x.type === "h2" && x.html.startsWith(numero + ". "));
  assert.ok(i >= 0 && s[i + 1] && s[i + 1].type === "p", `${doc}.${lang} : paragraphe du § ${numero} introuvable`);
  return s[i + 1].html;
};
const TERMS = (l) => para("terms", l, "4");
const REFUND = (l) => para("refund", l, "1");

// ── 1. Mots qui promettent un compte bloqué chez un tiers : plus aucun dans tout le fichier ──
// En italien « custodia » veut aussi dire « garde d'animaux » : la seule tournure admise est
// « richiesta di custodia » (demande de garde, articles SMS). Partout ailleurs le mot est refusé.
const texte = raw.replaceAll("richiesta di custodia", "");
const TIERS = [
  [/escrow/i, "escrow"], [/s[ée]questr/i, "séquestre"], [/cust[oó]dia/i, "custodia / custódia"], [/garanzia/i, "garanzia"],
  [/dep[oó]sito/i, "depósito"], [/(en|de) garant[ií]a/i, "en / de garantía"], [/treuh[aä]nd/i, "Treuhand"],
  [/depozy|powiernic/i, "depozyt / powierniczy"], [/エスクロー/, "エスクロー"], [/에스크로/, "에스크로"],
];
ok("plus aucun mot de compte bloqué chez un tiers (escrow, séquestre, custodia, garanzia, Treuhand, エスクロー, 에스크로…)", () => {
  for (const [re, nom] of TIERS) {
    const m = texte.match(re);
    assert.equal(m, null, `« ${nom} » encore présent : …${m ? texte.slice(Math.max(0, m.index - 60), m.index + 60) : ""}…`);
  }
});

// ── 2. Plus aucune phrase « HoPetSit n'a pas accès à l'argent » ──
const SANS_ACCES = [
  /does not access them/i, /n['’]y a pas accès/i, /no accede a ellos/i, /non vi accede/i, /não tem acesso a eles/i,
  /keinen Zugriff/i, /이에 접근하지/, /アクセスすることはありません/,
];
ok("plus aucune phrase disant que HoPetSit n'a pas accès à l'argent", () => {
  for (const re of SANS_ACCES) assert.equal(re.test(raw), false, String(re));
});

// ── 3. Le sens exact, langue par langue, dans les DEUX passages ──
// [qui encaisse et par qui, gardé en attente, la part du prestataire, son portefeuille, son compte bancaire]
const SENS = {
  en: ["HoPetSit collects the payment through its", "payment processor (Airwallex)", "keeps it on hold during the service", "provider's share", "provider's wallet", "provider's bank account"],
  fr: ["HoPetSit encaisse le paiement par l'intermédiaire de son processeur de paiement", "(Airwallex)", "le garde en attente pendant le service", "part du prestataire", "son portefeuille", "vers son compte bancaire"],
  es: ["HoPetSit cobra el pago a través de su procesador de pagos", "(Airwallex)", "lo mantiene en espera durante el servicio", "parte del proveedor", "su monedero", "su cuenta bancaria"],
  de: ["die Zahlung über seinen", "Zahlungsabwickler (Airwallex) ein", "hält sie während des Dienstes zurück", "Anteil des Anbieters", "Wallet des Anbieters", "Bankkonto des Anbieters"],
  it: ["HoPetSit incassa il pagamento tramite il suo", "(Airwallex)", "lo tiene in sospeso durante il servizio", "quota del fornitore", "suo portafoglio", "proprio conto bancario"],
  pt: ["HoPetSit cobra o pagamento através do seu processador de pagamentos", "(Airwallex)", "mantém-no em espera durante o serviço", "parte do prestador", "sua carteira", "sua conta bancária"],
  ko: ["결제 처리업체(Airwallex)를 통해", "결제 대금을 수취하고", "지급 대기 상태로 보관합니다", "제공자의 몫", "제공자의 지갑", "자신의 은행 계좌"],
  ja: ["決済処理業者（Airwallex）を通じて", "受領し", "サービス期間中は保留します", "提供者の取り分", "提供者のウォレット", "自身の銀行口座"],
};
SENS.pl = SENS.en; // le polonais reprend le texte anglais
ok("Conditions § 4 : encaissé par HoPetSit via Airwallex, gardé en attente, part du prestataire, portefeuille, compte bancaire (9 langues)", () => {
  for (const l of LANGS) for (const bout of SENS[l]) assert.ok(TERMS(l).includes(bout), `terms.${l} : « ${bout} » manque`);
});
ok("Remboursement § 1 : même sens (9 langues)", () => {
  for (const l of LANGS) for (const bout of SENS[l]) assert.ok(REFUND(l).includes(bout), `refund.${l} : « ${bout} » manque`);
});

// ── 4. Ce qui ne devait PAS bouger : la règle des 48 h (en gras), la phrase sur le délai, 72 h, la commission ──
const REGLE_48 = {
  en: "when the owner confirms the service, or 48 hours after its scheduled end</strong>",
  fr: "à la confirmation du propriétaire, ou 48 heures après la fin prévue du service</strong>",
  es: "cuando el propietario confirma el servicio, o 48 horas después de su fin previsto</strong>",
  de: "sobald der Eigentümer den Dienst bestätigt, oder 48 Stunden nach dem geplanten Ende</strong>",
  it: "quando il proprietario conferma il servizio, o 48 ore dopo la fine prevista</strong>",
  pt: "quando o proprietário confirma o serviço, ou 48 horas após o fim previsto</strong>",
  ko: "소유자가 서비스를 확인한 시점 또는 예정된 종료 후 48시간이 지난 시점에 제공자의 지갑으로 해제</strong>",
  ja: "飼い主がサービスを確認した時点、または予定終了の48時間後に提供者のウォレットへ解放</strong>",
};
REGLE_48.pl = REGLE_48.en;
const DELAI_TERMS = {
  en: "This period gives the owner time to open a dispute.", fr: "Ce délai laisse au propriétaire le temps d'ouvrir un litige.",
  es: "Este plazo da al propietario tiempo para abrir una disputa.", de: "Dieser Zeitraum gibt dem Eigentümer Zeit, einen Streitfall zu eröffnen.",
  it: "Questo periodo lascia al proprietario il tempo di aprire una controversia.", pt: "Este prazo dá ao proprietário tempo para abrir uma disputa.",
  ko: "이 기간 동안 소유자는 분쟁을 제기할 수 있습니다.", ja: "この期間中、飼い主は異議を申し立てることができます。",
};
DELAI_TERMS.pl = DELAI_TERMS.en;
const DELAI_REFUND = {
  en: "this window protects the owner if anything goes wrong during the service.", fr: "ce délai protège le propriétaire en cas de problème pendant le service.",
  es: "este plazo protege al propietario si algo sale mal durante el servicio.", de: "dieser Zeitraum schützt den Eigentümer, falls während des Dienstes etwas schiefgeht.",
  it: "questo periodo protegge il proprietario se qualcosa va storto durante il servizio.", pt: "este prazo protege o proprietário caso algo corra mal durante o serviço.",
  ko: "이 기간은 서비스 중 문제가 발생한 경우 소유자를 보호합니다.", ja: "この期間は、サービス中に問題が生じた場合に飼い主を保護します。",
};
DELAI_REFUND.pl = DELAI_REFUND.en;
ok("la règle « confirmation du propriétaire, ou 48 heures après la fin prévue » est intacte, en gras, dans les deux documents", () => {
  for (const l of LANGS) {
    assert.ok(TERMS(l).includes(REGLE_48[l]), `terms.${l}`);
    assert.ok(REFUND(l).includes(REGLE_48[l]), `refund.${l}`);
    assert.equal((TERMS(l).match(/48/g) || []).length, 1, `terms.${l} : un seul « 48 »`);
    assert.equal((REFUND(l).match(/48/g) || []).length, 1, `refund.${l} : un seul « 48 »`);
  }
});
ok("la phrase sur le délai qui protège le propriétaire est restée telle quelle", () => {
  for (const l of LANGS) {
    assert.ok(TERMS(l).endsWith(DELAI_TERMS[l]), `terms.${l}`);
    assert.ok(REFUND(l).endsWith(DELAI_REFUND[l]), `refund.${l}`);
  }
});
ok("72 h, 100 % du tarif et commission de 20 % (15 % badge Top) toujours là", () => {
  for (const l of LANGS) {
    const tout = (doc) => LEGAL_DOCS[doc][l].sections.map((s) => (Array.isArray(s.html) ? s.html.join(" ") : s.html)).join(" ");
    assert.ok(/72/.test(tout("terms")) && /72/.test(tout("refund")), `${l} : 72 h`);
    const p = TERMS(l);
    assert.ok(/100\s?%/.test(p) && /20\s?%/.test(p) && /15\s?%/.test(p), `terms.${l} : 100 % / 20 % / 15 %`);
    assert.ok(p.includes("21") && p.includes("18"), `terms.${l} : exemple 18 € → 21,60 €`);
  }
});

// ── 5. Plus d'« IBAN » dans ces deux passages (le retrait part aussi vers des comptes sans IBAN), et en
//       français « portefeuille », jamais « wallet » ──
ok("« compte bancaire » et non « IBAN » dans les deux passages ; « portefeuille » en français", () => {
  for (const l of LANGS) {
    assert.equal(/IBAN/.test(TERMS(l)), false, `terms.${l}`);
    assert.equal(/IBAN/.test(REFUND(l)), false, `refund.${l}`);
  }
  assert.equal(/wallet/i.test(TERMS("fr") + REFUND("fr")), false);
});

// ── 6. Le polonais reprend l'anglais mot pour mot sur ces deux passages ──
// (La date « lastUpdated » n'est pas figée ici : elle change à chaque retouche des documents.)
ok("polonais = texte anglais sur les deux passages", () => {
  const msg = "le polonais ne reprend plus l'anglais : après relecture, ajoute ses tournures ici (SENS.pl, REGLE_48.pl, DELAI_TERMS.pl, DELAI_REFUND.pl)";
  assert.equal(TERMS("pl"), TERMS("en"), msg);
  assert.equal(REFUND("pl"), REFUND("en"), msg);
});

console.log(`\n${n} contrôles verts — legalContent.ts : Conditions § 4 et Remboursement § 1, 9 langues.`);
