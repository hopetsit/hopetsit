'use strict';
/**
 * 27/12/2026 (SAM, « 1 oui » de Daniel) — PROPRIÉTAIRES MUETS : « TU CHERCHES TOUJOURS ? ».
 *
 * Mesure du 27/12 (152 conversations, 22/11 → 27/12) : 47 propriétaires contactés par un gardien, 11 répondent ;
 * 107 messages de gardiens sont restés sans aucune réponse. Les gardiens écrivent dans le vide.
 *
 * Règle (une demande en ligne, avec au moins une candidature en attente à laquelle le propriétaire n'a RIEN répondu —
 * ni message à un candidat, ni refus, ni choix) :
 *   1. 3 jours après la plus ancienne candidature restée sans réponse → UNE question « Tu cherches toujours ? » :
 *      e-mail avec deux boutons (Oui / Non, liens signés, sans connexion) + cloche et téléphone ;
 *   2. sans réponse 48 h plus tard → la demande est retirée des listes des gardiens (`silentMasked2712At`). Rien d'autre
 *      ne change : le propriétaire garde sa demande et ses candidats, les candidats déjà là gardent leur candidature ;
 *   3. remise en ligne : « Oui » de l'e-mail (tout de suite), ou une vraie réponse à un candidat (au passage suivant,
 *      30 min au plus). « Oui » sans jamais répondre à personne → même question 7 jours plus tard ;
 *      01/01/2027 (BOB, « Oui, après le 676 » de Daniel) — REVENIR REGARDER SES CANDIDATS APRÈS LA QUESTION VAUT « OUI » :
 *      une vraie ouverture de la page des candidats de CETTE demande (site ou app, jamais un script ; repère
 *      CandidatesView2610, le même que « vues » dans l'admin) postérieure à la question retire la question, remet la
 *      demande en ligne si elle était masquée, et compte comme un « Oui » (`silentAnswer2712: 'viewed'`, daté de
 *      l'ouverture) : même question 7 jours plus tard si la personne n'a toujours répondu à aucun candidat. Mesure du
 *      01/01 : 17 questions, 0 réponse par les boutons, 2 propriétaires revenues regarder leurs candidats. Appliqué au
 *      passage suivant (30 min au plus). Aucun message envoyé. Coupe-circuit : STILL_LOOKING_VIEW_0101=off ;
 *   4. « Non, j'ai trouvé » (confirmé sur la page : un robot de messagerie qui ouvre le lien ne ferme rien) → demande
 *      close (`closedReason: 'owner_found_2712'`), effacée 48 h après par le planificateur habituel.
 * Jamais la nuit (heure du pays du compte), jamais aux comptes de test ni à l'équipe, 20 questions au plus par passage.
 * Un compte désabonné des e-mails ne reçoit pas l'e-mail (cloche et téléphone seulement).
 *
 * Coupe-circuit : STILL_LOOKING_2712=off → plus de question, plus de masquage, et les demandes déjà masquées
 * redeviennent visibles tout de suite (le filtre des listes s'efface).
 */
const crypto = require('crypto');
const express = require('express');
const logger = require('../utils/logger');

const DAY = 86400000;
const ASK_AFTER_MS = 3 * DAY;
const MASK_AFTER_MS = 2 * DAY;
const REASK_AFTER_YES_MS = 7 * DAY;
const TICK_MS = 30 * 60 * 1000;
const MAX_ASK_PER_RUN = 20;
const TYPE = 'still_looking_2712';
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja'];

const enabled = (env = process.env) => String(env.STILL_LOOKING_2712 || '').trim().toLowerCase() !== 'off';
// 01/01/2027 — « revenir regarder ses candidats vaut Oui » : coupé seul par STILL_LOOKING_VIEW_0101=off (le reste de la règle tient).
const viewEnabled = (env = process.env) => enabled(env) && String(env.STILL_LOOKING_VIEW_0101 || '').trim().toLowerCase() !== 'off';
// Réponses qui valent « je cherche toujours » : le bouton « Oui », ou un retour sur la page des candidats après la question.
const STILL_YES = ['yes', 'viewed'];
// Adresse de la page de réponse. Elle est montée SOUS /price-offer (routes/priceOffer2211.js) : c'est une page servie
// par ce serveur dont le bouton renvoie un formulaire au même serveur, et app.js n'accepte l'origine « null » de
// certains navigateurs (messageries) que sur /sitter-free/ et /price-offer/ (panne du 10/11 ; contrôle de ZOE du 27/12).
const PAGE_PATH = '/price-offer/muets-2712';

/** Filtre Mongo à ajouter aux listes vues par les gardiens et promeneurs : jamais une demande masquée pour silence. */
function feedFilter(env = process.env) {
  return enabled(env) ? { silentMasked2712At: { $in: [null] } } : {};
}

