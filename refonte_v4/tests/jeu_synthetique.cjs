// ADA 21/12/2026 — refonte V4 : jeu de données 100 % SYNTHÉTIQUE pour la recette locale de l'admin.
// Personnes fictives (@exemple.test), ville « Zone fictive », coordonnées hors de toute zone réelle.
// Écrit uniquement dans la base EN MÉMOIRE lancée par serveur_local.cjs.
module.exports = async function seed(mongoose) {
  const H = 3600000; const D = 24 * H; const now = Date.now();
  const at = (ms) => new Date(now - ms);
  const oid = () => new mongoose.Types.ObjectId();
  const db = mongoose.connection.db;
  const ins = (c, docs) => db.collection(c).insertMany(Array.isArray(docs) ? docs : [docs]);
  const P = (i, extra = {}) => ({ _id: oid(), name: extra.name || `Personne Fictive ${i}`, email: `fictif${i}@exemple.test`, city: 'Zone fictive', country: 'FR',
    verified: true, createdAt: at(extra.ago || (i * 5 * H)), updatedAt: at(H), location: { city: 'Zone fictive', lat: -35, lng: -30 }, ...extra });
  const O = [P(1, { name: 'Julie Fictive', ago: 2 * H }), P(2, { name: 'Craig Fictif', ago: 30 * H }), P(3, { name: 'Lina Fictive', ago: 4 * D }),
    P(4, { name: 'Paul Fictif', ago: 12 * D, verified: false }), P(5, { name: 'Compte Essai', email: 'fictif5+test@exemple.test', ago: 3 * H }),
    P(6, { name: 'Camille Fictive', ago: 40 * D })];
  const S = [P(11, { name: 'Alex Fictif', ago: 20 * D, kycPaidAt: at(3 * H), kycPaidAmount: 3, kycPaidCurrency: 'EUR', identityVerified: true }),
    P(12, { name: 'Léa Fictive', ago: 9 * D, identityVerification: { status: 'pending', submittedAt: at(5 * H), documentUrl: 'https://exemple.test/piece-fictive.jpg' } }), P(13, { name: 'Emma Fictive', ago: 5 * H, kycStatus: 'pending_verification', kycPaidAt: at(60 * H) }), P(14, { name: 'Hugo Fictif', ago: 60 * D, status: 'banned', banReason: 'Spam fictif', bannedAt: at(3 * D) })];
  const W = [P(21, { name: 'Tom Fictif', ago: 15 * D }), P(22, { name: 'Nora Fictive', ago: 26 * H, marketingOptOut: true }), P(23, { name: 'Sam Fictif', ago: 70 * D, status: 'suspended', banReason: 'Paiement hors application (fictif)', bannedAt: at(10 * D) })];
  O[1].boostPurchases = [{ tier: 'pawpremium', amount: 60, currency: 'EUR', days: 30, purchasedAt: at(2 * H), paymentProvider: 'airwallex', paymentId: 'int_fictif_shop1', kind: 'profile', amountSource: 'psp', platform: 'web' }];
  await ins('owners', O); await ins('sitters', S); await ins('walkers', W);
  await ins('pets', [{ _id: oid(), ownerId: O[0]._id, petName: 'Yuki', category: 'Chien', breed: 'Shiba', createdAt: at(D) },
    { _id: oid(), ownerId: O[1]._id, petName: 'Rex', category: 'Chien', createdAt: at(2 * D) }, { _id: oid(), ownerId: O[2]._id, petName: 'Mina', category: 'Chat', createdAt: at(3 * D), notes: 'NOTE PRIVEE FICTIVE' }]);
  const post = (o, startIn, extra = {}) => ({ _id: oid(), ownerId: o._id, postType: 'request', body: 'Demande fictive', serviceTypes: ['dog_walking'],
    location: { city: 'Zone fictive', lat: -35, lng: -30 }, hidden: false, status: 'open', startDate: new Date(now + startIn), endDate: new Date(now + startIn + 2 * H),
    createdAt: at(5 * H), updatedAt: at(4 * H), ...extra });
  const posts = [post(O[0], 2 * D), post(O[1], 26 * H, { serviceTypes: ['house_sitting'] }), post(O[2], 4 * D), post(O[3], -2 * D), post(O[5], 6 * D, { createdAt: at(3 * D) }), post(O[0], 9 * D)];
  await ins('posts', posts);
  const app = (p, prov, role, status = 'pending', h = 3) => ({ _id: oid(), postId: p._id, ownerId: p.ownerId, sitterId: role === 'sitter' ? prov._id : null, walkerId: role === 'walker' ? prov._id : null,
    status, bookingId: null, createdAt: at(h * H), updatedAt: at(h * H) });
  await ins('applications', [app(posts[0], S[0], 'sitter'), app(posts[0], W[0], 'walker', 'accepted'), app(posts[2], S[1], 'sitter'), app(posts[4], W[1], 'walker'), app(posts[5], S[2], 'sitter', 'pending', 1)]);
  const bk = (o, prov, role, extra = {}) => ({ _id: oid(), ownerId: o._id, sitterId: role === 'sitter' ? prov._id : null, walkerId: role === 'walker' ? prov._id : null,
    serviceType: role === 'sitter' ? 'house_sitting' : 'dog_walking', status: 'agreed', paymentStatus: 'pending',
    pricing: { basePrice: 160, totalPrice: 192, commission: 32, netPayout: 160, commissionRate: 0.2, currency: 'EUR' },
    startDate: new Date(now + D), endDate: new Date(now + 3 * D), createdAt: at(6 * H), updatedAt: at(H), ...extra });
  await ins('bookings', [
    bk(O[1], S[0], 'sitter', { status: 'paid', paymentStatus: 'paid', paidAt: at(2 * H), agreedAt: at(3 * H), paymentProvider: 'airwallex', serviceLocation: 'at_owner', houseSittingVenue: 'owners_home', handoverCode: '4821', handover: { pickupProviderAt: at(H), pickupLat: -35, pickupLng: -30 }, timeSlot: '09:00' }),
    bk(O[2], S[1], 'sitter', { status: 'completed', paymentStatus: 'paid', paidAt: at(12 * D), paymentProvider: 'airwallex', pricing: { totalPrice: 36, commission: 6, netPayout: 30, currency: 'EUR' } }),
    bk(O[0], W[0], 'walker', { serviceLocation: 'meeting_point', meetingPoint: 'Square fictif', pricing: { totalPrice: 24, commission: 4, netPayout: 20, currency: 'EUR' } }),
    bk(O[5], W[1], 'walker', { status: 'paid', paymentStatus: 'paid', paidAt: at(4 * H), paymentProvider: 'airwallex', pricing: { totalPrice: 30, commission: 5, netPayout: 25, currency: 'USD' } }),
  ]);
  const rv = (from, to, model, rating, extra = {}) => ({ _id: oid(), reviewerId: from._id, reviewerModel: 'Owner', revieweeId: to._id, revieweeModel: model, rating, comment: 'Avis fictif', hidden: false, reportedCount: 0, createdAt: at(2 * D), ...extra });
  await ins('reviews', [rv(O[2], S[1], 'Sitter', 5), rv(O[1], S[0], 'Sitter', 4), rv(O[5], W[1], 'Walker', 2, { reportedCount: 1 }), rv(O[2], S[0], 'Sitter', 1, { hidden: true })]);
  const conv = [{ _id: oid(), ownerId: O[1]._id, sitterId: S[0]._id, lastMessage: 'Merci, à demain', lastMessageAt: at(H) },
    { _id: oid(), ownerId: O[0]._id, walkerId: W[0]._id, lastMessage: 'Disponible samedi ?', lastMessageAt: at(5 * H) },
    { _id: oid(), ownerId: O[2]._id, sitterId: S[1]._id, lastMessageAt: at(30 * H) }];
  await ins('conversations', conv);
  await ins('messages', [{ conversationId: conv[0]._id, senderRole: 'owner', body: 'Bonjour (fictif)', createdAt: at(2 * H) }, { conversationId: conv[0]._id, senderRole: 'sitter', body: 'Merci, à demain', createdAt: at(H) },
    { conversationId: conv[1]._id, senderRole: 'owner', body: 'Disponible samedi ?', createdAt: at(5 * H) }]);
  await ins('premeet667s', [
    { ownerId: O[2]._id, providerId: S[1]._id, providerRole: 'sitter', proposedBy: 'owner', turn: 'provider', status: 'PENDING', conversationId: conv[2]._id, durationMin: 30, tz: 'Europe/Paris', placeLabel: 'Parc fictif', startAt: new Date(now + 2 * D), createdAt: at(3 * H), outcome: '', active: true },
    { ownerId: O[0]._id, providerId: W[0]._id, providerRole: 'walker', proposedBy: 'walker', turn: '', status: 'ACCEPTED', conversationId: conv[1]._id, durationMin: 30, tz: 'Europe/Paris', placeLabel: 'Square fictif', startAt: new Date(now + D), createdAt: at(D), outcome: '', active: true },
  ]);
  await ins('posts', [{ _id: oid(), ownerId: O[3]._id, postType: 'request', body: 'Annonce fictive masquée', serviceTypes: ['dog_walking'], location: { city: 'Zone fictive', lat: -35, lng: -30 }, hidden: true, bannedAt: at(D), bannedBy: 'admin', bannedReason: 'Coordonnées dans le texte (fictif)', status: 'open', startDate: new Date(now + 5 * D), createdAt: at(2 * D), updatedAt: at(D) }]);
  const ev = (u, role, h, extra = {}) => ({ userId: String(u._id), role, at: at(h), platform: 'ios', appVersion: '671', city: 'Zone fictive', country: 'FR', ...extra });
  await ins('activityevents', [ev(O[0], 'owner', 1), ev(O[0], 'owner', 30), ev(O[1], 'owner', 3, { platform: 'android' }), ev(S[0], 'sitter', 2), ev(W[0], 'walker', 50, { platform: 'web', appVersion: 'web' }), ev(O[5], 'owner', 100)]);
  await ins('accountdeletions', [{ role: 'sitter', reasons: ['not_enough_clients', 'other'], comment: 'Commentaire fictif', createdAt: at(5 * D), deletedAt: at(5 * D) }]);
  // ── Lot 4 : carte, croissance, modération, réglages (tout fictif)
  await db.collection('owners').updateOne({ _id: O[0]._id }, { $set: { fcmDevices: [{ token: 'jeton-fictif-1', platform: 'ios', appBuild: 671, at: at(H) }] } });
  await db.collection('sitters').updateOne({ _id: S[0]._id }, { $set: { fcmDevices: [{ token: 'jeton-fictif-2', platform: 'android', appBuild: 668, at: at(2 * H) }] } });
  await db.collection('walkers').updateOne({ _id: W[0]._id }, { $set: { fcmDevices: [{ token: 'jeton-fictif-3', platform: 'android', appBuild: 671, at: at(3 * H) }] } });
  await ins('bookings', [bk(O[2], S[1], 'sitter', { status: 'completed', paymentStatus: 'paid', paidAt: at(6 * D), confirmationStatus: 'disputed', disputedAt: at(20 * H), disputeReason: 'Animal rendu en retard (fictif)', pricing: { totalPrice: 120, commission: 20, netPayout: 100, currency: 'EUR' } })]);
  await ins('reports', [{ reporterRole: 'owner', reporterId: O[1]._id, targetType: 'profile', targetId: S[2]._id, targetRole: 'sitter', reason: 'spam', description: 'Signalement fictif', status: 'open', createdAt: at(70 * H) }]);
  await ins('mapreports', [{ type: 'hazard', note: 'Verre cassé (fictif)', location: { type: 'Point', coordinates: [-30, -35] }, city: 'Zone fictive', country: 'FR', reporterId: O[0]._id, reporterModel: 'Owner', createdAt: at(5 * H), expiresAt: new Date(now + D), flagCount: 2, hidden: false }]);
  await ins('bannedwords', [{ word: 'motfictif', lang: 'fr', createdAt: at(D) }]);
  await ins('promocodes', [{ code: 'FICTIF2026', campaign: 'Essai fictif', rewardType: 'free_subscription', plan: 'premium_monthly', intervalDays: 30, maxUses: 10, usedCount: 1, isActive: true, createdAt: at(D) }]);
  await ins('pawrewards', [{ title: 'Peluche fictive', cost: 500, active: true, createdAt: at(10 * D) }]);
  await ins('pawrewardredemptions', [{ userId: O[0]._id, userModel: 'Owner', userName: 'Julie Fictive', userEmail: 'fictif1@exemple.test', title: 'Peluche fictive', cost: 500, status: 'pending', address: '1 rue Fictive, Zone fictive', createdAt: at(30 * H) }]);
  // ── Finances (lot 3) : 2 paiements du même couple (Craig → Alex), retraits réglé / en attente / rejeté, remboursement, USD
  const bkOld = { _id: oid(), ownerId: O[1]._id, sitterId: S[0]._id, walkerId: null, serviceType: 'dog_walking', status: 'completed', paymentStatus: 'paid', payoutStatus: 'completed',
    paidAt: at(40 * D), completedAt: at(38 * D), createdAt: at(41 * D), updatedAt: at(38 * D), paymentProvider: 'airwallex', airwallexPaymentIntentId: 'int_fictif_old', pricing: { basePrice: 30, totalPrice: 36, commission: 6, netPayout: 30, commissionRate: 0.2, currency: 'EUR' } };
  const bkRef = { _id: oid(), ownerId: O[5]._id, sitterId: S[2]._id, walkerId: null, serviceType: 'house_sitting', status: 'refunded', paymentStatus: 'refunded', payoutStatus: 'cancelled',
    paidAt: at(9 * D), refundedAt: at(8 * D), createdAt: at(10 * D), updatedAt: at(8 * D), paymentProvider: 'airwallex', pricing: { basePrice: 50, totalPrice: 60, commission: 10, netPayout: 50, commissionRate: 0.2, currency: 'EUR' } };
  await ins('bookings', [bkOld, bkRef]);
  await db.collection('sitters').updateOne({ _id: S[0]._id }, { $set: { walletCurrency: 'EUR', walletBalance: 0, ibanHolder: 'Alex Fictif', ibanVerified: true, payoutMethod: 'iban', ibanLast4: '0189', airwallexBeneficiaryId: 'ben_fictif_alex' } });
  await db.collection('sitters').updateOne({ _id: S[1]._id }, { $set: { walletCurrency: 'EUR', walletBalance: 30, ibanHolder: 'Léa Fictive', ibanVerified: true, payoutMethod: 'iban', ibanLast4: '4421' } });
  await db.collection('walkers').updateOne({ _id: W[1]._id }, { $set: { walletCurrency: 'USD', walletBalance: 25 } });
  const wt = (u, role, type, amount, cur, status, h, extra = {}) => ({ _id: oid(), userId: u._id, userRole: role, type, amount, currency: cur, status, createdAt: at(h), updatedAt: at(h), ...extra });
  await ins('wallettransactions', [
    wt(S[0], 'sitter', 'credit_booking', 30, 'EUR', 'completed', 37 * 24, { bookingId: bkOld._id, balanceAfter: 30, meta: { withdrawable: true } }),
    wt(S[0], 'sitter', 'debit_withdrawal', 30, 'EUR', 'completed', 36 * 24, { balanceAfter: 0, withdrawalMethod: 'iban', referenceId: 'tr_fictif_211' }),
    wt(S[1], 'sitter', 'credit_booking', 30, 'EUR', 'completed', 11 * 24, { bookingId: null, balanceAfter: 30, meta: { withdrawable: true } }),
    wt(S[1], 'sitter', 'debit_withdrawal', 30, 'EUR', 'failed', 10 * 24, { balanceAfter: 0, withdrawalMethod: 'iban', meta: { failureReason: 'IBAN refusé par la banque (fictif)' } }),
    wt(S[1], 'sitter', 'debit_withdrawal', 20, 'EUR', 'pending', 5, { balanceAfter: 10, withdrawalMethod: 'iban' }),
    wt(W[1], 'walker', 'credit_booking', 25, 'USD', 'completed', 3, { balanceAfter: 25, meta: { withdrawable: true } }),
  ]);
  await ins('bugreports', [{ _id: oid(), kind: 'idea', status: 'open', title: 'Idée fictive : mode sombre', description: 'Suggestion fictive', platform: 'android', appVersion: '671', createdAt: at(10 * H) }]);
  const lg = { level: 'error', code: 'PAY_FAIL', screen: 'payment', message: 'Échec paiement pour fictif9@exemple.test tel +33 6 12 34 56 78 IBAN FR76 3000 6000 0112 3456 7890 189 code: 482193', detail: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.sig', route: '/airwallex/pay', status: 500, build: 671, version: '23.1.671', platform: 'ios', fp: 'fp-fictif-1', at: at(2 * H), createdAt: at(2 * H) };
  await ins('applogs655', [lg, { ...lg, at: at(H), createdAt: at(H) }]);
  await ins('bugreports', [{ _id: oid(), kind: 'bug', status: 'open', title: 'Bug fictif : bouton payer', description: 'Description fictive', platform: 'ios', appVersion: '671', createdAt: at(60 * H) }]);
  await ins('accountdeletions', [{ role: 'owner', reasons: ['other'], createdAt: at(D), deletedAt: at(D) }]);
};
