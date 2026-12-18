"use client";

// 18/12/2026 (NAV, refonte 668) — L'EN-TÊTE COMMUN du site (maquettes 01 / 02 / 03 du paquet de Daniel).
//   ≥ 1280 px : logo · Découvrir ▾ · Tarifs · PawMap · Boutique · [Communauté ▾] · Aide ▾ · langue · Connexion ·
//               Proposer mes services ▾   (connecté : langue · cloche · compte ▾)
//   Visiteur < 1280 px (BOB, 18/12 — accès prioritaire, « les propriétaires publient ») :
//               logo · [langue ≥ 768 px] · Connexion (icône) · « Publier » (bouton plein) · ☰ ;
//               « Proposer mes services » passe dans le tiroir.
//   Connecté < 1280 px : logo · [langue · compte ≥ 768 px] · cloche · ☰ — sous 768 px la langue et le compte sont
//               dans le tiroir.
// Contenu (quels liens, pour qui) : model668.ts. Textes : lib/i18n/nav668.ts (9 langues) + les clés existantes du site.
// La cloche (et le temps réel) ne se charge QUE pour une personne connectée : rien de plus pour un visiteur.
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "@/components/SiteLink";
import { Logo } from "@/components/Logo";
import { AppIcon } from "@/components/AppIcon";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n/langs";
import { n668 } from "@/lib/i18n/nav668";
import { useAuth } from "@/lib/useAuth";
import { ACTIONS_EVENT_664, readActionCount664 } from "@/lib/hubCount664";
import { Chevron668, Dropdown668 } from "./Disclosure668";
import { MenuLink668, POP_668 } from "./Parts668";
import { LangMenu668 } from "./Lang668";
import { OfferMenu668 } from "./Offer668";
import { AccountMenu668 } from "./Account668";
import { Drawer668 } from "./Drawer668";
import { ThemeToggle1812 } from "@/components/ThemeToggle1812";
import { stayOnForm1011 } from "./stayOnForm668";
import { isCurrent668, navModel668, type Item668 } from "./model668";

const Bell668 = dynamic(() => import("./Bell668"), {
  ssr: false,
  loading: () => <span aria-hidden="true" className="block h-11 w-11" />,
});

const TOP = "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[15px] font-extrabold transition-colors duration-100 motion-reduce:transition-none";
const topClass = (on: boolean) => `${TOP} ${on ? "bg-[#ffeadc] text-[#a82e06]" : "text-[#2b1712] hover:bg-[#fff1e6]"}`;

function TopLink({ item, pathname, icon }: { item: Item668; pathname: string; icon?: boolean }) {
  const on = isCurrent668(item, pathname);
  return (
    <Link href={item.href} aria-current={on ? "page" : undefined} data-nav668={item.key} className={topClass(on)}
      onClick={item.stayOnForm ? stayOnForm1011 : undefined}>
      {icon && <AppIcon name={item.icon} size={19} color={item.color} />}
      {item.label}
    </Link>
  );
}

function TopMenu({ id, label, items, pathname }: { id: string; label: string; items: Item668[]; pathname: string }) {
  const on = items.some((i) => isCurrent668(i, pathname));
  return (
    <Dropdown668
      id={`nav668-${id}`}
      testId={id}
      align="left"
      triggerClass={(open) => topClass(on || open)}
      trigger={(open) => (<>{label}<Chevron668 open={open} /></>)}
      panelClass={`${POP_668} w-[min(320px,calc(100vw-16px))]`}
    >
      {(close) => (
        <div className="flex flex-col gap-0.5">
          {items.map((it) => <MenuLink668 key={it.key} item={it} current={isCurrent668(it, pathname)} onPick={close} />)}
        </div>
      )}
    </Dropdown668>
  );
}