const T = {
  fr: {
    subject: (p) => `${p ? `${p}, tu` : 'Tu'} cherches toujours quelqu'un pour ton animal ?`,
    hi: (p) => (p ? `Bonjour ${p},` : 'Bonjour,'),
    intro: (n, city, d) => (n === 1 ? `Tu as 1 réponse pour ta demande${city ? ` à ${city}` : ''}. Elle attend depuis ${d} jours.` : `Tu as ${n} réponses pour ta demande${city ? ` à ${city}` : ''}. Elles attendent depuis ${d} jours.`),
    ask: 'Tu cherches toujours ?',
    yes: 'Oui, je cherche toujours',
    no: 'Non, j\'ai trouvé',
    yesHint: 'Oui : ta demande reste en ligne. Réponds à au moins une personne, même en deux mots : elle t\'attend.',
    noHint: 'Non : on retire ta demande, et plus personne n\'attend pour rien.',
    warn: 'Sans réponse de ta part d\'ici 48 h, ta demande ne sera plus proposée. Tu pourras la remettre en ligne en touchant « Oui » dans cet e-mail.',
    sign: 'L\'équipe HoPetSit',
    pushTitle: 'Tu cherches toujours ?',
    pushBody: (n) => (n === 1 ? '1 réponse t\'attend. Réponds-lui pour garder ta demande en ligne.' : `${n} réponses t'attendent. Réponds à l'une d'elles pour garder ta demande en ligne.`),
    yesTitle: 'C\'est noté : ta demande reste en ligne',
    yesBody: 'Pense à répondre aux personnes qui t\'ont écrit : elles attendent.',
    yesCta: 'Voir mes réponses',
    noQ: 'Tu as trouvé une solution ?',
    noBody: 'On retire ta demande : plus personne ne t\'écrira pour elle.',
    noCta: 'Oui, retire ma demande',
    noKeep: 'Non, je cherche toujours',
    noDone: 'C\'est noté : ta demande est retirée',
    noDoneBody: 'Merci de nous l\'avoir dit. Tu peux en publier une nouvelle quand tu veux, dans l\'app.',
    bad: 'Ce lien n\'est plus valable.',
    gone: 'Cette demande n\'est plus en ligne.',
    booked: 'Ta demande est déjà réservée',
    bookedBody: 'Rien ne change : ta réservation continue.',
  },
  en: {
    subject: (p) => `${p ? `${p}, are` : 'Are'} you still looking for someone for your pet?`,
    hi: (p) => (p ? `Hi ${p},` : 'Hi,'),
    intro: (n, city, d) => (n === 1 ? `You have 1 reply to your request${city ? ` in ${city}` : ''}. It has been waiting for ${d} days.` : `You have ${n} replies to your request${city ? ` in ${city}` : ''}. They have been waiting for ${d} days.`),
    ask: 'Are you still looking?',
    yes: 'Yes, I\'m still looking',
    no: 'No, I found someone',
    yesHint: 'Yes: your request stays online. Reply to at least one person, even in a few words: they are waiting for you.',
    noHint: 'No: we remove your request, and nobody waits for nothing.',
    warn: 'If we don\'t hear from you within 48 hours, your request will no longer be shown. You can put it back online by tapping "Yes" in this email.',
    sign: 'The HoPetSit team',
    pushTitle: 'Still looking?',
    pushBody: (n) => (n === 1 ? '1 reply is waiting. Answer it to keep your request online.' : `${n} replies are waiting. Answer one of them to keep your request online.`),
    yesTitle: 'Got it: your request stays online',
    yesBody: 'Remember to reply to the people who wrote to you: they are waiting.',
    yesCta: 'See my replies',
    noQ: 'Did you find a solution?',
    noBody: 'We remove your request: nobody will write to you about it anymore.',
    noCta: 'Yes, remove my request',
    noKeep: 'No, I\'m still looking',
    noDone: 'Got it: your request is removed',
    noDoneBody: 'Thanks for telling us. You can post a new one anytime, in the app.',
    bad: 'This link is no longer valid.',
    gone: 'This request is no longer online.',
    booked: 'Your request is already booked',
    bookedBody: 'Nothing changes: your booking goes ahead.',
  },
  es: {
    subject: (p) => `${p ? `${p}, ¿sigues` : '¿Sigues'} buscando a alguien para tu mascota?`,
    hi: (p) => (p ? `Hola ${p}:` : 'Hola:'),
    intro: (n, city, d) => (n === 1 ? `Tienes 1 respuesta a tu solicitud${city ? ` en ${city}` : ''}. Lleva ${d} días esperando.` : `Tienes ${n} respuestas a tu solicitud${city ? ` en ${city}` : ''}. Llevan ${d} días esperando.`),
    ask: '¿Sigues buscando?',
    yes: 'Sí, sigo buscando',
    no: 'No, ya encontré',
    yesHint: 'Sí: tu solicitud sigue publicada. Responde al menos a una persona, aunque sea con dos palabras: te está esperando.',
    noHint: 'No: retiramos tu solicitud y nadie espera en vano.',
    warn: 'Si no respondes en 48 horas, tu solicitud dejará de mostrarse. Podrás volver a publicarla tocando «Sí» en este correo.',
    sign: 'El equipo de HoPetSit',
    pushTitle: '¿Sigues buscando?',
    pushBody: (n) => (n === 1 ? 'Te espera 1 respuesta. Contéstala para mantener tu solicitud publicada.' : `Te esperan ${n} respuestas. Contesta a una para mantener tu solicitud publicada.`),
    yesTitle: 'Anotado: tu solicitud sigue publicada',
    yesBody: 'Recuerda responder a quienes te han escrito: están esperando.',
    yesCta: 'Ver mis respuestas',
    noQ: '¿Has encontrado una solución?',
    noBody: 'Retiramos tu solicitud: nadie más te escribirá por ella.',
    noCta: 'Sí, retira mi solicitud',
    noKeep: 'No, sigo buscando',
    noDone: 'Anotado: tu solicitud está retirada',
    noDoneBody: 'Gracias por avisarnos. Puedes publicar otra cuando quieras, en la app.',
    bad: 'Este enlace ya no es válido.',
    gone: 'Esta solicitud ya no está publicada.',
    booked: 'Tu solicitud ya está reservada',
    bookedBody: 'No cambia nada: tu reserva sigue adelante.',
  },
  de: {
    subject: (p) => `${p ? `${p}, suchst` : 'Suchst'} du noch jemanden für dein Tier?`,
    hi: (p) => (p ? `Hallo ${p},` : 'Hallo,'),
    intro: (n, city, d) => (n === 1 ? `Du hast 1 Antwort auf deine Anfrage${city ? ` in ${city}` : ''}. Sie wartet seit ${d} Tagen.` : `Du hast ${n} Antworten auf deine Anfrage${city ? ` in ${city}` : ''}. Sie warten seit ${d} Tagen.`),
    ask: 'Suchst du noch?',
    yes: 'Ja, ich suche noch',
    no: 'Nein, ich habe jemanden',
    yesHint: 'Ja: Deine Anfrage bleibt online. Antworte mindestens einer Person, auch nur kurz: Sie wartet auf dich.',
    noHint: 'Nein: Wir entfernen deine Anfrage, und niemand wartet umsonst.',
    warn: 'Wenn wir innerhalb von 48 Stunden nichts von dir hören, wird deine Anfrage nicht mehr angezeigt. Mit „Ja“ in dieser E-Mail stellst du sie wieder online.',
    sign: 'Dein HoPetSit-Team',
    pushTitle: 'Suchst du noch?',
    pushBody: (n) => (n === 1 ? '1 Antwort wartet. Antworte, damit deine Anfrage online bleibt.' : `${n} Antworten warten. Antworte auf eine, damit deine Anfrage online bleibt.`),
    yesTitle: 'Notiert: Deine Anfrage bleibt online',
    yesBody: 'Denk daran, den Personen zu antworten, die dir geschrieben haben: Sie warten.',
    yesCta: 'Meine Antworten ansehen',
    noQ: 'Hast du eine Lösung gefunden?',
    noBody: 'Wir entfernen deine Anfrage: Niemand schreibt dir mehr dazu.',
    noCta: 'Ja, Anfrage entfernen',
    noKeep: 'Nein, ich suche noch',
    noDone: 'Notiert: Deine Anfrage ist entfernt',
    noDoneBody: 'Danke für die Info. Du kannst jederzeit eine neue in der App veröffentlichen.',
    bad: 'Dieser Link ist nicht mehr gültig.',
    gone: 'Diese Anfrage ist nicht mehr online.',
    booked: 'Deine Anfrage ist bereits gebucht',
    bookedBody: 'Es ändert sich nichts: Deine Buchung läuft weiter.',
  },
  it: {
    subject: (p) => `${p ? `${p}, stai` : 'Stai'} ancora cercando qualcuno per il tuo animale?`,
    hi: (p) => (p ? `Ciao ${p},` : 'Ciao,'),
    intro: (n, city, d) => (n === 1 ? `Hai 1 risposta alla tua richiesta${city ? ` a ${city}` : ''}. Aspetta da ${d} giorni.` : `Hai ${n} risposte alla tua richiesta${city ? ` a ${city}` : ''}. Aspettano da ${d} giorni.`),
    ask: 'Stai ancora cercando?',
    yes: 'Sì, sto ancora cercando',
    no: 'No, ho trovato',
    yesHint: 'Sì: la tua richiesta resta online. Rispondi ad almeno una persona, anche con due parole: ti sta aspettando.',
    noHint: 'No: togliamo la tua richiesta e nessuno aspetta per niente.',
    warn: 'Senza una tua risposta entro 48 ore, la tua richiesta non sarà più proposta. Potrai rimetterla online toccando «Sì» in questa e-mail.',
    sign: 'Il team HoPetSit',
    pushTitle: 'Stai ancora cercando?',
    pushBody: (n) => (n === 1 ? '1 risposta ti aspetta. Rispondi per tenere online la tua richiesta.' : `${n} risposte ti aspettano. Rispondi a una per tenere online la tua richiesta.`),
    yesTitle: 'Ricevuto: la tua richiesta resta online',
    yesBody: 'Ricordati di rispondere a chi ti ha scritto: sta aspettando.',
    yesCta: 'Vedi le mie risposte',
    noQ: 'Hai trovato una soluzione?',
    noBody: 'Togliamo la tua richiesta: nessuno ti scriverà più per questa.',
    noCta: 'Sì, togli la mia richiesta',
    noKeep: 'No, sto ancora cercando',
    noDone: 'Ricevuto: la tua richiesta è stata tolta',
    noDoneBody: 'Grazie per avercelo detto. Puoi pubblicarne una nuova quando vuoi, nell\'app.',
    bad: 'Questo link non è più valido.',
    gone: 'Questa richiesta non è più online.',
    booked: 'La tua richiesta è già prenotata',
    bookedBody: 'Non cambia nulla: la tua prenotazione continua.',
  },
  pt: {
    subject: (p) => `${p ? `${p}, ainda` : 'Ainda'} procuras alguém para o teu animal?`,
    hi: (p) => (p ? `Olá ${p},` : 'Olá,'),
    intro: (n, city, d) => (n === 1 ? `Tens 1 resposta ao teu pedido${city ? ` em ${city}` : ''}. Está à espera há ${d} dias.` : `Tens ${n} respostas ao teu pedido${city ? ` em ${city}` : ''}. Estão à espera há ${d} dias.`),
    ask: 'Ainda procuras?',
    yes: 'Sim, ainda procuro',
    no: 'Não, já encontrei',
    yesHint: 'Sim: o teu pedido continua online. Responde a pelo menos uma pessoa, nem que seja em duas palavras: está à tua espera.',
    noHint: 'Não: retiramos o teu pedido e ninguém espera em vão.',
    warn: 'Sem resposta tua em 48 horas, o teu pedido deixa de ser proposto. Podes voltar a pô-lo online tocando em «Sim» neste e-mail.',
    sign: 'A equipa HoPetSit',
    pushTitle: 'Ainda procuras?',
    pushBody: (n) => (n === 1 ? '1 resposta à tua espera. Responde para manter o teu pedido online.' : `${n} respostas à tua espera. Responde a uma para manter o teu pedido online.`),
    yesTitle: 'Anotado: o teu pedido continua online',
    yesBody: 'Lembra-te de responder a quem te escreveu: estão à espera.',
    yesCta: 'Ver as minhas respostas',
    noQ: 'Encontraste uma solução?',
    noBody: 'Retiramos o teu pedido: ninguém te escreverá mais por causa dele.',
    noCta: 'Sim, retira o meu pedido',
    noKeep: 'Não, ainda procuro',
    noDone: 'Anotado: o teu pedido foi retirado',
    noDoneBody: 'Obrigado por nos avisares. Podes publicar outro quando quiseres, na app.',
    bad: 'Esta ligação já não é válida.',
    gone: 'Este pedido já não está online.',
    booked: 'O teu pedido já está reservado',
    bookedBody: 'Nada muda: a tua reserva continua.',
  },
  pl: {
    subject: (p) => `${p ? `${p}, czy` : 'Czy'} nadal szukasz kogoś dla swojego zwierzaka?`,
    hi: (p) => (p ? `Cześć ${p},` : 'Cześć,'),
    intro: (n, city, d) => `Odpowiedzi na Twoje ogłoszenie${city ? ` (${city})` : ''}: ${n}. Czekają od ${d} dni.`,
    ask: 'Nadal szukasz?',
    yes: 'Tak, nadal szukam',
    no: 'Nie, już znalazłem(-am)',
    yesHint: 'Tak: ogłoszenie zostaje online. Odpowiedz choć jednej osobie, nawet krótko: czeka na Ciebie.',
    noHint: 'Nie: usuwamy ogłoszenie i nikt nie czeka na próżno.',
    warn: 'Bez Twojej odpowiedzi w ciągu 48 godzin ogłoszenie przestanie być wyświetlane. Przywrócisz je, dotykając „Tak” w tej wiadomości.',
    sign: 'Zespół HoPetSit',
    pushTitle: 'Nadal szukasz?',
    pushBody: (n) => `Czekające odpowiedzi: ${n}. Odpowiedz, aby ogłoszenie zostało online.`,
    yesTitle: 'Zapisane: ogłoszenie zostaje online',
    yesBody: 'Pamiętaj, aby odpowiedzieć osobom, które do Ciebie napisały: czekają.',
    yesCta: 'Zobacz odpowiedzi',
    noQ: 'Masz już rozwiązanie?',
    noBody: 'Usuwamy ogłoszenie: nikt więcej nie napisze w jego sprawie.',
    noCta: 'Tak, usuń moje ogłoszenie',
    noKeep: 'Nie, nadal szukam',
    noDone: 'Zapisane: ogłoszenie zostało usunięte',
    noDoneBody: 'Dziękujemy za informację. Nowe możesz opublikować w aplikacji, kiedy chcesz.',
    bad: 'Ten link nie jest już ważny.',
    gone: 'To ogłoszenie nie jest już online.',
    booked: 'Twoje ogłoszenie jest już zarezerwowane',
    bookedBody: 'Nic się nie zmienia: rezerwacja trwa.',
  },
  ko: {
    subject: (p) => `${p ? `${p}님, ` : ''}아직 반려동물을 돌봐줄 분을 찾고 계신가요?`,
    hi: (p) => (p ? `${p}님, 안녕하세요.` : '안녕하세요.'),
    intro: (n, city, d) => `${city ? `${city} ` : ''}요청에 답변 ${n}개가 ${d}일째 기다리고 있어요.`,
    ask: '아직 찾고 계신가요?',
    yes: '네, 아직 찾고 있어요',
    no: '아니요, 이미 구했어요',
    yesHint: '네: 요청이 계속 게시돼요. 짧게라도 한 분에게는 답해 주세요. 기다리고 있어요.',
    noHint: '아니요: 요청을 내리고, 아무도 헛되이 기다리지 않게 해요.',
    warn: '48시간 안에 답이 없으면 요청이 더 이상 표시되지 않아요. 이 메일의 "네"를 누르면 다시 게시할 수 있어요.',
    sign: 'HoPetSit 팀',
    pushTitle: '아직 찾고 계신가요?',
    pushBody: (n) => `답변 ${n}개가 기다리고 있어요. 답해서 요청을 계속 게시하세요.`,
    yesTitle: '확인했어요: 요청이 계속 게시돼요',
    yesBody: '메시지를 보낸 분들에게 답해 주세요. 기다리고 있어요.',
    yesCta: '답변 보기',
    noQ: '이미 해결하셨나요?',
    noBody: '요청을 내려요. 더 이상 이 요청으로 연락이 오지 않아요.',
    noCta: '네, 요청을 내려 주세요',
    noKeep: '아니요, 아직 찾고 있어요',
    noDone: '확인했어요: 요청을 내렸어요',
    noDoneBody: '알려 주셔서 고마워요. 언제든 앱에서 새 요청을 올릴 수 있어요.',
    bad: '이 링크는 더 이상 유효하지 않아요.',
    gone: '이 요청은 더 이상 게시되어 있지 않아요.',
    booked: '요청이 이미 예약되었어요',
    bookedBody: '달라지는 것은 없어요. 예약은 그대로 진행돼요.',
  },
  ja: {
    subject: (p) => `${p ? `${p}さん、` : ''}ペットのお世話をしてくれる人をまだお探しですか？`,
    hi: (p) => (p ? `${p}さん、こんにちは。` : 'こんにちは。'),
    intro: (n, city, d) => `${city ? `${city}の` : ''}依頼に${n}件の返信が届いています。${d}日間お待ちしています。`,
    ask: 'まだお探しですか？',
    yes: 'はい、まだ探しています',
    no: 'いいえ、見つかりました',
    yesHint: 'はい：依頼は掲載されたままです。ひとことでも、少なくとも1人に返信してください。お待ちしています。',
    noHint: 'いいえ：依頼を取り下げ、誰も無駄に待たないようにします。',
    warn: '48時間以内にお返事がない場合、依頼は表示されなくなります。このメールの「はい」をタップすれば再掲載できます。',
    sign: 'HoPetSitチーム',
    pushTitle: 'まだお探しですか？',
    pushBody: (n) => `${n}件の返信が待っています。返信して依頼を掲載したままにしましょう。`,
    yesTitle: '承りました：依頼は掲載されたままです',
    yesBody: 'メッセージをくれた方への返信をお忘れなく。お待ちしています。',
    yesCta: '返信を見る',
    noQ: '解決しましたか？',
    noBody: '依頼を取り下げます。この依頼についての連絡はもう届きません。',
    noCta: 'はい、依頼を取り下げる',
    noKeep: 'いいえ、まだ探しています',
    noDone: '承りました：依頼を取り下げました',
    noDoneBody: 'お知らせいただきありがとうございます。新しい依頼はいつでもアプリから掲載できます。',
    bad: 'このリンクは無効です。',
    gone: 'この依頼はもう掲載されていません。',
    booked: '依頼はすでに予約済みです',
    bookedBody: '変更はありません。予約はそのまま続きます。',
  },
};

