'use strict';
/**
 * 27/12/2026 (BOB, ordre de Daniel « corrige que tout soit nickel ») — L'ADRESSE DU CLIENT, VUE PAR LE SERVEUR.
 *
 * Constat : en lisant l'en-tête `RateLimit-Remaining` depuis un même ordinateur, le serveur tenait PLUSIEURS compteurs
 * (596, 599, 492…) : les limites « par adresse » ne suivaient pas la personne. Le serveur est derrière le relais de
 * l'hébergeur (Cloudflare) ; avec `trust proxy = 1`, `req.ip` pouvait être l'adresse d'un relais.
 *
 * MESURÉ EN LIGNE le 27/12/2026 à 17 h 50 (route admin `client-ip-2712`, 8 demandes + 4 avec de faux en-têtes) :
 *   - la connexion au serveur vient d'une adresse PRIVÉE (relais interne de l'hébergeur) ;
 *   - X-Forwarded-For = « adresse du client, adresse du relais Cloudflare » ; avec `trust proxy = 1`, `req.ip` était
 *     donc l'adresse du RELAIS, qui change d'une demande à l'autre et que des inconnus partagent ;
 *   - CF-Connecting-IP = l'adresse du client, stable ; un CF-Connecting-IP envoyé par le client est REFUSÉ par le
 *     relais (403) ; un X-Forwarded-For envoyé par le client s'ajoute À GAUCHE de la chaîne (jamais à croire).
 *
 * RÈGLE (`resolveClientIp`) :
 *   1. on part de la connexion ; si elle est privée, on remonte X-Forwarded-For de DROITE à GAUCHE en sautant les
 *      adresses privées : la première adresse publique est le « dernier relais », écrit par l'hébergeur ;
 *   2. si ce dernier relais est un relais Cloudflare et que CF-Connecting-IP est une adresse valable → c'est elle ;
 *   3. sinon → le dernier relais (comportement d'avant : rien n'est cru sur parole).
 * `clientIpMiddleware2712` pose cette adresse dans `req.ip` : limites, journal d'audit, mesure du site, preuves de
 * consentement lisent tous `req.ip`. Coupe-circuit sans republier : CLIENT_IP_2712=off.
 */
const net = require('net');

// Plages publiées par Cloudflare (https://www.cloudflare.com/ips-v4 et /ips-v6), relues le 27/12/2026.
const CLOUDFLARE_V4 = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20',
  '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22'];
const CLOUDFLARE_V6 = ['2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32', '2a06:98c0::/29', '2c0f:f248::/32'];
const PRIVATE_V4 = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8', '169.254.0.0/16', '100.64.0.0/10'];
const PRIVATE_V6 = ['::1/128', 'fc00::/7', 'fe80::/10'];

const blockList = (v4, v6) => {
  const bl = new net.BlockList();
  v4.forEach((c) => { const [a, n] = c.split('/'); bl.addSubnet(a, Number(n), 'ipv4'); });
  v6.forEach((c) => { const [a, n] = c.split('/'); bl.addSubnet(a, Number(n), 'ipv6'); });
  return bl;
};
const CLOUDFLARE = blockList(CLOUDFLARE_V4, CLOUDFLARE_V6);
const PRIVATE = blockList(PRIVATE_V4, PRIVATE_V6);

/** Adresse nettoyée (« ::ffff:1.2.3.4 » → « 1.2.3.4 ») ou '' si ce n'est pas une adresse. */
const cleanIp = (value) => {
  let ip = String(value == null ? '' : value).trim();
  if (ip.length > 64) return '';
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) ip = mapped[1];
  return net.isIP(ip) ? ip : '';
};
const inList = (list, ip) => { const c = cleanIp(ip); if (!c) return false; return list.check(c, net.isIP(c) === 6 ? 'ipv6' : 'ipv4'); };
const isCloudflare = (ip) => inList(CLOUDFLARE, ip);
const isPrivate = (ip) => inList(PRIVATE, ip);
/** 'privée' | 'relais' (Cloudflare) | 'publique' | 'illisible' */
const classify = (ip) => { if (!cleanIp(ip)) return 'illisible'; if (isPrivate(ip)) return 'privée'; if (isCloudflare(ip)) return 'relais'; return 'publique'; };

