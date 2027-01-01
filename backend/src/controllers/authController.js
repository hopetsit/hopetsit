const dayjs = require('dayjs');
const jwt = require('jsonwebtoken');

const Owner = require('../models/Owner');
const Admin = require('../models/Admin');
const Sitter = require('../models/Sitter');
const Walker = require('../models/Walker');
const VerificationCode = require('../models/VerificationCode');
const { sendVerificationEmail, sendPasswordResetEmail, sendEmail } = require('../services/emailService');

// v565 point 6 (audit e-mails) — l'e-mail de réinitialisation du mot de passe
// (emailService.sendPasswordResetEmail) est en anglais figé. On l'envoie ici
// dans la langue du compte (appLocale des 3 profils, sinon `language`) avec un
// dictionnaire local 9 langues ; sendPasswordResetEmail reste le repli.
const RESET_I18N = {
  fr: { subject: 'Réinitialisation de ton mot de passe HoPetSit', title: 'Réinitialiser ton mot de passe', intro: 'Utilise ce code pour réinitialiser ton mot de passe HoPetSit :', expires: 'Il expire dans 10 minutes.', ignore: "Si tu n'es pas à l'origine de cette demande, ignore cet e-mail.", team: "L'équipe HoPetSit" },
  en: { subject: 'Reset your HoPetSit password', title: 'Reset your password', intro: 'Use the following code to reset your HoPetSit password:', expires: 'It expires in 10 minutes.', ignore: "If you didn't request this, you can ignore this email.", team: 'The HoPetSit Team' },
  es: { subject: 'Restablece tu contraseña de HoPetSit', title: 'Restablecer tu contraseña', intro: 'Usa este código para restablecer tu contraseña de HoPetSit:', expires: 'Caduca en 10 minutos.', ignore: 'Si no has solicitado esto, ignora este correo.', team: 'El equipo de HoPetSit' },
  de: { subject: 'HoPetSit-Passwort zurücksetzen', title: 'Passwort zurücksetzen', intro: 'Verwende diesen Code, um dein HoPetSit-Passwort zurückzusetzen:', expires: 'Er läuft in 10 Minuten ab.', ignore: 'Wenn du das nicht angefordert hast, ignoriere diese E-Mail.', team: 'Das HoPetSit-Team' },
  it: { subject: 'Reimposta la tua password HoPetSit', title: 'Reimposta la tua password', intro: 'Usa questo codice per reimpostare la tua password HoPetSit:', expires: 'Scade tra 10 minuti.', ignore: 'Se non hai richiesto tu questa operazione, ignora questa e-mail.', team: 'Il team HoPetSit' },
  pt: { subject: 'Redefinir a sua palavra-passe HoPetSit', title: 'Redefinir a sua palavra-passe', intro: 'Use este código para redefinir a sua palavra-passe HoPetSit:', expires: 'Expira em 10 minutos.', ignore: 'Se não fez este pedido, ignore este e-mail.', team: 'A equipa HoPetSit' },
  ko: { subject: 'HoPetSit 비밀번호 재설정', title: '비밀번호 재설정', intro: '다음 코드를 사용해 HoPetSit 비밀번호를 재설정하세요:', expires: '이 코드는 10분 후 만료됩니다.', ignore: '요청하지 않으셨다면 이 이메일을 무시하세요.', team: 'HoPetSit 팀' },
  ja: { subject: 'HoPetSit パスワードの再設定', title: 'パスワードの再設定', intro: '次のコードを使って HoPetSit のパスワードを再設定してください：', expires: 'このコードは10分で失効します。', ignore: 'お心当たりがない場合は、このメールを無視してください。', team: 'HoPetSit チーム' },
  pl: { subject: 'Zresetuj hasło HoPetSit', title: 'Zresetuj swoje hasło', intro: 'Użyj tego kodu, aby zresetować hasło HoPetSit:', expires: 'Kod wygasa za 10 minut.', ignore: 'Jeśli to nie Ty, zignoruj tę wiadomość.', team: 'Zespół HoPetSit' },
};
const sendPasswordResetEmailI18n = async (email, code, lang) => {
  const t = RESET_I18N[lang] || RESET_I18N.en;
  const text = `${t.title}

${t.intro} ${code}
${t.expires}

${t.ignore}

— ${t.team}`;
  const html = `<div style="font-family:-apple-system,Arial,Helvetica,sans-serif;max-width:560px;margin:auto;padding:28px;background:#fff;border:1px solid #eee;border-radius:14px;color:#1D1D1F">
  <p style="font-size:20px;font-weight:700;margin:0 0 8px">🐾 HoPetSit</p>
  <h2 style="margin:0 0 12px">${t.title}</h2>
  <p>${t.intro}</p>
  <div style="font-size:30px;font-weight:800;letter-spacing:8px;background:#F5F5F7;padding:16px;text-align:center;border-radius:12px;margin:0 0 16px">${code}</div>
  <p style="color:#6E6E73;font-size:13px">${t.expires}</p>
  <p style="color:#6E6E73;font-size:12px">${t.ignore}</p>
  <p style="margin-top:24px">— ${t.team}</p>
</div>`;
  await sendEmail(email, t.subject, text, html);
};
// v23.1 part 133 — Phase 7 audit P7-7 : OTP stocké en SHA-256.
const { generateVerificationCode, hashCode, compareCode } = require('../utils/code');
// v562 — langue de l'e-mail de vérification (appLocale de l'app, sinon « language »
// choisi à l'inscription, sinon anglais). Mêmes règles que le cycle de vie.
const VERIFY_LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const verifyLang = (a, b) => {
  const raw = String(a || b || '').toLowerCase().trim();
  const names = { 'français': 'fr', 'francais': 'fr', 'french': 'fr', 'english': 'en', 'anglais': 'en', 'español': 'es', 'espanol': 'es', 'spanish': 'es', 'deutsch': 'de', 'german': 'de', 'italiano': 'it', 'italian': 'it', 'português': 'pt', 'portugues': 'pt', 'portuguese': 'pt', 'polski': 'pl', 'polish': 'pl', '한국어': 'ko', 'korean': 'ko', '日本語': 'ja', 'japanese': 'ja' };
  if (names[raw]) return names[raw];
  const short = raw.slice(0, 2);
  return VERIFY_LANGS.includes(short) ? short : 'en';
};

const { sanitizeUser } = require('../utils/sanitize');
const firebaseAdmin = require('../config/firebaseAdmin');
const { normalizeCurrency, DEFAULT_CURRENCY } = require('../utils/currency');
const { countryToCurrency, resolveSignupCountry, socialSignupCurrency } = require('../utils/countryCurrency'); // 17/10 devise du pays
const logger = require('../utils/logger');

// v532 — meme source que PATCH /users/me/accept-terms (userController)
// pour que la version acceptee a l inscription soit coherente.
// 667 (BOB) — `TERMS_VERSION` n'est pas posé sur Render : chaque inscription notait « v1.0 ». On note la version en cours.
const TERMS_VERSION = process.env.TERMS_VERSION || require('../utils/billingMandate').BILLING_MANDATE_VERSION;

const OWNER_SERVICES = ['Pet Sitting', 'House Sitting', 'Day Care', 'Long Stay'];
const SITTER_SERVICES = [...OWNER_SERVICES, 'Dog Walking'];
// Walker services focused on walking variants.
const WALKER_SERVICES = ['Dog Walking', 'Solo Walk', 'Group Walk', 'Puppy Walk'];
// Shared list of all valid roles across the platform.
const VALID_ROLES = ['owner', 'sitter', 'walker'];

const isValidEmail = (value) => {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
};

const parseOptionalNonNegativeRate = (value, fieldName) => {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${fieldName} must be a non-negative number.`);
  }
  return parsed;
};

const signAuthToken = (payload, options = {}) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  // 29/12/2026 — `iatMs` : l'instant où le contrôle de l'identifiant a commencé (par défaut : maintenant). Sert à
  // savoir, à la milliseconde, si ce jeton est d'avant ou d'après une coupure des accès (utils/sessionCut2912).
  return jwt.sign({ iatMs: Date.now(), ...payload }, process.env.JWT_SECRET, {
    // v23.1 part 37 — Daniel : pas d'auto-logout sauf si user logout ou
    // app fermée. JWT 30j (au lieu de 7j) → user reste connecté ~1 mois.
    // v23.1.254 — Daniel (fondateur, teste en permanence) en avait marre du
    // "Session expirée" tous les 30j → token allongé à 365j. JWT_SECRET
    // reste stable (env Render) donc rien n'invalide les tokens existants ;
    // les nouveaux durent 1 an.
    expiresIn: '365d',
    ...options,
  });
};

// v575 P1-5 — `findAccountByEmail` renvoyait TOUJOURS l'Owner en priorité.
// Une personne peut avoir jusqu'à 3 documents pour le même e-mail : le
// paramètre `preferredRole` (facultatif) permet à l'appelant qui connaît le
// rôle courant — `chooseService` via `req.user.role` ou le corps — de viser
// le bon document. Sans lui, l'ordre historique owner → sitter → walker est
// conservé : aucun appelant existant ne change de comportement.
const AUTH_ROLE_MODELS = { owner: Owner, sitter: Sitter, walker: Walker };
const AUTH_ROLE_ORDER = ['owner', 'sitter', 'walker'];

const findAccountByEmail = async (email, preferredRole) => {
  const lower = email.toLowerCase();
  const wanted = String(preferredRole || '').toLowerCase();
  const order = AUTH_ROLE_MODELS[wanted]
    ? [wanted, ...AUTH_ROLE_ORDER.filter((r) => r !== wanted)]
    : AUTH_ROLE_ORDER;
  for (const role of order) {
    const account = await AUTH_ROLE_MODELS[role].findOne({ email: lower });
    if (account) return { role, account };
  }
  return null;
};


/**
 * v22.5 — Bug R1 : returns the list of roles this account exists as in the
 * DB, looking across all 3 role collections by email (and oldId when
 * available). Each item: { role, _id }. Used at login to surface a
 * multi-role picker in the UI when length > 1.
 *
 * Defensive: never throws — on Mongo error returns [] so the login flow
 * keeps working.
 */
const findAvailableRolesForAccount = async (email, oldId) => {
  if (!email) return [];
  try {
    const lower = email.toLowerCase();
    const filters = [{ email: lower }];
    if (oldId) filters.push({ oldId });
    const orFilter = { $or: filters };
    const [owners, sitters, walkers] = await Promise.all([
      Owner.find(orFilter).select('_id email oldId').lean(),
      Sitter.find(orFilter).select('_id email oldId').lean(),
      Walker.find(orFilter).select('_id email oldId').lean(),
    ]);
    const results = [];
    if (owners.length) results.push({ role: 'owner', _id: owners[0]._id });
    if (sitters.length) results.push({ role: 'sitter', _id: sitters[0]._id });
    if (walkers.length) results.push({ role: 'walker', _id: walkers[0]._id });
    return results;
  } catch (err) {
    logger.error({ err }, '[findAvailableRolesForAccount] failed');
    return [];
  }
};

// v546 — photo de profil complétée depuis un rôle frère quand elle est vide
// (bug « la photo disparaît sur l'autre téléphone »). Cf. utils/avatarFallback.
const { ensureAvatarFromSiblingRoles } = require('../utils/avatarFallback');

// v565 audit-inscription — « un compte, trois profils » : l'e-mail est
// vérifié UNE fois pour la personne. AVANT, /auth/verify et /auth/verify-link
// ne posaient `verified:true` que sur le PREMIER profil trouvé (ordre fixe
// owner > sitter > walker) : un promeneur qui possédait aussi un profil owner
// validait l'owner, et son profil walker restait « non vérifié » pour
// toujours (nouveau code à chaque login, actions d'argent bloquées).
const markVerifiedAcrossRoles = async (email, proofSource = '') => {
  const lower = String(email || '').toLowerCase();
  if (!lower) return;
  await Promise.all([Owner, Sitter, Walker].map((M) =>
    M.updateMany({ email: lower }, { $set: { verified: true } }),
  ));
  // 677 — la règle « jamais confirmé » dépend de ce champ : les groupes gardés une minute sont oubliés.
  try { require('../utils/identityGroup').invalidateIdentityGroup(); require('../utils/personScope').resetPersonCache(); } catch (_) { /* une minute au plus */ }
  // 27/10 (SAM, décision de Daniel) — `proofSource` non vide = l'appelant a constaté un VRAI
  // geste sur cette boîte (code, lien, réinitialisation, clic d'un e-mail) : on le date une fois.
  if (proofSource) await markEmailProven(lower, proofSource);
};

/** 27/10 (SAM) — date la première preuve réelle de l'e-mail (profil propriétaire). */
const markEmailProven = async (email, source) => {
  const lower = String(email || '').toLowerCase();
  if (!lower) return;
  try {
    await Owner.updateMany({ email: lower, emailProvenAt: null }, { $set: { emailProvenAt: new Date(), emailProofSource: String(source || 'click').slice(0, 20) } });
  } catch (e) { logger.warn(`[auth] preuve e-mail non notée : ${e && e.message ? e.message : e}`); }
};

// v565 — les 3 docs (éventuels) d'un e-mail, pour savoir s'il reste un profil
// non vérifié (verify-link) ou pour préférer le rôle demandé (Google/Apple).
const findAllAccountsByEmail = async (email) => {
  const lower = String(email || '').toLowerCase();
  const [owner, sitter, walker] = await Promise.all([
    Owner.findOne({ email: lower }),
    Sitter.findOne({ email: lower }),
    Walker.findOne({ email: lower }),
  ]);
  const out = [];
  if (owner) out.push({ role: 'owner', account: owner });
  if (sitter) out.push({ role: 'sitter', account: sitter });
  if (walker) out.push({ role: 'walker', account: walker });
  return out;
};

// v565 — un code encore valable et envoyé il y a moins de 10 min n'est PAS
// régénéré. CAUSE RACINE d'une partie des « jamais vérifié » : l'app appelle
// /auth/login juste après /auth/signup (entrée directe v535), et le login
// d'un compte non vérifié régénérait un code → 2 e-mails en 2 secondes, et le
// bouton « Activer mon compte » du PREMIER e-mail répondait « Lien expiré ».
const CODE_REUSE_WINDOW_MS = 10 * 60 * 1000;
const hasFreshVerificationCode = (record) => {
  if (!record || !record.expiresAt) return false;
  if (dayjs(record.expiresAt).isBefore(dayjs())) return false;
  const sentAt = record.updatedAt || record.createdAt;
  if (!sentAt) return false;
  return Date.now() - new Date(sentAt).getTime() < CODE_REUSE_WINDOW_MS;
};

// v565 — langue de l'e-mail : l'app envoie { role, user } → appLocale /
// language sont DANS user.* (le niveau racine restait vide → e-mail toujours
// en anglais, sans prénom : `req.body.name` n'existe pas).
const signupLang = (body) => {
  const u = (body && body.user) || {};
  return verifyLang(body.appLocale || u.appLocale, body.language || u.language);
};
// v565 audit-inscription (décision Daniel 18/09) — VILLE OBLIGATOIRE côté
// serveur, sans casser les anciennes apps : l'app envoie `X-App-Version`
// (ex. « 23.1.562+565 », build après le « + ») et `X-App-Platform`, le site
// envoie `X-App-Version: web`. Build ≥ 565 ou web → 400 CITY_REQUIRED si la
// ville manque ; sans en-tête ou build < 565 → tolérant (comportement d'avant).
const CITY_REQUIRED_MIN_BUILD = 565;
// 29/09 (NEO) — une « ville » qui est une adresse e-mail compte comme absente.
const { cleanCity } = require('../utils/cleanCity2909');
const clientRequiresCity = (req) => {
  const raw = String(req.headers?.['x-app-version'] || '').trim().toLowerCase();
  if (!raw) return false;
  if (raw === 'web') return true;
  const plus = raw.split('+');
  const build = plus.length > 1 ? parseInt(plus[plus.length - 1], 10) : NaN;
  if (Number.isFinite(build)) return build >= CITY_REQUIRED_MIN_BUILD;
  const last = parseInt(raw.split('.').pop(), 10); // « 23.1.565 » sans « + »
  return Number.isFinite(last) && last >= CITY_REQUIRED_MIN_BUILD;
};
const CITY_REQUIRED_I18N = {
  fr: 'Merci d\'indiquer ta ville : elle est obligatoire pour créer ton compte.',
  en: 'Please enter your city: it is required to create your account.',
  es: 'Indica tu ciudad: es obligatoria para crear tu cuenta.',
  de: 'Bitte gib deine Stadt an: Sie ist für die Kontoerstellung erforderlich.',
  it: 'Inserisci la tua città: è obbligatoria per creare l\'account.',
  pt: 'Indica a tua cidade: é obrigatória para criar a tua conta.',
  pl: 'Podaj swoje miasto: jest wymagane do utworzenia konta.',
  ko: '도시를 입력해 주세요. 계정을 만들려면 필수입니다.',
  ja: 'お住まいの都市を入力してください。アカウント作成に必須です。',
};
// 01/01/2027 (NEO, build 676, ordre de Daniel du 29/12 : « ça, à tout corriger dans le prochain build »).
/**
 * Numéro de build annoncé par l'app (« 23.1.636+676 » → 676), lu comme partout ailleurs (utils/pastStart663.buildOf) :
 * seulement après le « + ». 0 : site, en-tête absent ou illisible, ou nom de version seul (« 23.1.635 » n'est PAS le
 * build 635). Sans numéro, on ne présume jamais d'une app récente pour COUPER des accès.
 */
const clientBuild676 = (req) => {
  const m = String((req && req.headers && req.headers['x-app-version']) || '').trim().match(/\+(\d{1,6})$/);
  return m ? Number(m[1]) : 0;
};
const isOff676 = (name) => String(process.env[name] || '').trim().toLowerCase() === 'off';
// VIEILLES APPS (avant le build 643) : elles créaient encore un compte avec l'adresse e-mail d'autrui, sans preuve.
// La preuve de la boîte (`emailProof`) est maintenant exigée à TOUTE inscription e-mail + mot de passe, quelle que soit
// l'app. Les apps 643 et plus savent la demander (code EMAIL_PROOF_REQUIRED) ; les autres reçoivent une phrase claire,
// dans leur langue : « mets l'app à jour » (400 : le seul refus dont ces apps affichent le texte tel quel).
// Coupe-circuit sans republier : SIGNUP_PROOF_ALL_676=off. Avec EMAIL_FIRST_1711=off (plus aucun code envoyé), la règle
// se coupe d'elle-même : sinon plus personne ne pourrait s'inscrire.
// Elle suit aussi l'interrupteur général de la preuve (SIGNUP_EMAIL_PROOF_REQUIRED=off, utils/emailProof1711).
const PROOF_MIN_BUILD_676 = 643;
const signupProofForAll676 = () =>
  !['SIGNUP_PROOF_ALL_676', 'EMAIL_FIRST_1711', 'SIGNUP_EMAIL_PROOF_REQUIRED'].some(isOff676);
// Le build 643 s'appelle 23.1.607 (commit 8e518fd0, 17/11/2026 : « version: 23.1.607+643 »). Une app qui n'enverrait que
// son nom de version (numéro de build illisible sur le téléphone) est jugée sur ce nom : à partir de 23.1.607 elle sait
// demander le code, on ne lui dit donc jamais « app trop ancienne ».
const PROOF_MIN_NAME_676 = [23, 1, 607];
const knowsEmailProof676 = (req) => {
  const raw = String((req && req.headers && req.headers['x-app-version']) || '').trim().toLowerCase();
  if (raw === 'web') return true;
  if (clientBuild676(req)) return clientBuild676(req) >= PROOF_MIN_BUILD_676;
  const m = raw.match(/^(\d{1,4})\.(\d{1,4})\.(\d{1,6})$/);
  if (!m) return false;
  const v = m.slice(1).map(Number);
  const i = v.findIndex((x, k) => x !== PROOF_MIN_NAME_676[k]);
  return i < 0 || v[i] > PROOF_MIN_NAME_676[i];
};
const APP_UPDATE_I18N_676 = {
  fr: 'Ta version de l\'app est trop ancienne pour créer un compte. Mets HoPetSit à jour dans ton store, puis recommence.',
  en: 'Your app version is too old to create an account. Update HoPetSit in your app store, then try again.',
  es: 'Tu versión de la app es demasiado antigua para crear una cuenta. Actualiza HoPetSit en tu tienda de apps y vuelve a intentarlo.',
  de: 'Deine App-Version ist zu alt, um ein Konto zu erstellen. Aktualisiere HoPetSit in deinem App-Store und versuche es erneut.',
  it: 'La tua versione dell\'app è troppo vecchia per creare un account. Aggiorna HoPetSit nel tuo store e riprova.',
  pt: 'A tua versão da app é demasiado antiga para criar uma conta. Atualiza o HoPetSit na tua loja de apps e tenta de novo.',
  pl: 'Twoja wersja aplikacji jest zbyt stara, aby utworzyć konto. Zaktualizuj HoPetSit w sklepie z aplikacjami i spróbuj ponownie.',
  ko: '앱 버전이 너무 오래되어 계정을 만들 수 없어요. 앱 스토어에서 HoPetSit을 업데이트한 뒤 다시 시도해 주세요.',
  ja: 'アプリのバージョンが古いため、アカウントを作成できません。ストアで HoPetSit を更新してから、もう一度お試しください。',
};

const hasCity = (user) =>
  !!(cleanCity(user?.city) || cleanCity(user?.location?.city));
const cityRequiredResponse = (req, res, lang) =>
  res.status(400).json({
    code: 'CITY_REQUIRED',
    error: CITY_REQUIRED_I18N[lang] || CITY_REQUIRED_I18N.en,
  });

const appLocaleOf = (body) => {
  const u = (body && body.user) || {};
  const raw = String(body.appLocale || u.appLocale || '').toLowerCase().trim().slice(0, 2);
  return VERIFY_LANGS.includes(raw) ? raw : '';
};

const generateRandomPassword = () => {
  return `firebase_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
};

