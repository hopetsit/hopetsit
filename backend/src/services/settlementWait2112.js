/**
 * 21/12/2026 — « Le prestataire est payé avec l'argent du propriétaire, quand Airwallex l'a réglé » (Daniel).
 *
 * Constat (retrait d'Alex, 160 €, 21/12) : Airwallex refuse le virement, « insufficient Wallet balance ».
 * Un paiement par carte ou Apple Pay reste « en attente de règlement » chez Airwallex environ 10 jours
 * avant d'arriver dans le solde DISPONIBLE (plus une petite réserve). HoPetSit n'avance jamais l'argent :
 * le retrait attend donc le règlement, puis part tout seul.
 *
 * Ce module ne contient que des règles PURES (testées) + la lecture, en LECTURE SEULE, des règlements
 * en attente chez Airwallex. Aucun argent n'est déplacé ici.
 *
 * Règles :
 *   1. Délai de règlement réglable : AIRWALLEX_SETTLEMENT_DAYS (10 jours par défaut).
 *   2. Date prévue d'un retrait = date de paiement des réservations qui ont crédité CE retrait
 *      (premier crédit arrivé, premier consommé) + délai. Si Airwallex donne sa propre date de
 *      règlement (financial_transactions, estimated_settled_at), c'est elle qui fait foi.
 *   3. Jamais dans le passé : une date DÉPASSÉE alors que le solde manque encore (par exemple à cause de la
 *      réserve) devient « demain ». Une date encore à venir, même dans une heure, reste telle quelle
 *      (24/12, accord de Daniel : le jour prévu, le prestataire lisait « vers le » lendemain alors que le
 *      virement partait bien le jour dit).
 *   4. On ne vire jamais plus que le solde disponible connu, et les retraits partent dans l'ordre
 *      d'arrivée (le plus ancien d'abord).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Marqueur écrit en tête de failureReason : l'admin et la vue de l'app le reconnaissent. */
const WAIT_MARK = 'Attend le règlement Airwallex';

function settlementDelayDays(env = process.env) {
  const raw = env && env.AIRWALLEX_SETTLEMENT_DAYS;
  if (raw === undefined || raw === null || String(raw).trim() === '') return 10;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 60 ? n : 10;
}

function toDate(v) {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isFinite(d.getTime()) ? d : null;
}

const cents = (n) => Math.round(Math.abs(Number(n) || 0) * 100);

/**
 * Dates de paiement des crédits qui financent CE retrait.
 * @param {object} p
 * @param {Array<{amount:number, paidAt?:Date|string, at?:Date|string}>} p.credits — crédits du
 *        portefeuille dans leur ordre d'arrivée (le plus ancien d'abord) ; `paidAt` = date de paiement
 *        de la réservation par le propriétaire, `at` = date du crédit (secours).
 * @param {number} p.consumedBefore — total déjà retiré ou dépensé AVANT ce retrait.
 * @param {number} p.amount — montant de ce retrait.
 * @returns {Date[]}
 */
function fundingPaidDates({ credits = [], consumedBefore = 0, amount = 0 } = {}) {
  const start = cents(consumedBefore);
  const end = start + cents(amount);
  const out = [];
  let cum = 0;
  for (const c of credits || []) {
    const a = cents(c && c.amount);
    if (!a) continue;
    const lo = cum;
    cum += a;
    const d = toDate(c.paidAt) || toDate(c.at);
    if (cum > start && lo < end && d) out.push(d);
    if (cum >= end) break;
  }
  return out;
}

/**
 * 21/12 (Daniel : « que chaque paiement va à la bonne personne ») — tranches de CE retrait : quelle part de chaque
 * crédit (réservation) le finance, dans l'ordre d'arrivée. La part non couverte par un crédit de réservation (solde
 * plus ancien, ajustement) est rendue à part (`uncovered`), sans date à attendre.
 * @returns {{ slices: Array<{index:number, part:number, paidAt:Date|null, ref:any}>, uncovered:number }}
 */
function fundingSlices({ credits = [], consumedBefore = 0, amount = 0 } = {}) {
  const start = cents(consumedBefore);
  const end = start + cents(amount);
  const slices = [];
  let cum = 0;
  let covered = 0;
  (credits || []).forEach((c, index) => {
    if (cum >= end) return;
    const a = cents(c && c.amount);
    if (!a) return;
    const lo = cum;
    cum += a;
    const from = Math.max(lo, start);
    const to = Math.min(cum, end);
    if (to > from) {
      covered += to - from;
      slices.push({ index, part: (to - from) / 100, paidAt: toDate(c.paidAt) || toDate(c.at), ref: c.ref });
    }
  });
  return { slices, uncovered: Math.max(0, end - start - covered) / 100 };
}

/**
 * L'argent des réservations de CE prestataire est-il réglé ? Chaque tranche est réglée à `paidAt + délai`
 * (ou plus tôt si Airwallex dit SETTLED pour ce paiement : `settledRefs`). Le retrait n'est jamais financé par
 * l'argent d'un autre propriétaire en attendant.
 * @returns {{ settled: boolean, settleAt: Date|null }} settleAt = la tranche réglée la plus tard
 */
