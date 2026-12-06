'use strict';
/**
 * 655 (06/12/2026, ZOE) — champs INTERNES d'un gardien / promeneur, jamais dans une liste publique (lue sans compte
 * par la page /search du site et le mode invité de l'app). Même liste que celle posée par ZOE le 05/12 sur
 * GET /walkers et /walkers/nearby (walkerController, INTERNAL_655), partagée ici pour GET /sitters.
 * Vérifié : ni l'app 654 (1e8e6311 : SitterModel, WalkerModel, guest_discovery_screen) ni le site (c87a0217 :
 * ProviderProfile, /search) ne lisent ces champs depuis ces listes.
 */
const INTERNAL_PROVIDER_KEYS_655 = ['isStaff', 'lastSeenAt', 'kycFreeRetries', 'hiddenFromPublic', 'status',
  'oldId', 'deletedAt', 'suspendedAt', 'suspensionReason', 'banReason', 'bannedAt',
  'loginAttempts', 'lockUntil', 'lastLoginAt', '__v'];

/** Retire les champs internes d'une entrée de liste publique (modifiée sur place et rendue). */
function stripInternal655(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  for (const k of INTERNAL_PROVIDER_KEYS_655) delete entry[k];
  for (const k of Object.keys(entry)) if (/^billingMandate/.test(k)) delete entry[k];
  return entry;
}

module.exports = { INTERNAL_PROVIDER_KEYS_655, stripInternal655 };
