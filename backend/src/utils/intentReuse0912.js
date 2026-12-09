'use strict';

/**
 * 09/12 (lot F) — « le débit = le total affiché et accepté ».
 *
 * `POST /bookings/:id/create-payment-intent` RÉUTILISE une intention Airwallex encore ouverte
 * (REQUIRES_PAYMENT_METHOD…) au lieu d'en créer une nouvelle. Or la page de paiement Airwallex débite le
 * montant FIGÉ dans l'intention à sa création, pas celui de la réservation. Une intention créée avec un
 * autre montant (ancien prix, réduction fidélité d'une tentative abandonnée, autre devise) était renvoyée
 * telle quelle : l'app voyait alors « le total a changé » et proposait de payer… l'ANCIEN montant, différent
 * du prix enregistré sur la réservation (et donc du gain du prestataire).
 *
 * Règle : on ne réutilise une intention que si son montant (au centime) et sa devise sont EXACTEMENT ceux
 * que le serveur demanderait maintenant. Sinon elle est annulée et une nouvelle est créée au bon montant.
 *
 * Coupe-circuit sans rebuild : INTENT_REUSE_AMOUNT_CHECK_0912=off (comportement d'avant).
 */

const { roundMajor } = require('./currency');

const enabled0912 = () =>
  String(process.env.INTENT_REUSE_AMOUNT_CHECK_0912 || '').trim().toLowerCase() !== 'off';

/** Montant à débiter pour une réservation, en centimes (total enregistré − réduction utilisable). */
const bookingChargeCents0912 = (booking, discount = 0) => {
  const total = Number(booking && booking.pricing && booking.pricing.totalPrice);
  if (!Number.isFinite(total) || total <= 0) return null;
  const d = Number(discount);
  const effective = Math.max(0, total - (Number.isFinite(d) && d > 0 ? d : 0));
  // 09/12 — même arrondi que celui envoyé à Airwallex (KRW/JPY à l'unité), sinon une
  // intention en yen ne serait jamais reconnue comme « au bon montant ».
  return Math.round(roundMajor(effective, booking.pricing.currency || 'EUR') * 100);
};

/**
 * L'intention existante peut-elle être rouverte telle quelle ?
 *   intent   : réponse Airwallex (montant en unités MAJEURES, ex. 6 pour 6,00 €)
 *   expected : { amountInCents, currency }
 * → { ok: true } ou { ok: false, reason: 'amount' | 'currency' | 'unreadable' }
 */
const intentMatchesCharge0912 = (intent, expected) => {
  if (!enabled0912()) return { ok: true };
  const want = Number(expected && expected.amountInCents);
  if (!Number.isFinite(want) || want <= 0) return { ok: false, reason: 'unreadable' };
  const major = Number(intent && intent.amount);
  if (!Number.isFinite(major) || major <= 0) return { ok: false, reason: 'unreadable' };
  if (Math.round(major * 100) !== Math.round(want)) return { ok: false, reason: 'amount' };
  const cur = String((intent && intent.currency) || '').trim().toUpperCase();
  const wantCur = String((expected && expected.currency) || '').trim().toUpperCase();
  if (cur && wantCur && cur !== wantCur) return { ok: false, reason: 'currency' };
  return { ok: true };
};

module.exports = { bookingChargeCents0912, intentMatchesCharge0912, enabled0912 };
