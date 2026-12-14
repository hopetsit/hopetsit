"use client";
// 05/12 (LEO, build 655) — côté propriétaire : badge « Présentation vidéo », lecteur (jamais de lecture automatique :
// miniature d'abord, la vidéo ne se charge qu'au toucher, preload="none", playsInline, boîte de taille fixe = aucun saut
// de mise en page), lien « Signaler cette vidéo » (connecté seulement), et cœur « Garder » partagé (favStore0512).
// Tous les hooks avant le moindre retour.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { useT } from "@/lib/i18n/LanguageProvider";
import { v655 } from "@/lib/i18n/v655";
import { ApiError, apiErrorCode, getStoredUser, reportPresentationVideo0512, type PresentationVideo655 } from "@/lib/api";
import { reportPlan0512 } from "@/lib/video0512";
import { loadFavs0512, toggleFav0512, useFavs0512 } from "@/lib/favStore0512";

export const TONE_0512 = {
  sitter: { c: "#215DEB", dark: "#215DEB", pale: "#EDF3FF", grad: "linear-gradient(135deg,#2B6AFD,#215DEB)" },
  walker: { c: "#078A3C", dark: "#077A38", pale: "#E4FAED", grad: "linear-gradient(135deg,#0A9A45,#078A3C)" },
} as const;
const OWNER = "#CF3A0B";
const INK = "#210702";
const INK2 = "#6A3825";

const mmss = (s: number) => `0:${String(Math.max(0, Math.min(59, Math.round(s)))).padStart(2, "0")}`;

export function VideoBadge0512({ role, sec, onClick }: { role: "sitter" | "walker"; sec?: number; onClick?: () => void }) {
  const { lang } = useT();
  const tone = TONE_0512[role];
  const inner = (
    <>
      <span className="grid h-4 w-4 place-items-center rounded-full" style={{ background: tone.c }}><AppIcon name="play" size={9} color="#fff" /></span>
      {v655(lang, "vid_badge")}{sec ? <span className="font-semibold opacity-80">· {mmss(sec)}</span> : null}
    </>
  );
  const cls = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-extrabold";
  if (!onClick) return <span className={cls} style={{ background: tone.pale, color: tone.dark }} data-video-badge-0512="">{inner}</span>;
  return (
    <span role="button" tabIndex={0} className={`${cls} cursor-pointer`} style={{ background: tone.pale, color: tone.dark }} data-video-badge-0512="play"
      onClick={(e) => { e.stopPropagation(); onClick(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onClick(); } }}>
      {inner}
    </span>
  );
}

/** 06/12 (LEO, décision BOB) — où la vidéo a été lue : repère d'analyse « <où>_video_lue ». */
export type VideoWhere0512 = "cand" | "profil" | "map" | "search" | "lien";
const LUE_0512: Record<VideoWhere0512, string> = { cand: "cand_video_lue", profil: "profil_video_lue", map: "map_video_lue", search: "search_video_lue", lien: "lien_video_lue" };

/**
 * 06/12 (LEO, décision BOB validée par Daniel) — LE signe vidéo, unique et discret, partout où la photo d'un gardien /
 * promeneur s'affiche : petit rond lecture posé en bas à droite de la photo (zone de toucher 36 px, disque 22 px couleur
 * du rôle, liseré blanc). `onPlay` absent = simple repère (dans un lien qui ouvre déjà la fiche). Rien sur l'épingle.
 * À poser dans un parent `relative` qui contient la photo.
 */
