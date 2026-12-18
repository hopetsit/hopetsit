"use client";

// 18/12/2026 (DASH, refonte « 668 », maquette 02) — le menu du tableau de bord : barre latérale sur ordinateur, tiroir
// sur téléphone (même contenu). En tête, le sélecteur de rôle (« Changer de rôle ») : il réutilise le mécanisme existant
// (POST /users/switch-role via switchRole, avec la même confirmation qu'avant) et montre quels profils sont déjà activés
// (GET /users/me/roles). Puis les destinations selon les droits du rôle (model668.navLinks668), « Plus », le
// téléchargement de l'app, l'e-mail du compte et la déconnexion. ⚠️ Tous les hooks en tête, avant tout retour.
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import type { AuthRole } from "@/lib/api";
import type { Lang } from "@/lib/i18n/langs";
import { w668, w668n } from "@/lib/i18n/web668";
import { d668, d668n } from "@/lib/i18n/dash668";
import { dz } from "@/lib/i18n/dash3110";
import { h664 } from "@/lib/i18n/hub664";
import { navLinks668, ROLE668, ROLES668, type NavId668, type NavLink668 } from "./model668";

const INK = "#2b1712";
const INK2 = "#704136";

export type SideProps668 = {
  role: AuthRole;
  lang: Lang;
  t: (k: string) => string;
  myRoles: AuthRole[];
  switching: AuthRole | null;
  switchMsg: string;
  onSwitch: (r: AuthRole) => void;
  unread: number | null;
  actions: number;
  email: string;
  onLogout: () => void;
  /** Tiroir : fermer après un clic sur un lien. */
  onNavigate?: () => void;
};

export function navLabel668(id: NavId668, lang: Lang, t: (k: string) => string): string {
  switch (id) {
    case "dashboard": return w668(lang, "dash.title");
    case "requests": return w668(lang, "dash.requests");
    case "applications": return w668(lang, "dash.applications");
    case "nearby": return dz(lang, "nav_nearby");
    case "bookings": return w668(lang, "dash.bookings");
    case "messages": return w668(lang, "dash.messages");
    case "pets": return w668(lang, "dash.pets");
    case "earnings": return w668(lang, "dash.earnings");
    case "rates": return dz(lang, "nav_rates");
    case "profile": return w668(lang, "dash.profile");
    case "map": return dz(lang, "nav_map");
    case "shop": return w668(lang, "nav.store");
    case "pawpoints": return t("dash_card_pawpoints_title");
    case "family": return t("family_title");
    case "friends": return w668(lang, "nav.friends");
    case "invoices": return h664(lang, "money");
    case "notifications": return w668(lang, "nav.notifications");
    case "promo": return dz(lang, "nav_promo");
    case "feedback": return dz(lang, "feedback_q");
    default: return w668(lang, "nav.download");
  }
}

/** Ouvre le bloc replié visé par une ancre de la page (#promo, #feedback) avant d'y descendre. */
function openAnchor(href: string) {
  if (!href.startsWith("#")) return;
  try {
    const el = document.getElementById(href.slice(1));
    if (el && el.tagName === "DETAILS") (el as HTMLDetailsElement).open = true;
  } catch { /* rien */ }
}

