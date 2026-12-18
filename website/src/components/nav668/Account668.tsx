"use client";

// 18/12/2026 (NAV, refonte 668) — menu du compte (connecté) : tableau de bord, réservations (pastille des actions
// attendues, hub664), profil et identité, changer de rôle, se déconnecter.
// Changer de rôle = le MÊME appel que le tableau de bord (api.switchRole → POST /users/switch-role, non destructif : le
// serveur garde les abonnements et réutilise un profil existant), avec la même question de confirmation. Après le
// changement, la page se RECHARGE sur le tableau de bord : droits, compteurs et listes repartent du nouveau profil,
// rien de l'ancien rôle ne reste en mémoire.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/AppIcon";
import { ApiError, clearAuth, switchRole, type AuthRole, type AuthUser } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";
import { n668 } from "@/lib/i18n/nav668";
import { Chevron668, Dropdown668 } from "./Disclosure668";
import { Count668, MenuLink668, POP_668 } from "./Parts668";
import { isCurrent668, ROLE_COLOR_668, ROLE_ICON_668, type Item668 } from "./model668";

export function firstName668(user: AuthUser | null): string {
  return (user?.name || "").trim().split(/\s+/)[0] || "";
}

/** Changement de rôle + déconnexion, partagés par le menu du compte et le tiroir du téléphone. */
export function useAccountActions668() {
  const { t } = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<AuthRole | null>(null);
  const [err, setErr] = useState("");
  async function switchTo(r: AuthRole) {
    if (busy) return;
    if (!window.confirm(t("dash_switch_confirm"))) return;
    setBusy(r);
    setErr("");
    try {
      await switchRole(r);
      window.location.assign("/dashboard");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { clearAuth(); window.location.assign("/login"); return; }
      setErr(e instanceof ApiError && e.message ? e.message : t("dash_switch_error"));
      setBusy(null);
    }
  }
  function logout() {
    clearAuth();
    router.push("/");
  }
  return { busy, err, switchTo, logout };
}

/** Liste « Changer de rôle » (deux autres rôles) + message d'erreur éventuel. */
export function RoleSwitch668({ role, others, actions }: { role: AuthRole; others: AuthRole[]; actions: ReturnType<typeof useAccountActions668> }) {
  const { lang } = useT();
  return (
    <div className="px-1 pt-1" data-nav668="roles">
      <p className="px-1.5 pb-1 text-[12.5px] font-extrabold uppercase tracking-[0.04em] text-[#704136]">{n668(lang, "role.switch")}</p>
      <div className="flex flex-col gap-1">
        {others.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => void actions.switchTo(r)}
            disabled={!!actions.busy}
            data-nav668-role={r}
            className="flex min-h-[44px] w-full items-center gap-3 rounded-[16px] px-2.5 text-left text-[15px] font-bold text-[#2b1712] transition-colors hover:bg-[#fff1e6] focus-visible:bg-[#fff1e6] disabled:opacity-100 motion-reduce:transition-none"
          >
            <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-white" style={{ background: ROLE_COLOR_668[r] }} aria-hidden="true">
              <AppIcon name={ROLE_ICON_668[r]} size={16} color="#ffffff" />
            </span>
            <span className="flex-1">{n668(lang, `role.${r}`)}</span>
            {actions.busy === r && <span className="text-[13px] font-semibold text-[#704136]" role="status">{n668(lang, "x.switching")}</span>}
          </button>
        ))}
      </div>
      {actions.err && <p role="alert" className="mt-1 rounded-[12px] bg-[#ffeadc] px-2.5 py-2 text-[13px] font-bold text-[#a82e06]">{actions.err}</p>}
      <p className="sr-only">{n668(lang, "x.current")} : {n668(lang, `role.${role}`)}</p>
    </div>
  );
}

/** Pastille « avatar » à la couleur du rôle. */
export function Avatar668({ role, size = 30 }: { role: AuthRole; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full text-white" style={{ width: size, height: size, background: ROLE_COLOR_668[role] }} aria-hidden="true">
      <AppIcon name="profile" size={Math.round(size * 0.55)} color="#ffffff" />
    </span>
  );
}

export function AccountMenu668({ user, items, others, pathname, actions664 }: { user: AuthUser; items: Item668[]; others: AuthRole[]; pathname: string; actions664: number }) {
  const { lang } = useT();
  const actions = useAccountActions668();
  const first = firstName668(user);
  const role = user.role;
  return (
    <Dropdown668
      id="nav668-account"
      testId="account"
      align="right"
      ariaLabel={`${n668(lang, "nav.account")}${first ? ` : ${first}` : ""}`}
      title={user.email || undefined}
      triggerClass={(open) =>
        `inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-white py-1 pl-1 pr-3 text-[14px] font-extrabold text-[#2b1712] ring-1 transition motion-reduce:transition-none ${
          open ? "ring-[#fd9a66]" : "ring-[#ffd9c2] hover:ring-[#fd9a66]"
        }`
      }
      trigger={(open) => (
        <>
          <Avatar668 role={role} size={34} />
          <span className="max-w-[140px] truncate">{first || n668(lang, "nav.account")}</span>
          <Chevron668 open={open} />
        </>
      )}
      panelClass={`${POP_668} w-[min(300px,calc(100vw-16px))]`}
    >
      {(close) => (
        <div className="flex flex-col gap-0.5">
          <div className="mb-1 flex items-center gap-3 rounded-[16px] bg-[#fff7f0] px-2.5 py-2.5">
            <Avatar668 role={role} size={40} />
            <span className="min-w-0">
              {first && <span className="block truncate text-[16px] font-extrabold text-[#2b1712]">{first}</span>}
              <span className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-extrabold" style={{ color: role === "owner" ? "#a82e06" : role === "sitter" ? "#194ac1" : "#056938" }}>
                <AppIcon name={ROLE_ICON_668[role]} size={14} color="currentColor" />
                {n668(lang, `role.${role}`)}
              </span>
            </span>
          </div>
          {items.map((it) => (
            <MenuLink668 key={it.key} item={it} current={isCurrent668(it, pathname)} onPick={close} badge={it.key === "bookings" ? actions664 : undefined} />
          ))}
          <div className="my-1 h-px bg-[#ffe1cc]" aria-hidden="true" />
          <RoleSwitch668 role={role} others={others} actions={actions} />
          <div className="my-1 h-px bg-[#ffe1cc]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => { close(); actions.logout(); }}
            data-nav668="logout"
            className="flex min-h-[48px] w-full items-center gap-3 rounded-[16px] px-2.5 text-left text-[15px] font-bold text-[#a82e06] transition-colors hover:bg-[#fff1e6] focus-visible:bg-[#fff1e6] motion-reduce:transition-none"
          >
            <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#ffeadc]" aria-hidden="true">
              <AppIcon name="logout" size={18} color="#c33110" />
            </span>
            {n668(lang, "nav.logout")}
          </button>
        </div>
      )}
    </Dropdown668>
  );
}

export { Count668 };
