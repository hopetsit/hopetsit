const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const pinoHttp = require('pino-http');
const logger = require('./utils/logger');
const sentry = require('./utils/sentry');
sentry.init();
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');

const authRoutes = require('./routes/authRoutes');
const healthRoutes = require('./routes/healthRoutes');
const userRoutes = require('./routes/userRoutes');
const petRoutes = require('./routes/petRoutes');
const sitterRoutes = require('./routes/sitterRoutes');
const walkerRoutes = require('./routes/walkerRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const postRoutes = require('./routes/postRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const conversationRoutes = require('./routes/conversationRoutes');
const taskRoutes = require('./routes/taskRoutes');
const blockRoutes = require('./routes/blockRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const pricingRoutes = require('./routes/pricingRoutes');
const adminRoutes = require('./routes/adminRoutes');
const ibanRoutes = require('./routes/ibanRoutes');
// Session v18.2 — owner "Mes paiements" endpoints (list/add/delete cards,
// payment history).
const ownerPaymentsRoutes = require('./routes/ownerPaymentsRoutes');
// v23.1 — auto-facturation : Mes Réservations → onglet Factures.
const invoiceRoutes = require('./routes/invoiceRoutes');
const adminInvoiceRouter = require('./routes/invoiceRoutes').adminRouter;
// v18.9.3 — donations vers le compte HoPetSit (3 profils).
const donationRoutes = require('./routes/donationRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const walkRoutes = require('./routes/walkRoutes');
const termsRoutes = require('./routes/termsRoutes');
const privacyPolicyRoutes = require('./routes/privacyPolicyRoutes');
const reportRoutes = require('./routes/reportRoutes');
const boostRoutes = require('./routes/boostRoutes');
const mapPoiRoutes = require('./routes/mapPoiRoutes');
const mapReportRoutes = require('./routes/mapReportRoutes');
const mapBoostRoutes = require('./routes/mapBoostRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const chatAddonRoutes = require('./routes/chatAddonRoutes');
const friendRoutes = require('./routes/friendRoutes');
// v23.1.353 — refonte PawSpot : spots communautaires + PawPoints + abo.
const pawSpotRoutes = require('./routes/pawSpotRoutes');
// v561 — version minimale / actuelle de l'app (mise à jour dans l'app).
const appVersionRoutes = require('./routes/appVersionRoutes');
// v20.0.8 — in-app "Signaler un bug" from 3 profiles, emails hopetsit@gmail.com.
const bugReportRoutes = require('./routes/bugReportRoutes');
// v402 — Chantier 2 : codes promo (redemption user). 100% additif.
const promoRoutes = require('./routes/promoRoutes');
// v576 — mesure d'audience du site (maison, sans cookie ni donnée
// personnelle). Route publique + agrégats admin.
const siteEventRoutes = require('./routes/siteEventRoutes');
const siteAnalyticsAdminRouter = require('./routes/siteEventRoutes').adminRouter;
const {
  authLimiter,
  signupFlowLimiter,
  isSignupFlow,
  sensitiveLimiter,
  adminLimiter,
  readsApart657,
} = require('./middleware/rateLimiters');
// 657 — lectures comptées à part du quota « sensible » (20 / min / IP, partagé entre tous ces routeurs). Voir
// middleware/rateLimiters. Écritures et paiements : inchangés. Coupe-circuit READ_LIMIT_657=off.
// ZOE 07/12 : « i » — Express route sans tenir compte de la casse ; « /PAYMENT-STATUS » atteint le même contrôleur.
const bookingsLimiter657 = readsApart657({ sensitiveGet: [/\/payment-status\/?$/i] }); // interroge le prestataire de paiement
const readsLimiter657 = readsApart657();

// v532 — aiguillage du rate-limit sous /auth : le tunnel d'inscription
// (signup / verify / resend-code) a sa propre limite, plus large, pour ne pas
// éjecter en 429 un utilisateur qui corrige simplement son code OTP.
const authRateLimit = (req, res, next) =>
  (isSignupFlow(req) ? signupFlowLimiter : authLimiter)(req, res, next);

const app = express();

// v23.1 part 128 — Phase 4 audit P4-9 : Render route via load balancer.
// Sans trust proxy, req.ip = IP du LB → rate-limit global pour tout
// internet (1 attaquant peut bloquer les login de tout le monde). Avec
// trust proxy=1, Express lit X-Forwarded-For en respectant le 1er hop
// (Render LB) et utilise l'IP du vrai client en aval pour le bucket
// rate-limit. C'est CRITIQUE pour express-rate-limit fonctionnel.
app.set('trust proxy', 1);
// 27/12/2026 (BOB, ordre de Daniel « corrige que tout soit nickel ») — mesuré en ligne : avec `trust proxy = 1`,
// req.ip était l'adresse du RELAIS de l'hébergeur (Cloudflare), pas celle de la personne : les limites « par adresse »
// étaient étalées sur plusieurs compteurs et partagées entre inconnus. Ce middleware pose dans req.ip l'adresse du
// client dite par le relais (CF-Connecting-IP, refusé par le relais quand c'est le client qui l'envoie), seulement
// quand la demande arrive bien par ce relais. Détail et mesure : utils/clientIp2712. Coupe-circuit : CLIENT_IP_2712=off.
app.use(require('./utils/clientIp2712').clientIpMiddleware2712);

// Configure helmet with CSP + HSTS strict.
app.use(helmet({
  // v23.1 part 128 — Phase 4 audit P4-8 : HSTS strict (1 an + subdomains
  // + preload), au cas où helmet default change.
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'", // Allow inline scripts for test pages
      ],
      scriptSrcAttr: ["'unsafe-inline'"], // Allow inline event handlers (onclick, etc.)
      styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles
      imgSrc: ["'self'", "data:", "https:"], // Allow images from any HTTPS source
      connectSrc: [
        "'self'",
      ],
      frameSrc: ["'self'"], // Allow iframes
    },
  },
}));
// CORS whitelist from ALLOWED_ORIGINS env var (comma-separated).
// Requests without an Origin header (native mobile apps, curl, server-to-server) are allowed.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// v22.1 — auto-allow le propre domaine du backend (Render expose RENDER_EXTERNAL_URL).
// Sinon le dashboard admin servi depuis /admin sur le même domaine est bloqué
// par CORS quand il fetch /auth/admin/login (browser envoie un Origin header
// même pour same-origin POST).
const renderOwnUrl = (process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
if (renderOwnUrl && !allowedOrigins.includes(renderOwnUrl)) {
  allowedOrigins.push(renderOwnUrl);
}

// v576 — le site public envoie sa mesure d'audience (POST /site-events) depuis
// hopetsit.com ET www.hopetsit.com. Ces deux origines sont déjà censées être
// dans ALLOWED_ORIGINS (le site appelle l'API pour le login) ; on les ajoute
// par sécurité pour qu'une variable d'env incomplète ne fasse pas tomber la
// mesure en erreur CORS.
for (const publicSiteOrigin of ['https://hopetsit.com', 'https://www.hopetsit.com']) {
  if (!allowedOrigins.includes(publicSiteOrigin)) allowedOrigins.push(publicSiteOrigin);
}

// 10/11 (BOB) — page « toujours libre ? » (routes/sitterFree1011) : c'est une page servie par CE serveur, dont le
// bouton renvoie un formulaire au même serveur. Certains navigateurs (politique « no-referrer », navigateur intégré
// d'une messagerie) envoient alors « Origin: null » : le filtre CORS ci-dessous répondait 500 et la réponse du
// gardien était perdue. Le droit d'agir vient du jeton signé dans l'adresse (aucun cookie, aucune session) : sur ce
// chemin seulement, une origine « null » est traitée comme une requête sans origine.
const SITTER_FREE_PATH = /^(?:\/api\/v1)?\/sitter-free\//;
// 2211 — même règle, même raison, pour la page de réponse « Proposer mon prix » (routes/priceOffer2211).
const PRICE_OFFER_PATH = /^(?:\/api\/v1)?\/price-offer\//;
app.use((req, res, next) => {
  if (req.headers.origin === 'null' && (SITTER_FREE_PATH.test(req.path) || PRICE_OFFER_PATH.test(req.path))) delete req.headers.origin;
  next();
});

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // v22.1 — fallback : si l'origin matche notre RENDER_EXTERNAL_URL ou
    // se termine par .onrender.com, on l'autorise (cas du dashboard admin
    // servi depuis le même backend).
    if (
      renderOwnUrl && origin === renderOwnUrl
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  maxAge: 86400, // 667 — le navigateur garde l'autorisation un jour : un aller-retour de moins à chaque appel du site
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}));

