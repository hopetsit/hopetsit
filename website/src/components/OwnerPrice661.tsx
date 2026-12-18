// 661 (prompt de Daniel du 09/12/2026, §5) — récapitulatif « Prix de la prestation · Frais de service · Total à payer »
// affiché DÈS la saisie d'un montant dans un formulaire de publication du site (même calcul que l'app : lib/ownerPrice661).
// Rien sans montant : le formulaire reste exactement comme avant.
import { money661, ownerPrice661, parseAmount661 } from "@/lib/ownerPrice661";
import { x661 } from "@/lib/i18n/prix661";

export function OwnerPriceSummary661({ raw, currency, lang }: { raw: string; currency: string; lang: string }) {
  const op = ownerPrice661(parseAmount661(raw), currency);
  if (!op) return null;
  const row = (label: string, v: number, strong = false) => (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? "mt-1 border-t border-[#FFD5BB] pt-1.5" : ""}`}>
      <span className={strong ? "font-extrabold text-[#210702]" : "text-[#6A3825]"}>{label}</span>
      <span className={`whitespace-nowrap tabular-nums ${strong ? "font-extrabold text-[#210702]" : "font-semibold text-[#210702]"}`}>{money661(v, op.currency, lang)}</span>
    </div>
  );
  return (
    <div className="mt-2 rounded-xl bg-[#FFF5EB] px-3 py-2 text-[13px] leading-snug" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-testid="owner-price-661" aria-live="polite">
      {row(x661(lang, "row_price"), op.price)}
      {row(x661(lang, "row_fee"), op.fee)}
      {row(x661(lang, "row_total"), op.total, true)}
      <p className="mt-1 text-[12px] text-[#6A3825]">{x661(lang, "note")}</p>
    </div>
  );
}

export default OwnerPriceSummary661;
