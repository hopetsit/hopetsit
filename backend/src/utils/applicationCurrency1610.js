/**
 * 16/10/2026 (ADA, décision BOB sur ordre de Daniel, mesure de FLO) — DEVISE DU
 * CANDIDAT ≠ DEVISE DU PROPRIÉTAIRE = CANDIDATURE REFUSÉE.
 *
 * Mesuré en production : une gardienne de Busan a sa fiche en wons (80 000 KRW
 * par jour). Le serveur ne convertit pas les devises : il prend ses tarifs tels
 * quels dans la devise du propriétaire (applicationController ≈ l. 364,
 * utils/tierPricing.js). Si le propriétaire new-yorkais l'acceptait, l'app lui
 * demanderait 1 851 428 $ pour 24 jours de garde.
 *
 *   · à la CRÉATION d'une candidature : refus 403 CURRENCY_MISMATCH, message
 *     dans la langue du prestataire ;
 *   · à l'ACCEPTATION par le propriétaire : refus 409 CURRENCY_MISMATCH (couvre
 *     les candidatures déjà en attente), message dans la langue du propriétaire ;
 *   · décision BOB (16/10) : une devise restée sur la valeur PAR DÉFAUT (EUR,
 *     jamais réglée) est DÉDUITE du pays / indicatif / position du prestataire
 *     (New York → USD) ; ses montants sont alors lus dans cette devise.
 * La logique de paiement n'est pas touchée : on refuse AVANT qu'un prix faux
 * devienne une réservation. APPLY_CURRENCY_CHECK=off coupe le contrôle.
 */
const { DEFAULT_CURRENCY } = require('./currency');
const { LANGS, localeOf, profileCoords } = require('./applicationDistance1610');

const enabled = () => String(process.env.APPLY_CURRENCY_CHECK || '').toLowerCase() !== 'off';

/** Devise STOCKÉE d'un profil : champ `currency`, sinon celle du 1er tarif de balade, sinon EUR. */
function currencyOf(doc) {
  if (!doc) return DEFAULT_CURRENCY;
  const c = String(doc.currency || '').trim().toUpperCase();
  if (c) return c;
  const rates = Array.isArray(doc.walkRates) ? doc.walkRates : [];
  const r = rates.find((x) => x && x.enabled !== false && x.currency) || rates.find((x) => x && x.currency);
  return r ? String(r.currency).trim().toUpperCase() : DEFAULT_CURRENCY;
}

// Décision BOB du 16/10 : la devise par défaut (EUR) d'un profil JAMAIS réglé ne
// vaut pas un choix. Aucun horodatage ne dit si elle a été réglée (vérifié :
// Sitter/Walker/Owner n'ont que `currency`, `walletCurrency`, `country`,
// `countryCode`). Donc : devise == EUR → on la DÉDUIT du pays (ISO), sinon de
// l'indicatif téléphonique, sinon du fuseau de ses coordonnées (ou de sa ville
// géocodée). Déduction dans la zone euro ou inconnue → EUR (même résultat).
// Mesuré en prod : 51 gardiens en EUR sans pays ; Nieheem (New York) = EUR,
// pays vide, indicatif +1 → USD.
// 667 — les tables pays → devise et position → devise vivent à UN seul endroit : utils/serviceCurrency667.
const PHONE_CURRENCY = { '+1': 'USD', '+44': 'GBP', '+41': 'CHF', '+82': 'KRW', '+81': 'JPY' };
const EURO_PHONES = new Set(['+33', '+49', '+34', '+39', '+351', '+32', '+31', '+43', '+353', '+358', '+30', '+352', '+370', '+371', '+372', '+386', '+421', '+385', '+356', '+357', '+377']);

function currencyFromCountry(doc) {
  const iso = String((doc && doc.country) || '').trim().toUpperCase();
  if (iso) {
    const c = require('./serviceCurrency667').currencyOfCountry(iso);
    if (c) return c;
  }
  const phone = String((doc && doc.countryCode) || '').trim().replace(/\s+/g, '');
  if (phone) {
    if (PHONE_CURRENCY[phone]) return PHONE_CURRENCY[phone];
    if (EURO_PHONES.has(phone)) return 'EUR';
  }
  return null;
}
function currencyFromCoords(lat, lng) {
  // 667 — table mondiale des fuseaux : avant, quatre rectangles (Lisbonne et Dublin → livres, Genève → euros, Toronto → dollars).
  try { return require('./serviceCurrency667').currencyOfPoint(lat, lng); } catch (_) { return null; }
}

