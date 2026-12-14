/**
 * Logo PawMap. 14/12/2026 (identité officielle de Daniel) : c'est le chiot HoPetSit, qui EST un repère de carte. Il
 * remplace la « patte-pin » à l'œil et aux quatre doigts. Mêmes propriétés qu'avant : aucune page à changer.
 *   <PawMapLogo size={56} />            → statique
 *   <PawMapLogo size={96} animated />   → il respire doucement (arrêté si « moins d'animations »)
 */
export function PawMapLogo({
  size = 56,
  animated = false,
  className = "",
  title = "PawMap",
}: {
  size?: number;
  animated?: boolean;
  className?: string;
  /** Texte accessible ; `null` rend le logo purement décoratif. */
  title?: string | null;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/mascotte.svg"
      width={size}
      height={size}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      draggable={false}
      className={`select-none ${animated ? "hps-mascotte" : ""} ${className}`}
    />
  );
}

export default PawMapLogo;