/**
 * Processes location data from frontend. Optional: returns undefined when no valid coordinates.
 * Only returns a location object when valid [lng, lat] exist (safe for MongoDB 2dsphere index).
 *
 * @param {Object} locationData - Location data from request
 * @returns {Object|undefined} GeoJSON Point with coordinates, or undefined
 */
const processLocationData = (locationData) => {
  if (!locationData || typeof locationData !== 'object') return undefined;

  let latitude = null;
  let longitude = null;

  if (locationData.coordinates && Array.isArray(locationData.coordinates)) {
    [longitude, latitude] = locationData.coordinates;
  } else if (locationData.lat !== undefined && locationData.lng !== undefined) {
    latitude = typeof locationData.lat === 'number' ? locationData.lat : parseFloat(locationData.lat);
    longitude = typeof locationData.lng === 'number' ? locationData.lng : parseFloat(locationData.lng);
  } else if (locationData.latitude !== undefined && locationData.longitude !== undefined) {
    latitude = typeof locationData.latitude === 'number' ? locationData.latitude : parseFloat(locationData.latitude);
    longitude = typeof locationData.longitude === 'number' ? locationData.longitude : parseFloat(locationData.longitude);
  }

  const valid =
    latitude != null && longitude != null &&
    !isNaN(latitude) && !isNaN(longitude) &&
    longitude >= -180 && longitude <= 180 &&
    latitude >= -90 && latitude <= 90;

  if (!valid) return undefined;

  return {
    type: 'Point',
    coordinates: [longitude, latitude],
    city: cleanCity(locationData.city), // 29/09 (NEO) — jamais une adresse e-mail
  };
};

