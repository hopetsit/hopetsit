'use strict';
/**
 * 27/12/2026 (SAM, ordre écrit de Daniel « app obligatoire ») — E-MAIL « DERNIÈRE ÉTAPE : OUVRE L'APP ».
 *
 * Une demande créée depuis le site est enregistrée mais hors ligne tant que l'app n'a pas été ouverte avec ce compte
 * (utils/appOnly2712). La personne reçoit :
 *   · UN e-mail tout de suite, avec le bouton qui ouvre l'app (pour un contact du site : le lien /app/demande?l=…, qui
 *     ouvre l'app DÉJÀ connectée et met la demande en ligne ; sinon /open) ;
 *   · UN rappel, 24 h plus tard, seulement si la demande attend toujours, jamais la nuit. Puis plus rien.
 * Jamais aux comptes de test. Textes dans les 9 langues. Aucune adresse e-mail dans les journaux.
 * Coupe-circuits : APP_ONLY_MAIL_2712=off (aucun e-mail), APP_ONLY_REMINDER_2712=off (pas de rappel).
 */
const logger = require('../utils/logger');

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];
const REMIND_AFTER_MS = 24 * 3600 * 1000;
const MAX_AGE_MS = 10 * 24 * 3600 * 1000;
const TICK_MS = 30 * 60 * 1000;