export function VideoDot0512({ role, name, onPlay, size = 22, className = "", attrs }: { role: "sitter" | "walker"; name: string; onPlay?: () => void; size?: number; className?: string; attrs?: Record<string, string> }) {
  const { lang } = useT();
  const tone = TONE_0512[role];
  const disc = (
    <span className="grid place-items-center rounded-full" style={{ width: size, height: size, background: tone.dark, boxShadow: "0 0 0 2px #fff, 0 3px 8px -3px rgba(33,7,2,.5)" }}>
      <AppIcon name="play" size={Math.round(size * 0.45)} color="#fff" style={{ marginLeft: 1 }} />
    </span>
  );
  const pos = `absolute -bottom-2 -right-2 grid h-9 w-9 place-items-center rounded-full ${className}`;
  if (!onPlay) return <span aria-hidden="true" className={`pointer-events-none ${pos}`} data-video-dot-0512="mark" {...attrs}>{disc}</span>;
  return (
    <button type="button" aria-label={v655(lang, "vid_play", { name })} data-video-dot-0512="play" {...attrs}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPlay(); }}
      className={`${pos} transition active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CF3A0B]`}>
      {disc}
    </button>
  );
}

/**
 * 06/12 — le lecteur dans une fenêtre posée au-dessus de la page (portail sur <body> : une bulle Leaflet est
 * transformée, un `fixed` y serait faux). La lecture part tout de suite (l'appui sur le rond vaut le toucher de la
 * miniature) ; « Signaler » pour un compte connecté ; Échap, le fond ou × referment. On ne quitte pas la page.
 */
