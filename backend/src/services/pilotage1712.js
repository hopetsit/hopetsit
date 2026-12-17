// 17/12/2026 (BOB, design admin V6 de Daniel) — chiffres du tableau de bord « Revenus bruts ».
//
// Une seule source pour la grande carte orange et les 3 cartes Boutique / Commissions / Vérifications :
//   · Boutique      = achats payés (Apple, Google, carte, portefeuille), SANS les vérifications d'identité ;
//   · Commissions   = commission HoPetSit des réservations PAYÉES dans la période (date de paiement) ;
//   · Vérifications = vérifications d'identité payées.
// Règles (CLAUDE.md du design V6 + « contrôle total » du 17/12) :
//   · comptes de test / équipe, cadeaux, achats Sandbox et remboursés EXCLUS ; un paiement = une ligne ;
//   · jamais de pourcentage déduit du total client : on lit la commission ENREGISTRÉE ;
//   · devises séparées (aucune conversion) ;
//   · un frais inconnu reste inconnu (null), jamais 0 : la part du store Apple / Google est connue,
//     les frais de carte (Airwallex) ne le sont pas.
// Fonctions pures, testées dans tests/pilotage1712.test.js.

const TZ = 'Europe/Paris';

/** Décalage (ms) de Paris par rapport à UTC à l'instant `d`. */
function parisOffsetMs(d) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(d).reduce((a, p) => { a[p.type] = p.value; return a; }, {});
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(d.getTime() / 1000) * 1000;
}

/** Jour civil de Paris (AAAA-MM-JJ) de l'instant `d`. */
function parisDay(d) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** Minuit à Paris du jour `ymd` (AAAA-MM-JJ), en instant UTC — juste aussi les jours de changement d'heure. */
function parisMidnight(ymd) {
  const [y, m, dd] = String(ymd).split('-').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, dd, 0, 0, 0));
  let t = guess.getTime() - parisOffsetMs(guess);
  // 2e passe : l'heure d'été a pu changer entre minuit UTC et minuit Paris.
  t = guess.getTime() - parisOffsetMs(new Date(t));
  return new Date(t);
}

function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d + n));
  return x.toISOString().slice(0, 10);
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Bornes de la période, à l'heure de Paris. `to` est EXCLUSIF.
 * period : today | yesterday | 7d | month | custom (from / to = jours inclus, AAAA-MM-JJ).
 */