/**
 * Devise EFFECTIVE d'un prestataire (sans réseau) :
 *  { currency, stored, inferred: bool, via: 'explicit'|'country'|'phone'|'coords'|'default' }
 */
function resolveCurrency(doc) {
  const stored = currencyOf(doc);
  if (stored !== DEFAULT_CURRENCY) return { currency: stored, stored, inferred: false, via: 'explicit' };
  const byCountry = currencyFromCountry(doc);
  if (byCountry) return { currency: byCountry, stored, inferred: byCountry !== stored, via: String((doc && doc.country) || '').trim() ? 'country' : 'phone' };
  const c = profileCoords(doc);
  const byCoords = c ? currencyFromCoords(c.lat, c.lng) : null;
  if (byCoords) return { currency: byCoords, stored, inferred: byCoords !== stored, via: 'coords' };
  return { currency: stored, stored, inferred: false, via: 'default' };
}

/** Même chose, avec un dernier recours : géocoder la ville du profil (réseau, mémorisé). */
async function resolveCurrencyAsync(doc, geocode) {
  const r = resolveCurrency(doc);
  if (r.via !== 'default') return r;
  const city = String((doc && (doc.city || (doc.location && doc.location.city) || doc.coverageCity)) || '').trim();
  if (!city) return r;
  try {
    const geo = typeof geocode === 'function' ? geocode : require('./geocodeCity').geocodeCity;
    const g = await geo(city);
    const byCity = g ? currencyFromCoords(Number(g.lat), Number(g.lng)) : null;
    if (byCity) return { currency: byCity, stored: r.stored, inferred: byCity !== r.stored, via: 'city' };
  } catch (_) { /* sans réseau : défaut */ }
  return r;
}

/**
 * 04/12/2026 (analyse des paiements, défaut A7) — COMPARAISON SYMÉTRIQUE.
 * Avant : la devise du prestataire était DÉDUITE de son pays quand elle était restée sur la valeur par défaut
 * (EUR), mais celle du propriétaire était lue telle quelle. Un propriétaire américain inscrit avec Google ou Apple
 * (EUR par défaut, pays US) ne pouvait donc choisir AUCUN gardien en dollars : « USD ≠ EUR ».
 * Maintenant : si la devise stockée du propriétaire ne correspond pas, on la déduit de la MÊME façon que celle du
 * prestataire (pays, indicatif, position, ville). La devise stockée garde la priorité : tout ce qui passait avant
 * passe toujours, à l'identique (`ownerInferred: false`). Quand c'est la devise déduite qui correspond,
 * `ownerInferred` vaut true et `ownerCurrency` est cette devise : l'appelant doit alors PRICER dans cette devise
 * (applicationController.createApplication le fait) — les tarifs ne sont jamais convertis.
 * Aucun compte n'est modifié. Coupe-circuit : OWNER_CURRENCY_INFER_0412=off.
 *
 * @returns {{ok:boolean, ownerCurrency:string, ownerStored:string, ownerInferred:boolean, providerCurrency:string, providerStored:string, inferred:boolean, via:string, reason:string}}
 */
const ownerInferOn0412 = () => String(process.env.OWNER_CURRENCY_INFER_0412 || '').trim().toLowerCase() !== 'off';
async function checkCurrencies(owner, provider, geocode) {
  const ownerStored = currencyOf(owner);
  const p = await resolveCurrencyAsync(provider, geocode);
  const base = { ownerCurrency: ownerStored, ownerStored, ownerInferred: false, providerCurrency: p.currency, providerStored: p.stored, inferred: p.inferred, via: p.via };
  if (!enabled()) return { ok: true, ...base, reason: 'disabled' };
  if (ownerStored === p.currency) return { ok: true, ...base, reason: 'same' };
  if (ownerInferOn0412()) {
    const o = await resolveCurrencyAsync(owner, geocode);
    if (o.inferred && o.currency !== ownerStored) {
      if (o.currency === p.currency) {
        return { ok: true, ...base, ownerCurrency: o.currency, ownerInferred: true, ownerVia: o.via, reason: 'same_inferred' };
      }
      // Refus : le message parle de la devise RÉELLE du propriétaire (celle de son pays).
      return { ok: false, ...base, ownerCurrency: o.currency, ownerInferred: true, ownerVia: o.via, reason: 'mismatch' };
    }
  }
  return { ok: false, ...base, reason: 'mismatch' };
}

