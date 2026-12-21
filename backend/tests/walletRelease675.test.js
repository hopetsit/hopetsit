'use strict';
/**
 * 675 — une garde libérée = UN crédit, sur une vraie base Mongo jetable (sans transaction : comme les autres tests).
 * Adapté de replica675 (ZIP du 21/12).
 */
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../src/services/notificationSender', () => ({ sendNotification: jest.fn(async () => ({})) }));
const wallet = require('../src/services/walletService');
const Tx = require('../src/models/WalletTransaction');
const Booking = require('../src/models/Booking');

jest.setTimeout(120000);
let mongo;
const id = () => new mongoose.Types.ObjectId();
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { dbName: 'isolated675' });
  await Tx.createIndexes();
}, 120000);
afterAll(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });
afterEach(() => jest.restoreAllMocks());

describe.each(['sitter', 'walker'])('libération %s', (role) => {
  const Model = require(`../src/models/${role === 'walker' ? 'Walker' : 'Sitter'}`);
  let uid; let a; let b;
  const pay = (bookingId, extra = {}) => wallet.creditWallet({ bookingId, userId: uid, userRole: role, amount: 24, ...extra });
  const balance = async () => (await Model.collection.findOne({ _id: uid })).walletBalance;
  const released = (bookingId) => Tx.countDocuments({ bookingId, 'meta.withdrawable': true });
  beforeEach(async () => {
    uid = id(); a = id(); b = id();
    await Model.collection.insertOne({ _id: uid, email: `${uid}@example.invalid`, walletBalance: 0, walletCurrency: 'EUR' });
  });

  test('deux exécutions en même temps, deux gardes : 48 €, pas 96 €', async () => {
    const out = await Promise.all([pay(a), pay(a), pay(b), pay(b)]);
    expect(await balance()).toBe(48);
    expect(await released(a)).toBe(1); expect(await released(b)).toBe(1);
    expect(out.every((r) => r.success)).toBe(true);
    expect(out.filter((r) => r.deduplicated)).toHaveLength(2);
    expect(await Tx.countDocuments({ userId: uid, status: 'pending' })).toBe(0);
  });
  test('historique au paiement, puis libération, puis rejeu', async () => {
    await pay(a, { withdrawable: false });
    expect(await balance()).toBe(0);
    await pay(a); expect((await pay(a)).deduplicated).toBe(true);
    expect(await balance()).toBe(24);
    expect(await Tx.countDocuments({ bookingId: a })).toBe(2);
  });
  test('une garde créditée AVANT la 675 (ligne sans clé) n\'est pas recréditée', async () => {
    await Tx.create({ userId: uid, userRole: role, type: 'credit_booking', amount: 24, currency: 'EUR', bookingId: a, status: 'completed', balanceAfter: 24, meta: { withdrawable: true } });
    expect((await pay(a)).deduplicated).toBe(true);
    expect(await balance()).toBe(0);
  });
  test('journal en panne : solde inchangé, un nouvel essai crédite une fois', async () => {
    jest.spyOn(Tx, 'create').mockRejectedValueOnce(new Error('simulation'));
    await expect(pay(a)).rejects.toThrow('simulation');
    expect(await balance()).toBe(0);
    await pay(a); expect(await balance()).toBe(24);
  });
  test('issue inconnue du solde : jamais un 2e crédit ni un faux succès', async () => {
    jest.spyOn(Model, 'findByIdAndUpdate').mockImplementationOnce(() => ({ select: async () => { throw new Error('réseau'); } }));
    await expect(pay(a)).rejects.toThrow('réseau');
    await expect(pay(a)).rejects.toMatchObject({ code: 'WALLET_CREDIT_UNCERTAIN' });
    expect(await balance()).toBe(0);
  });
  test('devise différente : refusé sans laisser de ligne bloquante', async () => {
    await Model.collection.updateOne({ _id: uid }, { $set: { walletBalance: 5, walletCurrency: 'USD' } });
    await expect(pay(a)).rejects.toMatchObject({ code: 'WALLET_CURRENCY_MISMATCH' });
    expect(await Tx.countDocuments({ bookingId: a })).toBe(0);
  });
  test('crédit en panne : la garde attend (« held »), puis elle est versée une fois', async () => {
    const { processScheduledSitterPayouts, processHeldPayouts } = require('../src/controllers/bookingController');
    const past = new Date(Date.now() - 60000);
    await Booking.collection.insertOne({ _id: a, ownerId: id(), [`${role}Id`]: uid, petIds: [], status: 'paid', paymentStatus: 'paid', paymentProvider: 'airwallex',
      confirmationStatus: 'confirmed', payoutStatus: 'scheduled', scheduledPayoutAt: past, date: '2026-12-20', timeSlot: '10:00', description: 'x', petName: 'Rex',
      pricing: { currency: 'EUR', totalPrice: 30, basePrice: 24, netPayout: 24, commission: 6 } });
    jest.spyOn(Tx, 'create').mockRejectedValueOnce(new Error('simulation'));
    await processScheduledSitterPayouts();
    expect(await Booking.collection.findOne({ _id: a })).toMatchObject({ payoutStatus: 'held', payoutError: 'WALLET_CREDIT_FAILED' });
    expect(await balance()).toBe(0);
    await processHeldPayouts();
    expect((await Booking.collection.findOne({ _id: a })).payoutStatus).toBe('completed');
    expect(await balance()).toBe(24);
  });
});
