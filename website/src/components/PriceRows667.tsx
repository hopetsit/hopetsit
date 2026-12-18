// 667 — « Prix du service 56,00 € · Animal supplémentaire × 1 + 5,00 € · Frais de service 12,20 € » : mêmes lignes à la réservation
// directe, avant de payer et dans le détail d'une réservation. Rien sans supplément. Montants du serveur (lib/extraPets667).
import { money667 } from "@/lib/fmt667";
import { x667, type Extra667, type PriceRow667 } from "@/lib/extraPets667";

export function PriceRows667({ rows, extra, currency, lang, className = "" }: { rows: PriceRow667[]; extra: Extra667 | null; currency: string; lang: string; className?: string }) {
  if (!extra || !rows.length) return null;
  const label = { service: x667(lang, "xpet_service"), extra: x667(lang, "xpet_line", extra.count), fee: x667(lang, "l_fee") };
  return (
    <dl className={`space-y-1 text-[15px] leading-snug ${className}`} data-animal-en-plus-667={extra.count}>
      {rows.map((r) => (
        <div key={r.key} className="flex items-baseline justify-between gap-3" data-ligne-667={r.key}>
          <dt className="min-w-0 font-semibold">{label[r.key]}</dt>
          <dd className="whitespace-nowrap font-bold tabular-nums">{r.key === "extra" ? "+ " : ""}{money667(r.amount, currency, lang, { cents: true })}</dd>
        </div>
      ))}
    </dl>
  );
}
