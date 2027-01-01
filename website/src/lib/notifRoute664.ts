// 664 (LEO, 13/12/2026 — cahier de Daniel, §1) — où mène une notification SUR LE SITE, une seule règle pour la bannière en
// direct et la liste du tableau de bord : le dossier, la conversation ou la page concernée, jamais « quelque part ».
// Pur (testé par scripts/test-notif664.mjs). Les types sont ceux de backend/src/locales/<lang>/notifications.json.
export type NotifLike664 = { type?: string; data?: Record<string, unknown> | null };
export type NotifCategory664 = "messages" | "bookings" | "payments" | "friends" | "pawmap" | "live" | "reviews" | "subscriptions";

const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

export function notifRoute664(n: NotifLike664, role: string): string | null {
  const ty = str(n.type).toLowerCase();
  const d = (n.data || {}) as Record<string, unknown>;
  const conv = str(d.conversationId);
  const booking = str(d.bookingId);
  const app = str(d.applicationId);
  const post = str(d.postId);
  const q = encodeURIComponent;
  const isOwner = role === "owner";
  const chat = conv ? `/chat?c=${q(conv)}` : "/chat";
  const dossier = booking ? `/bookings?id=${q(booking)}` : app ? (isOwner ? `/application/${q(app)}` : `/bookings?id=${q(app)}`) : "";

  // Messages
  if (ty === "new_message" || ty === "message" || ty === "chat_auto_welcome" || ty === "chat_addon_activated") return chat;
  // 676 — message de l'équipe : sa conversation ; les anciens messages privés (sans `teamChat`) restent dans la cloche.
  if (ty === "admin_private_2712" && str(d.teamChat) === "1") return "/chat?equipe=1";
  if (ty === "booking_paid_chat_unlocked") return dossier || chat;
  // 667 — rencontre gratuite : sa carte est dans la conversation ; après la rencontre, l'écran « Alors, cette rencontre ? ».
  if (ty.startsWith("pre_meet_")) return conv ? (ty.startsWith("pre_meet_after_owner") ? `${chat}&rencontre=suite` : chat) : "/chat";
  // 620b (24/10) — candidature recalculée : le propriétaire voit ses candidats ; le prestataire ses tarifs ou son dossier.
  if (ty === "post_dates_required") return app ? `/posts?application=${q(app)}` : "/posts";
  if (ty === "application_service_changed" && !isOwner) return "/dashboard#rates-620";
  if (ty === "rate_to_confirm_2511") return "/sitter-setup";
  // 676 — « il manque ton prix » (30/12) : proposer un prix ou écrire au propriétaire = sa candidature ; sinon, ses tarifs.
  // Avant : toucher ces quatre avis ne menait nulle part sur le site.
  if (ty === "rate_walk_offer_3012" || ty === "rate_walk_dates_3012") return dossier || "/bookings?vue=demandes";
  if (ty === "rate_walk_3012" || ty === "rate_visit_3012") return "/dashboard#rates-620";
  // Demandes près de chez moi / demande qui m'est adressée / demande publiée
  if (ty.startsWith("new_request") || ty === "post_new" || ty === "application_rejected_other_accepted") return post && !isOwner ? `/posts?open=${q(post)}` : "/posts";
  if (ty === "request_expiry_617" || ty.startsWith("post_published") || ty === "owner_publish_nudge_2711") return "/posts";
  // Suivi en direct
  if (ty === "walk_started" || ty === "walk_finished") return booking ? `/walk/${q(booking)}` : "/bookings";
  if (ty.startsWith("live_") || ty.includes("tracking") || ty.includes("pawfollow_request")) return conv ? chat : booking ? `/walk/${q(booking)}` : "/friends/live";
  // Amis, famille
  if (ty.startsWith("friend_")) return "/friends";
  if (ty.startsWith("family_")) return "/family";
  // Argent
  if (ty.startsWith("payout_") || ty.startsWith("withdrawal_") || ty === "wallet_credited") return "/invoices";
  // Tout le déroulé d'une réservation ou d'une candidature : LE dossier.
  if (/^(booking|application|service|handover|pay_later|refund|payment)_/.test(ty) || ty === "visit_report" || ty === "review_request_617" || ty === "owner_viewed_2411") return dossier || (ty.startsWith("application_") && isOwner ? "/posts" : ty.startsWith("application_") ? "/bookings?vue=demandes" : "/bookings");
  // Profil
  if (ty === "new_review" || ty === "premium_achieved" || ty === "top_sitter_achieved" || ty.startsWith("kyc_") || ty === "sitter_invite_1610") return "/profile";
  // Carte, boutique
  if (ty.startsWith("pawspot_") || ty === "sos_pet_nearby" || ty === "lost_pet_sighting" || ty === "good_samaritan_premium") return "/map";
  if (ty.startsWith("app_update")) return "/download"; // « mets à jour l'app » : les deux magasins
  if (ty.includes("boost") || ty.startsWith("subscription_") || ty === "referral_credited" || ty.includes("promo")) return "/boutique";
  return dossier || null;
}

/** Catégorie des réglages « ce que je reçois » : même mappage que le serveur (notificationSender.categoryForType). */
export function notifCategory664(type: unknown): NotifCategory664 {
  const t = str(type).toLowerCase();
  if (["new_message", "chat_auto_welcome", "chat_addon_activated", "booking_paid_chat_unlocked", "admin_private_2712"].includes(t)) return "messages";
  if (["wallet_credited", "kyc_payment_succeeded", "kyc_reminder_2312", "referral_credited", "app_update_0912"].includes(t) || /^(payment|payout|withdrawal)_/.test(t)) return "payments";
  if (["lost_pet_sighting", "sos_pet_nearby", "map_boost_activated", "profile_boost_activated", "pawspot_validated", "pawspot_popular", "good_samaritan_premium"].includes(t)) return "pawmap";
  if (["live_still_active", "live_session_ended"].includes(t) || t.startsWith("live_tracking_")) return "live";
  if (["new_review", "premium_achieved", "top_sitter_achieved"].includes(t)) return "reviews";
  if (["subscription_activated", "subscription_gift_669", "kyc_verified", "kyc_rejected", "kyc_confirm_2312"].includes(t)) return "subscriptions";
  if (/^(friend|family)_/.test(t)) return "friends";
  return "bookings";
}

/** De quoi parle cet avis : deux avis sur le même dossier à quelques secondes d'écart = une seule bannière, un seul son. */
export function notifSubject664(n: NotifLike664): string {
  const d = (n.data || {}) as Record<string, unknown>;
  const ty = str(n.type).toLowerCase();
  if ((ty === "new_message" || ty === "chat_auto_welcome") && str(d.conversationId)) return `conversationId:${str(d.conversationId)}`;
  for (const k of ["bookingId", "applicationId", "conversationId", "postId"]) { const v = str(d[k]); if (v) return `${k}:${v}`; }
  return "";
}

/** Titre et ligne : sans emoji (la patte est déjà là), espaces resserrés. */
export function cleanNotifText664(s: unknown): string {
  return str(s).replace(/[\p{Extended_Pictographic}️‍]/gu, "").replace(/\s+/g, " ").trim();
}
