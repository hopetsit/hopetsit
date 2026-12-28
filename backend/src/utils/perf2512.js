'use strict';

/**
 * 25/12/2026 (BOB, demande de Daniel : onglet admin « Performance & Conversion ») — CALCULS, fonctions PURES.
 *
 * Règles :
 *   · une PERSONNE = une adresse e-mail (plusieurs profils = une seule personne) ; comptes de test, équipe et robots exclus
 *     par l'appelant (utils/userCounts.isInternalDoc) ;
 *   · une donnée qui n'existe pas vaut null (« Inconnu » à l'écran), jamais 0 ;
 *   · une réservation ne compte que si les DEUX personnes sont de vrais utilisateurs ;
 *   · les sessions gardées 90 jours (ActivityEvent) : au-delà, seul « vu pour la dernière fois » (lastSeenAt) fait foi.
 */
const DAY = 86400000;
const TZ = 'Europe/Paris';
const PERIODS = ['today', 'yesterday', '7d', '30d', '90d', 'month', 'prevmonth', 'all', 'custom'];
const RETENTION_DAYS = [1, 7, 14, 30, 60, 90];

const t = (d) => { const x = d ? new Date(d).getTime() : NaN; return Number.isFinite(x) ? x : null; };
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const round2 = (v) => (v === null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);
function median(list) {
  const a = list.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

// ── Périodes, à l'heure de Paris ────────────────────────────────────────────────────────────────────────────────
const parisDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
/** Instant UTC de minuit à Paris pour « AAAA-MM-JJ ». */
function parisMidnight(day) {
  const [y, m, d] = String(day).split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  for (const off of [1, 2, 0]) { // heure d'hiver, heure d'été
    const x = guess - off * 3600000;
    if (parisDay(x) === day && parisDay(x - 1) !== day) return x;
  }
  return guess - 3600000;
}
const addDays = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const okDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/**
 * @returns {{key, from:number|null, to:number, fromDay, toDay, days:number|null, prev:{from,to}|null}}
 * `to` est exclusif ; `from` null = depuis le lancement.
 */
function periodBounds(key, now = new Date(), fromArg, toArg) {
  const k = PERIODS.includes(key) ? key : '30d';
  const today = parisDay(now);
  const tomorrow = addDays(today, 1);
  let fromDay; let toDay = tomorrow; let prev = null;
  const span = (n) => { fromDay = addDays(tomorrow, -n); prev = [addDays(fromDay, -n), fromDay]; };
  if (k === 'today') span(1);
  else if (k === 'yesterday') { toDay = today; fromDay = addDays(today, -1); prev = [addDays(fromDay, -1), fromDay]; }
  else if (k === '7d') span(7);
  else if (k === '30d') span(30);
  else if (k === '90d') span(90);
  else if (k === 'month' || k === 'prevmonth') {
    const first = `${today.slice(0, 7)}-01`;
    const before = (day) => `${addDays(day, -1).slice(0, 7)}-01`;
    if (k === 'month') { fromDay = first; prev = [before(first), first]; } else { fromDay = before(first); toDay = first; prev = [before(fromDay), fromDay]; }
  } else if (k === 'custom' && okDay(fromArg) && okDay(toArg) && fromArg <= toArg) {
    fromDay = fromArg; toDay = addDays(toArg, 1);
    const n = Math.round((Date.parse(toDay) - Date.parse(fromDay)) / DAY);
    prev = [addDays(fromDay, -n), fromDay];
  } else if (k === 'custom') return periodBounds('30d', now);
  const to = parisMidnight(toDay);
  if (k === 'all') return { key: k, from: null, to, fromDay: null, toDay: addDays(toDay, -1), days: null, prev: null };
  const from = parisMidnight(fromDay);
  return {
    key: k, from, to, fromDay, toDay: addDays(toDay, -1), days: Math.round((Date.parse(toDay) - Date.parse(fromDay)) / DAY),
    prev: prev ? { from: parisMidnight(prev[0]), to: parisMidnight(prev[1]), fromDay: prev[0], toDay: addDays(prev[1], -1) } : null,
  };
}

// ── Personnes ───────────────────────────────────────────────────────────────────────────────────────────────────
const PROVIDER = new Set(['sitter', 'walker']);
function profileComplete(a) {
  const base = Boolean(String(a.name || '').trim() && String(a.city || '').trim() && a.hasPhoto);
  return PROVIDER.has(a.role) ? base && Boolean(String(a.bio || '').trim()) : base;
}

/**
 * Regroupe les profils en personnes et y accroche tout ce qu'on sait d'elles.
 * @param {object} ds jeu de données déjà nettoyé des comptes internes (voir routes/adminPerf2512.js)
 */
function buildPeople(ds) {
  const people = new Map(); const byId = new Map();
  for (const a of ds.accounts || []) {
    const key = norm(a.email) || `id:${a.id}`;
    let p = people.get(key);
    if (!p) {
      p = { key, ids: new Set(), roles: new Set(), accounts: [], createdAt: null, lastSeenAt: null, country: '', city: '', district: '', platforms: new Set(), versions: new Set(),
        verified: false, verifiedAt: null, adLead: false, newPath: false, push: false, appAt: null, sessions: [], ownerId: null, ownerAt: null };
      people.set(key, p);
    }
    p.ids.add(String(a.id)); p.roles.add(a.role); p.accounts.push(a); byId.set(String(a.id), p);
    const c = t(a.createdAt); if (c !== null && (p.createdAt === null || c < p.createdAt)) p.createdAt = c;
    const l = t(a.lastSeenAt); if (l !== null && (p.lastSeenAt === null || l > p.lastSeenAt)) p.lastSeenAt = l;
    if (a.role === 'owner') { p.ownerId = String(a.id); p.ownerAt = c; }
    if (!p.country && a.country) p.country = String(a.country).toUpperCase();
    if (!p.city && a.city) p.city = String(a.city).trim();
    if (!p.district && a.postalCode) p.district = String(a.postalCode).trim();
    if (a.verified) { p.verified = true; const v = t(a.emailProvenAt); if (v !== null && (p.verifiedAt === null || v < p.verifiedAt)) p.verifiedAt = v; }
    if (a.adLead) p.adLead = true;
    if (a.emailProvenAt) p.newPath = true;
    if ((a.tokens || 0) > 0) p.push = true;
    for (const d of a.devices || []) {
      const pf = String(d.platform || '').toLowerCase();
      if (pf === 'ios' || pf === 'android') { p.platforms.add(pf); const at = t(d.at); if (at !== null && (p.appAt === null || at < p.appAt)) p.appAt = at; }
      if (d.appBuild) p.versions.add(String(d.appBuild));
      if (d.permission && /^(authorized|granted|provisional)$/i.test(d.permission)) p.push = true;
    }
  }
  for (const s of ds.sessions || []) {
    const p = byId.get(String(s.userId)); const at = t(s.at);
    if (!p || at === null || s.origin === 'script') continue;
    const pf = String(s.platform || '').toLowerCase();
    p.sessions.push({ at, pf });
    // La plateforme n'est pas toujours renseignée : l'origine de la session (app | web) fait foi à défaut.
    if (pf === 'ios' || pf === 'android') p.platforms.add(pf);
    if (pf === 'ios' || pf === 'android' || s.origin === 'app') { if (p.appAt === null || at < p.appAt) p.appAt = at; } else if (pf === 'web' || s.origin === 'web') p.platforms.add('web');
    const v = String(s.appVersion || '').trim().replace(/^.*\+/, ''); if (/^\d{3,4}$/.test(v)) p.versions.add(v); // « web » n'est pas une version
    if (p.lastSeenAt === null || at > p.lastSeenAt) p.lastSeenAt = at;
  }
  for (const p of people.values()) {
    p.sessions.sort((x, y) => x.at - y.at);
    p.hasApp = p.appAt !== null || p.platforms.has('ios') || p.platforms.has('android');
    p.webOnly = !p.hasApp && p.platforms.has('web');
    p.complete = p.accounts.some(profileComplete);
  }
  return { people, byId };
}

function matches(p, f) {
  if (f.role && !p.roles.has(f.role)) return false;
  if (f.country && p.country !== String(f.country).toUpperCase()) return false;
  if (f.city && norm(p.city) !== norm(f.city)) return false;
  if (f.district && norm(p.district) !== norm(f.district)) return false;
  if (f.platform === 'web' ? !p.webOnly : (f.platform && !p.platforms.has(f.platform))) return false;
  if (f.source === 'paid' && !p.adLead) return false;
  if (f.source === 'organic' && p.adLead) return false;
  if (f.path === 'new' && !p.newPath) return false;
  if (f.path === 'old' && p.newPath) return false;
  if (f.version && !p.versions.has(String(f.version))) return false;
  return true;
}
const inRange = (x, b) => x !== null && x < b.to && (b.from === null || x >= b.from);

// ── Bloc 2 : acquisition et qualité ─────────────────────────────────────────────────────────────────────────────
function acquisition(all, b, ds, byId) {
  const stock = all.filter((p) => p.createdAt !== null && p.createdAt < b.to);
  const cohort = stock.filter((p) => inRange(p.createdAt, b));
  const n = cohort.length;
  const petOwners = new Set((ds.pets || []).map((x) => { const p = byId.get(String(x.ownerId)); return p ? p.key : null; }).filter(Boolean));
  const owners = cohort.filter((p) => p.roles.has('owner'));
  const row = (count, of = n) => ({ n: count, pct: pct(count, of), of });
  const has = (list, f) => list.filter(f).length;
  const gone = (ds.deletions || []).filter((d) => inRange(t(d.deletedAt), b));
  return {
    uniquePeople: stock.length,
    profiles: stock.reduce((s, p) => s + p.accounts.filter((a) => { const c = t(a.createdAt); return c !== null && c < b.to; }).length, 0),
    newPeople: n,
    newProfiles: cohort.reduce((s, p) => s + p.accounts.length, 0),
    owners: row(has(cohort, (p) => p.roles.has('owner'))), sitters: row(has(cohort, (p) => p.roles.has('sitter'))), walkers: row(has(cohort, (p) => p.roles.has('walker'))),
    multiProfile: row(has(cohort, (p) => p.roles.size > 1)),
    emailVerified: row(has(cohort, (p) => p.verified)), emailUnverified: row(has(cohort, (p) => !p.verified)),
    appOpened: row(has(cohort, (p) => p.hasApp)), webOnly: row(has(cohort, (p) => p.webOnly)),
    neverSeen: row(has(cohort, (p) => !p.hasApp && !p.webOnly)),
    profileComplete: row(has(cohort, (p) => p.complete)), profileIncomplete: row(has(cohort, (p) => !p.complete)),
    ownersWithPet: row(has(owners, (p) => petOwners.has(p.key)), owners.length), ownersWithoutPet: row(has(owners, (p) => !petOwners.has(p.key)), owners.length),
    pushAllowed: row(has(cohort, (p) => p.push)),
    deletions: { n: gone.length, byUser: gone.filter((d) => d.source !== 'admin').length, byAdmin: gone.filter((d) => d.source === 'admin').length },
  };
}

// ── Bloc 3 : tunnel des propriétaires ───────────────────────────────────────────────────────────────────────────
const STEPS = [
  ['signup', 'main'], ['email', 'main'], ['app', 'main'], ['profile', 'main'], ['pet', 'main'], ['request', 'path'], ['application', 'path'], ['viewed', 'path'], ['chat', 'path'],
  ['meetProposed', 'optional'], ['meetDone', 'optional'], ['selected', 'main'], ['payStarted', 'main'], ['paid', 'main'], ['done', 'main'], ['paid2', 'main'],
];
/** Première date de chaque étape, par propriétaire (clé de personne → { étape: instant | true }). */
function ownerEvents(ds, byId, now) {
  const ev = new Map();
  const put = (id, step, at) => {
    const p = byId.get(String(id)); if (!p) return;
    let e = ev.get(p.key); if (!e) { e = {}; ev.set(p.key, e); }
    const x = t(at);
    if (x === null) { if (e[step] === undefined) e[step] = true; return; }
    if (e[step] === undefined || e[step] === true || x < e[step]) e[step] = x;
  };
  for (const x of ds.pets || []) put(x.ownerId, 'pet', x.createdAt);
  for (const x of ds.posts || []) put(x.ownerId, 'request', x.createdAt);
  for (const x of ds.applications || []) if (x.postId) put(x.ownerId, 'application', x.createdAt);
  for (const x of ds.views || []) if (x.origin !== 'script') put(x.ownerId, 'viewed', x.at);
  for (const x of ds.ownerMessages || []) put(x.senderId, 'chat', x.at);
  const meets = { proposed: 0, accepted: 0, done: 0, owners: new Set(), doneOwners: new Set() };
  for (const m of ds.meets || []) {
    const p = byId.get(String(m.ownerId)); if (!p || !byId.get(String(m.providerId))) continue;
    put(m.ownerId, 'meetProposed', m.createdAt); meets.proposed += 1; meets.owners.add(p.key);
    const end = (t(m.startAt) || 0) + (m.durationMin || 30) * 60000;
    const accepted = m.status === 'ACCEPTED' || m.status === 'COMPLETED';
    if (accepted) meets.accepted += 1;
    if (m.status === 'COMPLETED' || (m.status === 'ACCEPTED' && end <= now && !['postponed', 'not_happened', 'stop'].includes(m.outcome))) {
      put(m.ownerId, 'meetDone', m.startAt); meets.done += 1; meets.doneOwners.add(p.key);
    }
  }
  const paidBy = new Map(); const direct = new Set((ds.applications || []).filter((a) => a.bookingId).map((a) => String(a.bookingId)));
  let directPaid = 0;
  for (const bk of ds.bookings || []) {
    const p = byId.get(String(bk.ownerId)); if (!p || !byId.get(String(bk.providerId))) continue;
    put(bk.ownerId, 'selected', bk.createdAt);
    const paid = bk.paymentStatus === 'paid' || bk.status === 'paid' || Boolean(bk.paidAt);
    if (paid || bk.intent) put(bk.ownerId, 'payStarted', paid ? (bk.intentAt || bk.paidAt || bk.createdAt) : bk.createdAt);
    if (!paid) continue;
    const at = t(bk.paidAt) || t(bk.createdAt);
    if (!paidBy.has(p.key)) paidBy.set(p.key, []);
    paidBy.get(p.key).push({ at, provider: String(bk.providerId), commission: Number(bk.commission) || 0, currency: bk.currency || 'EUR', total: Number(bk.total) || 0 });
    if (!direct.has(String(bk.id))) directPaid += 1;
    put(bk.ownerId, 'paid', at);
    if (bk.confirmationStatus === 'confirmed' || bk.status === 'completed' || bk.serviceEndedAt) put(bk.ownerId, 'done', bk.ownerConfirmedAt || bk.serviceEndedAt || null);
  }
  for (const x of ds.attempts || []) put(x.ownerId, 'payStarted', x.createdAt);
  for (const [key, list] of paidBy) {
    list.sort((a, b) => a.at - b.at);
    if (list.length > 1) { const e = ev.get(key); e.paid2 = list[1].at; }
  }
  return { ev, paidBy, meets, directPaid };
}

function funnel(all, b, events) {
  const owners = all.filter((p) => p.roles.has('owner') && inRange(p.ownerAt !== null ? p.ownerAt : p.createdAt, b));
  const at = (p, step) => {
    if (step === 'signup') return p.ownerAt !== null ? p.ownerAt : p.createdAt;
    if (step === 'email') return p.verified ? (p.verifiedAt !== null ? p.verifiedAt : true) : undefined;
    if (step === 'app') return p.hasApp ? (p.appAt !== null ? p.appAt : true) : undefined;
    if (step === 'profile') return p.complete ? true : undefined;
    const e = events.ev.get(p.key);
    return e ? e[step] : undefined;
  };
  const base = owners.length;
  let prevMain = null;
  const steps = STEPS.map(([key, kind], i) => {
    const reached = owners.filter((p) => at(p, key) !== undefined);
    const row = { key, kind, n: reached.length, pctOfStart: pct(reached.length, base), pctOfPrev: null, lost: null, lostPct: null, medianHours: null, medianFrom: null };
    const ref = i === 0 ? null : (kind === 'main' ? prevMain : STEPS[i - 1][0]);
    if (ref) {
      const before = owners.filter((p) => at(p, ref) !== undefined);
      row.from = ref;
      row.pctOfPrev = pct(reached.length, before.length);
      row.lost = Math.max(0, before.length - reached.length);
      row.lostPct = before.length ? pct(row.lost, before.length) : null;
      const gaps = reached.map((p) => { const x = at(p, key); const y = at(p, ref); return typeof x === 'number' && typeof y === 'number' && x >= y ? (x - y) / 3600000 : NaN; });
      row.medianHours = round2(median(gaps)); row.medianFrom = gaps.filter((g) => Number.isFinite(g)).length;
    }
    if (kind === 'main') prevMain = key;
    return row;
  });
  const drops = steps.filter((s) => s.kind !== 'optional' && s.lost > 0 && s.lostPct !== null).sort((x, y) => y.lost - x.lost || y.lostPct - x.lostPct).slice(0, 3) // en personnes perdues : 1 sur 1 n'est pas « le plus gros abandon »
    .map((s) => ({ key: s.key, from: s.from, lost: s.lost, lostPct: s.lostPct }));
  const keys = new Set(owners.map((p) => p.key));
  const paidKeys = new Set(owners.filter((p) => at(p, 'paid') !== undefined).map((p) => p.key));
  const withMeet = [...events.meets.owners].filter((k) => keys.has(k));
  const withDone = [...events.meets.doneOwners].filter((k) => keys.has(k));
  const without = owners.filter((p) => !events.meets.owners.has(p.key) && at(p, 'request') !== undefined);
  return {
    owners: base, steps, drops,
    meeting: {
      owners: withMeet.length, done: withDone.length,
      paidAfterMeet: withMeet.filter((k) => paidKeys.has(k)).length, paidRateWithMeet: pct(withMeet.filter((k) => paidKeys.has(k)).length, withMeet.length),
      requestsWithoutMeet: without.length, paidRateWithoutMeet: pct(without.filter((p) => paidKeys.has(p.key)).length, without.length),
    },
    directPaidOwners: owners.filter((p) => paidKeys.has(p.key) && at(p, 'request') === undefined).length,
  };
}

// ── Bloc 4 : activité et fidélisation ───────────────────────────────────────────────────────────────────────────
function activity(all, b, events, now) {
  const ref = Math.min(now, b.to);
  const live = ref >= now - DAY; // les « inactifs » lisent lastSeenAt, qui n'existe que pour maintenant
  const known = all.filter((p) => p.createdAt !== null && p.createdAt < ref);
  const active = (days, role) => known.filter((p) => (!role || p.roles.has(role)) && p.sessions.some((s) => s.at >= ref - days * DAY && s.at < ref)).length;
  const byRole = (f) => ({ all: f(), owner: f('owner'), sitter: f('sitter'), walker: f('walker') });
  const idle = (days) => (live ? known.filter((p) => p.createdAt < ref - days * DAY && (p.lastSeenAt === null || p.lastSeenAt < ref - days * DAY)).length : null);
  const from = b.from === null ? ref - 90 * DAY : Math.max(b.from, ref - 90 * DAY);
  let sessions = 0; let users = 0; let days = 0;
  for (const p of known) {
    const mine = p.sessions.filter((s) => s.at >= from && s.at < ref);
    if (!mine.length) continue;
    users += 1; sessions += mine.length; days += new Set(mine.map((s) => parisDay(s.at))).size;
  }
  const cohort = known.filter((p) => inRange(p.createdAt, b));
  const back = (p, n) => (p.lastSeenAt !== null && p.lastSeenAt >= p.createdAt + n * DAY) || p.sessions.some((s) => s.at >= p.createdAt + n * DAY);
  const retention = RETENTION_DAYS.map((n) => {
    const cell = (role) => {
      const old = cohort.filter((p) => (!role || p.roles.has(role)) && p.createdAt <= now - n * DAY);
      return { eligible: old.length, back: old.filter((p) => back(p, n)).length, pct: pct(old.filter((p) => back(p, n)).length, old.length) };
    };
    return { day: n, ...byRole(cell) };
  });
  const ownerKeys = new Set(cohort.filter((p) => p.roles.has('owner')).map((p) => p.key));
  let once = 0; let many = 0; let same = 0; const gaps = [];
  for (const [key, list] of events.paidBy) {
    if (!ownerKeys.has(key)) continue;
    once += 1;
    if (list.length < 2) continue;
    many += 1;
    for (let i = 1; i < list.length; i += 1) gaps.push((list[i].at - list[i - 1].at) / DAY);
    const seen = new Set(); if (list.some((x) => (seen.has(x.provider) ? true : (seen.add(x.provider), false)))) same += 1;
  }
  return {
    reference: new Date(ref).toISOString(), sessionsKeptDays: 90,
    dau: byRole((r) => active(1, r)), wau: byRole((r) => active(7, r)), mau: byRole((r) => active(30, r)),
    inactive7: idle(7), inactive15: idle(15), inactive30: idle(30),
    neverBack: { n: cohort.filter((p) => p.createdAt <= now - DAY && !back(p, 1)).length, of: cohort.filter((p) => p.createdAt <= now - DAY).length },
    sessionsPerUser: users ? round2(sessions / users) : null, activeDaysPerUser: users ? round2(days / users) : null, activeUsers: users, sessions,
    retention,
    loyalty: { ownersPaid: once, ownersRepeat: many, repeatRate: pct(many, once), meanDaysBetween: gaps.length ? round2(gaps.reduce((s, x) => s + x, 0) / gaps.length) : null, sameProvider: same, ownersInCohort: ownerKeys.size },
  };
}

// ── Bloc 5 : rentabilité et publicité ───────────────────────────────────────────────────────────────────────────
function money(all, b, ds, events, f, rateOf, now) {
  const toEur = (amount, currency) => { const r = rateOf(currency); return r ? Number(amount) / r : null; };
  const rows = (ds.spend || []).filter((s) => {
    if (!okDay(s.day)) return false;
    const at = parisMidnight(s.day);
    if (!(at < b.to && (b.from === null || at >= b.from))) return false;
    if (f.country && String(s.country || '').toUpperCase() !== String(f.country).toUpperCase()) return false;
    if (f.city && norm(s.city) !== norm(f.city)) return false;
    if (f.district && norm(s.district) !== norm(f.district)) return false;
    if (f.campaign && norm(s.campaign) !== norm(f.campaign)) return false;
    if (f.adSource && norm(s.source) !== norm(f.adSource)) return false;
    if ((f.platform === 'ios' || f.platform === 'android') && s.platform && s.platform !== f.platform) return false;
    return true;
  });
  let total = 0; let installs = null; let clicks = null; const unknown = {}; const byCampaign = new Map(); const byCity = new Map(); const byDay = new Map();
  for (const s of rows) {
    const eur = toEur(s.amount, s.currency);
    if (eur === null) { unknown[s.currency] = (unknown[s.currency] || 0) + Number(s.amount); continue; }
    total += eur;
    if (Number.isFinite(Number(s.installs)) && s.installs !== null) installs = (installs || 0) + Number(s.installs);
    if (Number.isFinite(Number(s.clicks)) && s.clicks !== null) clicks = (clicks || 0) + Number(s.clicks);
    const add = (map, k) => { const o = map.get(k) || { spend: 0, installs: null }; o.spend += eur; if (s.installs !== null && s.installs !== undefined) o.installs = (o.installs || 0) + Number(s.installs); map.set(k, o); };
    add(byCampaign, s.campaign || '—'); add(byCity, [s.country || '', s.city || ''].join('|')); add(byDay, s.day);
  }
  const days = b.days || (rows.length ? new Set(rows.map((s) => s.day)).size : null);
  const month = parisDay(now).slice(0, 7);
  const monthSpend = (ds.spend || []).reduce((s, x) => (String(x.day).slice(0, 7) === month ? s + (toEur(x.amount, x.currency) || 0) : s), 0);
  const cohort = all.filter((p) => inRange(p.createdAt, b));
  const ownersNew = cohort.filter((p) => p.roles.has('owner'));
  // Nouveaux propriétaires par ville, et par pays pour une dépense sans ville (import de la régie : pays et région seulement).
  const cityOf = new Map(); for (const p of ownersNew) { for (const k of [[p.country, norm(p.city)].join('|'), `${p.country}|`]) cityOf.set(k, (cityOf.get(k) || 0) + 1); }
  let requests = 0; let paidBookings = 0; let revenue = 0; let gross = 0; const revUnknown = {};
  for (const p of all) {
    const e = events.ev.get(p.key);
    if (e && typeof e.request === 'number' && inRange(e.request, b)) requests += 1;
    for (const x of events.paidBy.get(p.key) || []) {
      if (!inRange(x.at, b)) continue;
      paidBookings += 1;
      const c = toEur(x.commission, x.currency);
      if (c === null) revUnknown[x.currency] = (revUnknown[x.currency] || 0) + x.commission; else { revenue += c; gross += toEur(x.total, x.currency) || 0; }
    }
  }
  const per = (n) => (total > 0 && n > 0 ? round2(total / n) : null);
  const has = rows.length > 0;
  return {
    currency: 'EUR', hasSpend: has, rows: rows.length,
    total: has ? round2(total) : null, perDay: has && days ? round2(total / days) : null, days, monthToDate: round2(monthSpend), month,
    unknownCurrencies: unknown,
    installs, clicks, costPerInstall: installs ? per(installs) : null,
    newPeople: cohort.length, costPerSignup: per(cohort.length), newOwners: ownersNew.length, costPerOwner: per(ownersNew.length),
    requests, costPerRequest: per(requests), paidBookings, costPerPaidBooking: per(paidBookings),
    revenue: round2(revenue), grossPaid: round2(gross), revenueUnknownCurrencies: revUnknown,
    roas: has && total > 0 ? round2(revenue / total) : null, net: has ? round2(revenue - total) : null,
    byCampaign: [...byCampaign].map(([campaign, o]) => ({ campaign, spend: round2(o.spend), installs: o.installs, costPerInstall: o.installs ? round2(o.spend / o.installs) : null })).sort((x, y) => y.spend - x.spend).slice(0, 40),
    byCity: [...byCity].map(([k, o]) => { const [country, city] = k.split('|'); const n = cityOf.get([String(country).toUpperCase(), norm(city)].join('|')) || 0; return { country, city, spend: round2(o.spend), installs: o.installs, newOwners: n, costPerOwner: n ? round2(o.spend / n) : null }; }).sort((x, y) => y.spend - x.spend).slice(0, 40),
    byDay: [...byDay].map(([day, o]) => ({ day, spend: round2(o.spend), installs: o.installs })).sort((x, y) => (x.day < y.day ? -1 : 1)),
  };
}

/** Tout l'onglet pour une période. */
function compute(ds, { period = '30d', from, to, filters = {}, now = new Date(), rateOf = () => null } = {}) {
  const nowMs = new Date(now).getTime();
  const b = periodBounds(period, now, from, to);
  const { people, byId } = buildPeople(ds);
  const everyone = [...people.values()];
  const all = everyone.filter((p) => matches(p, filters));
  const events = ownerEvents(ds, byId, nowMs);
  const one = (bounds) => ({
    acquisition: acquisition(all, bounds, ds, byId), funnel: funnel(all, bounds, events),
    activity: activity(all, bounds, events, nowMs), money: money(all, bounds, ds, events, filters, rateOf, nowMs),
  });
  const count = (list) => Object.entries(list.reduce((m, v) => { if (v) m[v] = (m[v] || 0) + 1; return m; }, {})).sort((x, y) => y[1] - x[1]);
  return {
    period: { key: b.key, fromDay: b.fromDay, toDay: b.toDay, days: b.days, timeZone: TZ, prev: b.prev ? { fromDay: b.prev.fromDay, toDay: b.prev.toDay } : null },
    filters,
    current: one(b),
    previous: b.prev ? one({ ...b.prev, days: b.days, key: b.key }) : null,
    options: {
      countries: count(everyone.map((p) => p.country)).map((x) => x[0]),
      cities: count(everyone.map((p) => p.city)).slice(0, 80).map((x) => x[0]),
      districts: count(everyone.map((p) => p.district)).slice(0, 80).map((x) => x[0]),
      versions: count(everyone.flatMap((p) => [...p.versions])).map((x) => x[0]).sort((x, y) => Number(y) - Number(x)).slice(0, 30),
      campaigns: [...new Set((ds.spend || []).map((s) => s.campaign).filter(Boolean))].sort().slice(0, 100),
      adSources: [...new Set((ds.spend || []).map((s) => s.source).filter(Boolean))].sort(),
    },
    people: everyone.length,
  };
}

module.exports = { compute, periodBounds, parisDay, parisMidnight, buildPeople, profileComplete, median, okDay, PERIODS, STEPS, RETENTION_DAYS };