// 28/12/2026 (BOB, ordre de Daniel « Oui, ajoute-la ») — « TU AS TROUVÉ COMMENT ? »
// 19 demandes avec candidats, 0 choix, et aucune donnée sur où partent ces gardes. Après « Non, j'ai trouvé » (la
// demande est déjà retirée), la page pose UNE question, en un geste, sans obligation. « Avec quelqu'un trouvé sur
// HoPetSit » sans réservation = une garde conclue en dehors : c'est le chiffre à surveiller. Les réponses sont gardées
// dans models/StillLookingNo2712 (la demande, elle, est effacée 48 h après). Coupe-circuit : STILL_LOOKING_WHY_2812=off.
const W = {
  fr: { q: 'Une dernière chose : tu as trouvé comment ?', relative: 'Un proche s\'en occupe', other_site: 'Sur un autre site ou une autre app', hopetsit: 'Avec quelqu\'un trouvé sur HoPetSit', no_need: 'Je n\'en ai plus besoin', thanks: 'Merci pour ta réponse ! Tu peux publier une nouvelle demande quand tu veux, dans l\'app.' },
  en: { q: 'One last thing: how did you find a solution?', relative: 'A friend or relative is helping', other_site: 'On another site or app', hopetsit: 'With someone I found on HoPetSit', no_need: 'I don\'t need it anymore', thanks: 'Thanks for your answer! You can post a new request anytime, in the app.' },
  es: { q: 'Una última cosa: ¿cómo lo has resuelto?', relative: 'Un familiar o un amigo se encarga', other_site: 'En otra web o en otra app', hopetsit: 'Con alguien que encontré en HoPetSit', no_need: 'Ya no lo necesito', thanks: '¡Gracias por tu respuesta! Puedes publicar una nueva solicitud cuando quieras, en la app.' },
  de: { q: 'Noch eine Sache: Wie hast du eine Lösung gefunden?', relative: 'Familie oder Freunde kümmern sich darum', other_site: 'Über eine andere Website oder App', hopetsit: 'Mit jemandem, den ich auf HoPetSit gefunden habe', no_need: 'Ich brauche es nicht mehr', thanks: 'Danke für deine Antwort! Du kannst jederzeit eine neue Anfrage in der App veröffentlichen.' },
  it: { q: 'Un\'ultima cosa: come hai risolto?', relative: 'Se ne occupa un parente o un amico', other_site: 'Su un altro sito o un\'altra app', hopetsit: 'Con qualcuno trovato su HoPetSit', no_need: 'Non mi serve più', thanks: 'Grazie per la risposta! Puoi pubblicare una nuova richiesta quando vuoi, nell\'app.' },
  pt: { q: 'Uma última coisa: como resolveste?', relative: 'Um familiar ou um amigo trata disso', other_site: 'Noutro site ou noutra app', hopetsit: 'Com alguém que encontrei na HoPetSit', no_need: 'Já não preciso', thanks: 'Obrigado pela tua resposta! Podes publicar um novo pedido quando quiseres, na app.' },
  pl: { q: 'Jeszcze jedno: jak udało Ci się to rozwiązać?', relative: 'Zajmie się tym ktoś bliski', other_site: 'Na innej stronie lub w innej aplikacji', hopetsit: 'Z kimś znalezionym w HoPetSit', no_need: 'Już nie potrzebuję', thanks: 'Dziękujemy za odpowiedź! Nowe ogłoszenie możesz opublikować w aplikacji, kiedy chcesz.' },
  ko: { q: '마지막으로 하나만요: 어떻게 해결하셨어요?', relative: '가족이나 지인이 돌봐 줘요', other_site: '다른 사이트나 앱에서 찾았어요', hopetsit: 'HoPetSit에서 찾은 분께 맡겨요', no_need: '이제 필요 없어요', thanks: '답해 주셔서 고마워요! 언제든 앱에서 새 요청을 올릴 수 있어요.' },
  ja: { q: '最後にひとつだけ：どのように解決しましたか？', relative: '家族や友人にお願いしました', other_site: '別のサイトやアプリで見つけました', hopetsit: 'HoPetSitで見つけた方にお願いしました', no_need: 'もう必要なくなりました', thanks: 'ご回答ありがとうございます。新しい依頼はいつでもアプリから掲載できます。' },
};
const WHYS = ['relative', 'other_site', 'hopetsit', 'no_need'];
const whyEnabled = (env = process.env) => enabled(env) && String(env.STILL_LOOKING_WHY_2812 || '').trim().toLowerCase() !== 'off';

