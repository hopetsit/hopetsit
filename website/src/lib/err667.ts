// 667 (LEO, 17/12/2026) — une erreur se dit dans la langue de la personne : réseau coupé, « Request failed (500) » et les
// textes techniques du navigateur deviennent une phrase simple. Le message du serveur est gardé quand il explique la cause.
import { ApiError } from "./api";
import { e667 } from "./i18n/err667";

export function errText667(e: unknown, lang: string, fallback: "err_generic" | "err_send" = "err_generic"): string {
  if (e instanceof ApiError) {
    if (e.status === 0) return e667(lang, "err_network");
    if (e.status >= 500 || !e.message || /^request failed/i.test(e.message)) return e667(lang, fallback);
    return e.message;
  }
  return e667(lang, fallback);
}
