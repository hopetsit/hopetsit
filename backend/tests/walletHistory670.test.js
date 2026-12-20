// 670 — « +18 € » affiché deux fois pour une seule promenade : la ligne d'historique disparaît quand le vrai crédit existe.
process.env.NODE_ENV = 'test';
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const WalletTransaction = require('../src/models/WalletTransaction');
require('../src/models/Booking');
const { getTransactions } = require('../src/controllers/walletController');

let mongo; const id = () => new mongoose.Types.ObjectId();
beforeAll(async () => { mongo = await MongoMemoryServer.create(); await mongoose.connect(mongo.getUri()); }, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
const list = async (userId, query = {}) => {
  let out; const res = { status() { return this; }, json(b) { out = b; return this; } };
  await getTransactions({ user: { id: String(userId), role: 'walker' }, query }, res);
  return out;
};
test('une seule ligne par réservation ; historique seul, autre montant et retrait gardés ; pages justes', async () => {
  const u = id(); const [b1, b2, b3] = [id(), id(), id()];
  const t = (o) => ({ userId: u, userRole: 'walker', type: 'credit_booking', amount: 18, currency: 'EUR', status: 'completed', balanceAfter: 0, ...o });
  await WalletTransaction.create([
    t({ bookingId: b1, meta: { withdrawable: false } }), t({ bookingId: b1, meta: { withdrawable: true }, balanceAfter: 18 }),
    t({ bookingId: b2, meta: { withdrawable: false } }), // virement direct : seule trace du paiement
    t({ bookingId: b3, meta: { withdrawable: false } }), t({ bookingId: b3, amount: 9, meta: { withdrawable: true } }), // montants différents : rien de caché
    t({ type: 'debit_withdrawal', bookingId: null, amount: 5 }),
  ]);
  const out = await list(u);
  expect(out.transactions.filter((x) => x.meta.withdrawable === false)).toHaveLength(2);
  expect(out.transactions).toHaveLength(5);
  expect(out.pagination.total).toBe(5);
  expect(await WalletTransaction.countDocuments({ userId: u })).toBe(6); // rien n'est supprimé
  expect((await list(id())).transactions).toEqual([]);
});