// v21 — Airwallex webhook. Raw body required so the HMAC signature can be verified
// against the exact bytes Airwallex signed.
const { handleAirwallexWebhook } = require('./controllers/airwallexWebhookController');
app.post(
  '/webhooks/airwallex',
  express.raw({ type: 'application/json' }),
  handleAirwallexWebhook,
);

// 0511 (BOB, ordre de Daniel) — Meta « leadgen » : contact de la pub créé à la seconde (routes/metaLeadgen0511).
// express.json avec le corps brut gardé pour la signature X-Hub-Signature-256 (si un secret est configuré).
app.use('/webhooks/meta-leadgen', express.json({ limit: '1mb', verify: (req, res, buf) => { req.rawBody = buf; } }), require('./routes/metaLeadgen0511'));

// v23.1 part 36 — Persona KYC webhook. Same pattern : raw body for HMAC verify.
// v503 — Apple App Store Server Notifications V2 (renouvellements /
// remboursements des abonnements IAP iOS). Body JSON { signedPayload } : le
// JWS est signé Apple (chaîne x5c vérifiée dans appleIapService) → pas de
// HMAC sur les bytes bruts, express.json suffit. TOUJOURS répondre 200 vite
// (sinon Apple retente) ; le résultat du traitement part dans les logs.
// URL à saisir dans App Store Connect (Production ET Sandbox, version 2) :
//   https://hopetsit-backend.onrender.com/webhooks/apple-iap
app.post(
  '/webhooks/apple-iap',
  express.json({ limit: '1mb' }),
  async (req, res) => {
    try {
      const signedPayload = req.body?.signedPayload;
      if (!signedPayload) return res.status(200).json({ ok: true, ignored: true });
      const { handleNotification } = require('./services/appleIapService');
      const out = await handleNotification(String(signedPayload));
      return res.status(200).json({ ok: true, ...out });
    } catch (e) {
      require('./utils/logger').error('[webhooks/apple-iap]', e);
      return res.status(200).json({ ok: false });
    }
  },
);

const { personaWebhook, diditWebhook } = require('./controllers/kycController');
app.post(
  '/webhooks/persona',
  express.raw({ type: 'application/json' }),
  (req, res, next) => {
    // Make the raw body available as both Buffer (for HMAC) and parsed JSON.
    req.rawBody = req.body instanceof Buffer ? req.body.toString('utf8') : '';
    try { req.body = req.rawBody ? JSON.parse(req.rawBody) : {}; } catch (_) { req.body = {}; }
    next();
  },
  personaWebhook,
);

// v510 — Didit KYC webhook (remplace Persona dès que les env vars DIDIT_*
// sont configurées). Même pattern : bytes bruts pour la vérif HMAC
// (X-Signature + X-Timestamp). URL à mettre dans la console Didit :
//   https://hopetsit-backend.onrender.com/webhooks/didit
app.post(
  '/webhooks/didit',
  express.raw({ type: 'application/json' }),
  (req, res, next) => {
    req.rawBody = req.body instanceof Buffer ? req.body.toString('utf8') : '';
    try { req.body = req.rawBody ? JSON.parse(req.rawBody) : {}; } catch (_) { req.body = {}; }
    next();
  },
  diditWebhook,
);

