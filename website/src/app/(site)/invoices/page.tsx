"use client";

// v23.1 part 146 — Page "Mes factures". 664 (13/12, cahier de Daniel §4) — devient « Paiements et factures » : UN seul
// accès pour le portefeuille (gardien / promeneur, en lecture) et les factures. Liste en cartes : le tableau à 5 colonnes
// était rogné sur un téléphone.
// Backend renvoie du HTML imprimable (pas de PDF natif) — l'user fait
// Ctrl+P pour exporter en PDF depuis le navigateur. Même UX que l'app
// Flutter (qui génère le PDF localement via le package `pdf`).

import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import BackLink from "@/components/BackLink";
import { BillingPartyBlock } from "@/components/BillingInfoSection";
import { AppIcon } from "@/components/AppIcon";
import { ROLE_TONE_664 } from "@/components/Hub664";
import { money664 } from "@/lib/hubText664";
import { h664 } from "@/lib/i18n/hub664";
import { d620 } from "@/lib/i18n/dates620";
import {
  ApiError,
  getInvoiceHtmlUrl,
  getMyInvoices,
  getStoredUser,
  getWallet664,
  Invoice,
  type AuthRole,
  type WalletView664,
} from "@/lib/api";
import { date667 } from "@/lib/fmt667";
import { virement2112 } from "@/lib/i18n/virement2112";
import { Skeleton667 } from "@/components/Kit667";

