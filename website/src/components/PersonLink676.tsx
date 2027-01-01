"use client";

// 676 (LEO, 01/01/2027, accord écrit de Daniel) — « toucher la photo ou le nom ouvre la fiche » : la règle de l'app, sur le site.
// Sans identifiant ou sans rôle connu : le contenu, tel quel, sans lien.
import type { MouseEventHandler, ReactNode } from "react";
import Link from "@/components/SiteLink";
import { c3110 } from "@/lib/i18n/cand3110";
import type { Lang } from "@/lib/i18n/langs";

export const personHref676 = (role: string | null | undefined, id: string | null | undefined): string => {
  const r = String(role || "").toLowerCase(), i = String(id || "");
  return ["owner", "sitter", "walker"].includes(r) && /^[a-f0-9]{24}$/i.test(i) ? `/p/${r}/${i}` : "";
};
export function PersonLink676({ role, id, name, lang, className, children, onClick, plain = true }: {
  role?: string | null; id?: string | null; name: string; lang: string; className?: string; children?: ReactNode; onClick?: MouseEventHandler<HTMLAnchorElement>; /** sans fiche : montrer quand même le contenu */ plain?: boolean;
}) {
  const href = personHref676(role, id), label = `${c3110(lang as Lang, "profile")}${name ? ` · ${name}` : ""}`;
  if (!href) return plain ? <span className={className}>{children}</span> : null;
  return <Link href={href} onClick={onClick} className={className} aria-label={label} title={label} data-fiche-676={role || ""}>{children}</Link>;
}
