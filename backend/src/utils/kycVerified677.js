'use strict';
/** 677 — une identité validée (Didit, Persona, ou à la main par l'admin) pose-t-elle encore « adresse confirmée » ? Non, sauf KYC_SETS_VERIFIED_677=on. */
const kycSetsVerified677 = () => String(process.env.KYC_SETS_VERIFIED_677 || '').trim().toLowerCase() === 'on';
module.exports = { kycSetsVerified677 };
