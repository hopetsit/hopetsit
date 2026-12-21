// 21/12/2026 (ADA, refonte admin V4) — fichiers statiques de l'admin : polices Poppins (licence OFL) et images
// officielles (logo, Rex). Liste FERMÉE : aucun autre fichier du dépôt n'est lisible par cette route.
// Même origine que /admin : la CSP (default-src 'self') les accepte sans rien ouvrir.
const path = require('path');
const express = require('express');

const DIR = path.join(__dirname, '..', '..', '..', 'admin_assets');
const FILES = new Set(['Poppins_400Regular.ttf', 'Poppins_700Bold.ttf', 'OFL.txt', 'logo.png', 'rex.png']);
const router = express.Router();

router.get('/:file', (req, res) => {
  const f = String(req.params.file || '');
  if (!FILES.has(f)) return res.status(404).end();
  res.setHeader('Cache-Control', 'public, max-age=604800');
  return res.sendFile(path.join(DIR, f), (err) => { if (err && !res.headersSent) res.status(404).end(); });
});

module.exports = router;
module.exports.FILES = FILES;