const signup = async (req, res) => {
  try {
    const { role, user } = req.body;

    if (!role || !VALID_ROLES.includes(role)) {
      return res.status(400).json({
        error: `Invalid role. Expected one of: ${VALID_ROLES.map((r) => `"${r}"`).join(', ')}.`,
      });
    }

    if (!user?.email || !user?.password || !user?.name) {
      return res.status(400).json({ error: 'Missing required fields: name, email, password.' });
    }
    if (clientRequiresCity(req) && !hasCity(user)) {
      return cityRequiredResponse(req, res, signupLang(req.body));
    }

    // 29/12/2026 (BOB) — adresse lue comme les modèles la rangent (sans espaces autour, en minuscules) : sinon la
    // recherche d'un profil existant pouvait le manquer alors que l'enregistrement, lui, retombait sur la même adresse.
    const sib2912 = require('../utils/signupSibling2912');
    const email = sib2912.on() ? sib2912.normalizeEmail(user.email) : user.email.toLowerCase();
    if (!email) return res.status(400).json({ error: 'Missing required fields: name, email, password.' });
    // 1711 (NEO, ordre de Daniel) — « e-mail d'abord » : `emailProof` (routes/emailFirst1711) = la personne a déjà
    // tapé le bon code pour CETTE adresse → compte créé directement vérifié, aucun e-mail de code. Sans preuve :
    // parcours d'avant, inchangé (apps installées). Interrupteur ÉTEINT par défaut pour l'exiger :
    // SIGNUP_EMAIL_PROOF_REQUIRED=on (+ SIGNUP_EMAIL_PROOF_MIN_BUILD pour les apps), cf. utils/emailProof1711.
    const emailProof1711 = require('../utils/emailProof1711');
    const proofIn = req.body.emailProof || user.emailProof;
    const proofOk = emailProof1711.verifyEmailProof(proofIn, email);
    if (proofIn && !proofOk) {
      return res.status(400).json({ code: 'EMAIL_PROOF_INVALID', error: 'Email proof is invalid or expired. Please request a new code.' });
    }
    const mobile = (user.mobile || '').trim();
    const countryCode = (user.countryCode || '').toString().trim();
    const paypalEmailRaw = user.paypalEmail;
    const paypalEmail =
      paypalEmailRaw && typeof paypalEmailRaw === 'string' && paypalEmailRaw.trim()
        ? paypalEmailRaw.trim().toLowerCase()
        : '';
    // v23.1.388 — Daniel : « un compte = 3 profils ». L'email ne doit être
    // unique QUE pour le rôle demandé : un owner peut ouvrir un profil
    // sitter/walker (et inversement) avec le MÊME email. Ses données
    // partagées (nom, tél, adresse, CB, IBAN…) et ses forfaits sont
    // hérités du compte existant (cf. _siblingSource plus bas).
    const existingOwner = await Owner.findOne({ email });
    const existingSitter = await Sitter.findOne({ email });
    const existingWalker = await Walker.findOne({ email });
    // 29/12/2026 (BOB, ordre de Daniel « Oui, corrige ») — PRISE DE COMPTE PAR L'INSCRIPTION (utils/signupSibling2912) :
    // une adresse dont un profil est suspendu ou banni ne crée plus rien ; et sous une adresse qui a déjà un profil, un
    // AUTRE profil ne naît qu'avec la preuve de la boîte (`emailProof`). Sinon : rien n'est créé, rien n'est recopié,
    // aucun jeton, aucun e-mail. Coupe-circuit : SIGNUP_SIBLING_2912=off.
    const stop2912 = sib2912.check({ role, accounts: { owner: existingOwner, sitter: existingSitter, walker: existingWalker }, proofOk });
    if (stop2912) return res.status(stop2912.status).json(stop2912.body);
    // 29/12/2026 (BOB, ordre de Daniel « Oui, ferme-les ») — COMPTE CRÉÉ D'AVANCE : les profils que cette adresse a
    // déjà (relevés ICI, avant toute écriture). Quand une inscription arrive AVEC la preuve de la boîte, ils prennent
    // tous le mot de passe choisi et leurs accès d'avant sont coupés (utils/sessionCut2912) : quelqu'un qui avait
    // inscrit cette adresse avant la vraie personne ne garde ni sa session ni son mot de passe.
    // Contrôle de ZOE : y compris un profil déjà « confirmé » — il a pu l'être sans que son créateur lise la boîte
    // (la vraie personne a cliqué le lien d'activation d'un compte qu'elle n'avait pas créé). Celui qui prouve la
    // boîte en choisissant un mot de passe a ici la même autorité qu'avec « mot de passe oublié ».
    const never2912 = [['owner', existingOwner], ['sitter', existingSitter], ['walker', existingWalker]]
      .filter(([, d]) => !!d).map(([r, d]) => ({ role: r, id: d._id }));
    const existingForRole =
      role === 'owner' ? existingOwner : role === 'sitter' ? existingSitter : existingWalker;
    if (existingForRole) {
      // v404 — Daniel : "ça dit compte existe déjà alors que j'ai pas vérifié
      // mon mail". Si le compte existe mais N'EST PAS vérifié, on ne bloque PAS :
      // on (re)génère + renvoie le code de vérif et on répond comme un signup
      // frais (200, SANS token, needsVerification) → web ET app basculent sur la
      // saisie du code (l'app gère déjà "pas de token → écran de vérification").
      if (existingForRole.verified === false && proofOk) {
        // 1711 — un compte NON vérifié existait déjà pour cette adresse (ancienne inscription jamais confirmée,
        // contact de la pub) et la personne vient de PROUVER la boîte : c'est son compte. On le vérifie, on prend
        // le mot de passe qu'elle vient de choisir (même garantie qu'un « mot de passe oublié ») et on la connecte.
        existingForRole.password = user.password;
        existingForRole.verified = true;
        await existingForRole.save({ validateModifiedOnly: true });
        await require('../utils/sessionCut2912').cut(never2912, { password: user.password, why: 'compte repris avec la preuve de la boîte' }); // 29/12
        await markVerifiedAcrossRoles(email, 'email_first');
        return res.status(200).json({
          role,
          user: sanitizeUser(existingForRole, { includeEmail: true }),
          token: signAuthToken({ id: existingForRole._id.toString(), role }),
          emailVerified: true,
          availableRoles: await findAvailableRolesForAccount(email, existingForRole.oldId),
          message: 'Account verified.',
        });
      }
      if (existingForRole.verified === false) {
        try {
          const verificationCode = generateVerificationCode();
          await VerificationCode.findOneAndUpdate(
            { email, purpose: 'email_verification' },
            {
              email,
              code: hashCode(verificationCode),
              expiresAt: dayjs().add(24, 'hour').toDate(),
              purpose: 'email_verification',
              verified: false,
            },
            { upsert: true, new: true, setDefaultsOnInsert: true },
          );
          await sendVerificationEmail(email, verificationCode, signupLang(req.body), user.name);
        } catch (e) {
          logger.error('[signup] resend code for unverified existing account failed', e);
        }
        return res.status(200).json({
          role,
          // 29/12/2026 (BOB) — sans preuve de la boîte, la réponse ne porte plus le profil rangé en base.
          user: sib2912.on() ? sib2912.echoUser(email, user) : sanitizeUser(existingForRole, { includeEmail: true }),
          message: 'Account exists but not verified. Verification code re-sent.',
          needsVerification: true,
        });
      }
      return res.status(409).json({ error: 'User with this email already exists.' });
    }
    // 1711 — preuve exigée (interrupteur éteint par défaut) : sans preuve, et sans profil frère déjà vérifié
    // (« un compte, trois profils » : l'e-mail est alors déjà prouvé), rien n'est créé.
    // 01/01/2027 (676) — la même preuve pour TOUTES les apps, sans exception (voir signupProofForAll676).
    if (!proofOk && signupProofForAll676()) {
      if (knowsEmailProof676(req)) {
        return res.status(400).json({ code: 'EMAIL_PROOF_REQUIRED', error: 'Please confirm your email with the code first.' });
      }
      const lang676 = signupLang(req.body);
      logger.info(`[signup] inscription refusée : app trop ancienne, sans preuve de la boîte (build ${clientBuild676(req) || 'inconnu'})`);
      return res.status(400).json({ code: 'APP_UPDATE_REQUIRED', error: APP_UPDATE_I18N_676[lang676] || APP_UPDATE_I18N_676.en });
    }
    if (!proofOk && emailProof1711.proofRequiredFor(req)
      && ![existingOwner, existingSitter, existingWalker].some((a) => a && a.verified === true)) {
      return res.status(400).json({ code: 'EMAIL_PROOF_REQUIRED', error: 'Please confirm your email with the code first.' });
    }
    // 29/12/2026 — 2e profil créé avec la preuve de la boîte : les autres profils de l'adresse prennent le mot de
    // passe choisi ici, et leurs accès d'avant sont coupés (voir `never2912` plus haut).
    if (proofOk && never2912.length) {
      await require('../utils/sessionCut2912').cut(never2912, { password: user.password, why: '2e profil créé avec la preuve de la boîte' });
    }
    // Compte frère le plus pertinent comme source de copie (sitter/walker
    // d'abord — ils portent l'IBAN — sinon owner).
    const _siblingSource = existingSitter || existingWalker || existingOwner || null;

    // v575 — trio nom / prénom / nom de famille (une seule source de vérité).
    const nameFields = require('../utils/personName').buildNameUpdate(user, {}) ||
      { name: user.name, firstName: '', lastName: '' };
    { // 676 — personne ne s'appelle « HoPetSit » (utils/reservedName676)
      const r676 = require('../utils/reservedName676').refusal({ name: nameFields.name, lang: signupLang(req.body) });
      if (r676) return res.status(400).json(r676);
    }

    // Process location data (optional: only when valid coordinates provided)
    // 23/10 (BOB, ordre de Daniel) — code postal fourni (site, app ≥ prochain build) : la position
    // du compte est celle du code postal, plus le centre de la ville. Sans code postal ou en cas
    // d'échec du géocodage : comportement d'avant.
    let location = processLocationData(user.location);
    if (user.postalCode) {
      try {
        const fromPostal = await require('../utils/geocodePostal2310').locationFromPostal(
          user.postalCode, { country: user.country, lang: appLocaleOf(req.body) || user.language, city: cleanCity(user.city) || cleanCity(user.location?.city) },
        );
        if (fromPostal) location = processLocationData(fromPostal) || location;
      } catch (_) { /* jamais bloquant */ }
    }

    // Determine and validate currency. If provided, it must be USD or EUR.
    // If omitted, default to DEFAULT_CURRENCY (backwards compatible).
    // 17/10/2026 (SAM, Daniel : « il faut respecter la devise du pays ») — sans
    // devise explicite, la devise est celle du PAYS (champ `country` ISO-2, sinon
    // indicatif téléphonique). Avant : EUR pour tout le monde → comptes
    // new-yorkais en euros, impossibles à réserver depuis le 16/10.
    const signupCountry = resolveSignupCountry(user);
    let ownerCurrency = signupCountry ? countryToCurrency(signupCountry)
      : (require('../utils/serviceCurrency667').currencyOfPlace(location) || DEFAULT_CURRENCY); // 667 : sinon, pays de la position
    let sitterCurrency = ownerCurrency;
    if (user && Object.prototype.hasOwnProperty.call(user, 'currency')) {
      // Validate explicit currency from client
      ownerCurrency = normalizeCurrency(user.currency, { required: true });
      sitterCurrency = ownerCurrency;
    }
    // 23/12/2026 (BOB, ordre de Daniel « Oui, règle tout ») — la monnaie suit le pays : la devise proposée par
    // l'app (région du téléphone) cède à celle du lieu de vie quand il est connu sans ambiguïté
    // (utils/homeCurrency2312 ; HOME_CURRENCY_2312=off pour couper). Les tarifs ne sont jamais convertis.
    let currencyForced2312 = false;
    {
      const hc2312 = require('../utils/homeCurrency2312');
      const g2312 = hc2312.guard({ proposed: ownerCurrency, location: location || user.location, country: user.country, countryCode, amounts: hc2312.hasAmounts(user), where: `signup:${role}` });
      if (g2312.changed) { ownerCurrency = g2312.currency; sitterCurrency = g2312.currency; currencyForced2312 = true; }
    }

    let weeklyRate;
    let monthlyRate;
    try {
      weeklyRate = parseOptionalNonNegativeRate(user.weeklyRate, 'weeklyRate');
      monthlyRate = parseOptionalNonNegativeRate(user.monthlyRate, 'monthlyRate');
    } catch (rateError) {
      return res.status(400).json({ error: rateError.message });
    }

    const ownerPayload = {
      name: nameFields.name,
      // v575 — « nom et prénom » : envoyés par l'app ≥ 575, dérivés de `name`
      // pour les clients plus anciens (utils/personName.js). `name` reste la
      // source d'affichage partout.
      firstName: nameFields.firstName,
      lastName: nameFields.lastName,
      email,
      mobile,
      countryCode,
      // Sprint 6.5 step 2 — ISO-2 country collecté au wizard (indicatif/devise).
      country: signupCountry,
      // v565 point 1 — ville plate : conservée même sans GPS (AVANT, sans
      // coordonnées, processLocationData renvoyait undefined et la ville
      // saisie disparaissait → « ? » dans l'admin).
      city: cleanCity(user.city) || cleanCity(user.location?.city), // 29/09 (NEO)
      password: user.password,
      language: user.language || '',
      // v565 — langue des e-mails/notifs posée DÈS l'inscription (avant :
      // vide jusqu'à la synchro PATCH /users/me/app-locale après le login).
      ...(appLocaleOf(req.body) ? { appLocale: appLocaleOf(req.body) } : {}),
      address: user.address || '',
      postalCode: require('../utils/geocodePostal2310').cleanCode(user.postalCode), // 619 (PAM)
      currency: ownerCurrency,
      acceptedTerms: !!user.acceptedTerms,
      // v532 — tracabilite du consentement : les champs existaient dans
      // les 3 schemas mais n etaient JAMAIS renseignes a l inscription.
      ...(user.acceptedTerms
        ? { termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION }
        : {}),
      service: Array.isArray(user.service) ? user.service : user.service ? [user.service] : [],
      verified: false,
    };
    if (location) ownerPayload.location = location;
    // v445 — synchro inscription↔profil (owner) : champs collectés par le wizard
    // 5 étapes (cf sign_up_controller _buildUserPayload). Sans ça, Owner.create
    // ne persistait QUE les champs ci-dessus → bio / dateOfBirth / préférences /
    // recherche saisis à l'inscription étaient DROPPÉS (réapparaissaient vides
    // dans « Modifier le profil »). Tous ADDITIFS (présents dans Owner.js).
    if (typeof user.bio === 'string' && user.bio.trim()) {
      ownerPayload.bio = user.bio.trim();
    }
    if (typeof user.dateOfBirth === 'string' && user.dateOfBirth.trim()) {
      ownerPayload.dateOfBirth = user.dateOfBirth.trim();
    }
    if (user.searchPreferences && typeof user.searchPreferences === 'object') {
      ownerPayload.searchPreferences = {
        services: Array.isArray(user.searchPreferences.services)
          ? user.searchPreferences.services
          : [],
        radiusKm:
          Number.isFinite(Number(user.searchPreferences.radiusKm)) &&
          Number(user.searchPreferences.radiusKm) > 0
            ? Number(user.searchPreferences.radiusKm)
            : 20,
        preferredLanguage: (user.searchPreferences.preferredLanguage || '').toString(),
      };
    }
    if (user.preferences && typeof user.preferences === 'object') {
      ownerPayload.preferences = {
        sendPhotosVideos: user.preferences.sendPhotosVideos !== false,
        quickReplies: user.preferences.quickReplies !== false,
        flexibleCancellation: user.preferences.flexibleCancellation !== false,
        pawMapInsurance: user.preferences.pawMapInsurance !== false,
        notifications: user.preferences.notifications !== false,
      };
    }

    const sitterPayload = {
      name: nameFields.name,
      // v575 — « nom et prénom » : envoyés par l'app ≥ 575, dérivés de `name`
      // pour les clients plus anciens (utils/personName.js). `name` reste la
      // source d'affichage partout.
      firstName: nameFields.firstName,
      lastName: nameFields.lastName,
      email,
      mobile,
      countryCode,
      password: user.password,
      language: user.language || '',
      ...(appLocaleOf(req.body) ? { appLocale: appLocaleOf(req.body) } : {}), // v565
      address: user.address || '',
      postalCode: require('../utils/geocodePostal2310').cleanCode(user.postalCode), // 619 (PAM)
      currency: sitterCurrency,
      rate: user.rate || '',
      skills: user.skills || '',
      bio: user.bio || '',
      hourlyRate: Number(user.hourlyRate) || Number(user.rate) || 0,
      dailyRate: Number(user.dailyRate) || 0,
      weeklyRate: weeklyRate ?? 0,
      monthlyRate: monthlyRate ?? 0,
      defaultRateType: ['hour', 'day', 'week', 'month', 'visit'].includes(user.defaultRateType) // 620 — + visit
        ? user.defaultRateType
        : 'hour',
      // 620 (ZOE) — tarif par visite à domicile.
      visitRate: Number(user.visitRate) || 0,
      visitDurationMinutes: [30, 60].includes(Number(user.visitDurationMinutes)) ? Number(user.visitDurationMinutes) : 30,
      acceptedTerms: !!user.acceptedTerms,
      // v532 — tracabilite du consentement : les champs existaient dans
      // les 3 schemas mais n etaient JAMAIS renseignes a l inscription.
      ...(user.acceptedTerms
        ? { termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION }
        : {}),
      service: Array.isArray(user.service) ? user.service : user.service ? [user.service] : [],
      verified: false,
      rating: Number(user.rating) || 0,
      reviewsCount: Number(user.reviewsCount) || 0,
      feedback: Array.isArray(user.feedback) ? user.feedback : [],
    };
    // v444 — supplément « animal supplémentaire » + temps de réponse saisis au
    // wizard d'inscription (cf sign_up_controller). Persistés ici pour que la
    // valeur corresponde à ce que montre l'onglet Tarifs du profil (my_rates).
    {
      const extraPet = Number(user.extraPetRate ?? user.additionalAnimalFee);
      if (Number.isFinite(extraPet) && extraPet >= 0) {
        sitterPayload.extraPetRate = extraPet;
      }
      const rtm = Number(user.responseTimeMinutes);
      if (Number.isFinite(rtm) && rtm > 0) {
        sitterPayload.responseTimeMinutes = Math.round(rtm);
      }
    }
    // v445 — synchro inscription↔profil (sitter) : champs du wizard 5 étapes
    // qui n'étaient PAS recopiés dans sitterPayload → Sitter.create les
    // DROPPAIT (dateOfBirth / animaux acceptés / expérience / rayon / pays /
    // préférences réapparaissaient vides dans « Modifier le profil »). ADDITIF
    // (tous présents dans Sitter.js).
    sitterPayload.country = signupCountry;
    sitterPayload.city = (user.city || user.location?.city || '').toString().trim(); // v565 point 1
    if (typeof user.dateOfBirth === 'string' && user.dateOfBirth.trim()) {
      sitterPayload.dateOfBirth = user.dateOfBirth.trim();
    }
    if (Array.isArray(user.experienceTags)) {
      sitterPayload.experienceTags = user.experienceTags;
    }
    if (Array.isArray(user.acceptedPetTypes)) {
      sitterPayload.acceptedPetTypes = user.acceptedPetTypes;
    }
    {
      const km = Number(user.coverageRadiusKm);
      if (Number.isFinite(km) && km > 0) sitterPayload.coverageRadiusKm = km;
    }
    if (user.preferences && typeof user.preferences === 'object') {
      sitterPayload.preferences = {
        sendPhotosVideos: user.preferences.sendPhotosVideos !== false,
        quickReplies: user.preferences.quickReplies !== false,
        flexibleCancellation: user.preferences.flexibleCancellation !== false,
        pawMapInsurance: user.preferences.pawMapInsurance !== false,
        notifications: user.preferences.notifications !== false,
      };
    }
    if (paypalEmail) {
      if (!isValidEmail(paypalEmail)) {
        return res.status(400).json({ error: 'paypalEmail must be a valid email address.' });
      }
      sitterPayload.paypalEmail = paypalEmail;
    }
    if (location) {
      sitterPayload.location = {
        ...location,
        locationType: user.location?.locationType || 'standard',
      };
    }

    // ── Walker payload (role === 'walker') ────────────────────────────
    // Walkers share most of the Sitter structure (auth, payout, moderation,
    // boost) but have their own pricing model (walkRates, per-duration) and
    // walker-specific fields (acceptedPetTypes, coverageRadiusKm, insurance).
    const walkerCurrency = sitterCurrency; // same normalization as sitter
    const walkerPayload = {
      name: nameFields.name,
      // v575 — « nom et prénom » : envoyés par l'app ≥ 575, dérivés de `name`
      // pour les clients plus anciens (utils/personName.js). `name` reste la
      // source d'affichage partout.
      firstName: nameFields.firstName,
      lastName: nameFields.lastName,
      email,
      mobile,
      countryCode,
      password: user.password,
      language: user.language || '',
      ...(appLocaleOf(req.body) ? { appLocale: appLocaleOf(req.body) } : {}), // v565
      address: user.address || '',
      postalCode: require('../utils/geocodePostal2310').cleanCode(user.postalCode), // 619 (PAM)
      currency: walkerCurrency,
      skills: user.skills || '',
      bio: user.bio || '',
      acceptedTerms: !!user.acceptedTerms,
      // v532 — tracabilite du consentement : les champs existaient dans
      // les 3 schemas mais n etaient JAMAIS renseignes a l inscription.
      ...(user.acceptedTerms
        ? { termsAcceptedAt: new Date(), termsVersion: TERMS_VERSION }
        : {}),
      service: Array.isArray(user.service)
        ? user.service
        : user.service
          ? [user.service]
          : ['dog_walking'],
      verified: false,
      acceptedPetTypes: Array.isArray(user.acceptedPetTypes)
        ? user.acceptedPetTypes
        : ['dog_small', 'dog_medium', 'dog_large'],
      maxPetsPerWalk:
        Number.isInteger(user.maxPetsPerWalk) && user.maxPetsPerWalk >= 1 && user.maxPetsPerWalk <= 10
          ? user.maxPetsPerWalk
          : 1,
      hasInsurance: !!user.hasInsurance,
      coverageCity: (user.coverageCity || user.location?.city || '').toString().trim(),
      // v532 — on BORNE au lieu de réinitialiser. AVANT : toute valeur hors
      // [1,50] retombait à 3 km — un promeneur qui choisissait 100 km dans le
      // wizard se retrouvait à 3 km sans aucun message. Désormais 100 est
      // accepté (max du modèle) et une valeur aberrante est ramenée dans les
      // bornes plutôt qu'écrasée.
      coverageRadiusKm: (() => {
        const km = Number(user.coverageRadiusKm);
        if (!Number.isFinite(km) || km <= 0) return 3;
        return Math.min(100, Math.max(1, Math.round(km)));
      })(),
      // v23.1 part 141 — Daniel : 'ValidationError walkRates.0.basePrice
      // walkRates.0.durationMinutes'. Le frontend envoie historiquement
      // {duration, amount, currency} (cf sign_up_controller.dart) mais
      // le Walker model attend {durationMinutes, basePrice, currency}.
      // On normalise ici pour tolérer les 2 formats : si un objet a
      // `duration`/`amount` on les renomme. Sinon on passe tel quel.
      walkRates: Array.isArray(user.walkRates)
        ? user.walkRates
            .filter((r) => r && typeof r === 'object')
            .map((r) => ({
              durationMinutes: r.durationMinutes ?? r.duration,
              basePrice: r.basePrice ?? r.amount,
              currency: currencyForced2312 ? ownerCurrency : (r.currency || ownerCurrency), // 667 : jamais EUR par défaut · 2312 : celle du lieu de vie
              enabled: r.enabled !== false,
            }))
            .filter((r) =>
              Number.isFinite(r.durationMinutes) &&
              Number.isFinite(r.basePrice),
            )
        : [],
      defaultWalkDurationMinutes:
        Number.isInteger(user.defaultWalkDurationMinutes) &&
        user.defaultWalkDurationMinutes >= 15 &&
        user.defaultWalkDurationMinutes <= 300 &&
        user.defaultWalkDurationMinutes % 15 === 0
          ? user.defaultWalkDurationMinutes
          : 30,
      feedback: [],
    };
    // v444 — supplément animal + temps de réponse saisis au wizard (walker).
    // Persistés pour matcher l'onglet Tarifs du profil (my_rates_screen).
    {
      const extraPet = Number(user.extraPetRate ?? user.additionalAnimalFee);
      if (Number.isFinite(extraPet) && extraPet >= 0) {
        walkerPayload.extraPetRate = extraPet;
      }
      const rtm = Number(user.responseTimeMinutes);
      if (Number.isFinite(rtm) && rtm > 0) {
        walkerPayload.responseTimeMinutes = Math.round(rtm);
      }
    }
    // v445 — synchro inscription↔profil (walker) : champs du wizard 5 étapes
    // non recopiés dans walkerPayload → Walker.create les DROPPAIT (date de
    // naissance / expérience / jours dispo / pays / préférences réapparaissaient
    // vides). acceptedPetTypes + coverageRadiusKm sont déjà gérés plus haut.
    // ADDITIF (tous présents dans Walker.js).
    walkerPayload.country = signupCountry;
    walkerPayload.city = (user.city || user.location?.city || '').toString().trim(); // v565 point 1
    if (typeof user.dateOfBirth === 'string' && user.dateOfBirth.trim()) {
      walkerPayload.dateOfBirth = user.dateOfBirth.trim();
    }
    if (Array.isArray(user.experienceTags)) {
      walkerPayload.experienceTags = user.experienceTags;
    }
    if (Array.isArray(user.availableDays)) {
      walkerPayload.availableDays = user.availableDays;
    }
    if (user.preferences && typeof user.preferences === 'object') {
      walkerPayload.preferences = {
        sendPhotosVideos: user.preferences.sendPhotosVideos !== false,
        quickReplies: user.preferences.quickReplies !== false,
        flexibleCancellation: user.preferences.flexibleCancellation !== false,
        pawMapInsurance: user.preferences.pawMapInsurance !== false,
        notifications: user.preferences.notifications !== false,
      };
    }
    if (paypalEmail) {
      // paypalEmail was already validated above for sitter payload.
      walkerPayload.paypalEmail = paypalEmail;
    }
    if (location) {
      walkerPayload.location = {
        ...location,
        locationType: user.location?.locationType || 'standard',
      };
    }

    // Sprint 7 step 3 — referral code & referrer.
    // 607 (ZOE, 01/10) — app iOS ≥ 607 : aucun code de parrainage n'est pris
    // en compte (règle App Store 3.1.1, décision de Daniel). L'inscription
    // elle-même n'est JAMAIS refusée pour ça : le code est simplement ignoré.
    const rawReferralInput = (user.referralCode || user.referredBy || '').toString().toUpperCase().trim();
    const { isIosNoReferralClient607 } = require('../utils/iosHouseCodes606');
    const referralInput = rawReferralInput && isIosNoReferralClient607(req) ? '' : rawReferralInput;
    if (rawReferralInput && !referralInput) {
      logger.info('[signup] code de parrainage ignoré : app iOS >= 607');
    }
    const { generateUniqueReferralCode } = require('../utils/referralCode');
    // Extend referral uniqueness check to include Walker model.
    const newReferralCode = await generateUniqueReferralCode({ Owner, Sitter, Walker }).catch(() => null);
    if (role === 'owner') {
      if (newReferralCode) ownerPayload.referralCode = newReferralCode;
      if (referralInput) ownerPayload.referredBy = referralInput;
    } else if (role === 'sitter') {
      if (newReferralCode) sitterPayload.referralCode = newReferralCode;
      if (referralInput) sitterPayload.referredBy = referralInput;
    } else {
      // walker
      if (newReferralCode) walkerPayload.referralCode = newReferralCode;
      if (referralInput) walkerPayload.referredBy = referralInput;
    }

    let newUser;
    if (role === 'owner') {
      newUser = await Owner.create(ownerPayload);
    } else if (role === 'sitter') {
      newUser = await Sitter.create(sitterPayload);
    } else {
      // walker
      newUser = await Walker.create(walkerPayload);
    }

    // v23.1.388 — héritage depuis le compte frère (même email, autre rôle) :
    // 1) données partagées (nom, tél, adresse, avatar, CB, IBAN…) copiées
    //    via la MÊME liste SHARED_FIELDS que userSyncService (cohérence) ;
    // 2) email déjà vérifié sur le frère → pas de re-vérification ;
    // 3) forfaits (PawFollow/PawSpot/Premium/Famille) propagés — il garde
    //    ses jours restants sur le nouveau profil. Best-effort non bloquant.
    let inheritedFromSibling = false;
    if (_siblingSource) {
      try {
        const Model = role === 'owner' ? Owner : role === 'sitter' ? Sitter : Walker;
        const SHARED = [
          'name', 'firstName', 'lastName', 'fullName',
          'mobile', 'phone', 'phoneNumber', 'countryCode',
          'avatar', 'profileImage', 'dateOfBirth', 'dob', 'gender',
          'address', 'city', 'postalCode', 'country', 'location',
          'language', 'currency', 'bio', 'skills', 'card',
          ...(role === 'owner' ? [] : [
            'ibanHolder', 'ibanNumber', 'ibanBic', 'ibanVerified',
            'payoutMethod', 'paypalEmail', 'paypalConnectedAt',
            // 09/12 — compte bancaire international (US, KR, JP…).
            'bankAccount',
          ]),
          'verified', 'isStaff',
        ];
        // v532 — l'héritage ne doit COMPLÉTER que ce que le wizard n'a pas
        // rempli. AVANT, il écrasait systématiquement : un propriétaire qui
        // ouvrait un profil sitter voyait la bio, la ville, la devise et la
        // langue saisies aux étapes 2-4 remplacées par celles de son compte
        // propriétaire — tout le travail du wizard devenait invisible.
        // On considère « déjà renseigné » toute valeur non vide sur le
        // document fraîchement créé (chaîne, tableau, objet ou nombre).
        const isFilled = (v) => {
          if (v === undefined || v === null || v === '') return false;
          if (Array.isArray(v)) return v.length > 0;
          if (typeof v === 'object') {
            // location : { type:'Point', coordinates:[0,0] } = non renseigné
            if (Array.isArray(v.coordinates)) {
              return v.coordinates.length === 2 &&
                !(Number(v.coordinates[0]) === 0 && Number(v.coordinates[1]) === 0);
            }
            return Object.values(v).some((x) => x !== undefined && x !== null && x !== '');
          }
          return true;
        };
        const copy = {};
        for (const k of SHARED) {
          const v = _siblingSource[k];
          if (v === undefined || v === null || v === '') continue;
          // 1711 (NEO) — BUG mesuré par test : un profil frère SANS coordonnées GPS porte quand même un
          // `location: { type: 'Point' }` (valeur par défaut du schéma). Le copier faisait échouer TOUT l'héritage
          // (« Can't extract geo keys ») : ni nom, ni téléphone, ni e-mail déjà vérifié, ni forfaits sur le 2e profil.
          if (k === 'location') {
            const c = v && v.coordinates;
            const okGeo = Array.isArray(c) && c.length === 2 && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1]))
              && !(Number(c[0]) === 0 && Number(c[1]) === 0);
            if (!okGeo) continue;
          }
          // 'verified' et 'isStaff' restent hérités inconditionnellement :
          // ce sont des statuts de compte, pas des saisies du wizard.
          if (k !== 'verified' && k !== 'isStaff' && isFilled(newUser[k])) continue;
          copy[k] = v;
        }
        if (Object.keys(copy).length) {
          await Model.updateOne({ _id: newUser._id }, { $set: copy });
          inheritedFromSibling = true;
          // Recharge pour renvoyer le profil complété au client.
          newUser = await Model.findById(newUser._id);
        }
        // Forfaits : union des timers entre tous les rôles de cet email.
        const siblingModelName = existingSitter ? 'Sitter' : existingWalker ? 'Walker' : 'Owner';
        const { syncAllRolesByEmail } = require('../models/UserSubscription');
        await syncAllRolesByEmail(_siblingSource._id, siblingModelName);
        logger.info(`[signup] ${role} ${newUser._id} hérite du profil frère (${email})`);
      } catch (inheritErr) {
        logger.warn(`[signup] héritage frère non appliqué : ${inheritErr.message}`);
      }
    }

    // Sprint 7 step 3 — record pending Referral if a valid code was provided.
    if (referralInput) {
      try {
        const { createPendingReferral } = require('../services/referralService');
        await createPendingReferral({
          referralCode: referralInput,
          referredUserId: newUser._id,
          referredRole: role,
        });
      } catch (e) {
        logger.warn('createPendingReferral failed', e.message);
      }
    }

    // v565 — e-mail déjà vérifié sur un profil frère (hérité ci-dessus) : pas
    // de nouveau code, pas d'e-mail, et la réponse dit emailVerified:true
    // (AVANT : e-mail envoyé + emailVerified:false → écran de code inutile).
    // 1711 — preuve « e-mail d'abord » : le compte naît vérifié (3 profils de la personne + date de la preuve).
    if (proofOk) {
      await markVerifiedAcrossRoles(email, 'email_first');
      newUser.verified = true;
    }
    const alreadyVerified = newUser.verified === true;
    if (!alreadyVerified) {
      const verificationCode = generateVerificationCode();
      await VerificationCode.findOneAndUpdate(
        { email, purpose: 'email_verification' },
        {
          email,
          code: hashCode(verificationCode),
          expiresAt: dayjs().add(24, 'hour').toDate(),
          purpose: 'email_verification',
          verified: false,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      try {
        await sendVerificationEmail(email, verificationCode, signupLang(req.body), user.name);
      } catch (emailError) {
        logger.error('Failed to send verification email', emailError);
      }
    }

    // v23.1 part 127 — Phase 3 audit P3-1 : NE JAMAIS renvoyer le code
    // de vérification dans la réponse HTTP. Le client doit lire son email
    // pour récupérer le code, sinon n'importe qui crée un compte et
    // se vérifie sans accès au mailbox → bypass total de l'anti-bot.
    res.status(201).json({
      role,
      user: sanitizeUser(newUser, { includeEmail: true }),
      // v535 — SPEC ONBOARDING P2 : le compte est utilisable IMMÉDIATEMENT.
      // On délivre le jeton dès l'inscription ; la vérification email n'est
      // plus exigée qu'aux actions d'argent (requireVerifiedEmail). Les
      // anciennes versions de l'app ignorent ce champ et gardent leur
      // parcours OTP — aucune rupture de compatibilité.
      token: signAuthToken({ id: newUser._id.toString(), role }),
      emailVerified: alreadyVerified,
      // v565 — les profils existants de la personne (« Mes profils »).
      availableRoles: await findAvailableRolesForAccount(email, newUser.oldId),
      message: alreadyVerified
        ? 'Account created. Email already verified.'
        : 'Account created. Please verify your email.',
    });
  } catch (error) {
    logger.error('Signup error', error);
    if (error.message && error.message.includes('currency must be either USD or EUR.')) {
      return res.status(400).json({ error: error.message });
    }
    // v23.1 part 140 — Daniel : "Échec de l'inscription unable to create
    // account" sans détail → débugage impossible. On expose maintenant
    // error.name + error.message côté client (Mongoose ValidationError
    // messages sont safes : ils disent juste "Path `X` is required" ou
    // "X must be ..."). Si c'est une erreur DB / système → fallback générique.
    const safeName = error?.name || 'Error';
    let detail = error?.message || 'Unable to create account.';
    // Limit length to avoid leaking long stacks
    detail = String(detail).slice(0, 500);
    // Si Mongoose validation error, on liste les champs problématiques
    if (error?.name === 'ValidationError' && error?.errors) {
      const fields = Object.keys(error.errors).join(', ');
      detail = `Validation failed on: ${fields}. ${detail}`;
    }
    res.status(500).json({
      error: 'Unable to create account. Please try again later.',
      details: `[${safeName}] ${detail}`,
    });
  }
};

