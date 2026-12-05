// 05/12 (655) — présentation vidéo : règles pures (testées par scripts/test-leo0512.mjs).
// Vérifié AVANT l'envoi, dans le navigateur : format, poids (60 Mo) et durée (30 s ; le serveur tolère 32 s, on refuse
// au-delà de 30,5 s pour ne jamais gâcher un des 5 envois par 24 h).
export const VIDEO_MAX_SEC_0512 = 30;
export const VIDEO_MAX_MB_0512 = 60;
const OK_EXT = /\.(mp4|mov|webm|m4v)$/i;
const OK_MIME = /^video\/(mp4|quicktime|webm|x-m4v)$/i;

export type VideoMsg0512 = { key: string; vars?: Record<string, string | number>; hide?: boolean; retry?: boolean };

/** Format et poids, avant même de lire la durée. */
export function preCheck0512(f: { name?: string; type?: string; size?: number }): VideoMsg0512 | null {
  const typeOk = OK_MIME.test(f.type || "") || ((!f.type || f.type === "application/octet-stream") && OK_EXT.test(f.name || ""));
  if (!typeOk) return { key: "err_format" };
  const mb = (f.size || 0) / (1024 * 1024);
  if (mb > VIDEO_MAX_MB_0512) return { key: "err_local_big", vars: { mb: Math.ceil(mb) } };
  if (!f.size) return { key: "err_format" };
  return null;
}
/** Durée lue par le navigateur (null = illisible). */
export function durationCheck0512(sec: number | null): VideoMsg0512 | null {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return { key: "err_format" };
  if (sec > VIDEO_MAX_SEC_0512 + 0.5) return { key: "err_local_long", vars: { n: Math.round(sec) } };
  return null;
}
/** Un message par code du serveur (contrat + « Précisions du serveur »). */
export function uploadErrPlan0512(code: string, status: number, details: unknown): VideoMsg0512 {
  const d = (details && typeof details === "object" ? details : {}) as { maxMb?: unknown; maxSec?: unknown };
  switch (code) {
    case "VIDEO_REQUIRED": return { key: "err_required" };
    case "VIDEO_FORMAT": return { key: "err_format" };
    case "VIDEO_TOO_LARGE": return { key: "err_big", vars: { mb: Number(d.maxMb) > 0 ? Number(d.maxMb) : VIDEO_MAX_MB_0512 } };
    case "VIDEO_TOO_LONG": return { key: "err_long", vars: { n: Number(d.maxSec) > 0 ? Number(d.maxSec) : VIDEO_MAX_SEC_0512 } };
    case "VIDEO_DISABLED": return { key: "", hide: true };
    case "VIDEO_RATE": return { key: "err_rate" };
    case "USER_NOT_FOUND": return { key: "err_user" };
    case "VIDEO_UPLOAD_FAILED": return { key: "err_failed", retry: true };
    default:
      if (status === 0) return { key: "err_net", retry: true };
      if (status === 401) return { key: "err_user" };
      if (status === 413) return { key: "err_big", vars: { mb: VIDEO_MAX_MB_0512 } };
      return { key: "err_failed", retry: true };
  }
}
/** Signalement : clé du message selon la réponse. */
export function reportPlan0512(ok: boolean, already: boolean, code: string, status: number): { key: string; done: boolean } {
  if (ok) return { key: already ? "vid_report_already" : "vid_report_ok", done: true };
  if (code === "VIDEO_REPORT_SELF") return { key: "vid_report_self", done: true };
  if (code === "VIDEO_NOT_FOUND" || code === "VIDEO_DISABLED") return { key: "vid_report_gone", done: true };
  if (status === 401) return { key: "vid_report_login", done: true };
  return { key: "vid_report_err", done: false };
}
/** Une vidéo de plus de 40 Mo peut ne pas être lisible quelques dizaines de secondes après l'envoi. */
export const PREPARING_BYTES_0512 = 40 * 1024 * 1024;