const langOf = (...raws) => {
  for (const raw of raws) {
    const l = String(raw || '').trim().toLowerCase().slice(0, 2);
    if (LANGS.includes(l)) return l;
  }
  return 'en';
};
const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const apiBase = () => process.env.PUBLIC_API_URL || 'https://hopetsit-backend.onrender.com/api/v1';

/** Jeton du lien : HMAC(demande, propriétaire). Aucun secret dans l'URL, aucune connexion nécessaire. */
function token(postId, ownerId) {
  if (!process.env.JWT_SECRET) return ''; // sans secret : aucun lien valable (jamais de secret de repli)
  return crypto.createHmac('sha256', process.env.JWT_SECRET).update(`still2712:${postId}:${ownerId}`).digest('hex').slice(0, 32);
}
function answerUrl(postId, ownerId, a) {
  return `${apiBase()}${PAGE_PATH}?p=${postId}&o=${ownerId}&a=${a}&t=${token(postId, ownerId)}`;
}
/** Jamais la nuit. États-Unis et Canada : l'heure de New York sert pour tout le pays, donc 12 h – 21 h là-bas
 *  (= 9 h – 18 h à San Francisco, où tourne la pub). Ailleurs : 9 h – 20 h, heure du pays. Pur. */
function quietOk(now, country) {
  const { isDaytime, localHour } = require('./adLeadConfirmReminder3110');
  const c = String(country || '').toUpperCase();
  if (c === 'US' || c === 'CA') { const h = localHour(now, c); return h >= 12 && h < 21; }
  return isDaytime(now, c);
}

/** Objet, texte et HTML de la question. Pur (hors gabarit commun). */
function buildMail({ lang, firstName, n, city, days, yesUrl, noUrl }) {
  const t = T[langOf(lang)];
  const p = String(firstName || '').trim().split(/\s+/)[0] || '';
  const intro = t.intro(n, String(city || '').trim(), days);
  const text = `${t.hi(p)}\n\n${intro}\n\n${t.ask}\n\n${t.yes} : ${yesUrl}\n${t.no} : ${noUrl}\n\n${t.yesHint}\n${t.noHint}\n\n${t.warn}\n\n${t.sign}`;
  const btn = (href, label, solid) => `<a href="${esc(href)}" style="display:inline-block;margin:6px 6px;${solid ? 'background:#C92A12;color:#fff;border:2px solid #C92A12' : 'background:#fff;color:#C92A12;border:2px solid #C92A12'};text-decoration:none;font-weight:800;font-size:16px;padding:14px 24px;border-radius:999px">${esc(label)}</a>`;
  const inner = `<p style="margin:0 0 14px">${esc(t.hi(p))}</p>`
    + `<p style="margin:0 0 14px">${esc(intro)}</p>`
    + `<p style="margin:0 0 6px;font-weight:800;font-size:18px;text-align:center">${esc(t.ask)}</p>`
    + `<p style="text-align:center;margin:8px 0 18px">${btn(yesUrl, t.yes, true)}${btn(noUrl, t.no, false)}</p>`
    + `<p style="margin:0 0 6px">${esc(t.yesHint)}</p><p style="margin:0 0 14px">${esc(t.noHint)}</p>`
    + `<p style="margin:0 0 14px;color:#6E4F48;font-size:14px">${esc(t.warn)}</p>`
    + `<p style="margin:0">${esc(t.sign)}</p>`;
  let html = '';
  try {
    const { buildNotificationEmailHtml } = require('./emailService');
    html = typeof buildNotificationEmailHtml === 'function' ? buildNotificationEmailHtml(inner, { locale: langOf(lang), preheader: intro }) : '';
  } catch (_) { html = ''; }
  if (!html) html = `<!doctype html><html lang="${langOf(lang)}"><body style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;color:#231715;font-size:16px;line-height:1.55">${inner}</body></html>`;
  return { subject: t.subject(p), text, html };
}