export function VideoModal0512({ video, name, role, providerId, where, onClose }: { video: PresentationVideo655; name: string; role: "sitter" | "walker"; providerId: string; where: VideoWhere0512; onClose: () => void }) {
  const { lang } = useT();
  const [mounted, setMounted] = useState(false);
  const [start] = useState(() => Date.now());
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose; // parent qui passe une fonction neuve à chaque rendu : l'effet ne se relance pas
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!mounted) return;
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCloseRef.current(); };
    window.addEventListener("keydown", onKey);
    const ov = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ov; try { prev?.focus(); } catch { /* rien */ } };
  }, [mounted]);
  if (!mounted) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={v655(lang, "vid_play", { name })} data-video-modal-0512={where}
      className="fixed inset-0 z-[5000] flex items-end justify-center p-3 sm:items-center" style={{ background: "rgba(33,7,2,.62)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="relative max-h-[94vh] w-full max-w-[380px] overflow-y-auto rounded-[26px] bg-[#FFF2E7] px-3 pb-3 pt-12" style={{ boxShadow: "0 24px 60px -20px rgba(106,29,4,.6)" }}>
        <p className="absolute left-4 top-3.5 max-w-[calc(100%-72px)] truncate text-[15px] font-extrabold" style={{ color: INK }}>{name}</p>
        <button ref={closeRef} type="button" onClick={onClose} aria-label={v655(lang, "vid_close")} data-video-modal-close=""
          className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-white" style={{ boxShadow: "inset 0 0 0 1px #FFD1B5" }}>
          <AppIcon name="close" size={16} color={INK} />
        </button>
        <PresentationVideo0512 video={video} name={name} role={role} providerId={providerId} where={where} start={start} />
      </div>
    </div>,
    document.body,
  );
}

export function PresentationVideo0512({ video, name, role, providerId, where, start = 0, className = "" }: {
  video: PresentationVideo655; name: string; role: "sitter" | "walker"; providerId: string; where: VideoWhere0512; start?: number; className?: string;
}) {
  const { lang } = useT();
  const tone = TONE_0512[role];
  const [playing, setPlaying] = useState(false);
  const [broken, setBroken] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const counted = useRef(false);
  const [rep, setRep] = useState<"closed" | "open" | "busy" | "done">("closed");
  const [repText, setRepText] = useState("");
  const [repMsg, setRepMsg] = useState("");
  const [logged, setLogged] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => { setLogged(!!getStoredUser()); }, []);
  // « Voir la vidéo » demandé depuis la ligne (badge) : on lance comme si la miniature avait été touchée.
  useEffect(() => { if (start > 0) play(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [start]);

  function play() {
    setBroken(false);
    setPlaying(true);
    if (!counted.current) { counted.current = true; trackSiteEvent("cta_click", { label: LUE_0512[where] }); }
  }
  async function sendReport() {
    setRep("busy");
    try {
      const r = await reportPresentationVideo0512(role, providerId, repText.trim());
      const p = reportPlan0512(true, r.already, "", 200);
      setRepMsg(v655(lang, p.key)); setRep("done");
      trackSiteEvent("cta_click", { label: "video_signalee" });
    } catch (e) {
      const p = reportPlan0512(false, false, apiErrorCode(e), e instanceof ApiError ? e.status : 0);
      setRepMsg(v655(lang, p.key)); setRep(p.done ? "done" : "open");
      if (p.key === "vid_report_gone") setGone(true); // la vidéo n'est plus en ligne : on la retire de l'écran
    }
  }

  if (gone) return <p className={`mx-auto max-w-[340px] rounded-2xl bg-white px-4 py-3 text-center text-[13px] font-bold ${className}`} style={{ color: INK2, boxShadow: "inset 0 0 0 1px #FFD1B5" }} data-video-0512="gone">{repMsg}</p>;
  return (
    <div className={className} data-video-0512={where}>
      <div className="relative mx-auto aspect-[4/5] w-full max-w-[340px] overflow-hidden rounded-[20px]" style={{ background: INK, boxShadow: "0 10px 28px -14px rgba(33,7,2,.55)" }}>
        {playing && !broken ? (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video key={attempt} src={video.url} poster={video.thumbUrl || undefined} controls autoPlay playsInline preload="none" className="absolute inset-0 h-full w-full object-contain"
            onError={() => setBroken(true)} data-video-player-0512="" />
        ) : playing && broken ? (
          <div className="absolute inset-0 grid place-items-center p-5 text-center" data-video-preparing-0512="">
            <div>
              <p className="text-[14px] font-bold leading-snug text-white">{v655(lang, "vid_preparing")}</p>
              <button type="button" onClick={() => { setAttempt((n) => n + 1); setBroken(false); }} className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-[14px] font-extrabold" style={{ color: tone.dark }}>
                <AppIcon name="play" size={14} color={tone.dark} />{v655(lang, "vid_retry")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={play} aria-label={v655(lang, "vid_play", { name })} className="group absolute inset-0 block h-full w-full text-left" data-video-poster-0512="">
            {video.thumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={video.thumbUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            ) : null}
            <span aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(33,7,2,0) 45%, rgba(33,7,2,.72) 100%)" }} />
            <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white transition-transform group-hover:scale-105 group-active:scale-95" style={{ boxShadow: "0 8px 24px -8px rgba(106,29,4,.6)" }}>
              <AppIcon name="play" size={26} color={tone.c} style={{ marginLeft: 3 }} />
            </span>
            <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/95 px-2.5 py-1 text-[12px] font-extrabold" style={{ color: tone.dark }}>
                <AppIcon name="play" size={11} color={tone.c} />{v655(lang, "vid_badge")}
              </span>
              {video.durationSec > 0 && <span className="rounded-full bg-veil/55 px-2 py-0.5 text-[12px] font-bold text-white">{mmss(video.durationSec)}</span>}
            </span>
          </button>
        )}
      </div>
      {/* Signaler : discret, sous la vidéo, connecté seulement. */}
      <div className="mx-auto mt-1.5 max-w-[340px] text-center">
        {rep === "closed" && (
          logged ? (
            <button type="button" onClick={() => { setRep("open"); setRepMsg(""); }} className="min-h-[32px] text-[12px] font-semibold underline underline-offset-2" style={{ color: INK2 }} data-video-report-0512="link">{v655(lang, "vid_report")}</button>
          ) : null
        )}
        {(rep === "open" || rep === "busy") && (
          <div className="mt-1 rounded-2xl bg-white p-3 text-left" style={{ boxShadow: "inset 0 0 0 1px #FFD1B5" }} data-video-report-0512="open">
            <label className="block text-[12px] font-bold" style={{ color: INK }}>{v655(lang, "vid_report")}
              <textarea value={repText} onChange={(e) => setRepText(e.target.value.slice(0, 300))} maxLength={300} rows={2} placeholder={v655(lang, "vid_report_ph")}
                className="mt-1 w-full resize-none rounded-xl border border-[#FFD1B5] bg-white px-3 py-2 text-[13px] font-normal outline-none focus:ring-2 focus:ring-[#CF3A0B]/40" />
            </label>
            {repMsg && <p className="mt-1 text-[12px] font-bold text-[#A82E06]" role="alert">{repMsg}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={rep === "busy"} onClick={() => void sendReport()} className="inline-flex min-h-[40px] flex-[1_1_auto] items-center justify-center rounded-[14px] px-3 text-[13px] font-extrabold text-white disabled:opacity-60" style={{ background: OWNER }}>{rep === "busy" ? "…" : v655(lang, "vid_report_send")}</button>
              <button type="button" onClick={() => { setRep("closed"); setRepText(""); setRepMsg(""); }} className="inline-flex min-h-[40px] flex-[1_1_auto] items-center justify-center rounded-[14px] bg-white px-3 text-[13px] font-bold" style={{ color: INK, boxShadow: "inset 0 0 0 1.5px #FFD1B5" }}>{v655(lang, "vid_report_cancel")}</button>
            </div>
          </div>
        )}
        {rep === "done" && <p className="mt-1 text-[12px] font-bold" style={{ color: INK2 }} data-video-report-0512="done">{repMsg}</p>}
      </div>
    </div>
  );
}

/** Cœur « Garder » : propriétaire seulement (rien sinon). `label` : affiche « Garder / Gardé » à côté du cœur. */
export function FavHeart0512({ id, role, name, where, label = false, size = 44, quiet = false, className = "" }: { id: string; role: "sitter" | "walker"; name: string; where: string; label?: boolean; size?: number; quiet?: boolean; className?: string }) {
  const { lang } = useT();
  const favs = useFavs0512();
  const [err, setErr] = useState(false);
  useEffect(() => { loadFavs0512(); }, []);
  if (favs.status !== "ready" || !id) return null;
  const on = !!favs.ids[id];
  const busy = !!favs.busy[id];
  return (
    <span className={`${/\babsolute\b/.test(className) ? "" : "relative "}inline-flex ${className}`}>
      <button type="button" aria-pressed={on} disabled={busy} aria-label={v655(lang, on ? "fav_remove" : "fav_add", { name })} data-fav-0512={on ? "on" : "off"}
        onClick={async (e) => { e.stopPropagation(); e.preventDefault(); setErr(false); const ok = await toggleFav0512(id, role, where); if (!ok) setErr(true); }}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full transition active:scale-90 ${label ? "px-3.5" : ""}`}
        style={quiet ? { minHeight: size, minWidth: size, background: "transparent", color: OWNER } : { minHeight: size, minWidth: size, background: on ? "#FFEBDE" : "#fff", color: OWNER, boxShadow: on ? "inset 0 0 0 1.5px #FFCFB1" : "inset 0 0 0 1.5px #FFD1B5" }}>
        {/* quiet : cible tactile pleine, dessin discret (ligne repliée des candidats). */}
        <AppIcon name={on ? "heart-fill" : "heart"} size={quiet ? 19 : Math.round(size * 0.45)} color={on ? OWNER : quiet ? "#FE823C" : OWNER} />
        {label && <span className="whitespace-nowrap text-[13px] font-extrabold">{v655(lang, on ? "fav_kept" : "fav_keep")}</span>}
      </button>
      {err && <span role="alert" className="absolute right-0 top-full z-10 mt-1 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-[#A82E06] shadow">{v655(lang, "fav_err")}</span>}
    </span>
  );
}