const T = {
  fr: {
    subject: (p) => `${p ? `${p}, dernière` : 'Dernière'} étape : ouvre l'app pour mettre ta demande en ligne`,
    remind: (p) => `${p ? `${p}, ta` : 'Ta'} demande attend toujours : ouvre l'app`,
    hi: (p) => (p ? `Bonjour ${p},` : 'Bonjour,'),
    intro: 'Ta demande est bien enregistrée. Pour qu\'elle soit en ligne et que les gardiens près de chez toi soient prévenus, il reste une seule étape : ouvrir l\'app HoPetSit.',
    introRemind: 'Ta demande est enregistrée, mais elle n\'est pas encore en ligne : aucun gardien ne la voit. Il reste une seule étape : ouvrir l\'app HoPetSit.',
    cta: 'Ouvrir l\'app HoPetSit',
    steps: ['Touche le bouton depuis ton téléphone.', 'Si l\'app n\'est pas encore installée, installe-la (elle est gratuite), puis touche de nouveau ce bouton.', 'C\'est tout : ta demande passe en ligne toute seule, et les gardiens te répondent dans l\'app.'],
    why: 'Pourquoi l\'app ? C\'est là que tu reçois les réponses des gardiens, que tu leur écris et que tu réserves.',
    foot: 'Si tu n\'as rien demandé, ignore cet e-mail : rien ne sera mis en ligne.',
    sign: 'L\'équipe HoPetSit',
  },
  en: {
    subject: (p) => `${p ? `${p}, last` : 'Last'} step: open the app to put your request online`,
    remind: (p) => `${p ? `${p}, your` : 'Your'} request is still waiting: open the app`,
    hi: (p) => (p ? `Hi ${p},` : 'Hi,'),
    intro: 'Your request is saved. For it to go online and for sitters near you to be notified, there is one last step: open the HoPetSit app.',
    introRemind: 'Your request is saved, but it is not online yet: no sitter can see it. There is one last step: open the HoPetSit app.',
    cta: 'Open the HoPetSit app',
    steps: ['Tap the button from your phone.', 'If the app is not installed yet, install it (it is free), then tap this button again.', 'That\'s it: your request goes online by itself, and sitters reply to you in the app.'],
    why: 'Why the app? That is where you get the sitters\' replies, message them and book.',
    foot: 'If you did not ask for this, ignore this email: nothing will go online.',
    sign: 'The HoPetSit team',
  },
  es: {
    subject: (p) => `${p ? `${p}, último` : 'Último'} paso: abre la app para publicar tu solicitud`,
    remind: (p) => `${p ? `${p}, tu` : 'Tu'} solicitud sigue esperando: abre la app`,
    hi: (p) => (p ? `Hola ${p}:` : 'Hola:'),
    intro: 'Tu solicitud está guardada. Para que se publique y se avise a los cuidadores cerca de ti, solo queda un paso: abrir la app HoPetSit.',
    introRemind: 'Tu solicitud está guardada, pero todavía no está publicada: ningún cuidador la ve. Solo queda un paso: abrir la app HoPetSit.',
    cta: 'Abrir la app HoPetSit',
    steps: ['Toca el botón desde tu teléfono.', 'Si la app aún no está instalada, instálala (es gratis) y vuelve a tocar este botón.', 'Eso es todo: tu solicitud se publica sola y los cuidadores te responden en la app.'],
    why: '¿Por qué la app? Ahí recibes las respuestas de los cuidadores, les escribes y reservas.',
    foot: 'Si no has pedido nada, ignora este correo: no se publicará nada.',
    sign: 'El equipo de HoPetSit',
  },
  de: {
    subject: (p) => `${p ? `${p}, letzter` : 'Letzter'} Schritt: Öffne die App, damit deine Anfrage online geht`,
    remind: (p) => `${p ? `${p}, deine` : 'Deine'} Anfrage wartet noch: Öffne die App`,
    hi: (p) => (p ? `Hallo ${p},` : 'Hallo,'),
    intro: 'Deine Anfrage ist gespeichert. Damit sie online geht und Betreuer in deiner Nähe benachrichtigt werden, fehlt nur noch ein Schritt: die HoPetSit-App öffnen.',
    introRemind: 'Deine Anfrage ist gespeichert, aber noch nicht online: Kein Betreuer sieht sie. Es fehlt nur noch ein Schritt: die HoPetSit-App öffnen.',
    cta: 'HoPetSit-App öffnen',
    steps: ['Tippe auf deinem Handy auf den Button.', 'Wenn die App noch nicht installiert ist, installiere sie (kostenlos) und tippe dann erneut auf diesen Button.', 'Das war\'s: Deine Anfrage geht von selbst online, und die Betreuer antworten dir in der App.'],
    why: 'Warum die App? Dort bekommst du die Antworten der Betreuer, schreibst ihnen und buchst.',
    foot: 'Wenn du nichts angefragt hast, ignoriere diese E-Mail: Es geht nichts online.',
    sign: 'Dein HoPetSit-Team',
  },
  it: {
    subject: (p) => `${p ? `${p}, ultimo` : 'Ultimo'} passo: apri l'app per mettere online la tua richiesta`,
    remind: (p) => `${p ? `${p}, la` : 'La'} tua richiesta è ancora in attesa: apri l'app`,
    hi: (p) => (p ? `Ciao ${p},` : 'Ciao,'),
    intro: 'La tua richiesta è salvata. Perché vada online e i pet sitter vicino a te vengano avvisati, manca un solo passo: aprire l\'app HoPetSit.',
    introRemind: 'La tua richiesta è salvata, ma non è ancora online: nessun pet sitter la vede. Manca un solo passo: aprire l\'app HoPetSit.',
    cta: 'Apri l\'app HoPetSit',
    steps: ['Tocca il pulsante dal tuo telefono.', 'Se l\'app non è ancora installata, installala (è gratuita) e poi tocca di nuovo questo pulsante.', 'Tutto qui: la tua richiesta va online da sola e i pet sitter ti rispondono nell\'app.'],
    why: 'Perché l\'app? È lì che ricevi le risposte dei pet sitter, scrivi loro e prenoti.',
    foot: 'Se non hai chiesto nulla, ignora questa e-mail: non verrà pubblicato nulla.',
    sign: 'Il team HoPetSit',
  },
  pt: {
    subject: (p) => `${p ? `${p}, último` : 'Último'} passo: abre a app para pôr o teu pedido online`,
    remind: (p) => `${p ? `${p}, o` : 'O'} teu pedido continua à espera: abre a app`,
    hi: (p) => (p ? `Olá ${p},` : 'Olá,'),
    intro: 'O teu pedido está guardado. Para ficar online e os cuidadores perto de ti serem avisados, falta só um passo: abrir a app HoPetSit.',
    introRemind: 'O teu pedido está guardado, mas ainda não está online: nenhum cuidador o vê. Falta só um passo: abrir a app HoPetSit.',
    cta: 'Abrir a app HoPetSit',
    steps: ['Toca no botão a partir do teu telemóvel.', 'Se a app ainda não estiver instalada, instala-a (é gratuita) e volta a tocar neste botão.', 'É tudo: o teu pedido fica online sozinho e os cuidadores respondem-te na app.'],
    why: 'Porquê a app? É lá que recebes as respostas dos cuidadores, lhes escreves e reservas.',
    foot: 'Se não pediste nada, ignora este e-mail: nada será publicado.',
    sign: 'A equipa HoPetSit',
  },
  pl: {
    subject: (p) => `${p ? `${p}, ostatni` : 'Ostatni'} krok: otwórz aplikację, aby opublikować ogłoszenie`,
    remind: (p) => `${p ? `${p}, Twoje` : 'Twoje'} ogłoszenie wciąż czeka: otwórz aplikację`,
    hi: (p) => (p ? `Cześć ${p},` : 'Cześć,'),
    intro: 'Twoje ogłoszenie jest zapisane. Aby było online, a opiekunowie w Twojej okolicy dostali powiadomienie, został jeden krok: otworzyć aplikację HoPetSit.',
    introRemind: 'Twoje ogłoszenie jest zapisane, ale jeszcze nie jest online: żaden opiekun go nie widzi. Został jeden krok: otworzyć aplikację HoPetSit.',
    cta: 'Otwórz aplikację HoPetSit',
    steps: ['Dotknij przycisku na swoim telefonie.', 'Jeśli aplikacja nie jest jeszcze zainstalowana, zainstaluj ją (jest bezpłatna) i dotknij tego przycisku ponownie.', 'To wszystko: ogłoszenie samo pojawi się online, a opiekunowie odpowiedzą Ci w aplikacji.'],
    why: 'Dlaczego aplikacja? To tam dostajesz odpowiedzi opiekunów, piszesz do nich i rezerwujesz.',
    foot: 'Jeśli o nic nie prosiłeś(-aś), zignoruj tę wiadomość: nic nie zostanie opublikowane.',
    sign: 'Zespół HoPetSit',
  },
  ko: {
    subject: (p) => `${p ? `${p}님, ` : ''}마지막 단계: 앱을 열어 요청을 게시하세요`,
    remind: (p) => `${p ? `${p}님, ` : ''}요청이 아직 대기 중이에요: 앱을 열어 주세요`,
    hi: (p) => (p ? `${p}님, 안녕하세요.` : '안녕하세요.'),
    intro: '요청이 저장되었어요. 요청을 게시하고 근처 펫시터에게 알리려면 한 단계만 남았어요: HoPetSit 앱을 여는 것입니다.',
    introRemind: '요청은 저장되었지만 아직 게시되지 않았어요. 펫시터에게 보이지 않아요. 한 단계만 남았어요: HoPetSit 앱을 여는 것입니다.',
    cta: 'HoPetSit 앱 열기',
    steps: ['휴대폰에서 버튼을 눌러 주세요.', '앱이 아직 없다면 설치한 뒤(무료) 이 버튼을 다시 눌러 주세요.', '끝이에요: 요청이 자동으로 게시되고, 펫시터가 앱에서 답해요.'],
    why: '왜 앱인가요? 펫시터의 답을 받고, 메시지를 보내고, 예약하는 곳이 앱이기 때문이에요.',
    foot: '요청한 적이 없다면 이 메일을 무시해 주세요. 아무것도 게시되지 않아요.',
    sign: 'HoPetSit 팀',
  },
  ja: {
    subject: (p) => `${p ? `${p}さん、` : ''}最後のステップ：アプリを開いて依頼を掲載しましょう`,
    remind: (p) => `${p ? `${p}さん、` : ''}依頼はまだ待機中です：アプリを開いてください`,
    hi: (p) => (p ? `${p}さん、こんにちは。` : 'こんにちは。'),
    intro: '依頼を保存しました。掲載して近くのシッターに通知するには、あと1ステップだけです：HoPetSitアプリを開いてください。',
    introRemind: '依頼は保存されていますが、まだ掲載されていません。シッターには見えていません。あと1ステップだけです：HoPetSitアプリを開いてください。',
    cta: 'HoPetSitアプリを開く',
    steps: ['スマートフォンでボタンをタップしてください。', 'アプリが未インストールの場合は、インストール（無料）してから、もう一度このボタンをタップしてください。', 'これで完了です：依頼は自動で掲載され、シッターがアプリで返信します。'],
    why: 'なぜアプリ？ シッターからの返信の受け取り、メッセージ、予約はアプリで行うからです。',
    foot: '心当たりがない場合は、このメールを無視してください。何も掲載されません。',
    sign: 'HoPetSitチーム',
  },
};

