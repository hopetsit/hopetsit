"use client";
// 05/12 (LEO, build 655) — gardien / promeneur : « Ma présentation vidéo » (contrat CONTRAT_VIDEO_655.md).
// Choisir un fichier ou filmer (capture, téléphone) → contrôle DANS le navigateur (format, 60 Mo, 30 s) AVANT tout envoi →
// aperçu → envoi avec barre d'avancement (annulable) → en ligne. Remplacer, supprimer (confirmation). Vidéo masquée par
// l'admin : raison affichée. Fonction coupée (404 VIDEO_DISABLED) : le bloc disparaît. Gros fichier (> 40 Mo) : la version
// lisible peut arriver quelques dizaines de secondes plus tard → « Ta vidéo se prépare… », relecture toute seule.
// Tous les hooks avant le moindre retour.
import { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { useT } from "@/lib/i18n/LanguageProvider";
import { v655 } from "@/lib/i18n/v655";
import { ApiError, apiErrorCode, deletePresentationVideo0512, getMyPresentationVideo0512, uploadPresentationVideo0512, videoFeatureOn0512, type PresentationVideo655 } from "@/lib/api";
import { PREPARING_BYTES_0512, durationCheck0512, preCheck0512, uploadErrPlan0512, type VideoMsg0512 } from "@/lib/video0512";
import { TONE_0512 } from "@/components/V655";

type Phase = "probe" | "off" | "idle" | "checking" | "preview" | "uploading" | "deleting";
const INK = "#231715";
const INK2 = "#6E4F48";

function readDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    let done = false;
    const end = (x: number | null) => { if (!done) { done = true; window.clearTimeout(t); v.removeAttribute("src"); try { v.load(); } catch { /* rien */ } resolve(x); } };
    const t = window.setTimeout(() => end(null), 10000);
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration) && v.duration > 0) return end(v.duration);
      // webm sans durée dans l'en-tête : on saute à la fin pour la connaître.
      v.ondurationchange = () => { if (Number.isFinite(v.duration) && v.duration > 0) end(v.duration); };
      try { v.currentTime = 1e7; } catch { end(null); }
    };
    v.onerror = () => end(null);
    v.src = url;
  });
}