const header = (req, name) => { const v = req && req.headers ? req.headers[name] : ''; return String(Array.isArray(v) ? v.join(',') : (v || '')); };
/** La chaîne X-Forwarded-For, de la plus lointaine à la plus proche (ordre de l'en-tête), 12 entrées au plus. */
const forwardedChain = (req) => header(req, 'x-forwarded-for').split(',').map((s) => s.trim()).filter(Boolean).slice(-12);

/** Ce que le serveur reçoit pour CETTE demande (route de contrôle réservée à l'admin). */
const snapshot = (req) => {
  const chain = forwardedChain(req);
  const socket = (req.socket && req.socket.remoteAddress) || '';
  const tag = (ip) => ({ ip: String(ip || '').slice(0, 64), kind: classify(ip) });
  const cf = cleanIp(header(req, 'cf-connecting-ip'));
  return {
    retained: tag(req.ip),
    // 'relais' : adresse dite par Cloudflare ; 'chaîne' : dernier relais ; null : correction coupée.
    source: req.ipSource2712 || null,
    before: req.ipBefore2712 ? tag(req.ipBefore2712) : null,
    // Le relais et la chaîne disent-ils la même chose ? (l'entrée juste avant le relais = CF-Connecting-IP)
    agrees: cf ? cleanIp(chain[chain.length - 2]) === cf : null,
    socket: tag(socket),
    forwardedFor: chain.map(tag),
    cfConnectingIp: header(req, 'cf-connecting-ip') ? tag(header(req, 'cf-connecting-ip')) : null,
    trueClientIp: header(req, 'true-client-ip') ? tag(header(req, 'true-client-ip')) : null,
    cfRay: Boolean(header(req, 'cf-ray')),
    viaRender: Boolean(header(req, 'render-proxy-ttl') || header(req, 'rndr-id')),
  };
};

/** Le dernier relais : première adresse publique en remontant de la connexion vers le client. */
const lastHop = (req) => {
  const socket = cleanIp(req && req.socket && req.socket.remoteAddress);
  let hop = socket;
  if (!socket || isPrivate(socket)) {
    const chain = forwardedChain(req);
    for (let i = chain.length - 1; i >= 0; i -= 1) {
      const ip = cleanIp(chain[i]);
      if (!ip) break; // entrée illisible : on s'arrête là
      hop = ip;
      if (!isPrivate(ip)) break;
    }
  }
  return hop;
};

/** L'adresse de la personne : { ip, source: 'relais' (dite par Cloudflare) | 'chaîne' (dernier relais) }. */
const resolveClientIp = (req) => {
  const hop = lastHop(req);
  const cf = cleanIp(header(req, 'cf-connecting-ip'));
  if (cf && hop && isCloudflare(hop)) return { ip: cf, source: 'relais' };
  return { ip: hop, source: 'chaîne' };
};

const enabled = () => String(process.env.CLIENT_IP_2712 || '').trim().toLowerCase() !== 'off';

/** À monter juste après `app.set('trust proxy', 1)`, avant toute limite et toute route. Jamais bloquant. */
const clientIpMiddleware2712 = (req, res, next) => {
  try {
    const before = req.ip;
    req.ipBefore2712 = before;
    if (enabled()) {
      const { ip, source } = resolveClientIp(req);
      req.ipSource2712 = source;
      if (ip && ip !== before) Object.defineProperty(req, 'ip', { value: ip, configurable: true, enumerable: true, writable: false });
    }
  } catch (_) { /* req.ip garde sa valeur d'avant */ }
  next();
};

module.exports = { cleanIp, classify, isCloudflare, isPrivate, forwardedChain, snapshot, lastHop, resolveClientIp, clientIpMiddleware2712, CLOUDFLARE_V4, CLOUDFLARE_V6 };
