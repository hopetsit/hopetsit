"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/SiteLink";
import StoreBadges from "@/components/StoreBadges";
import { trackSiteEvent } from "@/components/SiteAnalytics";
import { ParisHeroForm, type HeroLeadResult0811, type ProofRefusal1711 } from "@/components/ParisHeroForm";
import { ApiError, checkDemandeCode0811, emailFirstCheck1711, emailFirstSend1711, saveDemandeSmsConsent1011, sendDemandeCode0811 } from "@/lib/api";
import { dm } from "@/lib/i18n/demande0811";
import { AppRequired2712 } from "@/components/AppRequired2712";
// 661 — « ils postulent à ton prix » quand le serveur a posé le prix fixé.
import { x661 } from "@/lib/i18n/prix661";
import { money661 } from "@/lib/ownerPrice661";
// 652 (LEO, 02/12/2026) — « N prévenus » selon la réponse réelle du serveur (0 / 1-9 / 10+), jamais inventé.
import { notified652 } from "@/lib/i18n/lot652";
import { readSavedSlot663 } from "@/lib/savedSlot663";
import { s663 } from "@/lib/i18n/site663";

// 08/11/2026 (NEO, ordre de Daniel 16 h 45 transmis par BOB) — PAGE DE DEMANDE DE LA PUB META (site, plus le
// formulaire Meta) : le propriétaire publie ET vérifie son e-mail D'UN COUP, sans aller cliquer dans sa boîte plus tard.
//   1. le formulaire en 1 étape du 31/10 (ParisHeroForm : service, dates obligatoires, ville/code postal, prénom,
//      e-mail, animal ; pas de mot de passe) → POST /ad-leads/site { codeFlow } : compte propriétaire créé ou
//      retrouvé, rien publié, UN e-mail « ton code » (6 chiffres + le bouton « Confirmer et publier » en filet) ;
//   2. champ « code reçu par e-mail » → POST /ad-leads/code/check : code juste = e-mail vérifié (3 profils) ET demande
//      publiée immédiatement (même chemin que le clic de l'e-mail), session ouverte sans mot de passe ;
//   3. écran de fin : « Demande publiée » + badges App Store / Google Play + « Voir mes candidats » (lien signé).
// Si la personne ferme sans taper le code : le bouton de l'e-mail et le rappel +3 h existants publient comme aujourd'hui.
// Mesure (admin › Trafic du site, repères cta_click) : demande_vue · demande_envoyee · demande_code_ok ·
// demande_publiee · demande_store_clic (+ demande_code_faux, demande_code_renvoye, demande_code_refus_<code>).
// Règle de Daniel du 31/10 maintenue : rien n'est publié sans e-mail vérifié. Tous les hooks AVANT tout retour.

// 17/11/2026 (NEO, ordre de Daniel transmis par BOB) — « E-MAIL D'ABORD » : RIEN n'est créé avant le bon code.
//   Les 3 étapes du formulaire ne changent pas (service → dates → code postal + prénom + e-mail). À l'envoi :
//   POST /auth/email-first/send (aucun compte, aucun brouillon) → écran du code → POST /auth/email-first/check →
//   preuve (60 min) → POST /ad-leads/site { emailProof } : compte créé déjà vérifié, demande PUBLIÉE, même écran de fin.
//   Le formulaire reste monté (caché) pendant le code : « Modifier ma demande » retrouve tous les champs.
//   Repères gardés (demande_envoyee = formulaire envoyé et code parti, demande_code_ok, demande_publiee…) + nouveaux
//   signup_email_envoye · signup_code_ok · signup_compte_cree (ce dernier : seulement si le compte vient de naître).
//   Ce qui disparaît : le brouillon et son rappel +3 h (il n'y a plus de contact avant le code).
//   Coupe-circuit : EMAIL_FIRST_1711 = false → parcours du 08/11. Serveur pas encore à jour (404) → parcours du 08/11.
const EMAIL_FIRST_1711 = true;