const langOf = (...raws) => {
  for (const raw of raws) {
    const l = String(raw || '').trim().toLowerCase().slice(0, 2);
    if (LANGS.includes(l)) return l;
  }
  return 'en';
};
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mailOn = (env = process.env) => String(env.APP_ONLY_MAIL_2712 || '').trim().toLowerCase() !== 'off';
const remindOn = (env = process.env) => mailOn(env) && String(env.APP_ONLY_REMINDER_2712 || '').trim().toLowerCase() !== 'off';

const baseUrl = () => require('../utils/emailLinkBuilder').BASE_URL;

/** Lien qui ouvre l'app DÉJÀ connectée sur la demande d'un contact du site (secret de l'e-mail). Pur. */
function appLinkFor(lead) {
  if (!lead || !/^[a-f0-9]{32}$/.test(String(lead._id || ''))) return `${baseUrl()}/open`;
  return `${baseUrl()}/app/demande?l=${lead._id}&next=${encodeURIComponent('/posts')}`;
}

/** Objet, texte et HTML de l'e-mail. Pur (hors gabarit commun). */
function buildMail({ lang, firstName, link, reminder = false }) {
  const t = T[langOf(lang)];
  const p = String(firstName || '').trim().split(/\s+/)[0] || '';
  const subject = reminder ? t.remind(p) : t.subject(p);
  const intro = reminder ? t.introRemind : t.intro;
  const text = `${t.hi(p)}\n\n${intro}\n\n${t.cta} : ${link}\n\n${t.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\n${t.why}\n\n${t.foot}\n\n${t.sign}`;
  const inner = `<p style="margin:0 0 14px">${esc(t.hi(p))}</p>`
    + `<p style="margin:0 0 14px">${esc(intro)}</p>`
    + `<p style="text-align:center;margin:22px 0"><a href="${esc(link)}" style="display:inline-block;background:#C92A12;color:#fff;text-decoration:none;font-weight:800;font-size:17px;padding:16px 30px;border-radius:999px">${esc(t.cta)}</a></p>`
    + `<ol style="margin:0 0 16px;padding-left:22px">${t.steps.map((s) => `<li style="margin:4px 0">${esc(s)}</li>`).join('')}</ol>`
    + `<p style="margin:0 0 14px">${esc(t.why)}</p>`
    + `<p style="margin:0 0 14px;color:#6E4F48;font-size:14px">${esc(t.foot)}</p>`
    + `<p style="margin:0">${esc(t.sign)}</p>`;
  let html = '';
  try {
    const { buildNotificationEmailHtml } = require('./emailService');
    html = typeof buildNotificationEmailHtml === 'function' ? buildNotificationEmailHtml(inner, { locale: langOf(lang), link, preheader: intro }) : '';
  } catch (_) { html = ''; }
  if (!html) html = `<!doctype html><html lang="${langOf(lang)}"><body style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;color:#231715;font-size:16px;line-height:1.55">${inner}</body></html>`;
  return { subject, text, html };
}

