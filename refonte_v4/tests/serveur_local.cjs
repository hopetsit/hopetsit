// ADA 21/12/2026 — refonte V4, lot 1 : serveur LOCAL de recette.
// Base MongoDB EN MÉMOIRE (mongodb-memory-server), données 100 % SYNTHÉTIQUES (@exemple.test),
// aucune variable de production, aucun appel sortant voulu. Sert l'admin du dépôt sur /admin.
// Usage : node refonte_v4/tests/serveur_local.cjs [port]   → écrit le jeton admin de TEST dans
// refonte_v4/tests/.jeton_local (fichier local, jamais commité).
const path = require('path');
const fs = require('fs');
const B = path.join(__dirname, '..', '..', 'backend');
const req = (m) => require(require.resolve(m, { paths: [B] }));
for (const k of Object.keys(process.env)) if (/MONGO|AIRWALLEX|STRIPE|PAYPAL|FIREBASE|CLOUDINARY|SMTP|RESEND|SENTRY|REDIS|OPENAI|META|GOOGLE/i.test(k)) delete process.env[k];
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'jeton_local_de_recette_'.padEnd(64, 'x');
process.env.ADMIN_ALLOWED_EMAIL = 'admin@exemple.test';
const PORT = Number(process.argv[2] || 5099);
process.env.ALLOWED_ORIGINS = 'http://localhost:' + PORT; // l'admin local appelle l'API locale (même origine)
// Firebase : faux module (aucune clé, aucun envoi de notification).
const fbPath = path.join(B, 'src', 'config', 'firebaseAdmin.js');
const faux = new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : faux), apply: () => faux });
const fauxFb = { messaging: () => ({ send: async () => 'local', sendEachForMulticast: async () => ({ successCount: 0, failureCount: 0, responses: [] }), sendMulticast: async () => ({ successCount: 0, failureCount: 0, responses: [] }) }), auth: () => ({ verifyIdToken: async () => { throw new Error('local'); } }), apps: [], credential: {} };
require.cache[fbPath] = { id: fbPath, filename: fbPath, loaded: true, exports: fauxFb };
// Limites de débit coupées EN LOCAL seulement (les captures enchaînent les pages plus vite qu'un humain).
const rlPath = require.resolve('express-rate-limit', { paths: [B] });
const passe = () => (req, res, next) => next(); passe.ipKeyGenerator = (ip) => String(ip || ''); passe.rateLimit = passe; passe.default = passe;
require.cache[rlPath] = { id: rlPath, filename: rlPath, loaded: true, exports: passe };
process.env.READ_LIMIT_657 = 'off';
(async () => {
  const { MongoMemoryServer } = req('mongodb-memory-server');
  const mongoose = req('mongoose');
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
  await require('./jeu_synthetique.cjs')(mongoose);
  // 22/12/2026 (ADA) — option INSCRITS_2212=1 (recette_inscrits.py) : quatre comptes fictifs de plus, pour que le nombre de
  // personnes diffère du nombre de profils et que chaque règle du serveur (utils/userCounts, utils/robot1912) se voie dans
  // la réponse de /admin/stats. Sans l'option, le jeu de données reste celui des autres recettes.
  if (process.env.INSCRITS_2212 === '1') {
    const db = mongoose.connection.db; const now = new Date();
    const base = { city: 'Zone fictive', country: 'FR', verified: true, createdAt: now, updatedAt: now, location: { city: 'Zone fictive', lat: -35, lng: -30 } };
    await db.collection('walkers').insertOne({ ...base, name: 'Lina Fictive', email: 'fictif3@exemple.test' }); // 2e profil d'une personne déjà propriétaire
    await db.collection('owners').insertOne({ ...base, name: 'Maison Fictive', email: 'hopetsit@exemple.test' }); // adresse interne : écartée
    await db.collection('sitters').insertOne({ ...base, name: 'Equipe Fictive', email: 'equipe@exemple.test', isStaff: true }); // équipe, adresse ordinaire : comptée (règle v589)
    await db.collection('owners').insertOne({ ...base, name: 'Robot Fictif', email: 'robot@exemple.test', location: { city: 'Zone fictive', lat: 37.4220009, lng: -122.0840607 } }); // téléphone de test de Google : écarté
    await require(path.join(B, 'src', 'utils', 'robot1912.js')).refresh();
  }
  if (process.env.PERF_2512 === '1') await require('./jeu_perf2512.cjs')(mongoose); // 25/12 (BOB) — page « Performance & Conversion »
  const app = require(path.join(B, 'src', 'app.js'));
  const jwt = req('jsonwebtoken');
  const token = jwt.sign({ id: new mongoose.Types.ObjectId().toString(), role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  fs.writeFileSync(path.join(__dirname, '.jeton_local'), token);
  app.listen(PORT, () => console.log('PRET http://localhost:' + PORT + '/admin'));
})().catch((e) => { console.error(e); process.exit(1); });