export default function InvoicesPage() {
  const { t, lang } = useT();
  // v566 — facture dépliée : blocs « Émetteur » / « Client ».
  const [openId, setOpenId] = useState<string | null>(null);
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<AuthRole>("owner");
  const [wallet, setWallet] = useState<WalletView664 | null>(null);

  useEffect(() => {
    const me = getStoredUser();
    if (!me) {
      router.replace("/login?redirect=/invoices");
      return;
    }
    setRole(me.role);
    if (me.role !== "owner") void getWallet664().then(setWallet);
    (async () => {
      try {
        const list = await getMyInvoices();
        list.sort((a, b) =>
          new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
        );
        setInvoices(list);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          router.replace("/login");
          return;
        }
        setError(h664(lang, "refresh_fail"));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  function openInvoice(invoiceId: string) {
    const base = getInvoiceHtmlUrl(invoiceId);
    // v566 — la facture HTML suit la langue du site (9 langues côté serveur).
    const url = base ? `${base}&lang=${lang}` : null;
    if (!url) {
      // Pas de token -> session expirée : on renvoie au login plutôt que
      // de cliquer dans le vide.
      router.push("/login");
      return;
    }
    // v498 — Daniel : « le bouton télécharger PDF ne marche pas ». L'ancien
    // window.open(url, "_blank", "noopener,noreferrer") était ignoré par
    // certains navigateurs / bloqueurs de popup (3e arg = window features →
    // popup bloquée silencieusement). On ouvre via un <a target=_blank> (le
    // moyen le plus fiable), avec repli navigation même onglet si bloqué.
    try {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      window.location.href = url;
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 pb-28 pt-5 md:pt-12"><Skeleton667 label={t("common_loading")} blocks={[44, 60, 120, 120, 120]} /></div>
    );
  }

  const T = ROLE_TONE_664[role];
  const service = (raw?: string) => {
    const k = String(raw || "").toLowerCase();
    const w = d620(lang, `svc_${k === "pet_sitting" ? "house_sitting" : k}`);
    return !k || w.startsWith("svc_") ? "HoPetSit" : w;
  };
  const rows: [string, number][] = wallet ? [["w_held", wallet.pendingEscrowTotal], ["w_out", wallet.pendingAmount]] : [];

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-8 md:pt-12" data-money-664={role}>
      <div className="mb-5">
        <BackLink href="/bookings" label={h664(lang, "title")} />
      </div>

      <h1 className="font-display text-[28px] font-extrabold leading-tight text-[#210702] md:text-4xl">{h664(lang, "money")}</h1>

      {/* Portefeuille du gardien / promeneur : lu sur le serveur (GET /wallet) ; illisible = pas de carte, jamais un 0 inventé. */}
      {wallet && (
        <section className="mt-5 rounded-[22px] bg-white p-5" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }} data-wallet-664="">
          <h2 className="flex items-center gap-2 text-[15px] font-extrabold" style={{ color: T.dark }}><AppIcon name="wallet" size={18} color={T.dark} />{h664(lang, "wallet")}</h2>
          <p className="mt-2 font-display text-[34px] font-extrabold leading-none text-[#210702]">{money664(wallet.balance, wallet.currency, lang)}</p>
          <p className="mt-1 text-[14px] font-semibold text-[#5F2D1B]">{h664(lang, "w_free")}</p>
          {rows.filter(([, v]) => v > 0).map(([k, v]) => (
            <div key={k} className="mt-2.5 rounded-[14px] px-3.5 py-2.5 text-[15px] font-bold text-[#210702]" style={{ background: T.light }}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0">{h664(lang, k)}</span><span className="whitespace-nowrap font-extrabold">{money664(v, wallet.currency, lang)}</span>
              </p>
              {/* 21/12 (FLO) — l'argent du propriétaire n'est pas encore réglé : virement prévu, pas un échec. */}
              {k === "w_out" && wallet.nextTransferAt && (
                <p className="mt-1 text-[13px] font-semibold" style={{ color: T.dark }} data-virement-2112="">
                  {virement2112(lang, "planned", date667(wallet.nextTransferAt, lang, { year: false }))}
                  <span className="block font-medium text-[#5F2D1B]">{virement2112(lang, "why")}</span>
                </p>
              )}
            </div>
          ))}
          <Link href="/sitter-setup" className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-bold underline underline-offset-4" style={{ color: T.dark }}>{h664(lang, "w_bank")}</Link>
        </section>
      )}

      <h2 className="mt-7 font-display text-[21px] font-extrabold text-[#210702]">{h664(lang, "invoices")}</h2>
      <p className="mt-1 text-[14px] font-semibold text-[#5F2D1B]">
        {t("invoices_billing_hint")}{" "}
        <Link href="/profile#billing" className="font-bold underline underline-offset-2" style={{ color: T.dark }}>
          {t("billing_add_cta")}
        </Link>
      </p>

      {error && (
        <div className="mt-4 rounded-[18px] px-4 py-3 text-[15px] font-semibold" style={{ background: "#FFE2D0", color: "#902705" }} role="alert">
          {error}
        </div>
      )}

      {invoices.length === 0 ? (
        error ? null : (
        <div className="mt-4 rounded-[22px] bg-white px-5 py-9 text-center" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}>
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full" style={{ background: T.light }}><AppIcon name="invoice" size={26} color={T.main} /></span>
          <p className="mt-3 font-display text-[19px] font-extrabold text-[#210702]">{t("invoices_empty_title")}</p>
          <p className="mt-1 text-[15px] font-semibold text-[#5F2D1B]">{t("invoices_empty_sub")}</p>
        </div>
        )
      ) : (
        <ul className="mt-4 space-y-3">
          {invoices.map((inv) => (
            <li key={inv.id} className="rounded-[20px] bg-white p-4" style={{ boxShadow: "0 8px 24px -16px rgba(124,34,4,.28)" }}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[16px] font-extrabold leading-snug text-[#210702]">{service(inv.serviceType)}</p>
                  <p className="text-[14px] font-semibold text-[#5F2D1B]">{date667(inv.issuedAt, lang)}</p>
                  <p className="break-all text-[13px] font-semibold text-[#5F2D1B]">{inv.invoiceNumber}</p>
                </div>
                <p className="whitespace-nowrap text-[17px] font-extrabold text-[#210702]">{money664(Number(inv.total ?? inv.grossAmount ?? 0), inv.currency, lang)}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => openInvoice(inv.id)} className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[14px] font-bold text-white" style={{ background: T.main }}>
                  <AppIcon name="download" size={16} color="#fff" />{t("invoices_view_pdf")}
                </button>
                <button type="button" onClick={() => setOpenId(openId === inv.id ? null : inv.id)} aria-expanded={openId === inv.id} className="inline-flex min-h-[44px] items-center rounded-full px-4 text-[14px] font-bold" style={{ background: T.light, color: T.dark }}>
                  {t("invoices_details")}
                </button>
              </div>
              {openId === inv.id && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <BillingPartyBlock title={t("billing_issuer")} name={inv.providerName} billing={inv.issuerBilling} />
                  <BillingPartyBlock title={t("billing_customer")} name={inv.ownerName} billing={inv.customerBilling} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
