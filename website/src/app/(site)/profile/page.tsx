"use client";

// v23.1 part 146 — Page profil : voir + éditer mes infos.
// Miroir simplifié de l'écran "Mon profil" de l'app Flutter.

import Link from "@/components/SiteLink";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
// 1011 (ZOE, ordre de Daniel « les pages ne sont pas à jour dans les autres langues ») — textes en 9 langues.
import { g1011 } from "@/lib/i18n/langues1011";
import BackLink from "@/components/BackLink";
import {
  ApiError,
  confirmEmailChange,
  getMapVisibility,
  getMyProfile,
  getStoredUser,
  setMapVisibility,
  type MapVisibility,
  getSubscriptionStatus,
  requestEmailChange,
  resendEmailChange,
  updateMyProfile,
  uploadMyAvatar,
  UserProfile,
} from "@/lib/api";
import { PromoCodeBox } from "@/components/PromoCodeBox";
import { BillingInfoSection } from "@/components/BillingInfoSection";
import { VisibilityPills } from "@/components/MapVisibility";
import { NotifSounds664 } from "@/components/NotifSounds664";
import { FeedRadius672 } from "@/components/FeedRadius672";
import { ProfileSkeleton2910 } from "@/components/Skeleton2910";
import { AppIcon } from "@/components/AppIcon";
import { Row667 } from "@/components/Kit667";
import { ds667 } from "@/lib/i18n/design667";
import { h664 } from "@/lib/i18n/hub664";
import { errText667 } from "@/lib/err667";

// v402 — Daniel : "le badge avec le nombre de jours restants des abonnements
// doit apparaître sur les 3 profils". Chip par abo actif (Premium / PawFollow /
// PawFamily / PawSpot) avec les jours restants.
type SubChip = { name: string; days: number | null };

