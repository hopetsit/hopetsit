/**
 * 10/12/2026 (build 661) — PLUSIEURS comptes bancaires par prestataire
 * (Daniel : « ajouter / supprimer », un compte par défaut pour les versements).
 *
 * Un élément de `bankAccounts` (Sitter / Walker). Seul `numberEnc` est
 * sensible : IBAN ou n° de compte CHIFFRÉ (utils/encryption, même clé que
 * `ibanNumber`). Il est EFFACÉ à la suppression : un compte supprimé ne garde
 * que pays, type, 4 derniers chiffres, devise et dates (historique admin).
 *
 * RÉTROCOMPATIBILITÉ : les anciens champs (`ibanNumber`, `ibanHolder`,
 * `ibanBic`, `bankAccount`, `airwallexBeneficiaryId`) restent LA VÉRITÉ du
 * compte par défaut — c'est eux que lisent l'app 660 et les versements
 * (walletService). La liste est réconciliée avec eux à chaque lecture
 * (utils/bankAccounts661.js) ; absente = l'ancien compte unique.
 */
const mongoose = require('mongoose');

const bankAccountListItemSchema661 = new mongoose.Schema(
  {
    country: { type: String, default: '' }, // ISO-2 du pays de la BANQUE
    type: { type: String, default: '' }, // iban | us_aba | ca_eft | kr_bank | jp_zengin | au_bsb | gb_local
    currency: { type: String, default: '' },
    holder: { type: String, default: '' },
    numberEnc: { type: String, default: '' }, // CHIFFRÉ ; '' une fois supprimé
    last4: { type: String, default: '' },
    bic: { type: String, default: '' },
    routing1Type: { type: String, default: '' },
    routing1: { type: String, default: '' },
    routing2Type: { type: String, default: '' },
    routing2: { type: String, default: '' },
    category: { type: String, default: '' }, // JP : Savings | Checking
    street: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    postcode: { type: String, default: '' },
    isDefault: { type: Boolean, default: false },
    // legacy = repris de l'IBAN unique d'avant 661 ; app = ajouté par la liste ;
    // legacy_put = posé par une ancienne app (PUT /iban) après la reprise.
    source: { type: String, default: 'app' },
    addedAt: { type: Date, default: null },
    updatedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { _id: true },
);

module.exports = bankAccountListItemSchema661;
