// 22/12/2026 (LEO) — Mentions légales, « Traitement des paiements » : même vérité que Conditions § 4
// (scripts/test-legal2212.mjs), dans les 9 langues du site.
//   node scripts/test-legal2212-mentions.mjs            (sortie 0 = vert)
//   node scripts/test-legal2212-mentions.mjs <fichier>  (rejoue le contrôle sur une autre copie de legalContent.ts)
// Avant : « établissement de paiement (actuellement en transition) » et « fonds détenus sur des comptes séparés
// conformément aux règles de monnaie électronique » — c'était dire que le processeur garde l'argent pour les
// utilisateurs. Vrai : HoPetSit encaisse par l'intermédiaire d'Airwallex et garde le paiement en attente.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = fs.readFileSync(process.argv[2] || path.join(here, "..", "src", "lib", "legalContent.ts"), "utf8");
const js = ts.transpileModule(raw.replace(/^import .*$/gm, ""), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const { LEGAL_DOCS } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
const LANGS = ["en", "fr", "es", "de", "it", "pt", "ko", "ja", "pl"];
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };

const TITRE = {
  en: "Payment processing", fr: "Traitement des paiements", es: "Procesamiento de pagos", de: "Zahlungsabwicklung",
  it: "Elaborazione dei pagamenti", pt: "Processamento de pagamento", ko: "결제 처리", ja: "決済処理", pl: "Payment processing",
};
const para = (l) => {
  const s = LEGAL_DOCS.imprint[l].sections;
  const i = s.findIndex((x) => x.type === "h2" && x.html === TITRE[l]);
  assert.ok(i >= 0 && s[i + 1] && s[i + 1].type === "p", `imprint.${l} : paragraphe « ${TITRE[l]} » introuvable`);
  return s[i + 1].html;
};

ok("plus de « comptes séparés », de « monnaie électronique » ni d'« en transition » (9 langues, tout le document)", () => {
  const INTERDITS = [
    /segregat/i, /e-money/i, /in transition/i, /comptes séparés/i, /monnaie électronique/i, /en transition/i,
    /cuentas segregadas/i, /dinero electrónico/i, /en transición/i, /getrennten Konten/i, /E-Geld/i, /im Übergang/i,
    /conti separati/i, /moneta elettronica/i, /di transizione/i, /contas segregadas/i, /moeda eletr[oó]nica/i, /em transição/i,
    /분리된 계좌/, /전자화폐/, /전환 중/, /分別管理/, /電子マネー/, /移行中/,
  ];
  for (const l of LANGS) {
    const tout = LEGAL_DOCS.imprint[l].sections.map((s) => (Array.isArray(s.html) ? s.html.join(" ") : s.html)).join(" ");
    for (const re of INTERDITS) assert.equal(re.test(tout), false, `imprint.${l} : ${re}`);
  }
  assert.equal(/segregated accounts|e-money rules|currently in transition/i.test(raw), false, "modèle anglais du haut du fichier");
});

// [qui encaisse et par qui, gardé en attente, la part du prestataire, son portefeuille, son compte bancaire]
const SENS = {
  en: ["HoPetSit collects card payments through its regulated payment processor (Airwallex)", "keeps them on hold during the service", "provider's share", "provider's wallet", "provider's bank account"],
  fr: ["HoPetSit encaisse les paiements par carte par l'intermédiaire de son processeur de paiement réglementé (Airwallex)", "les garde en attente pendant le service", "part du prestataire", "son portefeuille", "vers son compte bancaire"],
  es: ["HoPetSit cobra los pagos con tarjeta a través de su procesador de pagos regulado (Airwallex)", "los mantiene en espera durante el servicio", "parte del proveedor", "su monedero", "su cuenta bancaria"],
  de: ["HoPetSit zieht Kartenzahlungen über seinen regulierten Zahlungsabwickler (Airwallex) ein", "hält sie während des Dienstes zurück", "Anteil des Anbieters", "Wallet des Anbieters", "Bankkonto des Anbieters"],
  it: ["HoPetSit incassa i pagamenti con carta tramite il suo processore di pagamento regolamentato (Airwallex)", "li tiene in sospeso durante il servizio", "quota del fornitore", "suo portafoglio", "proprio conto bancario"],
  pt: ["HoPetSit cobra os pagamentos por cartão através do seu processador de pagamentos regulamentado (Airwallex)", "mantém-nos em espera durante o serviço", "parte do prestador", "sua carteira", "sua conta bancária"],
  ko: ["규제 대상 결제 처리업체(Airwallex)를 통해 카드 결제 대금을 수취하고", "지급 대기 상태로 보관합니다", "제공자의 몫", "제공자의 지갑", "자신의 은행 계좌"],
  ja: ["規制を受けた決済処理業者（Airwallex）を通じて受領し", "サービス期間中は保留します", "提供者の取り分", "提供者のウォレット", "自身の銀行口座"],
};
SENS.pl = SENS.en;
ok("« Traitement des paiements » : encaissé par HoPetSit via Airwallex, gardé en attente, part du prestataire, portefeuille, compte bancaire (9 langues)", () => {
  for (const l of LANGS) for (const bout of SENS[l]) assert.ok(para(l).includes(bout), `imprint.${l} : « ${bout} » manque`);
  assert.equal(/wallet/i.test(para("fr")), false, "français : portefeuille, jamais wallet");
  assert.equal(para("pl"), para("en"));
  for (const l of LANGS) assert.equal(/[\u200b\u200c\u200d\ufeff]/.test(para(l)), false, `imprint.${l} : caractère invisible`);
});

console.log(`\n${n} contrôles verts — legalContent.ts : Mentions légales, « Traitement des paiements », 9 langues.`);
