'use strict';
/**
 * 27/12/2026 (BOB, ordre de Daniel « corrige que tout soit nickel ») — CONTRÔLE de l'adresse du client vue par le serveur.
 *   GET /admin/client-ip-2712 → pour CETTE demande : l'adresse retenue par le serveur (celle que comptent les limites),
 *   la chaîne X-Forwarded-For, l'adresse de la connexion et les en-têtes posés par le relais de l'hébergeur.
 * Lecture seule, réservée à l'admin : ce sont les adresses de l'admin lui-même. À relire après tout changement
 * d'hébergement : si « retained » est un relais, les limites ne suivent plus la personne.
 */
const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const requireAdmin = [requireAuth, requireRole('admin')];

router.get('/', requireAdmin, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ at: new Date().toISOString(), ...require('../utils/clientIp2712').snapshot(req) });
});

module.exports = router;
