/**
 * 2211 — « Proposer mon prix » : page de réponse du gardien / promeneur, ouverte par le lien signé
 * de l'e-mail (services/priceOffer2211). Même schéma que « toujours libre ? » (routes/sitterFree1011).
 *
 *   GET  /price-offer/:token  → AFFICHE la demande, le prix proposé, ce que le prestataire toucherait
 *                               (net après commission) et son prix actuel, avec deux boutons
 *                               Accepter / Refuser. N'écrit RIEN : les robots des messageries ouvrent
 *                               les liens d'un e-mail, un simple passage ne doit rien accepter.
 *   POST /price-offer/:token  → applique la réponse portée par le jeton, puis affiche le résultat.
 *
 * Pas de mot de passe : le jeton signé désigne UNE candidature, UN prestataire, UNE proposition et
 * UNE réponse, 14 jours. Signature fausse ou jeton expiré : page d'erreur (400 / 410), rien ne change.
 * Aucune donnée personnelle n'est affichée (ni e-mail, ni téléphone, ni adresse, ni nom).
 * 29/12/2026 — demande introuvable (supprimée), MASQUÉE (modération, compte bloqué, attente de l'app) ou FERMÉE : la
 * page n'affiche plus rien de la demande et ne propose plus de bouton (410), avec ou sans réservation, quel que soit
 * l'état de la proposition — utils/hiddenLink2912.closedForLink2912. C'est la condition sous laquelle « Accepter »
 * échouerait de toute façon (services/priceOffer2211.respond, inchangé).
 */
const express = require('express');
const logger = require('../utils/logger');

const router = express.Router();
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];

const noStore = (res) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  // « same-origin » et PAS « no-referrer » (piège du 10/11) : avec « no-referrer » le navigateur envoie
  // « Origin: null » sur le formulaire POST. Le filtre CORS de app.js accepte de toute façon cette
  // origine sur ce chemin ; le jeton ne sort pas du site.
  res.set('Referrer-Policy', 'same-origin');
};
const browserLang = (req) => {
  try { return req.acceptsLanguages(LANGS) || 'fr'; } catch (_) { return 'fr'; }
};
const text = () => require('../utils/priceOfferText2211');
const freeText = (lang) => require('../utils/sitterFreeText1011').L(lang).page;
const page = (res, status, opts) => {
  noStore(res);
  return res.status(status).type('html').send(text().pageHtml(opts));
};
const failPage = (res, reason, lang) => {
  const p = freeText(lang);
  const t = text().L(lang);
  if (reason === 'expired') return page(res, 410, { lang, title: t.expired, tone: 'warn' });
  if (reason === 'answered') return page(res, 410, { lang, title: t.already, tone: 'warn' });
  if (reason === 'gone' || reason === 'paid') return page(res, 410, { lang, title: p.gone, tone: 'warn' });
  // 663 — un paiement est en cours sur cette réservation : rien n'a changé, la personne peut réessayer.
  if (reason === 'payment_in_progress') return page(res, 409, { lang, title: text().payBusy663(lang), tone: 'warn' });
  if (reason === 'error') return page(res, 500, { lang, title: p.error, tone: 'warn' });
  return page(res, 400, { lang, title: p.invalid, tone: 'warn' });
};
const langFor = async (req, app) => {
  let lang = browserLang(req);
  if (!app) return lang;
  try {
    const role = app.walkerId ? 'walker' : 'sitter';
    lang = (await require('../services/notificationSender').resolveRecipientLocale(role, String(app.walkerId || app.sitterId))) || lang;
  } catch (_) { /* langue du navigateur */ }
  return lang;
};

// 27/12/2026 (SAM, « 1 oui » de Daniel ; contrôle de ZOE) — page de réponse à « Tu cherches toujours ? » (lien signé de
// l'e-mail, sans connexion). Montée ICI, sous /price-offer, parce que c'est le seul préfixe (avec /sitter-free) où app.js
// accepte l'origine « null » que certains navigateurs envoient avec le formulaire. AVANT '/:token'.
router.use('/muets-2712', require('../services/stillLooking2712').router);