const plainEmail = (stored) => {
  let e = stored;
  try { e = require('../utils/encryption').decrypt(stored) || stored; } catch (_) { e = stored; }
  return typeof e === 'string' ? e.trim().toLowerCase() : '';
};

/**
 * Où en est une demande ? Pur. `apps` = ses candidatures non archivées ; `ownerAnswerAt` = dernière vraie réponse du
 * propriétaire à l'un de ses candidats (message), ou null.
 * Renvoie { state, since?, waiting } avec state ∈
 *   'clear'   : rien à faire (pas de candidat en attente, ou le propriétaire a répondu) — efface question / masque ;
 *   'wait'    : silence, mais pas encore l'heure ;
 *   'ask'     : poser la question ;
 *   'asked'   : question posée, délai de 48 h en cours ;
 *   'mask'    : question restée sans réponse → masquer ;
 *   'masked'  : déjà masquée.
 */
function decide(post, apps, ownerAnswerAt, now = new Date()) {
  const ms = (v) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.getTime() : 0; };
  const list = Array.isArray(apps) ? apps : [];
  if (list.some((a) => a.status === 'accepted')) return { state: 'clear', why: 'accepted', waiting: 0 };
  const pending = list.filter((a) => a.status === 'pending');
  // Vraie réponse = un message à un candidat, ou un refus décidé par le propriétaire.
  const answered = Math.max(ms(ownerAnswerAt), ...list.filter((a) => a.status === 'rejected').map((a) => ms(a.updatedAt)), 0);
  const unanswered = pending.filter((a) => ms(a.createdAt) > answered);
  if (!unanswered.length) return { state: 'clear', why: pending.length ? 'answered' : 'no_pending', waiting: 0 };
  const since = Math.min(...unanswered.map((a) => ms(a.createdAt)));
  const out = { since: new Date(since), waiting: unanswered.length };
  if (post.silentMasked2712At) return { state: 'masked', ...out };
  const asked = ms(post.silentAsked2712At);
  if (asked) return { state: now.getTime() - asked >= MASK_AFTER_MS ? 'mask' : 'asked', ...out };
  const yesAt = STILL_YES.includes(post.silentAnswer2712) ? ms(post.silentAnswer2712At) : 0;
  const due = yesAt && yesAt > since ? yesAt + REASK_AFTER_YES_MS : since + ASK_AFTER_MS;
  return { state: now.getTime() >= due ? 'ask' : 'wait', ...out };
}

/** Dernier message écrit par le propriétaire à l'un des candidats de la demande (Date ou null). */
async function lastOwnerMessageAt(ownerId, apps) {
  const sitters = apps.map((a) => a.sitterId).filter(Boolean);
  const walkers = apps.map((a) => a.walkerId).filter(Boolean);
  if (!sitters.length && !walkers.length) return null;
  const Conversation = require('../models/Conversation');
  const Message = require('../models/Message');
  const convs = await Conversation.find({ ownerId, $or: [{ sitterId: { $in: sitters } }, { walkerId: { $in: walkers } }] }).select('_id').lean();
  if (!convs.length) return null;
  const last = await Message.findOne({ conversationId: { $in: convs.map((c) => c._id) }, senderRole: 'owner', deletedAt: null })
    .sort({ createdAt: -1 }).select('createdAt').lean();
  return last ? last.createdAt : null;
}

/**
 * 01/01/2027 — dernière VRAIE ouverture de la page des candidats de cette demande par son propriétaire, APRÈS la
 * question (Date ou null). « Vraie » = origine site ou app décidée par le serveur (utils/ownerReturn2610.isRealOrigin) :
 * un script, un banc sans tête ou une ouverture d'avant la question ne comptent jamais. Lecture seule.
 */
async function viewedSinceAsked(post) {
  const asked = post && post.silentAsked2712At ? new Date(post.silentAsked2712At) : null;
  if (!asked || Number.isNaN(asked.getTime()) || !post._id || !post.ownerId) return null;
  const v = await require('../models/CandidatesView2610')
    .findOne({ postId: String(post._id), ownerId: String(post.ownerId), origin: { $in: ['app', 'web'] }, at: { $gt: asked } })
    .sort({ at: -1 }).select('at').lean();
  const at = v && v.at ? new Date(v.at) : null;
  return at && !Number.isNaN(at.getTime()) ? at : null;
}

/** Cloche + téléphone (jamais d'e-mail ici). Best-effort. */
async function notifyOwner({ owner, post, n, lang }) {
  const out = { bell: false, push: '' };
  try {
    const t = T[langOf(lang)];
    const title = t.pushTitle; const body = t.pushBody(n);
    const data = { postId: String(post._id), waiting: n };
    let created = null;
    try {
      created = await require('../models/Notification').create({
        recipientRole: 'owner', recipientId: owner._id, actorRole: 'system', actorId: null, type: TYPE, title, body, data,
      });
      out.bell = true;
    } catch (e) { logger.warn(`[stillLooking2712] cloche non créée : ${e && e.message ? e.message : e}`); }
    try {
      const payload = { type: TYPE, title, body, data, recipientRole: 'owner', recipientId: String(owner._id), actorRole: 'system', actorId: null };
      if (created) { payload.id = String(created._id); payload._id = payload.id; payload.notificationId = payload.id; payload.createdAt = new Date(created.createdAt || Date.now()).toISOString(); payload.readAt = null; }
      require('../sockets/emitter').emitToUser('owner', owner._id, 'notification.new', payload);
    } catch (_) { /* best-effort */ }
    const sender = require('./notificationSender');
    const prefs = await sender.resolveNotificationPrefsAcrossRoles(owner, owner._id);
    if (prefs && prefs.categories && prefs.categories.bookings === false) out.push = 'category_off';
    else {
      out.push = await sender.pushAndTrace663({
        user: owner, userId: owner._id, role: 'owner', type: TYPE, title, body, data, route: '/posts',
        sound: prefs && prefs.sound, locale: langOf(lang), notificationId: created && created._id ? String(created._id) : '',
      });
    }
  } catch (e) { logger.warn(`[stillLooking2712] notification : ${e && e.message ? e.message : e}`); }
  return out;
}

/**
 * Un passage : pose les questions dues, masque les demandes restées sans réponse, efface question et masque quand le
 * propriétaire a répondu. `dryRun` : ne change rien, ne prévient personne, compte seulement.
 */
