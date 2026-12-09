/**
 * 09/12/2026 — compte bancaire international d'un prestataire (Sitter / Walker).
 * Sous-document partagé par les deux modèles. Seul `numberEnc` est sensible :
 * il est CHIFFRÉ (utils/encryption, même clé que l'IBAN) et ne sort jamais
 * vers un client ; l'app et le site ne reçoivent que `last4`.
 *
 * Les comptes enregistrés avant le 09/12 n'ont pas ce sous-document : leur
 * IBAN reste dans `ibanNumber` (chiffré) et continue de fonctionner tel quel.
 */
const mongoose = require('mongoose');

const bankAccountSchema0912 = new mongoose.Schema(
  {
    country: { type: String, default: '' }, // ISO-2 du pays de la BANQUE
    type: { type: String, default: '' }, // iban | us_aba | ca_eft | kr_bank | jp_zengin | au_bsb | gb_local
    currency: { type: String, default: '' }, // devise du compte = du bénéficiaire Airwallex
    numberEnc: { type: String, default: '' }, // IBAN ou n° de compte, CHIFFRÉ
    last4: { type: String, default: '' },
    routing1Type: { type: String, default: '' }, // aba | bank_code | sort_code | institution_number | bsb
    routing1: { type: String, default: '' },
    routing2Type: { type: String, default: '' }, // branch_code | transit_number
    routing2: { type: String, default: '' },
    category: { type: String, default: '' }, // JP : Savings | Checking
    street: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' }, // US / CA : code à 2 lettres
    postcode: { type: String, default: '' },
    updatedAt: { type: Date, default: null },
  },
  { _id: false },
);

module.exports = bankAccountSchema0912;
