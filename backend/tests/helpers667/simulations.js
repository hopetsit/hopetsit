'use strict';

/** 667 — simulations communes (à passer à jest.mock depuis chaque test ; ce fichier n'est pas un test). */
const AWX = { created: [], intents: {}, attempts: {}, refunds: [], reject: {}, n: 0, lists: 0 };
const airwallex = (actual) => ({
  ...actual,
  findOrCreateCustomer: async ({ userId }) => ({ id: `cus_${userId}`, merchant_customer_id: userId }),
  findCustomerByMerchantId: async () => null,
  retrieveCustomer: async (id) => ({ id }),
  listAllPaymentConsents: async () => [],
  listPaymentMethods: async () => [],
  createPlatformPaymentIntent: async (body) => {
    AWX.n += 1;
    const { centsToMajor } = actual._test667 || {};
    const major = centsToMajor ? centsToMajor(body.amount, body.currency) : (['KRW', 'JPY'].includes(body.currency) ? Math.round(body.amount / 100) : body.amount / 100);
    const pi = { id: `int_667_${AWX.n}`, client_secret: `cs_${AWX.n}`, status: 'REQUIRES_PAYMENT_METHOD', amount: major, currency: body.currency, metadata: body.metadata || {}, created_at: new Date().toISOString() };
    AWX.created.push(pi); AWX.intents[pi.id] = pi; return pi;
  },
  retrievePaymentIntent: async (id) => {
    if (AWX.reject[id]) throw new Error(AWX.reject[id]);
    const pi = AWX.intents[id];
    if (!pi) { const e = new Error('PaymentIntent not found'); e.status = 404; throw e; }
    return { ...pi };
  },
  listPaymentAttempts: async (id) => { AWX.lists += 1; return { items: AWX.attempts[id] || [] }; },
  cancelPaymentIntent: async (id) => {
    const pi = AWX.intents[id];
    if (pi && pi.status === 'SUCCEEDED') { const e = new Error('The PaymentIntent status SUCCEEDED is invalid for operation cancel.'); e.status = 400; throw e; }
    if (pi) pi.status = 'CANCELLED';
    return { id, status: 'CANCELLED' };
  },
  createRefund: async ({ paymentIntentId, amount }) => {
    const pi = AWX.intents[paymentIntentId];
    const r = { id: `rf_${paymentIntentId}`, amount: amount != null ? amount / 100 : pi.amount, currency: pi.currency, status: 'RECEIVED' };
    AWX.refunds.push(r); return r;
  },
  constructWebhookEvent: (body) => body,
});
const auth = () => ({
  requireAuth: (req, res, next) => {
    const id = req.headers['x-test-user'];
    if (!id) return res.status(401).json({ error: 'auth' });
    req.user = { id, role: req.headers['x-test-role'] || 'owner' };
    return next();
  },
  requireRole: (...roles) => (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'forbidden' })),
  requireVerifiedEmail: (req, res, next) => next(),
  attachUserFromToken: (req, res, next) => next(),
  attachOwnerFromToken: (req, res, next) => next(),
  optionalAuth: (req, res, next) => { const id = req.headers['x-test-user']; if (id) req.user = { id, role: req.headers['x-test-role'] || 'owner' }; return next(); },
});
const limiters = () => {
  const pass = (req, res, next) => next();
  return { readLimiter657: pass, readsApart657: () => pass, readKey657: () => 'x', READ_MAX_657: 1e6, authLimiter: pass, signupFlowLimiter: pass, isSignupFlow: () => false, sensitiveLimiter: pass, adminLoginLimiter: pass, adminLimiter: pass };
};
const MAILS = [];
const email = (actual) => ({
  ...actual,
  sendEmail: async (to, subject, text, html) => { MAILS.push({ to: String(to || '').toLowerCase(), subject: String(subject || ''), text: String(text || ''), html: String(html || '') }); return { messageId: 'mock' }; },
  sendTemplatedEmail: async () => ({}),
});
const emitter = () => ({
  emitToUser: () => {}, emitToUsersAllRoles: () => 0, emitToConversation: () => {}, emitChatMessage: () => {}, touchConversationOpen: () => {},
  buildPresenceIndex: async () => new Map(), isIdentityOnline: () => false, isUserOnline: async () => false, isConversationOpenFor: async () => false,
});
const geocode = () => ({ baseCityName: (c) => String(c || ''), geocodeCity: async () => null, peekCity: () => undefined, warmCities: () => {}, ensureAnchorsLoaded: async () => {} });

module.exports = { AWX, MAILS, limiters, airwallex, auth, email, emitter, geocode };
