"use client";

import type { ReactNode } from "react";
import { Mascotte } from "@/components/Logo";

/**
 * v556 — en-tête commun aux pages secondaires.
 * v562 — refonte minimaliste façon Apple (Daniel, 13/09) : fond blanc, titre
 * XXL centré, sous-titre gris, aucun halo ni trame. Une seule source de
 * vérité pour que les pages se ressemblent.
 */
export function PageHero({
  title,
  subtitle,
  badge,
  children,
  align = "center",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  children?: ReactNode;
  align?: "center" | "left";
}) {
  const centered = align === "center";
  // 14/12/2026 — identité officielle : panneau au dégradé orange de la marque, coins ronds, le chiot à droite
  // (au-dessus du titre sur téléphone). Titre en Poppins, blanc ; le sous-titre reste grand pour être bien lu.
  return (
    <section className="px-2 pt-2 sm:px-4 sm:pt-4" data-page-hero-1412="">
      <div className="hps-brand mx-auto flex max-w-[1360px] flex-col-reverse items-center justify-center gap-4 rounded-[28px] px-5 pb-9 pt-6 md:flex-row md:gap-12 md:rounded-[40px] md:px-12 md:py-14">
        <div className={"min-w-0 max-w-2xl " + (centered ? "text-center md:text-left" : "text-left")}>
          {badge && (
            <div className={"mb-4 flex " + (centered ? "justify-center md:justify-start" : "justify-start")}>
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-owner-dark">
                {badge}
              </span>
            </div>
          )}
          <h1 className="font-display text-[2.2rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-white md:text-[3.4rem]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-4 max-w-2xl text-[17px] font-medium leading-relaxed text-white md:text-xl">
              {subtitle}
            </p>
          )}
          {children && <div className={"mt-6 " + (centered ? "flex justify-center md:justify-start" : "")}>{children}</div>}
        </div>
        <Mascotte size={250} className="h-[112px] w-[112px] shrink-0 md:h-[240px] md:w-[240px]" />
      </div>
    </section>
  );
}

/** Titre de section secondaire (même style que l'accueil). */
export function SectionTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div className="text-center">
      <h2 className="font-display text-3xl font-bold tracking-[-0.02em] text-[#210702] md:text-5xl">{children}</h2>
      {sub && <p className="mx-auto mt-4 max-w-2xl text-lg text-[#6A3825]">{sub}</p>}
    </div>
  );
}

export default PageHero;
