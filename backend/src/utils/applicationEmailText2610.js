/**
 * 2610 (ZOE, 26/10/2026 — décision de Daniel, proposition A de SAM) — TEXTE de l'e-mail
 * « candidats reçus » au propriétaire, 9 langues (fr en es de it pt ko ja pl).
 *
 *   · objet = la demande : « Hanene peut garder ton chat à Clamart · 18 €/jour » (prix du
 *     moteur unique : tarif unitaire si « dates à prévoir », total sinon) ; plusieurs nouveaux
 *     candidats : « 3 nouveaux candidats pour garder ton chat à Clamart » ;
 *   · 1 à 3 cartes : photo (ou initiale), prénom, rôle, prix, ~km, note et avis ;
 *   · « + N autres candidats » ; ligne « pose tes dates » pour une demande sans dates ;
 *   · bouton « Voir mes candidats ». Jamais « payez en 2 minutes ».
 * Toute valeur venue d'un utilisateur (prénom, ville, URL de photo) est ÉCHAPPÉE ici :
 * `candidatesHtml2610` est le seul champ HTML brut accepté par le notificationSender.
 */
const { enrichPrice620, priceData620, fmtAmount, UNIT_WORDS } = require('./applicationNewText617');

const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'];
const lang2 = (l) => {
  const s = String(l || '').slice(0, 2).toLowerCase();
  return LANGS.includes(s) ? s : 'en';
};

const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Famille de service : garde (sit), visite (visit), balade (walk). */
const serviceFamily = (key) => {
  const k = String(key || '').toLowerCase();
  if (k === 'home_visit' || k.includes('visit')) return 'visit';
  if (k === 'dog_walking' || k.includes('walk')) return 'walk';
  return 'sit';
};

/** Animal : dog | dogs | cat | cats | pet | pets. */
const petKey = (post) => {
  const types = (Array.isArray(post && post.animalTypes) ? post.animalTypes : [])
    .map((t) => String(t || '').toLowerCase().trim()).filter(Boolean);
  const kinds = new Set(types.map((t) => (/(dog|chien|perro|hund|cane|cão|cao|pies)/.test(t) ? 'dog' : /(cat|chat|gato|katze|gatto|kot)/.test(t) ? 'cat' : 'pet')));
  const count = Math.max(Number(post && post.animalCount) || 0, types.length, 1);
  if (kinds.size === 1) {
    const k = [...kinds][0];
    return count > 1 ? `${k}s` : k;
  }
  return count > 1 || kinds.size > 1 ? 'pets' : 'pet';
};

