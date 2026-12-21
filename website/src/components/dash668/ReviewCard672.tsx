"use client";

// 672 (LEO, 21/12/2026 — même carte que l'accueil de l'app, PAM) — « AVIS REÇU » sur le tableau de bord : quand la
// personne reçoit un avis (notification NEW_REVIEW non lue du profil actif), une carte en tête : prénom de l'auteur,
// étoiles, début du commentaire, « Voir l'avis ». Un appui sur « Voir l'avis » ouvre l'avis en entier ET le marque vu
// (la notification passe en lue, sur tous les appareils) ; « J'ai vu » ferme la carte. Rien à montrer → rien.
// Données : routes existantes seulement — GET /notifications/my (type, reviewId, note, commentaire, destinataire) et
// GET /reviews?revieweeId&revieweeRole (auteur, commentaire entier). Auteur introuvable → « Tu as reçu un nouvel avis ».
// ⚠️ Tous les hooks en tête du composant, avant tout retour.
import { useCallback, useEffect, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { getMyNotifications, getReceivedReview672, markNotificationRead, type AppNotification, type AuthRole, type ReceivedReview672 } from "@/lib/api";
import { useSocketEvent } from "@/lib/useSocket";
import type { Lang } from "@/lib/i18n/langs";
import { w672 } from "@/lib/i18n/web672";
import { whenText663 } from "@/lib/slot663";
import { ROLE668 } from "./model668";

// Rangés sous des clés « ink » / « fg » : le mode sombre (dark1812/inline.js) les remplace par leur version claire.
const TXT = { ink: "#2b1712", fg: "#704136" };
const INK = TXT.ink;
const INK2 = TXT.fg;
const STAR = "#E59A00";
const STAR_OFF = "#FBE3A6";

type Item672 = { notif: AppNotification; rating: number; comment: string; review: ReceivedReview672 | null };

const isReview = (n: AppNotification) => String(n.type || "").toLowerCase() === "new_review" && !n.readAt;

function Stars({ n, lang, size = 18 }: { n: number; lang: Lang; size?: number }) {
  const v = Math.max(0, Math.min(5, Math.round(n)));
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={w672(lang, "rev_stars", { n: v })} data-review672-stars={v}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.8l2.75 5.9 6.45.72-4.8 4.38 1.33 6.36L12 16.9l-5.73 3.26 1.33-6.36-4.8-4.38 6.45-.72z" fill={i <= v ? STAR : STAR_OFF} />
        </svg>
      ))}
    </span>
  );
}

export function ReviewCard672({ role, lang }: { role: AuthRole; lang: Lang }) {
  const [items, setItems] = useState<Item672[]>([]);
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = (await getMyNotifications(30)).filter(isReview);
        const out: Item672[] = [];
        for (const n of list.slice(0, 5)) {
          const d = (n.data || {}) as Record<string, unknown>;
          const raw = n as AppNotification & { recipientId?: string; recipientRole?: string };
          const review = await getReceivedReview672(String(d.reviewId || ""), String(raw.recipientId || ""), String(raw.recipientRole || role));
          out.push({ notif: n, rating: review?.rating || Number(d.rating) || 0, comment: review?.comment || String(d.comment || ""), review });
        }
        if (alive) setItems(out);
      } catch { if (alive) setItems([]); }
    })();
    return () => { alive = false; };
  }, [role, tick]);

  // Un avis qui arrive en direct, ou lu sur un autre appareil : la carte se met à jour.
  useSocketEvent("notification.new", (p: unknown) => { if (String((p as { type?: string })?.type || "").toLowerCase() === "new_review") setTick((n) => n + 1); });
  useSocketEvent("notification.read", () => setTick((n) => n + 1));

  const first = items[0] || null;
  const see = useCallback(() => {
    if (!first) return;
    setOpen(true);
    trackSiteEvent("cta_click", { label: "dash672_avis_voir" });
    void markNotificationRead(first.notif.id).catch(() => { /* relu au prochain passage */ });
  }, [first]);
  const done = useCallback(() => {
    if (!first) return;
    void markNotificationRead(first.notif.id).catch(() => { /* idem */ });
    setOpen(false);
    setItems((prev) => prev.slice(1));
  }, [first]);

  if (!first) return null;
  const R = ROLE668[role];
  const name = (first.review?.reviewerName || "").split(/\s+/)[0] || "";
  const title = name ? w672(lang, "rev_from", { name }) : w672(lang, "rev_from_anon");
  const text = first.comment.trim();
  const short = text.length > 110 ? `${text.slice(0, 107).trimEnd()}…` : text;
  const more = items.length - 1;
  const date = first.review?.createdAt || first.notif.createdAt;
  const ini = (name[0] || "★").toUpperCase();

  return (
    <section className="mt-4 overflow-hidden rounded-[24px] bg-white" style={{ boxShadow: `0 0 0 1.5px ${R.line}, 0 12px 30px -18px rgba(124,47,12,.4)` }} aria-labelledby="review672-title" data-review672={open ? "open" : "closed"}>
      <div className="flex items-center gap-2 px-4 pt-3.5 text-[12.5px] font-extrabold uppercase tracking-[0.07em]" style={{ color: R.action }}>
        <AppIcon name="star" size={15} color={R.action} />{w672(lang, "rev_title")}
        {more > 0 && <span className="ml-auto rounded-full px-2 py-0.5 text-[12px] normal-case tracking-normal" style={{ background: R.tint, color: R.deep }}>{w672(lang, "rev_more", { n: more })}</span>}
      </div>
      <div className="flex items-start gap-3 px-4 pb-4 pt-2.5">
        {first.review?.reviewerAvatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={first.review.reviewerAvatar} alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-full object-cover" style={{ boxShadow: `0 0 0 2.5px #fff, 0 0 0 4px ${R.main}` }} />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full font-display text-[18px] font-bold text-white" style={{ background: R.main }} aria-hidden="true">{ini}</span>
        )}
        <div className="min-w-0 flex-1">
          <p id="review672-title" className="break-words font-display text-[17px] font-bold leading-snug" style={{ color: INK }} data-review672-title="">{title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Stars n={first.rating} lang={lang} />
            {open && date && <span className="text-[13px] font-semibold" style={{ color: INK2 }}>{whenText663(new Date(date), lang)}</span>}
          </div>
          {text && (
            <p className="mt-2 whitespace-pre-line break-words text-[15px] leading-relaxed" style={{ color: INK }} data-review672-comment={open ? "full" : "short"}>
              {open ? text : `« ${short} »`}
            </p>
          )}
        </div>
      </div>
      <div className="px-4 pb-4">
        {open ? (
          <button type="button" onClick={done} className="k667-btn k667-btn--soft w-full" style={{ ["--k-action" as string]: R.action }} data-review672-done="">{w672(lang, "rev_close")}</button>
        ) : (
          <button type="button" onClick={see} className="k667-btn w-full" style={{ ["--k-action" as string]: R.action }} data-review672-see="">
            <AppIcon name="star" size={17} color="#fff" />{w672(lang, "rev_see")}
          </button>
        )}
      </div>
    </section>
  );
}
