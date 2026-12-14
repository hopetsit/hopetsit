// 14/12/2026 — LOGO OFFICIEL (pack de Daniel) : le chiot au clin d'œil, en repère de carte. Le dessin n'est JAMAIS
// modifié (forme, proportions, expression, couleurs) et ne reçoit aucune bordure.
//   · <Logo />      : la tuile orange de l'app (coins arrondis), pour les en-têtes et les petites tailles ;
//   · <Mascotte />  : le chiot seul, sans fond, pour les grands visuels (accueil, bandeaux, écrans vides).
// Fichiers : /logo-app.svg et /mascotte.svg (nets à toutes les tailles, moins de 2 Ko), /logo.png pour le partage.

export function Logo({ size = 52, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo-app.svg"
      alt="HoPetSit logo"
      width={size}
      height={size}
      className={`rounded-[23.5%] ${className ?? ""}`}
      // v575 — quand une taille responsive est passée en classe, pas de style
      // inline (il gagnerait sur la classe et figerait la taille).
      style={className ? undefined : { width: size, height: size }}
    />
  );
}

/** Le chiot seul (fond transparent). Purement décoratif par défaut. */
export function Mascotte({ size = 160, className = "", alt = "", animated = true }: { size?: number; className?: string; alt?: string; animated?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/mascotte.svg"
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={size}
      height={size}
      draggable={false}
      className={`select-none ${animated ? "hps-mascotte" : ""} ${className}`}
    />
  );
}

// v575 — sur un écran de 360 px, logo + « HoPetSit » + drapeau + « S'inscrire » + menu doivent tenir.
export function LogoWithText({ size = 48 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 font-display font-bold text-ink md:gap-2.5">
      <Logo size={size} className="h-10 w-10 md:h-12 md:w-12" />
      <span className="text-[19px] tracking-[-0.03em] max-[400px]:text-[17px] md:text-[25px]">
        Ho<span className="text-[#E53715]">Pet</span>Sit
      </span>
    </span>
  );
}
