'use strict';
/** 669 — traduit un pop-up écrit en français vers les 8 autres langues de l'app. Une langue ratée est signalée, jamais inventée. */
const { LANGS } = require('../models/MapAnnouncement');
const { MAX_TITLE, MAX_BODY } = require('../utils/mapAnnouncements589');

// Le service gratuit refuse plus de 500 octets : on coupe entre les phrases.
function chunks(text) {
  const out = [];
  for (const s of text.split(/(?<=[.!?…])\s+|\n+/)) {
    const last = out[out.length - 1];
    if (last !== undefined && Buffer.byteLength(`${last} ${s}`) <= 450) out[out.length - 1] = `${last} ${s}`;
    else if (s.trim()) out.push(s.trim());
  }
  return out;
}
async function one(text, to, translate) {
  const parts = [];
  for (const c of chunks(text)) {
    // eslint-disable-next-line no-await-in-loop
    const r = await translate(c, 'fr', to);
    if (!r || !r.translation) return null;
    parts.push(r.translation.trim());
  }
  return parts.join(' ');
}
// Le message tout prêt de l'admin (« Qui a mis à jour l'app ») : traductions écrites à la main. L'automatique donnait un titre
// faux en allemand. Un texte changé par l'admin repasse par la traduction automatique, à relire.
const READY = {
  title: {
    fr: 'Nouvelle version disponible', en: 'New version available', es: 'Nueva versión disponible', de: 'Neue Version verfügbar', it: 'Nuova versione disponibile',
    pt: 'Nova versão disponível', ko: '새 버전이 나왔어요', ja: '新しいバージョンがあります', pl: 'Dostępna nowa wersja',
  },
  body: {
    fr: "Mets HoPetSit à jour pour profiter des dernières améliorations. Cela prend moins d'une minute.",
    en: 'Update HoPetSit to enjoy the latest improvements. It takes less than a minute.',
    es: 'Actualiza HoPetSit para disfrutar de las últimas mejoras. Tardas menos de un minuto.',
    de: 'Aktualisiere HoPetSit für die neuesten Verbesserungen. Das dauert weniger als eine Minute.',
    it: 'Aggiorna HoPetSit per avere gli ultimi miglioramenti. Ci vuole meno di un minuto.',
    pt: 'Atualiza o HoPetSit para aproveitares as últimas melhorias. Demora menos de um minuto.',
    ko: '최신 개선 사항을 이용하려면 HoPetSit을 업데이트해 주세요. 1분도 걸리지 않아요.',
    ja: '最新の改善をご利用いただくには、HoPetSitを更新してください。1分もかかりません。',
    pl: 'Zaktualizuj HoPetSit, aby korzystać z najnowszych ulepszeń. Zajmie to mniej niż minutę.',
  },
};

async function translateAll({ title, body, translate = require('../routes/translateRoutes').translateFrom }) {
  const src = { title: String(title || '').trim().slice(0, MAX_TITLE), body: String(body || '').trim().slice(0, MAX_BODY) };
  const out = { title: { fr: src.title }, body: { fr: src.body }, missing: [] };
  await Promise.all(LANGS.filter((l) => l !== 'fr').map(async (l) => {
    const [a, b] = await Promise.all(['title', 'body'].map((k) => (!src[k] ? '' : src[k] === READY[k].fr ? READY[k][l] : one(src[k], l, translate))));
    if (a === null || b === null || a.length > MAX_TITLE || b.length > MAX_BODY) out.missing.push(l);
    out.title[l] = (a || '').slice(0, MAX_TITLE); out.body[l] = (b || '').slice(0, MAX_BODY);
  }));
  return out;
}
module.exports = { translateAll, chunks };