async function runOnce(opts = {}) {
  const now = opts.now instanceof Date ? opts.now : new Date();
  const dryRun = opts.dryRun === true;
  const maxAsk = Number.isFinite(opts.maxAsk) ? opts.maxAsk : MAX_ASK_PER_RUN;
  const report = { dryRun, examined: 0, asked: 0, wouldAsk: 0, masked: 0, wouldMask: 0, cleared: 0, viewed: 0, wouldView: 0, skipped: {} };
  const skip = (why) => { report.skipped[why] = (report.skipped[why] || 0) + 1; };
  if (!enabled() || !process.env.JWT_SECRET) return { ...report, off: true };
  const Post = require('../models/Post');
  const Owner = require('../models/Owner');
  const Application = require('../models/Application');
  const { isDateOpen } = require('../utils/openRequest1111');
  const { isInternalEmail } = require('../utils/userCounts');
  const posts = await Post.find({ postType: 'request', status: { $ne: 'closed' }, hidden: { $ne: true }, 'reservedBy.bookingId': { $in: [null] } })
    .select('ownerId startDate endDate location serviceTypes silentAsked2712At silentMasked2712At silentAnswer2712 silentAnswer2712At').sort({ createdAt: -1 }).limit(1000).lean();
  for (const post of posts) {
    report.examined += 1;
    const flagged = !!(post.silentAsked2712At || post.silentMasked2712At);
    if (!isDateOpen(post, now)) { skip('past'); continue; }
    // eslint-disable-next-line no-await-in-loop
    const apps = await Application.find({ postId: post._id, archivedAt: null }).select('sitterId walkerId status createdAt updatedAt').lean();
    if (!apps.length && !flagged) { skip('no_candidate'); continue; }
    // eslint-disable-next-line no-await-in-loop
    const answerAt = apps.length ? await lastOwnerMessageAt(post.ownerId, apps) : null;
    const d = decide(post, apps, answerAt, now);
    if (d.state === 'clear') {
      if (flagged) {
        report.cleared += 1;
        if (!dryRun) {
          // eslint-disable-next-line no-await-in-loop
          // « replied » seulement pour une vraie réponse ; candidats partis ou choisi : la raison est notée telle quelle.
          await Post.updateOne({ _id: post._id }, { $set: { silentAsked2712At: null, silentMasked2712At: null, silentAnswer2712: d.why === 'answered' ? 'replied' : (d.why || 'cleared'), silentAnswer2712At: now } });
        }
      }
      continue;
    }
    // 01/01/2027 — revenir regarder ses candidats après la question vaut « Oui » (en-tête, point 3). Avant le masquage.
    if ((d.state === 'asked' || d.state === 'mask' || d.state === 'masked') && viewEnabled()) {
      // eslint-disable-next-line no-await-in-loop
      const viewAt = await viewedSinceAsked(post);
      if (viewAt) {
        if (dryRun) { report.wouldView += 1; continue; }
        // Seulement si la question est toujours celle-là et la demande toujours ouverte : un « Oui » ou un « Non » arrivés
        // entre la lecture et l'écriture priment (rien n'est écrasé). Un message à un candidat arrivé dans ce court
        // intervalle est noté « viewed » au lieu de « replied » : même effet pour la personne (en ligne, plus de question).
        // eslint-disable-next-line no-await-in-loop
        const r = await Post.updateOne(
          { _id: post._id, status: { $ne: 'closed' }, silentAsked2712At: post.silentAsked2712At },
          { $set: { silentAnswer2712: 'viewed', silentAnswer2712At: viewAt, silentAsked2712At: null, silentMasked2712At: null } },
        );
        if (r && (r.modifiedCount || r.nModified)) {
          report.viewed += 1;
          logger.info(`[stillLooking2712] demande ${post._id} : candidats regardés après la question, compte comme « oui »${post.silentMasked2712At ? ' (remise en ligne)' : ''}`);
        } else skip('raced');
        continue;
      }
    }
    if (d.state === 'wait' || d.state === 'asked' || d.state === 'masked') { skip(d.state); continue; }
    if (d.state === 'mask') {
      if (dryRun) { report.wouldMask += 1; continue; }
      // eslint-disable-next-line no-await-in-loop
      const r = await Post.updateOne({ _id: post._id, silentMasked2712At: null, silentAsked2712At: post.silentAsked2712At }, { $set: { silentMasked2712At: now } });
      if (r && (r.modifiedCount || r.nModified)) { report.masked += 1; logger.info(`[stillLooking2712] demande ${post._id} retirée des listes (question sans réponse depuis 48 h)`); }
      continue;
    }
    // d.state === 'ask'
    // eslint-disable-next-line no-await-in-loop
    const owner = await Owner.findById(post.ownerId);
    if (!owner) { skip('no_owner'); continue; }
    const email = plainEmail(owner.email);
    if (owner.isStaff === true || isInternalEmail(email) || ['suspended', 'banned'].includes(owner.status)) { skip('internal'); continue; }
    if (!quietOk(now, owner.country)) { skip('night'); continue; }
    if (report.asked + report.wouldAsk >= maxAsk) { skip('cap'); continue; }
    if (dryRun) { report.wouldAsk += 1; continue; }
    // Question réclamée dans la base AVANT l'envoi : jamais deux fois, même à deux passages simultanés.
    // eslint-disable-next-line no-await-in-loop
    const claim = await Post.updateOne({ _id: post._id, silentAsked2712At: null, silentMasked2712At: null }, { $set: { silentAsked2712At: now } });
    if (!claim || !(claim.modifiedCount || claim.nModified)) { skip('raced'); continue; }
    let lang = langOf(owner.appLocale, owner.language);
    try {
      // eslint-disable-next-line no-await-in-loop
      const across = await require('./notificationSender').resolveAppLocaleAcrossRoles(owner, owner._id);
      if (across) lang = langOf(across, lang);
    } catch (_) { /* langue du compte */ }
    const days = Math.max(3, Math.floor((now.getTime() - d.since.getTime()) / DAY));
    if (email && owner.marketingOptOut !== true) {
      try {
        const mail = buildMail({
          lang, firstName: owner.firstName || owner.name, n: d.waiting, city: post.location && post.location.city, days,
          yesUrl: answerUrl(String(post._id), String(owner._id), 'yes'), noUrl: answerUrl(String(post._id), String(owner._id), 'no'),
        });
        // eslint-disable-next-line no-await-in-loop
        await require('./emailService').sendEmail(email, mail.subject, mail.text, mail.html);
      } catch (e) { logger.warn(`[stillLooking2712] e-mail non envoyé (${post._id}) : ${e && e.message ? e.message : e}`); }
    }
    // eslint-disable-next-line no-await-in-loop
    await notifyOwner({ owner, post, n: d.waiting, lang });
    report.asked += 1;
    logger.info(`[stillLooking2712] question posée pour la demande ${post._id} (${d.waiting} candidature(s) sans réponse depuis ${days} j, ${lang})`);
  }
  if (report.asked || report.masked || report.cleared || report.viewed || report.wouldAsk || report.wouldMask || report.wouldView) logger.info(`[stillLooking2712] ${JSON.stringify(report)}`);
  return report;
}

// ── 01/01/2027 (ZOE, build 676) — « Non » et « Choisir » au même instant ───────────────────────────────────────────────
// Une demande close est effacée 48 h après, avec ses candidatures : close par « Non », elle ne doit JAMAIS porter une
// réservation. Le choix d'un candidat contrôle la demande, puis écrit « accepted », puis `reservedBy` : un « Non » peut
// tomber entre deux. On ferme donc sous condition, on revérifie juste après, puis encore trois fois (le choix a pu passer
// son contrôle AVANT la fermeture et n'écrire qu'APRÈS), et à chaque passage du planificateur.
const FOUND = 'owner_found_2712';
const RECHECK_MS = [1000, 5000, 30000];
async function isBooked(post, postId) {
  return !!(post && post.reservedBy && post.reservedBy.bookingId)
    || !!(await require('../models/Application').exists({ postId, status: 'accepted', archivedAt: null }));
}
/** Rouvre la demande SEULEMENT si elle est encore close par ce « Non » (même instant) et réservée. Vrai si rouverte. */
async function reopenIfBooked(postId, closedAt, status = 'open') {
  const Post = require('../models/Post');
  const mine = { _id: postId, status: 'closed', closedReason: FOUND, closedAt };
  const post = await Post.findOne(mine).select('reservedBy').lean();
  if (!post || !(await isBooked(post, postId))) return false;
  const r = await Post.updateOne(mine, { $set: { status, closedAt: null, closedReason: '', silentAnswer2712: 'booked', silentAsked2712At: null, silentMasked2712At: null } });
  if (!r.modifiedCount) return false;
  await require('../models/StillLookingNo2712').deleteOne({ postId });
  logger.info(`[stillLooking2712] demande ${postId} rouverte : un candidat était choisi au même instant que le « non »`);
  return true;
}
function recheckLater(postId, closedAt, status) {
  const { connection } = require('mongoose');
  for (const ms of RECHECK_MS) {
    setTimeout(() => {
      if (connection.readyState !== 1) return;
      reopenIfBooked(postId, closedAt, status).catch((e) => logger.warn(`[stillLooking2712] revérification : ${e && e.message}`));
    }, ms).unref();
  }
}
/** Passage du planificateur : aucune demande close par « Non » ne reste close si elle est réservée. */
async function repairClosedBooked() {
  const list = await require('../models/Post').find({ postType: 'request', status: 'closed', closedReason: FOUND }).select('closedAt').limit(1000).lean();
  let n = 0;
  // eslint-disable-next-line no-await-in-loop
  for (const p of list) if (await reopenIfBooked(p._id, p.closedAt)) n += 1;
  return n;
}

