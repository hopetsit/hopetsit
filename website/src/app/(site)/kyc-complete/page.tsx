"use client";

import Link from "@/components/SiteLink";
import { useT } from "@/lib/i18n/LanguageProvider";
import { Rex667 } from "@/components/Kit667";

/**
 * v510 — page de retour de la vérification d'identité Didit.
 * Didit redirige ici à la fin du parcours (callback). Deux cas :
 *  - Dans l'APP : la WebView KYC intercepte toute navigation dont l'URL
 *    contient « complete » et se ferme AVANT de charger cette page
 *    (kyc_verification_screen.dart) — donc cette page n'y est jamais vue.
 *  - Dans un NAVIGATEUR : on affiche une confirmation propre.
 */
export default function KycCompletePage() {
  const { t } = useT();
  return (
    <div className="mx-auto max-w-md px-4 py-12 text-center">
      <Rex667 pose="happy" size={140} eager className="mx-auto" />
      <h1 className="mt-5 font-display text-2xl font-extrabold text-ink">
        {t("kyccb_title")}
      </h1>
      <p className="mt-3 text-sm text-ink-muted">{t("kyccb_body")}</p>
      <Link
        href="/dashboard"
        className="k667-btn mt-6"
      >
        {t("kyccb_back")}
      </Link>
    </div>
  );
}
