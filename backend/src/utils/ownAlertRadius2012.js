/**
 * 20/12/2026 (demande de Sophie, gardienne : « 20 km maximum » ; « règle tout » de Daniel).
 * Les alertes partent à 100 km (ordre de Daniel du 05/10) et ignoraient le rayon du profil.
 * Désormais, quand un gardien ou un promeneur CHANGE lui-même son rayon dans son profil, ses alertes
 * s'arrêtent à ce rayon. Un rayon posé d'office à l'inscription (20 km, 3 km…) n'est pas un choix : 100 km.
 * Coupe-circuit : ALERT_OWN_RADIUS_2012=off.
 */
const enabled = () => String(process.env.ALERT_OWN_RADIUS_2012 || '').trim().toLowerCase() !== 'off';

/** Rayon choisi (km), ou null si la personne n'a rien choisi elle-même. */
const chosenRadiusKm = (doc) => {
  if (!enabled() || !doc || !doc.coverageRadiusSetAt) return null;
  const km = Number(doc.coverageRadiusKm);
  return Number.isFinite(km) && km > 0 ? km : null;
};

/** Le rayon envoyé diffère-t-il de celui du profil ? (l'app renvoie le même à chaque enregistrement) */
const radiusChanged = (before, after) => {
  const b = Number(before); const a = Number(after);
  return Number.isFinite(a) && a > 0 && a !== b;
};

/**
 * 21/12 (Daniel : « fais le mieux, HD et simple ») — rayon choisi par la PERSONNE : celui du profil, sinon celui
 * qu'elle a choisi sur son autre profil prestataire (même e-mail). null = aucun choix → règles habituelles.
 */
const chosenRadiusForPerson = async (doc, role) => {
  const own = chosenRadiusKm(doc);
  if (own != null || !enabled() || !doc || !doc.email) return own;
  try {
    const other = role === 'walker' ? require('../models/Sitter') : require('../models/Walker');
    const only = doc._id ? await require('./conversationIdentity599').allowedByEmail676(doc) : null; // 677
    const d = await other.findOne({ email: doc.email, ...(only ? { _id: { $in: [...only] } } : {}), coverageRadiusSetAt: { $ne: null } })
      .select('coverageRadiusKm coverageRadiusSetAt').lean();
    return chosenRadiusKm(d);
  } catch (_) {
    return null;
  }
};

module.exports = { chosenRadiusKm, radiusChanged, chosenRadiusForPerson };