// 655 (06/12/2026, ordre de Daniel) — journal de l'app : route PUBLIQUE, montée AVANT le lecteur JSON global (25 Mo)
// pour lire elle-même au plus 64 ko ; répond toujours 204 (routes/appLog655, services/appLog655).
app.use(['/api/v1/app-log', '/app-log'], require('./routes/appLog655').publicRouter);

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// v20.0.7 — Serve admin_dashboard.html from the repo root so every Render
// deploy auto-updates the admin page. No more "admin is cached" issues.
// The file lives at <repo>/admin_dashboard.html; backend/src/app.js is 3
// levels deep so we go up ../../..
const ADMIN_HTML_PATH = path.join(__dirname, '..', '..', 'admin_dashboard.html');
// v23.1.287 — deploy marker. Bumped on every admin push so we can verify which
// build is actually LIVE on Render (GET /__build). If /__build still returns an
// old value after a push, Render did not redeploy (auto-deploy off / build
// filter / failed deploy) — not a code problem.
// ⚠️ ADA 23/09 : Render ne redéploie QUE si un fichier de backend/ change. Une publication
// de admin_dashboard.html seul (ex. aedfaab, traduction EN/ES) reste invisible en ligne :
// toucher ce fichier. Garder un numéro en chiffres seuls (le contrôle de la page lit /v(\d+)/).
const ADMIN_BUILD = 'v676'; // 676 (01/01/2027, BOB, ordre ecrit de Daniel) : securite des comptes, une conversation par personne, conversation HoPetSit, rencontre « Chez moi ». Avant : // 675 (22/12, BOB) : pastille « inscrits réels » à côté du titre du tableau de bord ; repère remis au niveau du serveur 675 (anti double crédit, audit R11) — les pages restées en mémoire se rechargent seules. — 671 (20/12) : après un paiement plus aucun autre candidat proposé, numéros mélangés masqués. — 670 (20/12) : texte du chat rendu, portefeuille sans doublon, numéros masqués. — 669 (19/12) : aide du chat, messages dans l'app, code de remise envoyé, versement à la main. — 668 (18/12) — 666 (14/12, Daniel) : identité officielle dans l'app (icône, couleurs, nouveau menu), moyen de paiement gardé sur la réservation (paidClaim661.method : googlepay, applepay, card). — 665 (14/12, essai de Daniel sur son téléphone) : postuler sans tarif (RATE_LATER_665), le gardien / promeneur propose son prix (PROVIDER_PRICE_665, POST /applications/:id/my-price), choix Google Pay ou Apple Pay puis carte (/airwallex/pay-options, /airwallex/intent-status). — 664 (13/12, essai de Daniel sur deux téléphones) : réglage « E-mail oui / non » dans les notifications (notificationPrefs.email), notification lue toute seule quand l'action est faite (notificationAutoRead664, NOTIF_AUTOREAD_664=off pour couper), étapes d'un dossier en « sensible au temps » sur iPhone (PUSH_URGENCY_664), taux de commission lu dans l'autre rôle (plus de 404), journal de l'app : « à traiter » d'abord, comptes suspendus excusés, campagne de mise à jour 664. — 663 (12/12, essai de Daniel sur deux téléphones) : alertes « nouvelle demande » à 100 km envoyées aussi aux comptes staff, texte avec le créneau, trace des push (GET /admin/push-trace-663), avis générique après déconnexion ; « Proposer un autre prix » : heure de départ lue comme un instant réel, négociable jusqu'à la fin du créneau, avant et après le choix tant que rien n'est payé ; départ déjà passé refusé ou recalé (pastStart663) ; position et ville qui suivent le téléphone, demandes visibles et candidature jusqu'à 250 km, signaux PawMap sans alerte ; accueil : messages non lus (GET /home663/unread) ; un seul push au paiement ; alerte admin sur un écart de montant (GET /admin/amount-alerts-663). — 662 (11/12 matin, retours de Daniel sur la 661 installée) : zéro gris, accueil propriétaire et page Publier repensés, une action finie ne reste plus sur l'accueil, « Mes gains » ouvre le wallet, plus de « Virement email », comptes bancaires multiples allumés par défaut (MULTI_IBAN_661=off pour couper). — 661 (11/12) : « demande, accord, paiement au plus simple » — le propriétaire fixe le prix de sa demande (OWNER_PRICE_661 ; app, site /demande et /posts/create), proposition de prix à la hausse comme à la baisse, une seule notification par proposition ; paiement : une seule prise de main entre l'app et le webhook (plus d'e-mails / notifications en double), double appui sur « Payer » sans seconde intention, lecture du format data.object du webhook derrière AIRWALLEX_WEBHOOK_OBJECT_661 (éteint) ; rendez-vous : meeting661 (lieu, adresse, téléphones après paiement), rendez-vous sans heure = code accepté tout le jour même (rdvDay661), textes de notification alignés sur l'app ; plusieurs comptes bancaires (/bank-accounts, MULTI_IBAN_661 éteint) + /bank-accounts/admin/all ; « Vus récemment » : retirer / tout effacer / restaurer ; admin : onglets PawFollow / PawSpot accélérés. — 660 (09/12) = 660 (09/12) = 659 + bandeau PawMap qui ne coupe plus son texte (ZOE). 659 (09/12) : cahier « PawMap, notifications, direct » — grammaire de statut commune et notifications par étape (titre = action), carte Accueil « Paiement confirmé » → code, Montant payé, Mon portefeuille / Mes factures, PawMap : nouvelle annonce près de toi + candidats de mon annonce (GET /pawsignals0912/…), direct de promenade arrêté par le serveur après 3 h sans activité (POST /walks/:id/resume, GET /walks/pawmap), comptes bancaires internationaux (US, KR, JP, CA, AU, GB, CH, PL, SEPA ; GET /admin/bank-schema-0912), refus de retrait avec code. — 658 (08/12) : essai réel de Daniel — Réservations en un seul endroit (prochaine étape par personne), récapitulatif du prix (GET /bookings/:id/price-summary), Paiements et reçus, Mes gains, « Écrire à » + contexte de discussion, accueils et profils par rôle, code de remise sans clavier qui cache le bouton. — 657 (07/12) : vitesse — lectures groupées (/bookings/my 4,7 → 0,85 s au banc), pagination facultative, temps par route (GET /admin/perf-657), limite de lecture par compte, vidéos de l'animal en envoi direct (60 s / 60 Mo) + nettoyage, photos mortes, journal (cause, une ligne par message, connexions Apple / Google), contactsFreeUntil. — 656 (07/12) : galerie de l'animal (supprimer depuis la photo ouverte, bouton Fermer), prestataire payé depuis Réservations (écrire, préférés, noter), raccourci wallet, heures « à 8 h », date du vermifuge, messages plus clairs, préférés visibles tout de suite. — 654 (04/12) : paiement et notifications — e-mail à confirmer sans impasse, paiement échoué et annulations annoncés, demande d'avis, promeneur, journal des refus de paiement (GET /admin/payment-attempts-0412), webhook rejouable · 653 (04/12) : « Où es-tu ? » — pays visible et modifiable, code postal ou ville, recherche dans le pays choisi seulement (GET /geo/place), lieu retenu envoyé tel quel (place653) · 652 (02/12) : « Ta demande » — ville affichée dès le code postal (GET /geo/postal), oublis tous signalés d'un coup, « Demande publiée » selon le nombre de gardiens prévenus · 651 (01/12) : photo de profil dans les pastilles de la PawMap, corrections des échanges (ZOE 30/11) · 650 (30/11) : prénom demandé, Google / Apple = preuve de la boîte (/auth/email-first/social), « C'est bien là ? » (409 POSTAL_ELSEWHERE), ville renvoyée, position et prénom du compte · 649 (29/11) : publier d'abord sans compte (« De quoi as-tu besoin ? »), tuile « Publier ma demande », code postal introuvable refusé pour l'app · 648 (28/11) : notification « publie ta demande » → formulaire de publication (push et cloche) · 647 (27/11) : lien e-mail → app connectée sur ses demandes · 646 (25/11) : gardiens — « tarif à venir » : candidature sans prix par jour acceptée, ajout du prix en 3 gestes, plus de gain « heure × 8 », demandes de visite à domicile visibles, refus du serveur en clair · 645 (24/11) : candidats — repères « Le plus proche » / « Le moins cher », détail du prix par jour, demandes limitées à 100 km · 644 (22/11) : candidats — proposer mon prix, lui parler avant, réserver et payer plus tard, ajoute ta photo · 643 (17/11) : inscription « e-mail d'abord » dans l'app (code avant la suite, aucun compte avant le bon code), flèche des barres PawMap plus facile · 642 (11/11) : PawMap — pastille PawBoost visible à tous les zooms (hors des groupes, posée à côté), amis 40 px, « Moi » à la taille d'un ami ; position en direct (portée, précision invalide, service de fond) ; accueil : bouton Publier sur petits écrans, pastille de rôle, textes en gros caractères.
// avant :
const _ADMIN_BUILD_612 = 'v612'; // 612 (PAM, 04/10) : admin — rangs Chiot → Légende à la place des anciens badges
// 02/10/2026 (ADA) — marqueur de déploiement de l'admin : le changer force Render à
// redéployer quand seul admin_dashboard.html a bougé (ADMIN_BUILD reste celui de l'app).
const ADMIN_DEPLOYED_AT = '2026-12-28T04:10'; // 28/12 (BOB, demande de Daniel) : onglet Pilotage › « Performance & Conversion » (GET /admin/perf2512 : acquisition, tunnel des propriétaires, activité et fidélisation, rentabilité de la publicité ; dépenses publicitaires saisies ou importées), FR / EN / ES. — 27/12 (BOB, Daniel bloqué à la connexion) : l'écran de connexion dit « trop d'essais, attends N min » sur un 429 au lieu de « identifiants invalides » ; avant : 22/12 (ADA, demande de Daniel) : pastille « N inscrits réels » à droite du titre du tableau de bord (personnes uniques = users.people de GET /admin/stats, profils = users.total ; rien n'est recalculé dans la page), FR / EN / ES ; source refonte_v4/v4/v4.js remise au niveau de la page en ligne (carte « Retirer mes bénéfices » de FLO, écrite le 21/12 dans le bloc généré). — 21/12 (BOB, accord de Daniel) : ADMIN V4 PUBLIÉE — nouvelle administration complète (retour arrière : ?v4=0). — 21/12 (ADA, branche admin-v4, NON publiée) : V4 lot 4 — Carte et communauté, Croissance, Modération et support, Réglages (brouillons de messages, confirmations d'envoi et de publication, sanctions avec motif, litiges en montants séparés, journal masqué). — 21/12 (ADA, branche admin-v4, NON publiée) : V4 lot 2 — Membres et Prestations (fiches, motifs obligatoires pour débloquer / masquer / remettre en ligne, pièce d'identité hors liste, vraie devise des réservations). — 21/12 (ADA, branche admin-v4, NON publiée) : refonte V4 lot 1 — menu en 8 sections, titres et questions, fiche latérale, filtres actifs, états, section Pilotage, polices et images servies par /admin-assets. — 21/12 (FLO, Daniel) : « Retirer mes bénéfices société » = 3 montants justes (retirable maintenant, attend pour les prestataires, attend pour toi), sources séparées. — 21/12 (BOB, 672) : retraits « attend le règlement Airwallex · prévu ~JJ/MM », réservations sources et compte masqué. — 20/12 (BOB, Daniel) : pop-up Android / Apple, « Envoyer » toujours actif, on voit qui recevra ; bouton mail test. — 19/12 au soir (BOB, Daniel) : écrire un message de HoPetSit dans une conversation. — 19/12 (BOB, Daniel) : rencontre gratuite lisible dans Chat, en langue de l'admin. — 18/12 à 22 h 30 (BOB, Daniel) : « Qui a mis à jour l'app » dans Utilisateurs. — 18/12 à 21 h 45 (BOB, Daniel) : ses pages de tous les jours en haut du menu, pages Utilisateurs et Chat plus claires. — 18/12 au soir (BOB, Daniel) : page « Avis et classement » avec les noms des 3 rôles, 1re de Modération et support. — 18/12 (BOB, 667) : page Rendez-vous, totaux par devise, case « Demandes du jour ». — 17/12 au soir (BOB, Daniel) : case « Demandes du jour » dans Demandes publiées. — 16/12 (BOB, demande de Daniel) : réservations directes visibles et comptées dans « Ont payé ».
// // 15/12 soir (BOB, accord de Daniel) : messages suspects = aussi le même message envoyé en masse sans demande publiée. — 15/12 (BOB, Daniel) : bandeau « Aujourd'hui » aussi dans Inscrits, Demandes, Avec un candidat, Ont payé. — 15/12 (BOB, Daniel) : « Aujourd'hui » (montant et ventes du jour) dans les 3 cartes d'argent. — 15/12 (BOB, Daniel : « identité, transactions et boutique séparées d'un clin d'œil ») : 3 cartes d'argent dans L'essentiel. — 14/12 matin (build 666) : pastille v666, « Moyen de paiement » = Google Pay, Apple Pay ou carte. — 14/12 nuit (build 665, Daniel : « que on voit les négociations dans demandes publiées ») : négociations des deux côtés (propriétaire, gardien, promeneur) dans Demandes publiées et dans le parcours. — 13/12 soir (build 664) : pastille v664. — 11/12 matin (build 662) : pastille v662. — 11/12 nuit (build 661) : pastille v661, page Virements IBAN « Tous les comptes bancaires (compte par compte) », onglets PawFollow / PawSpot accélérés. — 09/12 17 h 15 (BOB, Daniel : « Vérification IBAN, c'est toujours la même ») : comptes rangés du plus récent au plus ancien, colonne « Enregistré le », badge « Nouveau », résumé chiffré. — 09/12 16 h 30 (BOB, Daniel : « vérifie que les ajouts d'IBAN sont à jour ») : page Virements IBAN, liste limitée à 300 gardiens → 1000 (9 IBAN sur 39 étaient invisibles). — 09/12 après-midi (Daniel : « rajoute-moi l'historique de remise de l'animal, fais un onglet ») : onglet « Remises de l'animal » (Réservations), GET /admin/handovers. — 09/12 2 h 45 : 09/12 2 h 45 : carte « Ont payé » = liste des paiements de test (montant, jour, heure). 2 h 15 (Daniel : « 3 paiements test en haut, 2 en bas ») : « Ont payé » = 7 derniers jours, « Aujourd'hui » = payées en test aujourd'hui, « Hier » + N en test. — 09/12 midi : build 659, « Ont payé » = paiements de test sur 7 jours (3, plus 2), compte bancaire pays · type · devise (IBAN, Virements), schéma Airwallex par pays. — 09/12 nuit (Daniel : « 2 paiements test faits et ce n'est pas à jour ») : comptes équipe (isStaff) = test partout, tests visibles sur Portefeuilles avec badge, tuile Revenus sans les tests, dates de réservation lisibles. — 08/12 soir (Daniel : « Paiements & payouts à refaire ») : page Paiements en 5 onglets, trajet de l'argent, versements et retraits lisibles. — 08/12, 23 h 30 (Daniel : « améliore la page revenus et commission ») : héros solde retirable + bouton Retirer, tableau des commissions par transaction. — 08/12, 23 h (essai réel de Daniel) : Portefeuilles = historique complet des retraits (tous statuts) + gagné / retiré par prestataire. — 08/12, 22 h 30 (essai réel de Daniel) : « Ont payé » montre aussi les paiements des comptes de test (+ N), page Demandes publiées et ligne du jour idem. — 08/12 21 h : Paiements = nom du promeneur (plus « Unknown ») + pastille « test interne », tableau de bord « + N test interne » sur les réservations payées. — 07/12 07/12 (BOB, Daniel : « fais toute la liste ») : build 657, carte « Temps de réponse », photos mortes, vidéos 657, connexions Apple / Google. — 06/12, 23 h 45 (PAM, signal BOB) : build 656, pastille v656. — 06/12 après-midi (BOB, Daniel : « les 23 erreurs ») : journal de l'app, pastilles « Connexion du téléphone » et « Étape normale » (plus comptées « à traiter ») · 06/12 (BOB, Daniel : « crée le journal de l'app ») : page « Journal de l'app » (Modération et support) + carte dans À traiter, contrôle ZOE (plafond global, vie privée, phrases claires) · 05/12 soir (BOB, Daniel) : build 655, carte « Vidéos de présentation » (page Signalements) + compteur dans À traiter · 05/12 après-midi (BOB, Daniel) : page Chat — fils sans message (candidatures) rangés à part · 05/12 (BOB, Daniel) : Demandes publiées — demande « pour aujourd'hui » plus jamais dite expirée (Derek), top 10 rétractable · 04/12 soir (BOB) : build 654, lot paiement + notifications · 04/12 (BOB) : build 653, route /geo/place · 02/12 (PAM) : build 652, route /geo/postal · 01/12 soir (BOB) : build 651 · 01/12 après-midi (BOB) : bouton « Relancer les propriétaires » en haut · 01/12 (BOB) : Demandes publiées, bouton « Relancer » par demande + « Relancer tous » · 30/11 midi (BOB) : carte « Idées des utilisateurs » dans À traiter · 30/11 (BOB) : build 650 · 29/11 (BOB) : build 649 · 28/11 (PAM) : build 648 · 27/11 (PAM) : build 647 · 27/11 (BOB) : Demandes publiées = « en cours » par défaut + Historique, état « commencée » · 25/11 soir (PAM) : build 646 · 24/11 soir (PAM) : build 645 · 24/11 (BOB) : Demandes publiées, négociations de prix visibles + top 10 sans gardes commencées · 23/11 soir (BOB) : tableau de bord en 4 onglets, Demandes publiées en cartes · 23/11 (BOB) : tableau de bord et Demandes publiées plus clairs (habillage seul) · 22/11 (BOB) : v644 · 18/11 (BOB) : tableau de bord, identités vérifiées (offertes / payées 3 €) · 17/11 (BOB) : version v643 · 17/11 (BOB) : alerte « messages suspects » dans À traiter + page Chat · 16/11 (BOB) : page Demandes publiées en vue « ventes » (étapes jusqu'au paiement, ce qui bloque) · 10/11 (BOB) : bouton de la page « toujours libre ? » réparé (erreur à l'appui : origine « null » refusée) · 10/11 (BOB) : « toujours libre ? » aussi aux gardiens à l'e-mail non validé (accord Daniel) · 10/11 (BOB) : motif des envois « gardien libre » non partis ; 10/11 (ADA) : tableau de bord, demandes publiées, inscriptions redessinés ; 09/11 (ADA) : demandes pub (entonnoir 8 étapes + liste), pastille « Véhiculé », bloc « gardien libre → payer », horaires / sans voiture dans le parcours ; 05/11 (BOB) : frise des demandes droite (étapes 4 « sautée » et 2) ; 31/10 soir (ADA) : tuile « Propriétaires revenus », « A l'app » par personne, relance « posez vos dates » ; avant 26/10 (ADA, décision de Daniel) : « vrai dernier retour du propriétaire » (scripts exclus), « a ouvert ses candidats », « a l'app » dans Demandes publiées
const noAdminCache = (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('X-Admin-Build', ADMIN_BUILD);
  res.setHeader('X-Admin-Deployed', ADMIN_DEPLOYED_AT);
  next();
};
app.get(['/admin', '/admin.html', '/admin_dashboard.html'], noAdminCache, (req, res) => {
  res.sendFile(ADMIN_HTML_PATH, (err) => {
    if (err) res.status(404).send('admin_dashboard.html not found in repo root');
  });
});
// 21/12/2026 (ADA, refonte admin V4) — polices Poppins (licence OFL) et images officielles (logo, Rex) de l'admin,
// servies depuis <repo>/admin_assets (liste fermée, voir routes/adminAssets2112.js). Même origine que /admin.
app.use('/admin-assets', require('./routes/adminAssets2112'));
// Dead-simple deploy probe: open this URL in a browser. If it shows the current
// build (v287) the new backend is live; if it 404s or shows an old value, the
// deploy has not gone through yet.
app.get('/__build', (req, res) => {
  res.type('text').send(`HoPetSit admin build ${ADMIN_BUILD}`);
});
// Sprint 8 step 5 — structured request logger (pino-http) with reqId + duration.
// 23/12/2026 (BOB) — plus aucun jeton dans ce journal : les en-têtes secrets (Authorization, Cookie, clés,
// signatures) sont masqués par le `redact` du logger (utils/logger.js), et `serializers.req` masque les jetons que
// porte l'adresse (paramètre ?token=, code de vérification, lien signé). Le reste de la ligne est inchangé.
// Quoi et pourquoi : utils/logRedact2312.js. Test : tests/logRedact2312.test.js.
app.use(pinoHttp({
  logger,
  serializers: { req: require('./utils/logRedact2312').maskRequest },
  autoLogging: { ignore: (req) => req.url === '/health' },
}));

