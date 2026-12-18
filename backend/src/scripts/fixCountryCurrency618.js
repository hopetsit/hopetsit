// 17/10/2026 (SAM, ordre de Daniel : « il faut respecter la devise du pays »)
// Correction UNE FOIS au démarrage (marqueur `migrations`, non bloquante) :
//   1. comptes réels SANS pays → pays déduit (indicatif téléphonique, sinon ville
//      géocodée), table data/v618_country_fix.json (79 comptes, 20 new-yorkais) ;
//   2. tout compte dont la devise ne suit pas son pays → devise du pays
//      (ex. gardien de New York en EUR → USD ; le montant du tarif ne change pas).
// Pourquoi : depuis le 16/10 une candidature est refusée si la devise du
// prestataire ≠ celle du propriétaire → 9 gardiens new-yorkais sur 11 étaient
// injoignables pour un propriétaire new-yorkais en USD.
const path = require('path');
const { COUNTRY_CURRENCY } = require('../utils/countryCurrency');

async function runFixCountryCurrency618(db, logger = console) {
  const KEY = 'v618_country_currency';
  try {
    const mig = db.collection('migrations');
    if (await mig.findOne({ _id: KEY })) return;
    const table = require(path.join(__dirname, '..', 'data', 'v618_country_fix.json'));
    const models = { owner: require('../models/Owner'), sitter: require('../models/Sitter'), walker: require('../models/Walker') };
    const stats = {};
    for (const [role, Model] of Object.entries(models)) {
      let paysPoses = 0;
      for (const [id, info] of Object.entries(table[role] || {})) {
        const cc = String(info.country || '').toUpperCase();
        if (!/^[A-Z]{2}$/.test(cc)) continue;
        const r = await Model.updateOne({ _id: id, $or: [{ country: '' }, { country: null }, { country: { $exists: false } }] }, { $set: { country: cc } });
        paysPoses += r.modifiedCount || 0;
      }
      let devisesCorrigees = 0;
      for (const [cc, cur] of Object.entries(COUNTRY_CURRENCY)) {
        const r = await Model.updateMany({ country: cc, currency: { $ne: cur } }, { $set: { currency: cur } });
        devisesCorrigees += r.modifiedCount || 0;
      }
      stats[role] = { paysPoses, devisesCorrigees };
    }
    await mig.insertOne({ _id: KEY, at: new Date(), stats });
    logger.info(`[boot] migration ${KEY}: ${JSON.stringify(stats)}`);
  } catch (e) {
    logger.error(`[boot] migration ${KEY} failed (non-fatal)`, e);
  }
}

// 17/10 (soir, SAM) — 4 erreurs du géocodeur relues après le premier passage :
// « Bronx » → IT (×2), « Queens » → NZ, « Bronx ny » → PL. Ces comptes sont à New York :
// pays US, devise USD. Même mécanisme, marqueur distinct, idempotent.
const NY_FIX = {
  owner: ['6acedf95cbef88fa5c03f8f7'],
  sitter: ['6acabfbbdc507e21d3be0dda'],
  walker: ['6ad0dc947ed7350dc84dee71', '6ac68aa379390a146e4c05f6'],
};
async function runFixNewYork618b(db, logger = console) {
  const KEY = 'v618b_new_york_fix';
  try {
    const mig = db.collection('migrations');
    if (await mig.findOne({ _id: KEY })) return;
    const models = { owner: require('../models/Owner'), sitter: require('../models/Sitter'), walker: require('../models/Walker') };
    const stats = {};
    for (const [role, ids] of Object.entries(NY_FIX)) {
      const r = await models[role].updateMany({ _id: { $in: ids } }, { $set: { country: 'US', currency: 'USD' } });
      stats[role] = r.modifiedCount || 0;
    }
    await mig.insertOne({ _id: KEY, at: new Date(), stats });
    logger.info(`[boot] migration ${KEY}: ${JSON.stringify(stats)}`);
  } catch (e) {
    logger.error(`[boot] migration ${KEY} failed (non-fatal)`, e);
  }
}

