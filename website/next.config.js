// 27/09/2026 — LEO : un fichier JSON par langue (src/lib/i18n/generated/),
// régénéré depuis translations.ts à chaque `next build` / `next dev`, y compris
// sur Vercel. Le navigateur ne télécharge que la langue affichée.
const i18nSplit = require('./scripts/i18n-split.js');
i18nSplit.generate();
// 27/09/2026 — chaque page doit être dans un groupe de langue src/app/(xx)/.
i18nSplit.checkRouteGroups();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // 18/12/2026 (BOB) — plusieurs serveurs de travail en parallèle sur ce Mac : chacun son dossier de compilation
  // (NEXT_DIST_DIR=.next-xxx). Absent sur Vercel → « .next » comme toujours.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // 677 — année de la construction, la même dans la page fabriquée et dans le navigateur (lib/year677.ts : « © 2027 » en bas du site).
  env: { BUILD_YEAR_677: String(new Date().getFullYear()) },
  reactStrictMode: true,
  // 18/12/2026 — mode sombre : les couleurs écrites dans les composants reçoivent leur version sombre (website/dark1812/).
  webpack(config) {
    config.module.rules.push({ test: /\.tsx?$/, include: require('path').join(__dirname, 'src'), enforce: 'pre', use: [require.resolve('./dark1812/inline.js')] });
    return config;
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'hopetsit-backend.onrender.com' },
    ],
  },
  // v20.1 — toutes les pages publiques sont rendues côté client/static.
  // Le backend HoPetSit (Render) reste l'unique source de vérité pour
  // l'auth/booking/data; le site web sert de vitrine + login/dashboard.

  // v23.1 part 146 — headers forcés pour les fichiers `.well-known`.
  // Apple exige que `apple-app-site-association` soit servi avec
  //   Content-Type: application/json
  // SANS extension .json dans l'URL. Vercel/Next sinon devine MIME via
  // l'extension → octet-stream → iOS rejette → Universal Links morts.
  // Android `assetlinks.json` accepte tout content-type JSON mais on le
  // pin aussi par cohérence.
  // v23.1.267 — SEO/marketing : les chemins FR partagés (pubs, anciens liens)
  // n'existaient pas comme routes (le site est mono-URL avec switch de langue
  // client) → 404. On les redirige vers leur équivalent EN (308 permanent).
  // 31/10/2026 (BOB) — connexion Google sous www.hopetsit.com au lieu de
  // hopetsit.firebaseapp.com : proxy du gestionnaire d'auth Firebase (méthode
  // officielle « self-host / reverse proxy » de Firebase). Voir src/lib/firebase.ts.
  async rewrites() {
    return [
      { source: '/__/auth/:path*', destination: 'https://hopetsit.firebaseapp.com/__/auth/:path*' },
      { source: '/__/firebase/:path*', destination: 'https://hopetsit.firebaseapp.com/__/firebase/:path*' },
    ];
  },
  async redirects() {
    return [
      // v551 — l'APK (93 Mo) qui vivait dans public/ est retiré : il était
      // recopié dans CHAQUE déploiement Vercel et a rempli à lui seul les
      // 10 Go de stockage inclus (aucune page du site ne le référençait, et
      // il datait de la v401). Le lien direct est redirigé vers la page de
      // téléchargement officielle pour ne casser aucun partage passé.
      { source: '/HoPetSit.apk', destination: '/download', permanent: true },
      { source: '/tarifs', destination: '/pricing', permanent: true },
      { source: '/comment-ca-marche', destination: '/how-it-works', permanent: true },
      { source: '/telecharger', destination: '/download', permanent: true },
      { source: '/confidentialite', destination: '/privacy', permanent: true },
      { source: '/mentions-legales', destination: '/imprint', permanent: true },
    ];
  },

  async headers() {
    return [
      {
        source: '/.well-known/apple-app-site-association',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Cache-Control', value: 'public, max-age=3600' },
        ],
      },
      {
        source: '/.well-known/assetlinks.json',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Cache-Control', value: 'public, max-age=3600' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