// Sprint 8 step 4 — Swagger UI is public in dev, protected by SWAGGER_AUTH_TOKEN in prod.
const swaggerGuard = (req, res, next) => {
  if (process.env.NODE_ENV !== 'production') return next();
  const expected = process.env.SWAGGER_AUTH_TOKEN;
  const provided = req.headers['x-swagger-auth'];
  if (!expected) return res.status(404).end();
  if (provided === expected) return next();
  res.set('WWW-Authenticate', 'Header realm="swagger"');
  return res.status(401).json({ error: 'Swagger access denied.' });
};
app.use(
  '/api-docs',
  swaggerGuard,
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'PetsInsta API Documentation',
  })
);

// Sprint 8 step 9 — API versioning. All routes are mounted under /api/v1
// AND also aliased at the root for 6-month backwards compatibility. The
// alias logs a deprecation warning; Airwallex webhook stays at /webhooks because
// it needs raw body processing.
// 607 (NEO, 02/10) — une « ville » e-mail / lien / numéro / > 60 car. est refusée
// à l'inscription et à la modification du profil (400 CITY_INVALID, 9 langues).
app.use(require('./middleware/cityGuard607').cityGuard607);

// 655 (06/12, BOB) — réservations, candidatures, conversations : le nom de l'autre partie
// sort en « Prénom X. » tant que rien n'est payé entre les deux (services/bookingNames655).
const namesMw655 = require('./services/bookingNames655').namesMiddleware655;
const versionedRoutes = [
  { path: '/health', mw: [], router: healthRoutes },
  // v23.1 part 229 — Daniel : "chat revient erreur 403 cherche en
  // profondeur". Endpoint diagnostic qui retourne JSON exhaustif sur
  // POURQUOI un user est bloque (chaque step du bypass + verdict final).
  // Aussi /diagnostic/version pour confirmer quel commit est deploye.
  { path: '/diagnostic', mw: [], router: require('./routes/diagnosticRoutes') },
  // 0611 (LEO, ordre de Daniel) — lien par e-mail SANS mot de passe pour un propriétaire sans session (routes/ownerMagicLink0611). Monté AVANT /auth (sinon authRateLimit compterait la demande).
  { path: '/auth/owner-link', mw: [sensitiveLimiter], router: require('./routes/ownerMagicLink0611') },
  { path: '/auth', mw: [authRateLimit], router: authRoutes },
  { path: '/users', mw: [], router: userRoutes },
  { path: '/pets', mw: [], router: petRoutes },
  { path: '/sitters', mw: [], router: sitterRoutes },
  { path: '/walkers', mw: [], router: walkerRoutes },
  { path: '/bookings', mw: [bookingsLimiter657, namesMw655], router: bookingRoutes },
  { path: '/posts', mw: [], router: postRoutes },
  // v402 — Chantier 2 : redemption code promo (l'app l'appellera plus tard).
  { path: '/promo', mw: [], router: promoRoutes },
  // v576 — beacon d'audience du site public. Route ouverte (aucun compte
  // requis), sans cookie, qui répond toujours 204 : validation, filtrage des
  // robots et limitation de débit sont dans le routeur.
  { path: '/site-events', mw: [], router: siteEventRoutes },
  // 26/10 (ADA, décision de Daniel) — repère « le propriétaire a ouvert ses candidats » (site + app).
  { path: '/owner-signals', mw: [], router: require('./routes/candidatesView2610') },
  // 21/12 (LEO, contrat BOB, ordre de Daniel) — « Qu'est-ce qui vous retient ? » (GET/POST /owner-signals/hesitation ; HESITATION_2112=off pour couper).
  { path: '/owner-signals', mw: [], router: require('./routes/hesitation2112') },
  // 09/12 (PAM, lot G) — PawMap : nouvelles annonces près de moi + candidats de mon annonce (floutés).
  { path: '/pawsignals0912', mw: [], router: require('./routes/pawSignals0912') },
  // 663 (PAM, lot ACCUEIL) — accueil : « N gardiens t'ont écrit » (personnes non lues ; HOME_UNREAD_663=off pour couper).
  { path: '/home663', mw: [], router: require('./routes/homeUnread663') },
  { path: '/applications', mw: [namesMw655], router: applicationRoutes },
  { path: '/conversations', mw: [namesMw655], router: conversationRoutes },
  { path: '/team-chat', mw: [], router: require('./routes/teamChat676') }, // 676 — conversation « HoPetSit », côté personne (TEAM_CHAT_676, éteint par défaut)
  // 667 — rencontre gratuite avant de réserver (PRE_MEET_667=on pour l'ouvrir ; éteinte par défaut).
  { path: '/pre-meet667', mw: [], router: require('./routes/preMeet667Routes') },
  { path: '/tasks', mw: [], router: taskRoutes },
  { path: '/blocks', mw: [], router: blockRoutes },
  { path: '/reviews', mw: [], router: reviewRoutes },
  { path: '/uploads', mw: [], router: uploadRoutes },
  { path: '/pricing', mw: [], router: pricingRoutes },
  { path: '/app-version', mw: [], router: appVersionRoutes },
  // v23.1 part 128 — Phase 4 audit P4-20 : rate-limit anti-abus si le
  // token admin est compromis (XSS, phishing).
  // v23.1 part 133 — Phase 7 audit P7-24 : audit log toutes les actions
  // admin write (POST/PUT/PATCH/DELETE). RGPD article 30 + ISO 27001.
  { path: '/admin', mw: [adminLimiter, require('./middleware/auditAdmin').auditAdmin], router: adminRoutes },
  { path: '/sitter', mw: [], router: ibanRoutes },
  // v18.5 — #7 fix : expose IBAN routes sous /walker aussi. Le router
  // ibanRoutes lui-même gère les 2 rôles via requireProviderRole('sitter','walker').
  // Avant v18.5, les walkers tapant PUT /sitter/iban étaient rejetés (404/403),
  // d'où l'erreur "Failed to save" en UI.
  { path: '/walker', mw: [], router: ibanRoutes },
  { path: '/bank-accounts', mw: [], router: require('./routes/bankAccounts661') }, // 661 — plusieurs comptes bancaires (MULTI_IBAN_661, éteint par défaut)
  // v18.2 — owner "Mes paiements" (cartes sauvegardées + historique).
  { path: '/owner/payments', mw: [sensitiveLimiter], router: ownerPaymentsRoutes },
  // v23.1 — auto-facturation pour owner / sitter / walker.
  { path: '/invoices', mw: [], router: invoiceRoutes },
  { path: '/admin/invoices', mw: [], router: adminInvoiceRouter },
  // v576 — agrégats de la page « 📈 Trafic du site » de l'admin. Monté APRÈS
  // /admin : adminRoutes ne connaît pas ce chemin, passe la main, et le
  // rate-limit admin de /api/v1/admin s'applique quand même.
  { path: '/admin/site-analytics', mw: [], router: siteAnalyticsAdminRouter },
  // 607 (ADA, 02/10) — onglet PawPoints de l'admin : chiffres, peluches, Pionniers,
  // liens /s. Lecture seule, requireAdmin dans le routeur (même schéma que ci-dessus).
  { path: '/admin/pawpoints-insights', mw: [], router: require('./routes/adminPawPointsInsights607') },
  // 607 (FLO, 02/10) — vérifications d'identité : vérifiés (méthode), payés non
  // vérifiés, revenus KYC par période. Lecture seule, requireAdmin dans le routeur.
  { path: '/admin/kyc-people', mw: [], router: require('./routes/adminKycRoutes607') },
  // 21/12/2026 (FLO, refonte admin V4) — pages Finances : paiements, affectations, retraits, portefeuilles, boutique,
  // comptabilité, plafond société, journal. Lecture seule (requireAdmin dans le routeur). Voir refonte_v4/FINANCES_SERVEUR.md.
  { path: '/admin/finance-v4', mw: [], router: require('./routes/adminFinanceV4') },
  { path: '/admin/payment-reminder-2910', mw: [], router: require('./routes/adminPaymentReminder2910') },
  // 3010 (ADA, Daniel 30/10) — « Dans l'app » : connectés, actifs 24 h / 7 j, app installée (lecture seule).
  { path: '/admin/app-presence', mw: [], router: require('./routes/adminAppPresence3010') },
  // 09/12 — schéma Airwallex des comptes bancaires par pays (lecture seule).
  { path: '/admin/bank-schema-0912', mw: [], router: require('./routes/adminBankSchema0912') },
  // 3110 (ADA, bug vu par ZOE) — candidatures dont la demande a été supprimée / masquée / fermée : comptage, lecture seule.
  { path: '/admin/applications-3110', mw: [], router: require('./routes/adminApplicationsOrphans3110') },
  // 3110 (ADA, demande de BOB) — réponse support par e-mail depuis l'admin (journal SupportReply3110, bug → in_progress).
  { path: '/admin/support-reply', mw: [], router: require('./routes/adminSupportReply3110') },
  // 607 (ADA, 02/10) — tuiles du tableau de bord de l'admin (lecture seule, comptes de test à part).
  { path: '/admin/dashboard607', mw: [], router: require('./routes/adminDashboard607') },
  // 607 (ADA, 02/10) — « À traiter » : épingles signalées (détail) + action « Masquer », journalisée.
  { path: '/admin/moderation607', mw: [], router: require('./routes/adminModeration607') },
  // 17/11 (BOB, ordre de Daniel) — alerte « messages suspects » : demande de sortir de l'app (Telegram…), paiement hors app.
  { path: '/admin/suspect-messages-1711', mw: [], router: require('./routes/adminSuspectMessages1711') },
  // 18/12 (BOB, accord de Daniel) — son HoPetSit pour les profils restés sur la grenouille, à lancer une fois avec la 668.
  { path: '/admin/notif-sound-1812', mw: [], router: require('./routes/adminNotifSound1812') },
  // 18/12 (BOB, Daniel) — page « Avis et classement » : qui commande, qui garde, qui est le mieux noté (lecture seule).
  { path: '/admin/ranking-1812', mw: [], router: require('./routes/adminRanking1812') },
  // 18/12 (BOB, Daniel) — « Qui a mis à jour l'app » (page Utilisateurs), lecture seule.
  // 19/12 (BOB, Daniel) — téléphones de test de Google reconnus tout seuls (lecture seule).
  { path: '/admin/chat-pause-1912', mw: [], router: require('./routes/adminChatPause1912') }, // 19/12 — comptes suspects en pause
  { path: '/admin/team-chat', mw: [], router: require('./routes/adminTeamChat676') }, // 676 — conversation « HoPetSit », côté équipe (admin seulement)
  { path: '/admin/robots-1912', mw: [], router: require('./routes/adminRobots1912') },
  { path: '/admin/app-updates-1812', mw: [], router: require('./routes/adminAppUpdates1812') },
  // 04/10 (ZOE) — 1re vraie demande : qui a été prévenu, relance sans doublon
  // (simulation par défaut), villes écrites dans une langue étrangère (lecture seule).
  { path: '/admin/requests0410', mw: [], router: require('./routes/adminRequests0410') },
  // 23/12 (BOB, ordre de Daniel : bug de devise d'une gardienne) — remettre la devise d'un profil (simulation par défaut, refus s'il y a de l'argent ou un engagement en cours).
  { path: '/admin/currency2312', mw: [], router: require('./routes/adminCurrency2312') },
  // 663 (lot PUSH, 12/12) — trace des push (résultat Firebase par appareil, raison d'un push sauté). Lecture seule, requireAdmin dans le routeur.
  { path: '/admin/push-trace-663', mw: [], router: require('./routes/adminPushTrace663') },
  // 663 (consolidation) — écarts de montant à l'encaissement (alerte de FLO). Lecture seule, requireAdmin dans le routeur.
  { path: '/admin/amount-alerts-663', mw: [], router: require('./routes/adminAmountAlerts663') },
  // 22/10 (SAM, accord Daniel) — contacts de la pub à formulaire : enregistrement
  // (admin) puis confirmation en un clic depuis l'e-mail (public, jeton aléatoire).
  // 1011 (BOB, ordre de Daniel) — liste des demandes pub / site avec l'étape où chacune attend (lecture seule, sans e-mail).
  { path: '/admin/ad-leads-1011', mw: [], router: require('./routes/adminAdLeadsList1011') },
  // 1111 (BOB, ordre de Daniel) — historique des demandes effacées automatiquement 48 h après leur fin (lecture seule, sans e-mail).
  { path: '/admin/posts-history-1111', mw: [], router: require('./routes/adminPostsHistory1111') },
  // 1011 (ADA, ordre de Daniel) — onglet Inscriptions : a publié / a candidaté / a payé par profil (lecture seule, compteurs sans donnée personnelle).
  { path: '/admin/people-1011', mw: [], router: require('./routes/adminPeople1011') },
  { path: '/admin/ad-leads', mw: [], router: require('./routes/adLeads2210').adminRouter },
  // 0511 (SAM, décision de Daniel 05/11) — page de remerciement Meta → demande publiée sans passer par la boîte
  // mail (POST /ad-leads/thanks/confirm). Monté AVANT /ad-leads : sinon « thanks » serait pris pour un :id (404).
  { path: '/ad-leads/thanks', mw: [sensitiveLimiter], router: require('./routes/adLeadsThanks0511') },
  { path: '/ad-leads', mw: [sensitiveLimiter], router: require('./routes/adLeads2210') },
  { path: '/admin/review-requests-617', mw: [], router: require('./routes/adminReviewRequests617') }, // 617 (ADA) — registre des demandes d'avis, lecture seule
  // 613 (ADA, 04/10) — parcours d'une demande (prévenus → ouverts → contacts → candidatures →
  // validée → payée → fin), lecture seule, comptes +test / staff signalés.
  { path: '/admin/requests613', mw: [], router: require('./routes/adminRequestJourney613') },
  // 21/12 (LEO) — réponses à « Qu'est-ce qui vous retient ? » (lecture seule, comptes test/équipe exclus).
  { path: '/admin/hesitation2112', mw: [], router: require('./routes/hesitation2112').adminRouter },
  // 0511 (BOB, plan validé par Daniel) — « qu'est-ce qui vous retient ? » en 1 clic (public, lien signé)
  // + lien/réponses côté admin (requireAdmin dans le routeur).
  { path: '/owner-why', mw: [sensitiveLimiter], router: require('./routes/ownerWhy0511') },
  { path: '/admin/meta-leadgen', mw: [], router: require('./routes/metaLeadgen0511').adminRouter },
  { path: '/admin/owner-why', mw: [], router: require('./routes/ownerWhy0511').adminRouter },
  // 616 (ZOE, 08/10) — rattrapage : centre de la ville pour les profils sans position
  // (simulation ?dryRun=1, aucun e-mail, aucune notification). requireAdmin dans le routeur.
  { path: '/admin/positions-from-city', mw: [], router: require('./routes/adminPositionsFromCity616') },
  // 620b (ZOE, 24/10) — rejouer le recalcul des candidatures d'une demande requalifiée (garde → visites). requireAdmin dans le routeur.
  { path: '/admin/reprice-620', mw: [], router: require('./routes/adminReprice620') },
  { path: '/admin/candidates-reminder-2810', mw: [], router: require('./routes/adminCandidatesReminder2810') },
  { path: '/admin/owner-remind-0112', mw: [], router: require('./routes/adminOwnerRemind0112') },
  { path: '/sitter-free', mw: [sensitiveLimiter], router: require('./routes/sitterFree1011') },
  { path: '/admin/sitter-free-1011', mw: [], router: require('./routes/adminSitterFree1011') },
  // 2211 — « Proposer mon prix » : page de réponse du prestataire (lien signé) + lecture seule admin.
  { path: '/price-offer', mw: [sensitiveLimiter], router: require('./routes/priceOffer2211') },
  { path: '/admin/price-offers-2211', mw: [], router: require('./routes/adminPriceOffers2211') },
  { path: '/admin/perf2512', mw: [], router: require('./routes/adminPerf2512') }, // 25/12 — onglet « Performance & Conversion » (lecture + dépenses pub)
  { path: '/admin/pre-meet667', mw: [], router: require('./routes/adminPreMeet667') }, // 667 — rencontres gratuites (lecture seule)
  { path: '/admin/invoices-2312', mw: [], router: require('./routes/adminInvoices2312') }, // 23/12 — une facture par réservation (lecture seule)
  { path: '/admin/presentation-videos-655', mw: [], router: require('./routes/adminPresentationVideos655') }, // 655 — vidéos de présentation (liste, masquer, effacer)
  { path: '/admin/pay-later-2211', mw: [], router: require('./routes/adminPayLater2211') }, // 2211 — lecture seule
  { path: '/admin/app-log-655', mw: [], router: require('./routes/appLog655').adminRouter }, // 655 — journal de l'app (lecture, « traité »)
  { path: '/admin/perf-657', mw: [], router: require('./routes/admin657').perfRouter }, // 657 — temps de réponse par route (mémoire, lecture seule)
  { path: '/admin/dead-avatars-657', mw: [], router: require('./routes/admin657').avatarsRouter }, // 657 — photos de profil mortes (liste seulement)
  { path: '/admin/pet-video-uploads-657', mw: [], router: require('./routes/admin657').petVideoRouter }, // 657 — envois directs de vidéos : états, orphelins, effacements (lecture seule)
  { path: '/admin/payment-attempts-0412', mw: [], router: require('./routes/adminPaymentAttempts0412') }, // 0412 — journal des refus de paiement, lecture seule
  { path: '/admin/inbound-replies-2411', mw: [], router: require('./routes/adminInboundReplies2411') }, // 2411 (BOB) — réponses par e-mail, lecture seule
  { path: '/admin/dates-reminder-3110', mw: [], router: require('./routes/adminDatesReminder3110') }, // 3110 (ADA) — relance « posez vos dates » (simulation)
  // 1610 (SAM, 16/10) — « Partagez votre fiche » : registre + passage à la main (testOnly par défaut). requireAdmin dans le routeur.
  { path: '/admin/sitter-invite-1610', mw: [], router: require('./routes/adminSitterInvite1610') },
  // 607 (ADA, 02/10) — renvoi groupé de l'e-mail de vérification (garde-fous, simulation, journal).
  { path: '/admin/users/resend-verification', mw: [], router: require('./routes/adminVerificationResend607') },
  // v23.1 part 36 — KYC verification (Persona) payante 3 EUR pour sitter/walker.
  { path: '/kyc', mw: [], router: require('./routes/kycRoutes') },
  { path: '/donations', mw: [sensitiveLimiter], router: donationRoutes },
  { path: '/notifications', mw: [], router: notificationRoutes },
  // v565 — configuration applicative (fonctions du chat pilotées par l'admin).
  { path: '/app-config', mw: [], router: require('./routes/appConfigRoutes') },
  { path: '/walks', mw: [], router: walkRoutes },
  { path: '/terms', mw: [], router: termsRoutes },
  { path: '/privacy-policy', mw: [], router: privacyPolicyRoutes },
  // v23.1 part 127 — Phase 3 audit P3-51 : rate-limit anti-spam reports
  // (user pourrait sinon spammer la report d'un sitter pour le faire
  // suspendre par accumulation).
  { path: '/reports', mw: [sensitiveLimiter], router: reportRoutes },
  { path: '/boost', mw: [], router: boostRoutes },
  { path: '/map-pois', mw: [], router: mapPoiRoutes },
  { path: '/map-reports', mw: [], router: mapReportRoutes },
  { path: '/map-boost', mw: [readsLimiter657], router: mapBoostRoutes }, // 657 — GET packages / status / location lus à part
  // v554 — suggestions de villes (autocomplétion de la barre PawMap).
  // 652 (PAM, 02/12) — code postal → ville(s), public et limité (app « Ta demande » + site). AVANT /geo.
  { path: '/geo/postal', mw: [], router: require('./routes/geoPostal652') },
  // 653 (04/12) — pays choisi + code postal OU ville, recherche stricte dans ce pays (app « Ta demande » + site). AVANT /geo.
  { path: '/geo/place', mw: [], router: require('./routes/geoPlace653') },
  { path: '/geo', mw: [], router: require('./routes/geoRoutes') },
  // 22/09/2026 — nombre de prestataires par ville, PUBLIC et anonyme (que des
  // chiffres) : les pages villes montrent enfin une preuve d'offre réelle.
  { path: '/supply', mw: [], router: require('./routes/supplyRoutes') },
  // 607 (NEO, 02/10) — lien personnel hopetsit.com/s/<slug>, affiche A4 + QR,
  // badge Pionnier (« ramène tes clients »). Public en lecture seule.
  { path: '/public/providers', mw: [], router: require('./routes/publicProviderRoutes') },
  { path: '/subscriptions', mw: [readsLimiter657], router: subscriptionRoutes }, // 657 — GET plans / status lus à part
  // v503 — Apple IAP (StoreKit 2) : validation des achats de l'app iOS.
  { path: '/apple-iap', mw: [sensitiveLimiter], router: require('./routes/appleIapRoutes') },
  { path: '/chat-addon', mw: [readsLimiter657], router: chatAddonRoutes }, // 657 — GET plans / status lus à part
  { path: '/friends', mw: [], router: friendRoutes },
  { path: '/pawspots', mw: [], router: pawSpotRoutes },
  // v560 — e-mails de cycle de vie : désabonnement + déclenchement admin.
  { path: '/lifecycle', mw: [], router: require('./routes/lifecycleRoutes') },
  // v414 — PawPoints : catalogue de récompenses (public), mes points, échange.
  { path: '/pawpoints', mw: [], router: require('./routes/pawPointsRoutes') },
  // 607 (PAM) — mini-peluches de la PawMap (Balade seulement, PawPoints).
  { path: '/plush', mw: [], router: require('./routes/plushRoutes') },
  { path: '/bug-reports', mw: [sensitiveLimiter], router: bugReportRoutes },
  // v23.1 part 72 — Bug 11 : in-chat translation (POST /translate).
  { path: '/translate', mw: [], router: require('./routes/translateRoutes') },
  // v19.0 — Wallet Vinted-style (sitter+walker balance + withdrawals).
  { path: '/wallet', mw: [], router: require('./routes/walletRoutes') },
  // v23.1 part 57 — self-hosted Airwallex bridge (replaces hopetsit.com/pay)
  // + customer debug endpoint. The /checkout HTML page is public, but the
  // /customer-debug endpoint is auth-guarded inside the router.
  { path: '/airwallex', mw: [], router: require('./routes/airwallexBridgeRoutes') },
];

