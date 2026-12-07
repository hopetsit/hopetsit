'use strict';
/**
 * 657 (07/12/2026, Daniel : « vérifier fluidité et chargement de l'app ») — TEMPS DE RÉPONSE DU SERVEUR, PAR ROUTE.
 *
 * Avant : aucune mesure côté serveur ; GET /bookings/my à 3 s a été trouvé à la main. Ici, chaque réponse est
 * chronométrée et rangée EN MÉMOIRE (rien en base, rien dans les journaux) par route normalisée
 * (« GET /bookings/:id ») : nombre d'appels, médiane, 95e centile et maximum sur 24 h glissantes.
 *
 * Coût : un chronomètre et une addition par requête. Mémoire plafonnée : 400 routes au plus, 24 tranches d'une heure
 * par route, 240 durées gardées par tranche (échantillon aléatoire au-delà) → moins de 20 Mo dans le pire cas.
 * Les chiffres repartent de zéro à chaque redémarrage du serveur (déploiement) : la lecture donne l'heure de départ.
 * Aucune donnée personnelle : ni identifiant, ni paramètre, ni adresse.
 * Coupe-circuit sans republier : PERF_STATS_657=off.
 */
const MAX_ROUTES = 400;
const HOURS = 24;
const SAMPLE = 240;
const HOUR_MS = 3600000;

const enabled = () => String(process.env.PERF_STATS_657 || '').toLowerCase() !== 'off';
const routes = new Map(); // « GET /bookings/my » → { hours: Map<heure, { n, max, sum, slow, samples[] }> }
let startedAt = new Date();

/** Chemin gabarit : sans requête, sans préfixe /api/v1, identifiants et valeurs remplacés. */
function normalizePath(raw) {
  let p = String(raw || '').split('?')[0].replace(/^\/api\/v\d+/i, '');
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.split('/').map((seg) => {
    if (!seg) return seg;
    if (/^:[A-Za-z_][A-Za-z0-9_]{0,30}\??$/.test(seg)) return seg; // nom de paramètre du gabarit (« :id », « :slug »)
    if (/^[a-f0-9]{24}$/i.test(seg)) return ':id';
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg)) return ':id';
    if (/^\d+$/.test(seg)) return ':n';
    if (seg.length > 32 || /@|%|=/.test(seg) || /\d{5,}/.test(seg)) return ':v';
    if (!/^[A-Za-z0-9_.-]+$/.test(seg)) return ':v';
    return seg;
  }).join('/');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p.length > 100 ? `${p.slice(0, 100)}…` : p;
}

function record(method, path, ms, status, now = Date.now()) {
  if (!Number.isFinite(ms) || ms < 0) return;
  const key = `${String(method || 'GET').toUpperCase()} ${path}`;
  let r = routes.get(key);
  if (!r) {
    // Plafond : une route inconnue de plus (robots, adresses inventées) tombe dans « autres ».
    if (routes.size >= MAX_ROUTES) { r = routes.get('* autres'); if (!r) { r = { hours: new Map() }; routes.set('* autres', r); } }
    else { r = { hours: new Map() }; routes.set(key, r); }
  }
  const h = Math.floor(now / HOUR_MS);
  let b = r.hours.get(h);
  if (!b) {
    b = { n: 0, max: 0, sum: 0, errors: 0, samples: [] };
    r.hours.set(h, b);
    for (const k of r.hours.keys()) if (k <= h - HOURS) r.hours.delete(k);
  }
  b.n += 1;
  b.sum += ms;
  if (ms > b.max) b.max = ms;
  if (status >= 500) b.errors += 1;
  if (b.samples.length < SAMPLE) b.samples.push(ms);
  else { const i = Math.floor(Math.random() * b.n); if (i < SAMPLE) b.samples[i] = ms; } // échantillon réservoir
}

function perfMiddleware657(req, res, next) {
  if (!enabled()) return next();
  const t0 = process.hrtime.bigint();
  res.on('finish', () => {
    try {
      // Route non trouvée (404 sans routeur) : rangée sous un seul nom, sinon chaque adresse inventée ferait une ligne.
      const matched = !!req.route;
      // ZOE 07/12 : le GABARIT de la route (« /public/providers/:slug ») plutôt que l'adresse appelée : un nom tiré de
      // l'adresse (lien public d'un gardien, jeton court) ne devient jamais une ligne, et 400 liens différents ne
      // remplissent pas le plafond à la place des vraies routes. Gabarit illisible (tableau, expression) : l'adresse
      // normalisée, comme avant.
      const tpl = matched && typeof req.route.path === 'string' ? `${req.baseUrl || ''}${req.route.path}` : null;
      const path = matched ? normalizePath(tpl || req.originalUrl || req.url) : '(adresse inconnue)';
      if (req.method === 'OPTIONS') return;
      record(req.method, path, Number(process.hrtime.bigint() - t0) / 1e6, res.statusCode);
    } catch (_) { /* jamais bloquant */ }
  });
  return next();
}

const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))] : 0);

/** Lecture : routes triées par 95e centile décroissant. `minCalls` écarte les routes appelées une ou deux fois. */
function snapshot({ limit = 50, minCalls = 1, now = Date.now() } = {}) {
  const h = Math.floor(now / HOUR_MS);
  const out = [];
  for (const [key, r] of routes) {
    let n = 0; let max = 0; let sum = 0; let errors = 0; const all = [];
    for (const [k, b] of r.hours) {
      if (k <= h - HOURS) continue;
      n += b.n; sum += b.sum; errors += b.errors; if (b.max > max) max = b.max;
      // Pondération : une tranche très chargée pèse plus que ses 240 durées gardées.
      const w = b.n / b.samples.length;
      for (const s of b.samples) all.push([s, w]);
    }
    if (n < minCalls) continue;
    all.sort((a, b2) => a[0] - b2[0]);
    const totalW = all.reduce((s, x) => s + x[1], 0);
    const wq = (p) => { let acc = 0; for (const [v, w] of all) { acc += w; if (acc >= p * totalW) return v; } return all.length ? all[all.length - 1][0] : 0; };
    const sp = key.indexOf(' ');
    out.push({
      route: key, method: key.slice(0, sp), path: key.slice(sp + 1), calls: n,
      medianMs: Math.round(wq(0.5)), p95Ms: Math.round(wq(0.95)), maxMs: Math.round(max), avgMs: Math.round(sum / n), errors5xx: errors,
    });
  }
  out.sort((a, b) => (b.p95Ms - a.p95Ms) || (b.calls - a.calls));
  const lim = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  return {
    enabled: enabled(),
    since: new Date(Math.max(startedAt.getTime(), now - HOURS * HOUR_MS)),
    serverStartedAt: startedAt,
    windowHours: HOURS,
    routes: out.length,
    calls: out.reduce((s, x) => s + x.calls, 0),
    items: out.slice(0, lim),
  };
}

const reset = () => { routes.clear(); startedAt = new Date(); }; // tests

module.exports = { enabled, perfMiddleware657, normalizePath, record, snapshot, reset, pct, MAX_ROUTES, SAMPLE };
