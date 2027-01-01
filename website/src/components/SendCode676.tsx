"use client";

// 676 (LEO, 01/01/2027, accord écrit de Daniel : « Oui, ajoute-les ») — « ENVOYER MON CODE À PAUL », comme l'app (send_code672.dart).
//   · propriétaire : un bouton sous son code, une confirmation (la réservation concernée, puis quand l'envoyer), et le serveur pose
//     une CARTE dans la conversation de la réservation. La réponse ne contient jamais le code ;
//   · la carte, dans le fil : les 4 chiffres, puis « Envoyé à Paul », « Valider la remise » (prestataire) ou « Remise validée ».
import { useState, type ReactNode } from "react";
import { AppIcon } from "@/components/AppIcon";
import { Confirm676 } from "@/components/Confirm676";
import { SignatureButton } from "@/components/SignatureButton";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { apiErrorCode, sendMyCode676, type Booking } from "@/lib/api";
import { e667 } from "@/lib/i18n/err667";
import { q676 } from "@/lib/i18n/demande676";
import { m677 } from "@/lib/i18n/mots677";
import { useT } from "@/lib/i18n/LanguageProvider";
import { putName677, putPet677 } from "@/lib/pet677";
import { codeCard676, codeStep676 } from "@/lib/sendCode676";

/** `when` = « Rex · demain · 9 h » : la réservation dont le code part. */
export function SendCode676({ booking, name, pet, when, secondary, className = "" }: { booking: Booking; name: string; pet: string; when: string; secondary?: boolean; className?: string }) {
  const { t, lang } = useT();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ good: boolean; text: string } | null>(null);
  if (!codeStep676(booking)) return null;
  const q = (k: string) => putPet677(putName677(q676(lang, k), "name", name, lang), pet, lang, true);
  const send = async () => {
    if (busy) return;
    setBusy(true); setSaid(null);
    try { await sendMyCode676(booking.id); trackSiteEvent("cta_click", { label: "resa_envoyer_code_676" }); setSaid({ good: true, text: q("send672_sent") }); } catch (e) {
      setSaid({ good: false, text: apiErrorCode(e) === "CODE_NOT_NEEDED" ? q("send672_not_now") : e667(lang, "err_generic") });
    } finally { setBusy(false); setAsk(false); }
  };
  return (
    <div className={className} data-envoyer-code-676="">
      <SignatureButton tone="owner" kind={secondary ? "secondary" : "primary"} icon="chat" label={q("send672_button")} loading={busy} onClick={() => { setSaid(null); setAsk(true); }} />
      {said && <p className={`mt-2 text-center ${said.good ? "k667-ok" : "k667-alert"}`} role={said.good ? "status" : "alert"}>{said.text}</p>}
      {ask && <Confirm676 role="owner" title={q("send672_confirm_title")} lines={[[pet, when].filter(Boolean).join(" · "), q("send672_confirm_body")]} yes={q("send672_confirm_yes")} no={t("common_cancel")} busy={busy} onYes={() => void send()} onNo={() => setAsk(false)} />}
    </div>
  );
}

/** La carte « code de remise » d'une conversation. `validate` = le bouton du prestataire vers sa réservation. */
export function CodeCard676({ message, mine, lang, validate }: { message: Parameters<typeof codeCard676>[0]; mine: boolean; lang: string; validate: (bookingId: string, code: string, label: string) => ReactNode }) {
  const c = codeCard676(message);
  if (!c) return null;
  const q = (k: string, v = "") => putName677(putPet677(q676(lang, k), c.pet, lang, mine), "name", v, lang);
  const back = c.step === "return", active = c.status === "active";
  const line = c.status === "used" ? q(back ? "send672_done_return" : "send672_done_pickup") : !active ? q("send672_replaced") : mine && c.provider ? q("send672_card_sent_to", c.provider) : "";
  // 677 — sans nom d'animal, le prestataire lit « Pour la remise de l’animal » (les deux phrases de l'app), jamais « ton animal ».
  const title = !c.pet && !mine ? m677(lang, back ? "send677_card_return_any" : "send677_card_pickup_any") : q(back ? "send672_card_return" : "send672_card_pickup");
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`} data-carte-code-676={c.status}>
      <div className="w-full max-w-[340px] overflow-hidden rounded-[24px] bg-white">
        <div className="px-4 py-3" style={{ background: "var(--k-tint)" }}>
          <p className="k667-eyebrow">{q("code672_eyebrow")}</p>
          <p className="font-display text-[16.5px] font-bold leading-snug text-ink">{title}</p>
        </div>
        <div className="p-4">
          {c.code && active && <p className="mb-3 text-center font-display text-[34px] font-extrabold leading-none tracking-[0.22em] text-ink" style={{ paddingLeft: "0.22em" }}>{c.code}</p>}
          {line && <p className="flex items-center gap-2 text-[14.5px] font-bold" style={{ color: "var(--k-deep)" }}><AppIcon name="check" size={17} color="var(--k-deep)" />{line}</p>}
          {active && !mine && c.bookingId && validate(c.bookingId, c.code, q(back ? "send672_validate_return" : "send672_validate_pickup"))}
        </div>
      </div>
    </div>
  );
}