function periodBounds(period, now = new Date(), fromDay, toDay) {
  const today = parisDay(now);
  let key = ['today', 'yesterday', '7d', 'month', 'custom'].includes(period) ? period : 'today';
  let a; let b;
  if (key === 'custom' && YMD.test(String(fromDay || '')) && YMD.test(String(toDay || '')) && fromDay <= toDay) {
    a = fromDay; b = addDays(toDay, 1);
  } else if (key === 'yesterday') {
    a = addDays(today, -1); b = today;
  } else if (key === '7d') {
    a = addDays(today, -6); b = addDays(today, 1);
  } else if (key === 'month') {
    a = `${today.slice(0, 8)}01`; b = addDays(today, 1);
  } else {
    key = 'today'; a = today; b = addDays(today, 1);
  }
  return { key, fromDay: a, toDay: addDays(b, -1), from: parisMidnight(a), to: parisMidnight(b), timeZone: TZ };
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const inRange = (d, from, to) => {
  if (!d) return false;
  const t = new Date(d).getTime();
  return Number.isFinite(t) && t >= from.getTime() && t < to.getTime();
};
const STORE_CHANNELS = new Set(['apple', 'google_play']);

function bucket() { return { gross: 0, count: 0, fee: 0, feeUnknown: 0 }; }
function add(map, cur, gross, fee) {
  const c = String(cur || 'EUR').toUpperCase();
  map[c] = map[c] || bucket();
  map[c].gross = round2(map[c].gross + gross);
  map[c].count += 1;
  if (fee === null) map[c].feeUnknown += 1; else map[c].fee = round2(map[c].fee + fee);
}

/**
 * @param {object} p
 * @param {object[]} p.purchases  achats boutique ENRICHIS (shopRevenue.enrichPurchase)
 * @param {object[]} p.bookings   réservations { _id, paidAt, paymentStatus, pricing, owner, provider, serviceType, paymentProvider }
 * @param {Date} p.from @param {Date} p.to
 * @param {(email:string, doc?:object)=>boolean} p.isInternal  compte de test / équipe
 */
function buildPilotage({ purchases = [], bookings = [], from, to, isInternal = () => false }) {
  const out = {
    shop: { byCurrency: {}, lines: [], excluded: { test: 0, gift: 0, refunded: 0, sandbox: 0 } },
    commissions: { byCurrency: {}, lines: [], excluded: { test: 0, refunded: 0 } },
    kyc: { byCurrency: {}, lines: [], excluded: { test: 0 } },
  };
  const seen = new Set();
  for (const p of purchases) {
    if (!inRange(p.purchasedAt, from, to)) continue;
    const isKyc = String(p.shopProduct || p.product || '') === 'kyc';
    const cat = isKyc ? out.kyc : out.shop;
    if (p.channel === 'promo') { if (!isKyc) out.shop.excluded.gift += 1; continue; }
    if (p.refunded) { if (!isKyc) out.shop.excluded.refunded += 1; continue; }
    if (p.excluded) { if (!isKyc) out.shop.excluded.sandbox += 1; continue; }
    if (!(Number(p.gross) > 0)) continue;
    if (isInternal(p.userEmail)) { cat.excluded.test += 1; continue; }
    const id = String(p.paymentId || '');
    if (id && id !== '-') { if (seen.has(id)) continue; seen.add(id); }
    const fee = STORE_CHANNELS.has(p.channel) ? round2(p.storeFee) : null; // carte / portefeuille : frais non connus
    add(cat.byCurrency, p.currency, Number(p.gross), fee);
    cat.lines.push({
      at: p.purchasedAt, who: p.userName || '', role: p.role || '', product: isKyc ? 'kyc' : String(p.shopProduct || p.product || ''),
      tier: p.tier || null, channel: p.channel || '', amount: round2(p.gross), currency: String(p.currency || 'EUR').toUpperCase(),
      fee, status: 'paid', estimated: !!p.estimated,
    });
  }
  for (const b of bookings) {
    if (!inRange(b.paidAt, from, to)) continue;
    const st = String(b.paymentStatus || '');
    if (b.internal) { out.commissions.excluded.test += 1; continue; }
    if (st === 'refunded' || st === 'refund') { out.commissions.excluded.refunded += 1; continue; }
    if (st !== 'paid') continue;
    const pr = b.pricing || {};
    const com = Number(pr.commission);
    if (!Number.isFinite(com)) continue;
    add(out.commissions.byCurrency, pr.currency, com, null); // frais de paiement de la réservation : non connus
    out.commissions.lines.push({
      at: b.paidAt, id: String(b._id), who: b.owner || '', provider: b.provider || '', service: b.serviceType || '',
      paidByClient: round2(pr.totalPrice), amount: round2(com), currency: String(pr.currency || 'EUR').toUpperCase(),
      fee: null, status: 'paid', method: b.paymentProvider || '',
    });
  }
  const total = {};
  for (const cat of [out.shop, out.commissions, out.kyc]) {
    cat.lines.sort((x, y) => new Date(y.at) - new Date(x.at));
    for (const [c, v] of Object.entries(cat.byCurrency)) {
      total[c] = total[c] || bucket();
      total[c].gross = round2(total[c].gross + v.gross);
      total[c].count += v.count;
      total[c].fee = round2(total[c].fee + v.fee);
      total[c].feeUnknown += v.feeUnknown;
    }
  }
  return { ...out, total: { byCurrency: total } };
}

module.exports = { TZ, parisDay, parisMidnight, periodBounds, buildPilotage };
