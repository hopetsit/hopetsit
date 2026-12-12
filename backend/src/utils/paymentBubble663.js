/**
 * 663 (consolidation, 12/12/2026) — BULLES DE PAIEMENT dans la conversation (« ✅ Paiement confirmé… », « Discutons
 * ici… ») : leur `metadata` portait déjà `bookingId` ; on y ajoute le CRÉNEAU de la réservation, pour que deux
 * réservations entre les mêmes comptes se distinguent dans le fil (« sam. 20 déc. · 20:00 ») et que l'app ouvre la
 * bonne réservation au tap. Données de lecture seule, jamais d'adresse ni de prix. Coupe-circuit : PAYMENT_BUBBLE_663=off.
 */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const iso = (v) => {
  if (!v) return '';
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
};

/** Champs ajoutés au `metadata` d'une bulle de paiement ({} si coupé ou rien à dire). Pure. */
const bubbleSlot663 = (booking) => {
  if (String(process.env.PAYMENT_BUBBLE_663 || '').trim().toLowerCase() === 'off' || !booking) return {};
  const b = booking;
  const out = {};
  const sd = String(b.serviceDay || '').trim();
  const ed = String(b.endDay || '').trim();
  if (DAY_RE.test(sd)) out.serviceDay = sd;
  if (DAY_RE.test(ed)) out.endDay = ed;
  const start = iso(b.startDate || b.date);
  if (start) out.startDate = start;
  const end = iso(b.endDate);
  if (end) out.endDate = end;
  const ts = String(b.timeSlot || '').trim().slice(0, 40);
  if (ts) out.timeSlot = ts;
  const st = String(b.serviceType || '').trim().slice(0, 40);
  if (st) out.serviceType = st;
  return out;
};

module.exports = { bubbleSlot663 };
