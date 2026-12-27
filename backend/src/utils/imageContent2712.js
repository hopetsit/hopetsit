// 27/12/2026 (BOB, ordre de Daniel « Oui, corrige ») — une photo se juge à son CONTENU, pas à son nom.
//
// Cas réel : un gardien (Android, 671) a reçu « erreur 500 » en changeant sa photo de profil
// (journal de l'app : PUT /sitters/me/avatar → 500). Sur Android, l'app réduit la photo en JPEG
// mais garde le nom d'origine (« scaled_<nom>.heic ») et annonce le type d'après ce nom : un JPEG
// tout à fait valable arrive étiqueté « image/heic », « image/gif », « image/avif » ou « image/bmp ».
// Avant : le filtre de sitterRoutes le refusait par une erreur ordinaire → 500 « Internal server
// error » + alerte ; pour un propriétaire ou un promeneur, 400 « Invalid file type » en anglais.
// Maintenant : on lit les premiers octets. JPEG, PNG ou WebP → accepté, et le type annoncé est
// remplacé par le vrai. Autre chose (vrai GIF, vrai HEIC, PDF, fichier abîmé) → réponse claire
// 415, dans la langue de la personne, sans alerte.
// Preuves et banc : ~/hopetsit-social/preuves/avatar_500_2712/.

const logger = require('./logger');
const { pickLang } = require('./uploadError2011');

const MESSAGES = {
  fr: 'Ce format de photo n\'est pas accepté. Choisis une photo JPEG, PNG ou WebP.',
  en: 'This photo format is not supported. Please choose a JPEG, PNG or WebP photo.',
};

/**
 * Type réel d'une image d'après ses premiers octets.
 * @returns {'image/jpeg' | 'image/png' | 'image/webp' | null}
 */
function sniffImage(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // JPEG : FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG : 89 « PNG » 0D 0A 1A 0A
  if (buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a) return 'image/png';
  // WebP : « RIFF » <taille> « WEBP »
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/**
 * À placer APRÈS multer (stockage en mémoire). Sans fichier : on laisse passer, le contrôleur
 * répond son 400 « fichier manquant » comme avant.
 */
function realImageOnly(req, res, next) {
  const file = req.file;
  if (!file) return next();
  const real = sniffImage(file.buffer);
  if (real) {
    if (file.mimetype !== real) {
      file.declaredMimetype2712 = file.mimetype;
      file.mimetype = real;
    }
    return next();
  }
  logger.warn(
    { code: 'UNSUPPORTED_IMAGE', path: req.path, userId: req.user?.id, declared: String(file.mimetype || '').slice(0, 60), size: file.size },
    'Photo refusée : contenu ni JPEG, ni PNG, ni WebP'
  );
  return res.status(415).json({ error: MESSAGES[pickLang(req.headers['accept-language'])], code: 'UNSUPPORTED_IMAGE' });
}

module.exports = { sniffImage, realImageOnly, MESSAGES };
