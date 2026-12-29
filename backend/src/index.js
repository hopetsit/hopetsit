require('dotenv').config();

const http = require('http');
const mongoose = require('mongoose');

const app = require('./app');
const createSocketServer = require('./sockets');
const { startPayoutScheduler } = require('./services/payoutScheduler');
const { startMapTtlScheduler } = require('./services/mapReportTtlScheduler');
const { startPostCleanupScheduler } = require('./services/postCleanupScheduler');
const pricingService = require('./services/pricingService');
const serviceCatalogService = require('./services/serviceCatalogService');
const { seedAdmin } = require('./scripts/seedAdmin');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

const server = http.createServer(app);
createSocketServer(server);

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    // Load pricing grid from DB before we start accepting requests so the
    // /packages endpoints return live prices from the first call.
    await pricingService.init();
    // Load the admin-editable service catalog (duration presets, active
    // flags, label overrides) the same way.
    await serviceCatalogService.init();
    // v555 — migration UNE FOIS (marqueur dans la collection `migrations`) :
    // partage de position entre amis allumé par défaut (option C, décision
    // Daniel 07/09). Faite au démarrage parce que l'URI Mongo de production
    // n'existe que dans l'environnement Render. Idempotente et non bloquante.
    try {
      const mig = mongoose.connection.db.collection('migrations');
      const KEY = 'v555_share_default_true';
      if (!(await mig.findOne({ _id: KEY }))) {
        const Friendship = require('./models/Friendship');
        const r1 = await Friendship.updateMany(
          { requesterSharesPosition: { $ne: true } },
          { $set: { requesterSharesPosition: true } },
        );
        const r2 = await Friendship.updateMany(
          { addresseeSharesPosition: { $ne: true } },
          { $set: { addresseeSharesPosition: true } },
        );
        await mig.insertOne({
          _id: KEY,
          at: new Date(),
          requesterFixed: r1.modifiedCount,
          addresseeFixed: r2.modifiedCount,
        });
        logger.info(`[boot] migration ${KEY}: requester=${r1.modifiedCount} addressee=${r2.modifiedCount}`);
      }
    } catch (e) {
      logger.error('[boot] migration v555 failed (non-fatal)', e);
    }
    // 2511 (BOB, ordre de Daniel) — UNE FOIS : les candidatures en attente restées au prix « tarif d'une heure × 8 » passent en
    // « tarif à venir » et leurs gardiens reçoivent la marche à suivre. Anciennes valeurs gardées dans le marqueur (retour arrière).
    try {
      const KEY2511 = 'v2511_hourly_fallback_stale';
      const mig2511 = mongoose.connection.db.collection('migrations');
      const claimed = await mig2511.updateOne({ _id: KEY2511 }, { $setOnInsert: { _id: KEY2511, startedAt: new Date() } }, { upsert: true });
      if (claimed.upsertedCount) {
        const r2511 = await require('./services/applicationRepricing620').markHourlyFallbackStale2511();
        await mig2511.updateOne({ _id: KEY2511 }, { $set: { doneAt: new Date(), examined: r2511.examined, notified: r2511.notified, skipped: r2511.skipped, before: r2511.changed } });
        logger.info(`[boot] migration ${KEY2511}: ${r2511.changed.length} candidature(s) en « tarif à venir », ${r2511.notified} gardien(s) prévenu(s)`);
      }
    } catch (e) {
      logger.error('[boot] migration v2511 failed (non-fatal)', e);
    }
    // 24/10 (BOB, mail Firebase « 73 plantages, NetworkImage HTTP request failed ») — migration UNE FOIS :
    // les références vers l'ancien cloud Cloudinary ddllooujo (401 depuis le 18/10) sont effacées
    // (utils/purgeDeadCloudinary620.js) : silhouette par défaut au lieu d'un plantage. Non bloquante.
    try {
      const mig = mongoose.connection.db.collection('migrations');
      const KEY = 'v620_purge_dead_cloudinary';
      if (!(await mig.findOne({ _id: KEY }))) {
        const { purgeDeadCloudinary } = require('./utils/purgeDeadCloudinary620');
        const r = await purgeDeadCloudinary({
          Owner: require('./models/Owner'), Sitter: require('./models/Sitter'), Walker: require('./models/Walker'), Pet: require('./models/Pet'),
        });
        await mig.insertOne({ _id: KEY, at: new Date(), ...r });
        logger.info(`[boot] migration ${KEY}: comptes=${r.accounts} avatars animaux=${r.petAvatars} photos animaux=${r.petPhotos}`);
      }
    } catch (e) {
      logger.error('[boot] migration v620 failed (non-fatal)', e);
    }
    // 607 (NEO, 02/10) — décision de Daniel : ville = e-mail de 2 gardiens
    // corrigée UNE fois (marqueur dans `migrations`, non bloquant, journalisé).
    require('./scripts/fixCityEmail607').runFixCityEmail607(mongoose.connection.db);
    // 618 (SAM, 17/10) — Daniel : la devise suit le pays (79 comptes sans pays, devises alignées). UNE fois, non bloquant.
    await require('./scripts/fixCountryCurrency618').runFixCountryCurrency618(mongoose.connection.db, logger);
    await require('./scripts/fixCountryCurrency618').runFixNewYork618b(mongoose.connection.db, logger);
    await require('./scripts/fixCountryCurrency618').runFixUsEuro1712(mongoose.connection.db, logger);
    // 23/12 (BOB, accord de Daniel) — une seule facture par réservation : l'index unique est posé par le modèle ; ici on le
    // contrôle 20 s après le démarrage et on le crée s'il manque et qu'il n'y a aucun doublon. Jamais bloquant, rien n'est effacé.
    setTimeout(() => { require('./utils/invoiceUnique2312').assurer(mongoose.connection.db, logger).catch(() => {}); }, 20000).unref();
    // 640 (BOB, 10/11, accord de Daniel) — position posée UNE fois sur la demande de São Paulo publiée sans position. Non bloquant, coupe-circuit FIX_REQUEST_COORDS_640=off.
    await require('./scripts/fixRequestCoords640').runFixRequestCoords640(mongoose.connection.db, logger);
    // v404 — charge les mots interdits admin (BannedWord) dans le service de
    // modération texte → s'applique app + web. Non bloquant.
    try {
      const BannedWord = require('./models/BannedWord');
      const { setExtraWords } = require('./services/textModerationService');
      const docs = await BannedWord.find().lean();
      const all = [];
      docs.forEach((d) => {
        if (d.word) all.push(d.word);
        (d.variants || []).forEach((v) => all.push(v));
      });
      setExtraWords(all);
      logger.info(`[boot] banned words loaded: ${all.length}`);
    } catch (e) {
      logger.error('[boot] banned words load failed (non-fatal)', e);
    }
    // v21.1.1 — Auto-seed/resync the root admin from ADMIN_SEED_EMAIL +
    // ADMIN_SEED_PASSWORD env vars at every boot. If the env vars are
    // missing, this is a no-op. If the admin exists, the password gets
    // resynced — donc l'admin peut reset son password en changeant juste
    // ADMIN_SEED_PASSWORD côté Render et en redéployant.
    try {
      const result = await seedAdmin();
      logger.info(`[boot] seedAdmin: ${JSON.stringify(result)}`);
    } catch (e) {
      logger.error('[boot] seedAdmin failed (non-fatal)', e);
    }
    // v23.1.367 — Daniel : badge Staff ⭐ automatique sur les comptes
    // fondateurs (emails ci-dessous ; chiffrés en DB → scan + decrypt).
    // Idempotent : ne touche que les comptes pas encore flaggés. Effet :
    // boutique gratuite + spots PawSpot DORÉS (Gold Creator d'office).
    try {
      const { decrypt } = require('./utils/encryption');
      const STAFF_EMAILS = ['dadaciao84@gmail.com', 'hopetsit@gmail.com'];
      let flagged = 0;
      for (const modelName of ['Owner', 'Sitter', 'Walker']) {
        const Model = require(`./models/${modelName}`);
        const candidates = await Model.find({ isStaff: { $ne: true } })
          .select('email').limit(5000).lean();
        for (const u of candidates) {
          let email = '';
          try {
            email = (decrypt(u.email || '') || '').toLowerCase().trim();
          } catch (_) { continue; }
          if (STAFF_EMAILS.includes(email)) {
            await Model.updateOne({ _id: u._id }, { $set: { isStaff: true } });
            flagged += 1;
            logger.info(
              `[boot] ensureStaff: ${modelName} ${u._id} → isStaff=true (${email})`,
            );
          }
        }
      }
      if (flagged > 0) {
        logger.info(`⭐ [boot] ensureStaff: ${flagged} compte(s) flaggé(s) staff.`);
      }
    } catch (e) {
      logger.error('[boot] ensureStaff failed (non-fatal)', e);
    }
    // 607 (PAM) — Balades en cours reprises après un redémarrage (avant :
    // effacées à chaque publication). Avant d'accepter des requêtes.
    try {
      await require('./sockets/mapSocket').restoreLiveSessions();
    } catch (e) {
      logger.warn(`[boot] reprise des Balades : ${e.message}`);
    }
    // 19/12 (BOB) — liste des téléphones de test de Google, lue avant la première requête puis chaque minute.
    await require('./utils/robot1912').refresh();
    require('./utils/robot1912').start();
    require('./services/chatPause1912').start();
    server.listen(PORT, () => {
      logger.info(`PetsInsta backend listening at http://localhost:${PORT}`);
    });
    startPayoutScheduler();
    startMapTtlScheduler();
    // v23.1.288 — supprime les annonces 48h après la fin du service.
    startPostCleanupScheduler();
    require('./services/handoverScheduler').startHandoverScheduler(); // v565 — remise/rendu (§7) + partage en direct (§8)
    // 657 — vidéos d'animal envoyées au stockage mais jamais rattachées : effacées après 2 h (1er passage 2 min après
    // le démarrage, puis toutes les 6 h, 50 fichiers au plus). Coupe-circuit PET_VIDEO_CLEANUP_657=off.
    require('./services/petVideoDirect657').startCleanupScheduler657();
    // 0912 (BOB) — photos de profil mortes : relues 2 min après le démarrage puis toutes les 12 h (la mémoire se vidait à chaque publication).
    try { require('./services/deadAvatars657').startAutoScan0912(); } catch (e) { logger.warn(`[deadAvatars 0912] start : ${e && e.message}`); }
    // v560 — moteur de croissance : e-mails de cycle de vie (1 passage/heure, 9h-19h Paris).
    require('./services/lifecycleEmailScheduler').startLifecycleEmailScheduler();
    // v599 (ZOE, 29/09 08 h) — e-mail « message non lu » différé 15 min, balayage 1/min.
    require('./services/chatUnreadEmailScheduler599').startChatUnreadEmailScheduler();
    // 2411 (BOB) — réponses par e-mail → message dans le fil (inactif si la boîte n'est pas lisible).
    try { require('./services/inboundReply2411').start(); } catch (e) { console.error('[inbound2411] start', e && e.message); }
    // 2411 (BOB) — « le propriétaire a regardé ta proposition : écris-lui » (20 min après la consultation, 1 fois par candidature).
    try { require('./services/ownerViewedNudge2411').start(); } catch (e) { console.error('[ownerViewed2411] start', e && e.message); }
    // 615 (ZOE, 07/10) — rappel au propriétaire qui a des candidats sans choisir (push + cloche, jamais d'e-mail).
    require('./services/applicationReminder615').startApplicationReminderScheduler();
    // 617 (ADA, 16/10) — rappels des deux côtés : gardien sans réponse après 24 h, propriétaire 48 h avant l'expiration. Push + cloche, jamais d'e-mail.
    require('./services/applicationReminder617').startReminder617Scheduler();
    // 620 (ZOE, 24/10) — « pose tes dates pour valider » J+1 / J+3 aux demandes sans dates qui ont des candidats. Push + cloche, jamais d'e-mail.
    require('./services/postDatesReminder620').startPostDatesReminderScheduler();
    // 1610 (SAM, 16/10) — « Partagez votre fiche » aux gardiens/promeneurs, une fois par personne, étalé, de jour, jamais d'e-mail.
    require('./services/sitterInvite1610').startSitterInviteScheduler();
    // 2610 (ZOE, 26/10) — e-mail « candidats reçus » : 1er tout de suite, suivants regroupés 1×/jour par demande.
    require('./services/applicationEmail2610').startApplicationEmailScheduler();
    // 2810 (BOB) — relance « candidats non consultés » (e1 +2 h, e2 J+2, e3 J+5), ACTIVE depuis le 28/10 (accord de Daniel), CANDIDATES_REMINDER_2810=off pour couper.
    require('./services/candidatesReminder2810').startCandidatesReminderScheduler();
    require('./services/sitterFree1011').startSitterFreeScheduler();
    // 3110 (ADA, ordre de Daniel via BOB) — relance « posez vos dates » (1 e-mail, registre commun avec 2810 : 3 au total), DATES_REMINDER_3110=off pour couper.
    require('./services/datesReminder3110').startDatesReminderScheduler();
    // 2910 (BOB, Daniel : « les achats doivent suivre les 3 profils ») — boosts recopiés sur les 3 profils de la personne, toutes les 10 min. BOOST_SYNC=off pour couper.
    require('./services/boostSync2910').startBoostSyncScheduler();
    // 2910 (BOB, Daniel « qu'ils paient ») — relance de paiement : réservation choisie mais non payée → r1 +1 h, r2 +24 h. PAYMENT_REMINDER_2910=off pour couper.
    require('./services/paymentReminder2910').startPaymentReminderScheduler();
    // 23/12/2026 (BOB, ordre de Daniel « Oui, lance-le ») — rappel « finis ta vérification d'identité » à qui a payé sans finir.
    try { require('./services/kycReminder2312').startKycReminderScheduler(); } catch (e) { console.error('[kycReminder2312] start', e && e.message); }
    // 667 — rappels de la rencontre gratuite (−24 h, −1 h, +30 min, +24 h, +48 h). Muet tant que PRE_MEET_667 n'est pas « on ».
    require('./services/preMeet667').startPreMeetScheduler();
    // 1011 (BOB, constat ZOE) — les autres candidats restent en attente jusqu'au paiement, puis sont prévenus. SIBLINGS_KEEP_1011=off pour revenir à l'ancien comportement.
    require('./services/siblings1011').startSiblingsScheduler();
    // 2211 — « Réserver, payer plus tard » : réservation choisie sans carte, libérée si elle n'est pas payée à l'échéance (48 h). PAY_LATER_2211=off refuse l'option ; le balayage continue pour celles déjà faites.
    require('./services/payLater2211').startPayLaterScheduler();
    // 3110 (ADA, ordre de Daniel 31/10) — contacts pub en brouillon : UN rappel « confirme ta demande » à +24 h.
    require('./services/adLeadConfirmReminder3110').startAdLeadConfirmReminderScheduler();
    // 27/12/2026 (SAM, ordre de Daniel « app obligatoire ») — demande commencée sur le site : UN rappel « ouvre l'app » à +24 h.
    try { require('./services/appOnlyMail2712').startAppOnlyReminderScheduler(); } catch (e) { console.error('[appOnlyMail2712] start', e && e.message); }
    // 29/12/2026 (BOB, ordre de Daniel) — compte bloqué : revue, toutes les 10 minutes, des demandes laissées en ligne
    // parce que leur réservation était payée et en cours (utils/blockedPosts2912). Coupe-circuit : BLOCKED_POSTS_2912=off.
    try { require('./utils/blockedPosts2912').start(); } catch (e) { console.error('[blockedPosts2912] start', e && e.message); }
    // 27/12/2026 (SAM, « 1 oui » de Daniel) — propriétaires muets : « Tu cherches toujours ? » puis demande retirée des listes.
    try { require('./services/stillLooking2712').startStillLookingScheduler(); } catch (e) { console.error('[stillLooking2712] start', e && e.message); }
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
}

startServer();
