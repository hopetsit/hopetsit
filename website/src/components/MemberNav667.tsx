"use client";

// 17/12/2026 (LEO) — LE MENU DE L'APP, SUR LE SITE, AU TÉLÉPHONE : les cinq mêmes destinations, dans le même ordre (Accueil,
// Chat, PawMap, Réservations, Profil), à la couleur du rôle. Seulement pour une personne connectée, seulement dans son
// espace, jamais là où une action est en bas de l'écran (conversation ouverte, paiement, publication, choix d'un candidat)
// ni sur la carte (elle a ses propres commandes). Sur ordinateur, le menu du haut et celui du tableau de bord suffisent.
import Link from "@/components/SiteLink";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { useAuth } from "@/lib/useAuth";
import { useT } from "@/lib/i18n/LanguageProvider";
import { ds667 } from "@/lib/i18n/design667";
import { ACTIONS_EVENT_664, readActionCount664 } from "@/lib/hubCount664";

/** Pages de l'espace connecté (toutes hors référencement : X-Robots-Tag noindex, src/middleware.ts). */
export const MEMBER_PATH_667 = /^\/(dashboard|bookings|chat|profile|posts|application|boutique|pawpoints|friends|family|invoices|pets|sitter-setup|search|map|walk|wallet|subscription|notifications|paw-spot|book|pay|kyc-complete)(\/|$)/;
const BAR = /^\/(dashboard|bookings|chat|profile|posts|boutique|pawpoints|friends|family|invoices|pets|sitter-setup|search|wallet|subscription|notifications|paw-spot)\/?$/;

export function MemberNav667() {
  const { lang } = useT();
  const { user, ready } = useAuth();
  const path = usePathname() || "";
  const [actions, setActions] = useState(0);
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    const read = () => setActions(readActionCount664(user));
    read();
    window.addEventListener(ACTIONS_EVENT_664, read);
    return () => window.removeEventListener(ACTIONS_EVENT_664, read);
  }, [user]);
  // Conversation ouverte : le champ de saisie prend le bas de l'écran (événement posé par lib/openConversation664).
  useEffect(() => {
    const on = (e: Event) => setTalking(!!(e as CustomEvent<string>).detail);
    window.addEventListener("hps:conversation-667", on);
    return () => window.removeEventListener("hps:conversation-667", on);
  }, []);
  const shown = ready && !!user && BAR.test(path) && !(path.startsWith("/chat") && talking);
  useEffect(() => {
    const root = document.documentElement;
    if (shown) root.dataset.barre667 = "1"; else delete root.dataset.barre667;
    return () => { delete root.dataset.barre667; };
  }, [shown]);
  if (!shown) return null;
  const tabs: { href: string; icon: AppIconName | "rex"; label: string; on: boolean; badge?: number }[] = [
    { href: "/dashboard", icon: "home", label: ds667(lang, "tab_home"), on: path.startsWith("/dashboard") },
    { href: "/chat", icon: "chat", label: ds667(lang, "tab_chat"), on: path.startsWith("/chat") },
    { href: "/map", icon: "rex", label: ds667(lang, "tab_map"), on: false },
    { href: "/bookings", icon: "calendar", label: ds667(lang, "tab_book"), on: path.startsWith("/bookings") || path.startsWith("/invoices"), badge: actions },
    { href: "/profile", icon: "profile", label: ds667(lang, "tab_profile"), on: /^\/(profile|boutique|pawpoints|pets|friends|family|sitter-setup|wallet|subscription|notifications|paw-spot)/.test(path) },
  ];
  return (
    <nav className="k667-nav" aria-label={ds667(lang, "tab_home")} data-barre-667="">
      {tabs.map((x) => (
        <Link key={x.href} href={x.href} aria-current={x.on ? "page" : undefined}>
          {x.icon === "rex"
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src="/mascotte.svg" alt="" width={30} height={30} aria-hidden="true" />
            : <AppIcon name={x.icon} size={23} color="currentColor" />}
          <span>{x.label}</span>
          {!!x.badge && <b className="k667-count">{x.badge}</b>}
        </Link>
      ))}
    </nav>
  );
}

export default MemberNav667;