export function MyVideoBlock0512({ role }: { role: "sitter" | "walker" }) {
  const { lang } = useT();
  const tone = TONE_0512[role];
  const [phase, setPhase] = useState<Phase>("probe");
  const [mine, setMine] = useState<PresentationVideo655 | null>(null);
  const [msg, setMsg] = useState<VideoMsg0512 | null>(null);
  const [okMsg, setOkMsg] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [localUrl, setLocalUrl] = useState("");
  const [localSec, setLocalSec] = useState<number | null>(null);
  const [pct, setPct] = useState(0);
  const [confirmDel, setConfirmDel] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [playKey, setPlayKey] = useState(0);
  const abortRef = useRef<(() => void) | null>(null);
  const pickRef = useRef<HTMLInputElement | null>(null);
  const filmRef = useRef<HTMLInputElement | null>(null);
  const [touch, setTouch] = useState(false);
  const errRef = useRef<HTMLParagraphElement | null>(null);
  // Un message d'erreur arrive sous les boutons : on l'amène à l'écran (la vidéo 4:5 peut le pousser hors de la vue).
  useEffect(() => { if (msg?.key) errRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [msg]);

  useEffect(() => {
    let alive = true;
    try { setTouch(window.matchMedia("(pointer: coarse)").matches); } catch { /* rien */ }
    (async () => {
      const on = await videoFeatureOn0512();
      if (!alive) return;
      if (!on) { setPhase("off"); return; }
      try { const v = await getMyPresentationVideo0512(); if (alive) setMine(v); } catch { /* profil illisible : on propose l'envoi */ }
      if (alive) setPhase("idle");
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => () => { if (localUrl) URL.revokeObjectURL(localUrl); }, [localUrl]);
  // Vidéo encore en préparation : on relit l'adresse toutes les 8 s (3 min au plus).
  useEffect(() => {
    if (!preparing || !mine) return;
    let n = 0;
    const id = window.setInterval(() => { n += 1; setPlayKey((k) => k + 1); if (n >= 22) window.clearInterval(id); }, 8000);
    return () => window.clearInterval(id);
  }, [preparing, mine]);

  async function onFile(f: File | undefined) {
    setMsg(null); setOkMsg("");
    if (!f) return;
    const pre = preCheck0512(f);
    if (pre) { setMsg(pre); return; }
    setPhase("checking");
    const url = URL.createObjectURL(f);
    const sec = await readDuration(url);
    const bad = sec != null ? durationCheck0512(sec) : null;
    if (bad) { URL.revokeObjectURL(url); setMsg(bad); setPhase("idle"); return; }
    if (localUrl) URL.revokeObjectURL(localUrl);
    setFile(f); setLocalUrl(url); setLocalSec(sec); setPhase("preview");
  }
  async function send() {
    // 05/12 (ZOE) — double appui sur « Envoyer » : un seul envoi (chacun compte dans les 5 envois par 24 h du serveur).
    if (!file || abortRef.current) return;
    setMsg(null); setPct(0); setPhase("uploading");
    const up = uploadPresentationVideo0512(file, setPct);
    abortRef.current = up.abort;
    try {
      const v = await up.done;
      abortRef.current = null;
      setMine(v); setPreparing(file.size > PREPARING_BYTES_0512); setFile(null);
      if (localUrl) URL.revokeObjectURL(localUrl);
      setLocalUrl(""); setPhase("idle"); setOkMsg(v655(lang, "my_sent"));
      trackSiteEvent("cta_click", { label: "video_ajoutee" });
    } catch (e) {
      abortRef.current = null;
      const code = apiErrorCode(e);
      if (code === "ABORTED") { setPhase("preview"); return; }
      const plan = uploadErrPlan0512(code, e instanceof ApiError ? e.status : 0, e instanceof ApiError ? e.details : null);
      trackSiteEvent("cta_click", { label: `video_echec_${(code || (e instanceof ApiError ? String(e.status) : "reseau")).toLowerCase()}`.slice(0, 40) });
      if (plan.hide) { setPhase("off"); return; }
      setMsg(plan); setPhase("preview");
    }
  }
  async function remove() {
    setMsg(null); setOkMsg(""); setPhase("deleting");
    try {
      await deletePresentationVideo0512();
      setMine(null); setConfirmDel(false); setPreparing(false); setPhase("idle"); setOkMsg(v655(lang, "my_deleted"));
      trackSiteEvent("cta_click", { label: "video_supprimee" });
    } catch (e) {
      if (apiErrorCode(e) === "VIDEO_DISABLED") { setPhase("off"); return; }
      setMsg({ key: e instanceof ApiError && e.status === 0 ? "err_net" : "err_delete" }); setPhase("idle");
    }
  }
  function cancelPreview() {
    if (localUrl) URL.revokeObjectURL(localUrl);
    setLocalUrl(""); setFile(null); setLocalSec(null); setMsg(null); setPhase("idle");
  }

  if (phase === "off") return null;
  const hidden = mine?.status === "hidden";
  const pickButtons = (primaryLabel: string) => (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" onClick={() => pickRef.current?.click()} data-myvideo-pick="" className="relative inline-flex min-h-[48px] flex-[1_1_auto] items-center justify-center gap-2 overflow-hidden rounded-[16px] px-4 text-[15px] font-extrabold text-white transition active:scale-[0.97]" style={{ background: `linear-gradient(180deg, ${tone.c}, ${tone.dark})` }}>
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/15" />
        <span className="relative grid h-7 w-7 place-items-center rounded-full bg-white"><AppIcon name="gallery" size={14} color={tone.dark} /></span>
        <span className="relative whitespace-nowrap">{primaryLabel}</span>
      </button>
      {touch && (
        <button type="button" onClick={() => filmRef.current?.click()} data-myvideo-film="" className="inline-flex min-h-[48px] flex-[1_1_auto] items-center justify-center gap-2 rounded-[16px] bg-white px-4 text-[15px] font-extrabold" style={{ color: tone.dark, boxShadow: `inset 0 0 0 1.5px ${tone.dark}` }}>
          <AppIcon name="camera" size={18} color={tone.dark} /><span className="whitespace-nowrap">{v655(lang, "my_film")}</span>
        </button>
      )}
    </div>
  );

  return (
    <section className="rounded-[24px] bg-white p-4 md:p-5" style={{ boxShadow: "0 8px 24px -16px rgba(35,23,21,.35)" }} data-myvideo-0512={phase} aria-labelledby="myvideo-title">
      <input ref={pickRef} type="file" accept="video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.webm,.m4v" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} data-myvideo-input="pick" />
      <input ref={filmRef} type="file" accept="video/*" capture="user" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} data-myvideo-input="film" />
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: tone.pale }}><AppIcon name="play" size={18} color={tone.dark} /></span>
        <div className="min-w-0 flex-1">
          <h2 id="myvideo-title" className="font-display text-xl font-bold tracking-[-0.02em]" style={{ color: INK }}>{v655(lang, "my_title")}</h2>
          <p className="mt-0.5 text-[13px] leading-snug" style={{ color: INK2 }}>{v655(lang, "my_sub")}</p>
        </div>
      </div>

      {phase === "probe" && <div className="mt-4 h-24 animate-pulse rounded-2xl" style={{ background: tone.pale }} />}

      {phase !== "probe" && hidden && mine && (
        <div className="mt-4 rounded-2xl p-3" style={{ background: "#FBE9E5" }} data-myvideo-hidden="">
          <p className="text-[13px] font-extrabold text-[#9E1F0B]">{v655(lang, "my_hidden")}</p>
          {mine.hiddenReason && <p className="mt-0.5 text-[13px] font-semibold leading-snug" style={{ color: INK }}>{v655(lang, "my_hidden_reason", { reason: mine.hiddenReason })}</p>}
          <p className="mt-0.5 text-[12px] font-semibold" style={{ color: INK2 }}>{v655(lang, "my_hidden_next")}</p>
        </div>
      )}

      {(phase === "idle" || phase === "deleting") && mine && (
        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,260px)_1fr] md:items-start">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[260px] overflow-hidden rounded-[20px]" style={{ background: INK }}>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video key={playKey} src={mine.url} poster={mine.thumbUrl || undefined} controls playsInline preload={preparing ? "metadata" : "none"} className="absolute inset-0 h-full w-full object-contain" data-myvideo-player=""
              onError={() => setPreparing(true)} onLoadedMetadata={() => setPreparing(false)} onLoadedData={() => setPreparing(false)} onCanPlay={() => setPreparing(false)} />
            {preparing && (
              <div className="pointer-events-none absolute inset-x-0 top-0 p-3 text-center text-[12px] font-bold leading-snug text-white" style={{ background: "rgba(35,23,21,.78)" }} data-myvideo-preparing="" role="status">{v655(lang, "my_preparing")}</div>
            )}
          </div>
          <div className="min-w-0">
            {!hidden && <p className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-extrabold" style={{ background: "#DEF7E5", color: "#0F7C37" }} data-myvideo-online=""><AppIcon name="check" size={13} color="#0F7C37" />{v655(lang, "my_online", { n: mine.durationSec || "—" })}</p>}
            {okMsg && <p className="mt-2 text-[13px] font-bold" style={{ color: "#0F7C37" }} role="status">{okMsg}</p>}
            {confirmDel ? (
              <div className="mt-3 rounded-2xl p-3" style={{ background: "var(--z-tint-soft, #FAF1EC)" }} data-myvideo-confirm="">
                <p className="text-[13px] font-bold leading-snug" style={{ color: INK }}>{v655(lang, "my_delete_confirm")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={phase === "deleting"} onClick={() => void remove()} className="inline-flex min-h-[44px] flex-[1_1_auto] items-center justify-center rounded-[14px] px-4 text-[14px] font-extrabold text-white disabled:opacity-60" style={{ background: "#B42318" }} data-myvideo-delete-yes="">{phase === "deleting" ? "…" : v655(lang, "my_delete_yes")}</button>
                  <button type="button" onClick={() => setConfirmDel(false)} className="inline-flex min-h-[44px] flex-[1_1_auto] items-center justify-center rounded-[14px] bg-white px-4 text-[14px] font-bold" style={{ color: INK, boxShadow: "inset 0 0 0 1.5px #EAD6CB" }}>{v655(lang, "my_delete_no")}</button>
                </div>
              </div>
            ) : (
              <>
                {pickButtons(v655(lang, "my_replace"))}
                <button type="button" onClick={() => { setConfirmDel(true); setOkMsg(""); }} className="mt-2 min-h-[40px] text-[13px] font-bold underline underline-offset-2" style={{ color: "#9E1F0B" }} data-myvideo-delete="">{v655(lang, "my_delete")}</button>
              </>
            )}
          </div>
        </div>
      )}

      {(phase === "idle" || phase === "checking") && !mine && (
        <div className="mt-4">
          {okMsg && <p className="mb-2 text-[13px] font-bold" style={{ color: "#0F7C37" }} role="status">{okMsg}</p>}
          <div className="rounded-2xl p-3" style={{ background: tone.pale }}>
            <p className="text-[13px] font-extrabold" style={{ color: tone.dark }}>{v655(lang, "my_q_title")}</p>
            <ol className="mt-1.5 space-y-1">
              {["my_q1", "my_q2", "my_q3"].map((k, i) => (
                <li key={k} className="flex items-start gap-2 text-[14px] font-semibold leading-snug" style={{ color: INK }}>
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-extrabold text-white" style={{ background: tone.c }}>{i + 1}</span>{v655(lang, k)}
                </li>
              ))}
            </ol>
          </div>
          {phase === "checking" ? <p className="mt-3 text-[13px] font-bold" style={{ color: INK2 }} role="status">{v655(lang, "my_checking")}</p> : pickButtons(v655(lang, "my_pick"))}
        </div>
      )}

      {(phase === "preview" || phase === "uploading") && (
        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,260px)_1fr] md:items-start" data-myvideo-preview="">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-[260px] overflow-hidden rounded-[20px]" style={{ background: INK }}>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            {localUrl && <video src={localUrl} controls playsInline preload="metadata" className="absolute inset-0 h-full w-full object-contain" />}
            <span className="absolute left-3 top-3 rounded-full bg-cream/95 px-2.5 py-1 text-[11px] font-extrabold" style={{ color: tone.dark }}>{v655(lang, "my_preview")}{localSec ? ` · ${Math.round(localSec)} s` : ""}</span>
          </div>
          <div className="min-w-0">
            {phase === "uploading" ? (
              <div data-myvideo-progress={pct}>
                <p className="text-[14px] font-extrabold" style={{ color: tone.dark }} role="status">{v655(lang, "my_sending", { pct })}</p>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-full" style={{ background: tone.pale }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${tone.c}, ${tone.dark})` }} />
                </div>
                <button type="button" onClick={() => abortRef.current?.()} className="mt-3 min-h-[40px] text-[13px] font-bold underline underline-offset-2" style={{ color: INK2 }}>{v655(lang, "my_cancel")}</button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button type="button" onClick={() => void send()} data-myvideo-send="" className="relative inline-flex min-h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-[16px] px-4 text-[15px] font-extrabold text-white transition active:scale-[0.97]" style={{ background: `linear-gradient(180deg, ${tone.c}, ${tone.dark})` }}>
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/15" />
                  <span className="relative grid h-7 w-7 place-items-center rounded-full bg-white"><AppIcon name="check" size={14} color={tone.dark} /></span>
                  <span className="relative whitespace-nowrap">{v655(lang, "my_send")}</span>
                </button>
                <button type="button" onClick={cancelPreview} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[16px] bg-white px-4 text-[14px] font-bold" style={{ color: INK, boxShadow: "inset 0 0 0 1.5px #EAD6CB" }}>{v655(lang, "my_other")}</button>
              </div>
            )}
          </div>
        </div>
      )}

      {msg && msg.key && <p ref={errRef} className="mt-3 rounded-xl px-3 py-2 text-[13px] font-bold leading-snug" style={{ background: "#FBE9E5", color: "#9E1F0B" }} role="alert" data-myvideo-err={msg.key}>{v655(lang, msg.key, msg.vars || {})}</p>}
    </section>
  );
}
export default MyVideoBlock0512;