router.get('/:token', async (req, res) => {
  try {
    const svc = require('../services/priceOffer2211');
    const v = svc.verifyOfferLink(req.params.token);
    if (!v.ok) return failPage(res, v.reason, browserLang(req));
    const ctx = await svc.loadForAnswer(v);
    if (!ctx.ok) return failPage(res, ctx.reason, browserLang(req));
    const lang = await langFor(req, ctx.app);
    // 29/12/2026 (contrôles de ZOE) — demande introuvable, masquée ou fermée : ni dates, ni ville, ni montants, ni
    // bouton, quel que soit l'état de la proposition. Une seule page (410) pour les trois cas, rien n'est écrit.
    if (ctx.closed2912) return failPage(res, 'gone', lang);
    const t = text().L(lang);
    const m = (n) => text().money(n, ctx.view.currency, lang);
    if (ctx.status === 'accepted') return page(res, 200, { lang, title: t.thanksYes(m(ctx.view.amount), m(ctx.view.newNet)) });
    if (ctx.status === 'declined') return page(res, 200, { lang, title: t.thanksNo });
    if (ctx.status === 'expired') return failPage(res, 'expired', lang);
    // 663 — la proposition se traite aussi sur une candidature déjà choisie et pas encore payée.
    if (ctx.status !== 'pending' || !svc.answerableStatus663(ctx.app)) return failPage(res, 'gone', lang);
    const base = `${req.baseUrl}/`;
    const sign = (answer) => encodeURIComponent(svc.signOfferLink({ applicationId: v.applicationId, providerId: v.providerId, index: v.index, answer }));
    return page(res, 200, {
      lang,
      title: t.pageTitle,
      lines: [t.intro],
      rows: text().rowsFor({ lang, post: ctx.post, serviceType: ctx.app.serviceType, view: ctx.view }),
      acceptAction: `${base}${sign('accept')}`,
      declineAction: `${base}${sign('decline')}`,
      acceptLabel: t.accept(m(ctx.view.newNet)),
      declineLabel: t.decline,
    });
  } catch (e) {
    logger.error('[priceOffer2211] GET', e);
    return failPage(res, 'error', browserLang(req));
  }
});

router.post('/:token', async (req, res) => {
  try {
    const svc = require('../services/priceOffer2211');
    const v = svc.verifyOfferLink(req.params.token);
    if (!v.ok) return failPage(res, v.reason, browserLang(req));
    const ctx = await svc.loadForAnswer(v);
    if (!ctx.ok) return failPage(res, ctx.reason, browserLang(req));
    const lang = await langFor(req, ctx.app);
    const r = await svc.respond({ applicationId: v.applicationId, providerId: v.providerId, index: v.index, answer: v.answer });
    if (!r.ok) return failPage(res, r.reason, lang);
    // 21/12 (ZOE) — réponse par le lien de l'e-mail (sans session) : « X te propose un prix » passe en lue tout de suite.
    try { require('../services/notificationAutoRead664').scheduleAutoRead664({ userId: String(v.providerId) }); } catch (_) { /* au mieux */ }
    const t = text().L(lang);
    const m = (n) => text().money(n, r.view.currency, lang);
    if (r.answer === 'declined') return page(res, 200, { lang, title: t.thanksNo });
    // 29/12/2026 — demande introuvable, masquée ou fermée (état lu AVANT la réponse) : une proposition DÉJÀ acceptée
    // (seul cas où la réponse est encore « acceptée » ici) ne réaffiche pas ses montants. La réponse n'a pas changé.
    if (ctx.closed2912) return failPage(res, 'gone', lang);
    return page(res, 200, { lang, title: t.thanksYes(m(r.view.amount), m(r.view.newNet)), lines: [t.ownerTold] });
  } catch (e) {
    logger.error('[priceOffer2211] POST', e);
    return failPage(res, 'error', browserLang(req));
  }
});

module.exports = router;