const login = async (req, res) => {
  try {
    // 29/12/2026 — pris AVANT la lecture du compte : un jeton obtenu avec un mot de passe lu avant une coupure des
    // accès est daté d'avant elle, même s'il est signé juste après (utils/sessionCut2912).
    const startedAt2912 = Date.now();
    const { email, password, role: preferredRole } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // v425 — Daniel : "créé promeneur → ouvre sitter". findAccountByEmail
    // résout le rôle par ordre FIXE owner>sitter>walker, donc un email
    // multi-rôles se connecte toujours sur le rôle de plus haute priorité.
    // Si le client précise `role` (ex. juste après inscription promeneur) ET
    // qu'un compte existe pour CE rôle, on se connecte dessus en priorité.
    let result = null;
    if (preferredRole && VALID_ROLES.includes(preferredRole)) {
      const Model =
        preferredRole === 'owner' ? Owner : preferredRole === 'sitter' ? Sitter : Walker;
      const account = await Model.findOne({ email: String(email).toLowerCase() });
      if (account) result = { role: preferredRole, account };
    }
    if (!result) {
      result = await findAccountByEmail(email);
    }

    if (!result) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const passwordMatches = await result.account.comparePassword(password);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Sprint 7 step 6 — block suspended/banned accounts at login.
    if (result.account.status && result.account.status !== 'active') {
      const msg = result.account.status === 'suspended'
        ? 'Account suspended. Please contact support.'
        : 'Account banned.';
      try { require('../services/appLog655').noteBlocked1912(req.ip); } catch (_) { /* jamais bloquant */ }
      return res.status(401).json({ error: msg, status: result.account.status });
    }

    if (!result.account.verified) {
      const userEmail = (result.account.email || email).toString().toLowerCase();
      // v565 — code récent encore valable → on ne le remplace PAS (le lien /
      // code du dernier e-mail reste bon). Voir hasFreshVerificationCode.
      const existingRecord = await VerificationCode.findOne({ email: userEmail, purpose: 'email_verification' });
      let codeSent = false;
      if (!hasFreshVerificationCode(existingRecord)) {
        const verificationCode = generateVerificationCode();
        await VerificationCode.findOneAndUpdate(
          { email: userEmail, purpose: 'email_verification' },
          {
            email: userEmail,
            code: hashCode(verificationCode),
            expiresAt: dayjs().add(24, 'hour').toDate(),
            purpose: 'email_verification',
            verified: false,
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        try {
          await sendVerificationEmail(userEmail, verificationCode, verifyLang(result.account.appLocale, result.account.language), result.account.name);
          codeSent = true;
        } catch (emailError) {
          logger.error('Failed to send verification email on login', emailError);
        }
      }
      // v535 — SPEC ONBOARDING P2 : l'OTP email n'est PLUS bloquant au login.
      // Avant : 403 sec → l'utilisateur restait dehors tant qu'il n'avait pas
      // retrouvé le code dans ses mails (entonnoir à ~2 %). Désormais on le
      // laisse entrer (jeton normal) avec `emailVerified: false` ; l'app
      // affiche une bannière douce, et la vérification n'est exigée qu'aux
      // actions qui engagent de l'argent (payer une garde, retirer ses
      // gains — cf. requireVerifiedEmail). Le code vient de lui être renvoyé
      // par les lignes ci-dessus : il peut valider quand il veut.
      const unverifiedToken = signAuthToken({
        id: result.account._id.toString(),
        role: result.role,
        iatMs: startedAt2912,
      });
      await ensureAvatarFromSiblingRoles(result.account, result.role);
      return res.json({
        token: unverifiedToken,
        role: result.role,
        emailVerified: false,
        message: codeSent
          ? 'A new verification code has been sent to your email.'
          : 'A verification code was already sent to your email recently.',
        user: sanitizeUser(result.account, { includeEmail: true }),
        // v565 — même forme que le login vérifié (« Mes profils »).
        availableRoles: await findAvailableRolesForAccount(userEmail, result.account.oldId),
      });
    }

    const token = signAuthToken({ id: result.account._id.toString(), role: result.role, iatMs: startedAt2912 });

    // v22.5 — Bug R1 : multi-role detection
    const availableRoles = await findAvailableRolesForAccount(
      result.account.email,
      result.account.oldId,
    );
    // v546 — photo de profil complétée depuis un rôle frère si vide.
    await ensureAvatarFromSiblingRoles(result.account, result.role);

    res.json({
      role: result.role,
      token,
      user: sanitizeUser(result.account, { includeEmail: true }),
      availableRoles,
      emailVerified: true, // v565 — explicite (l'écran de code s'appuie dessus)
    });
  } catch (error) {
    logger.error('Login error', error);
    if (error.message && error.message.includes('JWT_SECRET')) {
      return res.status(500).json({ error: 'Authentication service is not configured.' });
    }
    res.status(500).json({ error: 'Unable to login. Please try again later.' });
  }
};

/**
 * Google / Firebase authentication.
 * Frontend must authenticate with Firebase and send a Firebase ID token.
 *
 * Flow:
 * 1. Verify Firebase ID token
 * 2. Extract uid, email, name, picture, firebase.sign_in_provider
 * 3. If user with email exists (owner or sitter) -> link firebaseUid/authProvider if needed and login (return token)
 * 4. If not -> create new user (verified: false), send verification code, return signup-style response (no token)
 */
const googleAuth = async (req, res) => {
  try {
    const { idToken, role, user } = req.body || {};

    if (!idToken) {
      return res.status(400).json({ error: 'idToken is required.' });
    }

    let decoded;
    try {
      decoded = await firebaseAdmin.auth().verifyIdToken(idToken);
    } catch (verifyError) {
      logger.error('Firebase ID token verification failed', verifyError);
      return res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
    }

    const {
      uid,
      email,
      name,
      picture,
      firebase: firebaseInfo,
    } = decoded;

    if (!email) {
      return res.status(400).json({ error: 'Firebase token does not contain a valid email.' });
    }
    // 29/12/2026 (BOB, ordre de Daniel « Oui, corrige ») — le jeton doit VRAIMENT venir de Google ou d'Apple, avec une
    // adresse confirmée par eux (utils/socialToken2912). Avant : tout jeton valable du projet ouvrait le compte de
    // l'adresse qu'il portait, y compris un jeton « e-mail + mot de passe » créé par n'importe qui au nom d'autrui.
    const social2912 = require('../utils/socialToken2912').check(decoded);
    if (!social2912.ok) {
      logger.warn(`[auth/google] jeton refusé (${social2912.why})`);
      return res.status(social2912.status).json(social2912.body);
    }

    const signInProvider = firebaseInfo?.sign_in_provider || 'firebase';

    // v565 — si le client précise `role` ET qu'un profil existe pour CE rôle,
    // on se connecte dessus (AVANT : ordre fixe owner > sitter > walker, donc
    // « Continuer avec Google » en tant que sitter ouvrait le profil owner).
    let result = null;
    if (role && VALID_ROLES.includes(role)) {
      const PreferredModel = role === 'owner' ? Owner : role === 'sitter' ? Sitter : Walker;
      const preferred = await PreferredModel.findOne({ email: String(email).toLowerCase() });
      if (preferred) result = { role, account: preferred };
    }
    if (!result) result = await findAccountByEmail(email);

    // Existing user -> update firebase fields if needed and login.
    if (result) {
      const account = result.account;

      // 29/12/2026 (BOB, ordre de Daniel « Oui, ferme-les ») — COMPTE CRÉÉ D'AVANCE : Google / Apple vient de prouver
      // la boîte. Les profils de cette adresse que personne n'avait jamais confirmés ont pu être créés par quelqu'un
      // d'autre : leurs accès d'avant sont coupés et leur mot de passe est remplacé par un mot de passe au hasard
      // (la personne entre par Google / Apple, ou refait son mot de passe). Une seule fois : ils sont ensuite confirmés.
      try {
        const sc2912 = require('../utils/sessionCut2912');
        const never2912 = sc2912.on() ? await sc2912.neverVerified(account.email) : [];
        if (never2912.length) {
          await sc2912.cut(never2912, { random: true, why: 'boîte prouvée par Google ou Apple' });
          await markVerifiedAcrossRoles(account.email, 'social');
          if (!account.verified) account.verified = true;
        }
      } catch (e2912) { logger.warn(`[auth] coupure des accès d'avant non faite : ${e2912 && e2912.message}`); }

      // Build updates without calling account.save() directly.
      // This avoids Mongoose re-applying default location values that break the geospatial index.
      const updates = {};
      let needsUpdate = false;

      if (!account.firebaseUid) {
        updates.firebaseUid = uid;
        needsUpdate = true;
      }
      if (account.authProvider !== 'google') {
        updates.authProvider = 'google';
        needsUpdate = true;
      }
      if (!account.verified) {
        updates.verified = true;
        needsUpdate = true;
      }
      if (picture && (!account.avatar || !account.avatar.url)) {
        const currentAvatar = account.avatar || {};
        updates.avatar = {
          ...currentAvatar,
          url: picture,
        };
        needsUpdate = true;
      }

      // Handle potentially invalid location for geo index
      const loc = account.location;
      const hasValidCoordinates =
        loc &&
        Array.isArray(loc.coordinates) &&
        loc.coordinates.length === 2 &&
        typeof loc.coordinates[0] === 'number' &&
        typeof loc.coordinates[1] === 'number';

      const updateOps = {};
      if (needsUpdate) {
        updateOps.$set = updates;
      }
      if (!hasValidCoordinates && loc !== undefined) {
        // Explicitly remove invalid location so MongoDB 2dsphere index won't choke
        updateOps.$unset = { location: '' };
      }

      if (Object.keys(updateOps).length > 0) {
        // Pick the right collection based on the existing user's role.
        const RoleModel = {
          owner: Owner,
          sitter: Sitter,
          walker: Walker,
        }[result.role] || Sitter;
        await RoleModel.updateOne({ _id: account._id }, updateOps);

        // Reflect updates in memory for response
        if (updates.firebaseUid) {
          account.firebaseUid = updates.firebaseUid;
        }
        if (updates.authProvider) {
          account.authProvider = updates.authProvider;
        }
        if (updates.verified !== undefined) {
          account.verified = updates.verified;
        }
        if (updates.avatar) {
          account.avatar = updates.avatar;
        }
        if (!hasValidCoordinates && loc !== undefined) {
          account.location = undefined;
        }
      }

      const token = signAuthToken({ id: account._id.toString(), role: result.role });

      // v22.5 — Bug R1 : multi-role detection
      const availableRoles = await findAvailableRolesForAccount(
        account.email,
        account.oldId,
      );
      // v546 — photo de profil complétée depuis un rôle frère si vide.
      await ensureAvatarFromSiblingRoles(account, result.role);

      return res.json({
        existingUser: true,
        role: result.role,
        provider: signInProvider,
        token,
        user: sanitizeUser(account, { includeEmail: true }),
        availableRoles,
      });
    }

    // New user creation requires a role so we know which collection to use.
    // v23.1 part 137 — fix Daniel : le front catch ce 400 avec code
    // ROLE_REQUIRED pour rediriger l'utilisateur vers SignUpAs (choix
    // owner/sitter/walker) au lieu de créer un Sitter par défaut.
    if (!role || !VALID_ROLES.includes(role)) {
      return res.status(400).json({
        error: `Role is required for new Google users and must be one of: ${VALID_ROLES.map((r) => `"${r}"`).join(', ')}.`,
        code: 'ROLE_REQUIRED',
      });
    }
    if (clientRequiresCity(req) && !hasCity(user)) {
      return cityRequiredResponse(req, res, verifyLang(user?.appLocale, user?.language));
    }

    const normalizedEmail = email.toLowerCase();
    // v565 — nom transmis par l'app en priorité (profil rempli côté client).
    let displayName = (user?.name && String(user.name).trim()) || name || decoded.name || decoded.email || 'User';
    { // 676 — nom réservé à l'équipe ; l'adresse prise comme nom par défaut devient « User », sans refus.
      const r676 = require('../utils/reservedName676').refusal({ name: displayName, lang: verifyLang(user?.appLocale, user?.language) });
      if (r676 && displayName !== decoded.email) return res.status(400).json(r676);
      if (r676) displayName = 'User';
    }

    // Process location data if provided
    const location = processLocationData(user?.location);

    // Currency: validate when provided, otherwise default for backwards compatibility
    // 0412 (A7) — sans devise explicite : celle du pays (comme l'inscription par e-mail), plus EUR pour tous.
    let baseCurrency = socialSignupCurrency(user, DEFAULT_CURRENCY);
    if (user && Object.prototype.hasOwnProperty.call(user, 'currency')) {
      baseCurrency = normalizeCurrency(user.currency, { required: true });
    }
    // 23/12/2026 (BOB, ordre de Daniel « Oui, règle tout ») — la monnaie suit le pays, comme l'inscription par e-mail
    // (utils/homeCurrency2312 ; HOME_CURRENCY_2312=off pour couper).
    {
      const hc2312 = require('../utils/homeCurrency2312');
      const g2312 = hc2312.guard({ proposed: baseCurrency, location: location || (user && user.location), country: user && user.country, countryCode: user && user.countryCode, amounts: hc2312.hasAmounts(user), where: `social:${role}` });
      if (g2312.changed) baseCurrency = g2312.currency;
    }

    const baseFields = {
      name: displayName,
      email: normalizedEmail,
      mobile: '',
      countryCode: (user?.countryCode || '').toString().trim(),
      // v565 audit-inscription — pays, ville, langue posés dès la création
      // (AVANT : country/language/appLocale vides pour tout compte Google/Apple).
      country: (user?.country || '').toString().toUpperCase().trim(),
      city: cleanCity(user?.city) || cleanCity(user?.location?.city), // v565 point 1 · 29/09 (NEO) garde-fou e-mail
      password: generateRandomPassword(),
      language: (user?.language || '').toString().trim(),
      ...(appLocaleOf({ appLocale: user?.appLocale, user }) ? { appLocale: appLocaleOf({ appLocale: user?.appLocale, user }) } : {}),
      address: '',
      currency: baseCurrency,
      acceptedTerms: false,
      service: [],
      verified: true,
      firebaseUid: uid,
      authProvider: 'google',
      avatar: {
        url: picture || '',
        publicId: '',
      },
    };
    if (location) baseFields.location = location;

    let newUser;
    if (role === 'owner') {
      newUser = await Owner.create(baseFields);
    } else if (role === 'sitter') {
      const paypalEmailRaw = user?.paypalEmail;
      const paypalEmail =
        paypalEmailRaw && typeof paypalEmailRaw === 'string' && paypalEmailRaw.trim()
          ? paypalEmailRaw.trim().toLowerCase()
          : '';
      if (paypalEmail && !isValidEmail(paypalEmail)) {
        return res.status(400).json({ error: 'paypalEmail must be a valid email address.' });
      }
      let hourlyRateFromRequest;
      let weeklyRateFromRequest;
      let monthlyRateFromRequest;
      try {
        hourlyRateFromRequest = parseOptionalNonNegativeRate(user?.hourlyRate, 'hourlyRate');
        weeklyRateFromRequest = parseOptionalNonNegativeRate(user?.weeklyRate, 'weeklyRate');
        monthlyRateFromRequest = parseOptionalNonNegativeRate(user?.monthlyRate, 'monthlyRate');
      } catch (rateError) {
        return res.status(400).json({ error: rateError.message });
      }
      const sitterFields = {
        ...baseFields,
        rate: '',
        skills: '',
        bio: '',
        hourlyRate: hourlyRateFromRequest ?? 0,
        weeklyRate: weeklyRateFromRequest ?? 0,
        monthlyRate: monthlyRateFromRequest ?? 0,
        // v449 — Daniel : « temps de réponse rempli à l'inscription ne s'affiche
        // pas ». L'inscription Google/Apple droppait responseTimeMinutes +
        // extraPetRate (seul le signup email/mdp les persistait). Ajoutés ici.
        ...(Number.isFinite(Number(user?.extraPetRate ?? user?.additionalAnimalFee)) &&
          Number(user?.extraPetRate ?? user?.additionalAnimalFee) >= 0
            ? { extraPetRate: Number(user.extraPetRate ?? user.additionalAnimalFee) }
            : {}),
        ...(Number.isFinite(Number(user?.responseTimeMinutes)) &&
          Number(user.responseTimeMinutes) > 0
            ? { responseTimeMinutes: Math.round(Number(user.responseTimeMinutes)) }
            : {}),
        rating: 0,
        reviewsCount: 0,
        feedback: [],
        ...(paypalEmail ? { paypalEmail } : {}),
      };
      if (location) {
        sitterFields.location = {
          ...location,
          locationType: user?.location?.locationType || 'standard',
        };
      }
      newUser = await Sitter.create(sitterFields);
    } else {
      // walker
      const paypalEmailRaw = user?.paypalEmail;
      const paypalEmail =
        paypalEmailRaw && typeof paypalEmailRaw === 'string' && paypalEmailRaw.trim()
          ? paypalEmailRaw.trim().toLowerCase()
          : '';
      if (paypalEmail && !isValidEmail(paypalEmail)) {
        return res.status(400).json({ error: 'paypalEmail must be a valid email address.' });
      }
      const walkerFields = {
        ...baseFields,
        service: Array.isArray(user?.service) && user.service.length ? user.service : ['dog_walking'],
        skills: '',
        bio: '',
        acceptedPetTypes: Array.isArray(user?.acceptedPetTypes)
          ? user.acceptedPetTypes
          : ['dog_small', 'dog_medium', 'dog_large'],
        maxPetsPerWalk:
          Number.isInteger(user?.maxPetsPerWalk) && user.maxPetsPerWalk >= 1 && user.maxPetsPerWalk <= 10
            ? user.maxPetsPerWalk
            : 1,
        hasInsurance: !!user?.hasInsurance,
        coverageCity: (user?.coverageCity || user?.location?.city || '').toString().trim(),
        coverageRadiusKm:
          Number.isFinite(Number(user?.coverageRadiusKm)) &&
          Number(user?.coverageRadiusKm) >= 1 &&
          Number(user?.coverageRadiusKm) <= 50
            ? Number(user.coverageRadiusKm)
            : 3,
        walkRates: Array.isArray(user?.walkRates) ? user.walkRates : [],
        defaultWalkDurationMinutes:
          Number.isInteger(user?.defaultWalkDurationMinutes) &&
          user.defaultWalkDurationMinutes >= 15 &&
          user.defaultWalkDurationMinutes <= 300 &&
          user.defaultWalkDurationMinutes % 15 === 0
            ? user.defaultWalkDurationMinutes
            : 30,
        // v449 — idem sitter : l'inscription Google/Apple droppait
        // responseTimeMinutes + extraPetRate. Ajoutés (gardés si fournis).
        ...(Number.isFinite(Number(user?.extraPetRate ?? user?.additionalAnimalFee)) &&
          Number(user?.extraPetRate ?? user?.additionalAnimalFee) >= 0
            ? { extraPetRate: Number(user.extraPetRate ?? user.additionalAnimalFee) }
            : {}),
        ...(Number.isFinite(Number(user?.responseTimeMinutes)) &&
          Number(user.responseTimeMinutes) > 0
            ? { responseTimeMinutes: Math.round(Number(user.responseTimeMinutes)) }
            : {}),
        rating: 0,
        reviewsCount: 0,
        feedback: [],
        ...(paypalEmail ? { paypalEmail } : {}),
      };
      if (location) {
        walkerFields.location = {
          ...location,
          locationType: user?.location?.locationType || 'standard',
        };
      }
      newUser = await Walker.create(walkerFields);
    }

    const token = signAuthToken({ id: newUser._id.toString(), role });

    return res.status(201).json({
      existingUser: false,
      role,
      provider: signInProvider,
      token,
      user: sanitizeUser(newUser, { includeEmail: true }),
    });
  } catch (error) {
    // v22.5 — DEBUG : pino n'imprime pas un Error passé en 2e arg, donc le
    // stack trace était perdu. On passe { err } + console.error fallback.
    logger.error({ err: error, stack: error?.stack, message: error?.message }, '❌ Google auth error');
    console.error('[googleAuth] EXPLICIT ERROR:', error);
    if (error.message && error.message.includes('currency must be either USD or EUR.')) {
      return res.status(400).json({ error: error.message });
    }
    if (error.message && error.message.includes('JWT_SECRET')) {
      return res.status(500).json({ error: 'Authentication service is not configured.' });
    }
    // v22.5 — DEBUG : on remonte le détail au client pour voir la vraie
    // cause sur le tél sans dépendre des logs Render. À simplifier après.
    res.status(500).json({
      error: 'Unable to authenticate with Google.',
      details: error?.message || String(error),
    });
  }
};

/**
 * Apple Sign-In / Firebase authentication.
 * Frontend must authenticate with Firebase (Apple provider) and send a Firebase ID token.
 *
 * Flow:
 * 1. Verify Firebase ID token
 * 2. Extract uid, email, name, picture, firebase.sign_in_provider
 * 3. If user with email exists (owner or sitter) -> link firebaseUid/authProvider if needed and login (return token)
 * 4. If not -> create new user (verified: true), return signup-style response with token
 */
const appleAuth = async (req, res) => {
  try {
    const { idToken, role, user } = req.body || {};

    if (!idToken) {
      return res.status(400).json({ error: 'idToken is required.' });
    }

    let decoded;
    try {
      decoded = await firebaseAdmin.auth().verifyIdToken(idToken);
    } catch (verifyError) {
      logger.error('Firebase ID token verification failed', verifyError);
      return res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
    }

    const {
      uid,
      email,
      name,
      picture,
      firebase: firebaseInfo,
    } = decoded;

    // Apple Sign-In may not always provide email (if user chose to hide it)
    // In that case, Firebase provides a private relay email
    if (!email) {
      return res.status(400).json({ error: 'Firebase token does not contain a valid email.' });
    }
    // 29/12/2026 (BOB) — même contrôle que /auth/google : jeton émis par Apple ou Google (utils/socialToken2912).
    const social2912 = require('../utils/socialToken2912').check(decoded);
    if (!social2912.ok) {
      logger.warn(`[auth/apple] jeton refusé (${social2912.why})`);
      return res.status(social2912.status).json(social2912.body);
    }

    const signInProvider = firebaseInfo?.sign_in_provider || 'apple.com';

    // Always resolve user by email to avoid duplicate accounts and
    // ensure password + Google + Apple logins with same email map to same account.
    // v565 — si le client précise `role` ET qu'un profil existe pour CE rôle,
    // on se connecte dessus (AVANT : ordre fixe owner > sitter > walker, donc
    // « Continuer avec Google » en tant que sitter ouvrait le profil owner).
    let result = null;
    if (role && VALID_ROLES.includes(role)) {
      const PreferredModel = role === 'owner' ? Owner : role === 'sitter' ? Sitter : Walker;
      const preferred = await PreferredModel.findOne({ email: String(email).toLowerCase() });
      if (preferred) result = { role, account: preferred };
    }
    if (!result) result = await findAccountByEmail(email);

    // Existing user -> update firebase fields if needed and login.
    if (result) {
      const account = result.account;

      // 29/12/2026 (BOB, ordre de Daniel « Oui, ferme-les ») — COMPTE CRÉÉ D'AVANCE : Google / Apple vient de prouver
      // la boîte. Les profils de cette adresse que personne n'avait jamais confirmés ont pu être créés par quelqu'un
      // d'autre : leurs accès d'avant sont coupés et leur mot de passe est remplacé par un mot de passe au hasard
      // (la personne entre par Google / Apple, ou refait son mot de passe). Une seule fois : ils sont ensuite confirmés.
      try {
        const sc2912 = require('../utils/sessionCut2912');
        const never2912 = sc2912.on() ? await sc2912.neverVerified(account.email) : [];
        if (never2912.length) {
          await sc2912.cut(never2912, { random: true, why: 'boîte prouvée par Google ou Apple' });
          await markVerifiedAcrossRoles(account.email, 'social');
          if (!account.verified) account.verified = true;
        }
      } catch (e2912) { logger.warn(`[auth] coupure des accès d'avant non faite : ${e2912 && e2912.message}`); }

      // Build updates without calling account.save() directly.
      // This avoids Mongoose re-applying default location values that break the geospatial index.
      const updates = {};
      let needsUpdate = false;

      if (!account.firebaseUid) {
        updates.firebaseUid = uid;
        needsUpdate = true;
      }
      if (account.authProvider !== 'apple') {
        updates.authProvider = 'apple';
        needsUpdate = true;
      }
      if (!account.verified) {
        updates.verified = true;
        needsUpdate = true;
      }
      if (picture && (!account.avatar || !account.avatar.url)) {
        const currentAvatar = account.avatar || {};
        updates.avatar = {
          ...currentAvatar,
          url: picture,
        };
        needsUpdate = true;
      }

      // Handle potentially invalid location for geo index
      const loc = account.location;
      const hasValidCoordinates =
        loc &&
        Array.isArray(loc.coordinates) &&
        loc.coordinates.length === 2 &&
        typeof loc.coordinates[0] === 'number' &&
        typeof loc.coordinates[1] === 'number';

      const updateOps = {};
      if (needsUpdate) {
        updateOps.$set = updates;
      }
      if (!hasValidCoordinates && loc !== undefined) {
        // Explicitly remove invalid location so MongoDB 2dsphere index won't choke
        updateOps.$unset = { location: '' };
      }

      if (Object.keys(updateOps).length > 0) {
        // Pick the right collection based on the existing user's role (3-role aware).
        const RoleModel = {
          owner: Owner,
          sitter: Sitter,
          walker: Walker,
        }[result.role] || Sitter;
        await RoleModel.updateOne({ _id: account._id }, updateOps);

        // Reflect updates in memory for response
        if (updates.firebaseUid) {
          account.firebaseUid = updates.firebaseUid;
        }
        if (updates.authProvider) {
          account.authProvider = updates.authProvider;
        }
        if (updates.verified !== undefined) {
          account.verified = updates.verified;
        }
        if (updates.avatar) {
          account.avatar = updates.avatar;
        }
        if (!hasValidCoordinates && loc !== undefined) {
          account.location = undefined;
        }
      }

      const token = signAuthToken({ id: account._id.toString(), role: result.role });
      // v546 — photo de profil complétée depuis un rôle frère si vide
      // (Apple ne fournit jamais de photo : c'est LE cas signalé par Daniel).
      await ensureAvatarFromSiblingRoles(account, result.role);
      return res.json({
        existingUser: true,
        role: result.role,
        provider: signInProvider,
        token,
        user: sanitizeUser(account, { includeEmail: true }),
      });
    }

    // New user creation requires a role so we know which collection to use.
    // v23.1 part 137 — code ROLE_REQUIRED pour que le front détecte et
    // redirige vers SignUpAs.
    if (!role || !VALID_ROLES.includes(role)) {
      return res.status(400).json({
        error: `Role is required for new Apple users and must be one of: ${VALID_ROLES.map((r) => `"${r}"`).join(', ')}.`,
        code: 'ROLE_REQUIRED',
      });
    }
    if (clientRequiresCity(req) && !hasCity(user)) {
      return cityRequiredResponse(req, res, verifyLang(user?.appLocale, user?.language));
    }

    const normalizedEmail = email.toLowerCase();
    // Apple Sign-In may provide name in the first request, but subsequent logins may not
    // Use name from token, decoded name, or fallback to email/User
    // v565 — Apple ne transmet le prénom/nom QU'AU PREMIER consentement et
    // jamais dans le jeton Firebase : sans `user.name` envoyé par l'app, le
    // compte s'appelait « abc123 » (préfixe d'une adresse privaterelay).
    let displayName = (user?.name && String(user.name).trim()) || name || decoded.name || decoded.email?.split('@')[0] || 'User';
    { // 676 — comme pour Google
      const r676 = require('../utils/reservedName676').refusal({ name: displayName, lang: verifyLang(user?.appLocale, user?.language) });
      if (r676 && displayName !== decoded.email?.split('@')[0]) return res.status(400).json(r676);
      if (r676) displayName = 'User';
    }

    // Process location data if provided
    const location = processLocationData(user?.location);

    // Currency: validate when provided, otherwise default for backwards compatibility
    // 0412 (A7) — sans devise explicite : celle du pays (comme l'inscription par e-mail), plus EUR pour tous.
    let baseCurrency = socialSignupCurrency(user, DEFAULT_CURRENCY);
    if (user && Object.prototype.hasOwnProperty.call(user, 'currency')) {
      baseCurrency = normalizeCurrency(user.currency, { required: true });
    }
    // 23/12/2026 (BOB, ordre de Daniel « Oui, règle tout ») — la monnaie suit le pays, comme l'inscription par e-mail
    // (utils/homeCurrency2312 ; HOME_CURRENCY_2312=off pour couper).
    {
      const hc2312 = require('../utils/homeCurrency2312');
      const g2312 = hc2312.guard({ proposed: baseCurrency, location: location || (user && user.location), country: user && user.country, countryCode: user && user.countryCode, amounts: hc2312.hasAmounts(user), where: `social:${role}` });
      if (g2312.changed) baseCurrency = g2312.currency;
    }

    const baseFields = {
      name: displayName,
      email: normalizedEmail,
      mobile: '',
      countryCode: (user?.countryCode || '').toString().trim(),
      // v565 audit-inscription — pays, ville, langue posés dès la création
      // (AVANT : country/language/appLocale vides pour tout compte Google/Apple).
      country: (user?.country || '').toString().toUpperCase().trim(),
      city: cleanCity(user?.city) || cleanCity(user?.location?.city), // v565 point 1 · 29/09 (NEO) garde-fou e-mail
      password: generateRandomPassword(),
      language: (user?.language || '').toString().trim(),
      ...(appLocaleOf({ appLocale: user?.appLocale, user }) ? { appLocale: appLocaleOf({ appLocale: user?.appLocale, user }) } : {}),
      address: '',
      currency: baseCurrency,
      acceptedTerms: false,
      service: [],
      verified: true,
      firebaseUid: uid,
      authProvider: 'apple',
      avatar: {
        url: picture || '',
        publicId: '',
      },
    };
    if (location) baseFields.location = location;

    let newUser;
    if (role === 'owner') {
      newUser = await Owner.create(baseFields);
    } else if (role === 'sitter') {
      const paypalEmailRaw = user?.paypalEmail;
      const paypalEmail =
        paypalEmailRaw && typeof paypalEmailRaw === 'string' && paypalEmailRaw.trim()
          ? paypalEmailRaw.trim().toLowerCase()
          : '';
      if (paypalEmail && !isValidEmail(paypalEmail)) {
        return res.status(400).json({ error: 'paypalEmail must be a valid email address.' });
      }
      let hourlyRateFromRequest;
      let weeklyRateFromRequest;
      let monthlyRateFromRequest;
      try {
        hourlyRateFromRequest = parseOptionalNonNegativeRate(user?.hourlyRate, 'hourlyRate');
        weeklyRateFromRequest = parseOptionalNonNegativeRate(user?.weeklyRate, 'weeklyRate');
        monthlyRateFromRequest = parseOptionalNonNegativeRate(user?.monthlyRate, 'monthlyRate');
      } catch (rateError) {
        return res.status(400).json({ error: rateError.message });
      }
      const sitterFields = {
        ...baseFields,
        rate: '',
        skills: '',
        bio: '',
        hourlyRate: hourlyRateFromRequest ?? 0,
        weeklyRate: weeklyRateFromRequest ?? 0,
        monthlyRate: monthlyRateFromRequest ?? 0,
        // v449 — Daniel : « temps de réponse rempli à l'inscription ne s'affiche
        // pas ». L'inscription Google/Apple droppait responseTimeMinutes +
        // extraPetRate (seul le signup email/mdp les persistait). Ajoutés ici.
        ...(Number.isFinite(Number(user?.extraPetRate ?? user?.additionalAnimalFee)) &&
          Number(user?.extraPetRate ?? user?.additionalAnimalFee) >= 0
            ? { extraPetRate: Number(user.extraPetRate ?? user.additionalAnimalFee) }
            : {}),
        ...(Number.isFinite(Number(user?.responseTimeMinutes)) &&
          Number(user.responseTimeMinutes) > 0
            ? { responseTimeMinutes: Math.round(Number(user.responseTimeMinutes)) }
            : {}),
        rating: 0,
        reviewsCount: 0,
        feedback: [],
        ...(paypalEmail ? { paypalEmail } : {}),
      };
      if (location) {
        sitterFields.location = {
          ...location,
          locationType: user?.location?.locationType || 'standard',
        };
      }
      newUser = await Sitter.create(sitterFields);
    } else {
      // walker
      const paypalEmailRaw = user?.paypalEmail;
      const paypalEmail =
        paypalEmailRaw && typeof paypalEmailRaw === 'string' && paypalEmailRaw.trim()
          ? paypalEmailRaw.trim().toLowerCase()
          : '';
      if (paypalEmail && !isValidEmail(paypalEmail)) {
        return res.status(400).json({ error: 'paypalEmail must be a valid email address.' });
      }
      const walkerFields = {
        ...baseFields,
        service: Array.isArray(user?.service) && user.service.length ? user.service : ['dog_walking'],
        skills: '',
        bio: '',
        acceptedPetTypes: Array.isArray(user?.acceptedPetTypes)
          ? user.acceptedPetTypes
          : ['dog_small', 'dog_medium', 'dog_large'],
        maxPetsPerWalk:
          Number.isInteger(user?.maxPetsPerWalk) && user.maxPetsPerWalk >= 1 && user.maxPetsPerWalk <= 10
            ? user.maxPetsPerWalk
            : 1,
        hasInsurance: !!user?.hasInsurance,
        coverageCity: (user?.coverageCity || user?.location?.city || '').toString().trim(),
        coverageRadiusKm:
          Number.isFinite(Number(user?.coverageRadiusKm)) &&
          Number(user?.coverageRadiusKm) >= 1 &&
          Number(user?.coverageRadiusKm) <= 50
            ? Number(user.coverageRadiusKm)
            : 3,
        walkRates: Array.isArray(user?.walkRates) ? user.walkRates : [],
        defaultWalkDurationMinutes:
          Number.isInteger(user?.defaultWalkDurationMinutes) &&
          user.defaultWalkDurationMinutes >= 15 &&
          user.defaultWalkDurationMinutes <= 300 &&
          user.defaultWalkDurationMinutes % 15 === 0
            ? user.defaultWalkDurationMinutes
            : 30,
        // v449 — idem sitter : l'inscription Google/Apple droppait
        // responseTimeMinutes + extraPetRate. Ajoutés (gardés si fournis).
        ...(Number.isFinite(Number(user?.extraPetRate ?? user?.additionalAnimalFee)) &&
          Number(user?.extraPetRate ?? user?.additionalAnimalFee) >= 0
            ? { extraPetRate: Number(user.extraPetRate ?? user.additionalAnimalFee) }
            : {}),
        ...(Number.isFinite(Number(user?.responseTimeMinutes)) &&
          Number(user.responseTimeMinutes) > 0
            ? { responseTimeMinutes: Math.round(Number(user.responseTimeMinutes)) }
            : {}),
        rating: 0,
        reviewsCount: 0,
        feedback: [],
        ...(paypalEmail ? { paypalEmail } : {}),
      };
      if (location) {
        walkerFields.location = {
          ...location,
          locationType: user?.location?.locationType || 'standard',
        };
      }
      newUser = await Walker.create(walkerFields);
    }

    const token = signAuthToken({ id: newUser._id.toString(), role });

    return res.status(201).json({
      existingUser: false,
      role,
      provider: signInProvider,
      token,
      user: sanitizeUser(newUser, { includeEmail: true }),
    });
  } catch (error) {
    logger.error('Apple auth error', error);
    if (error.message && error.message.includes('currency must be either USD or EUR.')) {
      return res.status(400).json({ error: error.message });
    }
    if (error.message && error.message.includes('JWT_SECRET')) {
      return res.status(500).json({ error: 'Authentication service is not configured.' });
    }
    res.status(500).json({ error: 'Unable to authenticate with Apple. Please try again later.' });
  }
};

const verifyEmail = async (req, res) => {
  try {
    const { code } = req.body;
    const { email } = req.query;

    if (!email) {
      return res.status(400).json({ error: 'Email is required in query parameters.' });
    }

    if (!code) {
      return res.status(400).json({ error: 'Code is required.' });
    }
    // 29/12/2026 (BOB, ordre de Daniel « Oui, ferme-les ») — essais de code comptés PAR BOÎTE (utils/codeTries2912) :
    // 5 faux par heure, 15 par 24 h, quels que soient l'appareil et l'adresse internet. L'essai est compté avant la
    // lecture en base, et rendu s'il est bon ou sans objet.
    const tries2912 = require('../utils/codeTries2912');
    const try2912 = tries2912.take('email_verification', email);
    if (!try2912.ok) { const r2912 = tries2912.refusal(try2912.retryAfter); return res.status(r2912.status).json(r2912.body); }
    const back2912 = () => tries2912.giveBack('email_verification', email, try2912.ticket);

    // v565 — rôle demandé (celui qui vient de s'inscrire) : AVANT, le jeton
    // était toujours émis pour le PREMIER rôle trouvé (owner > sitter >
    // walker) → un promeneur possédant aussi un profil owner entrait en owner.
    const preferredRole = String(req.body?.role || req.query?.role || '').toLowerCase().trim();
    let result = null;
    if (VALID_ROLES.includes(preferredRole)) {
      const Model = preferredRole === 'owner' ? Owner : preferredRole === 'sitter' ? Sitter : Walker;
      const account = await Model.findOne({ email: String(email).toLowerCase() });
      if (account) result = { role: preferredRole, account };
    }
    if (!result) result = await findAccountByEmail(email);
    if (!result) {
      back2912();
      return res.status(404).json({ error: 'User not found.' });
    }

    const record = await VerificationCode.findOne({ 
      email: email.toLowerCase(),
      purpose: 'email_verification'
    });
    if (!record) {
      back2912();
      return res.status(400).json({ error: 'No verification code found for this email.' });
    }

    if (dayjs(record.expiresAt).isBefore(dayjs())) {
      back2912();
      await VerificationCode.deleteOne({ email: email.toLowerCase(), purpose: 'email_verification' });
      return res.status(410).json({ error: 'Verification code expired. Please request a new code.' });
    }

    // v23.1 part 133 — Phase 7 audit P7-7 : record.code = hash SHA-256,
    // on compare via timingSafeEqual.
    if (!compareCode(code, record.code)) {
      return res.status(400).json({ error: 'Invalid verification code.', ...(tries2912.on() ? { left: tries2912.left('email_verification', email) } : {}) });
    }
    tries2912.clear('email_verification', email);

    result.account.verified = true;
    await result.account.save();
    // v565 — propagation aux 3 profils de la personne (un compte, trois profils).
    await markVerifiedAcrossRoles(email, 'verify');
    await VerificationCode.deleteOne({ email: email.toLowerCase(), purpose: 'email_verification' });

    // Generate JWT token after successful verification
    const token = signAuthToken({ id: result.account._id.toString(), role: result.role });

    res.json({
      message: 'Email verified successfully.',
      role: result.role,
      token,
      user: sanitizeUser(result.account, { includeEmail: true }),
      emailVerified: true,
      availableRoles: await findAvailableRolesForAccount(email, result.account.oldId),
    });
  } catch (error) {
    logger.error('Verification error', error);
    res.status(500).json({ error: 'Unable to verify email. Please try again later.' });
  }
};


// v562 — GET /auth/verify-link?email=&code= : bouton « Activer mon compte » de
// l'e-mail. Même vérification que POST /auth/verify, mais répond une page HTML
// (l'utilisateur clique depuis sa boîte mail) et l'invite à revenir dans l'app.
const verifyEmailLink = async (req, res) => {
  const email = String(req.query.email || '').toLowerCase().trim();
  const code = String(req.query.code || '').trim();
  const page = (ok, title, body) => res.status(ok ? 200 : 400).type('html').send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HoPetSit</title></head>
<body style="margin:0;background:#F5F5F7;font-family:-apple-system,Arial,sans-serif;color:#1D1D1F"><div style="max-width:480px;margin:40px auto;padding:32px;background:#fff;border-radius:20px;text-align:center">
<p style="font-size:44px;margin:0">${ok ? '✅' : '⚠️'}</p><h1 style="font-size:22px;margin:12px 0">${title}</h1><p style="color:#6E6E73;line-height:1.5">${body}</p>
<p style="margin-top:24px"><a href="hopetsit://" style="display:inline-block;background:#D83C28;color:#fff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:999px">HoPetSit</a></p>
<p style="font-size:12px;color:#6E6E73"><a href="https://www.hopetsit.com/download" style="color:#6E6E73">App Store · Google Play</a></p></div></body></html>`);
  try {
    if (!email || !code) return page(false, 'Lien incomplet / Incomplete link', 'Ouvre l\'app et demande un nouveau code. / Open the app and request a new code.');
    // v565 — on regarde les 3 profils : « déjà activé » seulement si TOUS le
    // sont (AVANT : owner vérifié + walker non → page « déjà activé » et le
    // walker restait non vérifié).
    // 29/12/2026 — même compteur d'essais par boîte que POST /auth/verify (utils/codeTries2912) : le lien porte un code.
    const tries2912 = require('../utils/codeTries2912');
    const try2912 = tries2912.take('email_verification', email);
    if (!try2912.ok) return page(false, 'Trop d\'essais / Too many attempts', 'Réessaie dans une heure, ou ouvre l\'app et connecte-toi. / Try again in an hour, or open the app and sign in.');
    const back2912 = () => tries2912.giveBack('email_verification', email, try2912.ticket);
    const accounts = await findAllAccountsByEmail(email);
    if (!accounts.length) { back2912(); return page(false, 'Compte introuvable / Account not found', 'Vérifie l\'adresse e-mail. / Check the e-mail address.'); }
    if (accounts.every((a) => a.account.verified === true)) { back2912(); return page(true, 'Compte déjà activé / Already activated', 'Ouvre l\'app et connecte-toi. / Open the app and sign in.'); }
    const record = await VerificationCode.findOne({ email, purpose: 'email_verification' });
    if (!record || dayjs(record.expiresAt).isBefore(dayjs())) back2912(); // rien à essayer : l'essai n'est pas compté
    else if (compareCode(code, record.code)) tries2912.clear('email_verification', email);
    if (!record || dayjs(record.expiresAt).isBefore(dayjs()) || !compareCode(code, record.code)) {
      return page(false, 'Lien expiré / Link expired', 'Ouvre l\'app, connecte-toi : un nouveau code t\'est envoyé automatiquement. / Open the app and sign in: a new code is sent automatically.');
    }
    await markVerifiedAcrossRoles(email, 'verify');
    await VerificationCode.deleteOne({ email, purpose: 'email_verification' });
    logger.info(`[auth] verify-link OK ${email} (${accounts.map((a) => a.role).join('+')})`);
    return page(true, 'Compte activé ! / Account activated!', 'Reviens dans l\'app HoPetSit et connecte-toi, tout est prêt. / Go back to the HoPetSit app and sign in, you\'re all set.');
  } catch (error) {
    logger.error('verify-link error', error);
    return page(false, 'Erreur / Error', 'Réessaie dans un instant. / Please try again in a moment.');
  }
};

const resendVerificationCode = async (req, res) => {
  try {
    const { email } = req.query;

    if (!email) {
      return res.status(400).json({ error: 'Email is required in query parameters.' });
    }

    const result = await findAccountByEmail(email);
    if (!result) {
      return res.status(404).json({ error: 'User not found.' });
    }
    // 29/12/2026 (BOB, contrôle de ZOE) — tous les profils de cette adresse sont DÉJÀ confirmés : il n'y a rien à
    // confirmer, donc aucun code n'est créé ni envoyé (avant : n'importe qui faisait partir un code vers la boîte d'un
    // compte confirmé, puis essayait des codes sur POST /auth/verify, qui rend une session).
    if (require('../utils/codeTries2912').on()) {
      const all2912 = await findAllAccountsByEmail(email);
      if (all2912.length && all2912.every((a) => a.account.verified === true)) {
        return res.json({ message: 'Email already verified.', alreadyVerified: true });
      }
    }

    // v565 — anti-rafale : 1 renvoi / 60 s par e-mail (l'app et le site
    // affichent déjà un compte à rebours de 60 s ; ici c'est la garantie
    // côté serveur, cf. « rate-limit du renvoi »).
    const previous = await VerificationCode.findOne({ email: email.toLowerCase(), purpose: 'email_verification' });
    const previousSentAt = previous && (previous.updatedAt || previous.createdAt);
    if (previousSentAt && Date.now() - new Date(previousSentAt).getTime() < 60 * 1000) {
      const retryAfter = Math.ceil((60 * 1000 - (Date.now() - new Date(previousSentAt).getTime())) / 1000);
      return res.status(429).json({ error: 'Please wait before requesting a new code.', code: 'RESEND_TOO_SOON', retryAfter });
    }

    const verificationCode = generateVerificationCode();
    await VerificationCode.findOneAndUpdate(
      { email: email.toLowerCase(), purpose: 'email_verification' },
      {
        email: email.toLowerCase(),
        code: hashCode(verificationCode),
        expiresAt: dayjs().add(24, 'hour').toDate(),
        purpose: 'email_verification',
        verified: false,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    try {
      await sendVerificationEmail(email.toLowerCase(), verificationCode, verifyLang(result.account.appLocale, result.account.language), result.account.name);
    } catch (emailError) {
      logger.error('Failed to resend verification email', emailError);
    }

    // v23.1 part 127 — Phase 3 audit P3-2 : idem signup, le code reste
    // côté email seulement.
    res.json({ message: 'Verification code resent.' });
  } catch (error) {
    logger.error('Resend code error', error);
    res.status(500).json({ error: 'Unable to resend verification code. Please try again later.' });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const result = await findAccountByEmail(email);
    if (!result) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const resetCode = generateVerificationCode();
    await VerificationCode.findOneAndUpdate(
      { email: email.toLowerCase() },
      {
        email: email.toLowerCase(),
        code: hashCode(resetCode),
        expiresAt: dayjs().add(10, 'minute').toDate(),
        purpose: 'password_reset',
        verified: false, // Reset verified status when new code is generated
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    try {
      // v565 point 6 — langue du compte (appLocale sur les 3 profils, sinon language).
      let lang = 'en';
      try {
        const { resolveAppLocaleAcrossRoles } = require('../services/notificationSender');
        const appLocale = await resolveAppLocaleAcrossRoles(result.account, result.account._id);
        lang = verifyLang(appLocale, result.account.language);
      } catch (_) { lang = verifyLang(result.account.appLocale, result.account.language); }
      await sendPasswordResetEmailI18n(email.toLowerCase(), resetCode, lang);
    } catch (emailError) {
      logger.error('Failed to send password reset email (i18n), falling back', emailError);
      try { await sendPasswordResetEmail(email.toLowerCase(), resetCode); } catch (e2) { logger.error('Password reset fallback failed', e2); }
    }

    res.json({ message: 'Password reset code sent to email.' });
  } catch (error) {
    logger.error('Forgot password error', error);
    res.status(500).json({ error: 'Unable to process request. Please try again later.' });
  }
};

/**
 * Verify password reset OTP (Step 2)
 * POST /auth/verify-password-reset-otp
 */
const verifyPasswordResetOtp = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ error: 'Email and code are required.' });
    }
    // 29/12/2026 (BOB, ordre de Daniel « Oui, ferme-les ») — essais comptés par boîte (utils/codeTries2912).
    const tries2912 = require('../utils/codeTries2912');
    const try2912 = tries2912.take('password_reset', email);
    if (!try2912.ok) { const r2912 = tries2912.refusal(try2912.retryAfter); return res.status(r2912.status).json(r2912.body); }
    const back2912 = () => tries2912.giveBack('password_reset', email, try2912.ticket);

    const result = await findAccountByEmail(email);
    if (!result) {
      back2912();
      return res.status(404).json({ error: 'User not found.' });
    }

    const record = await VerificationCode.findOne({ 
      email: email.toLowerCase(),
      purpose: 'password_reset'
    });
    
    if (!record) {
      back2912();
      return res.status(400).json({ error: 'No password reset code found for this email. Please request a new code.' });
    }

    if (dayjs(record.expiresAt).isBefore(dayjs())) {
      back2912();
      await VerificationCode.deleteOne({ email: email.toLowerCase() });
      return res.status(410).json({ error: 'Reset code expired. Please request a new code.' });
    }

    // v23.1 part 133 — Phase 7 audit P7-7 : record.code = hash SHA-256,
    // on compare via timingSafeEqual.
    if (!compareCode(code, record.code)) {
      return res.status(400).json({ error: 'Invalid reset code.', ...(tries2912.on() ? { left: tries2912.left('password_reset', email) } : {}) });
    }
    tries2912.clear('password_reset', email);

    // Mark OTP as verified
    record.verified = true;
    await record.save();

    res.json({ 
      message: 'OTP verified successfully. You can now reset your password.',
      verified: true
    });
  } catch (error) {
    logger.error('Verify password reset OTP error', error);
    res.status(500).json({ error: 'Unable to verify OTP. Please try again later.' });
  }
};

/**
 * Reset password (Step 3) - requires verified OTP
 * POST /auth/reset-password
 */
const resetPassword = async (req, res) => {
  try {
    const { email, newPassword } = req.body;
    const code676 = req.body.code;

    if (!email || !newPassword) {
      return res.status(400).json({ error: 'Email and newPassword are required.' });
    }

    const result = await findAccountByEmail(email);
    if (!result) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const record = await VerificationCode.findOne({ 
      email: email.toLowerCase(),
      purpose: 'password_reset'
    });
    
    // 29/12/2026 (BOB, ordre de Daniel « Oui, ferme-les ») — cette étape ne demande que l'adresse et le nouveau mot de
    // passe : quelqu'un qui l'appelait en boucle avec l'adresse d'autrui pouvait passer juste après que la vraie
    // personne a tapé son code. Les appels faits SANS code validé sont comptés par boîte et par adresse internet
    // (5 par heure, utils/codeTries2912) : la boucle n'est plus possible, et la vraie personne n'est pas gênée.
    const tries2912 = require('../utils/codeTries2912');
    const probe2912 = `${String(email).toLowerCase()}|${req.ip || ''}`;
    if (!record || !record.verified) {
      const t2912 = tries2912.take('reset_probe', probe2912);
      if (!t2912.ok) { const r2912 = tries2912.refusal(t2912.retryAfter); return res.status(r2912.status).json(r2912.body); }
    }
    if (!record) {
      return res.status(400).json({ error: 'No password reset code found for this email. Please request a new code.' });
    }

    // 01/01/2027 (NEO, build 676, ordre de Daniel du 29/12) — cette étape porte maintenant le CODE reçu par e-mail.
    // Avant : l'adresse et le nouveau mot de passe suffisaient pendant les minutes où la vraie personne venait de taper
    // son code. L'app l'envoie ici depuis le 14/04/2026 (toutes les 23.1.x) ; le site depuis le 01/01/2027.
    // Un code faux compte comme à l'étape 2 (même compteur, utils/codeTries2912).
    // Coupe-circuit sans republier : RESET_CODE_676=off.
    if (!isOff676('RESET_CODE_676') && !dayjs(record.expiresAt).isBefore(dayjs())) {
      if (code676 === undefined || code676 === null || String(code676).trim() === '') {
        if (record.verified) { // sans code validé, l'essai est déjà compté plus haut
          const t676 = tries2912.take('reset_probe', probe2912);
          if (!t676.ok) { const r676 = tries2912.refusal(t676.retryAfter); return res.status(r676.status).json(r676.body); }
        }
        return res.status(400).json({ error: 'Please enter the code we sent you by email.', code: 'RESET_CODE_REQUIRED' });
      }
      const c676 = tries2912.take('password_reset', email);
      if (!c676.ok) { const r676 = tries2912.refusal(c676.retryAfter); return res.status(r676.status).json(r676.body); }
      if (!compareCode(String(code676).trim(), record.code)) {
        return res.status(400).json({ error: 'Invalid reset code.', code: 'RESET_CODE_INVALID', ...(tries2912.on() ? { left: tries2912.left('password_reset', email) } : {}) });
      }
      tries2912.giveBack('password_reset', email, c676.ticket);
    }

    // Check if OTP is verified
    if (!record.verified) {
      return res.status(400).json({ 
        error: 'OTP not verified. Please verify the OTP first using /auth/verify-password-reset-otp' 
      });
    }

    if (dayjs(record.expiresAt).isBefore(dayjs())) {
      await VerificationCode.deleteOne({ email: email.toLowerCase() });
      return res.status(410).json({ error: 'Reset code expired. Please request a new code.' });
    }

    // Reset password
    result.account.password = newPassword;
    await result.account.save();
    // 29/12/2026 (BOB, ordre de Daniel « Oui, ferme-les ») — le nouveau mot de passe vaut pour TOUS les profils de la
    // personne (avant : seulement le premier trouvé, les autres gardaient l'ancien), et tous les accès d'avant sont
    // coupés (avant : un jeton d'avant répondait encore). utils/sessionCut2912.
    {
      const sc2912 = require('../utils/sessionCut2912');
      await sc2912.cut(await sc2912.profilesOf(email), { password: newPassword, why: 'mot de passe refait' });
    }
    // 27/10 (SAM) — un code reçu par e-mail puis validé PROUVE la boîte : compte vérifié (3 profils).
    await markVerifiedAcrossRoles(email, 'reset');
    
    // Delete the verification code after successful password reset
    await VerificationCode.deleteOne({ email: email.toLowerCase() });

    res.json({ message: 'Password reset successful.' });
  } catch (error) {
    logger.error('Reset password error', error);
    res.status(500).json({ error: 'Unable to reset password. Please try again later.' });
  }
};

const changePassword = async (req, res) => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role;
    const { newPassword, confirmPassword } = req.body || {};

    if (!userId || !role) {
      return res.status(403).json({ error: 'Authentication context missing.' });
    }

    if (!newPassword || !confirmPassword) {
      return res.status(400).json({ error: 'newPassword and confirmPassword are required.' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    // 3-role aware model dispatch.
    const Model = { owner: Owner, sitter: Sitter, walker: Walker }[role] || Owner;
    const account = await Model.findById(userId);

    if (!account) {
      return res.status(404).json({ error: 'User not found.' });
    }

    // 01/01/2027 (NEO, build 676, ordre de Daniel du 29/12) — changer son mot de passe DÉCONNECTE LES AUTRES TÉLÉPHONES,
    // pas celui qu'on a en main : tous les accès d'avant sont coupés, et la réponse porte un accès neuf que l'app
    // enregistre. Seulement pour les apps 676 et plus : une app plus ancienne jetterait cet accès neuf et se
    // retrouverait elle-même dehors ; pour elle, rien ne change (mot de passe de ce profil, aucune coupure).
    // Coupe-circuit sans republier : CHANGE_PASSWORD_CUT_676=off (ou SESSION_CUT_2912=off pour toutes les coupures).
    const sc2912 = require('../utils/sessionCut2912');
    const cut676 = clientBuild676(req) >= 676 && !isOff676('CHANGE_PASSWORD_CUT_676') && sc2912.on();
    if (cut676 && sc2912.isRevoked({ iatMs: req.authAt2912 || Date.now() }, account)) {
      // Une coupure est tombée entre le contrôle du jeton et ici (mot de passe changé au même instant ailleurs).
      return res.status(401).json({ error: 'Invalid or expired authorization token.', code: 'SESSION_REVOKED' });
    }

    account.password = newPassword;
    await account.save();

    if (!cut676) return res.json({ message: 'Password updated successfully.' });

    // « Un compte, trois profils » : le mot de passe vaut pour toute la personne, comme pour « mot de passe oublié ».
    // Sauf depuis un profil dont l'e-mail n'a jamais été confirmé : rien ne prouve que les autres profils de cette
    // adresse sont à la même personne (même règle que switchRole) → lui seul.
    const self676 = { role, id: String(account._id) };
    const all676 = account.verified === true ? await sc2912.profilesOf(account.email) : [];
    const others676 = all676.filter((p) => !(p.role === role && p.id === self676.id));
    const done676 = await sc2912.cut([self676, ...others676], { password: newPassword, why: 'mot de passe changé dans l\'app' });
    res.json({
      message: 'Password updated successfully.',
      token: signAuthToken({ id: self676.id, role }),
      role,
      otherSessionsClosed: done676.ok === true,
    });
  } catch (error) {
    logger.error('Change password error', error);
    res.status(500).json({ error: 'Unable to change password. Please try again later.' });
  }
};

// v575 P1-5 — rôle demandé pour `chooseService`. Le jeton fait foi quand il
// est présent (`optionalAuth` sur la route) ; sinon on accepte un `role`
// facultatif dans le corps ou la query (l'écran « Choisir mes services » de
// l'inscription n'a pas encore de session). Une valeur inconnue est ignorée →
// comportement historique.
const resolveChooseServiceRole = (req) => {
  const fromToken = String(req.user?.role || '').toLowerCase();
  if (AUTH_ROLE_MODELS[fromToken]) return fromToken;
  const raw = (req.body && req.body.role) || (req.query && req.query.role);
  const asked = String(raw || '').toLowerCase();
  return AUTH_ROLE_MODELS[asked] ? asked : null;
};

const chooseService = async (req, res) => {
  try {
    const { email } = req.query;
    const { service } = req.body || {};

    if (!email) {
      return res.status(400).json({ error: 'Email is required in query parameters.' });
    }

    const rawServices = Array.isArray(service) ? service : service != null ? [service] : [];
    const normalizedServices = rawServices
      .map((s) => (typeof s === 'string' ? s.trim() : typeof s === 'number' ? String(s).trim() : ''))
      .filter(Boolean);

    if (normalizedServices.length === 0) {
      return res.status(400).json({ error: 'Service is required (array of service names).' });
    }

    // Session v15 — all 3 roles can now pick any combination of the 4 generic
    // services (Pet Sitting, House Sitting, Day Care, Long Stay) plus Dog
    // Walking. Previously Owners and Walkers were silently stripped of Dog
    // Walking which made ChooseServiceScreen reject their full selection.
    // 30/12/2026 — contrôlé AVANT de chercher le compte : la réponse à une saisie fausse ne dépend plus de
    // l'existence d'un compte à cette adresse.
    const allowedServices = SITTER_SERVICES;
    const invalid = normalizedServices.filter((s) => !allowedServices.includes(s));
    if (invalid.length > 0) {
      return res.status(400).json({
        error: `Invalid service(s): ${invalid.join(', ')}. Allowed: ${allowedServices.join(', ')}.`,
      });
    }

    // v575 P1-5 — BUG : `findAccountByEmail(email)` renvoyait l'Owner en
    // priorité. Un gardien/promeneur multi-rôles cochait ses services, l'écran
    // affichait « mis à jour »… et la liste partait sur son document
    // PROPRIÉTAIRE. On vise désormais `ROLE_MODELS[role]` quand le rôle est
    // connu (jeton d'abord, puis `role` du corps) ; sans rôle, rien ne change.
    const wantedRole = resolveChooseServiceRole(req);
    // 30/12/2026 (BOB, ordre de Daniel « Oui, ferme-la », faille trouvée par ZOE) — cette route n'exigeait aucune
    // session : avec la seule adresse e-mail de quelqu'un, elle rendait sa fiche et remplaçait ses services.
    // Désormais (utils/chooseService3012) : connexion valide → le compte connecté, et lui seul ; sinon aucune fiche
    // rendue, et l'écriture seulement pour une inscription en cours. Coupe-circuit (non sûr) : CHOOSE_SERVICE_3012=off.
    const guard3012 = require('../utils/chooseService3012');
    let result;
    let ownSession = false;
    if (!guard3012.on()) {
      result = await findAccountByEmail(email, wantedRole);
      if (!result) {
        return res.status(404).json({ error: 'User not found.' });
      }
      ownSession = true; // ancien comportement : la fiche est rendue
    } else {
      result = await guard3012.sessionAccount(req, AUTH_ROLE_MODELS);
      if (result) {
        ownSession = true;
      } else {
        const found = await findAccountByEmail(email, wantedRole);
        // (retouche de ZOE, 30/12) — compter les appels sans session, par version d'app, sans aucune adresse : c'est le
        // chiffre qui dira si l'on peut exiger la session partout. Les apps d'avant le build 575 n'envoient jamais de
        // jeton ici, même depuis « Modifier mes services ».
        const app3012 = String((req.headers && req.headers['x-app-version']) || 'inconnue').replace(/[^\w.+-]/g, '').slice(0, 20);
        if (!found || !guard3012.signupInProgress(found.account)) {
          logger.info(`[chooseService3012] sans session : refusé (app ${app3012})`);
          return res.status(401).json(guard3012.REFUSAL);
        }
        logger.info(`[chooseService3012] sans session : inscription en cours, services enregistrés (${found.role}, app ${app3012})`);
        result = found;
      }
    }

    result.account.service = normalizedServices;
    await result.account.save();

    res.json({
      message: 'Service updated successfully.',
      role: result.role,
      ...(ownSession ? { user: sanitizeUser(result.account, { includeEmail: true }) } : {}),
    });
  } catch (error) {
    logger.error('Choose service error', error);
    res.status(500).json({ error: 'Unable to update service. Please try again later.' });
  }
};

const adminLogin = async (req, res) => {
  // v23.1 part 128 — Phase 4 audit P4-2 :
  //   AVANT : tout le `debug` (steps, hash length, env presence, stack)
  //   était renvoyé au CLIENT, même en prod → info disclosure très utile
  //   pour un attaquant qui prépare son brute-force.
  //   MAINTENANT : on log côté server (logger.warn) ; le client reçoit
  //   uniquement les messages génériques. Le debug détaillé n'apparaît
  //   dans la réponse QU'EN DEV (NODE_ENV !== 'production').
  const isDev = process.env.NODE_ENV !== 'production';
  const debug = { steps: [] };
  const _debugBody = (extra) => (isDev ? { debug: { ...debug, ...extra } } : {});

  try {
    debug.steps.push('parse-body');
    const { email, password } = req.body || {};
    if (!email || !password) {
      logger.warn('[adminLogin] missing fields', {
        missingEmail: !email,
        missingPassword: !password,
      });
      return res.status(400).json({
        error: 'Email and password are required.',
        ..._debugBody({ missingEmail: !email, missingPassword: !password }),
      });
    }

    debug.steps.push('find-admin');
    const lowered = String(email).toLowerCase().trim();
    // v535 — demande de Daniel : le tableau de bord admin n'est accessible
    // QU'AVEC hopetsit@gmail.com. Liste blanche appliquée AVANT toute
    // recherche en base : même si un autre document Admin existait (seed
    // historique, insertion manuelle), il ne peut plus se connecter.
    // Surchargeable par ADMIN_ALLOWED_EMAIL sur Render si l'adresse change.
    const allowedAdmin = String(process.env.ADMIN_ALLOWED_EMAIL || 'hopetsit@gmail.com')
      .toLowerCase().trim();
    if (lowered !== allowedAdmin) {
      logger.warn('[adminLogin] email hors liste blanche', { email: lowered });
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }
    const admin = await Admin.findOne({ email: lowered });
    if (!admin) {
      logger.warn('[adminLogin] admin_not_found', { email: lowered });
      return res.status(401).json({
        error: 'Invalid admin credentials.',
        ..._debugBody({ reason: 'admin_not_found', emailLooked: lowered }),
      });
    }

    debug.steps.push('verify-password');
    let ok = false;
    try {
      ok = await admin.verifyPassword(password);
    } catch (e) {
      logger.error('[adminLogin] verifyPassword threw', e);
      return res.status(500).json({
        error: 'Admin login failed.',
        ..._debugBody({ reason: 'verifyPassword_threw', message: e.message }),
      });
    }

    if (!ok) {
      logger.warn('[adminLogin] wrong_password', { email: lowered });
      return res.status(401).json({
        error: 'Invalid admin credentials.',
        ..._debugBody({ reason: 'wrong_password' }),
      });
    }

    debug.steps.push('sign-token');
    const token = signAuthToken({ id: admin._id.toString(), role: 'admin' });
    return res.json({
      role: 'admin',
      token,
      admin: { id: admin._id, email: admin.email, name: admin.name },
    });
  } catch (error) {
    logger.error('adminLogin error', error);
    return res.status(500).json({
      error: 'Admin login failed.',
      ..._debugBody({ fatal: error.message }),
    });
  }
};

/**
 * POST /auth/refresh — v23.1.254
 *
 * Daniel : "confort total" — l'utilisateur actif ne doit JAMAIS voir
 * "Session expirée". Refresh à expiration glissante : `requireAuth` garantit
 * que le token actuel est encore valide, on en ré-émet un neuf (365j) avec
 * le même {id, role}. L'app l'appelle silencieusement au démarrage et au
 * retour de background → tant que l'app est ouverte au moins 1x/an, le
 * token ne périme jamais. Aucune donnée sensible requise (pas de mot de
 * passe) : on s'appuie uniquement sur le token déjà validé.
 */
const refreshToken = async (req, res) => {
  try {
    if (!req.user || !req.user.id || !req.user.role) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const token = signAuthToken({
      id: String(req.user.id),
      role: String(req.user.role),
      // 29/12/2026 — daté de l'instant où le jeton présenté a été contrôlé (middleware/auth.js), pas de la signature.
      ...(req.authAt2912 ? { iatMs: req.authAt2912 } : {}),
    });
    return res.json({ token, role: req.user.role });
  } catch (error) {
    logger.error('refreshToken error', error);
    if (error.message && error.message.includes('JWT_SECRET')) {
      return res
        .status(500)
        .json({ error: 'Authentication service is not configured.' });
    }
    return res
      .status(500)
      .json({ error: 'Unable to refresh session. Please try again later.' });
  }
};

module.exports = {
  markVerifiedAcrossRoles,
  markEmailProven,
  verifyEmailLink,
  signup,
  login,
  refreshToken,
  verifyEmail,
  resendVerificationCode,
  forgotPassword,
  verifyPasswordResetOtp,
  resetPassword,
  changePassword,
  chooseService,
  googleAuth,
  appleAuth,
  adminLogin,
  signAuthToken,
  findAvailableRolesForAccount, // v565 — réutilisé par switchRole
};