const plainEmail = (stored) => {
  let e = stored;
  try { e = require('../utils/encryption').decrypt(stored) || stored; } catch (_) { e = stored; }
  return typeof e === 'string' ? e.trim().toLowerCase() : '';
};
const isTest = (email) => {
  try { return require('../utils/testAccount2809').TEST_EMAIL_RE.test(email); } catch (_) { return /\+test/i.test(email); }
};

/**
 * Envoie l'e-mail « ouvre l'app » pour une demande en attente : UNE fois (réclamé dans la base avant l'envoi), ou le
 * rappel (une fois aussi). Renvoie { sent, why? }. Ne lève jamais.
 */
async function sendOpenApp({ post, owner, lead = null, reminder = false }) {
  try {
    if (!mailOn() || (reminder && !remindOn())) return { sent: false, why: 'off' };
    if (!post || !post._id || !owner) return { sent: false, why: 'missing' };
    const to = plainEmail((lead && lead.email) || owner.email);
    if (!to) return { sent: false, why: 'no_email' };
    if (isTest(to) && process.env.NODE_ENV !== 'test') return { sent: false, why: 'test_account' };
    const Post = require('../models/Post');
    const field = reminder ? 'appRemind2712At' : 'appMail2712At';
    const claim = await Post.updateOne({ _id: post._id, ...require('../utils/appOnly2712').waitingFilter(), [field]: null }, { $set: { [field]: new Date() } });
    if (!claim || !(claim.modifiedCount || claim.nModified)) return { sent: false, why: 'already' };
    let lang = langOf(owner.appLocale, owner.language, lead && lead.appLocale, lead && lead.lang);
    try {
      const across = await require('./notificationSender').resolveAppLocaleAcrossRoles(owner, owner._id);
      if (across) lang = langOf(across, lang);
    } catch (_) { /* langue du compte */ }
    const mail = buildMail({ lang, firstName: (lead && lead.firstName) || owner.firstName || owner.name, link: appLinkFor(lead), reminder });
    await require('./emailService').sendEmail(to, mail.subject, mail.text, mail.html);
    logger.info(`[appOnlyMail2712] e-mail « ouvre l'app » ${reminder ? '(rappel) ' : ''}parti pour la demande ${post._id} (${lang})`);
    return { sent: true };
  } catch (e) {
    logger.warn(`[appOnlyMail2712] e-mail non envoyé : ${e && e.message ? e.message : e}`);
    return { sent: false, why: 'error' };
  }
}

