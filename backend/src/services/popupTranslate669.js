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
async function translateAll({ title, body, translate = require('../routes/translateRoutes').translateFrom }) {
  const src = { title: String(title || '').trim().slice(0, MAX_TITLE), body: String(body || '').trim().slice(0, MAX_BODY) };
  const out = { title: { fr: src.title }, body: { fr: src.body }, missing: [] };
  await Promise.all(LANGS.filter((l) => l !== 'fr').map(async (l) => {
    const [a, b] = await Promise.all(['title', 'body'].map((k) => (src[k] ? one(src[k], l, translate) : '')));
    if (a === null || b === null || a.length > MAX_TITLE || b.length > MAX_BODY) out.missing.push(l);
    out.title[l] = (a || '').slice(0, MAX_TITLE); out.body[l] = (b || '').slice(0, MAX_BODY);
  }));
  return out;
}
module.exports = { translateAll, chunks };
