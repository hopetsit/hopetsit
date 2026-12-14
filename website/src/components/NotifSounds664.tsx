"use client";

// 664 (LEO, 13/12/2026 — cahier de Daniel, §2) — « Sons des notifications » dans les préférences du site. Le site n'avait
// AUCUN réglage de son : il n'existait que dans l'app. Même route, mêmes 7 choix, même défaut que l'app ; le réglage est
// enregistré dès le toucher et vaut pour les 3 profils et pour l'app. « Écouter » joue l'aperçu (c'est un geste : il
// débloque aussi l'audio du navigateur).
import { useEffect, useState } from "react";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { getStoredUser, type NotifSound664 } from "@/lib/api";
import { useT } from "@/lib/i18n/LanguageProvider";
import { h664 } from "@/lib/i18n/hub664";
import { cachedPrefs664, chooseEmail664, chooseSound664, loadPrefs664, playSound664, PREFS_EVENT_664, SOUNDS_664 } from "@/lib/notifSound664";

const ROLE = { owner: { main: "#CF3A0B", dark: "#A82E06", light: "#FFEBDE" }, sitter: { main: "#215DEB", dark: "#1A4FC9", light: "#E6EEFF" }, walker: { main: "#078A3C", dark: "#066230", light: "#D9F8E6" } } as const;
const ICON: Record<NotifSound664, AppIconName> = { default: "bell", frog: "paw", bark: "paw", meow: "paw", tweet: "paw", vibrate: "phone", silent: "eye-off" };

