'use strict';

/**
 * Build 676 (point 15, décision BOB du 01/01/2027) — « Tu cherches toujours ? » répondu DEPUIS L'APP.
 *
 * POST /posts/:id/still-looking  { answer: 'yes' | 'no' }   (propriétaire connecté, sa propre demande)
 *   · 'yes' : la demande reste en ligne, ou y revient si elle avait été retirée des listes pour silence ;
 *   · 'no'  : la demande est close (l'app demande d'abord une confirmation), sauf si elle est réservée.
 * Réponse : { ok, why } avec why = '' | 'gone' | 'closed' | 'booked'.
 *
 * Aucune règle ici : tout est dans services/stillLooking2712.applyAnswer, la même que le lien signé de l'e-mail, qui ne
 * change pas. Route neuve : une app installée avant la 676 ne l'appelle jamais. Test : tests/stillLookingApp676.test.js.
 */
const logger = require('../utils/logger');

const answerStillLooking676 = async (req, res) => {
  try {
    const id = String((req.params && req.params.id) || '');
    const ownerId = String((req.user && req.user.id) || '');
    const answer = req.body && req.body.answer;
    if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid post id.', code: 'INVALID_ID' });
    if (answer !== 'yes' && answer !== 'no') return res.status(400).json({ error: 'answer must be "yes" or "no".', code: 'INVALID_ANSWER' });

    const post = await require('../models/Post').findById(id).select('ownerId postType').lean();
    if (!post) return res.status(404).json({ ok: false, why: 'gone', error: 'Post not found.', code: 'POST_GONE' });
    if (!post.ownerId || String(post.ownerId) !== ownerId) {
      return res.status(403).json({ error: 'You can only answer for your own posts.', code: 'NOT_OWNER' });
    }
    // BOB, relecture du 01/01/2027 — seulement une DEMANDE. Un « non » ferme la publication, et le ménage du serveur
    // (services/postCleanupScheduler) efface toute publication close, quel que soit son type : sans ce garde, la route
    // aurait laissé fermer puis effacer une photo du propriétaire (postType 'media'). L'app ne l'envoie jamais.
    if (post.postType !== 'request') {
      return res.status(400).json({ error: 'This post is not a request.', code: 'NOT_A_REQUEST' });
    }

    const r = await require('../services/stillLooking2712').applyAnswer(id, post.ownerId, answer);
    return res.json({ ok: r.ok === true, why: r.why || '' });
  } catch (error) {
    logger.error('[stillLookingApp676]', error);
    return res.status(500).json({ error: 'Unable to save your answer. Please try again later.' });
  }
};

module.exports = { answerStillLooking676 };
