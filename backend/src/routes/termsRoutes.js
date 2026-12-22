const express = require('express');
const TermsDocument = require('../models/TermsDocument');
const logger = require('../utils/logger');

const router = express.Router();

const SUPPORTED = ['en', 'fr', 'es', 'it', 'de', 'pt'];

// 22/12/2026 (BOB, ordre de Daniel : « corrige les conditions de l'app ») — l'app existe
// en 9 langues, les Conditions en 6. En coréen, japonais et polonais l'app affiche
// l'anglais (`termsOfServiceForLocale` : langue absente → anglais). Tant que cette route
// répondait 400 à ko / ja / pl, l'app retombait sur son texte EMBARQUÉ : une correction du
// texte en ligne (la phrase « séquestre » du 22/12) n'atteignait ces trois langues qu'au
// build suivant. On leur sert donc le document anglais, comme le fait l'app elle-même.
// Une langue inconnue (« xx ») répond toujours 400.
const SERVED_IN_ENGLISH = ['ko', 'ja', 'pl'];

const normalizeLang = (raw) => {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return '';
  // Accept things like 'fr-FR', 'pt_BR', etc.
  const short = s.split(/[-_]/)[0];
  if (SUPPORTED.includes(short)) return short;
  return SERVED_IN_ENGLISH.includes(short) ? 'en' : '';
};

/**
 * GET /terms/:lang
 * Public: returns the currently published Terms of Service for the language.
 * The mobile app falls back to its bundled static text if the document does
 * not exist yet (e.g. admin hasn't published a version), so 404 is normal.
 * ko / ja / pl receive the English document (`language: 'en'` in the answer).
 */
router.get('/:lang', async (req, res) => {
  try {
    const lang = normalizeLang(req.params.lang);
    if (!lang) {
      return res.status(400).json({ error: 'Unsupported language.' });
    }
    const doc = await TermsDocument.findOne({ language: lang }).lean();
    if (!doc) {
      return res.status(404).json({ error: 'No terms document published for this language yet.' });
    }
    res.json({
      language: doc.language,
      content: doc.content,
      version: doc.version,
      updatedAt: doc.updatedAt,
    });
  } catch (e) {
    logger.error('[terms/:lang] failed', e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
