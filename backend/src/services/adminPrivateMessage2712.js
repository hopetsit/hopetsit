'use strict';

/**
 * 27/12/2026 (BOB, Daniel : « écris à Alex seul, je devrais avoir cette possibilité dans l'admin, crée-moi un onglet ») —
 * un message PRIVÉ de l'équipe HoPetSit à UNE personne : cloche de l'app + notification sur le téléphone, et un e-mail
 * seulement si l'admin le demande. Personne d'autre ne le voit (le message d'équipe du chat, lui, est lu par les DEUX
 * personnes de la conversation). Sens unique : pour répondre, la personne écrit à contact@hopetsit.com.
 * Double envoi impossible : la clé envoyée par la page est unique. Chaque envoi est gardé (AdminPrivateMessage2712).
 */
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const TYPE = 'admin_private_2712';
// 600 caractères : le texte voyage deux fois dans la notification du téléphone, limitée à 4 Ko.
const MAX = 600;
const MODEL = { owner: 'Owner', sitter: 'Sitter', walker: 'Walker' };
const fail = (status, error) => Object.assign(new Error(error), { status });
const plain = (v) => { try { return require('../utils/encryption').decrypt(v) || String(v || ''); } catch (_) { return String(v || ''); } };

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  role: { type: String, enum: Object.keys(MODEL), required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, default: '' },
  text: { type: String, required: true },
  withEmail: { type: Boolean, default: false },
  adminId: { type: String, default: '' },
  push: { type: String, default: '' },
  bell: { type: Boolean, default: false },
  email: { type: String, default: '' },
}, { timestamps: true });
const Log = () => mongoose.models.AdminPrivateMessage2712 || mongoose.model('AdminPrivateMessage2712', schema);

/** Envoie à UNE personne. `deps.send` : pour les tests. */
async function sendPrivate({ role, userId, text, withEmail, key, adminId }, deps = {}) {
  const clean = typeof text === 'string' ? text.replace(/\r\n/g, '\n').trim() : '';
  if (typeof role !== 'string' || !MODEL[role]) throw fail(400, 'Rôle invalide.');
  if (typeof userId !== 'string' || !/^[a-f0-9]{24}$/i.test(userId)) throw fail(400, 'Personne invalide.');
  if (!clean) throw fail(400, 'Message vide.');
  if (clean.length > MAX) throw fail(400, `Message trop long (${MAX} caractères au plus).`);
  if (typeof key !== 'string' || !/^[\w-]{8,80}$/.test(key)) throw fail(400, "Clé d'envoi manquante.");
  const user = await require(`../models/${MODEL[role]}`).findById(userId).select('name').lean();
  if (!user) throw fail(404, 'Personne introuvable.');
  const mail = withEmail === true;
  let doc;
  try {
    doc = await Log().create({ key, role, userId, name: plain(user.name).trim().slice(0, 120), text: clean, withEmail: mail, adminId: String(adminId || '').slice(0, 40) });
  } catch (e) {
    if (e && e.code === 11000) return { created: false };
    throw e;
  }
  const send = deps.send || require('./notificationSender').sendNotification;
  let r = null;
  try {
    r = await send({ userId, role, type: TYPE, data: { text: clean }, channels: mail ? null : { email: false } });
  } catch (e) {
    logger.warn(`[privé2712] envoi : ${e && e.message}`);
    await Log().updateOne({ _id: doc._id }, { $set: { push: 'failed' } });
    throw fail(502, "L'envoi a échoué. Réessaie.");
  }
  const out = { push: String((r && r.push) || 'none'), bell: !!(r && r.bell), email: mail ? String((r && r.email) || 'none') : 'not_asked' };
  await Log().updateOne({ _id: doc._id }, { $set: out });
  return { created: true, id: String(doc._id), ...out };
}

/** Les derniers envois, le plus récent d'abord. Jamais d'adresse e-mail. */
async function list(limit = 50) {
  const rows = await Log().find({}).sort({ createdAt: -1 }).limit(Math.min(Number(limit) || 50, 100)).lean();
  return rows.map((m) => ({ id: String(m._id), role: m.role, userId: String(m.userId), name: m.name, text: m.text, withEmail: m.withEmail, push: m.push, bell: m.bell, email: m.email, createdAt: m.createdAt }));
}

module.exports = { sendPrivate, list, TYPE, MAX };
