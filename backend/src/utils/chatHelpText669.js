'use strict';
/** 669 — bulle « aide demandée ». L'app 669 et le site l'affichent dans la langue du lecteur (metadata.kind) ; les apps plus anciennes lisent ce texte. */
const BODY = {
  fr: '🛟 {name} a demandé l’aide de HoPetSit. L’équipe va répondre ici.',
  en: '🛟 {name} asked HoPetSit for help. The team will reply here.',
  es: '🛟 {name} ha pedido ayuda a HoPetSit. El equipo responderá aquí.',
  de: '🛟 {name} hat HoPetSit um Hilfe gebeten. Das Team antwortet hier.',
  it: '🛟 {name} ha chiesto aiuto a HoPetSit. Il team risponderà qui.',
  pt: '🛟 {name} pediu ajuda à HoPetSit. A equipa vai responder aqui.',
  ko: '🛟 {name}님이 HoPetSit에 도움을 요청했어요. 팀이 여기에서 답변할게요.',
  ja: '🛟 {name}さんがHoPetSitにサポートを依頼しました。チームがここで返信します。',
  pl: '🛟 {name} prosi HoPetSit o pomoc. Zespół odpowie tutaj.',
};
const plain = (v) => { try { return require('./encryption').decrypt(v) || String(v || ''); } catch (_) { return String(v || ''); } };
const langOf = (doc) => {
  const l = require('../services/paymentChatMessages667').langOf(doc, '');
  return BODY[l] ? l : 'en';
};
module.exports = { BODY, plain, langOf };