export function NotifSounds664() {
  const { lang } = useT();
  const [sound, setSound] = useState<NotifSound664 | null>(null);
  const [email, setEmail] = useState<boolean | null>(null);
  const [emailMsg, setEmailMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [playing, setPlaying] = useState<NotifSound664 | null>(null);
  const [role, setRole] = useState<keyof typeof ROLE>("owner");
  const T = ROLE[role];

  useEffect(() => {
    let alive = true;
    setRole(getStoredUser()?.role || "owner");
    const sync = () => { const c = cachedPrefs664(); if (alive && c) { setSound(c.sound); setEmail(c.email !== false); } };
    sync();
    loadPrefs664().then((p) => { if (alive) { setSound(p.sound); setEmail(p.email !== false); } }).catch(() => { if (alive && !cachedPrefs664()) setMsg({ ok: false, text: h664(lang, "notif_prefs_load_error") }); });
    window.addEventListener(PREFS_EVENT_664, sync);
    return () => { alive = false; window.removeEventListener(PREFS_EVENT_664, sync); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function choose(s: NotifSound664) {
    if (s === sound) return;
    const before = sound;
    setSound(s);
    setMsg(null);
    trackSiteEvent("cta_click", { label: `son_${s}_664` });
    try { const p = await chooseSound664(s); setSound(p.sound); setMsg({ ok: true, text: h664(lang, "snd_saved") }); } catch { setSound(before); setMsg({ ok: false, text: h664(lang, "notif_prefs_save_error") }); }
  }
  // E-mail oui / non : la ligne bouge tout de suite, et revient en arrière si le serveur refuse.
  async function toggleEmail() {
    if (email == null) return;
    const before = email;
    setEmail(!before);
    setEmailMsg(null);
    trackSiteEvent("cta_click", { label: `notif_email_${before ? "non" : "oui"}_664` });
    try { const p = await chooseEmail664(!before); setEmail(p.email !== false); setEmailMsg({ ok: true, text: h664(lang, "snd_saved") }); } catch { setEmail(before); setEmailMsg({ ok: false, text: h664(lang, "notif_prefs_save_error") }); }
  }
  async function listen(s: NotifSound664) {
    setMsg(null);
    setPlaying(s);
    const r = await playSound664(s, { gesture: true });
    if (r === "blocked" || r === "failed") setMsg({ ok: false, text: h664(lang, "snd_blocked") });
    window.setTimeout(() => setPlaying((p) => (p === s ? null : p)), 1400);
  }

  return (
    <>
    <div id="email-avis" className="scroll-mt-24 rounded-2xl border border-line bg-tint-soft p-4" data-notif-email-664={email == null ? "" : email ? "oui" : "non"}>
      <button type="button" role="switch" aria-checked={email !== false} disabled={email == null} onClick={toggleEmail} className="flex min-h-[54px] w-full items-center gap-3 rounded-[16px] bg-white px-3.5 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-extrabold leading-snug text-ink">{h664(lang, "mail_t")}</span>
          <span className="mt-0.5 block text-[14px] font-medium leading-snug text-[#5F2D1B]">{h664(lang, "mail_s")}</span>
        </span>
        <span className="w-9 shrink-0 text-right text-[14px] font-extrabold" style={{ color: T.dark }} aria-hidden="true">{email == null ? "" : h664(lang, email ? "yes" : "no")}</span>
        <span className="relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors" style={{ background: email !== false ? T.main : "#FFD1B5" }} aria-hidden="true">
          <span className="absolute top-[3px] h-6 w-6 rounded-full bg-white transition-all" style={{ left: email !== false ? 23 : 3 }} />
        </span>
      </button>
      <p className="mt-1.5 min-h-[20px] text-[14px] font-bold" role="status" style={{ color: emailMsg && !emailMsg.ok ? "#A82E06" : "#054E27" }}>{emailMsg?.text || ""}</p>
    </div>
    <div id="sons" className="scroll-mt-24 rounded-2xl border border-line bg-tint-soft p-4" data-notif-sounds-664={sound || ""}>
      <h3 className="text-[15px] font-extrabold text-ink">{h664(lang, "snd_title")}</h3>
      <p className="mt-1 text-[14px] font-medium leading-snug text-[#5F2D1B]">{h664(lang, "snd_when")}</p>
      <div role="radiogroup" aria-label={h664(lang, "snd_title")} className="mt-3 space-y-2">
        {SOUNDS_664.map((s) => {
          const on = sound === s;
          const hint = s === "vibrate" ? h664(lang, "snd_vibrate") : s === "silent" ? h664(lang, "snd_silent") : "";
          return (
            <div key={s} className="flex items-center gap-2 rounded-[16px] bg-white pr-2" style={{ boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? T.main : "var(--z-line, #FFD5BC)"}` }}>
              <button type="button" role="radio" aria-checked={on} onClick={() => choose(s)} className="flex min-h-[54px] min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left" data-sound-664={s}>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full" style={{ boxShadow: `inset 0 0 0 2px ${T.main}`, background: on ? T.main : "transparent" }} aria-hidden="true">{on && <AppIcon name="check" size={14} color="#fff" />}</span>
                <AppIcon name={ICON[s]} size={19} color={T.dark} className="shrink-0" />
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold leading-snug text-ink">{h664(lang, `notif_sound_${s}`)}</span>
                  {hint && <span className="block text-[13px] font-medium leading-snug text-[#5F2D1B]">{hint}</span>}
                </span>
              </button>
              {s !== "silent" && s !== "vibrate" && (
                <button type="button" onClick={() => listen(s)} aria-label={`${h664(lang, "notif_prefs_listen")} · ${h664(lang, `notif_sound_${s}`)}`} className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold" style={playing === s ? { background: T.main, color: "#fff" } : { background: T.light, color: T.dark }} data-listen-664={s}>
                  <AppIcon name="play" size={15} color={playing === s ? "#fff" : T.dark} />{h664(lang, "notif_prefs_listen")}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 min-h-[20px] text-[14px] font-bold" role="status" style={{ color: msg && !msg.ok ? "#A82E06" : "#054E27" }}>{msg?.text || ""}</p>
    </div>
    </>
  );
}
export default NotifSounds664;