function Badge({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <span className="ml-auto inline-grid h-6 min-w-[24px] shrink-0 place-items-center rounded-full px-1.5 text-[12.5px] font-extrabold text-white" style={{ background: color }}>
      <span aria-hidden="true">{n > 99 ? "99+" : n}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function NavRow({ link, label, role, current, badge, onNavigate, small }: { link: NavLink668; label: string; role: AuthRole; current: boolean; badge?: ReactNode; onNavigate?: () => void; small?: boolean }) {
  const R = ROLE668[role];
  return (
    <Link
      href={link.href}
      aria-current={current ? "page" : undefined}
      onClick={() => { openAnchor(link.href); onNavigate?.(); }}
      className={`group flex min-h-[44px] items-center gap-3 rounded-[16px] px-3 py-1 ${small ? "text-[14.5px]" : "text-[15px]"} font-semibold leading-tight transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2`}
      style={{ background: current ? R.tint : undefined, color: current ? R.deep : INK, outlineColor: R.action }}
      data-dash668-nav={link.id}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px] transition group-hover:scale-105" style={{ background: current ? "#fff" : R.tint }}>
        <AppIcon name={link.icon} size={18} color={R.action} />
      </span>
      <span className="min-w-0 flex-1 break-words">{label}</span>
      {badge}
    </Link>
  );
}

/** Sélecteur de rôle : le rôle actif en tête, les deux autres en dessous (profil déjà activé ou nouveau). */
export function RoleSwitch668({ role, lang, myRoles, switching, switchMsg, onSwitch }: Pick<SideProps668, "role" | "lang" | "myRoles" | "switching" | "switchMsg" | "onSwitch">) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const btn = useRef<HTMLButtonElement | null>(null);
  const R = ROLE668[role];
  const box = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => { setOpen(false); btn.current?.focus(); }, []);
  // Clic en dehors : la liste se referme (sans voler le focus).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("touchstart", onDown); };
  }, [open]);
  return (
    <div ref={box} className="relative" data-dash668-roles="" onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); close(); } }}>
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[56px] w-full items-center gap-3 rounded-[999px] bg-white px-2.5 py-1.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ boxShadow: `inset 0 0 0 1.5px ${R.line}`, outlineColor: R.action }}
        data-dash668-role-button={role}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full" style={{ background: R.main }}>
          <AppIcon name={R.icon} size={20} color="#fff" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[16.5px] font-bold leading-tight" style={{ color: INK }}>{w668(lang, `role.${role}`)}</span>
          <span className="block text-[13px] font-semibold leading-tight" style={{ color: R.deep }}>{w668(lang, "role.switch")}</span>
        </span>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className={`mr-1 shrink-0 transition ${open ? "rotate-180" : ""}`}><path d="M6 9l6 6 6-6" fill="none" stroke={R.action} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul id={listId} className="mt-2 space-y-1.5 rounded-[20px] bg-white p-2" style={{ boxShadow: `0 10px 28px -14px rgba(124,47,12,.35), inset 0 0 0 1.5px ${R.line}` }}
          data-dash668-role-list="">
          {ROLES668.map((r) => {
            const T = ROLE668[r];
            const mine = r === role;
            const ready = mine || myRoles.includes(r);
            return (
              <li key={r}>
                <button
                  type="button"
                  disabled={mine || switching !== null}
                  aria-current={mine ? "true" : undefined}
                  onClick={() => { if (!mine) onSwitch(r); }}
                  className="flex min-h-[52px] w-full items-center gap-3 rounded-[16px] px-2.5 py-1.5 text-left transition enabled:hover:brightness-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 disabled:cursor-default"
                  style={{ background: mine ? T.tint : "#fff7f0", outlineColor: T.action }}
                  data-dash668-role-option={r}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: T.main }}><AppIcon name={T.icon} size={17} color="#fff" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold leading-tight" style={{ color: INK }}>{w668(lang, `role.${r}`)}</span>
                    <span className="block text-[12.5px] font-semibold leading-tight" style={{ color: T.deep }}>
                      {switching === r ? d668(lang, "switching") : mine ? d668(lang, "role_active") : ready ? d668(lang, "role_ready") : d668(lang, "role_new")}
                    </span>
                  </span>
                  {mine ? <AppIcon name="check" size={18} color={T.action} /> : <AppIcon name="arrow-right" size={16} color={T.action} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="sr-only" role="status" aria-live="polite">{switching ? d668(lang, "switching") : switchMsg}</p>
      {switchMsg && !switching && <p className="mt-2 px-2 text-[13px] font-semibold" style={{ color: INK2 }} data-dash668-switch-msg="">{switchMsg}</p>}
    </div>
  );
}

/** Contenu du menu, identique dans la barre latérale et dans le tiroir. */
export function SideNav668(p: SideProps668) {
  const pathname = usePathname() || "";
  const [moreOpen, setMoreOpen] = useState(false);
  const { role, lang, t } = p;
  const R = ROLE668[role];
  const nav = navLinks668(role);
  const badgeFor = (id: NavId668): ReactNode => {
    if (id === "messages" && p.unread && p.unread > 0) return <Badge n={p.unread} color="#c21a55" label={w668n(lang, "count.messages", p.unread)} />;
    if (id === "bookings" && p.actions > 0) return <Badge n={p.actions} color={R.action} label={d668n(lang, "count.actions", p.actions)} />;
    return null;
  };
  const isCurrent = (l: NavLink668) => !l.href.startsWith("#") && !l.href.includes("?") && (pathname === l.href || (l.href !== "/dashboard" && pathname.startsWith(l.href + "/")));
  return (
    <div className="flex flex-col gap-4" data-dash668-sidenav={role}>
      <RoleSwitch668 role={role} lang={lang} myRoles={p.myRoles} switching={p.switching} switchMsg={p.switchMsg} onSwitch={p.onSwitch} />
      <nav aria-label={w668(lang, "dash.title")}>
        <ul className="space-y-0.5">
          {nav.main.map((l) => (
            <li key={l.id}><NavRow link={l} label={navLabel668(l.id, lang, t)} role={role} current={isCurrent(l)} badge={badgeFor(l.id)} onNavigate={p.onNavigate} /></li>
          ))}
          <li>
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
              className="flex min-h-[44px] w-full items-center gap-3 rounded-[16px] px-3 py-1 text-left text-[15px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ color: INK, outlineColor: R.action }}
              data-dash668-more=""
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px]" style={{ background: R.tint }}><AppIcon name="layers" size={18} color={R.action} /></span>
              <span className="min-w-0 flex-1">{w668(lang, "nav.more")}</span>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 transition ${moreOpen ? "rotate-90" : ""}`}><path d="M9 6l6 6-6 6" fill="none" stroke={R.action} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            {moreOpen && (
              <ul className="mt-1 space-y-0.5 pl-3" data-dash668-more-list="">
                {nav.more.map((l) => (
                  <li key={l.id}><NavRow link={l} label={navLabel668(l.id, lang, t)} role={role} current={isCurrent(l)} onNavigate={p.onNavigate} small /></li>
                ))}
              </ul>
            )}
          </li>
        </ul>
      </nav>
      <div className="border-t pt-3" style={{ borderColor: R.line }}>
        <Link href={nav.download.href} onClick={() => p.onNavigate?.()} className="flex min-h-[48px] items-center gap-3 rounded-[16px] px-3 text-[15px] font-bold underline decoration-2 underline-offset-4 focus-visible:outline focus-visible:outline-2" style={{ color: R.action, outlineColor: R.action }} data-dash668-nav="download">
          <AppIcon name="phone" size={20} color={R.action} />{navLabel668("download", lang, t)}
        </Link>
        {p.email && <p className="mt-2 break-all px-3 text-[13px] font-semibold" style={{ color: INK2 }}>{p.email}</p>}
        <button type="button" onClick={p.onLogout} className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 text-[14.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: R.tint, color: R.deep, outlineColor: R.action }} data-dash668-logout="">
          <AppIcon name="logout" size={17} color={R.deep} />{w668(lang, "nav.logout")}
        </button>
      </div>
    </div>
  );
}

/** Tiroir (téléphone, tablette) : s'ouvre au clic, se ferme avec Échap, au clic sur le voile ou après un lien ; rend le focus. */
export function Drawer668({ open, onClose, role, lang, children }: { open: boolean; onClose: () => void; role: AuthRole; lang: Lang; children: ReactNode }) {
  const panel = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const focusables = () => Array.from(panel.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, summary, [tabindex]:not([tabindex='-1'])") || []).filter((el) => el.offsetParent !== null);
    window.setTimeout(() => focusables()[0]?.focus(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      root.style.overflow = overflow;
      try { prev?.focus(); } catch { /* rien */ }
    };
  }, [open, onClose]);
  if (!open) return null;
  const R = ROLE668[role];
  return (
    <div className="fixed inset-0 z-[2000] lg:hidden" data-dash668-drawer="">
      <button type="button" aria-label={w668(lang, "nav.close")} tabIndex={-1} onClick={onClose} className="absolute inset-0 h-full w-full cursor-default" style={{ background: "rgba(43,23,18,.42)" }} />
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="absolute inset-y-0 left-0 flex w-[min(340px,88vw)] flex-col overflow-y-auto overscroll-contain p-4 pb-28 motion-safe:animate-[dash668in_.18s_ease-out]"
        style={{ background: "#fff7f0", boxShadow: "12px 0 40px -18px rgba(124,47,12,.45)" }}>
        <style>{"@keyframes dash668in{from{transform:translateX(-24px);opacity:.4}to{transform:none;opacity:1}}"}</style>
        <div className="mb-3 flex items-center justify-between gap-2">
          <p id={titleId} className="font-display text-[19px] font-bold" style={{ color: INK }}>{w668(lang, "dash.title")}</p>
          <button type="button" onClick={onClose} aria-label={w668(lang, "nav.close")} className="grid h-11 w-11 place-items-center rounded-full bg-white focus-visible:outline focus-visible:outline-2" style={{ outlineColor: R.action }} data-dash668-drawer-close="">
            <AppIcon name="close" size={20} color={R.action} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