export function Header668() {
  const { t, lang } = useT();
  const pathname = usePathname() || "";
  const { user, ready } = useAuth();
  const [actions664, setActions664] = useState(0);
  useEffect(() => {
    const read = () => setActions664(readActionCount664(user));
    read();
    window.addEventListener(ACTIONS_EVENT_664, read);
    return () => window.removeEventListener(ACTIONS_EVENT_664, read);
  }, [user]);

  const role = ready && user ? user.role : null;
  const m = navModel668({ lang: lang as Lang, role, pathname, t });
  const n = (k: string) => n668(lang as Lang, k);

  return (
    <header className="sticky top-0 z-[1600] border-b border-[#ffe3d1] bg-cream/80 backdrop-blur-xl" data-nav668-header={role || "visitor"}>
      {/* 08/10 (Daniel) — z-[1600] : au-dessus de la PawMap (contrôles Leaflet 1000, feuille 1500), sous les fenêtres (2000+). */}
      <div className="mx-auto flex h-14 max-w-[1360px] items-center gap-1.5 px-2.5 sm:gap-2 sm:px-4 xl:h-[72px] xl:gap-4 xl:px-6">
        {/* Logo officiel + « HoPetSit », « Pet » en orange (même dessin que LogoWithText) ; un cran plus petit sous
            360 px pour que « Publier » tienne dans les 9 langues à 320 px. */}
        <Link href="/" className="flex min-h-[44px] shrink-0 items-center" aria-label="HoPetSit" data-nav668="home">
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-ink min-[360px]:gap-2 md:gap-2.5">
            <Logo size={48} className="h-9 w-9 min-[360px]:h-10 min-[360px]:w-10 md:h-12 md:w-12" />
            <span className="text-[16px] tracking-[-0.03em] min-[360px]:text-[17px] min-[401px]:text-[19px] md:text-[25px]">
              Ho<span className="text-[#E53715]">Pet</span>Sit
            </span>
          </span>
        </Link>

        {/* Bureau (≥ 1280 px). */}
        <nav aria-label={n("x.main")} className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex" data-nav668-bar="">
          <TopMenu id="discover" label={n("nav.discover")} items={m.discover} pathname={pathname} />
          <TopLink item={m.pricing} pathname={pathname} />
          <TopLink item={m.pawmap} pathname={pathname} icon />
          <TopLink item={m.store} pathname={pathname} icon />
          {m.community.length > 0 && <TopMenu id="community" label={n("nav.community")} items={m.community} pathname={pathname} />}
          <TopMenu id="help" label={n("nav.help")} items={m.help} pathname={pathname} />
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1 max-[399px]:gap-0.5 sm:gap-2 xl:ml-0" data-nav668-actions="">
          {/* 18/12 (Daniel) — lune / soleil. Visiteur sous 375 px : pas la place à côté de « Publier », il est dans le tiroir. */}
          <ThemeToggle1812 className={ready && user ? "" : "max-[374px]:hidden"} />
          <div className="hidden md:block"><LangMenu668 /></div>
          {!ready ? (
            <span aria-hidden="true" className="block h-11 w-11 md:w-[180px]" />
          ) : user ? (
            <>
              <Bell668 user={user} />
              <div className="hidden md:block">
                <AccountMenu668 user={user} items={m.account} others={m.otherRoles} pathname={pathname} actions664={actions664} />
              </div>
            </>
          ) : (
            <>
              {/* Connexion : sous 1280 px un bouton rond compact (icône personne, libellé accessible) ; au-delà le mot (maquette). */}
              <Link
                href={m.login.href}
                aria-label={m.login.label}
                title={m.login.label}
                data-nav668="login"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-white text-[14.5px] font-extrabold text-[#2b1712] ring-[1.5px] ring-[#2b1712] transition hover:bg-[#fff1e6] motion-reduce:transition-none xl:h-auto xl:min-h-[44px] xl:w-auto xl:px-4"
              >
                <AppIcon name="profile" size={19} color="#2b1712" className="xl:hidden" />
                <span className="hidden xl:inline">{m.login.label}</span>
              </Link>
              {/* Accès prioritaire du visiteur sous 1280 px (BOB 18/12) : « Publier », même destination que Découvrir ›
                  Publier ma demande ; sur /, /demande et /request il ramène au formulaire de la page (#publier). */}
              {m.publishBar && (
                <Link
                  href={m.publishBar.href}
                  onClick={m.publishBar.stayOnForm ? stayOnForm1011 : undefined}
                  data-nav668="publish-bar"
                  className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full bg-[#c33110] px-3 text-[13px] font-extrabold text-white shadow-[0_8px_18px_-10px_rgba(195,49,16,0.9)] transition hover:bg-[#a82e06] motion-reduce:transition-none min-[360px]:px-4 min-[360px]:text-[14px] xl:hidden"
                >
                  {m.publishBar.label}
                </Link>
              )}
              <div className="hidden xl:block"><OfferMenu668 offer={m.offer} /></div>
            </>
          )}
          <Drawer668 m={m} user={ready ? user : null} pathname={pathname} actions664={actions664} />
        </div>
      </div>
    </header>
  );
}
