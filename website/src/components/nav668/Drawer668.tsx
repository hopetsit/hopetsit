"use client";

// 18/12/2026 (NAV, refonte 668) — menu compact (tiroir) sous 1280 px : bouton ☰ dans la barre, panneau sous l'en-tête.
// Contenu : au téléphone (< 768 px) le compte (ou Connexion + Proposer mes services), puis Découvrir, Tarifs, PawMap,
// Boutique, Communauté, Aide, la langue, et pour un compte : changer de rôle, se déconnecter. Entre 768 et 1279 px, la
// langue, le compte et les boutons du visiteur sont déjà dans la barre : le tiroir ne les répète pas.
// Même comportement clavier que les menus déroulants (Disclosure668) ; voile brun (jamais gris) sur la page.
import { useRef, type ReactNode } from "react";
import type { AuthUser } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";
import { n668 } from "@/lib/i18n/nav668";
import { AppIcon } from "@/components/AppIcon";
import { useDisclosure668 } from "./Disclosure668";
import { MenuLink668 } from "./Parts668";
import { LangGrid668 } from "./Lang668";
import { ThemeRow1812 } from "@/components/ThemeToggle1812";
import { OfferCards668 } from "./Offer668";
import { Avatar668, firstName668, RoleSwitch668, useAccountActions668 } from "./Account668";
import { isCurrent668, type Model668 } from "./model668";

function Group({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    // Pas de <h2> : l'en-tête est sur toutes les pages, il ne doit pas ajouter de titres au plan de chaque page.
    <div role="group" aria-label={title} className={`rounded-[22px] bg-white p-2 shadow-[0_8px_24px_-16px_rgba(112,65,54,0.45)] ${className}`}>
      {title && <p aria-hidden="true" className="px-2 pb-1 pt-1.5 text-[12.5px] font-extrabold uppercase tracking-[0.05em] text-[#704136]">{title}</p>}
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}

export function Drawer668({ m, user, pathname, actions664 }: { m: Model668; user: AuthUser | null; pathname: string; actions664: number }) {
  const { lang } = useT();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const d = useDisclosure668([btn, panel], btn, panel);
  const actions = useAccountActions668();
  const pick = () => d.close(false);
  const cur = (it: { href: string; also?: string[] }) => isCurrent668(it, pathname);
  const first = firstName668(user);

  return (
    <>
      <button
        ref={btn}
        type="button"
        id="nav668-drawer-btn"
        aria-expanded={d.open}
        aria-controls="nav668-drawer"
        aria-label={n668(lang, d.open ? "nav.close" : "nav.open")}
        onClick={() => d.setOpen((v) => !v)}
        onKeyDown={d.onTriggerKey}
        data-nav668-menu="drawer"
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#2b1712] transition motion-reduce:transition-none xl:hidden ${d.open ? "bg-[#ffeadc]" : "hover:bg-[#fff1e6]"}`}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          {d.open ? <path d="M6 6l12 12M6 18L18 6" /> : <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>}
        </svg>
      </button>

      {/* Voile brun sur la page (clic = fermeture : il est « dehors »). */}
      {d.open && <div aria-hidden="true" className="absolute inset-x-0 top-full h-[100dvh] bg-[rgba(43,23,18,0.32)] xl:hidden" />}

      <div
        ref={panel}
        id="nav668-drawer"
        hidden={!d.open}
        onKeyDown={d.onPanelKey}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-56px)] overflow-y-auto overscroll-contain border-t border-[#ffe1cc] bg-[#fff7f0] px-3 pb-8 pt-3 shadow-[0_24px_40px_-24px_rgba(112,65,54,0.6)] xl:hidden"
      >
        <nav aria-label={n668(lang, "x.menu")} className="mx-auto flex max-w-[560px] flex-col gap-3">
          {/* Téléphone : le compte, ou l'entrée du visiteur. */}
          {user ? (
            <Group className="md:hidden">
              <div className="mb-1 flex items-center gap-3 rounded-[16px] bg-[#fff7f0] px-2.5 py-2.5">
                <Avatar668 role={user.role} size={40} />
                <span className="min-w-0">
                  {first && <span className="block truncate text-[16px] font-extrabold text-[#2b1712]">{first}</span>}
                  <span className="block text-[13px] font-extrabold" style={{ color: user.role === "owner" ? "#a82e06" : user.role === "sitter" ? "#194ac1" : "#056938" }}>{n668(lang, `role.${user.role}`)}</span>
                </span>
              </div>
              {m.account.map((it) => <MenuLink668 key={it.key} item={it} current={cur(it)} onPick={pick} badge={it.key === "bookings" ? actions664 : undefined} />)}
            </Group>
          ) : (
            // « Connexion » et « Publier » sont dans la barre sous 1280 px : le tiroir ne les répète pas. « Proposer mes
            // services » n'est plus dans la barre sous 1280 px (BOB 18/12) : il est ici, à toutes ces largeurs.
            <Group>
              <OfferCards668 offer={m.offer} onPick={pick} />
            </Group>
          )}

          {!user && <Group className="min-[375px]:hidden"><ThemeRow1812 /></Group>}

          <Group title={n668(lang, "nav.discover")}>
            {m.discover.filter((it) => !(m.publishBar && it.key === "publish")).map((it) => <MenuLink668 key={it.key} item={it} current={cur(it)} onPick={pick} />)}
          </Group>
          <Group>
            {[m.pricing, m.pawmap, m.store].map((it) => <MenuLink668 key={it.key} item={it} current={cur(it)} onPick={pick} />)}
          </Group>
          {m.community.length > 0 && (
            <Group title={n668(lang, "nav.community")}>
              {m.community.map((it) => <MenuLink668 key={it.key} item={it} current={cur(it)} onPick={pick} />)}
            </Group>
          )}
          <Group title={n668(lang, "nav.help")}>
            {m.help.map((it) => <MenuLink668 key={it.key} item={it} current={cur(it)} onPick={pick} />)}
          </Group>
          <Group title={n668(lang, "nav.language")} className="md:hidden">
            <LangGrid668 />
          </Group>
          {user && (
            <Group className="md:hidden">
              <RoleSwitch668 role={user.role} others={m.otherRoles} actions={actions} />
              <div className="my-1 h-px bg-[#ffe1cc]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => { pick(); actions.logout(); }}
                data-nav668="logout-drawer"
                className="flex min-h-[48px] w-full items-center gap-3 rounded-[16px] px-2.5 text-left text-[15px] font-bold text-[#a82e06] hover:bg-[#fff1e6]"
              >
                <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#ffeadc]" aria-hidden="true">
                  <AppIcon name="logout" size={18} color="#c33110" />
                </span>
                {n668(lang, "nav.logout")}
              </button>
            </Group>
          )}
        </nav>
      </div>
    </>
  );
}
