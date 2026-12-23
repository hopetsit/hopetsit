const pino = require('pino');
const { REDACT, maskUrl, maskError } = require('./logRedact2312');

const isProd = process.env.NODE_ENV === 'production';
const level = process.env.LOG_LEVEL || (isProd ? 'info' : 'debug');

// 23/12/2026 (BOB) — plus aucun jeton dans le journal. `redact` masque les en-têtes secrets des requêtes
// journalisées (Authorization, Cookie, clés, signatures) ; et toute ligne qui écrit une adresse sous `path`, `url`
// ou `originalUrl` passe par maskUrl (jeton en paramètre, lien signé). Les mêmes réglages pour les DEUX modes
// ci-dessous, hérités par le journal des requêtes (app.js). Quoi et pourquoi : utils/logRedact2312.js.
// `err` : la fiche d'erreur habituelle de pino, où l'on masque seulement ce qu'une erreur recopie d'une adresse
// (lien signé mal encodé). Ce qui n'est pas une erreur est rendu tel quel, sans y toucher.
const errorCard = (err) => {
  const card = pino.stdSerializers.err(err);
  return card === err ? card : maskError(card);
};
const secretsMasked = {
  redact: REDACT,
  serializers: { path: maskUrl, url: maskUrl, originalUrl: maskUrl, err: errorCard },
};

const logger = pino(
  isProd
    ? { level, ...secretsMasked }
    : {
        level,
        ...secretsMasked,
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss.l',
            ignore: 'pid,hostname',
          },
        },
      }
);

module.exports = logger;
