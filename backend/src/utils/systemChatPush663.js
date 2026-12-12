/**
 * 663 (consolidation, 12/12/2026) — MESSAGES SYSTÈME DU FIL SANS PUSH EN DOUBLE.
 * Vu au banc de BOB : au paiement, le prestataire recevait « Paiement confirmé » (push dédié booking_paid) ET
 * « Nouveau message de HoPetSit : ✅ Paiement confirmé… » (NEW_MESSAGE pour le message système du fil). Daniel se
 * plaint justement des messages automatiques en double.
 * Règle : un message SYSTÈME dont l'événement a déjà son push dédié n'envoie plus de notification « Nouveau
 * message » (ni cloche, ni push, ni e-mail). Il reste dans la conversation, dans l'aperçu et dans les non-lus
 * (compteurs de la conversation + socket inchangés).
 *   payment_confirmed, rendezvous_prompt → push dédié booking_paid / booking_paid_owner.
 * (La proposition de prix écrit déjà son message sans notification : priceOffer2211, notify:false.)
 * Coupe-circuit : SYSTEM_CHAT_PUSH_663=off → la notification « Nouveau message » repart comme avant.
 */
const KINDS_WITH_DEDICATED_PUSH = new Set(['payment_confirmed', 'rendezvous_prompt']);

const enabled = () => String(process.env.SYSTEM_CHAT_PUSH_663 || '').trim().toLowerCase() !== 'off';

/** Faut-il envoyer la notification « Nouveau message » pour ce message système ? */
const shouldNotifySystemMessage = (kind) => !(enabled() && KINDS_WITH_DEDICATED_PUSH.has(String(kind || '')));

module.exports = { shouldNotifySystemMessage, KINDS_WITH_DEDICATED_PUSH };
