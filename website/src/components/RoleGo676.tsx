"use client";

// 676 (LEO, 01/01/2027) — la réservation montrée peut être celle où je suis gardien alors que je suis connecté en propriétaire.
// Lire et écrire marchent toujours ; ouvrir ce dossier demande le bon profil : on propose d'y passer, puis on y va. Mêmes mots
// que l'app (chat_role676.dart). Même appel que le menu du compte (api.switchRole, non destructif).
import { useRef, useState } from "react";
import { switchRole } from "@/lib/api";
import { errText667 } from "@/lib/err667";
import { c676 } from "@/lib/i18n/chat676";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Role676 } from "@/lib/pair676";

export default function RoleGo676({ role, href, className, children }: { role: Role676; href: string; className?: string; children: React.ReactNode }) {
  const { t, lang } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    if (busy) return;
    setBusy(true); setErr("");
    try { await switchRole(role); window.location.assign(href); } catch (e) { setErr(errText667(e, lang)); setBusy(false); }
  };
  return (
    <>
      <button type="button" className={className} onClick={() => { setErr(""); ref.current?.showModal(); }} data-role-676={role}>{children}</button>
      <dialog ref={ref} aria-labelledby="role676-t" className={`k-${role} m-auto w-[min(420px,calc(100vw-32px))] rounded-[28px] bg-white p-5 text-left text-ink backdrop:bg-[#210702]/50`}>
        <h2 id="role676-t" className="font-display text-[21px] font-bold">{c676(lang, "c676_go_title")}</h2>
        <p className="mt-2 text-[15px] leading-relaxed">{c676(lang, "c676_go_body").replace("{you}", c676(lang, `c676_you_${role}`))}</p>
        {err && <p className="k667-alert mt-3" role="alert">{err}</p>}
        <button type="button" disabled={busy} className="k667-btn mt-4" onClick={() => void go()}>{c676(lang, `c676_go_${role}`)}</button>
        <button type="button" disabled={busy} className="mx-auto mt-1 block min-h-[48px] px-4 text-[15px] font-bold" onClick={() => ref.current?.close()}>{t("common_cancel")}</button>
      </dialog>
    </>
  );
}