// Log deprecation warning for unversioned callers.
const deprecatedRootWarner = (req, res, next) => {
  logger.warn(
    { path: req.originalUrl },
    'Deprecated unversioned API path — migrate callers to /api/v1/*'
  );
  next();
};

// 657 (07/12) — mesure des temps de réponse par route (mémoire seulement, lecture GET /admin/perf-657) et
// mémoire d'une requête de lecture (les mêmes questions ne sont posées qu'une fois à la base). Coupe-circuits :
// PERF_STATS_657=off et PERF_657=off.
app.use(require('./services/perfStats657').perfMiddleware657);
app.use(require('./utils/requestMemo657').requestMemoMiddleware657);
// 664 (ordre de Daniel) — action faite = notification lue : après une action réussie, la cloche baisse toute seule.
app.use(require('./services/notificationAutoRead664').notifAutoReadMiddleware664);

for (const r of versionedRoutes) {
  // Primary mount under /api/v1 (canonical).
  app.use(`/api/v1${r.path}`, ...r.mw, r.router);
  // Backwards-compat mount at the root (WITHOUT the version prefix).
  app.use(r.path, deprecatedRootWarner, ...r.mw, r.router);
}

// Swagger UI also exposed at the versioned path.
app.use(
  '/api/v1/docs',
  swaggerGuard,
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'HoPetSit API v1 Documentation',
  })
);

