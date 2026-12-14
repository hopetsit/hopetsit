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
import { ProfileSkeleton2910 } from "@/components/Skeleton2910";

// v402 — Daniel : "le badge avec le nombre de jours restants des abonnements
// doit apparaître sur les 3 profils". Chip par abo actif (Premium / PawFollow /
// PawFamily / PawSpot) avec les jours restants.
type SubChip = { label: string; cls: string };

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
      setError(err instanceof Error ? err.message : "Failed to upload");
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
        setError(e instanceof Error ? e.message : "Failed to load profile");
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
        const gold = "border border-amber-400 bg-gradient-to-r from-[#210702] to-[#210702] text-yellow-400";
        const violet = "bg-violet-100 text-violet-800";
        const fuchsia = "bg-fuchsia-100 text-fuchsia-800";
        const amber = "bg-amber-100 text-amber-800";
        const chips: SubChip[] = [];
        const pd = dleft(st.premiumExpiry);
        if (pd > 0) chips.push({ label: `👑 PawPremium · ${pd} j`, cls: gold });
        else if (staff) chips.push({ label: "👑 PawPremium · ∞", cls: gold });
        if ((st.plan === "monthly" || st.plan === "yearly") && dleft(st.currentPeriodEnd) > 0)
          chips.push({ label: `📍 PawFollow · ${dleft(st.currentPeriodEnd)} j`, cls: violet });
        const fd = dleft(st.familyExpiry);
        if (fd > 0) chips.push({ label: `👨‍👩‍👧 PawFamily · ${fd} j`, cls: fuchsia });
        const sd = dleft(st.pawspotExpiry);
        if (sd > 0) chips.push({ label: `🐾 PawSpot · ${sd} j`, cls: amber });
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
      setError(e instanceof Error ? e.message : "Failed to save");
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
        <p className="text-center text-ink-muted">{error || "No profile found"}</p>
      </div>
    );
  }

  const roleColor =
    profile.role === "owner" ? "owner" : profile.role === "walker" ? "walker" : "sitter";

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 md:py-16">
      <div className="mb-6 flex items-center justify-between">
        <BackLink href="/dashboard" label={t("nav_dashboard")} />
        <span className={`rounded-full bg-${roleColor} px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white`}>
          {t(`dash_role_${profile.role}`)}
        </span>
      </div>

      <h1 className="font-display text-3xl font-extrabold md:text-4xl">
        {g("prof_title")}
      </h1>
      <p className="mt-2 text-ink-muted">
        {g("prof_intro")}
      </p>

      {/* v23.1 part 146 — Avatar avec upload click-to-change. */}
      <div className="mt-8 flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadingAvatar}
          className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-tint-strong transition hover:opacity-90"
          aria-label={g("prof_photo_aria")}
        >
          {profile.avatar?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatar.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-2xl font-bold text-ink-muted">
              {profile.name?.charAt(0).toUpperCase() || "?"}
            </span>
          )}
          {/* Overlay hover */}
          <span
            className={`absolute inset-0 flex items-center justify-center bg-veil/40 text-xs font-semibold text-white transition ${
              uploadingAvatar ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
          >
            {uploadingAvatar ? g("prof_uploading") : g("common_edit")}
          </span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarChange}
          className="hidden"
        />
        <div>
          <div className="text-sm font-semibold text-ink">{profile.name}</div>
          <div className="text-xs text-ink-muted">{profile.email}</div>
          {profile.verified && (
            <div className="mt-1 text-xs font-medium text-green-600">{g("prof_email_verified")}</div>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-1.5 text-[13px] font-semibold text-[var(--hps-role-ink)] hover:underline"
          >
            {g("prof_photo_change")}
          </button>
        </div>
      </div>

      {/* v402 — Badges abonnements (jours restants) sur le profil, 3 rôles. */}
      {subChips.length > 0 && (
        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {t("profile_subs_title")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {subChips.map((c) => (
              <span
                key={c.label}
                className={`rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ${c.cls}`}
              >
                {c.label}
              </span>
            ))}
          </div>
        </div>
      )}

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
            className="w-full rounded-xl border border-line-strong px-4 py-2.5 text-sm focus:border-walker focus:outline-none focus:ring-2 focus:ring-walker/20"
          />
        </Field>

        {/* v565 (point 3) — e-mail modifiable : formulaire + code de vérification
            envoyé à la nouvelle adresse (contrat §3, 3 profils synchronisés). */}
        <div className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {t("profile_email_label")}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={profile.email}
              disabled
              className="w-full rounded-xl border border-line bg-tint px-4 py-2.5 text-sm text-ink-muted"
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
                      className="w-full rounded-xl border-0 bg-white px-4 py-2.5 text-sm ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[var(--z-accent)]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-ink-muted">{t("profile_email_password")}</span>
                    <input
                      type="password"
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                      autoComplete="current-password"
                      className="w-full rounded-xl border-0 bg-white px-4 py-2.5 text-sm ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[var(--z-accent)]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => void handleEmailRequest(e)}
                      disabled={emailBusy || !newEmail.trim() || !emailPassword}
                      className="rounded-full hps-role-bg px-5 py-2 text-sm font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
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
                      className="w-full rounded-xl border-0 bg-white px-4 py-2.5 text-sm tracking-[0.3em] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[var(--z-accent)]"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => void handleEmailConfirm(e)}
                      disabled={emailBusy || emailCode.trim().length < 4}
                      className="rounded-full hps-role-bg px-5 py-2 text-sm font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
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
              placeholder="+33"
              className="w-full rounded-xl border border-line-strong px-4 py-2.5 text-sm focus:border-walker focus:outline-none focus:ring-2 focus:ring-walker/20"
            />
          </Field>
          <Field label={g("prof_phone")}>
            <input
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="612345678"
              className="w-full rounded-xl border border-line-strong px-4 py-2.5 text-sm focus:border-walker focus:outline-none focus:ring-2 focus:ring-walker/20"
            />
          </Field>
        </div>

        <Field label={g("prof_address")}>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="123 rue de Paris, 75001 Paris"
            className="w-full rounded-xl border border-line-strong px-4 py-2.5 text-sm focus:border-walker focus:outline-none focus:ring-2 focus:ring-walker/20"
          />
        </Field>

        <Field label={g("prof_bio")}>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            placeholder={g("prof_bio_ph")}
            className="w-full resize-none rounded-xl border border-line-strong px-4 py-2.5 text-sm focus:border-walker focus:outline-none focus:ring-2 focus:ring-walker/20"
          />
        </Field>

        {/* v413 — Préférences (synchro app↔web). */}
        <div className="space-y-3 rounded-2xl border border-line bg-tint-soft p-4">
          <h3 className="text-sm font-semibold text-ink">{g("prof_prefs")}</h3>
          {[
            { key: "notifications" as const, label: g("prof_p_notif"), hint: g("prof_p_notif_hint") },
            { key: "sendPhotosVideos" as const, label: g("prof_p_media"), hint: g("prof_p_media_hint") },
            { key: "quickReplies" as const, label: g("prof_p_quick"), hint: g("prof_p_quick_hint") },
            { key: "flexibleCancellation" as const, label: g("prof_p_cancel"), hint: g("prof_p_cancel_hint") },
            { key: "pawMapInsurance" as const, label: g("prof_p_insurance"), hint: g("prof_p_insurance_hint") },
          ].map((row) => (
            <label
              key={row.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{row.label}</span>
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
        <div className="rounded-2xl border border-line bg-tint-soft p-4">
          <h3 className="text-sm font-semibold text-ink">{t("m586_vis_title")}</h3>
          <VisibilityPills value={mapVis} busy={mapVisBusy} onChange={(v) => { void changeMapVis(v); }} labels={{ all: t("v587_all_t"), friends: t("v587_friends_t"), hidden: t("v587_hidden_t") }} descs={{ all: t("v587_all_d"), friends: t("v587_friends_d"), hidden: t("v587_hidden_d") }} notes={[t("v587_live"), t("v587_where")]} />
          {mapVisMsg && <p className="mt-2 text-xs font-bold text-[#210702]" role="status">{mapVisMsg}</p>}
        </div>

        {/* v413 — Sécurité : double authentification. */}
        <div className="space-y-3 rounded-2xl border border-line bg-tint-soft p-4">
          <h3 className="text-sm font-semibold text-ink">{g("prof_security")}</h3>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">{g("prof_2fa")}</span>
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
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}
        {savedAt && (
          <div className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">
            {g("prof_saved")}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className={`rounded-full bg-${roleColor} px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60`}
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
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
        {label}
      </span>
      {children}
    </label>
  );
}
