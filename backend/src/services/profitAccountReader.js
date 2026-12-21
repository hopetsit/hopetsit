'use strict';

/**
 * 21/12/2026 (FLO, Daniel : « mets à jour l'admin ») — LECTURE SEULE du 2e compte Airwallex « HoPetSit Benefices ».
 *
 * La clé API du serveur (AIRWALLEX_CLIENT_ID / AIRWALLEX_API_KEY) est liée au compte des PAIEMENTS : elle ne lit pas le
 * solde d'un autre compte. Pour afficher le solde des bénéfices, une 2e clé « scoped » est nécessaire, liée UNIQUEMENT
 * au compte HoPetSit Benefices, avec deux permissions en lecture (doc Airwallex « Manage API keys » + « Retrieve
 * account wallet information ») :
 *   AIRWALLEX_PROFIT_CLIENT_ID / AIRWALLEX_PROFIT_API_KEY  — Balances : lecture ; Wallet info : lecture. Rien d'autre.
 * ⚠️ NE PAS ajouter le compte Bénéfices à la clé actuelle des paiements : une clé liée à plusieurs comptes exige
 * l'en-tête x-login-as sur CHAQUE appel (doc Airwallex), tous les appels actuels du serveur casseraient.
 *
 * Aucune écriture : seulement GET /api/v1/balances/current et GET /api/v1/account/wallet_info. Résultat mis en cache
 * 60 s. Illisible = { ok:false, error } : l'admin affiche « Inconnu », jamais 0.
 */

const BASE_URL = () => process.env.AIRWALLEX_BASE_URL || 'https://api-demo.airwallex.com';
const CACHE_MS = 60 * 1000;

let _tok = null; let _tokExp = 0; let _cache = null;
function _reset() { _tok = null; _tokExp = 0; _cache = null; }

function configured(env = process.env) {
  return !!(String(env.AIRWALLEX_PROFIT_CLIENT_ID || '').trim() && String(env.AIRWALLEX_PROFIT_API_KEY || '').trim());
}

async function token() {
  if (_tok && Date.now() < _tokExp - 60000) return _tok;
  const res = await fetch(`${BASE_URL()}/api/v1/authentication/login`, {
    method: 'POST',
    headers: { 'x-client-id': String(process.env.AIRWALLEX_PROFIT_CLIENT_ID).trim(), 'x-api-key': String(process.env.AIRWALLEX_PROFIT_API_KEY).trim(), 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`connexion refusée par Airwallex (${res.status})`);
  const d = await res.json();
  _tok = d.token; _tokExp = d.expires_at ? new Date(d.expires_at).getTime() : Date.now() + 25 * 60000;
  return _tok;
}

async function get(path) {
  const res = await fetch(`${BASE_URL()}${path}`, { method: 'GET', headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' } });
  const text = await res.text();
  let data = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
  if (!res.ok) throw new Error(`lecture refusée par Airwallex (${res.status}${data && data.code ? ` ${data.code}` : ''})`);
  return data;
}

/**
 * @returns {Promise<{ configured:boolean, ok:boolean, balances:Array<{currency,available,total}>|null,
 *   walletNumberMasked:string|null, walletNumber:string|null, walletName:string|null, error:string|null, at:string }>}
 */
async function readProfitAccount({ force = false } = {}) {
  if (!configured()) {
    return { configured: false, ok: false, balances: null, walletNumber: null, walletNumberMasked: null, walletName: null, error: 'clé de lecture du compte Bénéfices non configurée', at: new Date().toISOString() };
  }
  if (!force && _cache && Date.now() - _cache.t < CACHE_MS) return _cache.v;
  const out = { configured: true, ok: false, balances: null, walletNumber: null, walletNumberMasked: null, walletName: null, error: null, at: new Date().toISOString() };
  try {
    const b = await get('/api/v1/balances/current');
    const items = Array.isArray(b) ? b : (b && Array.isArray(b.items) ? b.items : []);
    out.balances = items
      .map((i) => ({ currency: String(i.currency || '').toUpperCase(), available: Number(i.available_amount), total: Number(i.total_amount) }))
      .filter((i) => i.currency && Number.isFinite(i.available));
    out.ok = true;
  } catch (e) { out.error = String(e.message || e).slice(0, 200); }
  try {
    const w = await get('/api/v1/account/wallet_info');
    if (w && w.account_number) {
      out.walletNumber = String(w.account_number);
      out.walletNumberMasked = `****${out.walletNumber.slice(-4)}`;
      out.walletName = w.account_name ? String(w.account_name) : null;
    }
  } catch (e) { if (!out.error) out.error = `numéro Airwallex Pay illisible : ${String(e.message || e).slice(0, 160)}`; }
  _cache = { t: Date.now(), v: out };
  return out;
}

module.exports = { readProfitAccount, configured, _reset };