/** Réponse du propriétaire par le lien : 'yes' (reste / revient en ligne) ou 'no' (demande close, sauf si elle est réservée). */
async function applyAnswer(postId, ownerId, answer, now = new Date()) {
  const Post = require('../models/Post');
  const post = await Post.findOne({ _id: postId, ownerId }).select('status hidden silentMasked2712At reservedBy').lean();
  if (!post) return { ok: false, why: 'gone' };
  if (post.status === 'closed') return { ok: answer === 'no', why: 'closed' };
  // ZOE 27/12 — demande RÉSERVÉE, ou candidat déjà choisi : « Non, j'ai trouvé » est vrai pour la personne, mais on ne
  // ferme RIEN (une demande close est effacée 48 h après, avec sa candidature acceptée). On note, on retire la question.
  const saveBooked = async () => {
    await Post.updateOne({ _id: postId }, { $set: { silentAnswer2712: 'booked', silentAnswer2712At: now, silentAsked2712At: null, silentMasked2712At: null } });
    return { ok: true, why: 'booked' };
  };
  if (await isBooked(post, postId)) return saveBooked();
  if (answer === 'yes') {
    await Post.updateOne({ _id: postId }, { $set: { silentAnswer2712: 'yes', silentAnswer2712At: now, silentAsked2712At: null, silentMasked2712At: null } });
    logger.info(`[stillLooking2712] « oui » pour la demande ${postId}${post.silentMasked2712At ? ' (remise en ligne)' : ''}`);
    return { ok: true };
  }
  // 676 — fermée seulement si elle est encore ouverte et sans réservation, dans la même écriture (voir plus haut).
  const shut = await Post.updateOne(
    { _id: postId, ownerId, status: { $ne: 'closed' }, 'reservedBy.bookingId': { $in: [null] } },
    { $set: { silentAnswer2712: 'no', silentAnswer2712At: now, status: 'closed', closedAt: now, closedReason: FOUND } },
  );
  if (!shut.modifiedCount) {
    const cur = await Post.findOne({ _id: postId, ownerId }).select('status reservedBy').lean();
    if (!cur) return { ok: false, why: 'gone' };
    return cur.status === 'closed' ? { ok: true, why: 'closed' } : saveBooked();
  }
  if (await reopenIfBooked(postId, now, post.status || 'open')) return { ok: true, why: 'booked' };
  recheckLater(postId, now, post.status || 'open');
  logger.info(`[stillLooking2712] « non, j'ai trouvé » : demande ${postId} close`);
  // 28/12 — trace durable du « Non » (sans donnée personnelle) : la demande est effacée 48 h après. Jamais bloquant.
  try { await require('../models/StillLookingNo2712').updateOne({ postId }, { $setOnInsert: { postId, why: '', at: now, whyAt: null } }, { upsert: true }); } catch (e) { logger.warn(`[stillLooking2712] trace du « non » : ${e && e.message}`); }
  return { ok: true };
}

/** La question « Tu as trouvé comment ? » reste-t-elle à poser pour cette demande ? (un « Non » confirmé, sans raison) */
async function whyPending(postId) {
  if (!whyEnabled()) return false;
  try { return !!(await require('../models/StillLookingNo2712').exists({ postId, why: '' })); } catch (_) { return false; }
}
/** Enregistre la raison. Seulement pour une demande dont le « Non » a été confirmé par le lien signé. */
async function applyWhy(postId, why, now = new Date()) {
  if (!whyEnabled() || !WHYS.includes(why)) return { ok: false };
  const r = await require('../models/StillLookingNo2712').updateOne({ postId }, { $set: { why, whyAt: now } });
  const ok = !!(r && r.matchedCount);
  if (ok) logger.info(`[stillLooking2712] « tu as trouvé comment ? » : ${why} (demande ${postId})`);
  return { ok };
}

// ── page de réponse (publique, lien signé) ───────────────────────────────────────────────────────────────────
function page({ lang, title, body, extra = '' }) {
  return `<!doctype html><html lang="${langOf(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>HoPetSit</title></head>
<body style="margin:0;background:#FFF5EB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,Helvetica,sans-serif;color:#210702">
<div style="max-width:480px;margin:40px auto;padding:28px 22px;background:#FFFFFF;border-radius:24px;text-align:center;box-shadow:0 0 0 2px #E53715">
<p style="margin:0 0 12px;font-size:20px;font-weight:800;color:#C92A12">🐾 HoPetSit</p>
<h1 style="margin:0 0 10px;font-size:24px;line-height:1.25">${esc(title)}</h1>
<p style="margin:0 0 18px;font-size:16px;line-height:1.5;color:#6A3825">${esc(body)}</p>
${extra}
</div></body></html>`;
}
const bigLink = (href, label, solid = true) => `<p style="margin:10px 0"><a href="${esc(href)}" style="display:block;${solid ? 'background:#C92A12;color:#fff' : 'background:#fff;color:#C92A12'};border:2px solid #C92A12;text-decoration:none;font-weight:800;font-size:17px;padding:15px 22px;border-radius:999px">${esc(label)}</a></p>`;

const router = express.Router();
const pageHeaders = (res) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  // « same-origin » et PAS « no-referrer » (piège du 10/11, retrouvé par ZOE le 27/12) : avec « no-referrer » le
  // navigateur envoie « Origin: null » sur le formulaire et le filtre d'origine d'app.js répond 500.
  res.set('Referrer-Policy', 'same-origin');
};
const send = (res, status, opts) => { pageHeaders(res); return res.status(status).type('html').send(page(opts)); };
async function readLink(req) {
  const q = { ...(req.query || {}), ...(req.body || {}) };
  const p = String(q.p || ''); const o = String(q.o || ''); const a = String(q.a || ''); const t = String(q.t || '');
  const ok = /^[a-f0-9]{24}$/i.test(p) && /^[a-f0-9]{24}$/i.test(o) && ['yes', 'no'].includes(a) && !!t && t === token(p, o);
  let lang = 'en';
  if (ok) {
    try {
      const owner = await require('../models/Owner').findById(o).select('appLocale language').lean();
      lang = langOf(owner && owner.appLocale, owner && owner.language);
    } catch (_) { lang = 'en'; }
  } else {
    lang = langOf(String(req.headers['accept-language'] || '').slice(0, 2));
  }
  return { ok, p, o, a, lang };
}
async function repliesLink(ownerId) {
  const { BASE_URL } = require('../utils/emailLinkBuilder');
  try { return await require('./notificationSender').leadOwnerEmailLink('owner', String(ownerId), `${BASE_URL}/posts`, BASE_URL); } catch (_) { return `${BASE_URL}/posts`; }
}
/** Bouton qui ENVOIE la réponse (formulaire POST vers ce même serveur). */
const formButton = (l, answer, label) => `<form method="post" action="${esc(`${apiBase()}${PAGE_PATH}`)}" style="margin:10px 0">
<input type="hidden" name="p" value="${esc(l.p)}"><input type="hidden" name="o" value="${esc(l.o)}"><input type="hidden" name="a" value="${answer}"><input type="hidden" name="t" value="${esc(token(l.p, l.o))}">
<button type="submit" style="display:block;width:100%;background:#C92A12;color:#fff;border:2px solid #C92A12;font-weight:800;font-size:17px;padding:15px 22px;border-radius:999px;cursor:pointer">${esc(label)}</button></form>`;
/** « Tu as trouvé comment ? » : 4 boutons, un geste, sans obligation (chacun renvoie un formulaire à ce serveur). */
const whyBlock = (l) => {
  const w = W[l.lang] || W.en;
  const one = (why) => `<form method="post" action="${esc(`${apiBase()}${PAGE_PATH}`)}" style="margin:8px 0">
<input type="hidden" name="p" value="${esc(l.p)}"><input type="hidden" name="o" value="${esc(l.o)}"><input type="hidden" name="a" value="no"><input type="hidden" name="t" value="${esc(token(l.p, l.o))}"><input type="hidden" name="w" value="${why}">
<button type="submit" style="display:block;width:100%;background:#FFF5EB;color:#C92A12;border:2px solid #C92A12;font-weight:800;font-size:16px;line-height:1.3;padding:13px 16px;border-radius:999px;cursor:pointer">${esc(w[why])}</button></form>`;
  return `<p style="margin:22px 0 10px;font-size:18px;line-height:1.35;font-weight:800;color:#210702">${esc(w.q)}</p>${WHYS.map(one).join('')}`;
};
/** Page rendue après une réponse appliquée. */
async function donePage(res, l, r) {
  const t = T[l.lang];
  if (!r.ok) return send(res, 410, { lang: l.lang, title: 'HoPetSit', body: t.gone });
  if (r.why === 'booked') return send(res, 200, { lang: l.lang, title: t.booked, body: t.bookedBody });
  if (l.a === 'yes') return send(res, 200, { lang: l.lang, title: t.yesTitle, body: t.yesBody, extra: bigLink(await repliesLink(l.o), t.yesCta) });
  return send(res, 200, { lang: l.lang, title: t.noDone, body: t.noDoneBody, extra: (await whyPending(l.p)) ? whyBlock(l) : '' });
}