const T = {
  fr: {
    choose: (n) => `Choisir ${n}`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: 'Tarif à venir', rateNote: (n) => `${n} n'a pas encore indiqué son tarif. Tu pourras choisir dès qu'il sera ajouté : on te prévient.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'Le moins cher', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `Écrire à ${n} avant de réserver`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    verb: { sit: 'garder', visit: 'rendre visite à', walk: 'promener' },
    pet: { dog: 'ton chien', dogs: 'tes chiens', cat: 'ton chat', cats: 'tes chats', pet: 'ton animal', pets: 'tes animaux' },
    one: (n, v, p, c) => `${n} peut ${v} ${p}${c ? ` à ${c}` : ''}`,
    many: (k, v, p, c) => `${k} nouveaux candidats pour ${v} ${p}${c ? ` à ${c}` : ''}`,
    role: { sitter: 'Pet-sitter', walker: 'Promeneur' },
    reviews: (k) => `${k} avis`, noReviews: 'Pas encore d’avis',
    others: (k) => (k > 1 ? `+ ${k} autres candidats sur ta demande` : '+ 1 autre candidat sur ta demande'),
    dates: 'Pose tes dates pour voir le prix total de chaque candidat.',
    cta: 'Voir mes candidats',
    weekly: 'tarif semaine appliqué',
    guar: ['Annulation gratuite jusqu\'à 72 h avant, remboursement intégral', 'Ton argent n\'est versé qu\'une fois le service terminé'],
    // 0511 (BOB, ordre de Daniel) — pas à pas en langage simple (cas Jeanne V. : « je ne sais pas faire »)
    badges: { identity: 'Identité vérifiée', iban: 'IBAN vérifié' }, // 0511 (BOB) — confiance réelle sur la carte
    how: ['Comment faire, pas à pas :', 'Appuie sur « Choisir » sous la personne qui te plaît (tu peux d\'abord regarder son profil et ses avis).', 'Une page s\'ouvre avec les dates et le prix.', 'Entre ta carte bancaire sur cette page et valide : pas de mot de passe, pas d\'application à installer.', 'C\'est réservé : la personne est prévenue et vous pouvez vous écrire tous les deux pour organiser la garde.', 'Si quelque chose te bloque, réponds à cet e-mail en disant ce que tu vois à l\'écran : on t\'aide.'],
    // 2411 (BOB) — une propriétaire a répondu à l'e-mail pour interroger la gardienne : c'est HoPetSit qui reçoit.
    who: 'Une question pour la personne qui garde (santé de ton animal, expérience, horaires) ? Utilise le bouton « Écrire à… » sous son nom : elle te répond directement. Si tu réponds à cet e-mail, c\'est l\'équipe HoPetSit qui te lit, pas elle.',
  },
  en: {
    choose: (n) => `Choose ${n}`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: 'Rate coming soon', rateNote: (n) => `${n} hasn't added a rate yet. You can choose as soon as it's added: we'll let you know.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'Lowest price', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `Talk to ${n} before you book`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    verb: { sit: 'look after', visit: 'visit', walk: 'walk' },
    pet: { dog: 'your dog', dogs: 'your dogs', cat: 'your cat', cats: 'your cats', pet: 'your pet', pets: 'your pets' },
    one: (n, v, p, c) => `${n} can ${v} ${p}${c ? ` in ${c}` : ''}`,
    many: (k, v, p, c) => `${k} new candidates to ${v} ${p}${c ? ` in ${c}` : ''}`,
    role: { sitter: 'Pet sitter', walker: 'Dog walker' },
    reviews: (k) => `${k} review${k > 1 ? 's' : ''}`, noReviews: 'No reviews yet',
    others: (k) => `+ ${k} more candidate${k > 1 ? 's' : ''} on your request`,
    dates: 'Set your dates to see each candidate’s total price.',
    cta: 'See my candidates',
    weekly: 'weekly rate applied',
    guar: ['Free cancellation up to 72 h before, full refund', 'Your money is only released once the service is done'],
    badges: { identity: 'ID verified', iban: 'Bank account verified' },
    how: ['How it works, step by step:', 'Tap "Choose" under the person you like (you can look at their profile and reviews first).', 'A page opens with the dates and the price.', 'Enter your bank card on that page and confirm: no password, no app to install.', 'Booked: the person is notified and you can message each other to organise the stay.', 'If something blocks you, reply to this email and tell us what you see on your screen: we\'ll help.'],
    who: 'A question for the sitter (your pet\'s health, experience, schedule)? Use the "Talk to…" button under their name: they answer you directly. If you reply to this email, the HoPetSit team reads it, not the sitter.',
  },
  es: {
    choose: (n) => `Elegir a ${n}`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: 'Tarifa pendiente', rateNote: (n) => `${n} aún no ha indicado su tarifa. Podrá elegir en cuanto la añada: le avisaremos.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'El más económico', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `Hablar con ${n} antes de reservar`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    verb: { sit: 'cuidar a', visit: 'visitar a', walk: 'pasear a' },
    pet: { dog: 'su perro', dogs: 'sus perros', cat: 'su gato', cats: 'sus gatos', pet: 'su mascota', pets: 'sus mascotas' },
    one: (n, v, p, c) => `${n} puede ${v} ${p}${c ? ` en ${c}` : ''}`,
    many: (k, v, p, c) => `${k} nuevos candidatos para ${v} ${p}${c ? ` en ${c}` : ''}`,
    role: { sitter: 'Cuidador', walker: 'Paseador' },
    reviews: (k) => `${k} opinión${k > 1 ? 'es' : ''}`.replace('opiniónes', 'opiniones'), noReviews: 'Aún sin opiniones',
    others: (k) => `+ ${k} candidato${k > 1 ? 's' : ''} más en su solicitud`,
    dates: 'Indique sus fechas para ver el precio total de cada candidato.',
    cta: 'Ver mis candidatos',
    weekly: 'tarifa semanal aplicada',
    guar: ['Cancelación gratuita hasta 72 h antes, reembolso íntegro', 'Su dinero solo se libera cuando termina el servicio'],
  },
  de: {
    choose: (n) => `${n} auswählen`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: 'Preis folgt', rateNote: (n) => `${n} hat noch keinen Preis angegeben. Sie können auswählen, sobald er eingetragen ist: Wir informieren Sie.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'Günstigster Preis', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `Vor der Buchung mit ${n} sprechen`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    verb: { sit: 'betreuen', visit: 'besuchen', walk: 'ausführen' },
    pet: { dog: 'Ihren Hund', dogs: 'Ihre Hunde', cat: 'Ihre Katze', cats: 'Ihre Katzen', pet: 'Ihr Haustier', pets: 'Ihre Haustiere' },
    one: (n, v, p, c) => `${n} kann ${p}${c ? ` in ${c}` : ''} ${v}`,
    many: (k, v, p, c) => `${k} neue Bewerbungen für ${p}${c ? ` in ${c}` : ''}`,
    role: { sitter: 'Tiersitter', walker: 'Gassigeher' },
    reviews: (k) => `${k} Bewertung${k > 1 ? 'en' : ''}`, noReviews: 'Noch keine Bewertungen',
    others: (k) => `+ ${k} weitere Bewerbung${k > 1 ? 'en' : ''} auf Ihre Anfrage`,
    dates: 'Legen Sie Ihre Daten fest, um den Gesamtpreis jedes Bewerbers zu sehen.',
    cta: 'Meine Bewerber ansehen',
    weekly: 'Wochentarif angewendet',
    guar: ['Kostenlose Stornierung bis 72 Std. vorher, volle Erstattung', 'Ihr Geld wird erst nach dem Service ausgezahlt'],
  },
  it: {
    choose: (n) => `Scegli ${n}`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: 'Tariffa in arrivo', rateNote: (n) => `${n} non ha ancora indicato la tariffa. Potrà scegliere appena sarà aggiunta: la avviseremo.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'Il meno caro', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `Parla con ${n} prima di prenotare`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    verb: { sit: 'accudire', visit: 'fare visita a', walk: 'portare a spasso' },
    pet: { dog: 'il suo cane', dogs: 'i suoi cani', cat: 'il suo gatto', cats: 'i suoi gatti', pet: 'il suo animale', pets: 'i suoi animali' },
    one: (n, v, p, c) => `${n} può ${v} ${p}${c ? ` a ${c}` : ''}`,
    many: (k, v, p, c) => `${k} nuovi candidati per ${v} ${p}${c ? ` a ${c}` : ''}`,
    role: { sitter: 'Pet sitter', walker: 'Dog walker' },
    reviews: (k) => `${k} recension${k > 1 ? 'i' : 'e'}`, noReviews: 'Ancora nessuna recensione',
    others: (k) => (k > 1 ? `+ altri ${k} candidati sulla sua richiesta` : '+ 1 altro candidato sulla sua richiesta'),
    dates: 'Indichi le date per vedere il prezzo totale di ogni candidato.',
    cta: 'Vedi i miei candidati',
    weekly: 'tariffa settimanale applicata',
    guar: ['Cancellazione gratuita fino a 72 h prima, rimborso totale', 'I vostri soldi vengono versati solo a servizio concluso'],
  },
  pt: {
    choose: (n) => `Escolher ${n}`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: 'Tarifa a caminho', rateNote: (n) => `${n} ainda não indicou a tarifa. Poderá escolher assim que for adicionada: nós avisamos.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'O mais barato', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `Falar com ${n} antes de reservar`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    verb: { sit: 'ficar com', visit: 'visitar', walk: 'passear' },
    pet: { dog: 'o seu cão', dogs: 'os seus cães', cat: 'o seu gato', cats: 'os seus gatos', pet: 'o seu animal', pets: 'os seus animais' },
    one: (n, v, p, c) => `${n} pode ${v} ${p}${c ? ` em ${c}` : ''}`,
    many: (k, v, p, c) => `${k} novos candidatos para ${v} ${p}${c ? ` em ${c}` : ''}`,
    role: { sitter: 'Pet sitter', walker: 'Passeador' },
    reviews: (k) => `${k} avaliaç${k > 1 ? 'ões' : 'ão'}`, noReviews: 'Ainda sem avaliações',
    others: (k) => `+ ${k} outro${k > 1 ? 's' : ''} candidato${k > 1 ? 's' : ''} no seu pedido`,
    dates: 'Indique as suas datas para ver o preço total de cada candidato.',
    cta: 'Ver os meus candidatos',
    weekly: 'tarifa semanal aplicada',
    guar: ['Cancelamento gratuito até 72 h antes, reembolso total', 'O seu dinheiro só é libertado quando o serviço termina'],
  },
  ko: {
    choose: (n) => `${n}님 선택`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: '요금 준비 중', rateNote: (n) => `${n}님이 아직 요금을 등록하지 않았습니다. 등록되면 바로 선택할 수 있으며, 알려 드리겠습니다.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: '최저가', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `예약 전에 ${n}님에게 문의하기`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    svc: { sit: '펫시팅', visit: '방문 돌봄', walk: '산책' },
    one: (n, s, c) => `${n}님이 지원했습니다 · ${s}${c ? ` · ${c}` : ''}`,
    many: (k, s, c) => `새 지원자 ${k}명 · ${s}${c ? ` · ${c}` : ''}`,
    role: { sitter: '펫시터', walker: '산책 도우미' },
    reviews: (k) => `리뷰 ${k}개`, noReviews: '아직 리뷰 없음',
    others: (k) => `+ 요청에 지원자 ${k}명 더`,
    dates: '날짜를 정하면 지원자별 총액을 볼 수 있습니다.',
    cta: '내 지원자 보기',
    weekly: '주간 요금 적용',
    guar: ['72시간 전까지 무료 취소, 전액 환불', '결제 금액은 서비스가 끝난 뒤에만 지급됩니다'],
  },
  ja: {
    choose: (n) => `${n}さんを選ぶ`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: '料金準備中', rateNote: (n) => `${n}さんはまだ料金を登録していません。登録されしだい選べます。お知らせします。`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'いちばん安い', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `予約前に${n}さんと話す`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    svc: { sit: 'ペットシッター', visit: '訪問ケア', walk: '散歩' },
    one: (n, s, c) => `${n}さんが応募しました · ${s}${c ? ` · ${c}` : ''}`,
    many: (k, s, c) => `新しい応募者${k}名 · ${s}${c ? ` · ${c}` : ''}`,
    role: { sitter: 'ペットシッター', walker: '散歩代行' },
    reviews: (k) => `レビュー${k}件`, noReviews: 'まだレビューはありません',
    others: (k) => `+ ほかに応募者${k}名`,
    dates: '日程を設定すると、各応募者の合計料金が表示されます。',
    cta: '応募者を見る',
    weekly: '週料金を適用',
    guar: ['72時間前まで無料キャンセル・全額返金', '代金はサービス完了後にのみ支払われます'],
  },
  pl: {
    choose: (n) => `Wybierz: ${n}`, // 2710 (SAM) — bouton direct de chaque carte
    rateSoon: 'Stawka wkrótce', rateNote: (n) => `${n} nie podał(a) jeszcze stawki. Wybór będzie możliwy, gdy ją doda: damy znać.`, // 2511b (BOB) — candidat en « tarif à venir » : pas de bouton « Choisir », on dit pourquoi
    cheapest: 'Najtaniej', // 2411 (BOB) — repère sur la carte quand ce candidat est le moins cher de tous ceux en attente
    ask: (n) => `Porozmawiaj z: ${n}, zanim zarezerwujesz`, // 2411 (BOB) — écrire au gardien depuis l'e-mail (une propriétaire a répondu à l'e-mail en croyant lui écrire)
    svc: { sit: 'opieka nad zwierzęciem', visit: 'wizyty domowe', walk: 'spacer z psem' },
    one: (n, s, c) => `${n} zgłasza się: ${s}${c ? ` · ${c}` : ''}`,
    many: (k, s, c) => `Nowi kandydaci (${k}): ${s}${c ? ` · ${c}` : ''}`,
    role: { sitter: 'Opiekun', walker: 'Wyprowadzacz psów' },
    reviews: (k) => `opinie: ${k}`, noReviews: 'Brak opinii',
    others: (k) => `+ kolejni kandydaci (${k}) do Twojego zgłoszenia`,
    dates: 'Ustaw daty, aby zobaczyć cenę całkowitą każdego kandydata.',
    cta: 'Zobacz kandydatów',
    weekly: 'zastosowano stawkę tygodniową',
    guar: ['Bezpłatne anulowanie do 72 h przed, pełny zwrot', 'Pieniądze są wypłacane dopiero po zakończeniu usługi'],
  },
};

const cityOfPost = (post) => String((post && post.location && post.location.city) || (post && post.city) || '').trim();

/** Phrase « <Prénom> peut garder ton chat à Clamart » (sans prix). */
function onePhrase(lang, { name, service, post }) {
  const L = T[lang2(lang)];
  const fam = serviceFamily(service);
  const city = cityOfPost(post);
  if (L.svc) return L.one(name, L.svc[fam], city);
  return L.one(name, L.verb[fam], L.pet[petKey(post)], city);
}
function manyPhrase(lang, { count, service, post }) {
  const L = T[lang2(lang)];
  const fam = serviceFamily(service);
  const city = cityOfPost(post);
  if (L.svc) return L.many(count, L.svc[fam], city);
  return L.many(count, L.verb[fam], L.pet[petKey(post)], city);
}

/** « 18 €/jour » ou « 324 € au total » depuis le bloc pricing (moteur unique) ; '' sinon. */
function priceLabel(lang, pricing) {
  if (!pricing || pricing.stale === true) return '';
  const d = enrichPrice620(priceData620(pricing), lang2(lang));
  return String(d.priceText || '').replace(/^\s*·\s*/, '');
}

// 2411 (BOB, question de Michel C. : « 184,80 € correspond à quoi ? ») — le total EXPLIQUÉ sous le prix :
// « 11 × 16,80 €/jour » (tarif frais compris × quantité du moteur unique). Rien quand la demande est
// sans dates, pour une seule unité, avec des options en plus (le tarif par unité serait faux) ou sans unité connue.
// Aucun mot à accorder : valable dans les 9 langues. « ≈ » quand la division ne tombe pas juste (tarif semaine).
function priceDetail(lang, pricing) {
  const p = pricing || {};
  if (p.stale === true || p.indicative === true) return '';
  const total = Number(p.totalPrice);
  const q = Number(p.quantity);
  if (!(total > 0) || !Number.isInteger(q) || q < 2 || Number(p.addOnsTotal) > 0) return '';
  const l = lang2(lang);
  const word = (UNIT_WORDS[l] || UNIT_WORDS.en)[String(p.unit || '')];
  if (!word || String(p.unit) === 'total') return '';
  const unit = Math.round((total / q) * 100) / 100;
  const exact = Math.abs(unit * q - total) < 0.005;
  return `${exact ? '' : '≈ '}${q} × ${fmtAmount(unit, p.currency || 'EUR', l)}/${word}`;
}

// 2411 — rappel des dates de la demande en tête des cartes : « 📅 5–15 juillet 2027 » (dates du jour civil, UTC,
// comme les autres e-mails). '' pour une demande sans dates.
const INTL_2411 = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', ko: 'ko-KR', ja: 'ja-JP', pl: 'pl-PL' };
function datesLine(lang, post) {
  // 30/11/2026 (build 650) — jours locaux de la demande (startDay / endDay) quand ils sont connus.
  const shown = require('./serviceDay650').postDisplayDates(post);
  const s = shown.start ? new Date(shown.start) : null;
  const e = shown.end ? new Date(shown.end) : null;
  if (!s || Number.isNaN(s.getTime())) return '';
  try {
    const f = new Intl.DateTimeFormat(INTL_2411[lang2(lang)], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const txt = e && !Number.isNaN(e.getTime()) && e.getTime() > s.getTime() ? f.formatRange(s, e) : f.format(s);
    return String(txt).replace(/[\u00A0\u202F\u2009]/g, ' ');
  } catch (_) { return ''; }
}

const initialColor = (role) => (role === 'walker' ? '#15803D' : '#1E4FB0');

/**
 * Cartes HTML (1 à 3) — valeurs échappées.
 * @param {string} lang
 * @param {Array<{name:string, role:'sitter'|'walker', avatar?:string, pricing?:object, km?:number|null, rating?:number, reviews?:number}>} cards
 */
function cardsHtml(lang, cards) {
  const L = T[lang2(lang)];
  return cards.map((c) => {
    const name = esc(c.name || 'HoPetSit');
    const avatar = /^https:\/\//.test(String(c.avatar || ''))
      ? `<img src="${esc(c.avatar)}" width="52" height="52" alt="" style="display:block;width:52px;height:52px;border-radius:26px;object-fit:cover">`
      : `<div style="width:52px;height:52px;border-radius:26px;background:${initialColor(c.role)};color:#FFFFFF;font-size:22px;font-weight:700;line-height:52px;text-align:center">${esc(String(c.name || 'H').trim().charAt(0).toUpperCase())}</div>`;
    const reviews = Number(c.reviews) || 0;
    const rating = Number(c.rating) || 0;
    const stars = reviews > 0 && rating > 0 ? `★ ${rating.toFixed(1).replace('.', lang2(lang) === 'fr' ? ',' : '.')} · ${esc(L.reviews(reviews))}` : esc(L.noReviews);
    const meta = [esc(L.role[c.role === 'walker' ? 'walker' : 'sitter']), Number.isFinite(Number(c.km)) && c.km != null ? `~${Math.max(1, Math.round(Number(c.km)))} km` : '', stars].filter(Boolean).join(' · ');
    // 0511 (BOB, plan validé par Daniel) — badges de confiance réels (fr/en), jamais inventés : identité
    // vérifiée (KYC / validation admin) et IBAN vérifié. Rien n'est affiché quand ce n'est pas le cas.
    const badges = L.badges ? [c.identityVerified ? L.badges.identity : '', c.ibanVerified ? L.badges.iban : ''].filter(Boolean)
      .map((b) => `<span style="display:inline-block;margin:6px 6px 0 0;padding:2px 8px;border-radius:999px;background:#EAF6EE;color:#15803D;font-size:12px;font-weight:700">✓ ${esc(b)}</span>`).join('') : '';
    // 2511b (BOB, constat de ZOE) — candidat en « tarif à venir » (gardien sans tarif à la journée) : le propriétaire ne
    // peut pas encore le choisir. La carte le dit (« Tarif à venir » à la place du prix, une phrase à la place du bouton
    // « Choisir ») ; le bouton « Écrire à… » reste. Un candidat avec un prix : carte inchangée.
    const stale = !!(c.pricing && c.pricing.stale === true);
    const price = stale ? L.rateSoon : priceLabel(lang, c.pricing);
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:0 0 10px;background:#FFF6F2;border-radius:14px"><tr>`
      + `<td width="68" style="padding:12px 0 12px 12px;vertical-align:middle">${avatar}</td>`
      + `<td style="padding:12px;vertical-align:middle"><div style="font-size:17px;font-weight:700;color:#231715">${name}</div><div style="font-size:13px;color:#6E4F48;line-height:1.4">${meta}</div>${badges}</td>`
      + (price ? `<td style="padding:12px 14px 12px 0;vertical-align:middle;text-align:right;white-space:nowrap;font-size:16px;font-weight:800;color:#9E1F0B">${esc(price)}${c.cheapest === true && L.cheapest ? `<div style="margin:3px 0 0;font-size:11px;font-weight:800;color:#7A4B00"><span style="display:inline-block;padding:2px 7px;border-radius:999px;background:#FFF4D6">💶 ${esc(L.cheapest)}</span></div>` : ''}${priceDetail(lang, c.pricing) ? `<div style="margin-top:2px;font-size:12px;font-weight:700;color:#6E4F48">${esc(priceDetail(lang, c.pricing))}</div>` : ''}${c.pricing && c.pricing.weeklyApplied === true ? `<div style="font-size:11px;font-weight:700;color:#15803D">${esc(L.weekly)}</div>` : ''}</td>` : '')
      + '</tr>'
      // 2710 (SAM, ordre de Daniel « que les propriétaires valident et paient ») — bouton DIRECT
      // « Choisir <prénom> » : ouvre la page de ce candidat (session sans mot de passe pour les
      // contacts de la pub), où un seul geste confirme le choix et mène au paiement.
      + (stale ? `<tr><td colspan="${price ? 3 : 2}" style="padding:0 12px 12px"><div style="padding:10px 12px;background:#FFF4D6;border-radius:12px;font-size:14px;font-weight:700;line-height:1.5;color:#7A4B00">⏳ ${esc(L.rateNote(String(c.name || 'HoPetSit')))}</div></td></tr>` : '')
      + (!stale && /^https:\/\//.test(String(c.link || '')) ? `<tr><td colspan="${price ? 3 : 2}" style="padding:0 12px 12px"><a href="${esc(c.link)}" style="display:block;padding:12px 10px;background:#C92A12;color:#FFFFFF;text-decoration:none;border-radius:12px;font-size:16px;font-weight:800;text-align:center;font-family:sans-serif">${esc(L.choose(String(c.name || 'HoPetSit')))}</a></td></tr>` : '')
      // 2411 (BOB) — bouton secondaire « Écrire à <prénom> avant de réserver » : ouvre sa page, zone de question ouverte.
      + (L.ask && /^https:\/\//.test(String(c.askLink || '')) ? `<tr><td colspan="${price ? 3 : 2}" style="padding:0 12px 12px"><a href="${esc(c.askLink)}" style="display:block;padding:10px;background:#FFFFFF;color:#9E1F0B;text-decoration:none;border:2px solid #C92A12;border-radius:12px;font-size:15px;font-weight:800;text-align:center;font-family:sans-serif">💬 ${esc(L.ask(String(c.name || 'HoPetSit')))}</a></td></tr>` : '')
      + '</table>';
  }).join('');
}

/**
 * Données de rendu de l'e-mail (gabarit application_new_2610).
 * @param {{lang:string, post:object, cards:object[], newCount:number, totalPending:number}} p
 */
/** 2910 — début de la demande à plus de 72 h : l'annulation gratuite s'applique encore. */
function freeCancel72(post, now = Date.now()) {
  const t = post && post.startDate ? new Date(post.startDate).getTime() : NaN;
  return Number.isFinite(t) && t - now > 72 * 3600 * 1000;
}

// 0311 (Daniel : « oui, ajoute-la ») — relance « J-10 » : la date approche, il faut choisir.
// Objet préfixé + bandeau en tête des cartes, 9 langues. N = jours restants (1 à 10).
const J10 = {
  fr: { subject: (n) => (n > 1 ? `Ta garde commence dans ${n} jours` : 'Ta garde commence demain'), line: 'Les gardiens se réservent vite : choisis le tien maintenant pour être sûr d’être couvert.' },
  en: { subject: (n) => (n > 1 ? `Your pet care starts in ${n} days` : 'Your pet care starts tomorrow'), line: 'Sitters get booked fast: choose yours now to be sure you are covered.' },
  es: { subject: (n) => (n > 1 ? `Tu cuidado empieza en ${n} días` : 'Tu cuidado empieza mañana'), line: 'Los cuidadores se reservan rápido: elige el tuyo ahora para asegurarte.' },
  de: { subject: (n) => (n > 1 ? `Deine Betreuung beginnt in ${n} Tagen` : 'Deine Betreuung beginnt morgen'), line: 'Sitter sind schnell ausgebucht: Wähle jetzt deinen, damit du sicher versorgt bist.' },
  it: { subject: (n) => (n > 1 ? `Il tuo servizio inizia tra ${n} giorni` : 'Il tuo servizio inizia domani'), line: 'I pet sitter si prenotano in fretta: scegli il tuo ora per essere sicuro.' },
  pt: { subject: (n) => (n > 1 ? `O seu serviço começa daqui a ${n} dias` : 'O seu serviço começa amanhã'), line: 'Os pet sitters são reservados depressa: escolha o seu agora para ter a certeza.' },
  ko: { subject: (n) => (n > 1 ? `돌봄이 ${n}일 후에 시작돼요` : '돌봄이 내일 시작돼요'), line: '펫시터는 금방 예약돼요. 지금 선택해 확실히 맡기세요.' },
  ja: { subject: (n) => (n > 1 ? `お世話の開始まであと${n}日です` : 'お世話は明日からです'), line: 'シッターはすぐに埋まります。今のうちに選んで確実に予約しましょう。' },
  pl: { subject: (n) => (n > 1 ? `Twoja opieka zaczyna się za ${n} dni` : 'Twoja opieka zaczyna się jutro'), line: 'Opiekunowie szybko się rezerwują: wybierz swojego teraz, aby mieć pewność.' },
};

// 2511c (BOB, ordre de Daniel « la communication, ce n'est pas à nous : entre eux ») — quand la réponse à cet e-mail est
// branchée sur la conversation avec le candidat (applicationEmail2610 pose alors un Reply-To signé), on le dit en clair.
const WHO_REPLY = {
  fr: (n) => `Une question pour ${n} (santé de ton animal, expérience, se rencontrer avant) ? Réponds simplement à cet e-mail : ton message arrive directement à ${n}, pas à l'équipe HoPetSit.`,
  en: (n) => `A question for ${n} (your pet's health, experience, meeting first)? Just reply to this email: your message goes straight to ${n}, not to the HoPetSit team.`,
  es: (n) => `¿Una pregunta para ${n} (salud de tu mascota, experiencia, conoceros antes)? Responde a este correo: tu mensaje llega directamente a ${n}, no al equipo de HoPetSit.`,
  de: (n) => `Eine Frage an ${n} (Gesundheit deines Tieres, Erfahrung, vorher kennenlernen)? Antworte einfach auf diese E-Mail: Deine Nachricht geht direkt an ${n}, nicht an das HoPetSit-Team.`,
  it: (n) => `Una domanda per ${n} (salute del tuo animale, esperienza, incontrarsi prima)? Rispondi a questa e-mail: il tuo messaggio arriva direttamente a ${n}, non al team HoPetSit.`,
  pt: (n) => `Uma pergunta para ${n} (saúde do teu animal, experiência, conhecerem-se antes)? Responde a este e-mail: a tua mensagem chega diretamente a ${n}, não à equipa HoPetSit.`,
  pl: (n) => `Pytanie do: ${n} (zdrowie zwierzaka, doświadczenie, spotkanie przed)? Po prostu odpowiedz na tego e-maila: wiadomość trafi bezpośrednio do: ${n}, nie do zespołu HoPetSit.`,
  ko: (n) => `${n} 님에게 질문이 있나요(반려동물 건강, 경험, 사전 만남)? 이 이메일에 답장하세요. 메시지는 HoPetSit 팀이 아니라 ${n} 님에게 바로 전달됩니다.`,
  ja: (n) => `${n}さんに質問がありますか（ペットの健康、経験、事前の顔合わせ）？このメールに返信するだけで、メッセージはHoPetSitチームではなく${n}さんに直接届きます。`,
};

function buildEmailData({ lang, post, cards, newCount, totalPending, j10Days, replyName }) {
  const l = lang2(lang);
  const L = T[l];
  const service = (Array.isArray(post && post.serviceTypes) ? post.serviceTypes[0] : post && post.serviceTypes) || '';
  const first = cards[0] || {};
  let subjectLine;
  if (newCount <= 1) {
    const price = first.pricing && first.pricing.stale === true ? L.rateSoon : priceLabel(l, first.pricing); // 2511b — « · Tarif à venir »
    subjectLine = `${onePhrase(l, { name: first.name || 'HoPetSit', service, post })}${price ? ` · ${price}` : ''}`;
  } else {
    subjectLine = manyPhrase(l, { count: newCount, service, post });
  }
  const j10 = Number.isFinite(Number(j10Days)) && Number(j10Days) > 0 ? J10[l] : null;
  if (j10) subjectLine = `${j10.subject(Number(j10Days))} · ${subjectLine}`;
  const others = Math.max(0, Number(totalPending || 0) - cards.length);
  // 2511b — toutes les cartes en « tarif à venir » : pas de pas-à-pas « Choisir → payer » (rien n'est encore payable).
  const allStale = cards.length > 0 && cards.every((c) => c && c.pricing && c.pricing.stale === true);
  const tbd = String((post && post.dateMode) || '').toLowerCase() === 'tbd'
    || (!(post && post.startDate) && !(post && post.endDate) && !(post && post.dateMode));
  return {
    subjectLine,
    candidatesHtml2610: (j10 ? `<p style="margin:0 0 12px;padding:10px 12px;background:#FFF4D6;border-radius:10px;font-size:14px;font-weight:700;line-height:1.5;color:#7A4B00">${esc(j10.line)}</p>` : '')
      // 2411 — rappel des dates (demande datée) : le propriétaire sait d'un coup d'œil à quoi correspond le total.
      + (!tbd && datesLine(l, post) ? `<p style="margin:0 0 10px;font-size:14px;font-weight:700;color:#231715">📅 ${esc(datesLine(l, post))}</p>` : '')
      + cardsHtml(l, cards)
      + (others > 0 ? `<p style="margin:4px 0 0;font-size:14px;color:#6E4F48">${esc(L.others(others))}</p>` : '')
      + (tbd ? `<p style="margin:12px 0 0;padding:10px 12px;background:#FBE9E5;border-radius:10px;font-size:14px;font-weight:600;color:#9E1F0B">${esc(L.dates)}</p>` : '')
      // 2910 (BOB, ordre de Daniel « lancer la machine ») — garanties RÉELLES : annulation gratuite
      // (self-cancel jusqu'à 72 h avant, seulement si le début est à plus de 72 h) et séquestre.
      + (!tbd && L.guar ? `<p style="margin:12px 0 0;padding:10px 12px;background:#EAF6EE;border-radius:10px;font-size:14px;font-weight:600;line-height:1.5;color:#15803D">${freeCancel72(post) ? `✓ ${esc(L.guar[0])}<br>` : ''}✓ ${esc(L.guar[1])}</p>` : '')
      // 0511 (BOB, ordre de Daniel « fais tout ce qui est possible ») — pas à pas en langage simple
      // (fr/en ; les autres langues gardent l'e-mail tel quel), après le cas de Jeanne V. le 05/11.
      + (!tbd && !allStale && Array.isArray(L.how) && L.how.length > 1 ? `<p style="margin:14px 0 4px;font-size:14px;font-weight:700;color:#231715">${esc(L.how[0])}</p><ol style="margin:0;padding-left:20px;font-size:14px;line-height:1.5;color:#231715">${L.how.slice(1, -1).map((s) => `<li style="margin:3px 0">${esc(s)}</li>`).join('')}</ol><p style="margin:8px 0 0;font-size:13px;color:#6E4F48">${esc(L.how[L.how.length - 1])}</p>` : '')
      // 2411 (BOB) — qui lit la réponse à cet e-mail (fr/en), seulement si au moins une carte a son bouton « Écrire à… ».
      + (replyName ? `<p data-reply-2511="1" style="margin:10px 0 0;padding:10px 12px;background:#FFF4D6;border-radius:10px;font-size:13px;font-weight:600;line-height:1.5;color:#7A4B00">💬 ${esc((WHO_REPLY[l] || WHO_REPLY.en)(String(replyName)))}</p>`
        : (L.who && cards.some((c) => /^https:\/\//.test(String(c.askLink || ''))) ? `<p style="margin:10px 0 0;padding:10px 12px;background:#FFF4D6;border-radius:10px;font-size:13px;font-weight:600;line-height:1.5;color:#7A4B00">💬 ${esc(L.who)}</p>` : ''))
      // 3110 (ADA, ordre de Daniel via BOB) — dates qui touchent le 15/12 → 06/01 : « Les gardiens se
      // réservent tôt pour les fêtes » (9 langues, utils/datesReminderText3110 ; require tardif : dépendance circulaire).
      + require('./datesReminderText3110').holidayHtml(l, post),
    ctaLabel: L.cta,
  };
}

module.exports = { WHO_REPLY, LANGS, T, lang2, esc, serviceFamily, petKey, onePhrase, manyPhrase, priceLabel, priceDetail, datesLine, cardsHtml, buildEmailData, cityOfPost, J10 };