// 17/12/2026 (BOB, Daniel : « oui corrige les comptes ricains ») — 4 personnes aux États-Unis (7 profils) inscrites avec
// Google entre le 30/10 et le 30/11, donc avant la réparation du 04/12 (socialSignupCurrency) : restées en euros.
// Liste FERMÉE ; on ne touche qu'un profil encore « US » et « EUR », sans solde, sans réservation ni candidature en
// euros. Le montant d'un tarif ne change jamais, la langue non plus. Même mécanisme, marqueur distinct, idempotent.
const US_EURO_1712 = {
  owner: ['6af3684596f2cc7ea2d7dc69', '6ae42606e8b2ecd53b6b726c'],
  sitter: ['6b0ccf48f4a720439227ab7a', '6b0b0b2e765be2164bac07a5', '6ae42783e8b2ecd53b6b8077'],
  walker: ['6b0ccef7f4a720439227a80e', '6ae4295de8b2ecd53b6b8855'],
};
/** Remplace « EUR » par « USD » dans les tarifs rangés par service (servicePricing.*, walkRates[]). null = rien à changer. */
const ratesToUsd = (v) => {
  if (!v || typeof v !== 'object') return null;
  let changed = false;
  const one = (r) => { if (r && typeof r === 'object' && r.currency === 'EUR') { changed = true; return { ...r, currency: 'USD' }; } return r; };
  const out = Array.isArray(v) ? v.map(one) : Object.fromEntries(Object.entries(v).map(([k, r]) => [k, one(r)]));
  return changed ? out : null;
};
async function runFixUsEuro1712(db, logger = console) {
  const KEY = 'v1712_us_euro_fix';
  try {
    const mig = db.collection('migrations');
    if (await mig.findOne({ _id: KEY })) return;
    const { ObjectId } = require('mongoose').Types;
    const coll = { owner: 'owners', sitter: 'sitters', walker: 'walkers' };
    const stats = { corrected: [], skipped: [] };
    for (const [role, ids] of Object.entries(US_EURO_1712)) {
      for (const id of ids) {
        const _id = new ObjectId(id);
        const c = db.collection(coll[role]);
        const u = await c.findOne({ _id });
        const why = !u ? 'introuvable'
          : u.country !== 'US' || u.currency !== 'EUR' ? 'déjà corrigé ou autre pays'
            : Number(u.walletBalance) > 0 ? 'solde en euros'
              : (await db.collection('bookings').findOne({ [`${role}Id`]: _id }, { projection: { _id: 1 } })) ? 'a une réservation'
                : (await db.collection('applications').findOne({ [`${role}Id`]: _id, 'pricing.currency': 'EUR', status: { $in: ['pending', 'accepted'] } }, { projection: { _id: 1 } })) ? 'a une candidature en euros' : '';
        if (why) { stats.skipped.push(`${role}:${id}:${why}`); continue; }
        const set = { currency: 'USD' };
        if (u.walletCurrency === 'EUR') set.walletCurrency = 'USD';
        for (const f of ['servicePricing', 'walkRates']) { const r = ratesToUsd(u[f]); if (r) set[f] = r; }
        const r = await c.updateOne({ _id, country: 'US', currency: 'EUR' }, { $set: set });
        if (r.modifiedCount) stats.corrected.push(`${role}:${id}`);
      }
    }
    await mig.insertOne({ _id: KEY, at: new Date(), stats });
    logger.info(`[boot] migration ${KEY}: ${JSON.stringify(stats)}`);
  } catch (e) {
    logger.error(`[boot] migration ${KEY} failed (non-fatal)`, e);
  }
}

module.exports = { runFixCountryCurrency618, runFixNewYork618b, runFixUsEuro1712, US_EURO_1712 };