function ownFundsSettled({ slices = [], now = new Date(), delayDays = settlementDelayDays() } = {}) {
  const nowD = toDate(now) || new Date();
  let last = null;
  for (const s of slices) {
    const d = toDate(s.paidAt);
    if (!d) continue;
    const at = new Date(d.getTime() + Number(delayDays) * DAY_MS);
    if (!last || at > last) last = at;
  }
  return { settled: !last || last <= nowD, settleAt: last };
}

/**
 * Date (Airwallex) à laquelle le solde disponible couvrira `needed`, d'après les règlements en
 * attente (GET /api/v1/financial_transactions?status=PENDING). null = impossible à dire.
 */
function dateFromPendingSettlements({ available, pending, needed, currency } = {}) {
  if (!Array.isArray(pending)) return null;
  const cur = String(currency || 'EUR').toUpperCase();
  let have = Number(available) || 0;
  const need = Number(needed) || 0;
  if (have + 1e-9 >= need) return null;
  const items = pending
    .filter((p) => p && String(p.currency || '').toUpperCase() === cur
      && String(p.status || 'PENDING').toUpperCase() === 'PENDING'
      && toDate(p.estimated_settled_at))
    .map((p) => ({ net: Number(p.net != null ? p.net : p.amount) || 0, at: toDate(p.estimated_settled_at) }))
    .sort((a, b) => a.at - b.at);
  for (const p of items) {
    have += p.net;
    if (have + 1e-9 >= need) return p.at;
  }
  return null;
}

/**
 * Date prévue du virement. Jamais dans le passé (règle 3).
 * @returns {{ at: Date, source: 'airwallex'|'estimate', basedOn: Date|null }}
 */
function expectedSettlement({
  paidDates = [], fallbackDate = null, now = new Date(), delayDays = settlementDelayDays(), airwallexDate = null,
} = {}) {
  const nowD = toDate(now) || new Date();
  const floor = new Date(nowD.getTime() + DAY_MS);
  const awx = toDate(airwallexDate);
  let at;
  let source;
  let basedOn = null;
  if (awx) {
    at = awx;
    source = 'airwallex';
  } else {
    const ds = (paidDates || []).map(toDate).filter(Boolean);
    basedOn = ds.length ? new Date(Math.max(...ds.map((d) => d.getTime()))) : (toDate(fallbackDate) || nowD);
    at = new Date(basedOn.getTime() + Number(delayDays) * DAY_MS);
    source = 'estimate';
  }
  return { at: at <= nowD ? floor : at, source, basedOn };
}

/** Raccourci : seulement la date. */
function expectedSettlementAt(args) {
  return expectedSettlement(args).at;
}

/**
 * Solde disponible CONNU et insuffisant pour la devise prélevée par ce virement ?
 * (balances null = lecture impossible → false : Airwallex tranche, et son refus met en attente.)
 */
function fundsShort({ plan, balances, amount } = {}) {
  if (!plan || !plan.ok || !balances || typeof balances !== 'object') return false;
  // Montant demandé dans une autre devise que celle prélevée (conversion depuis EUR) : coût exact inconnu.
  if (plan.rule === 'same_currency_converted_from_eur') return false;
  return cents(balances[plan.sourceCurrency]) < cents(amount);
}

/** jj/mm en heure de Paris. */
function shortDayFr(d) {
  const x = toDate(d);
  if (!x) return '';
  return x.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' });
}

/** Texte admin (failureReason) : la cause Airwallex en clair + la date prévue. */
function waitReasonText({ stamp = '', expected, cause = '', delayDays = settlementDelayDays(), causeLabel = 'Cause Airwallex' } = {}) {
  const e = expected || {};
  const how = e.source === 'airwallex'
    ? 'date de règlement donnée par Airwallex'
    : `estimation : paiement du ${shortDayFr(e.basedOn) || '?'} + ${delayDays} jours de règlement`;
  return `${stamp ? `[${stamp}] ` : ''}${WAIT_MARK} — virement prévu vers le ${shortDayFr(e.at)} (${how}). `
    + 'Les paiements carte / Apple Pay du propriétaire ne sont pas encore réglés par Airwallex ; '
    + 'le virement part tout seul dès que le solde disponible le permet (jamais d\'avance). '
    + `${causeLabel} : ${String(cause || 'solde disponible insuffisant').slice(0, 240)}`;
}

function isWaitReason(failureReason) {
  return String(failureReason || '').includes(WAIT_MARK);
}

module.exports = {
  WAIT_MARK,
  settlementDelayDays,
  fundingPaidDates,
  fundingSlices,
  ownFundsSettled,
  dateFromPendingSettlements,
  expectedSettlement,
  expectedSettlementAt,
  fundsShort,
  shortDayFr,
  waitReasonText,
  isWaitReason,
};
