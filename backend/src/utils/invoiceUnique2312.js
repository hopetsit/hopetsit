'use strict';
/**
 * 23/12/2026 (BOB, accord de Daniel : « Oui, corrige ») — UNE SEULE FACTURE PAR RÉSERVATION.
 * L'unicité est tenue par l'index `bookingId_unique_2312` du modèle Invoice. Ce fichier ne fait que deux choses :
 *   · `etat(db)`   : combien de factures, l'index est-il là, y a-t-il des réservations avec plusieurs factures (LECTURE SEULE) ;
 *   · `assurer(db)`: au démarrage, crée l'index s'il manque ET s'il n'y a aucun doublon. Jamais d'effacement, jamais d'arrêt.
 * Coupe-circuit : INVOICE_UNIQUE_2312=off (l'index n'est pas créé ici ; ce qui existe déjà reste).
 */
const NOM = 'bookingId_unique_2312';
const COLLECTION = 'invoices';

async function etat(db) {
  const col = db.collection(COLLECTION);
  let index = [];
  try { index = await col.indexes(); } catch (_) { index = []; } // collection pas encore créée
  const doublons = await col.aggregate([
    { $group: { _id: '$bookingId', n: { $sum: 1 }, numeros: { $push: '$invoiceNumber' }, dates: { $push: '$issuedAt' } } },
    { $match: { n: { $gt: 1 } } },
    { $sort: { n: -1 } },
    { $limit: 100 },
  ]).toArray();
  return {
    total: await col.countDocuments({}),
    uniqueIndex: index.some((i) => i.name === NOM && i.unique === true),
    duplicates: doublons.map((d) => ({ bookingId: String(d._id), count: d.n, invoiceNumbers: d.numeros, issuedAt: d.dates })),
  };
}

/** @returns {Promise<object>} l'état, plus `created: true` si l'index vient d'être posé. Ne lève jamais. */
async function assurer(db, logger) {
  try {
    const e = await etat(db);
    if (e.uniqueIndex) return e;
    if (e.duplicates.length) {
      if (logger) logger.warn(`[facture] ${e.duplicates.length} réservation(s) ont plusieurs factures : index unique NON posé, rien effacé (GET /admin/invoices-2312)`);
      return e;
    }
    if (String(process.env.INVOICE_UNIQUE_2312 || '').trim().toLowerCase() === 'off') return e;
    await db.collection(COLLECTION).createIndex({ bookingId: -1 }, { unique: true, name: NOM });
    if (logger) logger.info('[facture] index « une facture par réservation » posé');
    return { ...e, uniqueIndex: true, created: true };
  } catch (err) {
    if (logger) logger.warn(`[facture] contrôle de l'index impossible : ${err && err.message}`);
    return { error: String((err && err.message) || err) };
  }
}

module.exports = { etat, assurer, NOM };