type Lang = "fr" | "en";
type CityKey = "paris" | "nyc";
const CITIES: Record<CityKey, { name: string; country: string; campaign: string }> = {
  paris: { name: "Paris", country: "FR", campaign: "paris_owners" },
  nyc: { name: "New York", country: "US", campaign: "nyc_owners" },
};
const RESEND_S = 60;
// 11/11/2026 (BOB, ordre de Daniel « modifie la page car il n'y a pas de publication ») — mesuré sur 4 jours :
// 154 arrivées de pub sur cette page, 11 touchent le formulaire, 3 arrivent aux dates, 0 envoie. Le formulaire
// passe en 3 petites étapes (ParisHeroForm `steps`). Coupe-circuit : false = le formulaire en un seul écran.
const STEPS_1111 = true;

export default function DemandeFlow0811({ lang, defaultCity }: { lang: Lang; defaultCity: CityKey }) {
  const [cityKey, setCityKey] = useState<CityKey>(defaultCity);
  const [lead, setLead] = useState<HeroLeadResult0811 | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [wait, setWait] = useState(0);
  const [done, setDone] = useState<{ appRequired?: boolean; appLink?: string; postId: string | null; notified?: number; link: string; published: boolean; sms: boolean; walk?: boolean; fixed661?: { amount: number; currency: string } | null; slot663?: string; shifted663?: boolean } | null>(null);
  const [leadId, setLeadId] = useState(""); // 1711 — identifiant du contact pour l'accord SMS (les deux parcours)
  // 1011 — accord SMS facultatif (affiché seulement si le serveur renvoie smsConsent: true ; case DÉCOCHÉE par défaut).
  const [smsPhone, setSmsPhone] = useState("");
  const [smsAgree, setSmsAgree] = useState(false);
  const [smsBusy, setSmsBusy] = useState(false);
  const [smsErr, setSmsErr] = useState("");
  const [smsSaved, setSmsSaved] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const seen = useRef(false);
  // 1711 — « e-mail d'abord » : adresse en attente de code, preuve gardée en mémoire (60 min), promesse du formulaire.
  const [pend, setPend] = useState<{ email: string; publishing: boolean } | null>(null);
  const proofRef = useRef<{ email: string; proof: string } | null>(null);
  const waiter = useRef<{ resolve: (proof: string) => void; reject: (r: ProofRefusal1711) => void } | null>(null);

  // ?city=paris|nyc (la pub Paris FR et New York EN partagent le composant ; les utm sont lus par SiteAnalytics).
  useEffect(() => {
    if (!seen.current) { seen.current = true; trackSiteEvent("cta_click", { label: "demande_vue" }); }
    try {
      const c = (new URLSearchParams(window.location.search).get("city") || "").toLowerCase();
      if (c === "paris" || c === "nyc") setCityKey(c);
    } catch { /* adresse exotique */ }
  }, []);

  // Compte à rebours du bouton « Renvoyer le code » (le serveur garantit aussi les 60 s).
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Étape « code » ou « fin » : on remonte la carte sous l'en-tête (leçon ZOE 31/10 : carte hors écran à 375 px).
  const pendEmail = pend ? pend.email : "";
  useEffect(() => {
    if (!lead && !done && !pendEmail) return;
    try { topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); } catch { /* vieux navigateur */ }
    if ((lead || pendEmail) && !done) setTimeout(() => codeRef.current?.focus(), 350);
  }, [lead, done, pendEmail]);

  const city = CITIES[cityKey];
  const page = lang === "fr" ? "/demande" : "/request";
  const t = (k: string, vars?: Record<string, string | number>) => dm(lang, k, vars);

  // ── 1711 : « e-mail d'abord » ─────────────────────────────────────────────────────────────────────────────
  /** Appelé par le formulaire juste avant l'envoi : rend la preuve (déjà obtenue, ou après le code). "" = ancien parcours. */
  async function requestProof(email: string): Promise<string> {
    const kept = proofRef.current;
    if (kept && kept.email === email) return kept.proof;
    setErr(""); setInfo(""); setCode("");
    let r;
    try {
      r = await emailFirstSend1711(email, lang, true);
    } catch (e) {
      const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as { code?: string; retryAfter?: number }) : {};
      if (d.code !== "RESEND_TOO_SOON") throw { code: d.code || "ERR" } as ProofRefusal1711;
      r = { ok: true, retryAfter: Number(d.retryAfter) || RESEND_S }; // un code est parti il y a moins d'une minute : on le demande
      setInfo(t("already_sent"));
    }
    if (r.missing) return ""; // serveur pas encore à jour → parcours du 08/11 (brouillon + code)
    if (r.suggestion) throw { suggestion: r.suggestion } as ProofRefusal1711;
    trackSiteEvent("cta_click", { label: "demande_envoyee" });
    trackSiteEvent("cta_click", { label: "signup_email_envoye" });
    setWait(r.retryAfter || RESEND_S);
    setPend({ email, publishing: false });
    return new Promise<string>((resolve, reject) => { waiter.current = { resolve, reject }; });
  }
  async function resendFirst() {
    if (!pend || busy) return;
    setErr(""); setInfo("");
    try {
      const r = await emailFirstSend1711(pend.email, lang, true);
      setWait(r.retryAfter || RESEND_S);
      setInfo(t("resent"));
      trackSiteEvent("cta_click", { label: "demande_code_renvoye" });
    } catch (e) {
      const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as { code?: string; retryAfter?: number }) : {};
      if (d.code === "RESEND_TOO_SOON") { setWait(Number(d.retryAfter) || RESEND_S); setInfo(t("already_sent")); return; }
      setErr(t(d.code === "TOO_MANY" ? "many_sends" : "err"));
    }
  }
  async function checkFirst() {
    if (!pend || busy || pend.publishing) return;
    const c = code.replace(/\D/g, "");
    if (c.length !== 6) { setErr(t("code_need")); return; }
    setBusy(true); setErr(""); setInfo("");
    try {
      const r = await emailFirstCheck1711(pend.email, c);
      proofRef.current = { email: pend.email, proof: r.emailProof };
      trackSiteEvent("cta_click", { label: "demande_code_ok" });
      trackSiteEvent("cta_click", { label: "signup_code_ok" });
      setPend({ email: pend.email, publishing: true }); // le formulaire (caché) envoie maintenant la demande avec la preuve
      const w = waiter.current; waiter.current = null;
      if (w) w.resolve(r.emailProof);
    } catch (e) {
      const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as { code?: string; left?: number }) : {};
      const cd = d.code || (e instanceof ApiError ? String(e.status) : "x");
      trackSiteEvent("cta_click", { label: cd === "CODE_INVALID" ? "demande_code_faux" : `demande_code_refus_${cd.toLowerCase()}` });
      if (cd === "CODE_INVALID") setErr((d.left ?? 0) > 0 ? t("wrong", { n: d.left ?? 0 }) : t("many_first"));
      else if (cd === "CODE_EXPIRED") setErr(t("expired"));
      else if (cd === "TOO_MANY_TRIES") setErr(t("many_first"));
      else setErr(t("err"));
    } finally {
      setBusy(false);
    }
  }
  /** « Modifier ma demande » : retour au formulaire (champs gardés), rien n'a été créé. */
  function cancelFirst() {
    const w = waiter.current; waiter.current = null;
    if (w) w.reject({ cancelled: true });
    setPend(null); setCode(""); setErr(""); setInfo("");
  }
  /** L'envoi avec preuve a été refusé (dates…) : le formulaire réaffiche son message ; la preuve reste valable. */
  function onProofFail(code: string) {
    if (code === "EMAIL_PROOF_INVALID") proofRef.current = null; // preuve expirée (> 60 min) : le prochain envoi redemande un code
    setPend(null); setCode("");
  }

  async function resend(auto = false) {
    if (!lead || busy) return;
    setErr("");
    setInfo("");
    try {
      const r = await sendDemandeCode0811(lead.id);
      setWait(r.retryAfter || RESEND_S);
      if (!auto) { setInfo(t("resent")); trackSiteEvent("cta_click", { label: "demande_code_renvoye" }); }
    } catch (e) {
      const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as { code?: string; retryAfter?: number }) : {};
      if (d.code === "RESEND_TOO_SOON") { setWait(Number(d.retryAfter) || RESEND_S); setInfo(t("already_sent")); return; }
      if (d.code === "TOO_MANY") { setErr(t("many")); return; }
      setErr(t("err"));
    }
  }

  function onLead(r: HeroLeadResult0811) {
    if (r.proven) {
      // 1711 — envoi fait AVEC la preuve : compte vérifié, demande publiée, session ouverte → écran de fin directement.
      if (r.published) trackSiteEvent("cta_click", { label: "demande_publiee", eventId: r.id });
      if (r.accountCreated) trackSiteEvent("cta_click", { label: "signup_compte_cree" });
      setLeadId(r.id);
      setPend(null);
      if (r.appRequired) trackSiteEvent("cta_click", { label: "demande_attend_app_2712", eventId: r.id });
      setDone({ ...(r.appRequired ? { appRequired: true, appLink: r.appLink } : {}), postId: r.postId, notified: r.notified, link: r.link || "/posts", published: r.published === true, sms: r.smsConsent === true, walk: r.walk === true, fixed661: r.fixed661 || null, slot663: r.slot663, shifted663: r.shifted663 });
      if (r.smsConsent === true) trackSiteEvent("cta_click", { label: "demande_sms_vu" });
      return;
    }
    setPend(null); // ancien parcours (serveur pas encore à jour, ou preuve non rendue)
    setLeadId(r.id);
    trackSiteEvent("cta_click", { label: "demande_envoyee", eventId: r.id });
    setLead(r);
    setCode("");
    setErr("");
    setInfo("");
    if (r.codeSent) setWait(RESEND_S);
    // Brouillon repris (< 24 h) ou demande déjà en ligne : le serveur n'a pas envoyé de code dans cet appel → on le demande.
    else void (async () => { await new Promise((ok) => setTimeout(ok, 50)); await resendFor(r.id); })();
  }
  async function resendFor(id: string) {
    try {
      const r = await sendDemandeCode0811(id);
      setWait(r.retryAfter || RESEND_S);
    } catch (e) {
      const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as { code?: string; retryAfter?: number }) : {};
      if (d.code === "RESEND_TOO_SOON") { setWait(Number(d.retryAfter) || RESEND_S); setInfo(t("already_sent")); return; }
      if (d.code === "TOO_MANY") { setErr(t("many")); return; }
      setErr(t("err"));
    }
  }

  async function check() {
    if (!lead || busy) return;
    const c = code.replace(/\D/g, "");
    if (c.length !== 6) { setErr(t("code_need")); return; }
    setBusy(true);
    setErr("");
    setInfo("");
    try {
      const r = await checkDemandeCode0811(lead.id, c);
      trackSiteEvent("cta_click", { label: "demande_code_ok" });
      if (r.published) trackSiteEvent("cta_click", { label: "demande_publiee", eventId: lead.id });
      // 663 (FINITIONS) — promenade avec une heure : la demande vient d'être publiée par le code, on relit le créneau
      // RÉELLEMENT enregistré (le serveur recale un départ arrivé avec quelques minutes de retard).
      const saved663 = lead.walk === true && lead.timeFrom663 && r.published && r.postId ? await readSavedSlot663(r.postId, lead.timeFrom663, lang) : { slot: "", shifted: false };
      if (r.appRequired) trackSiteEvent("cta_click", { label: "demande_attend_app_2712", eventId: lead.id });
      setDone({ ...(r.appRequired ? { appRequired: true, appLink: r.appLink } : {}), postId: r.postId, notified: r.notified, link: r.link || "/posts", published: r.published, sms: r.smsConsent === true, walk: lead.walk === true, fixed661: r.ownerPriceFixed === true && lead.sent661 ? lead.sent661 : null, ...(saved663.slot ? { slot663: saved663.slot, shifted663: saved663.shifted } : {}) });
      if (r.smsConsent === true) trackSiteEvent("cta_click", { label: "demande_sms_vu" });
    } catch (e) {
      const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as { code?: string; left?: number }) : {};
      const cd = d.code || (e instanceof ApiError ? String(e.status) : "x");
      trackSiteEvent("cta_click", { label: cd === "CODE_INVALID" ? "demande_code_faux" : `demande_code_refus_${cd.toLowerCase()}` });
      if (cd === "CODE_INVALID") setErr(t("wrong", { n: d.left ?? 0 }));
      else if (cd === "CODE_EXPIRED") setErr(t("expired"));
      else if (cd === "TOO_MANY_TRIES") setErr(t("many"));
      // 663 (FINITIONS) — le temps de taper le code, l'heure de départ est passée : le serveur le dit dans la langue du
      // compte (« L'heure de départ est déjà passée… ») ; rien n'est publié.
      else if (cd === "START_IN_PAST" && e instanceof ApiError && e.message && !/^Request failed/i.test(e.message)) setErr(e.message);
      else setErr(t("err"));
    } finally {
      setBusy(false);
    }
  }

  const smsDigits = smsPhone.replace(/\D/g, "").length;
  const smsReady = smsAgree && smsDigits >= 10 && smsDigits <= 15;
  async function saveSms() {
    const id = leadId || (lead ? lead.id : "");
    if (!id || smsBusy || !smsReady) return;
    setSmsBusy(true);
    setSmsErr("");
    try {
      await saveDemandeSmsConsent1011(id, smsPhone.trim());
      trackSiteEvent("cta_click", { label: "demande_sms_ok" });
      setSmsSaved(true);
    } catch (e) {
      const d = e instanceof ApiError && e.details && typeof e.details === "object" ? (e.details as { code?: string }) : {};
      trackSiteEvent("cta_click", { label: "demande_sms_refus" });
      setSmsErr(t(d.code === "PHONE_INVALID" ? "sms_bad" : "sms_err"));
    } finally {
      setSmsBusy(false);
    }
  }

  const card = "mt-4 scroll-mt-24 rounded-3xl bg-white p-5 md:mx-auto md:max-w-md";
  const bigBtn = "mt-4 block w-full rounded-full bg-owner px-6 py-4 text-center text-lg font-extrabold text-white shadow-card disabled:opacity-70";

  // 2712 (ordre de Daniel « app obligatoire ») — demande enregistrée mais hors ligne : « Dernière étape : ouvre l'app ».
  if (done && done.appRequired) {
    return <div ref={topRef}><AppRequired2712 lang={lang} appLink={done.appLink} /></div>;
  }
  if (done) {
    return (
      <div ref={topRef} className={card} style={{ boxShadow: "0 0 0 2px #077A38, 0 14px 30px -18px rgba(33,7,2,.5)" }} data-testid="demande-done-0811">
        <p className="text-center text-[24px] font-extrabold leading-tight" style={{ color: "#077A38" }}>✓ {t("done_title")}</p>
        <p className="mt-2 text-center text-[16px] font-semibold leading-snug text-ink">
          {/* 652 — 0 : « Pas encore de gardien… on te prévient » ; 1-9 : « … peut prendre un peu de temps » ; 10+ :
              « … souvent en quelques heures ». `notified` absent ou demande non publiée : texte d'avant. */}
          {(done.published ? notified652(lang, done.notified, done.walk === true) : null) ?? (done.notified && done.notified > 0 ? t("done_notified", { n: done.notified }) : t("done_body"))}
        </p>
        {/* 663 (FINITIONS) — le créneau réellement enregistré ; recalé par le serveur : on le dit. */}
        {done.slot663 && <p className="mt-2 text-center"><span className="inline-block rounded-[14px] bg-owner-light px-3 py-2 text-[14.5px] font-extrabold leading-snug text-owner-dark" data-testid="demande-done-slot-663">{done.slot663}</span></p>}
        {done.slot663 && done.shifted663 && <p className="mt-1 text-center text-[13px] font-semibold leading-snug" style={{ color: "#6A3825" }} data-testid="demande-done-shifted-663">{s663(lang, "slot_shifted")}</p>}
        {/* 661 — prix fixé CONFIRMÉ par le serveur : les gardiens postulent à ce prix (jamais affiché sans sa réponse). */}
        {done.fixed661 && (
          <p className="mt-2 text-center text-[15px] font-semibold leading-snug text-ink" data-testid="demande-done-fixed-661">
            {x661(lang, "conf_fixed").replace("{price}", money661(done.fixed661.amount, done.fixed661.currency, lang))}
          </p>
        )}
        <p className="mt-3 text-center text-[15px] leading-snug text-ink">{t("done_app")}</p>
        {/* Badges App Store / Google Play (liens de /download) ; chaque clic = demande_store_clic en plus du store_click. */}
        <div className="mt-3" onClickCapture={() => trackSiteEvent("cta_click", { label: "demande_store_clic" })} data-testid="demande-stores-0811">
          <StoreBadges center />
        </div>
        <Link href={done.link} className="mt-5 inline-block w-full rounded-full border-2 border-owner px-6 py-3.5 text-center text-[16px] font-extrabold text-owner" onClick={() => trackSiteEvent("cta_click", { label: "demande_voir_candidats" })} data-testid="demande-candidats-0811">
          {t("done_link")} →
        </Link>
        <p className="mt-3 text-center text-xs text-ink-muted">{t("done_mail")}</p>
        {/* 1011 — accord SMS FACULTATIF : numéro + case décochée + phrase complète visible ; rien n'est envoyé sans la case. */}
        {done.sms && (
          <div className="mt-4 rounded-2xl border border-line-strong p-4 text-left" data-testid="demande-sms-1011">
            {smsSaved ? (
              <p className="text-center text-[15px] font-semibold" style={{ color: "#077A38" }} role="status" data-testid="demande-sms-ok">✓ {t("sms_done")}</p>
            ) : (
              <>
                <p className="text-[16px] font-extrabold leading-snug text-ink">{t("sms_title")}</p>
                <label className="mt-3 block text-xs font-semibold text-ink">{t("sms_label")}
                  <input value={smsPhone} onChange={(e) => { setSmsPhone(e.target.value.replace(/[^\d+ ().-]/g, "").slice(0, 24)); setSmsErr(""); }}
                    type="tel" inputMode="tel" autoComplete="tel" placeholder={city.country === "US" ? "+1 (212) 555-0142" : "06 00 00 00 00"}
                    className="min-h-[50px] mt-1 w-full rounded-[18px] border border-line bg-white px-3 py-3 text-[16px] text-ink" data-testid="demande-sms-phone" />
                </label>
                <label className="mt-3 flex items-start gap-3 text-[13px] leading-snug text-ink">
                  <input type="checkbox" checked={smsAgree} onChange={(e) => setSmsAgree(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#CF3A0B]" data-testid="demande-sms-box" />
                  <span>{t("sms_consent")}</span>
                </label>
                <p className="mt-2 text-[12px] text-ink-muted">
                  <Link href="/privacy" className="underline" target="_blank" rel="noopener noreferrer">{t("sms_privacy")}</Link>
                  {" · "}
                  <Link href={lang === "fr" ? "/cgu" : "/terms"} className="underline" target="_blank" rel="noopener noreferrer">{t("sms_terms")}</Link>
                </p>
                {smsErr && <p className="mt-2 text-sm font-semibold text-owner-dark" role="alert">{smsErr}</p>}
                <button type="button" onClick={() => void saveSms()} disabled={!smsReady || smsBusy}
                  className="mt-3 block w-full rounded-full bg-owner px-6 py-3 text-center text-[15px] font-extrabold text-white disabled:opacity-40" data-testid="demande-sms-cta">
                  {smsBusy ? t("sms_busy") : t("sms_cta")}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  if (lead) {
    return (
      <div ref={topRef} className={card} style={{ boxShadow: "0 0 0 2px #210702, 0 14px 30px -18px rgba(33,7,2,.5)" }} data-testid="demande-code-0811">
        <p className="text-[20px] font-extrabold leading-tight text-ink">{t("code_title")}</p>
        <p className="mt-2 text-[15px] leading-snug text-ink">{t(lead.postId && !lead.pending ? "code_body_existing" : "code_body", { email: lead.email })}</p>
        <label className="mt-4 block text-xs font-semibold text-ink">{t("code_label")}
          <input ref={codeRef} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setErr(""); }}
            inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} placeholder="••••••"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void check(); } }}
            className="min-h-[50px] mt-1 w-full rounded-[18px] border border-line bg-white px-3 py-3 text-center text-[28px] font-extrabold tracking-[0.4em] text-ink" data-testid="demande-code-input" />
        </label>
        {err && <p className="mt-2 text-center text-sm font-semibold text-owner-dark" role="alert">{err}</p>}
        {!err && info && <p className="mt-2 text-center text-sm font-semibold" style={{ color: "#077A38" }} role="status">{info}</p>}
        <button type="button" onClick={() => void check()} disabled={busy} className={bigBtn} data-testid="demande-code-cta">
          {busy ? t("code_busy") : t("code_cta")}
        </button>
        <button type="button" onClick={() => void resend()} disabled={busy || wait > 0}
          className="mt-3 block w-full rounded-full border-2 border-owner px-6 py-3 text-center text-[15px] font-extrabold text-owner disabled:border-line-strong disabled:text-ink-muted" data-testid="demande-code-resend">
          {wait > 0 ? t("resend_wait", { s: wait }) : t("resend")}
        </button>
        <p className="mt-3 text-center text-[12px] leading-snug text-ink-muted">{t("spam")}</p>
        <button type="button" onClick={() => { setLead(null); setDone(null); }} className="mt-2 block w-full text-center text-[12px] font-semibold text-ink underline underline-offset-4" data-testid="demande-back">
          {t("back")}
        </button>
      </div>
    );
  }

  // 1711 — le formulaire reste MONTÉ pendant l'écran du code (seulement caché) : c'est lui qui envoie la demande dès
  // que la preuve arrive, et « Modifier ma demande » retrouve tous les champs remplis.
  const working = !!pend && (busy || pend.publishing);
  return (
    <div ref={topRef} className="scroll-mt-24">
      {pend && (
        <div className={card} style={{ boxShadow: "0 0 0 2px #210702, 0 14px 30px -18px rgba(33,7,2,.5)" }} data-testid="demande-code-1711">
          <p className="text-[20px] font-extrabold leading-tight text-ink">{t("code_title")}</p>
          <p className="mt-2 break-words text-[15px] leading-snug text-ink">{t("code_body", { email: pend.email })}</p>
          <label className="mt-4 block text-xs font-semibold text-ink">{t("code_label")}
            <input ref={codeRef} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setErr(""); }}
              inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} placeholder="••••••" disabled={pend.publishing}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void checkFirst(); } }}
              className="min-h-[50px] mt-1 w-full rounded-[18px] border border-line bg-white px-3 py-3 text-center text-[28px] font-extrabold tracking-[0.4em] text-ink" data-testid="demande-code-input" />
          </label>
          {err && <p className="mt-2 text-center text-sm font-semibold text-owner-dark" role="alert" data-testid="demande-code-err">{err}</p>}
          {!err && info && <p className="mt-2 text-center text-sm font-semibold" style={{ color: "#077A38" }} role="status">{info}</p>}
          <button type="button" onClick={() => void checkFirst()} disabled={working} className={bigBtn} data-testid="demande-code-cta">
            {working ? t("code_busy") : t("code_cta")}
          </button>
          <button type="button" onClick={() => void resendFirst()} disabled={working || wait > 0}
            className="mt-3 block w-full rounded-full border-2 border-owner px-6 py-3 text-center text-[15px] font-extrabold text-owner disabled:border-line-strong disabled:text-ink-muted" data-testid="demande-code-resend">
            {wait > 0 ? t("resend_wait", { s: wait }) : t("resend")}
          </button>
          <p className="mt-3 text-center text-[12px] leading-snug text-ink-muted">{t("spam_first")}</p>
          <button type="button" onClick={cancelFirst} disabled={pend.publishing} className="mt-2 block w-full text-center text-[12px] font-semibold text-ink underline underline-offset-4" data-testid="demande-back">
            {t("back")}
          </button>
        </div>
      )}
      <div className={pend ? "hidden" : ""} data-testid="demande-form-0811" data-demande-city={cityKey}>
        <ParisHeroForm
          key={cityKey}
          city={city.name}
          lead={t("lead")}
          note={t("note")}
          lang={lang}
          country={city.country}
          campaign={city.campaign}
          page={page}
          codeFlow
          steps={STEPS_1111}
          onLead={onLead}
          {...(EMAIL_FIRST_1711 ? { requestProof, onProofFail } : {})}
        />
      </div>
    </div>
  );
}