router.get('/', async (req, res) => {
  try {
    const l = await readLink(req);
    const t = T[l.lang];
    if (!l.ok || !enabled()) return send(res, 400, { lang: l.lang, title: 'HoPetSit', body: t.bad });
    if (l.a === 'yes') {
      // « Oui » est enregistré tout de suite pour une vraie personne (un vrai navigateur, ou l'app). Un robot de
      // messagerie qui ne fait que passer sur le lien (requête HEAD, programme sans navigateur) n'enregistre RIEN :
      // il reçoit la page avec le bouton (ZOE 27/12 — sinon il répondait « oui » à la place de la personne).
      const { classifyOrigin, isRealOrigin } = require('../utils/ownerReturn2610');
      if (req.method !== 'GET' || !isRealOrigin(classifyOrigin(req))) {
        return send(res, 200, { lang: l.lang, title: t.ask, body: t.yesHint, extra: formButton(l, 'yes', t.yes) });
      }
      return donePage(res, l, await applyAnswer(l.p, l.o, 'yes'));
    }
    // « Non » : RIEN n'est fait sur un simple passage du lien — la personne confirme par un bouton.
    const post = await require('../models/Post').findOne({ _id: l.p, ownerId: l.o }).select('status').lean();
    if (!post) return send(res, 410, { lang: l.lang, title: 'HoPetSit', body: t.gone });
    if (post.status === 'closed') return send(res, 200, { lang: l.lang, title: t.noDone, body: t.noDoneBody, extra: (await whyPending(l.p)) ? whyBlock(l) : '' });
    return send(res, 200, { lang: l.lang, title: t.noQ, body: t.noBody, extra: formButton(l, 'no', t.noCta) + bigLink(answerUrl(l.p, l.o, 'yes'), t.noKeep, false) });
  } catch (e) {
    logger.error('[stillLooking2712] page', e);
    return send(res, 500, { lang: 'en', title: 'HoPetSit', body: 'Please try again later.' });
  }
});

router.post('/', express.urlencoded({ extended: false }), async (req, res) => {
  try {
    const l = await readLink(req);
    const t = T[l.lang];
    if (!l.ok || !enabled()) return send(res, 400, { lang: l.lang, title: 'HoPetSit', body: t.bad });
    // 28/12 — « Tu as trouvé comment ? » : la raison n'est notée que pour un « Non » déjà confirmé ; sinon ce
    // formulaire est traité comme le bouton « Non » lui-même (même lien signé), et la question est reposée.
    const why = String((req.body && req.body.w) || '');
    if (l.a === 'no' && WHYS.includes(why) && (await applyWhy(l.p, why)).ok) {
      return send(res, 200, { lang: l.lang, title: t.noDone, body: (W[l.lang] || W.en).thanks });
    }
    return donePage(res, l, await applyAnswer(l.p, l.o, l.a));
  } catch (e) {
    logger.error('[stillLooking2712] réponse', e);
    return send(res, 500, { lang: 'en', title: 'HoPetSit', body: 'Please try again later.' });
  }
});

/** Compteurs pour l'admin (lecture seule) + ce que ferait le prochain passage. */
async function stats() {
  const Post = require('../models/Post');
  const open = { postType: 'request', status: { $ne: 'closed' }, hidden: { $ne: true } };
  const [asked, masked, yes, replied, no, viewed] = await Promise.all([
    Post.countDocuments({ ...open, silentAsked2712At: { $ne: null }, silentMasked2712At: null }),
    Post.countDocuments({ ...open, silentMasked2712At: { $ne: null } }),
    Post.countDocuments({ silentAnswer2712: 'yes' }),
    Post.countDocuments({ silentAnswer2712: 'replied' }),
    Post.countDocuments({ silentAnswer2712: 'no' }),
    Post.countDocuments({ silentAnswer2712: 'viewed' }), // 01/01/2027 — revenus regarder leurs candidats après la question
  ]);
  // 28/12 — « Non » confirmés et leurs raisons, comptés sur la trace durable (les demandes closes sont effacées 48 h après).
  let noWhy = null;
  try {
    const No = require('../models/StillLookingNo2712');
    const rows = await No.aggregate([{ $group: { _id: '$why', n: { $sum: 1 } } }]);
    const by = Object.fromEntries(rows.map((r) => [r._id || 'none', r.n]));
    noWhy = { enabled: whyEnabled(), confirmed: rows.reduce((s, r) => s + r.n, 0), relative: by.relative || 0, other_site: by.other_site || 0, hopetsit: by.hopetsit || 0, no_need: by.no_need || 0, notAnswered: by.none || 0 };
  } catch (_) { noWhy = null; }
  return { enabled: enabled(), viewEnabled: viewEnabled(), waitingAnswer: asked, masked, answers: { yes, replied, no, viewed }, noWhy, next: await runOnce({ dryRun: true }), generatedAt: new Date() };
}

let timer = null;
function startStillLookingScheduler(o = {}) {
  if (timer) return;
  if (!enabled()) { logger.info('[stillLooking2712] désactivé (STILL_LOOKING_2712=off)'); return; }
  const tick = () => repairClosedBooked().catch((e) => logger.warn(`[stillLooking2712] réparation : ${e && e.message}`))
    .then(() => runOnce()).catch((e) => logger.warn(`[stillLooking2712] ${e && e.message}`));
  setTimeout(tick, o.initialDelayMs || 150 * 1000).unref();
  timer = setInterval(tick, o.intervalMs || TICK_MS);
  if (timer.unref) timer.unref();
  logger.info('[stillLooking2712] planificateur démarré (toutes les 30 min : question à 3 jours de silence, masquage 48 h après, jamais la nuit)');
}
function stopStillLookingScheduler() { if (timer) { clearInterval(timer); timer = null; } }

module.exports = {
  TYPE, LANGS, T, ASK_AFTER_MS, MASK_AFTER_MS, REASK_AFTER_YES_MS,
  enabled, viewEnabled, viewedSinceAsked, feedFilter, token, answerUrl, buildMail, decide, runOnce, applyAnswer, repairClosedBooked, stats, router, PAGE_PATH, quietOk,
  W, WHYS, whyEnabled, whyPending, applyWhy,
  startStillLookingScheduler, stopStillLookingScheduler,
};