// Sprint 8 step 6 — global Express error handler: report to Sentry then
// fall back to a generic 500 so clients never see a stack trace.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // 20/11/2026 (BOB) — photo trop lourde / fichier refusé : réponse claire, pas une alerte.
  const uploadRefus = require('./utils/uploadError2011').uploadErrorResponse(err, req.headers['accept-language']);
  if (uploadRefus) {
    logger.warn({ code: err.code, path: req.path, userId: req.user?.id }, 'Upload refusé');
    if (res.headersSent) return;
    res.status(uploadRefus.status).json(uploadRefus.body);
    return;
  }
  logger.error({ err }, 'Unhandled Express error');
  // 30/12/2026 (BOB, ordre de Daniel) — Sentry n'alerte plus sur nos aperçus, une requête coupée par le visiteur ou un
  // JSON illisible (utils/sentryNoise3012.js). Le journal ci-dessus et la réponse ci-dessous ne changent pas.
  if (!require('./utils/sentryNoise3012').isSentryNoise(err, req)) {
    sentry.captureException(err, {
      path: req.path,
      method: req.method,
      userId: req.user?.id,
    });
  }
  if (res.headersSent) return;
  // v23.1 part 128 — Phase 4 audit P4-21 : le debug détaillé sur les
  // routes admin reste utile EN DEV seulement. En prod, info disclosure.
  const isAdminDebug = req.path
    && req.path.startsWith('/auth/admin')
    && process.env.NODE_ENV !== 'production';
  res.status(err.status || 500).json({
    error: err.expose ? err.message : 'Internal server error',
    ...(isAdminDebug ? {
      debugFatal: {
        message: err.message,
        name: err.name,
        code: err.code,
        stack: (err.stack || '').split('\n').slice(0, 8),
        path: req.path,
      },
    } : {}),
  });
});

module.exports = app;