/** Rappels dus : demandes qui attendent l'app depuis plus de 24 h, jamais rappelées, jamais la nuit. */
async function runReminders(opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const dryRun = opts.dryRun === true;
  const report = { dryRun, examined: 0, sent: 0, wouldSend: 0, skipped: {} };
  const skip = (why) => { report.skipped[why] = (report.skipped[why] || 0) + 1; };
  if (!remindOn() || !require('../utils/appOnly2712').enabled()) return { ...report, off: true };
  const Post = require('../models/Post');
  const Owner = require('../models/Owner');
  const AdLead = require('../models/AdLead2210');
  const { quietOk } = require('./stillLooking2712'); // même règle « jamais la nuit », États-Unis compris
  const posts = await Post.find({
    ...require('../utils/appOnly2712').waitingFilter(), status: { $ne: 'closed' }, appRemind2712At: null,
    appMail2712At: { $ne: null, $lte: new Date(now.getTime() - REMIND_AFTER_MS) },
    appPending2712At: { $gte: new Date(now.getTime() - MAX_AGE_MS) },
  }).select('_id ownerId endDate').limit(100).lean();
  for (const post of posts) {
    report.examined += 1;
    if (post.endDate && new Date(post.endDate).getTime() < now.getTime()) { skip('past'); continue; }
    // eslint-disable-next-line no-await-in-loop
    const owner = await Owner.findById(post.ownerId);
    if (!owner) { skip('no_owner'); continue; }
    if (owner.marketingOptOut === true) { skip('opt_out'); continue; }
    if (!quietOk(now, owner.country)) { skip('night'); continue; }
    if (dryRun) { report.wouldSend += 1; continue; }
    // eslint-disable-next-line no-await-in-loop
    const lead = await AdLead.findOne({ postId: post._id });
    // eslint-disable-next-line no-await-in-loop
    const r = await sendOpenApp({ post, owner, lead, reminder: true });
    if (r.sent) report.sent += 1; else skip(r.why || 'not_sent');
  }
  if (report.sent || report.wouldSend) logger.info(`[appOnlyMail2712] rappels ${JSON.stringify(report)}`);
  return report;
}

let timer = null;
function startAppOnlyReminderScheduler(o = {}) {
  if (timer) return;
  if (!remindOn()) { logger.info('[appOnlyMail2712] rappel désactivé'); return; }
  const tick = () => runReminders().catch((e) => logger.warn(`[appOnlyMail2712] ${e && e.message}`));
  setTimeout(tick, o.initialDelayMs || 120 * 1000).unref();
  timer = setInterval(tick, o.intervalMs || TICK_MS);
  if (timer.unref) timer.unref();
  logger.info('[appOnlyMail2712] planificateur démarré (rappel unique « ouvre l\'app » à +24 h, jamais la nuit)');
}
function stopAppOnlyReminderScheduler() { if (timer) { clearInterval(timer); timer = null; } }

module.exports = {
  LANGS, T, langOf, appLinkFor, buildMail, sendOpenApp, runReminders, startAppOnlyReminderScheduler, stopAppOnlyReminderScheduler, REMIND_AFTER_MS,
};