export default function ProfilePage() {
  const { t, lang } = useT();
  const g = (k: string) => g1011(lang, k);
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  // Form fields (controlled)
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  // v413 — parité app : préférences + 2FA (synchro app↔web).
  const [prefs, setPrefs] = useState({
    notifications: true,
    quickReplies: true,
    sendPhotosVideos: true,
    pawMapInsurance: true,
    flexibleCancellation: true,
  });
  // 25/09 (PawMap 586, point 3) — « masquer mon profil » devient « qui me voit
  // sur la carte » à 3 états, lu et écrit sur la MÊME route que la carte
  // (/users/me/map-prefs), tout de suite, hors du bouton Enregistrer. Les
  // préférences du formulaire n'envoient plus que les clés modifiées (le
  // serveur v586 fusionne clé par clé).
  const loadedPrefsRef = useRef<Record<string, boolean> | null>(null);
  const [mapVis, setMapVis] = useState<MapVisibility>("all");
  const [mapVisBusy, setMapVisBusy] = useState(false);
  const [mapVisMsg, setMapVisMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!getStoredUser()) return;
    // 27/09 — Daniel : synchro avec l'app. Le réglage peut changer depuis le
    // téléphone : relu à l'ouverture ET à chaque retour sur l'onglet.
    const load = () => { getMapVisibility().then(setMapVis).catch(() => { /* repli : visible par tous */ }); };
    load();
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", load);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", load); };
  }, []);
  async function changeMapVis(v: MapVisibility) {
    if (mapVisBusy) return;
    setMapVisBusy(true);
    try {
      const got = await setMapVisibility(v);
      setMapVis(got);
      setMapVisMsg(t(got === "all" ? "v587_all_d" : got === "friends" ? "v587_friends_d" : "v587_hidden_d"));
    } catch {
      setMapVisMsg(t("m586_vis_error"));
    } finally {
      setMapVisBusy(false);
      setTimeout(() => setMapVisMsg(null), 2000);
    }
  }
  const [twoFactor, setTwoFactor] = useState(false);

  // v23.1 part 146 — upload avatar.
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // v402 — chips d'abonnement (jours restants).
  const [subChips, setSubChips] = useState<SubChip[]>([]);
  // v565 (point 3, contrat §3) — changement d'e-mail : nouvel e-mail + mot de
  // passe → code envoyé à la NOUVELLE adresse → confirmation (3 profils).
  const [emailStep, setEmailStep] = useState<"idle" | "form" | "code">("idle");
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setError(null);
    try {
      const updated = await uploadMyAvatar(file);
      setProfile(updated);
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 3000);
    } catch (err) {
      setError(errText667(err, lang));
    } finally {
      setUploadingAvatar(false);
      // Reset le input pour pouvoir re-uploader la même image plus tard.
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  useEffect(() => {
    if (!getStoredUser()) {
      router.replace("/login");
      return;
    }
    (async () => {
      try {
        const p = await getMyProfile();
        setProfile(p);
        setName(p.name || "");
        setMobile(p.mobile || "");
        setCountryCode(p.countryCode || "");
        setAddress(p.address || "");
        setBio(p.bio || "");
        // v413 — préférences (synchro avec l'app). Défauts = activé.
        const pr = p.preferences || {};
        const loaded = {
          notifications: pr.notifications !== false,
          quickReplies: pr.quickReplies !== false,
          sendPhotosVideos: pr.sendPhotosVideos !== false,
          pawMapInsurance: pr.pawMapInsurance !== false,
          flexibleCancellation: pr.flexibleCancellation !== false,
        };
        loadedPrefsRef.current = { ...loaded };
        setPrefs(loaded);
        setTwoFactor(p.twoFactorEnabled === true);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          router.replace("/login");
          return;
        }
        setError(errText667(e, lang));
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  // v402 — charge le statut d'abonnement et construit les chips jours-restants.
  useEffect(() => {
    (async () => {
      try {
        const st = await getSubscriptionStatus();
        const now = Date.now();
        const dleft = (d?: string | null) =>
          d ? Math.ceil((new Date(d).getTime() - now) / 86400000) : 0;
        const staff = st.currentPeriodEnd
          ? new Date(st.currentPeriodEnd).getFullYear() >= 2090
          : false;
        // 667 — le plus complet d'abord ; jours calculés sur les dates du serveur, jamais une date inventée.
        const chips: SubChip[] = [];
        const add = (name: string, d?: string | null) => { const n = dleft(d); if (n > 0) chips.push({ name, days: n }); };
        if (staff && dleft(st.premiumExpiry) <= 0) chips.push({ name: "Paw Premium", days: null });
        add("Paw Premium", st.premiumExpiry);
        if (st.plan === "monthly" || st.plan === "yearly") add("PawFollow", st.currentPeriodEnd);
        add("PawFamily", st.familyExpiry);
        add("PawSpot", st.pawspotExpiry);
        setSubChips(chips);
      } catch { /* pas connecté / pas d'abo → aucune chip */ }
    })();
  }, []);

  function emailErrorText(e: unknown): string {
    if (e instanceof ApiError) {
      if (e.status === 401) return t("profile_email_err_password");
      if (e.status === 409) return t("profile_email_err_taken");
      if (e.status === 400 && emailStep === "code") return t("profile_email_err_code");
      if (e.status === 400) return t("profile_email_err_format");
      if (e.message) return e.message;
    }
    return t("profile_email_err_generic");
  }

  async function handleEmailRequest(e: React.FormEvent) {
    e.preventDefault();
    if (emailBusy) return;
    setEmailBusy(true);
    setEmailMsg(null);
    try {
      await requestEmailChange(newEmail.trim(), emailPassword);
      setEmailPassword("");
      setEmailStep("code");
      setEmailMsg({ ok: true, text: t("profile_email_sent") });
    } catch (err) {
      setEmailMsg({ ok: false, text: emailErrorText(err) });
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleEmailConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (emailBusy) return;
    setEmailBusy(true);
    setEmailMsg(null);
    try {
      const res = await confirmEmailChange(emailCode.trim());
      const email = res?.email || newEmail.trim();
      setProfile((p) => (p ? { ...p, email } : p));
      setEmailStep("idle");
      setEmailCode("");
      setNewEmail("");
      setEmailMsg({ ok: true, text: t("profile_email_done") });
    } catch (err) {
      setEmailMsg({ ok: false, text: emailErrorText(err) });
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleEmailResend() {
    if (emailBusy) return;
    setEmailBusy(true);
    setEmailMsg(null);
    try {
      await resendEmailChange();
      setEmailMsg({ ok: true, text: t("profile_email_resent") });
    } catch (err) {
      // 429 = déjà renvoyé il y a moins de 2 min : le serveur le dit.
      setEmailMsg({ ok: false, text: err instanceof ApiError && err.message ? err.message : t("profile_email_err_generic") });
    } finally {
      setEmailBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateMyProfile({
        name: name.trim(),
        mobile: mobile.trim() || undefined,
        countryCode: countryCode.trim() || undefined,
        address: address.trim() || undefined,
        bio: bio.trim() || undefined,
        ...(() => {
          const base = loadedPrefsRef.current;
          const changed: Record<string, boolean> = {};
          for (const [k, v] of Object.entries(prefs)) if (!base || base[k] !== v) changed[k] = v;
          return Object.keys(changed).length ? { preferences: changed } : {};
        })(),
        twoFactorEnabled: twoFactor,
      });
      loadedPrefsRef.current = { ...prefs };
      setProfile(updated);
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 3000);
    } catch (e) {
      setError(errText667(e, lang));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    // 29/10 (LEO) — squelette à la hauteur du formulaire : la page ne saute plus quand le profil arrive
    // (mesuré : CLS 0,62–0,69 avec « Chargement… » seul → voir rapport LEO du 29/10).
    return <ProfileSkeleton2910 />;
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24">
        <p className="k667-alert">{error || errText667(null, lang)}</p>
      </div>
    );
  }

  const roleColor =
    profile.role === "owner" ? "owner" : profile.role === "walker" ? "walker" : "sitter";

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-5 md:pb-20 md:pt-12">
      <BackLink href="/dashboard" label={t("nav_dashboard")} />

      {/* 667 — vue « prof » du pack : en-tête au dégradé du rôle (photo, nom, rôle), trois raccourcis, puis les lignes. */}
      <div className="k667-hero k667-hero--grad mt-4" data-profil-667={profile.role}>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadingAvatar}
          className="group relative h-[84px] w-[84px] shrink-0 rounded-full md:h-[104px] md:w-[104px]"
          aria-label={g("prof_photo_aria")}
        >
          <span className="block h-full w-full overflow-hidden rounded-full" style={{ background: "var(--k-tint)", boxShadow: "0 0 0 3px #FFFAF1" }}>
            {profile.avatar?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar.url} alt="" className={`h-full w-full object-cover ${uploadingAvatar ? "animate-pulse" : ""}`} />
            ) : (
              <span className="flex h-full w-full items-center justify-center font-display text-[32px] font-bold" style={{ color: "var(--k-deep)" }}>
                {profile.name?.charAt(0).toUpperCase() || "?"}
              </span>
            )}
          </span>
          <span className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full" style={{ background: "#FFFAF1", color: "var(--k-action)" }} aria-hidden="true"><AppIcon name="camera" size={19} color="currentColor" /></span>
        </button>
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
        <div className="k667-hero-txt pl-2 pr-3">
          <h1 className="break-words">{profile.name || g("prof_title")}</h1>
          <p className="k667-hero-sub !mt-1 font-bold">{uploadingAvatar ? g("prof_uploading") : t(`dash_role_${profile.role}`)}</p>
          {profile.verified && <p className="mt-1 text-[14px] font-semibold text-white">{g("prof_email_verified")}</p>}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        {(profile.role === "owner"
          ? [{ href: "/pets", icon: "paw" as const, label: t("dash_card_pets_title") }, { href: "/posts", icon: "megaphone" as const, label: t("posts_my_title") }, { href: "/invoices", icon: "wallet" as const, label: h664(lang, "money") }]
          : [{ href: "/dashboard#tarifs", icon: "coins" as const, label: t("dash_card_setup_title") }, { href: "/sitter-setup", icon: "calendar" as const, label: t("dash_card_setup_sub") }, { href: "/invoices", icon: "wallet" as const, label: h664(lang, "wallet") }]
        ).map((x) => (
          <Link key={x.href} href={x.href} className="flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-[24px] bg-white px-2 py-3 text-center text-[13.5px] font-bold leading-tight text-ink">
            <span className="k667-tile" aria-hidden="true"><AppIcon name={x.icon} size={22} color="currentColor" /></span>{x.label}
          </Link>
        ))}
      </div>

      <div className="k667-list mt-3">
        {/* Point 1 des ajouts du 16/12 — l'accès en cours écrit dès le profil : « Paw Premium · 84 j » (dates du serveur). */}
        <Row667 icon="shop" href="/boutique" title={ds667(lang, "shop_row")} sub={subChips.length ? `${subChips[0].name} · ${subChips[0].days == null ? t("shop566_unlimited") : ds667(lang, subChips[0].days === 1 ? "day_left" : "days_left", { n: subChips[0].days })}${subChips.length > 1 ? ` · ${subChips.slice(1).map((c) => c.name).join(", ")}` : ""}` : t("dash_card_shop_sub")} data={{ "data-acces-profil-667": String(subChips.length) }} />
        <Row667 icon="star" href="/pawpoints" title={t("dash_card_pawpoints_title")} sub={t("dash_card_pawpoints_sub")} />
        <Row667 icon="friends" href="/friends" title={t("dash_card_friends_title")} sub={t("dash_card_friends_sub")} />
        <Row667 icon="question" href="/faq" title={ds667(lang, "help_row")} />
      </div>

      {/* 672 — « Distance des demandes » : la cible de « Demandes à 20 km autour de toi · Changer ». */}
      {(profile.role === "sitter" || profile.role === "walker") && (
        <div className="mt-4">
          <FeedRadius672 role={profile.role} lang={lang} current={Number((profile as UserProfile & { coverageRadiusKm?: number }).coverageRadiusKm) > 0 ? Number((profile as UserProfile & { coverageRadiusKm?: number }).coverageRadiusKm) : null} />
        </div>
      )}

      <h2 className="mt-8 font-display text-[22px] font-bold text-ink">{g("prof_title")}</h2>
      <p className="mt-1 text-[15px] text-ink-muted">{g("prof_intro")}</p>

      {/* v497 → v565 — Code promo sur le profil web (parité app : l'app l'a
          sur les 3 profils). Champ commun PromoCodeBox (check → redeem). */}
      <PromoCodeBox className="mt-6" />

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Field label={g("prof_name")}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px]"
          />
        </Field>

        {/* v565 (point 3) — e-mail modifiable : formulaire + code de vérification
            envoyé à la nouvelle adresse (contrat §3, 3 profils synchronisés). */}
        <div className="block">
          <span className="mb-1.5 block text-[14px] font-bold text-ink">
            {t("profile_email_label")}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={profile.email}
              disabled
              className="min-h-[50px] w-full rounded-[18px] border border-line bg-tint px-4 text-[16px] text-ink-muted"
            />
            {emailStep === "idle" && (
              <button
                type="button"
                onClick={() => {
                  setEmailStep("form");
                  setEmailMsg(null);
                }}
                className="shrink-0 rounded-full bg-tint px-4 py-2 text-xs font-semibold text-[var(--hps-role-ink)] transition hover:brightness-95"
              >
                {t("profile_email_change")}
              </button>
            )}
          </div>
          {emailStep !== "idle" && (
            <div className="mt-3 space-y-3 rounded-[20px] bg-[#FFEFE3] p-4">
              {emailStep === "form" ? (
                <>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink-muted">{t("profile_email_new")}</span>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      autoComplete="email"
                      className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink-muted">{t("profile_email_password")}</span>
                    <input
                      type="password"
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                      autoComplete="current-password"
                      className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => void handleEmailRequest(e)}
                      disabled={emailBusy || !newEmail.trim() || !emailPassword}
                      className="k667-btn !w-auto !min-h-[46px] !text-[15px]"
                    >
                      {emailBusy ? "…" : t("profile_email_send")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailStep("idle");
                        setEmailMsg(null);
                        setEmailPassword("");
                      }}
                      className="text-sm text-ink-muted hover:text-ink"
                    >
                      {t("profile_email_cancel")}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink-muted">
                      {t("profile_email_code")} · {newEmail}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={emailCode}
                      onChange={(e) => setEmailCode(e.target.value)}
                      className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[18px] tracking-[0.3em]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => void handleEmailConfirm(e)}
                      disabled={emailBusy || emailCode.trim().length < 4}
                      className="k667-btn !w-auto !min-h-[46px] !text-[15px]"
                    >
                      {emailBusy ? "…" : t("profile_email_confirm")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleEmailResend()}
                      disabled={emailBusy}
                      className="text-sm text-ink-muted hover:text-ink disabled:opacity-50"
                    >
                      {t("profile_email_resend")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailStep("idle");
                        setEmailMsg(null);
                        setEmailCode("");
                      }}
                      className="text-sm text-ink-muted hover:text-ink"
                    >
                      {t("profile_email_cancel")}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          {emailMsg && (
            <p
              role={emailMsg.ok ? "status" : "alert"}
              className={`mt-2 rounded-xl px-3 py-2 text-sm ${
                emailMsg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
              }`}
            >
              {emailMsg.text}
            </p>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
          <Field label={g("prof_dial")}>
            <input
              type="text"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              placeholder={lang === "en" ? "+1" : "+33"}
              className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px]"
            />
          </Field>
          <Field label={g("prof_phone")}>
            <input
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder={lang === "en" ? "(214) 555-0123" : "612345678"}
              className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px]"
            />
          </Field>
        </div>

        <Field label={g("prof_address")}>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={lang === "en" ? "123 Main St, Dallas, TX 75201" : lang === "fr" ? "123 rue de Paris, 75001 Paris" : ""}
            className="min-h-[50px] w-full rounded-[18px] border border-line bg-white px-4 text-[16px]"
          />
        </Field>

        <Field label={g("prof_bio")}>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            placeholder={g("prof_bio_ph")}
            className="w-full resize-none rounded-[18px] border border-line bg-white px-4 py-3 text-[16px]"
          />
        </Field>

        {/* v413 — Préférences (synchro app↔web). */}
        <div className="space-y-2.5 rounded-[24px] bg-tint-soft p-4">
          <h3 className="font-display text-[17px] font-bold text-ink">{g("prof_prefs")}</h3>
          {[
            { key: "notifications" as const, label: g("prof_p_notif"), hint: g("prof_p_notif_hint") },
            { key: "sendPhotosVideos" as const, label: g("prof_p_media"), hint: g("prof_p_media_hint") },
            { key: "quickReplies" as const, label: g("prof_p_quick"), hint: g("prof_p_quick_hint") },
            { key: "flexibleCancellation" as const, label: g("prof_p_cancel"), hint: g("prof_p_cancel_hint") },
            { key: "pawMapInsurance" as const, label: g("prof_p_insurance"), hint: g("prof_p_insurance_hint") },
          ].map((row) => (
            <label
              key={row.key}
              className="flex cursor-pointer items-center justify-between gap-3 min-h-[60px] rounded-[18px] bg-white px-4 py-2.5"
            >
              <span className="min-w-0">
                <span className="block text-[15px] font-bold text-ink">{row.label}</span>
                <span className="block text-xs text-ink-soft">{row.hint}</span>
              </span>
              <input
                type="checkbox"
                checked={prefs[row.key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [row.key]: e.target.checked }))}
                className="h-5 w-5 shrink-0 accent-walker"
              />
            </label>
          ))}
        </div>

        {/* 13/12 (664) — sons des notifications : même réglage que l'app, enregistré dès le toucher. */}
        <NotifSounds664 />

        {/* 25/09 (586, point 3) — qui me voit sur la carte : 3 pilules, même
            route que l'œil de la PawMap, enregistré dès le toucher. */}
        <div className="rounded-[24px] bg-tint-soft p-4">
          <h3 className="font-display text-[17px] font-bold text-ink">{t("m586_vis_title")}</h3>
          <VisibilityPills value={mapVis} busy={mapVisBusy} onChange={(v) => { void changeMapVis(v); }} labels={{ all: t("v587_all_t"), friends: t("v587_friends_t"), hidden: t("v587_hidden_t") }} descs={{ all: t("v587_all_d"), friends: t("v587_friends_d"), hidden: t("v587_hidden_d") }} notes={[t("v587_live"), t("v587_where")]} />
          {mapVisMsg && <p className="mt-2 text-xs font-bold text-[#210702]" role="status">{mapVisMsg}</p>}
        </div>

        {/* v413 — Sécurité : double authentification. */}
        <div className="space-y-2.5 rounded-[24px] bg-tint-soft p-4">
          <h3 className="font-display text-[17px] font-bold text-ink">{g("prof_security")}</h3>
          <label className="flex cursor-pointer items-center justify-between gap-3 min-h-[60px] rounded-[18px] bg-white px-4 py-2.5">
            <span className="min-w-0">
              <span className="block text-[15px] font-bold text-ink">{g("prof_2fa")}</span>
              <span className="block text-xs text-ink-soft">{g("prof_2fa_hint")}</span>
            </span>
            <input
              type="checkbox"
              checked={twoFactor}
              onChange={(e) => setTwoFactor(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-walker"
            />
          </label>
        </div>

        {error && (
          <div className="k667-alert" role="alert">
            {error}
          </div>
        )}
        {savedAt && (
          <div className="k667-ok" role="status">
            {g("prof_saved")}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className={`k667-btn k-${roleColor} !w-auto min-w-[170px]`}
          >
            {saving ? g("common_saving") : g("common_save")}
          </button>
          <Link
            href="/dashboard"
            className="text-sm text-ink-muted hover:text-ink"
          >
            {g("common_cancel")}
          </Link>
        </div>
      </form>

      {/* v566 — informations de facturation (NIF, NIE, CIF, SIRET, TVA, EIN,
          passeport…) reprises sur les factures ; hors du <form> du profil
          (formulaire et enregistrement séparés, synchro 3 profils côté serveur). */}
      <BillingInfoSection
        className="mt-10"
        defaultCountry={(profile as { country?: string } | null)?.country || ""}
      />
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-bold text-ink">
        {label}
      </span>
      {children}
    </label>
  );
}