// 676 (01/01/2027, BOB) — la phrase disait « Change la devise de ton profil » : aucun réglage ne le permet (la monnaie
// suit le pays, le menu de « Mes tarifs » a disparu, et il ne changeait déjà rien avant). La seule issue réelle, pour
// quelqu'un dont la monnaie est fausse : nous écrire (POST /admin/currency2312, compte par compte). Rien n'est promis.
// Les apps installées (675 et avant) et le site affichent cette phrase TELLE QUELLE.
const FOR_PROVIDER = {
  fr: 'Tes tarifs sont en {prov} et cette demande se paie en {own} : tu ne peux pas y candidater. Tu travailles dans un pays où l’on paie en {own} ? Écris à contact@hopetsit.com.',
  en: 'Your rates are in {prov} and this request is paid in {own}: you cannot apply. Do you work in a country that uses {own}? Write to contact@hopetsit.com.',
  es: 'Tus tarifas están en {prov} y esta solicitud se paga en {own}: no puedes presentarte. ¿Trabajas en un país donde se paga en {own}? Escribe a contact@hopetsit.com.',
  de: 'Deine Preise sind in {prov}, diese Anfrage wird in {own} bezahlt: Du kannst dich nicht bewerben. Arbeitest du in einem Land, in dem man in {own} zahlt? Schreib an contact@hopetsit.com.',
  it: 'Le tue tariffe sono in {prov} e questa richiesta si paga in {own}: non puoi candidarti. Lavori in un paese in cui si paga in {own}? Scrivi a contact@hopetsit.com.',
  pt: 'As tuas tarifas estão em {prov} e este pedido paga-se em {own}: não podes candidatar-te. Trabalhas num país onde se paga em {own}? Escreve para contact@hopetsit.com.',
  ko: '내 요금 통화는 {prov}, 이 요청의 결제 통화는 {own}입니다. 통화가 달라서 지원할 수 없어요. {own} 사용 국가에서 일하고 있나요? contact@hopetsit.com으로 알려 주세요.',
  ja: 'あなたの料金は {prov} 建てで、この依頼は {own} で支払われるため、応募できません。{own} を使う国で働いていますか？contact@hopetsit.com までご連絡ください。',
  pl: 'Twoje stawki są w {prov}, a to zlecenie jest płatne w {own}: nie możesz się zgłosić. Pracujesz w kraju, w którym płaci się w {own}? Napisz na contact@hopetsit.com.',
};
const FOR_OWNER = {
  fr: 'Ce prestataire affiche ses tarifs en {prov} et tu paies en {own} : le prix ne peut pas être calculé correctement. Choisis un prestataire en {own}.',
  en: 'This provider lists prices in {prov} and you pay in {own}: the price cannot be calculated correctly. Choose a provider in {own}.',
  es: 'Este cuidador tiene sus tarifas en {prov} y tú pagas en {own}: el precio no se puede calcular correctamente. Elige un cuidador en {own}.',
  de: 'Dieser Anbieter rechnet in {prov} ab und du zahlst in {own}: der Preis kann nicht korrekt berechnet werden. Wähle einen Anbieter in {own}.',
  it: 'Questo prestatore ha tariffe in {prov} e tu paghi in {own}: il prezzo non può essere calcolato correttamente. Scegli un prestatore in {own}.',
  pt: 'Este prestador tem preços em {prov} e tu pagas em {own}: o preço não pode ser calculado corretamente. Escolhe um prestador em {own}.',
  ko: '이 제공자는 {prov}로 요금을 표시하고 회원님은 {own}으로 결제합니다. 가격을 정확히 계산할 수 없습니다. {own} 제공자를 선택하세요.',
  ja: 'このプロバイダーは {prov} 建てで、あなたは {own} で支払います。価格を正しく計算できません。{own} のプロバイダーを選んでください。',
  pl: 'Ten opiekun podaje ceny w {prov}, a Ty płacisz w {own}: cena nie może zostać poprawnie obliczona. Wybierz opiekuna rozliczającego się w {own}.',
};

const fill = (tpl, own, prov) => tpl.split('{own}').join(own).split('{prov}').join(prov);
const mismatchMessageForProvider = (lang, own, prov) => fill(FOR_PROVIDER[LANGS.includes(lang) ? lang : 'en'], own, prov);
const mismatchMessageForOwner = (lang, own, prov) => fill(FOR_OWNER[LANGS.includes(lang) ? lang : 'en'], own, prov);

module.exports = { currencyOf, resolveCurrency, resolveCurrencyAsync, checkCurrencies, mismatchMessageForProvider, mismatchMessageForOwner, localeOf };
