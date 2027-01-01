// Thin client over the existing HoPetSit backend on Render.
// The website never owns business state — everything goes through the same
// REST API that the mobile app already uses, so login/signup created here
// work seamlessly inside the app and vice-versa.

import { priceAltFromRates } from "@/lib/priceUnit";
import { ownerPays0512 } from "@/lib/providerRates";
import type { PublicEstimateBody2410 } from "@/lib/publicEstimate2410";
import { deepMask655, uiLang655 } from "@/lib/masked655";
import { blurLatLng } from "@/lib/pawmapLegend";
import { parseRanksCatalog611, type RanksCatalog611 } from "@/lib/ranks611";
import { forgetAccount667, pickCurrency667, rememberAccountCountry667, rememberAccountCurrency667 } from "@/lib/fmt667";
import { extraOf667, type Extra667 } from "@/lib/extraPets667";
import { e667 } from "@/lib/i18n/err667";
import { isRevoked676, revokedHref676 } from "@/lib/session676";
import { isPerson676, parseContext676, parsePair676, type Context676, type Pair676 } from "@/lib/pair676";

const BASE = process.env.NEXT_PUBLIC_API_BASE
  ?? "https://hopetsit-backend.onrender.com/api/v1";

// v576 — mesure d'audience (components/SiteAnalytics.tsx) : même URL d'API que
// tout le reste du site, jamais redupliquée en dur ailleurs.
export const API_BASE = BASE;

const TOKEN_KEY = "hopetsit_token";
const ROLE_KEY  = "hopetsit_role";
const USER_KEY  = "hopetsit_user";

type Json = Record<string, unknown>;

export type AuthRole = "owner" | "sitter" | "walker";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch { return null; }
}

function notifyAuthChange() {
  if (typeof window === "undefined") return;
  // Custom event so the same tab can react instantly (`storage` only fires
  // across other tabs). The `useAuth` hook in lib/useAuth.ts listens to both.
  try { window.dispatchEvent(new Event("hopetsit:auth-changed")); } catch { /* ignore */ }
}

function persistAuth(token: string, user: AuthUser) {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(ROLE_KEY, user.role);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch { /* ignore */ }
  notifyAuthChange();
}

export function clearAuth() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(ROLE_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
  forgetAccount667();
  notifyAuthChange();
}

// v565 (contrat §3) — changement d'e-mail par l'utilisateur lui-même :
// demande (mot de passe + nouvel e-mail) → code envoyé à la NOUVELLE adresse
// → confirmation (remplace l'e-mail sur les 3 profils) ; renvoi limité 1/2 min.
export async function requestEmailChange(
  newEmail: string,
  password: string,
): Promise<{ ok: boolean }> {
  return request("/users/me/email-change", {
    method: "POST",
    body: JSON.stringify({ newEmail, password }),
  });
}

export async function confirmEmailChange(
  code: string,
): Promise<{ ok: boolean; email?: string }> {
  const res = await request<{ ok: boolean; email?: string }>(
    "/users/me/email-change/confirm",
    { method: "POST", body: JSON.stringify({ code }) },
  );
  // L'e-mail stocké localement (en-tête, profil) suit le nouveau.
  if (res?.email) {
    const u = getStoredUser();
    if (u) {
      try {
        window.localStorage.setItem(USER_KEY, JSON.stringify({ ...u, email: res.email }));
      } catch { /* ignore */ }
      notifyAuthChange();
    }
  }
  return res;
}

export async function resendEmailChange(): Promise<{ ok: boolean }> {
  return request("/users/me/email-change/resend", { method: "POST" });
}

// v498 — Daniel : page web « Supprimer mon compte » (exigence Google Play).
// Suppression RGPD complète côté backend (DELETE /users/me) : retire des amis/
// familles/map, anonymise les données financières conservées par la loi.
export async function deleteMyAccount(): Promise<void> {
  await request("/users/me", { method: "DELETE" });
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...((init.body && !(init.body instanceof FormData))
      ? { "Content-Type": "application/json" }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    // v565 — le serveur exige la ville à l'inscription pour « web » / build ≥ 565.
    "X-App-Version": "web",
    ...((init.headers as Record<string, string>) || {}),
  };
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch (e) {
    throw new ApiError(
      e667(uiLang655(), "err_network"),
      0,
      e instanceof Error ? e.message : String(e),
    );
  }
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const message =
      (data && typeof data === "object" && (data as Json).error)
        ? String((data as Json).error)
        : `Request failed (${res.status})`;
    // 676 — mot de passe changé sur un autre appareil : session oubliée ici aussi, puis la connexion (lib/session676).
    if (isRevoked676(res.status, data) && token && token === getStoredToken()) {
      clearAuth();
      const to = revokedHref676(window.location.pathname, window.location.search);
      if (to) window.location.replace(to);
    }
    throw new ApiError(message, res.status, data);
  }
  // 06/12 (655e) — « [MASQUÉ] » dans les textes libres → « (coordonnées masquées) » dans la langue affichée.
  if (text.includes("[MASQU")) data = deepMask655(data, uiLang655()); // « É » brut ou échappé (\u00c9) : même début
  return data as T;
}

// ─── Auth ───────────────────────────────────────────────────────────────────

// Backend response shape (mobile app contract):
//   { role: 'owner'|'sitter'|'walker', token: '...', user: { _id|id, name, email, ... } }
// `role` lives at the top-level — Owner/Sitter/Walker collections don't
// store it as a column. We merge it into the AuthUser object before
// persisting so the rest of the website can read `user.role` directly.
type AuthRaw = {
  role: AuthRole;
  token: string;
  user: { _id?: string; id?: string; name?: string; email?: string };
};

function normalizeAuthResponse(raw: AuthRaw): { token: string; user: AuthUser } {
  const id = (raw.user?._id || raw.user?.id || "").toString();
  return {
    token: raw.token,
    user: {
      id,
      name: raw.user?.name || "",
      email: (raw.user?.email || "").toString(),
      role: raw.role,
    },
  };
}

export async function login(email: string, password: string) {
  const raw = await request<AuthRaw>(
    "/auth/login",
    { method: "POST", body: JSON.stringify({ email, password }) },
  );
  const data = normalizeAuthResponse(raw);
  persistAuth(data.token, data.user);
  return data;
}

// 22/10/2026 (SAM, accord Daniel « bouton 1 clic ») — contact de la pub à
// formulaire : la demande déjà décrite dans la pub est publiée en un clic,
// le compte propriétaire est créé (ou repris) et la session ouverte.
export type AdLeadSummary = {
  firstName: string; city: string; lang: "fr" | "en";
  service: "garde" | "promenade" | "visites"; animal: "chien" | "chat" | "autre";
  quand: "bientot" | "fetes" | "plus_tard"; confirmed: boolean;
  postId?: string; // 23/10 : présent quand la demande est déjà en ligne (publiée par le suivi)
  /** 2712 (ordre de Daniel « app obligatoire ») — la demande est enregistrée mais attend l'ouverture de l'app. */
  appPending?: boolean;
};
export async function getAdLead(id: string): Promise<AdLeadSummary> {
  return request<AdLeadSummary>(`/ad-leads/${encodeURIComponent(id)}`);
}
// 31/10/2026 (LEO, feu vert BOB) — page d'arrivée : demande publiée en 1 étape, sans compte ni mot de
// passe (POST /ad-leads/site : compte propriétaire créé non vérifié, demande publiée, gardiens prévenus,
// e-mail « ta demande est en ligne »). La session renvoyée est enregistrée comme après une connexion.
export type SiteLeadInput = {
  email: string; firstName?: string; service: "garde" | "journee" | "promenade" | "visites"; animal?: "chien" | "chat" | "autre";
  postalCode?: string; city?: string; country: string; lang: "fr" | "en"; startDate?: string; endDate?: string;
  visitsPerDay?: 1 | 2; lieu?: "at_owner" | "at_sitter"; campaign?: string; page?: string; website?: string;
  /** 653 — lieu choisi à l'écran (pays choisi + ville du code) : revérifié par le serveur, il fait foi. */
  place653?: { city: string; country: string; lat: number; lng: number; postalCode?: string };
  /** 31/10 — « Réserver <prénom> » : prestataire prévenu en premier (validé par le serveur). */
  targetProvider?: { role: "sitter" | "walker"; id: string };
  /** 31/10 (Daniel) — position choisie sur la carte : décide des gardiens prévenus et de la distance affichée. */
  lat?: number; lng?: number;
  /** 0811 (NEO, ordre de Daniel) — page /demande : l'e-mail porte un CODE à taper sur la page (publie + vérifie d'un coup). */
  codeFlow?: boolean;
  /** 1011 (LEO, CONTRAT_1011) — précisions facultatives : horaires "HH:MM", budget (devise du pays), sans voiture. */
  timeFrom?: string; timeTo?: string; noCar?: boolean; budget?: number;
  /** 661 (prompt de Daniel du 09/12, §5) — le montant saisi est le « Prix de la prestation » (prix fixé). Envoyé
   *  seulement avec un montant > 0 ; le serveur ne pose le marqueur que si OWNER_PRICE_661 est allumé. */
  ownerPriceFixed?: boolean;
  /** 639 (CONTRATS §1 et §3) — « Je fournis la nourriture » (absent = non précisé) et race facultative (≤ 60 car.). */
  foodProvided?: boolean; breed?: string;
  /** 1711 (NEO, ordre de Daniel « e-mail d'abord ») — preuve que le bon code a été tapé pour cet e-mail AVANT l'envoi :
   *  le serveur crée alors le compte déjà vérifié et PUBLIE la demande tout de suite (réponse 200 avec la session). */
  emailProof?: string;
};
export async function publishSiteLead(input: SiteLeadInput) {
  // 31/10 16 h 40 (ZOE) — le serveur ne renvoie un jeton QUE pour un compte créé par cet appel ; un compte
  // déjà existant (ou un contact déjà publié) répond { session: "email" } : la session s'ouvre par le lien
  // de l'e-mail ou par la connexion normale, jamais sur la seule saisie d'une adresse e-mail.
  const data = await request<{ id: string; postId: string | null; token?: string; user?: AuthUser; notified?: number; existing: boolean; session?: "email"; pending?: boolean; published?: boolean; appRequired?: boolean; appLink?: string; link?: string; smsConsent?: boolean; accountCreated?: boolean; ownerPriceFixed?: boolean }>(
    "/ad-leads/site",
    { method: "POST", body: JSON.stringify(input) },
  );
  if (data.token && data.user) persistAuth(data.token, { ...data.user, role: "owner" });
  return { ...data, sessionOpened: !!(data.token && data.user) };
}

// 652 (LEO, ordre de Daniel du 02/12/2026 « corrige tout et build tout ») — VILLE SOUS LE CODE POSTAL.
// Route publique de PAM : GET /geo/postal?code=&country=<ISO2> → 200 { ok:true, code, country, places:[{ city, country, lat?, lng? }] }
// ou 200 { ok:false, reason:'UNKNOWN' } ; 400 si paramètres invalides. Tout le reste (404 tant qu'elle n'est pas en
// ligne, 429, 5xx, réseau, délai de 5 s) = « unavailable » : l'appelant ne bloque RIEN et garde le comportement d'avant.
export type PostalPlace652 = { city: string; country: string; lat?: number; lng?: number };
export type PostalLookup652 = { status: "ok"; places: PostalPlace652[] } | { status: "unknown" } | { status: "unavailable" };
// 653 (04/12/2026, ordre de Daniel « faut repenser ce truc code postal ville pays ») — recherche STRICTE dans le pays
// CHOISI : GET /geo/place?q=<code>&country=<ISO2> → { ok:true, places:[…dans ce pays], elsewhere:[…même code ailleurs] }.
// Route absente (404, serveur pas à jour), 429, 5xx, réseau, délai → « unavailable » : l'appelant retombe sur /geo/postal.
export type PlaceLookup653 = { status: "ok"; places: PostalPlace652[]; elsewhere: PostalPlace652[] } | { status: "unknown" } | { status: "unavailable" };
export const COUNTRIES_653 = ["FR", "US", "CA", "GB", "DE", "ES", "IT", "NL", "BE", "CH", "PT", "PL", "KR", "JP", "MC", "LU", "IE", "AT"] as const;
export async function lookupPlace653(code: string, country: string, signal?: AbortSignal): Promise<PlaceLookup653> {
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  if (signal) { if (signal.aborted) ctrl.abort(); else signal.addEventListener("abort", stop, { once: true }); }
  const timer = setTimeout(stop, 6000);
  const read = (raw: unknown): PostalPlace652[] => {
    const out: PostalPlace652[] = [];
    if (!Array.isArray(raw)) return out;
    for (const p of raw as Record<string, unknown>[]) {
      const city = typeof p?.city === "string" ? p.city.trim() : "";
      const ctry = typeof p?.country === "string" ? p.country.trim().toUpperCase() : "";
      const lat = typeof p?.lat === "number" && Number.isFinite(p.lat) ? p.lat : undefined;
      const lng = typeof p?.lng === "number" && Number.isFinite(p.lng) ? p.lng : undefined;
      if (!city || !/^[A-Z]{2}$/.test(ctry) || lat === undefined || lng === undefined) continue;
      if (out.some((x) => x.city.toLowerCase() === city.toLowerCase() && x.country === ctry)) continue;
      out.push({ city: city.slice(0, 80), country: ctry, lat, lng });
      if (out.length >= 8) break;
    }
    return out;
  };
  try {
    const q = new URLSearchParams({ q: code.trim(), country: country.trim().toUpperCase() });
    const r = await fetch(`${BASE}/geo/place?${q}`, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (r.status !== 200) return { status: "unavailable" };
    const j = (await r.json()) as { ok?: boolean; reason?: string; places?: unknown; elsewhere?: unknown };
    if (j && j.ok === false && j.reason === "UNKNOWN") return { status: "unknown" };
    if (!j || j.ok !== true || !Array.isArray(j.places)) return { status: "unavailable" };
    const places = read(j.places); const elsewhere = read(j.elsewhere);
    if (!places.length && !elsewhere.length) return { status: "unavailable" };
    return { status: "ok", places, elsewhere };
  } catch {
    return { status: "unavailable" };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", stop);
  }
}
export async function lookupPostal652(code: string, country: string, signal?: AbortSignal): Promise<PostalLookup652> {
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  if (signal) { if (signal.aborted) ctrl.abort(); else signal.addEventListener("abort", stop, { once: true }); }
  const timer = setTimeout(stop, 5000);
  try {
    const q = new URLSearchParams({ code: code.trim(), country: country.trim().toUpperCase() });
    const r = await fetch(`${BASE}/geo/postal?${q}`, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (r.status !== 200) return { status: "unavailable" };
    const j = (await r.json()) as { ok?: boolean; reason?: string; places?: unknown };
    if (j && j.ok === false && j.reason === "UNKNOWN") return { status: "unknown" };
    if (!j || j.ok !== true || !Array.isArray(j.places)) return { status: "unavailable" };
    const seen = new Set<string>();
    const places: PostalPlace652[] = [];
    for (const p of j.places as Record<string, unknown>[]) {
      const city = typeof p?.city === "string" ? p.city.trim() : "";
      if (!city) continue;
      const ctry = typeof p.country === "string" && p.country.trim() ? p.country.trim().toUpperCase() : country.toUpperCase();
      const key = `${city.toLowerCase()}|${ctry}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const lat = typeof p.lat === "number" && Number.isFinite(p.lat) ? p.lat : undefined;
      const lng = typeof p.lng === "number" && Number.isFinite(p.lng) ? p.lng : undefined;
      places.push({ city: city.slice(0, 80), country: ctry, ...(lat !== undefined && lng !== undefined ? { lat, lng } : {}) });
      if (places.length >= 8) break;
    }
    return places.length ? { status: "ok", places } : { status: "unknown" };
  } catch {
    return { status: "unavailable" };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", stop);
  }
}

// 0811 (NEO, ordre de Daniel 08/11) — page /demande : renvoyer le code, puis le vérifier. Le code juste publie la
// demande (même chemin que le clic de l'e-mail) et ouvre la session comme après une connexion.
export async function sendDemandeCode0811(id: string) {
  return request<{ ok: boolean; sent: boolean; retryAfter: number }>("/ad-leads/code/send", { method: "POST", body: JSON.stringify({ id }) });
}
export async function checkDemandeCode0811(id: string, code: string) {
  const data = await request<{ token: string; user: AuthUser; postId: string | null; published: boolean; notified?: number; link?: string; smsConsent?: boolean; ownerPriceFixed?: boolean; appRequired?: boolean; appLink?: string }>(
    "/ad-leads/code/check",
    { method: "POST", body: JSON.stringify({ id, code }) },
  );
  persistAuth(data.token, { ...data.user, role: "owner" });
  return data;
}

// 1011 — accord SMS facultatif de l'écran de fin de /demande (session ouverte par le code). Le serveur n'envoie
// aucun SMS ici : il note le numéro, la date et la phrase acceptée. Coupe-circuit serveur : DEMANDE_SMS_1011=off.
export async function saveDemandeSmsConsent1011(id: string, phone: string) {
  return request<{ ok: boolean }>("/ad-leads/sms-consent", { method: "POST", body: JSON.stringify({ id, phone, consent: true }) });
}

export async function confirmAdLead(id: string, lieu?: "at_owner" | "at_sitter") {
  // 2712 — `appRequired` : demande enregistrée mais hors ligne tant que l'app n'a pas été ouverte (`appLink` l'ouvre).
  const data = await request<{ token: string; user: AuthUser; postId: string | null; notified?: number; appRequired?: boolean; appLink?: string }>(
    `/ad-leads/${encodeURIComponent(id)}/confirm`,
    { method: "POST", body: JSON.stringify(lieu ? { lieu } : {}) },
  );
  persistAuth(data.token, { ...data.user, role: "owner" });
  return data;
}

// 1711 (NEO, ordre de Daniel) — INSCRIPTION « E-MAIL D'ABORD » : aucun compte tant que le code n'est pas bon.
//   emailFirstSend1711  → { suggestion } (domaine mal tapé, rien envoyé) | { exists } (compte vérifié existant, rien
//                         envoyé sauf allowExisting) | { ok, retryAfter } (code à 6 chiffres envoyé) ;
//   emailFirstCheck1711 → { emailProof } (60 min) à donner à signup() ou à publishSiteLead().
// `missing: true` = le serveur ne connaît pas encore la route (déploiement en cours) : l'appelant garde l'ancien parcours.
export type EmailFirstSend1711 = { ok?: boolean; sent?: boolean; retryAfter?: number; suggestion?: string; exists?: boolean; missing?: boolean };
export async function emailFirstSend1711(email: string, lang: string, allowExisting = false): Promise<EmailFirstSend1711> {
  try {
    return await request<EmailFirstSend1711>("/auth/email-first/send", { method: "POST", body: JSON.stringify({ email, lang, ...(allowExisting ? { allowExisting: true } : {}) }) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { missing: true };
    throw e;
  }
}
export async function emailFirstCheck1711(email: string, code: string) {
  return request<{ emailProof: string }>("/auth/email-first/check", { method: "POST", body: JSON.stringify({ email, code }) });
}

export async function signup(input: {
  name: string;
  email: string;
  password: string;
  role: AuthRole;
  // v565 audit-inscription — ville OBLIGATOIRE (ville plate, sans GPS) et
  // langue du site → e-mail de vérification dans la bonne langue + appLocale.
  city?: string;
  lang?: string;
  // v583 NEO — code parrain reçu par lien (/signup?ref=CODE), facultatif.
  referralCode?: string;
  // 17/10/2026 (SAM) — pays ISO-2 déduit de la ville : la devise du compte suit le pays.
  country?: string;
  // 23/10 (BOB, ordre de Daniel) — code postal : le serveur place le compte là, pas au centre de la ville.
  postalCode?: string;
  // 1711 (NEO) — preuve « e-mail d'abord » : le compte est créé directement vérifié, session ouverte.
  emailProof?: string;
}): Promise<{ needsVerification: boolean; email: string; token?: string; user?: AuthUser; emailVerified?: boolean }> {
  // The /auth/signup contract requires `{ role, user: {...} }` (and accepts
  // optional fields like mobile, countryCode, currency that we don't collect
  // from the website — the mobile app fills those later in the onboarding).
  const body = {
    role: input.role,
    ...(input.emailProof ? { emailProof: input.emailProof } : {}),
    user: {
      name: input.name,
      email: input.email,
      password: input.password,
      acceptedTerms: true,
      ...(input.city ? { city: input.city, location: { city: input.city } } : {}),
      ...(input.country ? { country: input.country } : {}),
      ...(input.postalCode ? { postalCode: input.postalCode } : {}),
      ...(input.lang ? { language: input.lang, appLocale: input.lang } : {}),
      ...(input.referralCode ? { referralCode: input.referralCode } : {}),
    },
  };
  // v402 — le backend /auth/signup crée le compte avec verified:false et NE
  // renvoie PAS de token (il envoie un code 6 chiffres par email). Avant, le
  // site persistait un token undefined puis filait au dashboard → user web
  // bloqué (login renvoie 403 "Email not verified", aucune UI pour saisir le
  // code). On renvoie donc needsVerification → la page d'inscription redirige
  // vers /verify-email. Si un jour le backend renvoie un token (auto-login),
  // on le gère aussi.
  const raw = await request<Partial<AuthRaw> & { message?: string; emailVerified?: boolean }>(
    "/auth/signup",
    { method: "POST", body: JSON.stringify(body) },
  );
  if (raw && raw.token) {
    const data = normalizeAuthResponse(raw as AuthRaw);
    persistAuth(data.token, data.user);
    return { needsVerification: false, email: input.email, token: data.token, user: data.user, emailVerified: raw.emailVerified !== false };
  }
  return { needsVerification: true, email: input.email };
}

// v402 — vérification d'email depuis le SITE (parité app). Le backend renvoie
// un JWT seulement APRÈS vérification du code 6 chiffres reçu par email.
export async function verifyEmail(email: string, code: string, role?: AuthRole) {
  // v565 — `role` : le jeton est émis pour le profil qui vient de s'inscrire
  // (sinon le serveur prend le premier rôle trouvé, owner > sitter > walker).
  const raw = await request<AuthRaw>(
    `/auth/verify?email=${encodeURIComponent(email)}`,
    { method: "POST", body: JSON.stringify({ code: code.trim(), ...(role ? { role } : {}) }) },
  );
  const data = normalizeAuthResponse(raw);
  persistAuth(data.token, data.user);
  return data;
}

export async function resendVerificationCode(email: string) {
  return request<{ message?: string }>(
    `/auth/resend-code?email=${encodeURIComponent(email)}`,
    { method: "POST" },
  );
}

// v402 — changement de rôle depuis le SITE (parité app). Le backend
// (/users/switch-role) MIGRE les abonnements (Premium / PawFollow / PawFamily /
// PawSpot — il garde le max des compteurs, rien n'est perdu) et renvoie un
// NOUVEAU token + le doc du nouveau rôle. On persiste pour rester connecté sous
// le nouveau rôle. Même endpoint que l'app → aucun impact app.
// v574 — rôles que possède la personne (même source que l'app :
// GET /users/me/roles). Sert à montrer sur le site quels profils sont déjà
// activés, y compris s'ils l'ont été depuis Android ou iOS.
export async function getMyRoles(): Promise<AuthRole[]> {
  try {
    const raw = await request<{ availableRoles?: unknown }>("/users/me/roles", { method: "GET" });
    const list = Array.isArray(raw?.availableRoles) ? raw.availableRoles : [];
    return list.filter((r): r is AuthRole => r === "owner" || r === "sitter" || r === "walker");
  } catch {
    return [];
  }
}

export async function switchRole(targetRole: AuthRole) {
  const raw = await request<AuthRaw>(
    "/users/switch-role",
    { method: "POST", body: JSON.stringify({ targetRole }) },
  );
  const data = normalizeAuthResponse(raw);
  persistAuth(data.token, data.user);
  return data;
}

/**
 * Exchange a Firebase ID token (issued by signInWithGooglePopup) for a
 * HoPetSit JWT. Backend creates the user under `defaultRole` if it's the
 * first time this email signs in; otherwise the existing role is kept.
 */
// v565 audit-inscription — `user` (ville, langue) n'est lu par le serveur que
// pour un NOUVEAU compte Google : ville plate + e-mails dans la langue du site.
export async function appleSignIn(idToken: string, defaultRole: AuthRole = "owner", user?: { city?: string; lang?: string }) {
  const extra = user
    ? { user: { ...(user.city ? { city: user.city, location: { city: user.city } } : {}), ...(user.lang ? { language: user.lang, appLocale: user.lang } : {}) } }
    : {};
  const raw = await request<AuthRaw>("/auth/apple", { method: "POST", body: JSON.stringify({ idToken, role: defaultRole, ...extra }) });
  const data = normalizeAuthResponse(raw);
  persistAuth(data.token, data.user);
  return data;
}

export async function googleSignIn(idToken: string, defaultRole: AuthRole = "owner", user?: { city?: string; lang?: string }) {
  const extra = user
    ? {
        user: {
          ...(user.city ? { city: user.city, location: { city: user.city } } : {}),
          ...(user.lang ? { language: user.lang, appLocale: user.lang } : {}),
        },
      }
    : {};
  const raw = await request<AuthRaw>(
    "/auth/google",
    {
      method: "POST",
      body: JSON.stringify({ idToken, role: defaultRole, ...extra }),
    },
  );
  const data = normalizeAuthResponse(raw);
  persistAuth(data.token, data.user);
  return data;
}

// ─── Session bridge web → app (v23.1 part 146) ──────────────────────────────

// Réponse de POST /auth/one-time-token (côté backend, contrôleur
// oneTimeTokenController). Le token brut n'apparaît qu'UNE seule fois ici ;
// le backend stocke uniquement son SHA-256.
type OneTimeTokenRaw = {
  ott: string;
  expiresIn: number;
};

/**
 * Demande au backend un one-time token (OTT) lié au JWT actuel de l'utilisateur.
 * Le token expire en 60 secondes et n'est utilisable qu'UNE seule fois.
 *
 * Usage typique : juste avant d'ouvrir l'app mobile via deep link.
 *   const { ott } = await requestOneTimeToken();
 *   window.location.href = `hopetsit://auth?ott=${ott}`;
 */
/**
 * 31/10/2026 (LEO, feu vert BOB) — lien signé des e-mails « candidats » (`/application/<id>?k=…`) :
 * POST /auth/application-link ouvre la session du propriétaire SANS mot de passe (jeton lié à lui
 * et à cette candidature, 14 j, invalide si la demande est close ou payée). La session est
 * enregistrée comme après une connexion classique.
 */
export async function exchangeApplicationLink(token: string, applicationId: string) {
  const raw = await request<AuthRaw & { applicationId?: string; postId?: string | null }>("/auth/application-link", {
    method: "POST",
    body: JSON.stringify({ token, applicationId }),
  });
  const data = normalizeAuthResponse(raw);
  persistAuth(data.token, data.user);
  return data;
}

export async function requestOneTimeToken(): Promise<OneTimeTokenRaw> {
  // request<T> ajoute déjà `Authorization: Bearer <token>` depuis localStorage.
  return request<OneTimeTokenRaw>("/auth/one-time-token", { method: "POST" });
}

// v409 — Daniel : bandeau de notifications sur le compte web (demandes reçues,
// acceptations, paiements). Réutilise l'API mobile GET /notifications/my.
export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
};

export async function getMyNotifications(limit = 20): Promise<AppNotification[]> {
  const res = await request<{ notifications?: AppNotification[] }>(
    `/notifications/my?limit=${limit}`,
  );
  return res.notifications ?? [];
}

export async function markNotificationRead(id: string): Promise<void> {
  await request(`/notifications/my/${id}/read`, { method: "PATCH" });
}

export async function markAllNotificationsRead(): Promise<void> {
  await request(`/notifications/my/read-all`, { method: "PATCH" });
}

export async function deleteNotification(id: string): Promise<void> {
  await request(`/notifications/my/${id}`, { method: "DELETE" });
}

export async function clearAllNotifications(): Promise<void> {
  await request(`/notifications/my/clear`, { method: "DELETE" });
}

/**
 * Ouvre l'app mobile HoPetSit en transférant la session web (auto-login).
 *
 * Comportement :
 *   - Si l'utilisateur n'est pas logué côté site → throw, l'UI doit afficher
 *     un message "Veuillez vous connecter d'abord".
 *   - Si logué → on demande un OTT, puis on redirige vers
 *     `hopetsit://auth?ott=<token>`. Sur tel avec l'app installée, le deep
 *     link ouvre l'app qui auto-login. Sans app installée, rien ne se passe
 *     visuellement (Android peut afficher un toast "Aucune app pour ouvrir
 *     ce lien"). On peut éventuellement timeout + rediriger vers le store.
 *
 * Le code appelant est responsable d'afficher un loader pendant l'attente
 * de la requête réseau (~200-500ms typiquement).
 */
export async function openInApp(): Promise<void> {
  if (typeof window === "undefined") {
    throw new ApiError("openInApp only works in the browser.", 0);
  }
  const token = getStoredToken();
  if (!token) {
    throw new ApiError("You must be logged in to open the app.", 401);
  }
  const { ott } = await requestOneTimeToken();
  // Redirection vers le scheme custom. Sur Android (avec assetlinks.json
  // déployé + Universal Links activé), l'app intercepte. Sur iOS l'app
  // intercepte aussi (Info.plist CFBundleURLTypes + Universal Links).
  // Si l'app n'est pas installée, le navigateur n'ouvre rien (pas de
  // page d'erreur 404 puisque pas de host à résoudre).
  window.location.href = `hopetsit://auth?ott=${encodeURIComponent(ott)}`;
}

// ─── Profile (v23.1 part 146) ───────────────────────────────────────────────

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  countryCode?: string;
  address?: string;
  language?: string;
  bio?: string;
  avatar?: { url?: string; publicId?: string };
  verified?: boolean;
  role: AuthRole;
  // v413 — parité app : préférences + 2FA (synchro app↔web, mêmes champs).
  preferences?: {
    sendPhotosVideos?: boolean;
    quickReplies?: boolean;
    flexibleCancellation?: boolean;
    pawMapInsurance?: boolean;
    /** v551 — masquer son profil sur la PawMap publique (amis exceptés). */
    hideFromMap?: boolean;
    notifications?: boolean;
  };
  twoFactorEnabled?: boolean;
  // v23.1 part 146 — devise préférée (sitter facture en cette unité).
  currency?: string;
  // Sitter/Walker-specific
  hourlyRate?: number;
  weeklyRate?: number;
  monthlyRate?: number;
  dailyRate?: number;
  /** 24/10 (620) — visite à domicile : tarif par visite (0 = non proposé) + durée 30 | 60. */
  visitRate?: number;
  visitDurationMinutes?: number;
  defaultRateType?: string;
  walkRates?: WalkRate[];
  skills?: string;
  service?: string;
  rating?: number;
  reviewsCount?: number;
  /** 1011 (CONTRAT_1011) — gardien/promeneur véhiculé : true | false | null (jamais renseigné). */
  hasVehicle?: boolean | null;
};

/**
 * Fetch the logged-in user's full profile. The mobile app uses different
 * endpoints depending on role (`/users/me/profile` for owner, etc.); the
 * backend resolves it from the JWT.
 */
export async function getMyProfile(): Promise<UserProfile> {
  const raw = await request<{ profile?: UserProfile; user?: UserProfile }>(
    "/users/me/profile",
  );
  // Backend renvoie soit `{ profile }` soit `{ user }` selon le controller.
  const me = (raw.profile || raw.user) as UserProfile;
  // 667 — devise et pays du compte : repli des montants (jamais « € » d'office) et miles / livres aux États-Unis.
  rememberAccountCurrency667(me?.currency);
  rememberAccountCountry667((me as { country?: string } | undefined)?.country);
  return me;
}

/**
 * Upload a new avatar image. Reuse the same endpoint as the app
 * (PUT /users/me/profile-picture, multipart field name = "avatar").
 */
export async function uploadMyAvatar(file: File): Promise<UserProfile> {
  if (!file.type.startsWith("image/")) {
    throw new ApiError(e667(uiLang655(), "err_image_type"), 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new ApiError(e667(uiLang655(), "err_image_size"), 400);
  }
  const form = new FormData();
  form.append("avatar", file);
  const raw = await request<{ user?: UserProfile; avatar?: { url?: string } }>(
    "/users/me/profile-picture",
    { method: "PUT", body: form },
  );
  // Le backend renvoie { user } complet, sinon on bricole un patch local.
  if (raw.user) return raw.user;
  // Fallback: on patch juste l'avatar dans le user en cache et on refetch.
  return getMyProfile();
}

export async function updateMyProfile(
  patch: Partial<UserProfile>,
): Promise<UserProfile> {
  // Le backend accepte un PATCH/PUT sur l'user logué. On envoie tout sous
  // /users/me/profile pour être role-agnostic (le routeur backend dispatch).
  const raw = await request<{ user?: UserProfile; profile?: UserProfile }>(
    "/users/me/profile",
    { method: "PUT", body: JSON.stringify(patch) },
  );
  const updated = (raw.user || raw.profile) as UserProfile;
  // Sync localStorage cache pour que le dashboard reflète les changements.
  try {
    const current = getStoredUser();
    if (current) {
      const merged: AuthUser = {
        id: updated.id || current.id,
        name: updated.name ?? current.name,
        email: updated.email ?? current.email,
        role: current.role,
      };
      window.localStorage.setItem(USER_KEY, JSON.stringify(merged));
      notifyAuthChange();
    }
  } catch { /* ignore */ }
  return updated;
}

// ─── IBAN (sitter / walker only) ────────────────────────────────────────────

export type IbanInfo = {
  ibanHolder?: string;
  ibanLast4?: string; // backend renvoie un masque, pas l'IBAN complet
  ibanBic?: string;
  ibanVerified?: boolean;
  payoutMethod?: "iban" | "paypal" | "none";
  // 09/12 — comptes bancaires internationaux (US, KR, JP, CA, AU, GB, SEPA).
  ibanNumberMasked?: string;
  bankCountry?: string;
  bankAccountType?: string;
  bankAccountCurrency?: string;
  bankAccountMasked?: string;
  usesIban?: boolean;
  accountCategory?: string;
  beneficiarySynced?: boolean;
  beneficiaryError?: string;
};

// Le backend monte les routes IBAN sous `/sitter` ET `/walker` (même router
// pour les 2 rôles). On dérive le bon préfixe depuis le rôle stocké.
function ibanPath(): string {
  const u = getStoredUser();
  if (u?.role === "walker") return "/walker/iban";
  return "/sitter/iban"; // fallback aussi pour sitter
}

export async function getMyIban(): Promise<IbanInfo> {
  const raw = await request<IbanInfo & { iban?: IbanInfo }>(ibanPath());
  return raw.iban || raw;
}

export async function updateMyIban(input: {
  ibanHolder: string;
  ibanNumber: string;
  ibanBic?: string;
}): Promise<IbanInfo> {
  const raw = await request<{ provider?: IbanInfo; iban?: IbanInfo }>(
    ibanPath(),
    { method: "PUT", body: JSON.stringify(input) },
  );
  return raw.provider || raw.iban || (raw as IbanInfo);
}

export async function deleteMyIban(): Promise<void> {
  await request(ibanPath(), { method: "DELETE" });
}

// 09/12 — pays par défaut, devise du portefeuille et adresse pré-remplie.
export type BankFieldsInfo = {
  defaultCountry?: string;
  walletCurrency?: string;
  prefill?: { street?: string; city?: string; state?: string; postcode?: string };
};

export async function getBankFields(): Promise<BankFieldsInfo> {
  return request<BankFieldsInfo>(`${ibanPath()}/bank-fields`);
}

/** PUT /iban au format du 09/12 (body construit par lib/bankAccount0912). Un
 *  400 BANK_ACCOUNT_INVALID porte `errors` (champ → code) dans ApiError.details. */
export async function saveMyBankAccount(body: Record<string, unknown>): Promise<IbanInfo> {
  return request<IbanInfo>(ibanPath(), { method: "PUT", body: JSON.stringify(body) });
}

// ─── Disponibilités (sitter / walker only) ──────────────────────────────────
// Calendrier de disponibilités, mêmes champs que l'app mobile :
//   availableDates[]      → dates ponctuellement disponibles (ISO)
//   unavailableDates[]    → dates explicitement bloquées (ISO)
//   availableTimeSlots[]  → créneaux hebdo récurrents { day, startHour, endHour }
//
// Les routes sont montées sous /sitters/me/availability et
// /walkers/me/availability (au PLURIEL — contrairement à l'IBAN qui est sous
// /sitter et /walker au singulier). On dérive le bon préfixe depuis le rôle.

// Créneau horaire hebdomadaire récurrent (parité app + backend).
export type AvailabilityTimeSlot = {
  day:
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"
    | "sunday";
  startHour: number; // 0-23
  endHour: number; // 1-24, > startHour
};

export type Availability = {
  availableDates: string[];
  unavailableDates: string[];
  availableTimeSlots: AvailabilityTimeSlot[];
};

function availabilityPath(): string {
  const u = getStoredUser();
  if (u?.role === "walker") return "/walkers/me/availability";
  return "/sitters/me/availability"; // fallback aussi pour sitter
}

// Le backend renvoie availableDates/unavailableDates en objets Date sérialisés
// (ISO strings). On normalise en string[] pour le front.
function normalizeAvailability(raw: {
  availableDates?: unknown[];
  unavailableDates?: unknown[];
  availableTimeSlots?: AvailabilityTimeSlot[];
}): Availability {
  const toIso = (list?: unknown[]): string[] =>
    Array.isArray(list)
      ? list
          .map((d) => (d instanceof Date ? d.toISOString() : String(d)))
          .filter(Boolean)
      : [];
  return {
    availableDates: toIso(raw.availableDates),
    unavailableDates: toIso(raw.unavailableDates),
    availableTimeSlots: Array.isArray(raw.availableTimeSlots)
      ? raw.availableTimeSlots
      : [],
  };
}

export async function getMyAvailability(): Promise<Availability> {
  const raw = await request<{
    availableDates?: unknown[];
    unavailableDates?: unknown[];
    availableTimeSlots?: AvailabilityTimeSlot[];
  }>(availabilityPath());
  return normalizeAvailability(raw);
}

export async function updateMyAvailability(input: {
  availableDates?: string[];
  unavailableDates?: string[];
  availableTimeSlots?: AvailabilityTimeSlot[];
}): Promise<Availability> {
  const raw = await request<{
    availableDates?: unknown[];
    unavailableDates?: unknown[];
    availableTimeSlots?: AvailabilityTimeSlot[];
  }>(availabilityPath(), {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return normalizeAvailability(raw);
}

// Disponibilités PUBLIQUES d'un prestataire (vue owner avant réservation).
// GET /sitters/:id/availability ou /walkers/:id/availability (sans auth).
export async function getProviderAvailability(
  type: "sitter" | "walker",
  id: string,
): Promise<Availability> {
  try {
    const raw = await request<{
      availableDates?: unknown[];
      unavailableDates?: unknown[];
      availableTimeSlots?: AvailabilityTimeSlot[];
    }>(`/${type}s/${id}/availability`);
    return normalizeAvailability(raw);
  } catch (e) {
    // Défensif : un prestataire sans calendrier configuré ne doit pas casser
    // l'écran de réservation. On renvoie des listes vides (aucun blocage).
    if (e instanceof ApiError && (e.status === 404 || e.status === 401)) {
      return { availableDates: [], unavailableDates: [], availableTimeSlots: [] };
    }
    throw e;
  }
}

// ─── Pets (v23.1 part 146) ──────────────────────────────────────────────────

export type Pet = {
  id: string;
  petName: string;
  category?: string;
  breed?: string;
  dob?: string;
  weight?: string;
  height?: string;
  colour?: string;
  passportNumber?: string;
  chipNumber?: string;
  medicationAllergies?: string;
  vaccination?: string;
  bio?: string;
  profileView?: "public" | "private";
  avatar?: { url?: string; publicId?: string };
  // v413 — parité app : fiche animal enrichie (synchro app↔web, mêmes champs).
  gender?: string; // 'male' | 'female' | ''
  characterTraits?: string[];
  vaccinationStatus?: string; // 'up_to_date' | 'late' | 'unknown'
  history?: string;
  notes?: string;
  habits?: { remarks?: string; [k: string]: unknown };
};

export async function getMyPets(): Promise<Pet[]> {
  const raw = await request<{ pets?: Pet[] }>("/pets/me");
  return raw.pets || [];
}

export async function createPet(
  input: Omit<Pet, "id" | "avatar">,
): Promise<Pet> {
  const raw = await request<{ pet: Pet & { _id?: string } }>("/pets/create-pet-profile", {
    method: "POST",
    body: JSON.stringify({ pet: input }),
  });
  // 639 (ZOE) — la création renvoie l'animal brut du serveur : `_id`, sans `id` (la liste et la
  // modification renvoient bien `id`). Sans cette ligne, « Modifier », « Supprimer » et la photo de
  // l'animal tout juste créé partaient vers /pets/undefined jusqu'au rechargement de la page.
  return { ...raw.pet, id: String(raw.pet.id || raw.pet._id || "") };
}

export async function updatePet(
  id: string,
  patch: Partial<Omit<Pet, "id" | "avatar">>,
): Promise<Pet> {
  const raw = await request<{ pet: Pet }>(`/pets/${id}`, {
    method: "PUT",
    body: JSON.stringify(patch),
  });
  return raw.pet;
}

export async function deletePet(id: string): Promise<void> {
  await request(`/pets/${id}`, { method: "DELETE" });
}

/**
 * Upload an avatar for a pet (multipart, field = "avatar").
 * Backend: PUT /pets/:id/media.
 */
export async function uploadPetAvatar(petId: string, file: File): Promise<Pet> {
  if (!file.type.startsWith("image/")) {
    throw new ApiError(e667(uiLang655(), "err_image_type"), 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new ApiError(e667(uiLang655(), "err_image_size"), 400);
  }
  const form = new FormData();
  form.append("avatar", file);
  const raw = await request<{ pet?: Pet; avatar?: { url?: string } }>(
    `/pets/${petId}/media`,
    { method: "PUT", body: form },
  );
  if (raw.pet) return raw.pet;
  // Fallback: refetch la liste pour récupérer le pet avec son nouvel avatar.
  const all = await getMyPets();
  return all.find((p) => p.id === petId) || (raw as unknown as Pet);
}

// ─── Search providers (v23.1 part 146) ──────────────────────────────────────

// Tarif de promenade (walker) : { durationMinutes, basePrice, currency }.
export type WalkRate = {
  durationMinutes: number;
  basePrice: number;
  currency?: string;
  enabled?: boolean;
};

export type ProviderReview = {
  id: string;
  reviewerName?: string;
  reviewerImage?: string;
  rating: number;
  comment?: string;
  createdAt?: string;
};

export type ProviderProfile = {
  id: string;
  name: string;
  email?: string;
  bio?: string;
  skills?: string;
  service?: string;
  avatar?: { url?: string; publicId?: string };
  // Sitter : tarifs jour / semaine / mois (+ legacy hourlyRate).
  hourlyRate?: number;
  dailyRate?: number;
  weeklyRate?: number;
  monthlyRate?: number;
  // Walker : tableau de tarifs par durée (30/60/90/120 min…).
  walkRates?: WalkRate[];
  // v435 — animal supplémentaire + temps de réponse moyen (sitter & walker).
  extraPetRate?: number;
  /** 620 — tarif d'une visite à domicile et sa durée (30 ou 60 min). */
  visitRate?: number;
  visitDurationMinutes?: number;
  responseTimeMinutes?: number | null;
  // Animaux acceptés (sitter) / promenés (walker) + expérience.
  acceptedPetTypes?: string[];
  experienceTags?: string[];
  rating?: number;
  averageRating?: number;
  reviewsCount?: number;
  reviews?: ProviderReview[];
  // Prestations réalisées (loyalty) : gardes (sitter) / promenades (walker).
  completedServicesCount?: number;
  completedWalksCount?: number;
  location?: { city?: string; lat?: number; lng?: number };
  isBoosted?: boolean;
  isMapBoosted?: boolean;
  // v23.1.270 — statut mérite "Top" (loyalty : 20+ services + note > 4.5),
  // distinct du boost payé. Présents dans la réponse /sitters /walkers.
  isTopSitter?: boolean;
  isTopWalker?: boolean;
  // Disponibilités (mêmes champs que l'app). Parfois inclus dans la réponse
  // /sitters/:id ; sinon récupérées via getProviderAvailability().
  availableDates?: string[];
  unavailableDates?: string[];
  availableTimeSlots?: AvailabilityTimeSlot[];
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export async function listSitters(opts?: {
  page?: number;
  limit?: number;
  city?: string;
}): Promise<{ providers: ProviderProfile[]; pagination?: Pagination }> {
  const qs = new URLSearchParams();
  if (opts?.page) qs.set("page", String(opts.page));
  if (opts?.limit) qs.set("limit", String(opts.limit));
  if (opts?.city) qs.set("city", opts.city);
  const path = `/sitters${qs.toString() ? "?" + qs.toString() : ""}`;
  const raw = await request<{ sitters?: ProviderProfile[]; pagination?: Pagination }>(path);
  return { providers: raw.sitters || [], pagination: raw.pagination };
}

export async function listWalkers(opts?: {
  page?: number;
  limit?: number;
  city?: string;
}): Promise<{ providers: ProviderProfile[]; pagination?: Pagination }> {
  const qs = new URLSearchParams();
  if (opts?.page) qs.set("page", String(opts.page));
  if (opts?.limit) qs.set("limit", String(opts.limit));
  if (opts?.city) qs.set("city", opts.city);
  const path = `/walkers${qs.toString() ? "?" + qs.toString() : ""}`;
  const raw = await request<{ walkers?: ProviderProfile[]; pagination?: Pagination }>(path);
  return { providers: raw.walkers || [], pagination: raw.pagination };
}

// 13/12 (664) — « Autour de chez moi » : la liste se demande TOUJOURS avec une origine et un rayon. `/sitters` et
// `/walkers` sans position (listSitters / listWalkers ci-dessus) sont la liste du MONDE entier, surtout parisienne :
// ne jamais s'en servir pour une recherche de proximité.
export async function searchProviders664(
  kind: "sitter" | "walker",
  o: { lat: number; lng: number; radiusKm: number },
): Promise<(ProviderProfile & { distanceKm: number | null })[]> {
  const qs = new URLSearchParams({ lat: String(o.lat), lng: String(o.lng), radiusInMeters: String(Math.round(o.radiusKm * 1000)) });
  const raw = await request<{ sitters?: RawNear664[]; walkers?: RawNear664[] }>(`/${kind}s/nearby?${qs.toString()}`);
  const list = (kind === "walker" ? raw.walkers : raw.sitters) || [];
  return list.map((p) => {
    const m = p.distanceInMeters == null ? (p.distance == null || p.distance === "" ? NaN : Number(p.distance) * 1000) : Number(p.distanceInMeters);
    return { ...p, distanceKm: Number.isFinite(m) ? m / 1000 : null };
  });
}
type RawNear664 = ProviderProfile & { distance?: number | string | null; distanceInMeters?: number | null };

export async function getProvider(
  type: "sitter" | "walker",
  id: string,
): Promise<ProviderProfile | null> {
  const raw = await request<{ sitter?: ProviderProfile; walker?: ProviderProfile }>(
    `/${type}s/${id}`,
  );
  return raw.sitter || raw.walker || null;
}

// ─── Bookings (v23.1 part 146) ──────────────────────────────────────────────

export type BookingStatus =
  | "pending"
  | "accepted"
  | "agreed"
  | "paid"
  | "cancelled"
  | "refunded"
  | "rejected"
  | "completed";

// v23.1.259 — flux de confirmation de service (séquestre du paiement).
//   none / awaiting_start  → provider peut "J'ai récupéré l'animal" (start)
//   in_progress            → provider peut "J'ai rendu l'animal"   (complete)
//   awaiting_confirmation  → owner peut "Tout est ok" (confirm) / "Signaler" (dispute)
//   confirmed              → paiement libéré au prestataire
//   disputed               → paiement bloqué
export type ConfirmationStatus =
  | "none"
  | "awaiting_start"
  | "in_progress"
  | "awaiting_confirmation"
  | "confirmed"
  | "disputed";

// Animal embarqué dans une réservation (renvoyé par GET /bookings/my).
export type BookingPet = {
  id: string;
  petName?: string;
  breed?: string;
  category?: string;
  avatar?: { url?: string; publicId?: string } | string;
  /** 06/12 (LEO) — lus s'ils arrivent (fiche de l'animal en tête de la réservation). */
  age?: number | string | null;
  photos?: Array<{ url?: string }>;
};

// Contrepartie d'une réservation (sitter/walker vue par l'owner, ou owner vu
// par le prestataire) telle que renvoyée par GET /bookings/my.
export type BookingOtherParty = {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  phone?: string;
  rating?: number;
  reviewsCount?: number;
  location?: string;
};

export type Booking = {
  id: string;
  ownerId?: string;
  sitterId?: string;
  walkerId?: string;
  petIds?: string[];
  pets?: BookingPet[];
  status: BookingStatus;
  serviceType?: string;
  serviceDate?: string;
  date?: string;
  timeSlot?: string;
  startDate?: string;
  endDate?: string;
  basePrice?: number;
  totalAmount?: number;
  currency?: string;
  paymentStatus?: "pending" | "paid" | "cancelled" | "refund" | "refunded";
  paidAt?: string;
  createdAt?: string;
  // v23.1.259 — confirmation de service + timestamps associés.
  confirmationStatus?: ConfirmationStatus;
  serviceStartedAt?: string | null;
  serviceEndedAt?: string | null;
  autoReleaseAt?: string | null;
  // GET /bookings/my renvoie une contrepartie agrégée + pricing détaillé.
  otherParty?: BookingOtherParty;
  pricing?: {
    basePrice?: number;
    totalPrice?: number;
    netPayout?: number;
    platformFee?: number;
    currency?: string;
    /** 667 — supplément par animal (réservation directe) ; null = aucun. */
    extraPets?: Extra667 | null;
  };
  houseSittingVenue?: string | null;
  /** 677 — lieu du service, déjà TRIÉ par le serveur (bookingPlace2412) : null quand personne ne l'a choisi. */
  serviceLocation?: string | null;
  /** 06/12 (serveur 655) — « réserver, payer plus tard » : échéance (status waiting + deadline). */
  payLater2211View?: PayLaterView2211 | null;
  /** 13/12 (664) — jour du calendrier au lieu du service, « Toute la journée », ouverture du code (serveur 661). */
  serviceDay?: string;
  endDay?: string;
  dayOnly?: boolean | null;
  dayOnly661?: boolean;
  /** Durée en minutes (promenade). */
  duration?: number | null;
  handoverOpensAt661?: string | null;
  /** Fuseau du lieu : pas encore renvoyé par GET /bookings/my (lu s'il arrive, sinon déduit — lib/hub664). */
  timeZone661?: string;
  /** Code de remise : le serveur ne l'envoie qu'au propriétaire. Le site ne l'affiche qu'à partir de l'ouverture. */
  handoverCode?: string | null;
  handover?: {
    pickupProviderAt?: string | null;
    pickupOwnerConfirmedAt?: string | null;
    pickupAutoConfirmedAt?: string | null;
    returnProviderAt?: string | null;
    returnOwnerConfirmedAt?: string | null;
    returnAutoConfirmedAt?: string | null;
  } | null;
  timeline?: { step?: string; at?: string | null }[];
  cancelledAt?: string | null;
  updatedAt?: string;
  // Souvent populé côté backend pour faciliter l'UI :
  ownerName?: string;
  sitterName?: string;
  walkerName?: string;
};

export async function getMyBookings(
  status?: BookingStatus,
): Promise<Booking[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const raw = await request<{ bookings?: Booking[] }>(`/bookings/my${qs}`);
  return raw.bookings || [];
}

export async function getBookingDetail(id: string): Promise<Booking | null> {
  // GET /bookings/{id}/agreement renvoie un objet avec pricing + terms,
  // mais pour l'écran "mes bookings" la version sommaire de /bookings/my
  // suffit. Cette fonction est là si on veut le détail complet plus tard.
  const raw = await request<{ booking?: Booking; agreement?: { booking?: Booking } }>(
    `/bookings/${id}/agreement`,
  );
  return raw.booking || raw.agreement?.booking || null;
}

// v23.1 part 240 — Daniel : "fix le sur le site web aussi". Sur mobile la
// PawMap centrait sur la position de l'user au lieu de celle du sitter
// quand on tapait "Voir la carte". Sur le site web, /walk/:bookingId
// affichait une carte vide centree sur Paris jusqu'a recevoir un event
// socket — donc si le walker n'avait pas encore broadcast, l'owner voyait
// la France entiere au lieu de la derniere position connue.
//
// Cet helper appelle GET /bookings/:id/provider-location qui retourne :
//   { providerRole, providerName, coordinates: { lat, lng }, updatedAt }
// et qui exige : owner auth + PawFollow + booking paid. 204 => pas encore
// de position partagee ; 402 => abonnement PawFollow manquant ; 409 =>
// booking pas paye.
export type ProviderLocation = {
  providerRole: "sitter" | "walker";
  providerName: string;
  providerAvatar?: string;
  coordinates: { lat: number; lng: number };
  updatedAt?: string | null;
};

export async function getProviderLocation(
  bookingId: string,
): Promise<ProviderLocation | null> {
  try {
    const raw = await request<ProviderLocation & { error?: string; code?: string }>(
      `/bookings/${bookingId}/provider-location`,
    );
    if (!raw || !raw.coordinates) return null;
    return raw;
  } catch (e) {
    // 204 NO_LOCATION_YET / 402 PAWFOLLOW_REQUIRED / 409 not-paid : on
    // ne crashe pas la carte, on retourne null et le composant gere.
    if (e instanceof ApiError) {
      if (e.status === 204 || e.status === 402 || e.status === 409 || e.status === 404) {
        return null;
      }
    }
    throw e;
  }
}

// ─── v23.1 part 243 round 3 — PawFollow Friends side ────────────────────
// Daniel : "il faut mettre a jour le site web tout le paw follow suivre
// les utilisateurs rien nest fais". On expose la liste d'amis acceptes
// + leur derniere position connue pour pouvoir construire la page
// /friends/live (l'equivalent web de la PawMap mobile).

export type FriendOther = {
  id: string;
  model: "Owner" | "Sitter" | "Walker" | string;
  name: string;
  email: string;
  avatar: string;
  city?: string;
  deleted?: boolean;
  hasPawFollow?: boolean;
  // v23.1.280 — Daniel : "si l'ami a l'option PawSpot, anneau doré/bleu selon
  // l'option" (parité avec l'app). Tier PawSpot actif renvoyé par
  // fetchUserMini : 'bronze' | 'silver' | 'gold' | 'platinum' | null.
  pawSpotTier?: string | null;
  // v500 — Daniel : « couronne premium pas sur le web ». Le backend renvoie
  // isPremium par ami (fetchUserMini) mais le type ne l'exposait pas → la carte
  // web ne pouvait pas mettre la couronne 👑 sur un ami premium.
  isPremium?: boolean;
  /** v565 — présence réelle (certaines réponses la portent sur `other`). */
  isOnline?: boolean;
  lastSeenAt?: string | null;
  /** v576 (serveur) — tous les profils de l'ami (une entrée par humain). */
  personIds?: string[];
  roles?: string[] | { id: string; role: string }[];
  activeRole?: string;
  /** v587 (point 11) — position de PROFIL floutée ~1 km ([lng, lat]) ; null si « Masqué ». */
  location?: { coordinates?: [number, number] | number[] } | null;
  approx?: boolean;
  approxKm?: number;
  positionSource?: string | null;
  mapVisibility?: "all" | "friends" | "hidden" | string;
};

export type FriendItem = {
  id: string;
  status: "accepted" | "pending" | "declined" | "blocked_pending_cleanup";
  initiatedByMe: boolean;
  other: FriendOther;
  /** v565 (contrat §6) — présence réelle renvoyée par `GET /friends`. */
  isOnline?: boolean;
  lastSeenAt?: string | null;
  mySharePosition: boolean;
  theirSharePosition: boolean;
  myShareAutoByPawFollow?: boolean;
  createdAt?: string;
  acceptedAt?: string;
};

export async function getMyFriends(): Promise<FriendItem[]> {
  try {
    const raw = await request<{ friends?: FriendItem[] }>(`/friends`);
    return Array.isArray(raw?.friends) ? raw.friends : [];
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 404)) {
      return [];
    }
    throw e;
  }
}

// v509 — page « Mes amis » (Mon espace) : demandes reçues/envoyées,
// accepter/refuser/annuler, recherche + ajout. MÊMES routes que l'app →
// synchro automatique (le backend notifie l'app : bandeau + cloche + push).
export type FriendRequests = { incoming: FriendItem[]; outgoing: FriendItem[] };

export async function getFriendRequests(): Promise<FriendRequests> {
  try {
    const raw = await request<FriendRequests>(`/friends/requests`);
    return {
      incoming: Array.isArray(raw?.incoming) ? raw.incoming : [],
      outgoing: Array.isArray(raw?.outgoing) ? raw.outgoing : [],
    };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 404)) {
      return { incoming: [], outgoing: [] };
    }
    throw e;
  }
}

export async function acceptFriendRequest(id: string): Promise<unknown> {
  return request(`/friends/${id}/accept`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

// Refuser une demande reçue OU annuler une demande envoyée (même route,
// le backend gère les deux côtés).
export async function declineFriendRequest(id: string): Promise<unknown> {
  return request(`/friends/${id}/decline`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export type UserSearchResult = {
  id: string;
  role: "owner" | "sitter" | "walker" | string;
  name: string;
  email?: string;
  avatar?: string;
};

export async function searchUsers(q: string): Promise<UserSearchResult[]> {
  const raw = await request<{ users?: UserSearchResult[] }>(
    `/friends/search?q=${encodeURIComponent(q)}`,
  );
  return Array.isArray(raw?.users) ? raw.users : [];
}

export async function sendFriendRequest(
  targetId: string,
  targetRole: string,
): Promise<unknown> {
  return request(`/friends/request`, {
    method: "POST",
    body: JSON.stringify({ targetId, targetRole }),
  });
}

export type FriendLastPosition = {
  lat: number | null;
  lng: number | null;
  otherModel?: string;
  city?: string;
};

/**
 * v23.1.366 — bulk "dernières positions amis/famille" : MÊME source que
 * l'app mobile (règles d'accès opt-out > famille > PawFollow > share flag,
 * fraîcheur < 24 h encapsulées côté serveur).
 */
export type FriendBulkPosition = {
  userId: string;
  role: string;
  lat: number;
  lng: number;
  at?: string;
  city?: string;
  /** v565 — dernier signe de vie du partage. */
  lastSeenAt?: string | null;
  stale?: boolean;
  /** v584 (serveur 157e5b4) — un partage est actif ; état vrai du direct. */
  sharing?: boolean;
  state?: "live" | "lost" | "seen";
  live?: boolean;
  /** v587 — âge du dernier signe de vie mesuré par le SERVEUR (ms) : on
   *  calcule l'état avec lui plutôt qu'avec l'horloge du navigateur. */
  ageMs?: number | null;
};
export async function getFriendsLivePositions(): Promise<FriendBulkPosition[]> {
  try {
    const raw = await request<{ positions?: FriendBulkPosition[] }>(
      `/friends/live-positions`,
    );
    return Array.isArray(raw?.positions) ? raw.positions : [];
  } catch {
    return [];
  }
}

export async function getFriendLastPosition(
  friendUserId: string,
): Promise<FriendLastPosition | null> {
  try {
    const raw = await request<FriendLastPosition>(
      `/friends/${friendUserId}/last-position`,
    );
    if (raw === null || raw === undefined) return null;
    return raw;
  } catch (e) {
    // 403 (opted out / pas autorise) / 404 / 502 → on retourne null pour
    // que la page n'affiche pas de marker mais ne crash pas.
    if (
      e instanceof ApiError &&
      (e.status === 403 || e.status === 404 || e.status === 502)
    ) {
      return null;
    }
    throw e;
  }
}

// ─── v23.1 part 246 — Family members (PawFollow Famille) ─────────────────
// Daniel : "ameliorer liste amis et famille". Le backend expose deja
// GET /friends/family/members qui retourne les 5 membres famille du
// titulaire. On l'utilise pour separer la liste cote /friends/live en
// deux sections distinctes (Famille vs Amis) + appliquer le code couleur
// violet quand on est dans la famille.

export type FamilyMember = {
  id: string;
  role: AuthRole;
  name: string;
  avatar: string;
  addedAt?: string;
  email?: string | null;
  status: "pending" | "active" | "declined" | string;
  // v23.1.399 — PawPremium actif → couronne 👑 + anneau OR sur la carte.
  isPremium?: boolean;
};

export type FamilyResponse = {
  hasActiveFamilyPlan: boolean;
  members: FamilyMember[];
  remainingSlots: number;
};

export async function getMyFamily(): Promise<FamilyResponse> {
  try {
    const raw = await request<FamilyResponse>(`/friends/family/members`);
    return {
      hasActiveFamilyPlan: !!raw?.hasActiveFamilyPlan,
      members: Array.isArray(raw?.members) ? raw.members : [],
      remainingSlots: typeof raw?.remainingSlots === "number"
        ? raw.remainingSlots
        : 0,
    };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 404)) {
      return { hasActiveFamilyPlan: false, members: [], remainingSlots: 0 };
    }
    throw e;
  }
}

export async function createBooking(input: {
  providerType: "sitter" | "walker";
  providerId: string;
  petIds: string[];
  serviceType: string;
  serviceDate: string; // ISO date
  startDate?: string;
  endDate?: string;
  duration?: number; // minutes
  timeSlot?: string; // "HH:MM"
  description?: string;
  locationType?: "owner_home" | "sitter_home";
  addOns?: string[];
  /** 25/09 (585) — obligatoire pour house_sitting (sinon 400 serveur). */
  houseSittingVenue?: "owners_home" | "sitters_home";
  /** v587 (point 8) — lieu du service + adresse du rendez-vous (promenade). */
  serviceLocation?: string;
  meetingPoint?: string;
  /** 667 — la ligne « Animal supplémentaire » était à l'écran : le serveur ne facture le supplément qu'à cette condition. */
  extraPet667?: boolean;
}): Promise<Booking> {
  const queryKey =
    input.providerType === "walker" ? "walkerId" : "sitterId";
  const body = {
    petIds: input.petIds,
    serviceType: input.serviceType,
    serviceDate: input.serviceDate,
    startDate: input.startDate || input.serviceDate,
    endDate: input.endDate,
    duration: input.duration,
    timeSlot: input.timeSlot,
    description: input.description || "",
    locationType: input.locationType,
    addOns: input.addOns || [],
    ...(input.houseSittingVenue ? { houseSittingVenue: input.houseSittingVenue } : {}),
    ...(input.serviceLocation ? { serviceLocation: input.serviceLocation } : {}),
    ...(input.meetingPoint ? { meetingPoint: input.meetingPoint } : {}),
    ...(input.extraPet667 === true ? { extraPet667: true } : {}),
  };
  const raw = await request<{ booking: Booking }>(
    `/bookings?${queryKey}=${encodeURIComponent(input.providerId)}`,
    { method: "POST", body: JSON.stringify(body) },
  );
  return raw.booking;
}

export async function respondToBooking(
  id: string,
  action: "accept" | "reject",
): Promise<Booking> {
  const raw = await request<{ booking: Booking }>(`/bookings/${id}/respond`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
  return raw.booking;
}

// ─── Candidatures reçues par un PROPRIÉTAIRE (16/10/2026, LEO) ───────────────
// Ordre de Daniel : « en cas d'urgence quelqu'un se connecte sur le site et
// paye ». Le site savait payer (/bookings → /pay) mais pas ACCEPTER un candidat.
// Mêmes routes et même corps que l'app (owner_repository.dart) :
//   GET  /applications/my                 → { applications: [...] }
//   POST /applications/:id/respond        → body { action: 'accept' | 'reject' }
// Un refus serveur arrive avec un `code` : CURRENCY_MISMATCH (409, devise du
// candidat ≠ devise du propriétaire) ou TOO_FAR (403 : au-delà de la limite de candidature du serveur, 250 km
// depuis le 12/12/2026 — décision de Daniel « 250 km partout » ; le refus porte `km` et `limitKm`) — le message
// est déjà dans la langue du propriétaire ; le site l'affiche tel quel.
export type ApplicationProvider = {
  id?: string;
  _id?: string;
  name?: string;
  avatar?: string;
  city?: string;
  rating?: number;
  reviewCount?: number;
  reviewsCount?: number;
  totalReviews?: number;
  identityVerified?: boolean;
  location?: { lat?: number | null; lng?: number | null; city?: string } | null;
  /** 1011 (CONTRAT_1011) — véhiculé : true | false | null (jamais renseigné). */
  hasVehicle?: boolean | null;
  /** 06/12 (serveur 655) — distance demande ↔ point AFFICHÉ (flouté) du candidat, km entier ≥ 1 ; null si inconnue.
   *  Prime sur le calcul du site (lib/cand3110.kmOf3110). */
  distanceKm655?: number | null;
};

export type ApplicationItem = {
  id?: string;
  _id?: string;
  postId: string | null;
  status: "pending" | "accepted" | "rejected" | "cancelled" | string;
  /** 06/12 — serveur 655e : le propriétaire a retenu une AUTRE candidature, non payée ; la mienne reste ouverte. */
  otherChosen655?: boolean;
  createdAt?: string;
  serviceType?: string;
  /** 677 — lieu recopié de la demande ; `placeChosen667` absent : seul « chez le gardien » est sûr (lib/care677). */
  serviceLocation?: string | null;
  placeChosen667?: boolean | null;
  serviceDate?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  description?: string;
  petName?: string;
  sitter?: ApplicationProvider | null;
  walker?: ApplicationProvider | null;
  booking?: Booking | null;
  bookingId?: string | Booking | null;
  pricing?: {
    basePrice?: number | null;
    totalPrice?: number | null;
    commission?: number | null;
    netPayout?: number | null;
    currency?: string;
    pricingTier?: string;
    /** 24/10 (620) — demande « dates à prévoir » : tarif unitaire seul, totaux null. */
    indicative?: boolean;
    quantity?: number | null;
    appliedRate?: number | null;
    unit?: string;
    /** 24/10 (620b) — la demande a changé de service et ce candidat n'a pas de tarif pour le nouveau : « tarif à venir ». */
    stale?: boolean;
    /** 26/10 (ZOE 2610b) — tarif unitaire FRAIS COMPRIS vu par le propriétaire (0 si « tarif à venir »). */
    ownerUnitRate?: number | null;
    /** 26/10 (ZOE 2610b) — le tarif semaine du prestataire a été appliqué au total. */
    weeklyApplied?: boolean;
    /** 31/10 (FLO 3110) — total suspect : « prix à confirmer par le gardien », non payable (409 PRICE_TO_CONFIRM). */
    priceToConfirm?: boolean;
    priceCheckReason?: string;
    priceToConfirmLabel?: string;
    /** 22/11 (2211) — total négocié : proposé par le propriétaire et accepté par le prestataire. */
    negotiated2211?: boolean;
  } | null;
  /** 22/11 (2211) — « Proposer mon prix » : ce que le serveur autorise et l'état de la dernière proposition. */
  priceOffer2211View?: PriceOfferView2211 | null;
  /** 22/11 (2211) — « Réserver, payer plus tard » : ce que le serveur autorise et où en est la réservation. */
  payLater2211View?: PayLaterView2211 | null;
};

/** 22/11 (2211) — « Réserver <prénom>, payer plus tard », calculé par le serveur (GET /applications/my). */
export type PayLaterView2211 = {
  enabled?: boolean;
  /** Le bouton n'est montré que si le serveur le dit (PAY_LATER_2211=off, service dans moins de 6 h, déjà libérée → false). */
  canReserve?: boolean;
  /** waiting = réservé, à payer avant `deadline` ; released = libérée faute de paiement. */
  status?: "waiting" | "paid" | "released" | null;
  deadline?: string | null;
  at?: string | null;
  /** Délai annoncé avant de confirmer (48 h, ou moins si le service commence bientôt). */
  holdHours?: number | null;
};

/** 22/11 (2211) — état d'une proposition de prix, calculé par le serveur (GET /applications/my, POST …/price-offer). */
export type PriceOfferView2211 = {
  enabled?: boolean;
  /** Le lien « Proposer mon prix » n'est montré que si le serveur le dit (PRICE_OFFER_2211=off → false). */
  canOffer?: boolean;
  count?: number;
  max?: number;
  status?: "pending" | "accepted" | "declined" | "expired" | "cancelled" | null;
  amount?: number | null;
  currency?: string;
  expiresAt?: string | null;
  currentTotal?: number | null;
  minAmount?: number | null;
  /** 661 — plafond quand la hausse est permise (null = baisse seulement, comme avant). */
  maxAmount?: number | null;
  /** 661 — le propriétaire peut proposer PLUS que le total actuel (OWNER_PRICE_661=on côté serveur). */
  canRaise?: boolean;
  negotiated?: boolean;
  /** 663 (lot PRIX de FLO, services/priceOffer2211.ownerView) — vue étendue : `canOffer` vaut AVANT comme APRÈS le
   *  choix du candidat, tant que rien n'est payé et que le créneau n'est pas terminé. */
  v663?: boolean;
  /** candidate = en attente · chosen = choisi, pas encore payé · paid · closed. */
  phase?: "candidate" | "chosen" | "paid" | "closed" | string;
  /** none · started (une page de paiement a été ouverte) · paid. */
  payment?: "none" | "started" | "paid" | string;
  bookingId?: string | null;
  /** Pourquoi on ne peut pas proposer (paid, slot_over, reserved, pending, negotiated, limit, no_price…), sinon null. */
  blocked?: string | null;
  negotiableUntil?: string | null;
  /** provider = une proposition attend sa réponse · owner · null. */
  whoActs?: "provider" | "owner" | null;
  rate?: number | null;
  currentBase?: number | null;
  currentFee?: number | null;
  offerBase?: number | null;
  offerFee?: number | null;
};

/** 22/11 (2211) — le propriétaire propose un total (commission comprise) pour une candidature en attente. */
export async function proposeApplicationPrice(id: string, amount: number): Promise<{ priceOffer2211View?: PriceOfferView2211 | null; already?: boolean }> {
  // 663 — double envoi (double appui, retour réseau incertain) : le serveur répond 200 `already: true`, une seule proposition.
  return await request<{ priceOffer2211View?: PriceOfferView2211 | null; already?: boolean }>(`/applications/${encodeURIComponent(id)}/price-offer`, {
    method: "POST",
    body: JSON.stringify({ amount }),
  });
}

export function applicationId(a: ApplicationItem): string {
  return String(a.id || a._id || "");
}

/** Le prestataire d'une candidature (gardien OU promeneur) et son rôle. */
export function applicationProvider(a: ApplicationItem): { role: "sitter" | "walker"; who: ApplicationProvider | null } {
  if (a.walker) return { role: "walker", who: avatarText3011(a.walker) };
  return { role: "sitter", who: a.sitter ? avatarText3011(a.sitter) : null };
}

/**
 * 3011 (ZOE, test de bout en bout) — /applications/my renvoie `avatar: { url, publicId }`, pas une
 * chaîne : les listes de candidats affichaient `<img src="[object Object]">` (image cassée sur le
 * tableau de bord, initiales ailleurs) et jamais la vraie photo du gardien ou du promeneur.
 */
export function avatarText3011(p: ApplicationProvider): ApplicationProvider {
  const raw = (p as { avatar?: unknown }).avatar;
  const url = typeof raw === "string" ? raw : raw && typeof raw === "object" ? String((raw as { url?: unknown }).url || "") : "";
  return { ...p, avatar: url.trim() || undefined };
}

/** Toutes mes candidatures (le serveur filtre par mon rôle). */
export async function getMyApplications(): Promise<ApplicationItem[]> {
  const raw = await request<{ applications?: ApplicationItem[] }>(`/applications/my`);
  return Array.isArray(raw?.applications) ? raw.applications : [];
}

export type RespondToApplicationResult = {
  application: ApplicationItem;
  booking?: Booking | null;
  payment?: { clientSecret?: string; paymentIntentId?: string; currency?: string; amount?: number; error?: string } | null;
  /** 22/11 (2211) — présent seulement pour un « payer plus tard » : rien n'est débité, à payer avant `deadline`. */
  payLater2211?: { at?: string; deadline?: string; holdHours?: number } | null;
};

/** Propriétaire : accepter (→ réservation créée, à payer) ou refuser un candidat. */
export async function respondToApplication(
  id: string,
  action: "accept" | "reject",
  opts?: { payLater?: boolean },
): Promise<RespondToApplicationResult> {
  // 22/11 (2211) — `payLater` : réserver sans carte (aucune intention de paiement), à payer avant l'échéance.
  return await request<RespondToApplicationResult>(`/applications/${encodeURIComponent(id)}/respond`, {
    method: "POST",
    body: JSON.stringify(opts?.payLater ? { action, payLater: true } : { action }),
  });
}

// 663 (LEO, lot ACCUEIL repris sur le site) — « N gardiens t'ont écrit » : GET /home663/unread (route de PAM,
// backend/src/routes/homeUnread663.js). Réponse { on, items } lue par lib/homeUnread663.parseUnreadWriters663.
// La carte ne doit JAMAIS abîmer le tableau de bord : serveur pas encore en ligne (404), coupe-circuit
// HOME_UNREAD_663=off ({ on: false }), panne, réseau, session perdue → `null` (« rien à afficher »), sans erreur.
export async function getHomeUnread663(): Promise<unknown | null> {
  try {
    return await request<unknown>("/home663/unread");
  } catch {
    return null;
  }
}

/** Code d'erreur métier renvoyé par le serveur (CURRENCY_MISMATCH, TOO_FAR…), sinon ''. */
export function apiErrorCode(e: unknown): string {
  if (e instanceof ApiError && e.details && typeof e.details === "object") {
    const c = (e.details as { code?: unknown }).code;
    return typeof c === "string" ? c : "";
  }
  return "";
}

// ─── Paiement d'une réservation depuis le SITE (parité app) ──────────────────
// Jusqu'ici le paiement d'un booking était délégué à l'app mobile. On expose
// désormais les mêmes endpoints que l'app pour permettre à l'owner de payer
// une réservation acceptée/convenue directement sur le web :
//   POST /bookings/:id/create-payment-intent        → Airwallex (HPP via /pay)
//   POST /bookings/:id/paypal/create-order           → PayPal (approveUrl)
//   POST /bookings/:id/paypal/capture/:orderId       → capture PayPal
//   POST /bookings/:id/confirm-payment/:paymentIntentId → confirme côté backend

// Réponse de POST /bookings/:id/create-payment-intent (Airwallex). Le backend
// renvoie le couple intentId + clientSecret consommé par le pont HPP /pay.
export type BookingPaymentIntent = {
  paymentIntentId: string;
  clientSecret: string;
  amount?: number;
  currency?: string;
  commissionAmount?: number;
  netSitterAmount?: number;
  // Carte sauvegardée confirmée côté serveur → on peut sauter l'HPP.
  serverConfirmed?: boolean;
  nextActionUrl?: string | null;
  savedCardError?: string | null;
  booking?: Booking;
  message?: string;
};

/** Crée (ou réutilise) le PaymentIntent Airwallex d'une réservation. */
export async function createBookingPaymentIntent(
  bookingId: string,
): Promise<BookingPaymentIntent> {
  return await request<BookingPaymentIntent>(
    `/bookings/${bookingId}/create-payment-intent`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

/** 667 — où en est le paiement de cette réservation ? LECTURE seule (ne crée ni ne débite rien) ; lib/payState667 le lit. */
export async function getBookingPaymentStatus667(bookingId: string): Promise<Record<string, unknown>> {
  return await request<Record<string, unknown>>(`/bookings/${encodeURIComponent(bookingId)}/payment-status`);
}

/** Confirme le paiement d'une réservation après retour Airwallex (HPP). */
export async function confirmBookingPayment(
  bookingId: string,
  paymentIntentId: string,
): Promise<{ booking?: Booking; paymentIntent?: Record<string, unknown> }> {
  return await request(
    `/bookings/${bookingId}/confirm-payment/${encodeURIComponent(paymentIntentId)}`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

// Réponse de POST /bookings/:id/paypal/create-order. `approveUrl` (alias
// `approvalUrl`) est l'URL PayPal vers laquelle rediriger l'owner.
export type BookingPaypalOrder = {
  orderId: string;
  status?: string;
  approveUrl?: string | null;
  approvalUrl?: string | null;
  booking?: Booking;
  message?: string;
};

/** Crée (ou réutilise) une commande PayPal pour une réservation. */
export async function createBookingPaypalOrder(
  bookingId: string,
): Promise<BookingPaypalOrder> {
  return await request<BookingPaypalOrder>(
    `/bookings/${bookingId}/paypal/create-order`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

/** Capture une commande PayPal approuvée → marque la réservation payée. */
export async function captureBookingPaypalPayment(
  bookingId: string,
  orderId: string,
): Promise<{ orderId: string; status?: string; booking?: Booking; message?: string }> {
  return await request(
    `/bookings/${bookingId}/paypal/capture/${encodeURIComponent(orderId)}`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

// ─── Confirmation de service (v23.1.259 — parité app) ───────────────────────
// Mêmes endpoints que l'app mobile. Le flux gate la libération du paiement :
// le prestataire démarre puis termine, l'owner confirme (= "Mission terminée")
// ce qui LIBÈRE le paiement, ou signale un problème (paiement bloqué).
//
// Réponse commune : { success, confirmationStatus, ... }.
type ServiceActionResult = {
  success?: boolean;
  confirmationStatus?: ConfirmationStatus;
  serviceStartedAt?: string;
  serviceEndedAt?: string;
  autoReleaseAt?: string;
  ownerConfirmedAt?: string;
  disputedAt?: string;
  alreadyConfirmed?: boolean;
};

/** Provider (sitter/walker) : "🐾 J'ai récupéré l'animal" → confirmationStatus=in_progress. */
export async function startService(bookingId: string, code?: string): Promise<ServiceActionResult> {
  // 13/12 (664) — code de remise à 4 chiffres donné par le propriétaire, comme dans l'app.
  return request<ServiceActionResult>(`/bookings/${bookingId}/service/start`, {
    method: "POST",
    body: JSON.stringify(code ? { code } : {}),
  });
}

/** 669 — « Demander le code » : le propriétaire reçoit son code tout de suite (notification + e-mail). */
export async function askCode669(bookingId: string): Promise<{ ok: boolean; already: boolean }> {
  return request(`/bookings/${bookingId}/ask-code669`, { method: "POST", body: JSON.stringify({}) });
}
/** 669 — « Aide » dans un chat : l'équipe HoPetSit répond dans la conversation. */
export async function askHelp669(conversationId: string, note: string): Promise<{ ok: boolean; already: boolean }> {
  return request(`/conversations/${conversationId}/help669${PAR676}`, { method: "POST", body: JSON.stringify({ note }) });
}

/** 676 — « Envoyer mon code à Paul » : le serveur pose la carte dans la conversation. Jamais le code dans la réponse. */
export async function sendMyCode676(bookingId: string): Promise<{ ok: boolean; already?: boolean }> {
  return request(`/bookings/${bookingId}/send-code672`, { method: "POST", body: JSON.stringify({}) });
}
/** 676 — « Tu cherches toujours ? » : oui = en ligne (ou de retour), non = demande close. */
export async function answerStillLooking676(postId: string, answer: "yes" | "no"): Promise<{ ok: boolean; why: string }> {
  const r = await request<{ ok?: boolean; why?: string }>(`/posts/${postId}/still-looking`, { method: "POST", body: JSON.stringify({ answer }) });
  return { ok: r?.ok === true, why: String(r?.why || "") };
}
/** 676 — fiche publique d'un propriétaire : nom (« Camille D. » pour un tiers), photo, identité vérifiée. Rien d'autre n'est lu. null = inconnue. */
export async function getOwnerCard676(id: string): Promise<{ name: string; avatar: string; verified: boolean } | null> {
  try {
    const o = (await request<{ owner?: { name?: string; avatar?: string; identityVerified?: boolean } }>(`/users/owners/${encodeURIComponent(id)}/public`))?.owner;
    return o ? { name: String(o.name || "").trim(), avatar: /^https?:\/\//i.test(String(o.avatar || "")) ? String(o.avatar) : "", verified: o.identityVerified === true } : null;
  } catch { return null; }
}

/** 13/12 (664) — propriétaire : « oui, mon animal a bien été récupéré » (même route que l'app). */
export async function confirmPickup664(bookingId: string): Promise<ServiceActionResult> {
  return request<ServiceActionResult>(`/bookings/${bookingId}/handover/confirm-pickup`, { method: "POST", body: JSON.stringify({}) });
}

// 13/12 (664) — portefeuille du prestataire, en lecture (GET /wallet, la même route que l'app).
export type WalletView664 = { balance: number; currency: string; pendingAmount: number; pendingEscrowTotal: number; nextTransferAt?: string | null };
export async function getWallet664(): Promise<WalletView664 | null> {
  try {
    const r = await request<Partial<WalletView664>>("/wallet");
    // 21/12 (FLO) — nextTransferAt : virement prévu (retrait qui attend le règlement Airwallex), sinon null.
    return { balance: Number(r.balance) || 0, currency: pickCurrency667(r.currency), pendingAmount: Number(r.pendingAmount) || 0, pendingEscrowTotal: Number(r.pendingEscrowTotal) || 0, nextTransferAt: typeof r.nextTransferAt === "string" ? r.nextTransferAt : null };
  } catch {
    return null; // pas de carte plutôt qu'un montant faux
  }
}

// 13/12 (664) — réglages des notifications : la MÊME route que l'app (son + catégories, partagés par les 3 profils).
export type NotifSound664 = "default" | "frog" | "bark" | "meow" | "tweet" | "vibrate" | "silent";
/** `email` : recevoir aussi les avis par e-mail (absent = oui). Les codes de connexion et de sécurité partent toujours. */
export type NotifPrefs664 = { sound: NotifSound664; categories: Record<string, boolean>; email?: boolean };
export async function getNotifPrefs664(): Promise<NotifPrefs664> {
  return request<NotifPrefs664>("/users/me/notification-prefs");
}
export async function saveNotifEmail664(email: boolean): Promise<NotifPrefs664> {
  return request<NotifPrefs664>("/users/me/notification-prefs", { method: "PATCH", body: JSON.stringify({ email }) });
}
export async function saveNotifSound664(sound: NotifSound664): Promise<NotifPrefs664> {
  return request<NotifPrefs664>("/users/me/notification-prefs", { method: "PATCH", body: JSON.stringify({ sound }) });
}

/** Provider (sitter/walker) : "✅ J'ai rendu l'animal" → confirmationStatus=awaiting_confirmation. */
export async function completeService(bookingId: string, code = ""): Promise<ServiceActionResult> {
  // 676 — arrivée par « Valider le retour » de la conversation : le code part avec (facultatif côté serveur), comme dans l'app.
  return request<ServiceActionResult>(`/bookings/${bookingId}/service/complete`, {
    method: "POST",
    body: JSON.stringify(code ? { code } : {}),
  });
}

/** Owner : "Tout est ok ✅" (Mission terminée) → confirmationStatus=confirmed + libère le paiement. */
export async function confirmService(bookingId: string): Promise<ServiceActionResult> {
  return request<ServiceActionResult>(`/bookings/${bookingId}/service/confirm`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Owner : "Signaler un problème" → confirmationStatus=disputed + bloque le paiement. */
export async function disputeService(
  bookingId: string,
  reason?: string,
): Promise<ServiceActionResult> {
  return request<ServiceActionResult>(`/bookings/${bookingId}/service/dispute`, {
    method: "POST",
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

// ─── Avis / Reviews (v23.1.290 — parité app) ────────────────────────────────
// L'owner note le prestataire (et inversement) APRÈS un service payé/confirmé.
// Le backend exige une réservation 'paid' ou 'completed' entre les 2 parties
// (trust-chain) + un seul avis par réservation.
export type MyReview = {
  id?: string;
  _id?: string;
  rating: number;
  comment?: string;
  bookingId?: string;
  revieweeId?: string;
  createdAt?: string;
};

/** Soumet un avis (note 1-5 + commentaire) sur le prestataire ou l'owner. */
export async function submitReview(input: {
  revieweeId: string;
  rating: number;
  comment?: string;
  bookingId?: string;
  revieweeRole?: "sitter" | "walker" | "owner";
}): Promise<{ reviewId?: string; id?: string }> {
  const body: Record<string, unknown> = {
    revieweeId: input.revieweeId,
    rating: input.rating,
    comment: input.comment || "",
  };
  if (input.bookingId) body.bookingId = input.bookingId;
  if (input.revieweeRole) body.revieweeRole = input.revieweeRole;
  return request(`/reviews`, { method: "POST", body: JSON.stringify(body) });
}

/** Récupère l'avis déjà laissé par l'utilisateur pour une réservation (ou null). */
export async function getMyReview(bookingId: string): Promise<MyReview | null> {
  try {
    const raw = await request<{ review?: MyReview | null }>(
      `/reviews/mine?bookingId=${encodeURIComponent(bookingId)}`,
    );
    return raw.review ?? null;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 401)) return null;
    throw e;
  }
}

/** Modifie un avis existant (note + commentaire). */
export async function updateReview(
  reviewId: string,
  rating: number,
  comment: string,
): Promise<MyReview> {
  const raw = await request<{ review?: MyReview } & MyReview>(`/reviews/${reviewId}`, {
    method: "PUT",
    body: JSON.stringify({ rating, comment }),
  });
  return (raw.review as MyReview) || (raw as MyReview);
}

/** 672 (LEO, 21/12) — un avis REÇU, lu par la route publique existante GET /reviews?revieweeId&revieweeRole. */
export type ReceivedReview672 = { id: string; rating: number; comment: string; createdAt: string; reviewerName: string; reviewerAvatar: string };

export async function getReceivedReview672(reviewId: string, revieweeId: string, revieweeRole: string): Promise<ReceivedReview672 | null> {
  if (!reviewId || !revieweeId || !["owner", "sitter", "walker"].includes(revieweeRole)) return null;
  try {
    const raw = await request<{ reviews?: Record<string, unknown>[] }>(
      `/reviews?revieweeId=${encodeURIComponent(revieweeId)}&revieweeRole=${encodeURIComponent(revieweeRole)}`,
    );
    const r = (raw.reviews || []).find((x) => String(x.id || x._id || "") === reviewId);
    if (!r) return null;
    const who = (r.reviewer || {}) as { name?: string; firstName?: string; avatar?: string | { url?: string } };
    const av = typeof who.avatar === "string" ? who.avatar : who.avatar?.url || "";
    return {
      id: reviewId, rating: Number(r.rating) || 0, comment: String(r.comment || ""), createdAt: String(r.createdAt || ""),
      reviewerName: String(who.firstName || who.name || "").trim(), reviewerAvatar: av,
    };
  } catch {
    return null;
  }
}

// ─── Invoices (v23.1 part 146) ──────────────────────────────────────────────

export type Invoice = {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  bookingId?: string;
  ownerName?: string;
  providerName?: string;
  serviceType?: string;
  total: number;
  currency: string;
  status?: "paid" | "issued" | "void";
  // v566 — le serveur renvoie `grossAmount` (pas `total`) + les deux
  // instantanés de facturation figés sur la facture.
  grossAmount?: number;
  providerRole?: "sitter" | "walker";
  issuerBilling?: BillingSnapshot;
  customerBilling?: BillingSnapshot;
};

// v566 — informations de facturation (NIF, NIE, CIF, SIRET, TVA, EIN,
// passeport…) : GET/PATCH /users/me/billing-info (synchro 3 profils).
export type BillingIdType =
  | "nif" | "nie" | "cif" | "siret" | "vat" | "ein"
  | "passport" | "company_number" | "other";

export type BillingInfo = {
  type: "individual" | "business";
  legalName: string;
  idType: BillingIdType | "";
  idNumber: string;
  vatNumber: string;
  address: string;
  postalCode: string;
  city: string;
  country: string; // ISO-2
  updatedAt: string | null;
};

export type BillingSnapshot = BillingInfo & { snapshotAt: string | null };

export async function getMyBillingInfo(): Promise<BillingInfo> {
  return request<BillingInfo>("/users/me/billing-info");
}

export async function updateMyBillingInfo(
  patch: Partial<Omit<BillingInfo, "updatedAt">>,
): Promise<BillingInfo> {
  return request<BillingInfo>("/users/me/billing-info", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function getMyInvoices(): Promise<Invoice[]> {
  const raw = await request<{ invoices?: Invoice[] }>("/invoices/my");
  return raw.invoices || [];
}

/**
 * URL absolue pour ouvrir la version HTML imprimable de la facture dans un
 * nouvel onglet. Le token JWT est passé en query string parce que le route
 * backend utilise `requireAuthQueryOrHeader` (les nouvelles fenêtres ne
 * transmettent pas le header `Authorization` automatiquement).
 *
 * L'utilisateur peut ensuite faire Ctrl+P pour imprimer ou enregistrer en PDF.
 */
export function getInvoiceHtmlUrl(invoiceId: string): string | null {
  const token = getStoredToken();
  if (!token) return null;
  return `${BASE}/invoices/${invoiceId}/html?token=${encodeURIComponent(token)}`;
}

// ─── Chat (v23.1 part 146) ──────────────────────────────────────────────────

export type Conversation = {
  id: string;
  ownerId?: string;
  sitterId?: string;
  walkerId?: string;
  lastMessage?: string;
  /** v575 — nature du dernier message (image, video, audio…), 667 : lue par lib/chatSystem667. */
  lastMessageKind?: string | null;
  lastMessageAt?: string;
  unreadCount?: number;
  // Champs souvent populés côté backend pour la liste :
  participantName?: string;
  participantAvatar?: string;
  // v23.1 part 243 round 3 — Daniel : "qd jouvre mon compte que ce soit sur
  // android web ou ios jai les memes messages partout". Le backend renvoie
  // `friendChat=true` + `otherParty` pour les chats friend-to-friend, mais
  // le web ne les modelait pas → friendChats invisibles dans la liste.
  friendChat?: boolean;
  otherParty?: {
    id: string;
    name: string;
    email: string;
    avatar: string;
    role: AuthRole;
  };
  // v565 (contrat §6) — présence réelle calculée par le serveur à la lecture
  // (`isUserOnline`), puis tenue à jour par le socket `presence:update`.
  isOnline?: boolean;
  lastSeenAt?: string | null;
  // v566 — coches devant l'aperçu quand le dernier message est le mien.
  lastMessageMine?: boolean;
  lastMessageStatus?: ChatReceiptStatus | null;
  /** 676 — vue par personne : tous les fils entre moi et cette personne (absent = une ligne par fil, comme avant). */
  pair676?: Pair676;
  /** 676 — le fil du dernier message connu. */
  lastThread676?: string;
};

// v566 — accusés façon WhatsApp : ✓ envoyé, ✓✓ remis, ✓✓ bleu lu.
export type ChatReceiptStatus = "sent" | "delivered" | "read";
/** Socket `message:read` (serveur → expéditeur). */
export type ChatReadEvent = {
  conversationId: string;
  readerId: string;
  readAt: string;
  messageIds: string[];
};
/** Socket `message:delivered` (serveur → expéditeur). */
export type ChatDeliveredEvent = {
  conversationId: string;
  messageId: string;
  messageIds?: string[];
  deliveredAt: string;
};
export function chatReceiptStatus(m: {
  deliveredAt?: string | null;
  readAt?: string | null;
}): ChatReceiptStatus {
  if (m.readAt) return "read";
  if (m.deliveredAt) return "delivered";
  return "sent";
}

// v565 (contrat §5) — instantané du message cité (réponse « comme WhatsApp »).
export type ChatReplyTo = {
  messageId: string;
  body?: string;
  senderRole?: AuthRole | string;
  senderId?: string;
  kind?: "text" | "image" | "video" | "audio" | "phone_share" | "address_share" | string;
};

export type ChatAttachment = {
  type?: string;
  url: string;
  publicId?: string;
  /** v565 — 'image' | 'video' | 'audio' (vocal). */
  resourceType?: string;
  /** v565 — durée d'un vocal en secondes. */
  duration?: number;
};

export type ChatMessage = {
  id: string;
  body: string;
  senderRole: AuthRole;
  senderId: string;
  createdAt: string;
  attachments?: ChatAttachment[];
  // v413 — suivi animal dans le chat web : type 'pawfollow_request' + metadata
  // (status pending/accepted/refused, responderRole, bookingId…).
  // v565 — 'voice' = message vocal (attachments[0] = audio).
  type?: string;
  metadata?: Record<string, unknown>;
  /** v565 — message cité, ou null. */
  replyTo?: ChatReplyTo | null;
  /** v566 — accusés serveur (null = pas encore remis / lu). */
  deliveredAt?: string | null;
  readAt?: string | null;
  /** 676 — le VRAI fil du message (répondre, agir), et « c'est moi » quel que soit mon profil dans ce fil. */
  conversationId?: string;
  mine?: boolean;
};

// v565 (contrat §5) — drapeaux admin du chat. En cas d'erreur réseau on
// considère tout activé (le serveur refuse de toute façon avec 403
// FEATURE_DISABLED si un drapeau est à false).
export type ChatFeatures = { media: boolean; voice: boolean; reply: boolean };
export async function getChatFeatures(): Promise<ChatFeatures> {
  try {
    const raw = await request<Partial<ChatFeatures>>("/app-config/chat-features");
    return {
      media: raw?.media !== false,
      voice: raw?.voice !== false,
      reply: raw?.reply !== false,
    };
  } catch {
    return { media: true, voice: true, reply: true };
  }
}

// v413 — PawFamily : ajouter/retirer un membre depuis le web (réutilise le
// type FamilyMember + getMyFamily existants plus haut).
export async function inviteFamilyByEmail(
  email: string,
): Promise<{ success?: boolean; mode?: string; remainingSlots?: number; error?: string }> {
  return request("/friends/family/invite-by-email", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function removeFamilyMember(userId: string): Promise<{ success?: boolean }> {
  return request(`/friends/family/member/${userId}`, { method: "DELETE" });
}

/** v413 — Demande de suivi en direct depuis une conversation (chat web). */
export async function requestFollowByConversation(
  conversationId: string,
): Promise<{ success?: boolean; chatMessageId?: string }> {
  return request(`/conversations/${conversationId}/follow-request`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** v413 — Répondre à une demande de suivi (carte pawfollow_request). */
export async function respondPawfollowRequest(
  messageId: string,
  action: "accept" | "refuse",
): Promise<{ ok?: boolean }> {
  return request(`/bookings/pawfollow-request/${messageId}/respond`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
}

// 676 — vue « par personne » : TOUJOURS demandée. Interrupteur éteint ou serveur plus ancien : la réponse ne dit pas
// `par: "personne"`, et rien ne change (une ligne = un fil). Contrat : build_676/contrat_conversations.md.
const PAR676 = "?par=personne";

export async function getConversations(): Promise<Conversation[]> {
  const raw = await request<{ conversations?: Conversation[]; myIds?: string[] }>(`/conversations/list${PAR676}`);
  const rows = raw.conversations || [];
  if (!isPerson676(raw)) return rows;
  return rows.map((c) => ({ ...c, pair676: parsePair676(c, (raw.myIds || []).map(String)) || undefined, lastThread676: c.id }));
}

/** Les messages d'une conversation ; `pair` = tous les fils entre ces deux personnes (null : vue par personne absente). */
export async function getConversationView676(conversationId: string): Promise<{ messages: ChatMessage[]; pair: Pair676 | null }> {
  const raw = await request<{ messages?: ChatMessage[] }>(`/conversations/${conversationId}/messages${PAR676}`);
  return { messages: raw.messages || [], pair: isPerson676(raw) ? parsePair676(raw) : null };
}

/** La demande dont parle la conversation, et le fil où écrire. Jamais d'erreur : sans réponse, rien ne change. */
export async function getChatContext676(conversationId: string): Promise<{ context: Context676 | null; pair: Pair676 | null }> {
  try {
    const raw = await request<unknown>(`/conversations/${conversationId}/context0812${PAR676}`);
    return { context: parseContext676(raw), pair: isPerson676(raw) ? parsePair676(raw) : null };
  } catch { return { context: null, pair: null }; }
}

/** « Lu » pour tout l'échange (vue par personne seulement ; sinon la prise `conversation:read`, comme avant). */
export async function readPerson676(conversationId: string): Promise<void> {
  try { await request(`/conversations/${conversationId}/read${PAR676}`, { method: "POST" }); } catch { /* relu à la prochaine ouverture */ }
}

export async function sendMessage(
  conversationId: string,
  body: string,
  // v565 (contrat §5) — réponse à un message : { messageId } seulement, le
  // serveur charge le message cité et stocke l'instantané complet.
  replyTo?: { messageId: string } | null,
): Promise<ChatMessage> {
  const user = getStoredUser();
  if (!user) throw new ApiError("Not logged in", 401);
  const raw = await request<{ message: ChatMessage }>(
    `/conversations/${conversationId}/messages${PAR676}`,
    {
      method: "POST",
      body: JSON.stringify({
        senderRole: user.role,
        senderId: user.id,
        body,
        ...(replyTo?.messageId ? { replyTo: { messageId: replyTo.messageId } } : {}),
      }),
    },
  );
  return raw.message;
}

/** v413 — Envoi d'un message avec photo(s) dans le chat web (max 5). */
export async function sendMessageWithAttachments(
  conversationId: string,
  files: File[],
  body = "",
): Promise<ChatMessage> {
  const user = getStoredUser();
  if (!user) throw new ApiError("Not logged in", 401);
  const fd = new FormData();
  fd.append("senderRole", user.role);
  fd.append("senderId", user.id);
  if (body) fd.append("body", body);
  for (const f of files.slice(0, 5)) fd.append("files", f);
  const raw = await request<{ message?: ChatMessage } & ChatMessage>(
    `/conversations/${conversationId}/messages/attachments${PAR676}`,
    { method: "POST", body: fd },
  );
  return raw.message ?? (raw as ChatMessage);
}

// v23.1 part 248b — Daniel : "le bouton ... il faut quil ouvre un chat
// avec un amis qui choisis". Helper qui hit POST /conversations/friend
// avec { targetUserId, targetUserRole } et retourne la conversation id.
// Le backend (v23.1.200) cree la conv friendChat ou retourne l'existante
// si deja la (idempotent serveur-side). Status 200 si deja existante,
// 201 si nouvelle — on traite les 2 pareil.
export async function startFriendConversation(input: {
  targetUserId: string;
  targetUserRole: AuthRole;
}): Promise<{ conversationId: string; existed: boolean }> {
  const raw = await request<{
    conversation: { id: string };
    existed?: boolean;
  }>(`/conversations/friend`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return {
    conversationId: String(raw?.conversation?.id || ""),
    existed: !!raw?.existed,
  };
}

// 25/09/2026 (PawMap 584, point 8) — « Message » depuis la fiche d'un
// prestataire : un propriétaire ouvre (ou retrouve) la conversation avec ce
// gardien / promeneur. Même route que l'app : POST /conversations/start
// (?sitterId=… ou walkerId dans le corps), message facultatif.
export async function startProviderConversation(type: "sitter" | "walker", id: string): Promise<string> {
  const path = type === "sitter" ? `/conversations/start?sitterId=${encodeURIComponent(id)}` : `/conversations/start`;
  const raw = await request<{ conversation?: { id?: string; _id?: string } }>(path, {
    method: "POST",
    body: JSON.stringify(type === "walker" ? { walkerId: id } : {}),
  });
  return String(raw?.conversation?.id || raw?.conversation?._id || "");
}

// v23.1 part 248 — Daniel : "dans messag il manque le bouton pour effacer
// la conversation". Backend DELETE /conversations/:id existe depuis
// v23.1 part 240 et supporte deja les friendChat (cf. la route conversation
// routes l.449). On l'expose ici en helper. La suppression est hard delete
// (messages + doc Conversation), idempotent : si deja deleted, on
// retourne quand meme success cote UI.
export async function deleteConversation(conversationId: string): Promise<boolean> {
  try {
    // 676 — par personne : tous les fils de l'échange, chez moi seulement. Un fil oublié est redemandé une fois.
    for (let i = 0; i < 2; i++) {
      const r = await request<{ deleted: boolean; failedThreadIds?: string[] } | null>(
        `/conversations/${conversationId}${PAR676}`,
        { method: "DELETE" },
      );
      if (!r?.failedThreadIds?.length) return true;
    }
    throw new ApiError("", 500);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      return true; // deja supprime
    }
    throw e;
  }
}

// ─── Annonces / Posts (v402 — parité app, 100% additif) ─────────────────────

export type PostComment = {
  _id?: string;
  id?: string;
  comment?: string;
  body?: string;
  authorName?: string;
  name?: string;
  createdAt?: string;
};

// Animal enrichi tel que renvoyé par /posts/requests, /posts/my, /posts/by-id.
// Le backend (postController) sérialise nom/race/âge/sexe + traits de caractère
// + photos pour la carte « Caractère des animaux » et la bande animaux.
export type PostPet = {
  id?: string;
  petName?: string;
  avatar?: string;
  category?: string;
  breed?: string;
  bio?: string;
  age?: number | null;
  sex?: string; // 'male' | 'female' | ''
  characterTraits?: string[];
  vaccinationStatus?: string;
  sterilized?: boolean;
  microchipped?: boolean;
  /** 06/12 — serveur 655 : état à trois valeurs, prime sur le booléen. */
  sterilizedState655?: "yes" | "no" | "unknown";
  microchippedState655?: "yes" | "no" | "unknown";
  /** 06/12 — serveur 655 : galerie complète de l’animal. */
  gallery655?: Array<{ url?: string } | string>;
  photos?: Array<{ url?: string; publicId?: string }>;
  /** 06/12 (LEO, fiche de l'animal) — champs de la fiche de l'app, lus s'ils arrivent (pas encore envoyés par le
   *  serveur dans une demande : liste transmise à BOB). Absents = rien d'affiché. */
  weight?: string | number;
  height?: string | number;
  compatibilities?: { withChildren?: string; withDogs?: string; withCats?: string; withNac?: string } | null;
  currentTreatments?: string;
  medicationAllergies?: string;
  foodRestrictions?: string;
  habits?: { tags?: string[]; sleep?: string; housetrained?: string; leashBehaviour?: string; fears?: string; energyLevel?: string; food?: string } | null;
  particularities?: string[];
};

export type RequestPost = {
  id?: string;
  _id?: string;
  /** 2712 — vrai pour une demande créée sur le site qui attend l'ouverture de l'app (lue par son propriétaire). */
  appPending2712?: boolean;
  /** « Tu cherches toujours ? » : question posée, puis demande retirée des listes faute de réponse (lib/postState676). */
  silentAsked2712At?: string | null;
  silentMasked2712At?: string | null;
  hidden?: boolean;
  reservedBy?: unknown;
  body?: string;
  notes?: string;
  serviceTypes?: string[];
  startDate?: string;
  endDate?: string;
  timeSlot?: string;
  houseSittingVenue?: string | null;
  // v436 — lieu de garde : at_owner | at_sitter | both.
  // v587 — + pickup | meeting_point (promenade) et l'adresse du rendez-vous.
  serviceLocation?: string;
  /** 667 — true = lieu vraiment choisi par le propriétaire. Absent ou false : « pas choisi » (lib/care677). */
  placeChosen667?: boolean | null;
  meetingPoint?: string;
  /** 06/12 (serveur, décision BOB) — lieu de rendez-vous masqué pour un promeneur sans réservation payée. */
  meetingPointHidden655?: boolean;
  /** 06/12 — serveur 655 : distance (km) calculée côté serveur, identique des deux côtés. */
  distanceKm655?: number | null;
  animalCount?: number;
  animalTypes?: string[];
  postType?: string;
  status?: string;
  createdAt?: string;
  // v420 — bio owner pour la section « À propos de moi » du détail d'annonce.
  owner?: { id?: string; name?: string; email?: string; avatar?: string; bio?: string };
  ownerId?: string | { _id?: string; id?: string; name?: string };
  isOwnerBoosted?: boolean;
  ownerBoostTier?: string | null;
  likes?: Array<{ userId?: string }>;
  likesCount?: number;
  commentsCount?: number;
  comments?: PostComment[];
  pets?: PostPet[];
  media?: Array<{ url: string; type?: string }>;
  images?: Array<{ url: string }>;
  // 24/09/2026 — LOT B : la PawMap du site dessine les demandes des
  // propriétaires en bulle orange (position FLOUTÉE ~1 km côté client,
  // jamais l'adresse). Le serveur renvoie le bloc tel qu'il a été saisi.
  location?: { city?: string; label?: string; lat?: number; lng?: number } | null;
  budget?: number | null;
  currency?: string;
  /** v587 — devise du budget saisi par le propriétaire ('' sans budget). */
  budgetCurrency?: string;
  /** 661 — vrai quand ce budget est le PRIX FIXÉ par le propriétaire (serveur : utils/ownerPrice661 + sanitize). */
  ownerPriceFixed?: boolean;
  /** 24/10 (620) — exact | approx | tbd ; absent sur une ancienne demande (lire par dateModeOf620). */
  dateMode?: string | null;
  /** 1011 (CONTRAT_1011) — horaires "HH:MM" et « sans voiture » ; absents sur une ancienne demande. */
  timeFrom?: string | null;
  timeTo?: string | null;
  ownerNoCar?: boolean | null;
  /** 639 (CONTRATS §1) — nourriture fournie : true | false ; null ou absent = non précisé (rien à afficher). */
  foodProvided?: boolean | null;
  /** 24/10 (620) — visites par jour (home_visit) : 1 | 2 | null. */
  visitsPerDay?: number | null;
  /** 663 — true = « jour seul » (minuit UTC), false = vraie heure (instant réel), null / absent = inconnu. */
  dayOnly?: boolean | null;
  /** 650 — jours locaux « AAAA-MM-JJ » de la demande ('' = inconnu). */
  startDay?: string | null;
  endDay?: string | null;
  /** 575 — durée de la promenade choisie par le propriétaire (minutes), null si absente. */
  walkDurationMinutes?: number | null;
  /** 667 — nombre facturé, compté par le serveur (règle comprise) ; quantity null = dates à prévoir. */
  billing667?: { quantity: number | null; unit: string; rule?: string } | null;
};

export type CreatePostInput = {
  body: string;
  serviceTypes?: string[];
  startDate?: string;
  endDate?: string;
  houseSittingVenue?: "owners_home" | "sitters_home";
  // v587 (point 8) — lieu du service : at_owner | at_sitter | both | pickup |
  // meeting_point (+ meetingPoint = adresse ou quartier du rendez-vous).
  serviceLocation?: string;
  meetingPoint?: string;
  petId?: string;
  notes?: string;
  location?: { city?: string; lat?: number; lng?: number };
  /** 23/10 (BOB, ordre de Daniel) — code postal : la demande est placée là, pas au centre de la ville. */
  postalCode?: string;
  country?: string;
  animalCount?: number;
  animalTypes?: string[];
  /** v587 (option A de Daniel) — « Mon budget » facultatif (montant > 0). 661 : c'est le « Prix de la prestation ». */
  budget?: number;
  budgetCurrency?: string;
  /** 661 — prix FIXÉ par le propriétaire (envoyé avec un montant > 0 ; JSON et multipart). */
  ownerPriceFixed?: boolean;
  /** 28/09 (NEO) — « Demander à <prénom> » : ce prestataire est prévenu en premier. */
  targetProvider?: { role: "sitter" | "walker"; id: string };
  /** 24/10 (620, LEO) — mode de dates : exact | approx | tbd (absent = comportement d'avant). */
  dateMode?: "exact" | "approx" | "tbd";
  /** 24/10 (620) — visites par jour (home_visit seulement) : 1 | 2. */
  visitsPerDay?: number;
  /** 1011 (LEO, CONTRAT_1011) — horaires "HH:MM" (facultatifs) et « je n'ai pas de voiture ». */
  timeFrom?: string;
  timeTo?: string;
  ownerNoCar?: boolean;
  /** 639 (CONTRATS §1) — « Je fournis la nourriture » : envoyé seulement si le propriétaire a touché l'interrupteur. */
  foodProvided?: boolean;
  /** 663 (règle des dates, lib/slot663.ts) — demande AVEC heure : startDate / endDate = vrais instants et
   *  `dayOnly: false` ; demande « jour seul » : minuit UTC + `dayOnly: true`. Toujours avec les jours LOCAUX choisis. */
  dayOnly?: boolean;
  startDay?: string;
  endDay?: string;
  /** 663 — durée de la promenade en minutes (multiple de 15, de 15 à 300), choisie dans le bloc « Durée ». */
  walkDurationMinutes?: number;
};

// Canonical service keys (match the app + backend filtering: dog_walking is
// walker-exclusive, sitters see house_sitting / day_care).
// 24/10 (620) — `home_visit` existe aussi dès que GET /app-config/services le
// renvoie (lib/services620.ts) ; cette liste reste celle de l'ancien serveur.
export const POST_SERVICE_TYPES = ["house_sitting", "day_care", "dog_walking"] as const;

function postId(p: RequestPost): string {
  return String(p.id || p._id || "");
}
export { postId };

export async function createPost(input: CreatePostInput): Promise<RequestPost> {
  return (await createPostWithMeta(input)).post;
}

// 1617 (LEO, 16/10) — la réponse 201 porte aussi `notified` (nombre RÉEL de
// gardiens/promeneurs prévenus, registre 612) et `alertRadiusKm` (rayon réel,
// jamais « 100 » en dur côté site). Même appel que createPost.
// 2712 (ordre de Daniel « app obligatoire ») — `appRequired` : la demande est ENREGISTRÉE mais hors ligne ; elle passe
// en ligne à l'ouverture de l'app avec ce compte (aucun gardien prévenu avant).
export type CreatedPostMeta = { post: RequestPost; notified: number | null; alertRadiusKm: number | null; appRequired: boolean };
function postMeta(raw: { post?: RequestPost; notified?: unknown; alertRadiusKm?: unknown; appRequired?: unknown } & RequestPost): CreatedPostMeta {
  const n = Number(raw.notified);
  const km = Number(raw.alertRadiusKm);
  return {
    post: (raw.post as RequestPost) || (raw as RequestPost),
    notified: Number.isFinite(n) ? n : null,
    alertRadiusKm: Number.isFinite(km) && km > 0 ? km : null,
    appRequired: raw.appRequired === true,
  };
}
export async function createPostWithMeta(input: CreatePostInput): Promise<CreatedPostMeta> {
  const raw = await request<{ post?: RequestPost; notified?: unknown; alertRadiusKm?: unknown; appRequired?: unknown } & RequestPost>("/posts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return postMeta(raw);
}

// v402 — annonce AVEC photos. Le backend /posts/with-media accepte
// postType='request' (additif) → l'annonce porte ses images + apparaît dans le
// feed des demandes (et dans l'app). Champ multipart 'photos'.
export async function createPostWithMedia(input: CreatePostInput, files: File[]): Promise<RequestPost> {
  return (await createPostWithMediaMeta(input, files)).post;
}
export async function createPostWithMediaMeta(input: CreatePostInput, files: File[]): Promise<CreatedPostMeta> {
  const fd = new FormData();
  fd.append("body", input.body);
  fd.append("postType", "request");
  (input.serviceTypes || []).forEach((s) => fd.append("serviceTypes", s));
  if (input.houseSittingVenue) fd.append("houseSittingVenue", input.houseSittingVenue);
  if (input.serviceLocation) fd.append("serviceLocation", input.serviceLocation);
  if (input.meetingPoint) fd.append("meetingPoint", input.meetingPoint);
  if (input.budget && input.budget > 0) fd.append("budget", String(input.budget));
  if (input.budget && input.budget > 0 && input.budgetCurrency) fd.append("budgetCurrency", input.budgetCurrency);
  if (input.budget && input.budget > 0 && input.ownerPriceFixed === true) fd.append("ownerPriceFixed", "true"); // 661 — prix fixé
  if (input.startDate) fd.append("startDate", input.startDate);
  if (input.endDate) fd.append("endDate", input.endDate);
  if (input.dateMode) fd.append("dateMode", input.dateMode); // 620 — dates à prévoir
  // 663 — même règle des dates qu'en JSON : « jour seul » ou vraie heure, jours locaux, durée de la promenade.
  if (typeof input.dayOnly === "boolean" && (input.startDate || input.endDate)) fd.append("dayOnly", input.dayOnly ? "true" : "false");
  if (input.startDay) fd.append("startDay", input.startDay);
  if (input.endDay) fd.append("endDay", input.endDay);
  if (input.walkDurationMinutes) fd.append("walkDurationMinutes", String(input.walkDurationMinutes));
  if (input.visitsPerDay) fd.append("visitsPerDay", String(input.visitsPerDay)); // 620 — visites par jour
  if (input.timeFrom) fd.append("timeFrom", input.timeFrom); // 1011 — horaires
  if (input.timeTo) fd.append("timeTo", input.timeTo);
  if (input.ownerNoCar) fd.append("ownerNoCar", "true"); // 1011 — sans voiture
  if (typeof input.foodProvided === "boolean") fd.append("foodProvided", String(input.foodProvided)); // 639 — nourriture
  if (input.notes) fd.append("notes", input.notes);
  if (input.postalCode) fd.append("postalCode", input.postalCode); // 23/10 (BOB) — position au code postal
  if (input.animalCount) fd.append("animalCount", String(input.animalCount));
  (input.animalTypes || []).forEach((tp) => fd.append("animalTypes", tp));
  // 22/09/2026 — la ville manquait ici aussi : une annonce avec photos publiée
  // depuis le site ne prévenait aucun gardien (le serveur cible par ville).
  if (input.location?.city) fd.append("location", JSON.stringify(input.location));
  if (input.targetProvider) fd.append("targetProvider", JSON.stringify(input.targetProvider));
  files.forEach((f) => fd.append("photos", f));
  const raw = await request<{ post?: RequestPost; notified?: unknown; alertRadiusKm?: unknown; appRequired?: unknown } & RequestPost>("/posts/with-media", {
    method: "POST",
    body: fd,
  });
  return postMeta(raw);
}

// 1617 (LEO, 16/10, §B.5) — « N propriétaires cherchent un gardien à Paris cette
// semaine » : lecture publique, propriétaires réels seulement, positions floutées
// par le serveur (~1 km), jamais de nom. count = 0 → le site n'affiche rien.
export type PublicRequestBubble = { lat: number; lng: number; service: "sitting" | "walk"; days: number | null; animalTypes?: string[]; animalCount?: number | null };
export type PublicRequestStats = { city: string; count: number; bubbles: PublicRequestBubble[] };
export async function getPublicRequestStats(opts: { city?: string; lat?: number; lng?: number; radiusKm?: number }): Promise<PublicRequestStats> {
  const qs = new URLSearchParams();
  if (opts.city) qs.set("city", opts.city);
  if (typeof opts.lat === "number" && typeof opts.lng === "number") { qs.set("lat", String(opts.lat)); qs.set("lng", String(opts.lng)); }
  if (opts.radiusKm) qs.set("radius", String(opts.radiusKm));
  try {
    const raw = await request<Partial<PublicRequestStats>>(`/posts/requests/public-stats?${qs.toString()}`);
    const bubbles = Array.isArray(raw.bubbles)
      ? raw.bubbles.filter((b) => Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng)))
        .map((b) => ({ lat: Number(b.lat), lng: Number(b.lng), service: b.service === "walk" ? "walk" as const : "sitting" as const, days: Number.isFinite(Number(b.days)) ? Number(b.days) : null,
          // 06/12 (LEO) — espèces seulement (jamais une photo ni un nom en public), si le serveur les envoie.
          animalTypes: Array.isArray(b.animalTypes) ? b.animalTypes.map(String).slice(0, 6) : undefined,
          animalCount: Number.isFinite(Number(b.animalCount)) && Number(b.animalCount) > 0 ? Number(b.animalCount) : null }))
      : [];
    const count = Number(raw.count);
    return { city: String(raw.city || opts.city || ""), count: Number.isFinite(count) ? count : 0, bubbles };
  } catch {
    return { city: opts.city || "", count: 0, bubbles: [] };
  }
}

export async function getRequestPosts(): Promise<RequestPost[]> {
  const raw = await request<{ posts?: RequestPost[] }>("/posts/requests");
  return raw.posts || [];
}

/** 672 (LEO, 21/12) — distance des demandes et des alertes, réglée par la personne. Même route que l'app (gardien :
 *  PUT /sitters/me/profile ; promeneur : PATCH /walkers/me) : c'est elle qui note le choix (coverageRadiusSetAt). */
export async function setMyCoverageRadius672(role: "sitter" | "walker", km: number): Promise<void> {
  const body = JSON.stringify({ coverageRadiusKm: Math.round(km) });
  if (role === "walker") await request("/walkers/me", { method: "PATCH", body });
  else await request("/sitters/me/profile", { method: "PUT", body });
}

/** 672 (LEO, 21/12) — la même liste + la distance choisie dans le profil (`feedRadiusKm`, absente sans choix). */
export async function getRequestPostsFeed672(): Promise<{ posts: RequestPost[]; feedRadiusKm: number | null }> {
  const raw = await request<{ posts?: RequestPost[]; feedRadiusKm?: number }>("/posts/requests");
  const km = Number(raw.feedRadiusKm);
  return { posts: raw.posts || [], feedRadiusKm: raw.feedRadiusKm != null && Number.isFinite(km) && km > 0 ? km : null };
}

export async function getMyPosts(): Promise<RequestPost[]> {
  const raw = await request<{ posts?: RequestPost[] }>("/posts/my");
  return raw.posts || [];
}

export async function getPostById(id: string): Promise<RequestPost | null> {
  const raw = await request<{ post?: RequestPost } & RequestPost>(`/posts/by-id/${id}`);
  return (raw.post as RequestPost) || (raw as RequestPost) || null;
}

export async function deletePost(id: string): Promise<boolean> {
  try {
    await request(`/posts/${id}`, { method: "DELETE" });
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return true;
    throw e;
  }
}

export async function toggleLikePost(id: string): Promise<void> {
  await request(`/posts/${id}/like`, { method: "POST" });
}

export async function addPostComment(id: string, comment: string): Promise<void> {
  await request(`/posts/${id}/comments`, {
    method: "POST",
    body: JSON.stringify({ comment }),
  });
}

// Démarrer une conversation avec un owner depuis une annonce (sitter/walker).
// Le backend applique la même règle d'accès que l'app : si pas de booking payé
// ni Premium/Chat add-on → 402 CHAT_ACCESS_REQUIRED (le composant montre alors
// l'upsell). Retourne l'id de conversation en cas de succès.
export async function contactOwnerAboutPost(
  ownerId: string,
  message: string,
): Promise<{ conversationId: string }> {
  const role = getStoredUser()?.role;
  const path = role === "walker" ? "start-by-walker" : "start-by-sitter";
  const raw = await request<{ conversation?: { id?: string; _id?: string } }>(
    `/conversations/${path}?ownerId=${encodeURIComponent(ownerId)}`,
    { method: "POST", body: JSON.stringify({ message }) },
  );
  return {
    conversationId: String(raw?.conversation?.id || raw?.conversation?._id || ""),
  };
}

// ─── PawMap : POI (v23.1 part 146) ──────────────────────────────────────────

export type PoiCategory =
  | "vet"
  | "shop"
  | "groomer"
  | "park"
  | "beach"
  | "water"
  | "trainer"
  | "hotel"
  | "restaurant"
  | "other";

export const POI_CATEGORY_LABELS: Record<PoiCategory, { label: string; emoji: string }> = {
  vet: { label: "Vétérinaires", emoji: "🏥" },
  shop: { label: "Animaleries", emoji: "🛍️" },
  groomer: { label: "Toiletteurs", emoji: "✂️" },
  park: { label: "Parcs canins", emoji: "🌳" },
  beach: { label: "Plages", emoji: "🏖️" },
  water: { label: "Points d'eau", emoji: "💧" },
  trainer: { label: "Éducateurs", emoji: "🦮" },
  hotel: { label: "Hôtels pet-friendly", emoji: "🏨" },
  restaurant: { label: "Restos pet-friendly", emoji: "🍽️" },
  other: { label: "Autre", emoji: "📍" },
};

export type Poi = {
  _id: string;
  title: string;
  description?: string;
  category: PoiCategory;
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
    city?: string;
    country?: string;
  };
  address?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  source?: "seed" | "user" | "admin";
  status?: "pending" | "active" | "rejected" | "inactive";
  rating?: number;
  reviewsCount?: number;
  photosCount?: number;
  createdAt?: string;
};

export async function getPoiCategories(): Promise<string[]> {
  const raw = await request<{ categories?: string[] }>("/map-pois/categories");
  return raw.categories || [];
}

export async function getNearbyPois(opts: {
  lat: number;
  lng: number;
  maxDistance?: number;
  category?: PoiCategory;
}): Promise<Poi[]> {
  const qs = new URLSearchParams({
    lat: String(opts.lat),
    lng: String(opts.lng),
  });
  if (opts.maxDistance) qs.set("maxDistance", String(opts.maxDistance));
  if (opts.category) qs.set("category", opts.category);
  const raw = await request<{ pois?: Poi[] }>(`/map-pois/nearby?${qs.toString()}`);
  return raw.pois || [];
}

export async function getMyPois(): Promise<Poi[]> {
  const raw = await request<{ pois?: Poi[] }>("/map-pois/mine");
  return raw.pois || [];
}

export async function createPoi(input: {
  title: string;
  category: PoiCategory;
  lat: number;
  lng: number;
  description?: string;
  address?: string;
  city?: string;
  country?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
}): Promise<Poi> {
  const raw = await request<{ poi: Poi }>("/map-pois", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return raw.poi;
}

export async function deletePoi(id: string): Promise<void> {
  await request(`/map-pois/${id}`, { method: "DELETE" });
}

// ─── PawMap : Map Reports (signalements, Premium-gated) ─────────────────────

export type MapReportType =
  | "lost_pet"
  | "aggressive_dog"
  | "water_active"
  | "found_pet"
  | "dead_animal"
  | "trap"
  | "poison"
  | "stray_pet"
  | "construction"
  | "food"
  | "trash"
  // v414 — nouveaux types de signalements.
  | "vet_open"
  | "leash_required"
  | "heat_hot_ground"
  | "tick_zone"
  // 610 (04/10, règle B) — le reste du catalogue du serveur (MapReport.js),
  // pour que le site puisse les créer et les nommer : dangers gratuits pour
  // tous, confort 1 par semaine sans abonnement.
  | "poop"
  | "pee"
  | "water_broken"
  | "hazard"
  | "other"
  | "busy_traffic"
  | "fire_smoke"
  | "flood"
  | "fallen_tree"
  | "chemical"
  | "wildlife"
  | "no_dogs_zone";

export type MapReport = {
  _id: string;
  type: MapReportType;
  note?: string;
  photoUrl?: string;
  location: { coordinates: [number, number]; city?: string };
  confirmationsCount?: number;
  flagsCount?: number;
  createdAt: string;
  expiresAt: string;
};

export async function getNearbyReports(opts: {
  lat: number;
  lng: number;
  maxDistance?: number;
  type?: MapReportType;
}): Promise<{ reports: MapReport[]; isPremium: boolean; freeTypes: string[] }> {
  const qs = new URLSearchParams({
    lat: String(opts.lat),
    lng: String(opts.lng),
  });
  if (opts.maxDistance) qs.set("maxDistance", String(opts.maxDistance));
  if (opts.type) qs.set("type", opts.type);
  const raw = await request<{
    reports?: MapReport[];
    isPremium?: boolean;
    freeTypes?: string[];
  }>(`/map-reports/nearby?${qs.toString()}`);
  return {
    reports: raw.reports || [],
    isPremium: raw.isPremium || false,
    freeTypes: raw.freeTypes || [],
  };
}

// v497 — Daniel : « rajoute les 4 boutons PawMap sur le web ». Création d'un
// SIGNALEMENT depuis le web (POST /map-reports). Position = centre de la carte.
// 610 (règle B) : danger = gratuit et illimité ; confort = 1 par semaine sans
// abonnement (le serveur répond 402 ou 429 au-delà). 611 : animal trouvé =
// gratuit et illimité ; animal perdu = gratuit, 1 alerte active à la fois sans
// abonnement (409 LOST_PET_ACTIVE). La page /map traduit ces réponses.
export async function createMapReport(opts: {
  type: MapReportType;
  lat: number;
  lng: number;
  note?: string;
  city?: string;
}): Promise<void> {
  await request("/map-reports", {
    method: "POST",
    body: JSON.stringify({
      type: opts.type,
      lat: opts.lat,
      lng: opts.lng,
      note: opts.note || "",
      city: opts.city || "",
    }),
  });
}

// 610 — compteur « 1 par semaine » des signalements de confort (serveur de ZOE).
export type ComfortQuota = { unlimited: boolean; limit: number | null; used: number | null; remaining: number | null; nextAvailableAt: string | null };
export async function getComfortQuota(): Promise<ComfortQuota | null> {
  return (await getReportQuota()).comfort;
}

// 611 (ZOE, 04/10) — animal perdu GRATUIT pour tous : 1 alerte ACTIVE à la
// fois sans abonnement (bloc `lostPet` de GET /map-reports/quota), plusieurs
// avec. Animal trouvé : gratuit et illimité (aucun compteur).
export type LostPetQuota = {
  unlimited: boolean;
  limit: number | null;
  active: number | null;
  remaining: number | null;
  activeReportId: string | null;
  activeExpiresAt: string | null;
};
export async function getReportQuota(): Promise<{ comfort: ComfortQuota | null; lostPet: LostPetQuota | null }> {
  try {
    const raw = await request<{ comfort?: ComfortQuota; lostPet?: LostPetQuota }>("/map-reports/quota");
    return { comfort: raw.comfort ?? null, lostPet: raw.lostPet ?? null };
  } catch {
    return { comfort: null, lostPet: null };
  }
}

// 611 — réponse 409 de POST /map-reports quand une alerte « animal perdu »
// est déjà en cours sans abonnement.
export type LostPetActiveError = {
  code: "LOST_PET_ACTIVE";
  activeReportId?: string | null;
  activeExpiresAt?: string | null;
  limit?: number | null;
};
export function asLostPetActive(e: unknown): LostPetActiveError | null {
  if (!(e instanceof ApiError) || e.status !== 409) return null;
  const d = e.details as { code?: string } | undefined;
  return d && d.code === "LOST_PET_ACTIVE" ? (d as LostPetActiveError) : null;
}

// 611 — confirmer un signalement (POST /map-reports/:id/confirm) : gratuit
// pour tous, quel que soit le type ; prolonge de 12 h. Renvoie le nombre de
// confirmations.
export async function confirmMapReport(id: string): Promise<number | null> {
  const r = await request<{ confirmationsCount?: number }>(`/map-reports/${encodeURIComponent(id)}/confirm`, { method: "POST" });
  return typeof r?.confirmationsCount === "number" ? r.confirmationsCount : null;
}

// 611 — clôturer une alerte = DELETE /map-reports/:id (depuis n'importe lequel
// de ses 3 profils, contrôlé par le serveur).
export async function deleteMapReport(id: string): Promise<void> {
  await request(`/map-reports/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ─── Carte unique /map : PawSpots communautaires + itinéraire + benefits ────
// Daniel : "sur le site web, UNE SEULE carte". La page /map fusionne la
// couche amis/famille en direct (ex /friends/live), les spots communautaires
// PawSpot et l'itinéraire piéton (inclus PawFollow / PawFamily).

export type PawSpotType =
  | "path_walk"
  | "chill"
  | "playground"
  | "swimming"
  | "food_cafe"
  | "other";

export type PawSpot = {
  id: string;
  type: PawSpotType;
  name: string;
  description?: string;
  photoUrl?: string;
  lat: number;
  lng: number;
  city?: string;
  creatorName?: string;
  likesCount: number;
  validationsCount: number;
  visitsCount: number;
  commentsCount: number;
  communityValidated: boolean;
  isGolden: boolean;
  featured: boolean;
  quality: number;
};

export async function getNearbyPawSpots(opts: {
  lat: number;
  lng: number;
  radius?: number;
}): Promise<PawSpot[]> {
  const qs = new URLSearchParams({
    lat: String(opts.lat),
    lng: String(opts.lng),
  });
  if (opts.radius) qs.set("radius", String(opts.radius));
  const raw = await request<{ spots?: PawSpot[] }>(
    `/pawspots/nearby?${qs.toString()}`,
  );
  // Défensif : on écarte les spots sans coordonnées exploitables.
  return (raw.spots || []).filter(
    (s) => typeof s.lat === "number" && typeof s.lng === "number",
  );
}

// v497 — Daniel : « les notifs/emails manquent le pack langue sur le web ».
// Le site ne poussait JAMAIS la langue choisie au backend (seule l'app le
// faisait) → notifications + emails partaient dans la dernière langue connue.
// On synchronise la langue UI du site (PATCH /users/me/app-locale) → notifs +
// emails suivent désormais la langue du site. Best-effort, silencieux.
export async function syncAppLocale(locale: string): Promise<void> {
  await request("/users/me/app-locale", {
    method: "PATCH",
    body: JSON.stringify({ locale }),
  });
}

// v497 — Daniel : « je vois les utilisateurs en rose sur le web ? ». Membres
// PawMap proches (TOUS rôles, abonnés actifs) — même endpoint que l'app.
/** 620 — prix par service d'un prestataire (clé = service). */
export type ServicePrices620 = Record<string, { amount?: number; unit?: string; durationMinutes?: number } | null | undefined>;

export type NearbyMember = {
  id: string;
  role: string;
  name: string;
  avatar: string;
  location: { coordinates: [number, number] };
  isPremium: boolean;
  isPawSpot: boolean;
  isOnline: boolean;
  /** v556 — halos par abonnement : Premium seul / PawFollow / PawSpot. */
  isPremiumOnly?: boolean;
  hasPawFollow?: boolean;
  hasPawSpot?: boolean;
  /** v548 — couche MONDE : position arrondie, pas de statut en ligne. */
  approx?: boolean;
  /** v550 — rayon d'imprécision réel (km) renvoyé par le backend. */
  approxKm?: number;
  /** v551 — fiche membre « vendeuse » : note, avis et tarif d'entrée. */
  rating?: number;
  reviewsCount?: number;
  priceFrom?: number;
  /** 06/12 (serveur 655) — « dès » frais compris pour le propriétaire, égal au centime au prix payé (0 = sans tarif). */
  ownerPriceFrom655?: number;
  currency?: string;
  /** 30/09 (605) — tarif semaine / mois quand `priceFrom` = 0 (serveur a3d3a01a). */
  priceAlt?: { amount: number; unit: "week" | "month" } | null;
  /** 24/10 (620) — unité de `priceFrom` selon le service : day | night | visit | walk | hour (absent = jour implicite). */
  priceUnit?: string | null;
  /** 24/10 (620) — prix PAR SERVICE (serveur prices620.pricesFor) : { house_sitting: { amount, unit }, home_visit: {…}, … }. */
  prices?: ServicePrices620 | null;
  /** 24/09/2026 — légende : PawBoost (lueur turquoise) et « Identité vérifiée ». */
  isBoosted?: boolean;
  identityVerified?: boolean;
  /** 639 (contrat §5) — « disponible aujourd'hui » (déclaré par le prestataire ET vu récemment), calculé par le
   *  serveur. Le point vert de la carte n'est dessiné que si ce champ vaut exactement `true`. */
  availableDot?: boolean;
  /** v585 (serveur) — une PERSONNE = UN point : tous ses profils. Couche
   *  monde : note/prix par rôle ; couche proches : {id, role} seulement.
   *  Absents sur un ancien serveur (lib/memberPersons.ts gère le repli). */
  roles?: { id: string; role: string; rating?: number; reviewsCount?: number; priceFrom?: number; ownerPriceFrom655?: number; isTopSitter?: boolean; isTopWalker?: boolean; presentationVideo655?: unknown; currency?: string; isPremium?: boolean; priceAlt?: { amount: number; unit: "week" | "month" } | null; priceUnit?: string | null; prices?: ServicePrices620 | null }[];
  personIds?: string[];
  /** v585 — l'un de ses profils est ami de l'un des miens (à lire en priorité). */
  isFriend?: boolean;
  /** v585 — 'live' | 'home' | 'city' | 'last' (d'où vient la position). */
  positionSource?: string;
  /** 611 — rang de la personne (Découvreur → Légende), absent sur un ancien serveur. Lire par parseRank611. */
  rank?: unknown;
  /** 19/10 (618 §B) — pins { podium, firstPackLeader } ; lire par parsePins1910 (absent = rien). */
  pins?: unknown;
};

// 05/12 (audit #12, accord de BOB) — un propriétaire (ou un visiteur sans compte) voit TOUJOURS le prix frais compris,
// le même partout (profil, carte, ville, recherche). Appliqué une seule fois, à l'entrée des données des cartes.
// Un gardien / promeneur connecté voit les tarifs bruts (c'est son métier). Affichage seulement : rien n'est renvoyé au serveur.
export function viewerSeesFees0512(): boolean {
  try {
    const active = typeof window !== "undefined" ? window.localStorage.getItem("hopetsit_role") : null;
    const r = active || getStoredUser()?.role || "";
    return r !== "sitter" && r !== "walker";
  } catch { return true; }
}
type FeeAlt0512 = { amount: number; unit: "week" | "month" } | null | undefined;
const fee0512 = (v: unknown, top: boolean) => (typeof v === "number" && v > 0 ? ownerPays0512(v, top) : v);
const feeAlt0512 = (a: FeeAlt0512, top: boolean): FeeAlt0512 => (a && typeof a.amount === "number" && a.amount > 0 ? { ...a, amount: ownerPays0512(a.amount, top) } : a);
const feePrices0512 = (p: ServicePrices620 | null | undefined, top: boolean): ServicePrices620 | null | undefined => {
  if (!p || typeof p !== "object") return p;
  const out: ServicePrices620 = {};
  for (const [k, v] of Object.entries(p)) out[k] = v && typeof v.amount === "number" && v.amount > 0 ? { ...v, amount: ownerPays0512(v.amount, top) } : v;
  return out;
};
const isTop0512 = (x: unknown) => { const o = (x || {}) as { isTopSitter?: unknown; isTopWalker?: unknown; isTop?: unknown }; return o.isTopSitter === true || o.isTopWalker === true || o.isTop === true; };
/** 06/12 — le serveur donne le « dès » frais compris au centime (ownerPriceFrom655) : il prime sur notre calcul, à condition
 *  de porter sur le même tarif de base (base > 0 et valeur > 0). Absent / 0 → null (on calcule comme avant). */
export const owner655 = (base: unknown, server: unknown): number | null =>
  typeof base === "number" && base > 0 && typeof server === "number" && Number.isFinite(server) && server > 0 ? Math.round(server * 100) / 100 : null;
export function withFeesMember0512(m: NearbyMember, on = viewerSeesFees0512()): NearbyMember {
  if (!on) return m;
  const top = isTop0512(m);
  return {
    ...m,
    priceFrom: (owner655(m.priceFrom, m.ownerPriceFrom655) ?? fee0512(m.priceFrom, top)) as number | undefined,
    priceAlt: feeAlt0512(m.priceAlt, top) ?? m.priceAlt,
    prices: feePrices0512(m.prices, top),
    roles: Array.isArray(m.roles) ? m.roles.map((r) => { const rt = top || isTop0512(r); return { ...r, priceFrom: (owner655(r.priceFrom, r.ownerPriceFrom655) ?? fee0512(r.priceFrom, rt)) as number | undefined, priceAlt: feeAlt0512(r.priceAlt, rt) ?? r.priceAlt, prices: feePrices0512(r.prices, rt) }; }) : m.roles,
  };
}
export function withFeesProvider0512(p: PublicProvider, raw: unknown, on = viewerSeesFees0512()): PublicProvider {
  if (!on) return p;
  const top = isTop0512(raw);
  // 06/12 — `ownerPriceFrom655` porte sur le `priceFrom` du serveur : seulement quand c'est lui qu'on affiche.
  const r = (raw || {}) as { priceFrom?: unknown; ownerPriceFrom655?: unknown };
  const sv = owner655(r.priceFrom === p.priceFrom ? p.priceFrom : null, r.ownerPriceFrom655);
  return { ...p, priceFrom: (sv ?? fee0512(p.priceFrom, top)) as number | null, priceAlt: (feeAlt0512(p.priceAlt, top) ?? null) as PublicProvider["priceAlt"] };
}

// v548 — Daniel : « quand on dézoome, voir TOUS les utilisateurs sur la carte
// mondiale ». Tous les membres géolocalisés (position approximative), pour
// tout membre connecté ; cache serveur 5 min.
export async function getWorldMembers(): Promise<NearbyMember[]> {
  const raw = await request<{ members?: NearbyMember[]; approxKm?: number }>(
    `/friends/members/world`,
  );
  return (raw.members || [])
    .filter(
      (m) =>
        Array.isArray(m.location?.coordinates) &&
        m.location.coordinates.length >= 2,
    )
    // v550 — le rayon d'imprécision vient du serveur (il dépend de la grille
    // de floutage) : ne jamais le réécrire en dur côté affichage.
    .map((m) => withFeesMember0512({ ...m, approxKm: m.approxKm ?? raw.approxKm ?? 1 }));
}
export async function getNearbyMembers(opts: {
  lat: number;
  lng: number;
  radiusInMeters?: number;
}): Promise<NearbyMember[]> {
  const qs = new URLSearchParams({
    lat: String(opts.lat),
    lng: String(opts.lng),
  });
  if (opts.radiusInMeters)
    qs.set("radiusInMeters", String(opts.radiusInMeters));
  const raw = await request<{ members?: NearbyMember[] }>(
    `/friends/members/nearby?${qs.toString()}`,
  );
  const fees = viewerSeesFees0512();
  return (raw.members || []).filter(
    (m) =>
      Array.isArray(m.location?.coordinates) &&
      m.location.coordinates.length >= 2,
  ).map((m) => withFeesMember0512(m, fees));
}

// 616 (15/10) — présence des membres AFFICHÉS, relue toutes les 30 s par la
// carte (comme l'app) : `presence:update` ne part qu'aux amis et aux
// correspondants ; pour les autres, sans cette lecture, tout le monde restait
// « hors ligne » (point orange pour tous). ≤ 300 ids par appel.
export async function getMembersPresence(ids: string[]): Promise<Record<string, boolean>> {
  const uniq = [...new Set(ids.filter(Boolean))].slice(0, 300);
  if (uniq.length === 0) return {};
  const raw = await request<{ online?: Record<string, boolean> }>(
    `/friends/members/presence?ids=${encodeURIComponent(uniq.join(","))}`,
  );
  return raw.online || {};
}

// 24/09/2026 — LOT B : LA CARTE SANS COMPTE (/pawmap, accueil).
// `GET /sitters/nearby` et `GET /walkers/nearby` sont publiques (optionalAuth).
// ⚠️ Elles renvoient la position telle quelle : on la FLOUTE ICI, dans la
// couche API, avec le port exact de l'algorithme serveur (~1 km), pour
// qu'aucun composant du site ne manipule jamais une coordonnée exacte.
// Aucune date de naissance, aucun e-mail, aucun téléphone dans ce type.
export type PublicProvider = {
  id: string;
  role: "sitter" | "walker";
  name: string;
  avatar: string;
  /** Position FLOUTÉE (~1 km). */
  lat: number;
  lng: number;
  approxKm: number;
  city: string;
  rating: number;
  reviewsCount: number;
  priceFrom: number | null;
  /** 30/09 (605) — gardien sans tarif jour / heure : semaine, sinon mois. */
  priceAlt: { amount: number; unit: "week" | "month" } | null;
  /** 24/10 (620) — unité de `priceFrom` (day | visit | walk…), telle que le serveur l'envoie ; null = jour implicite. */
  priceUnit: string | null;
  currency: string;
  identityVerified: boolean;
  /** PawBoost (profil ou carte) → lueur turquoise. */
  boosted: boolean;
  availableToday: boolean;
  /** 639 (contrat §5) — point vert « disponible aujourd'hui » de la carte : vrai UNIQUEMENT si le serveur a
   *  renvoyé `availableDot: true`. Champ absent (ancien serveur, route sans le drapeau) = false = pas de point. */
  availableDot: boolean;
  /** 06/12 — présentation vidéo publique (seulement si le serveur l'envoie : /sitters/nearby aujourd'hui). */
  video: PresentationVideo655 | null;
};

type RawProvider = {
  _id?: string;
  id?: string;
  name?: string;
  firstName?: string;
  avatar?: { url?: string } | string | null;
  location?: { coordinates?: number[] | null; city?: string } | null;
  rating?: number;
  averageRating?: number;
  reviewsCount?: number;
  hourlyRate?: number;
  dailyRate?: number;
  weeklyRate?: number;
  monthlyRate?: number;
  walkRates?: { basePrice?: number; enabled?: boolean; currency?: string }[];
  currency?: string;
  identityVerified?: boolean;
  isBoosted?: boolean;
  isMapBoosted?: boolean;
  availableDates?: string[];
  /** 639 — drapeau serveur (mapVisibility.pinFlags) ; absent sur un ancien serveur. */
  availableDot?: boolean;
  /** 24/10 (620) — le serveur renvoie priceFrom + priceUnit selon le service demandé. */
  priceFrom?: number | null;
  priceUnit?: string | null;
  visitRate?: number;
  /** 06/12 (serveur 655) — « dès » frais compris, badge Top, présentation vidéo. */
  ownerPriceFrom655?: number;
  isTopSitter?: boolean;
  isTopWalker?: boolean;
  presentationVideo655?: unknown;
};

function normalizeProvider(r: RawProvider, role: "sitter" | "walker"): PublicProvider | null {
  const id = String(r.id || r._id || "");
  const c = r.location?.coordinates;
  if (!id || !Array.isArray(c) || c.length < 2) return null;
  // Les routes publiques ne retirent pas les comptes de test (« Test Sitter »,
  // vu le 24/09) : garde-fou côté site en attendant le filtre serveur.
  if (/\btest\b/i.test(String(r.name || ""))) return null;
  const lng = Number(c[0]);
  const lat = Number(c[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  const [blat, blng] = blurLatLng(lat, lng, id);
  const rates = (r.walkRates || []).filter((w) => w.enabled !== false && (w.basePrice || 0) > 0).map((w) => Number(w.basePrice));
  // 620 — serveur nouveau : `priceFrom` + `priceUnit` selon le service demandé
  // (« 12 €/visite ») ; ancien serveur : calcul d'avant (jour, sinon heure).
  const serverFrom = Number(r.priceFrom);
  const priceFrom =
    Number.isFinite(serverFrom) && serverFrom > 0
      ? serverFrom
      : role === "walker"
        ? rates.length ? Math.min(...rates) : null
        : (r.dailyRate || 0) > 0 ? Number(r.dailyRate) : (r.hourlyRate || 0) > 0 ? Number(r.hourlyRate) : null;
  const priceUnit = Number.isFinite(serverFrom) && serverFrom > 0 && r.priceUnit ? String(r.priceUnit) : null;
  const today = new Date().toISOString().slice(0, 10);
  const avatar = typeof r.avatar === "string" ? r.avatar : r.avatar?.url || "";
  return {
    id,
    role,
    name: (r.name || r.firstName || "").split(" ")[0] || "",
    avatar,
    lat: blat,
    lng: blng,
    approxKm: 1,
    city: r.location?.city || "",
    rating: Number(r.averageRating || r.rating || 0),
    reviewsCount: Number(r.reviewsCount || 0),
    priceFrom,
    priceAlt: role === "sitter" && priceFrom == null ? priceAltFromRates(r) : null,
    priceUnit,
    currency: pickCurrency667(r.currency, (r.walkRates || [])[0]?.currency),
    identityVerified: r.identityVerified === true,
    boosted: r.isBoosted === true || r.isMapBoosted === true,
    availableToday: Array.isArray(r.availableDates) && r.availableDates.some((d) => String(d).slice(0, 10) === today),
    availableDot: r.availableDot === true,
    video: videoOf0512(r),
  };
}

// 04/10 (610, ajout de Daniel) — PawSpots de la carte PUBLIQUE /pawmap (sans
// compte). Route serveur en LECTURE SEULE demandée à BOB/ZOE :
// GET /pawspots/public-nearby?lat&lng&radius → { spots: [{ id, type, name,
// photoUrl, city, lat, lng, isGolden }] } (ni auteur ni donnée privée, 100 au
// plus). Tant qu'elle n'existe pas : liste vide, la carte reste inchangée.
export type PublicPawSpot = { id: string; type: PawSpotType; name: string; photoUrl: string; city: string; lat: number; lng: number; isGolden: boolean };
export async function getPublicPawSpots(opts: { lat: number; lng: number; radiusKm?: number }): Promise<PublicPawSpot[]> {
  const qs = new URLSearchParams({ lat: String(opts.lat), lng: String(opts.lng), radius: String(Math.round((opts.radiusKm ?? 30) * 1000)) });
  try {
    const raw = await request<{ spots?: Partial<PublicPawSpot>[] }>(`/pawspots/public-nearby?${qs.toString()}`);
    return (raw.spots || [])
      .filter((s) => s && s.id && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)))
      .map((s) => ({ id: String(s.id), type: (s.type || "other") as PawSpotType, name: s.name || "", photoUrl: s.photoUrl || "", city: s.city || "", lat: Number(s.lat), lng: Number(s.lng), isGolden: s.isGolden === true }));
  } catch {
    return [];
  }
}

export async function getPublicProviders(opts: {
  lat: number;
  lng: number;
  radiusKm?: number;
}): Promise<PublicProvider[]> {
  const qs = new URLSearchParams({
    lat: String(opts.lat),
    lng: String(opts.lng),
    radiusInMeters: String(Math.round((opts.radiusKm ?? 25) * 1000)),
  });
  const [s, w] = await Promise.allSettled([
    request<{ sitters?: RawProvider[] }>(`/sitters/nearby?${qs.toString()}`),
    request<{ walkers?: RawProvider[] }>(`/walkers/nearby?${qs.toString()}`),
  ]);
  const out: PublicProvider[] = [];
  const fees = viewerSeesFees0512();
  if (s.status === "fulfilled") for (const r of s.value.sitters || []) { const p = normalizeProvider(r, "sitter"); if (p) out.push(withFeesProvider0512(p, r, fees)); }
  if (w.status === "fulfilled") for (const r of w.value.walkers || []) { const p = normalizeProvider(r, "walker"); if (p) out.push(withFeesProvider0512(p, r, fees)); }
  return out;
}

/** Nombre de prestataires autour d'une ville (route publique, chiffres seuls). */
export async function getCitySupply(opts: { city?: string; lat?: number; lng?: number; radiusKm?: number }): Promise<{ city: string; sitters: number; walkers: number; total: number; radiusKm: number } | null> {
  const qs = new URLSearchParams();
  if (opts.city) qs.set("city", opts.city);
  if (typeof opts.lat === "number" && typeof opts.lng === "number") { qs.set("lat", String(opts.lat)); qs.set("lng", String(opts.lng)); }
  if (opts.radiusKm) qs.set("radiusKm", String(opts.radiusKm));
  try {
    return await request(`/supply/city?${qs.toString()}`);
  } catch {
    return null;
  }
}

// 25/09 (586) — setHideFromMap retiré : il réécrivait TOUTES les préférences
// (effaçait preferences.pawMap). Remplacé par setMapVisibility (plus bas).

// v497 — Daniel : « le compteur de visites du spot doit marcher sur le web ».
// POST /pawspots/:id/visit (1×/user, géré backend) → renvoie le nouveau total.
export async function visitSpot(id: string): Promise<number> {
  const r = await request<{ visitsCount?: number }>(`/pawspots/${id}/visit`, {
    method: "POST",
  });
  return typeof r?.visitsCount === "number" ? r.visitsCount : 0;
}

// v497 — création d'un PAWSPOT depuis le web (POST /pawspots). 402
// PAWSPOT_REQUIRED si quota gratuit dépassé sans abo. Position = centre carte.
export async function createPawSpot(opts: {
  type: PawSpotType;
  name: string;
  lat: number;
  lng: number;
  description?: string;
  city?: string;
  /** v562 — photo du spot (URL Cloudinary renvoyée par uploadImage). */
  photoUrl?: string;
}): Promise<void> {
  await request("/pawspots", {
    method: "POST",
    body: JSON.stringify({
      type: opts.type,
      name: opts.name,
      description: opts.description || "",
      lat: opts.lat,
      lng: opts.lng,
      city: opts.city || "",
      photoUrl: opts.photoUrl || "",
    }),
  });
}

// v562 — Daniel : « sur le site web, on peut charger une photo de notre
// ordinateur ». POST /uploads/form-data (multer `file`) → Cloudinary → { url }.
export async function uploadImage(file: File, folder = "petsinsta/pawspots"): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new ApiError(e667(uiLang655(), "err_image_type"), 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new ApiError(e667(uiLang655(), "err_image_size"), 400);
  }
  const form = new FormData();
  form.append("file", file);
  form.append("folder", folder);
  form.append("resourceType", "image");
  const raw = await request<{ url?: string; secure_url?: string }>("/uploads/form-data", {
    method: "POST",
    body: form,
  });
  const url = raw.url || raw.secure_url || "";
  if (!url) throw new ApiError("Upload failed", 500);
  return url;
}

export type RouteMode = "walk" | "bike" | "car";

/** v559 — manœuvre (virage, rond-point, arrivée…) traduite par le serveur. */
export type RouteStep = {
  type: number; // Valhalla : 1 départ, 4-6 arrivée, 9-11 droite, 14-16 gauche, 12-13 demi-tour, 26-27 rond-point
  instruction: string;
  distanceMeters: number;
  lat: number;
  lng: number;
};

export type RouteResult = {
  points: { lat: number; lng: number }[];
  distanceMeters: number | null;
  durationSeconds: number | null;
  steps: RouteStep[];
  mode: RouteMode;
};

// GET /pawspots/directions — itinéraire à pied / vélo / voiture (v559 :
// Valhalla côté backend, OSRM puis ligne droite en secours ; `steps` =
// indications de virage traduites dans `lang`). 402 + code
// PAWFOLLOW_REQUIRED si pas d'abonnement PawFollow / PawFamily : on laisse
// l'ApiError remonter pour que la page affiche le message + lien /boutique.
export async function getPawSpotDirections(opts: {
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  mode?: RouteMode;
  lang?: string;
  /** 611 — itinéraire vers un AMI : gratuit (le serveur vérifie l'amitié et la position, sinon 403). */
  friendId?: string;
}): Promise<RouteResult> {
  const qs = new URLSearchParams({
    fromLat: String(opts.fromLat),
    fromLng: String(opts.fromLng),
    toLat: String(opts.toLat),
    toLng: String(opts.toLng),
    mode: opts.mode ?? "walk",
    lang: opts.lang ?? "en",
  });
  if (opts.friendId) qs.set("friendId", opts.friendId);
  const raw = await request<Partial<RouteResult>>(
    `/pawspots/directions?${qs.toString()}`,
  );
  return {
    points: Array.isArray(raw?.points) ? raw.points : [],
    distanceMeters: raw?.distanceMeters ?? null,
    durationSeconds: raw?.durationSeconds ?? null,
    steps: Array.isArray(raw?.steps) ? raw.steps : [],
    mode: (raw?.mode as RouteMode) ?? opts.mode ?? "walk",
  };
}

// GET /users/me/benefits — flags d'avantages actifs pour colorer les chips
// de la carte unique (PawFollow violet + 👑, PawSpot doré + 👑).
export type MyBenefits = {
  pawFollowActive: boolean;
  familyActive: boolean;
  pawspotActive: boolean;
  // v23.1.391 — PawPremium (bundle) + staff/abo individuel.
  premiumActive: boolean;
  isPremium: boolean;
  /** v585 (bug 11) — PawBoost de la PERSONNE (le plus lointain de ses 3 profils). */
  boostExpiry?: string | null;
  isBoosted?: boolean;
  /** 18/12 — accès en cours calculés par le serveur (667). null = serveur trop ancien (champ absent). */
  accesses?: Access1812[] | null;
};
export type Access1812 = {
  key: "premium" | "family" | "pawfollow" | "pawspot" | "boost" | "mapboost";
  origin: "gift" | "trial" | "paid" | null;
  daysLeft: number | null;
  endsAt: string | null;
};
const ACCESS_KEYS_1812 = ["premium", "family", "pawfollow", "pawspot", "boost", "mapboost"];
const ACCESS_ORIGINS_1812 = ["gift", "trial", "paid"];

export async function getMyBenefits(): Promise<MyBenefits | null> {
  try {
    const raw = await request<{
      pawFollowActive?: boolean;
      familyActive?: boolean;
      pawspotActive?: boolean;
      premiumActive?: boolean;
      isPremium?: boolean;
      boostExpiry?: string | null;
      isBoosted?: boolean;
      accesses?: unknown;
    }>(`/users/me/benefits`);
    const boostMs = raw?.boostExpiry ? new Date(raw.boostExpiry).getTime() : 0;
    return {
      boostExpiry: raw?.boostExpiry || null,
      isBoosted: raw?.isBoosted === true || (Number.isFinite(boostMs) && boostMs > Date.now()),
      premiumActive: !!raw?.premiumActive,
      isPremium: !!raw?.isPremium,
      pawFollowActive: !!raw?.pawFollowActive,
      familyActive: !!raw?.familyActive,
      pawspotActive: !!raw?.pawspotActive,
      accesses: Array.isArray(raw?.accesses)
        ? (raw.accesses as Record<string, unknown>[])
            .filter((a) => a && ACCESS_KEYS_1812.includes(String(a.key)))
            .map((a) => ({
              key: String(a.key) as Access1812["key"],
              origin: ACCESS_ORIGINS_1812.includes(String(a.origin)) ? (String(a.origin) as Access1812["origin"]) : null,
              daysLeft: typeof a.daysLeft === "number" && Number.isFinite(a.daysLeft) ? Math.max(0, Math.round(a.daysLeft)) : null,
              endsAt: typeof a.endsAt === "string" ? a.endsAt : null,
            }))
        : null,
    };
  } catch {
    // Défensif : les chips restent grises (pas de crash de la carte).
    return null;
  }
}

// ─── Subscriptions (PawFollow Premium) ──────────────────────────────────────

export type SubscriptionPlan = {
  // v23.1.387 — élargi : + family_yearly, premium_monthly, premium_yearly.
  id: string;
  name?: string;
  /** Clé brute renvoyée par le backend (champ `plan`). */
  plan?: string;
  label?: string;
  amount: number;
  currency: string;
  intervalDays: number;
  amountPerDay?: number;
  features?: Record<string, boolean | number>;
};

export type SubscriptionStatus = {
  plan: string | null;
  status: "active" | "cancelled" | "expired" | "none";
  isPremium: boolean;
  // v23.1.387 — PawPremium (bundle PawFollow + PawSpot + extras).
  premiumBundleActive?: boolean;
  familyActive?: boolean;
  familyExpiry?: string | null;
  premiumExpiry?: string | null;
  pawspotExpiry?: string | null;
  features?: Record<string, boolean | number>;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
  mapBoostCreditsRemaining?: number;
};

export async function getSubscriptionPlans(
  currency?: string,
): Promise<SubscriptionPlan[]> {
  const qs = currency ? `?currency=${currency}` : "";
  const raw = await request<{ plans?: SubscriptionPlan[] }>(
    `/subscriptions/plans${qs}`,
  );
  // v23.1.387 — le backend renvoie la clé sous `plan` (pas `id`) : on
  // normalise pour que plan.id soit TOUJOURS rempli (labels, highlight,
  // filtres premium_* de la boutique).
  return (raw.plans || []).map((p) => ({
    ...p,
    id: p.id ?? p.plan ?? "",
  }));
}

export async function getSubscriptionStatus(): Promise<SubscriptionStatus> {
  return await request<SubscriptionStatus>("/subscriptions/status");
}

// ─── v414 — PawPoints : barème, badges, catalogue de récompenses (visible web).
export type PawReward = {
  id: string;
  title: string;
  description: string;
  icon: string;
  cost: number;
  kind: "discount" | "subscription" | "boost" | "badge" | "goodie";
  valueLabel: string;
  soldOut?: boolean;
};
export type PawEarnRule = { key: string; points: number; label: string; icon: string };
export type PawBadge = { key: string; emoji: string; min: number };
// v416 — niveau (palier de points à vie) + avantages.
export type PawLevel = {
  index: number;
  key: string;
  label: string;
  min: number;
  emoji: string;
  color: string;
  bonusPct: number;
  perks: string[];
};
// v416 — récompense abonnement (réduction / mois gratuit), auto-appliquée.
export type PawSubReward = {
  id: string;
  tier: number;
  cost: number;
  kind: "discount" | "free_month";
  percent?: number;
  days?: number;
  target: string;
  plan?: string;
  plans?: string[];
};
export type PawCatalog = {
  subscriptionRewards: PawSubReward[];
  rewards: PawReward[];
  levels: PawLevel[];
  earnRules: PawEarnRule[];
  goldCreatorMin: number;
};
export type MyPawPoints = {
  points: number;      // total à vie (= niveau)
  lifetime: number;
  spendable: number;   // solde dépensable
  contributions: number;
  spotsLiked: number;
  level: PawLevel | null;
  nextLevel: PawLevel | null;
  bonusPct: number;
  isGoldCreator: boolean;
  goldCreatorMin: number;
  levels: PawLevel[];
  earnRules: PawEarnRule[];
  claimedRewardKeys: string[];
  /** 611 — mon rang (Découvreur → Légende), lire par parseRank611 ; absent sur un ancien serveur. */
  rank?: unknown;
  rankSeenLevel?: number;
  /** 19/10 (618 §B) — mes pins ; lire par parsePins1910 (absent = rien). */
  pins?: unknown;
};

// Public : pas besoin d'être connecté pour voir le catalogue.
export async function getPawPointsCatalog(): Promise<PawCatalog> {
  return await request<PawCatalog>("/pawpoints/catalog");
}

// Mes points (auth requise, tous rôles).
export async function getMyPawPoints(): Promise<MyPawPoints> {
  return await request<MyPawPoints>("/pawpoints/me");
}

// Échanger des points contre une récompense (id = sub_* ou ObjectId admin).
export async function redeemPawReward(
  rewardId: string,
  plan?: string,
): Promise<{ ok: boolean; newBalance: number; applied?: string; redemptionId: string }> {
  return await request(`/pawpoints/redeem/${rewardId}`, {
    method: "POST",
    body: JSON.stringify(plan ? { plan } : {}),
  });
}

// ─── Codes promo ──────────────────────────────────────────────────────────
// Vérifie un code promo (sans le consommer). Le backend renvoie le détail.
export type PromoCheck = {
  valid: boolean;
  rewardType?: string;
  plan?: string;
  intervalDays?: number;
  boostTier?: string;
  discountPercent?: number;
  campaign?: string;
};
export async function checkPromo(code: string): Promise<PromoCheck> {
  return await request("/promo/check", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

// v565 — code promo « du moment » poussé par l'admin (GET /app-config/public-promo,
// auth) : pré-rempli dans la boîte promo du site. Silencieux si absent / erreur.
export type PublicPromo = { code: string; enabled: boolean; message?: string };
export async function getPublicPromo(): Promise<PublicPromo | null> {
  try {
    const raw = await request<Partial<PublicPromo>>("/app-config/public-promo");
    const code = String(raw?.code || "").trim().toUpperCase();
    if (!code || raw?.enabled === false) return null;
    return { code, enabled: true, message: raw?.message ? String(raw.message) : undefined };
  } catch {
    return null;
  }
}

// Échange un code promo (consomme la redemption). free_subscription est accordé
// immédiatement ; percent_discount s'applique au prochain /subscriptions/subscribe.
export type PromoRedeem = {
  ok: boolean;
  reward?: {
    rewardType?: string;
    plan?: string;
    intervalDays?: number;
    boostTier?: string;
    discountPercent?: number;
    campaign?: string;
  };
};
export async function redeemPromo(code: string): Promise<PromoRedeem> {
  return await request("/promo/redeem", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export async function subscribeToPlan(
  // v23.1.387 — + family_yearly, premium_monthly, premium_yearly.
  plan: string,
  currency?: string,
): Promise<{ clientSecret: string; paymentIntentId: string; amount: number; currency: string }> {
  return await request("/subscriptions/subscribe", {
    method: "POST",
    body: JSON.stringify({ plan, currency }),
  });
}

// v23.1.390 — achat PawSpot depuis le SITE (même HPP que l'app).
export async function subscribeToPawSpot(
  plan: string,
  currency?: string,
): Promise<{ clientSecret?: string; paymentIntentId?: string; amount?: number; currency?: string; activated?: boolean }> {
  return await request("/pawspots/subscribe", {
    method: "POST",
    body: JSON.stringify({ plan, currency }),
  });
}

// v566 — prix PawSpot lus côté serveur (GET /pawspots/plans, public) : même
// source que la facturation. Renvoie [] si la route n'est pas encore déployée
// → la boutique garde alors son repli 4,99 € / 39,99 €.
export type PawSpotPlan = { plan: string; amount: number; currency: string; intervalDays: number };
export async function getPawSpotPlans(currency?: string): Promise<PawSpotPlan[]> {
  try {
    const qs = currency ? `?currency=${encodeURIComponent(currency)}` : "";
    const raw = await request<{ plans?: PawSpotPlan[] }>(`/pawspots/plans${qs}`);
    return (raw.plans || []).filter((p) => p && typeof p.amount === "number");
  } catch {
    return [];
  }
}

export async function confirmPawSpot(
  plan: string,
  paymentIntentId: string,
): Promise<unknown> {
  return await request("/pawspots/confirm", {
    method: "POST",
    body: JSON.stringify({ plan, paymentIntentId }),
  });
}

export async function cancelSubscription(): Promise<SubscriptionStatus> {
  return await request("/subscriptions/cancel", { method: "POST" });
}

export async function resumeSubscription(): Promise<SubscriptionStatus> {
  return await request("/subscriptions/resume", { method: "POST" });
}

export type PaymentIntentResponse = {
  clientSecret: string;
  paymentIntentId: string;
  provider: string;
  amount: number;
  currency: string;
  // Selon le contexte :
  plan?: string;
  tier?: string;
  intervalDays?: number;
  days?: number;
};

export async function confirmSubscription(
  plan: string,
  paymentIntentId: string,
  currency?: string,
): Promise<SubscriptionStatus> {
  return await request("/subscriptions/confirm", {
    method: "POST",
    body: JSON.stringify({ plan, paymentIntentId, currency }),
  });
}

// ─── Profile Boost (annonce mise en avant) ──────────────────────────────────

export type BoostTier = "bronze" | "silver" | "gold" | "platinum";

export type BoostPackage = {
  tier: BoostTier;
  days: number;
  amount: number;
  currency: string;
  label?: string;
};

export type BoostStatus = {
  isActive: boolean;
  tier?: BoostTier;
  expiresAt?: string;
  remainingDays?: number;
  remainingHours?: number;
};

export async function getBoostPackages(
  currency?: string,
): Promise<BoostPackage[]> {
  const qs = currency ? `?currency=${currency}` : "";
  const raw = await request<{ packages?: BoostPackage[] }>(`/boost/packages${qs}`);
  return raw.packages || [];
}

export async function getBoostStatus(): Promise<BoostStatus> {
  return await request<BoostStatus>("/boost/status");
}

export async function purchaseBoost(
  tier: BoostTier,
  currency?: string,
): Promise<PaymentIntentResponse> {
  return await request("/boost/purchase", {
    method: "POST",
    body: JSON.stringify({ tier, currency }),
  });
}

export async function confirmBoost(
  tier: BoostTier,
  paymentIntentId: string,
  currency?: string,
): Promise<BoostStatus> {
  return await request("/boost/confirm", {
    method: "POST",
    body: JSON.stringify({ tier, paymentIntentId, currency }),
  });
}

// ─── Map Boost (PawSpot — visibilité sur la carte) ──────────────────────────

export async function getMapBoostPackages(
  currency?: string,
): Promise<BoostPackage[]> {
  const qs = currency ? `?currency=${currency}` : "";
  const raw = await request<{ packages?: BoostPackage[] }>(
    `/map-boost/packages${qs}`,
  );
  return raw.packages || [];
}

export async function getMapBoostStatus(): Promise<
  BoostStatus & { mapBoostCreditsRemaining?: number }
> {
  return await request("/map-boost/status");
}

export async function claimMapBoostCredit(): Promise<{
  daysAdded: number;
  expiresAt: string;
  mapBoostCreditsRemaining: number;
}> {
  return await request("/map-boost/claim-credit", { method: "POST" });
}

export async function purchaseMapBoost(
  tier: BoostTier,
  currency?: string,
): Promise<PaymentIntentResponse> {
  return await request("/map-boost/purchase", {
    method: "POST",
    body: JSON.stringify({ tier, currency }),
  });
}

export async function confirmMapBoost(
  tier: BoostTier,
  paymentIntentId: string,
  currency?: string,
): Promise<BoostStatus> {
  return await request("/map-boost/confirm", {
    method: "POST",
    body: JSON.stringify({ tier, paymentIntentId, currency }),
  });
}

// ─── Contact form ───────────────────────────────────────────────────────────

// Posts to the website's own /api/contact Edge route (which uses Resend to
// deliver the message to contact@hopetsit.com). No call to the Render backend
// for this — the website owns the contact channel end-to-end.
export async function sendContactMessage(input: {
  name: string;
  email: string;
  message: string;
}) {
  let res: Response;
  try {
    res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(input),
    });
  } catch (e) {
    throw new ApiError(
      e667(uiLang655(), "err_network"),
      0,
      e instanceof Error ? e.message : String(e),
    );
  }
  let data: { ok?: boolean; error?: string } = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) {
    throw new ApiError(
      data.error || e667(uiLang655(), "err_send"),
      res.status,
      data,
    );
  }
  return { ok: true };
}

// ─── 25/09/2026 — LOT D : boîte à idées (Daniel) ────────────────────────────
// « Une idée ? Un problème ? » : UNE entrée (tableau de bord connecté, et le
// même formulaire dans l'app) qui passe par le circuit de signalement de bugs
// DÉJÀ existant côté serveur (`POST /bug-reports`) avec l'étiquette `kind`
// ('idea' | 'problem' → le serveur range 'problem' comme un bug). Aucune
// nouvelle route. Le serveur répond `{ ok, reportId }` ; l'admin les voit dans
// la section des signalements avec le filtre « Idées ».
export type FeedbackKind = "idea" | "problem";

export async function sendFeedback(opts: {
  kind: FeedbackKind;
  description: string;
  title?: string;
  screen?: string;
}): Promise<{ ok: boolean; reportId: string }> {
  return request<{ ok: boolean; reportId: string }>("/bug-reports", {
    method: "POST",
    body: JSON.stringify({
      kind: opts.kind,
      title: (opts.title || "").slice(0, 120),
      description: opts.description.trim().slice(0, 4000),
      screen: opts.screen || "web:dashboard",
      appVersion: "web",
      platform: "web",
    }),
  });
}

// 03/11/2026 — « Signaler un bug » du pied de page : POST /bug-reports/public, ouvert aux
// visiteurs (e-mail saisi) et aux connectés (rattaché au compte). Même page admin › Bugs.
export async function sendPublicBugReport(opts: {
  kind: FeedbackKind;
  description: string;
  email?: string;
  name?: string;
  screen?: string;
  website?: string; // champ piège anti-robot, toujours vide pour un humain
}): Promise<{ ok: boolean; reportId?: string }> {
  return request<{ ok: boolean; reportId?: string }>("/bug-reports/public", {
    method: "POST",
    body: JSON.stringify({
      kind: opts.kind,
      description: opts.description.trim().slice(0, 4000),
      title: opts.description.trim().slice(0, 60),
      email: (opts.email || "").trim(),
      name: (opts.name || "").trim(),
      screen: (opts.screen || "web:/bug-report").slice(0, 120),
      website: opts.website || "",
    }),
  });
}

// 25/09/2026 (PawMap 585, lot 2 — bug 15) — préférences de la PawMap sur le
// COMPTE (GET/PATCH /users/me/map-prefs, backend mapPrefsController, suivies
// sur les 3 profils et l'app). Calques connus : friends, pawspots, premium…
// 01/10 (607) — `everyone` : bouton rose « tout le monde » (afficher / masquer tous les membres).
export type MapLayerPrefs = Partial<Record<"places" | "reports" | "members" | "pawspots" | "live" | "requests" | "friends" | "premium" | "everyone" | "plush", boolean>>;
export async function getMapLayerPrefs(): Promise<MapLayerPrefs | null> {
  try {
    const raw = await request<{ pawMap?: { layers?: MapLayerPrefs } }>(`/users/me/map-prefs`);
    return raw?.pawMap?.layers || {};
  } catch {
    return null;
  }
}
/** Enregistre des calques sur le compte ; false = échec (repli sur l'appareil). */
export async function saveMapLayerPrefs(layers: MapLayerPrefs): Promise<boolean> {
  try {
    await request(`/users/me/map-prefs`, { method: "PATCH", body: JSON.stringify({ pawMap: { layers } }) });
    return true;
  } catch {
    return false;
  }
}

// 25/09/2026 (PawMap 586, point 3) — « QUI ME VOIT SUR LA CARTE », une seule
// vérité à 3 états (serveur v586 : preferences.mapVisibility, écrite sur les
// 3 profils). La carte (œil de la capsule) et /profile lisent et écrivent
// CETTE route, et elle seule.
// Ancien serveur (sans `mapVisibility`) : lecture = hideFromMap → 'friends',
// sinon 'all' ; écriture = on envoie aussi `hideFromMap` (seul champ qu'il
// connaît) et on garde localement l'état demandé ('hidden' vaut 'friends'
// côté ancien serveur, accepté sans bruit).
export type MapVisibility = "all" | "friends" | "hidden";
const MAP_VIS: MapVisibility[] = ["all", "friends", "hidden"];
function readVisibility(raw: { mapVisibility?: unknown; hideFromMap?: unknown } | null | undefined): MapVisibility | null {
  if (!raw) return null;
  if (MAP_VIS.includes(raw.mapVisibility as MapVisibility)) return raw.mapVisibility as MapVisibility;
  return null;
}
export async function getMapVisibility(): Promise<MapVisibility> {
  const raw = await request<{ mapVisibility?: string; hideFromMap?: boolean }>(`/users/me/map-prefs`);
  return readVisibility(raw) ?? (raw?.hideFromMap === true ? "friends" : "all");
}
export async function setMapVisibility(v: MapVisibility): Promise<MapVisibility> {
  const raw = await request<{ mapVisibility?: string; hideFromMap?: boolean }>(`/users/me/map-prefs`, {
    method: "PATCH",
    body: JSON.stringify({ mapVisibility: v, hideFromMap: v !== "all" }),
  });
  return readVisibility(raw) ?? v;
}
export function nextMapVisibility(v: MapVisibility): MapVisibility {
  return v === "all" ? "friends" : v === "friends" ? "hidden" : "all";
}

// 25/09/2026 (PawMap 586, point 7) — « Ce que je veux voir » : calques ET rôles
// de membres retenus sur le COMPTE (pawMap.layers + pawMap.memberRoles).
export async function getMapSeekPrefs(): Promise<{ layers: MapLayerPrefs; memberRoles: string[] | null } | null> {
  try {
    const raw = await request<{ pawMap?: { layers?: MapLayerPrefs; memberRoles?: string[] } }>(`/users/me/map-prefs`);
    return { layers: raw?.pawMap?.layers || {}, memberRoles: Array.isArray(raw?.pawMap?.memberRoles) ? raw!.pawMap!.memberRoles! : null };
  } catch {
    return null;
  }
}
export async function saveMapSeekPrefs(layers: MapLayerPrefs, memberRoles?: string[]): Promise<boolean> {
  try {
    await request(`/users/me/map-prefs`, { method: "PATCH", body: JSON.stringify({ pawMap: { layers, ...(memberRoles ? { memberRoles } : {}) } }) });
    return true;
  } catch {
    return false;
  }
}

// 25/09/2026 (PawMap 587, point 3) — barres repliables de la carte (rail
// gauche, capsule droite) retenues sur le COMPTE : pawMap.railCollapsed /
// pawMap.capsuleCollapsed (mêmes clés que l'app, serveur v587). Clé absente
// (serveur plus ancien) = null → la page retombe sur cet appareil.
// 29/09/2026 (parité 601) — + ordre et choix des boutons des deux barres :
// pawMap.rail (gauche) et pawMap.capsule (droite), mêmes ids que l'app.
// null = jamais réglé (ordre d'origine).
export type MapBarPrefs = { railCollapsed: boolean | null; capsuleCollapsed: boolean | null; rail: string[] | null; capsule: string[] | null };
export async function getMapBarPrefs(): Promise<MapBarPrefs | null> {
  try {
    const raw = await request<{ pawMap?: { railCollapsed?: unknown; capsuleCollapsed?: unknown; rail?: unknown; capsule?: unknown } }>(`/users/me/map-prefs`);
    const pm = raw?.pawMap || {};
    const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : null);
    return {
      railCollapsed: typeof pm.railCollapsed === "boolean" ? pm.railCollapsed : null,
      capsuleCollapsed: typeof pm.capsuleCollapsed === "boolean" ? pm.capsuleCollapsed : null,
      rail: list(pm.rail),
      capsule: list(pm.capsule),
    };
  } catch {
    return null;
  }
}
export async function saveMapBarPrefs(patch: Partial<Record<"railCollapsed" | "capsuleCollapsed" | "verifiedOnly", boolean> & Record<"rail" | "capsule", string[]>>): Promise<boolean> {
  try {
    await request(`/users/me/map-prefs`, { method: "PATCH", body: JSON.stringify({ pawMap: patch }) });
    return true;
  } catch {
    return false;
  }
}

// 25/09/2026 (PawMap 586, point 9) — « Demandes en cours » sur la fiche d'un
// propriétaire vue par un gardien / promeneur : GET /posts/requests/by-owner/:id
// (serveur v586 ; lecture seule, ville seulement). Serveur plus ancien (404) →
// `available: false` : la fiche retombe sur « Message ».
export type OwnerActiveRequest = {
  id: string;
  ownerId: string;
  serviceTypes: string[];
  serviceLocation?: string;
  /** 677 — absent sur un serveur plus ancien : « pas choisi ». */
  placeChosen667?: boolean | null;
  startDate?: string | null;
  endDate?: string | null;
  city?: string;
  distanceKm?: number | null;
  budget?: number;
  currency?: string;
  budgetCurrency?: string;
  /** 661 — prix fixé par le propriétaire (même champ que GET /posts). */
  ownerPriceFixed?: boolean;
  petIds: string[];
  pets: { id: string; name: string; category?: string }[];
  myApplication?: "pending" | "accepted" | "rejected" | string | null;
  walkDurationMinutes?: number | null;
  /** 650 / 663 — true = « jour seul » (minuit UTC), false = vraie heure ; jours locaux « AAAA-MM-JJ » de la demande. */
  dayOnly?: boolean | null;
  startDay?: string | null;
  endDay?: string | null;
  dateMode?: string | null;
  /** 1011 / 663 (FINITIONS) — heures « HH:MM » du lieu : une demande « jour seul » qui porte une heure de départ
   *  (formulaire court) affiche cette heure dans son créneau. */
  timeFrom?: string | null;
  timeTo?: string | null;
};
/** 3011 (ZOE) — durée d'une balade envoyée avec la candidature : celle de la demande si elle est valide
 *  (multiple de 15 entre 15 et 300, règle du serveur), sinon 60 min. */
export function walkDuration3011(m?: number | null): number {
  const n = Number(m);
  return Number.isFinite(n) && n >= 15 && n <= 300 && n % 15 === 0 ? n : 60;
}
export async function getOwnerActiveRequests(ownerId: string, from?: { lat: number; lng: number } | null): Promise<{ available: boolean; posts: OwnerActiveRequest[] }> {
  const qs = from ? `?lat=${from.lat.toFixed(3)}&lng=${from.lng.toFixed(3)}` : "";
  try {
    const raw = await request<{ posts?: OwnerActiveRequest[] }>(`/posts/requests/by-owner/${encodeURIComponent(ownerId)}${qs}`);
    return { available: true, posts: Array.isArray(raw?.posts) ? raw.posts : [] };
  } catch {
    return { available: false, posts: [] };
  }
}
/** Mon tarif de base (même règle que l'app, propose_services_service.dart). */
export async function myBasePrice(role: "sitter" | "walker", myId: string): Promise<number> {
  try {
    const d = await request<Record<string, unknown>>(`/${role}s/${encodeURIComponent(myId)}`);
    const p = ((d[role] as Record<string, unknown>) || d) as Record<string, unknown>;
    if (role === "walker") {
      const rates = (Array.isArray(p.walkRates) ? p.walkRates : []) as { durationMinutes?: number; enabled?: boolean; basePrice?: number }[];
      const rate = (min: number) => { const r = rates.find((x) => x.durationMinutes === min && x.enabled !== false && (x.basePrice || 0) > 0); return r ? Number(r.basePrice) : null; };
      const r60 = rate(60), r30 = rate(30), r90 = rate(90), r120 = rate(120);
      return r60 ?? (r30 != null ? r30 * 2 : null) ?? (r90 != null ? r90 * (60 / 90) : null) ?? (r120 != null ? r120 / 2 : null) ?? 0;
    }
    for (const k of ["hourlyRate", "dailyRate", "weeklyRate", "monthlyRate"]) {
      const v = Number(p[k]);
      if (Number.isFinite(v) && v > 0) return v;
    }
    const s = parseFloat(String(p.rate ?? ""));
    return Number.isFinite(s) && s > 0 ? s : 0;
  } catch {
    return 0;
  }
}
/** « Postuler » : même contrat que l'app (POST /applications?ownerId=). */
// 2511b — "sent_rate" : candidature créée en « tarif à venir » (pricing.stale : le gardien n'a pas de prix par jour).
export async function proposeMyServices(r: OwnerActiveRequest, role: "sitter" | "walker", basePrice: number): Promise<"sent" | "already" | "sent_rate"> {
  const serviceType = r.serviceTypes[0] || (role === "walker" ? "dog_walking" : "pet_sitting");
  const start = r.startDate || r.endDate || new Date().toISOString();
  const d0 = new Date(start);
  // 663 — le jour de la prestation est le jour LOCAL de la demande quand elle le porte (650f : une promenade à 0 h 30
  // à Paris est encore « la veille » en UTC) ; sinon le jour UTC, comme avant.
  const serviceDate = /^\d{4}-\d{2}-\d{2}$/.test(String(r.startDay || ""))
    ? `${r.startDay}T00:00:00.000Z`
    : new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate())).toISOString();
  let timeSlot = "All Day";
  // 663 (même règle que l'app depuis le 650e) — demande « jour seul » (dayOnly vrai, ou inconnu et minuit UTC) : pas de
  // créneau inventé (« 1:00 AM » à Paris). Seule une demande AVEC heure (instant réel) porte un créneau.
  const realHour663 = !!r.startDate && (r.dayOnly === false || (r.dayOnly !== true && !/T00:00:00(\.000)?Z$/.test(new Date(r.startDate).toISOString())));
  if (r.startDate && realHour663) {
    const l = new Date(r.startDate);
    const h12 = l.getHours() % 12 === 0 ? 12 : l.getHours() % 12;
    timeSlot = `${h12}:${String(l.getMinutes()).padStart(2, "0")} ${l.getHours() < 12 ? "AM" : "PM"}`;
  }
  // 646 (ZOE, contrôle du 25/11/2026 — vu à l'écran) : une demande porte « at_owner » / « at_sitter » / « both », jamais
  // « owners_home » → le lieu n'était JAMAIS envoyé et le serveur refusait toute candidature à une « Garde à domicile »
  // (400 « houseSittingVenue is required… », affiché en anglais). Même règle que l'app : chez le propriétaire par défaut.
  const venue = r.serviceLocation === "at_sitter" || r.serviceLocation === "sitters_home" ? "sitters_home" : "owners_home";
  const raw = await request<{ duplicatePrevented?: boolean; application?: { pricing?: { stale?: boolean } } }>(`/applications?ownerId=${encodeURIComponent(r.ownerId)}`, {
    method: "POST",
    body: JSON.stringify({
      petIds: r.petIds.slice(0, 1),
      serviceType,
      ...(serviceType === "house_sitting" ? { houseSittingVenue: venue } : {}),
      // 3011 (ZOE, test de bout en bout) — une balade exige sa durée (le serveur refusait en 400 « duration is required
      // for dog_walking », affiché en anglais) : celle de la demande, comme l'app.
      ...(serviceType === "dog_walking" ? { duration: walkDuration3011(r.walkDurationMinutes) } : {}),
      serviceDate,
      ...(r.startDate ? { startDate: r.startDate } : {}),
      ...(r.endDate ? { endDate: r.endDate } : {}),
      timeSlot,
      basePrice,
      postId: r.id,
      // 663 — jours locaux et « jour seul » de la demande, renvoyés tels quels (comme l'app, 650f).
      ...(r.startDay ? { serviceDay: r.startDay } : {}),
      ...(r.endDay ? { endDay: r.endDay } : {}),
      ...(typeof r.dayOnly === "boolean" ? { dayOnly: r.dayOnly } : {}),
    }),
  });
  if (raw?.duplicatePrevented) return "already";
  return raw?.application?.pricing?.stale === true ? "sent_rate" : "sent";
}
/** Gardien / promeneur → propriétaire (routes existantes start-by-sitter / start-by-walker). */
export async function startConversationWithOwner(role: "sitter" | "walker", ownerId: string): Promise<string> {
  const raw = await request<{ conversation?: { id?: string; _id?: string } }>(`/conversations/start-by-${role}?ownerId=${encodeURIComponent(ownerId)}`, { method: "POST", body: JSON.stringify({}) });
  return String(raw?.conversation?.id || raw?.conversation?._id || "");
}

// v589 (26/09/2026) — fenêtres d'annonce de la PawMap (écrites dans l'admin
// « Annonces PawMap »). Le serveur filtre : actives, dates, rôle, plateforme
// (X-App-Platform: web), langue. Le site ignore « update » (pas de mise à jour
// d'un site) : filtré dans components/PawMapAnnouncement.tsx.
export type MapAnnouncement = { id: string; title: string; body: string; kind: "info" | "update" | "link" | string; url: string };
export async function getMapAnnouncements(lang: string): Promise<MapAnnouncement[]> {
  const raw = await request<{ announcements?: unknown[] }>(
    `/app-config/announcements?lang=${encodeURIComponent(lang)}&platform=web`,
    { headers: { "X-App-Platform": "web" } },
  );
  const out: MapAnnouncement[] = [];
  for (const a of raw?.announcements || []) {
    if (!a || typeof a !== "object") continue;
    const o = a as Record<string, unknown>;
    const id = String(o.id ?? "").trim();
    const title = String(o.title ?? "").trim();
    const body = String(o.body ?? "").trim();
    if (!id || (!title && !body)) continue;
    out.push({ id, title, body, kind: String(o.kind ?? "info"), url: String(o.url ?? "").trim() });
  }
  return out;
}

// 29/09/2026 (parité 601) — état de MON direct (Balade), tous appareils :
// GET /friends/live-state (serveur 589) → en cours, heure de départ, nombre de
// personnes qui me suivent. null = lecture impossible (la page garde son repli).
export type MyLiveState = { active: boolean; startedAt: number | null; followers: number };
export async function getMyLiveState(): Promise<MyLiveState | null> {
  try {
    const r = await request<{ active?: unknown; startedAt?: unknown; followers?: unknown }>(`/friends/live-state`);
    if (!r || typeof r.active !== "boolean") return null;
    const st = typeof r.startedAt === "string" ? new Date(r.startedAt).getTime() : NaN;
    const f = typeof r.followers === "number" && Number.isFinite(r.followers) ? Math.max(0, Math.round(r.followers)) : 0;
    return { active: r.active, startedAt: Number.isFinite(st) ? st : null, followers: f };
  } catch {
    return null;
  }
}


// ─── 611 (04/10, LEO) — « D'où viennent mes points » (CONTRAT 611, PAM) ───
// GET /pawpoints/history (connecté, mes points seulement) : 30 derniers gains,
// plus récents d'abord ; points < 0 = reprise (spot supprimé) ; `beforeJournal`
// = points gagnés avant le journal, sans détail (jamais inventés).
export type PawHistoryItem611 = { key: string; points: number; at: string };
export type PawHistory611 = { items: PawHistoryItem611[]; beforeJournal: number; journalSince: string | null; lifetime: number | null };
/** null si la route n'existe pas (ancien serveur) ou en cas d'erreur : rien n'est affiché. */
export async function getPawPointsHistory611(): Promise<PawHistory611 | null> {
  try {
    const r = await request<Partial<PawHistory611>>("/pawpoints/history");
    if (!r || !Array.isArray(r.items)) return null;
    const items = r.items
      .filter((x) => x && typeof x.key === "string" && Number.isFinite(Number(x.points)) && typeof x.at === "string" && Number.isFinite(new Date(x.at).getTime()))
      .slice(0, 30)
      .map((x) => ({ key: x.key, points: Math.round(Number(x.points)), at: x.at }));
    const before = Number(r.beforeJournal);
    const life = Number(r.lifetime);
    return {
      items,
      beforeJournal: Number.isFinite(before) && before > 0 ? Math.round(before) : 0,
      journalSince: typeof r.journalSince === "string" ? r.journalSince : null,
      lifetime: Number.isFinite(life) ? life : null,
    };
  } catch {
    return null;
  }
}

// ─── 607 (02/10, LEO) — mini-peluches de la Balade (CONTRAT_607_peluches.md, PAM) ───
export type ActivePlush = { id: string; type: string; golden?: boolean; lat: number; lng: number; day: string };
export type PlushActive = { walkActive: boolean; catchRadiusM: number; reward: number; caughtToday: boolean; plushies: ActivePlush[]; /** 02/10 — peluches à attraper autour de moi, HORS Balade (sans positions). */ nearbyCount: number; /** 611 — peluches attrapées aujourd'hui / maximum du jour (2). null = ancien serveur (seul caughtToday fait foi). */ caughtTodayCount: number | null; dailyMax: number | null };
/** Peluches autour de moi (liste vide hors Balade : le serveur décide). */
export async function getActivePlush(lat: number, lng: number): Promise<PlushActive | null> {
  try {
    const r = await request<Partial<PlushActive>>(`/plush/active?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`);
    return {
      walkActive: r?.walkActive === true,
      catchRadiusM: Number(r?.catchRadiusM) || 30,
      reward: Number(r?.reward) || 20,
      caughtToday: r?.caughtToday === true,
      caughtTodayCount: Number.isFinite(Number((r as { caughtTodayCount?: number })?.caughtTodayCount)) && (r as { caughtTodayCount?: number })?.caughtTodayCount != null ? Math.max(0, Math.floor(Number((r as { caughtTodayCount?: number }).caughtTodayCount))) : null,
      dailyMax: Number((r as { dailyMax?: number })?.dailyMax) > 0 ? Math.floor(Number((r as { dailyMax?: number }).dailyMax)) : null,
      nearbyCount: Math.max(0, Math.floor(Number((r as { nearbyCount?: number })?.nearbyCount) || 0)),
      plushies: Array.isArray(r?.plushies) ? r!.plushies!.filter((x) => x && x.id && Number.isFinite(x.lat) && Number.isFinite(x.lng)) : [],
    };
  } catch {
    return null;
  }
}
export type PlushCatchResult =
  | { ok: true; plush: { id: string; type: string; golden?: boolean }; points: number; bonuses: { kind: string; points?: number; hours?: number }[] }
  | { ok: false; code: string; status: number };
/** Capture (le serveur juge : 30 m, Balade, vitesse, 2 par jour depuis le 611). */
export async function catchPlush(id: string, lat: number, lng: number): Promise<PlushCatchResult> {
  try {
    const r = await request<{ ok?: boolean; plush?: { id: string; type: string; golden?: boolean }; points?: number; bonuses?: { kind: string; points?: number; hours?: number }[] }>(
      `/plush/${encodeURIComponent(id)}/catch`,
      { method: "POST", body: JSON.stringify({ lat, lng }) },
    );
    if (r?.ok && r.plush) return { ok: true, plush: r.plush, points: Number(r.points) || 0, bonuses: Array.isArray(r.bonuses) ? r.bonuses : [] };
    return { ok: false, code: "UNKNOWN", status: 200 };
  } catch (e) {
    const err = e as ApiError;
    const data = (err && (err as unknown as { data?: { code?: string } }).data) || null;
    return { ok: false, code: String(data?.code || err?.message || "UNKNOWN"), status: Number((err as unknown as { status?: number })?.status) || 0 };
  }
}
export type PlushCollection = { total: number; types: string[]; counts: Record<string, number>; golden: number; badges: string[]; streak: number; items: { id: string; type: string; golden?: boolean; day: string; city: string; at: string | null }[]; /** 19/10 (618 §C) — collection du mois, brut : lire par parseMonthly1910 (absent sur un ancien serveur). */ monthly?: unknown };
export async function getPlushCollection(): Promise<PlushCollection | null> {
  try {
    const r = await request<Partial<PlushCollection>>(`/plush/collection`);
    return {
      total: Number(r?.total) || 0,
      types: Array.isArray(r?.types) && r!.types!.length ? r!.types! : ["teddy", "bunny", "kitty", "puppy", "fox"],
      counts: (r?.counts as Record<string, number>) || {},
      golden: Number(r?.golden) || 0,
      badges: Array.isArray(r?.badges) ? r!.badges! : [],
      streak: Number(r?.streak) || 0,
      items: Array.isArray(r?.items) ? r!.items! : [],
      monthly: (r as { monthly?: unknown } | null)?.monthly,
    };
  } catch {
    return null;
  }
}

// ─── 607 (02/10, LEO) — catalogue PawPoints UNIQUE (CONTRAT_607_pawpoints.md, ZOE) ───
// Le site lit `catalog607` : aucun barème ni texte de gain écrit en dur.
export type Pp607Texts = Record<string, string>;
export type Pp607Earn = { key: string; points: number; icon: string; limit: "each" | "once" | "daily" | "streak" | string; texts: Pp607Texts };
export type Pp607Level = { index: number; key: string; min: number; emoji: string; color: string; bonusPct: number; perks: string[]; texts: Pp607Texts };
export type Pp607Reward = { id: string; tier: number; cost: number; kind: string; icon: string; once: boolean; days?: number; plan?: string; texts: Pp607Texts };
export type PawCatalog607 = {
  version: number;
  earn: Pp607Earn[];
  levels: Pp607Level[];
  perkTexts: Record<string, Pp607Texts>;
  rewards: Pp607Reward[];
  collection?: { key: string; icon: string; texts: { title: Pp607Texts; detail: Pp607Texts } };
  notes?: Record<string, Pp607Texts>;
  /** 611 — les 5 rangs (bloc `ranks611` du même GET), null sur un ancien serveur. */
  ranks611?: RanksCatalog611 | null;
};
export async function getPawCatalog607(): Promise<PawCatalog607 | null> {
  try {
    const r = await request<{ catalog607?: PawCatalog607; ranks611?: unknown }>("/pawpoints/catalog");
    const c = r?.catalog607;
    if (!c || !Array.isArray(c.earn) || !Array.isArray(c.rewards)) return null;
    return { ...c, ranks611: parseRanksCatalog611(r?.ranks611) };
  } catch {
    return null;
  }
}
/** Texte du catalogue dans la langue du site (repli : anglais, puis français). */
export function ppText(texts: Pp607Texts | undefined, lang: string): string {
  if (!texts) return "";
  return texts[lang] || texts.en || texts.fr || "";
}
/** 19/10 (618 §B) — podium public + « 1er Ambassadeur » (GET /pawpoints/pins, public, cache 60 s).
 *  Brut : lire par parsePublicPins1910. Route absente (serveur d'avant le 618) → null. */
export async function getPublicPins1910(): Promise<unknown | null> {
  try {
    return await request<unknown>("/pawpoints/pins");
  } catch {
    return null;
  }
}
export type MyPawPoints607 = MyPawPoints & { history?: { key: string; points: number; credited?: number; at: string }[]; catalogVersion?: number };

/** 02/10 (607, NEO) — badge Pionnier + lien /s d'un prestataire (slug "" = garder /p). */
export async function getProviderBadge607(role: "sitter" | "walker", id: string): Promise<{ isPioneer: boolean; slug: string } | null> {
  try {
    const r = await request<{ isPioneer?: boolean; slug?: string }>(`/public/providers/badge/${role}/${encodeURIComponent(id)}`);
    const slug = String(r?.slug || "");
    return { isPioneer: r?.isPioneer === true, slug: /^[a-z0-9](?:[a-z0-9-]{0,70}[a-z0-9])?$/.test(slug) ? slug : "" };
  } catch {
    return null;
  }
}

// ─── 24/10/2026 (620, LEO — CONTRAT_620_dates_visites.md §B) ─────────────────
// Catalogue des services, estimation de prix, dates d'une demande, tarifs d'un
// prestataire. Formes lues par lib/services620.ts (tolérant : un serveur
// d'avant le 620 → null, le site garde son comportement d'avant).
import {
  parseCatalog620,
  parseEstimate620,
  readProviderRates620,
  type DateMode620,
  type Estimate620,
  type PriceUnit620,
  type ProviderRates620,
  type Quantity620,
  type ServiceDef620,
} from "@/lib/services620";

let catalog620Cache: { at: number; value: ServiceDef620[] | null } | null = null;
/** GET /app-config/services (public, cache 60 s). null = ancien serveur (pas de `home_visit`). */
export async function getServiceCatalog620(force = false): Promise<ServiceDef620[] | null> {
  if (!force && catalog620Cache && Date.now() - catalog620Cache.at < 60_000) return catalog620Cache.value;
  let value: ServiceDef620[] | null = null;
  try {
    const r = await fetch(`${API_BASE}/app-config/services`, { headers: { Accept: "application/json", "X-App-Version": "web" } });
    if (r.ok) value = parseCatalog620(await r.json());
  } catch {
    value = null;
  }
  catalog620Cache = { at: Date.now(), value };
  return value;
}

export type EstimateInput620 = {
  serviceType: string;
  dateMode: DateMode620;
  startDate?: string | null;
  endDate?: string | null;
  visitsPerDay?: number | null;
  houseSittingVenue?: string | null;
  walkDurationMinutes?: number | null;
  providerRole?: "sitter" | "walker";
  providerId?: string;
  /** Tarif unitaire déjà connu (fiche du prestataire) : le serveur peut s'en servir. */
  rate?: number | null;
  unit?: string | null;
  currency?: string | null;
  /** 620b — position de la demande (ville + lat/lng) : sans prestataire visé, le serveur cherche le « à partir de » autour. */
  location?: { city?: string; lat?: number; lng?: number } | null;
};

/** POST /pricing/estimate (auth) — même calcul que l'app. null = non connecté, route absente ou refus. */
export async function estimatePricing620(input: EstimateInput620, fallback: Quantity620): Promise<Estimate620 | null> {
  if (!getStoredToken()) return null;
  const post = {
    dateMode: input.dateMode,
    startDate: input.startDate || null,
    endDate: input.endDate || null,
    visitsPerDay: input.visitsPerDay ?? null,
    houseSittingVenue: input.houseSittingVenue || null,
    walkDurationMinutes: input.walkDurationMinutes ?? null,
    serviceTypes: [input.serviceType],
    ...(input.location && (input.location.city || input.location.lat != null) ? { location: input.location } : {}),
  };
  try {
    const raw = await request<unknown>("/pricing/estimate", {
      method: "POST",
      body: JSON.stringify({
        serviceType: input.serviceType,
        ...post,
        post,
        ...(input.providerRole && input.providerId ? { providerRole: input.providerRole, providerId: input.providerId, [`${input.providerRole}Id`]: input.providerId } : {}),
        ...(input.rate ? { rate: input.rate } : {}),
        ...(input.unit ? { unit: input.unit } : {}),
        ...(input.currency ? { currency: input.currency } : {}),
      }),
    });
    return parseEstimate620(raw, fallback, pickCurrency667(input.currency));
  } catch {
    return null;
  }
}

/**
 * 620b — « à partir de » d'une demande DÉJÀ enregistrée (page de mes demandes) : POST /pricing/estimate
 * avec `postId` seul (ni tarif ni prestataire) → le serveur répond `fromRate / ownerTotalFrom / basedOn`
 * d'après les prestataires du rayon d'alerte. null = non connecté, route absente ou refus.
 */
export async function estimatePostOpen620(postId: string, serviceType: string | null, currency?: string | null): Promise<Estimate620 | null> {
  if (!getStoredToken() || !postId) return null;
  try {
    const raw = await request<unknown>("/pricing/estimate", {
      method: "POST",
      body: JSON.stringify({ postId, ...(serviceType ? { serviceType } : {}), ...(currency ? { currency } : {}) }),
    });
    const e = parseEstimate620(raw, { quantity: null, unit: serviceType === "home_visit" ? "visit" : serviceType === "dog_walking" ? "walk" : "day" }, pickCurrency667(currency));
    return e && e.market ? e : null;
  } catch {
    return null;
  }
}

/**
 * 24/10 (LEO, serveur de ZOE 23 h) — « à partir de » pour un VISITEUR SANS COMPTE :
 * POST /pricing/estimate/public (sans jeton, 30 appels/min/IP, cache serveur 5 min). Même réponse que la
 * route authentifiée (`fromRate / unit / quantity / ownerTotalFrom / basedOn`) → même lecture
 * `parseEstimate620`. null = route absente, refus, limite atteinte (429) ou réponse inconnue.
 * Aucune donnée personnelle n'est envoyée (ville, code postal, pays, langue, service, dates).
 */
export async function estimatePublic2410(body: PublicEstimateBody2410, fallbackUnit: PriceUnit620, signal?: AbortSignal): Promise<Estimate620 | null> {
  try {
    const r = await fetch(`${API_BASE}/pricing/estimate/public`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", "X-App-Version": "web" },
      body: JSON.stringify(body),
      signal,
    });
    if (!r.ok) return null;
    const raw: unknown = await r.json();
    const e = parseEstimate620(raw, { quantity: null, unit: fallbackUnit }, pickCurrency667((raw as { currency?: string })?.currency));
    return e && e.market ? e : null;
  } catch {
    return null;
  }
}

/** 667 — aperçu d'une RÉSERVATION DIRECTE : le calcul de la réservation enregistrée (jours, semaine, mois, palier de promenade,
 *  supplément par animal, frais), quel que soit le réglage du serveur. Mêmes champs que `createBooking`. null = pas de prix à montrer. */
export type Direct667 = { total: number; base: number | null; fee: number | null; extra: Extra667 | null; currency: string; days: number | null; unit: string };
export async function estimateDirect667(o: { providerRole: "sitter" | "walker"; providerId: string; petCount: number; serviceType: string; startDate: string; endDate: string; durationMinutes?: number; houseSittingVenue?: string; serviceLocation?: string }): Promise<Direct667 | null> {
  try {
    const { providerRole, providerId, petCount, serviceType, durationMinutes, ...post } = o;
    const r = await request<Record<string, unknown>>("/pricing/estimate", { method: "POST", body: JSON.stringify({ direct: true, providerId, providerRole, petCount, serviceType, ...(durationMinutes ? { durationMinutes } : {}), post: { ...post, serviceTypes: [serviceType] } }) });
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
    const total = n(r?.ownerTotal);
    return r?.direct === true && total != null ? { total, base: n(r.unitTotal), fee: n(r.commission), extra: extraOf667(r.extraPets), currency: pickCurrency667(r.currency as string), days: n(r.quantity) ?? n(r.days), unit: String(r.unit || "day") } : null;
  } catch {
    return null;
  }
}

/** 667 — ce que le propriétaire va payer pour CETTE réservation (récapitulatif de /pay?bookingId=). null = inconnu ou pas la sienne. */
export async function getBookingRecap667(bookingId: string): Promise<{ total: number; currency: string; base: number | null; fee: number | null; extra: Extra667 | null } | null> {
  try {
    const a = (await request<{ agreement?: { canPay?: boolean; pricing?: Record<string, unknown> } }>(`/bookings/${encodeURIComponent(bookingId)}/agreement`)).agreement;
    const p = a?.pricing, total = Number(p?.totalPrice);
    if (!p || a?.canPay !== true || !(total > 0)) return null;
    return { total, currency: pickCurrency667(p.currency as string), base: Number(p.basePrice) || null, fee: Number(p.platformFee) || null, extra: extraOf667(p.extraPets) };
  } catch {
    return null;
  }
}

/** 667 — réponse brute du moteur de prix pour UN candidat et des dates données (lib/datesPreview667). null = indisponible. */
export type RawEstimate667 = { quantity: number | null; unitRate: number; unitTotal: number | null; ownerTotal: number | null; commissionRate: number | null; indicative: boolean };
export async function estimateCandidate667(post: Record<string, unknown>, o: { serviceType: string; currency: string; providerRole?: "sitter" | "walker"; providerId?: string; rate?: number; unit?: string }): Promise<RawEstimate667 | null> {
  try {
    const r = await request<Record<string, unknown>>("/pricing/estimate", { method: "POST", body: JSON.stringify({ post, ...o }) });
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    return { quantity: n(r?.quantity), unitRate: n(r?.unitRate) ?? 0, unitTotal: n(r?.unitTotal), ownerTotal: n(r?.ownerTotal), commissionRate: n(r?.commissionRate), indicative: r?.indicative === true };
  } catch {
    return null;
  }
}

/** PATCH /posts/:id — poser (ou changer) les dates d'une demande, et/ou son nombre d'animaux (667). Dates changées : le
 *  serveur recalcule les candidatures. `dates: null` : seul le nombre d'animaux part, rien d'autre ne bouge. */
export async function updatePostDates620(
  id: string,
  // 667 — + jours locaux et marqueur « jour seul » (mêmes champs qu'à la publication) : sans eux, le serveur les efface.
  dates: { dateMode: "exact" | "approx"; startDate: string; endDate: string; dayOnly?: boolean; startDay?: string; endDay?: string } | null,
  // 667 — réponse entière : candidat déjà choisi recalculé, accords de prix tombés (lib/payState667.readDatesResult667).
  onRaw?: (raw: unknown) => void,
  animalCount?: number,
): Promise<RequestPost> {
  const raw = await request<{ post?: RequestPost } & RequestPost>(`/posts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({
      ...(dates ? {
        dateMode: dates.dateMode,
        startDate: new Date(dates.startDate).toISOString(),
        endDate: new Date(dates.endDate).toISOString(),
        ...(dates.dayOnly === undefined ? {} : { dayOnly: dates.dayOnly }),
        ...(dates.startDay && dates.endDay ? { startDay: dates.startDay, endDay: dates.endDay } : {}),
      } : {}),
      ...(animalCount ? { animalCount } : {}),
    }),
  });
  onRaw?.(raw);
  return (raw.post as RequestPost) || (raw as RequestPost);
}

/** Tarifs d'un gardien / promeneur (GET /sitters/:id ou /walkers/:id) — null si introuvable. */
export async function getProviderRates620(role: "sitter" | "walker", id: string): Promise<ProviderRates620 | null> {
  try {
    const d = await request<Record<string, unknown>>(`/${role}s/${encodeURIComponent(id)}`);
    const p = (d[role] as Record<string, unknown>) || d;
    return readProviderRates620(p);
  } catch {
    return null;
  }
}

/** Mes tarifs (GET /users/me/profile) et enregistrement (PUT /users/me/profile). */
export async function getMyRates620(): Promise<{ rates: ProviderRates620; raw: UserProfile }> {
  const p = await getMyProfile();
  return { rates: readProviderRates620(p), raw: p };
}
export async function saveMyRates620(patch: {
  hourlyRate?: number;
  dailyRate?: number;
  visitRate?: number;
  visitDurationMinutes?: 30 | 60;
  walkRates?: { durationMinutes: number; basePrice: number; currency?: string; enabled: boolean }[];
}): Promise<UserProfile> {
  return updateMyProfile(patch as Partial<UserProfile>);
}

// ─── 05/12/2026 (LEO, audit premium) ─────────────────────────────────────────
/** Gain du prestataire connecté pour une demande : POST /pricing/estimate { postId } (son propre tarif, même
 *  moteur que l'app). `unitTotal` = ce qu'il reçoit (commission payée par le propriétaire en plus). null = rien à afficher. */
export async function estimateMyGain0512(postId: string, serviceType?: string | null): Promise<{ amount: number; currency: string } | null> {
  if (!getStoredToken() || !postId) return null;
  try {
    const raw = await request<{ unitTotal?: number | null; indicative?: boolean; currency?: string }>("/pricing/estimate", {
      method: "POST",
      body: JSON.stringify({ postId, ...(serviceType ? { serviceType } : {}) }),
    });
    const v = Number(raw?.unitTotal);
    if (raw?.indicative === true || !Number.isFinite(v) || !(v > 0)) return null;
    return { amount: Math.round(v * 100) / 100, currency: pickCurrency667(raw?.currency) };
  } catch {
    return null;
  }
}

/** Le gardien / promeneur répond à une proposition de prix (route du 651, même règle que le lien de l'e-mail). */
export async function answerPriceOffer0512(applicationIdValue: string, answer: "accept" | "decline"): Promise<{ priceOffer2211View?: PriceOfferView2211 | null } & Record<string, unknown>> {
  return await request(`/applications/${encodeURIComponent(applicationIdValue)}/price-offer/answer`, {
    method: "POST",
    body: JSON.stringify({ answer }),
  });
}

// ─── 655 (05/12) — présentation vidéo (contrat ~/hopetsit-social/CONTRAT_VIDEO_655.md) ─────────────────────────
export type PresentationVideo655 = { url: string; thumbUrl: string; durationSec: number; uploadedAt: string | null; status?: "visible" | "hidden"; hiddenReason?: string };
/** https seulement ; le banc d'essai local (hors production) sert ses fichiers en http://localhost. */
// 05/12 (ZOE) — en production, seulement le stockage du serveur (Cloudinary, vérifié sur une vraie vidéo de test) ;
// hors production, toute adresse https et le banc local.
export const okVideoUrl0512 = (u: string): boolean => (process.env.NODE_ENV === "production"
  ? /^https:\/\/res\.cloudinary\.com\//.test(u)
  : /^https:\/\//.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u));
/** Lit `presentationVideo655` d'un objet personne (absent, null ou mal formé → null). */
export function videoOf0512(x: unknown): PresentationVideo655 | null {
  const v = x && typeof x === "object" ? (x as { presentationVideo655?: unknown }).presentationVideo655 : null;
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const url = typeof o.url === "string" ? o.url : "";
  if (!okVideoUrl0512(url)) return null;
  return {
    url,
    thumbUrl: typeof o.thumbUrl === "string" && okVideoUrl0512(o.thumbUrl) ? o.thumbUrl : "",
    durationSec: Math.max(0, Math.round(Number(o.durationSec) || 0)),
    uploadedAt: typeof o.uploadedAt === "string" ? o.uploadedAt : null,
    status: o.status === "hidden" ? "hidden" : o.status === "visible" ? "visible" : undefined,
    hiddenReason: typeof o.hiddenReason === "string" ? o.hiddenReason : "",
  };
}
/** Ma vidéo (vue du prestataire : status + hiddenReason). `null` = aucune (ou fonction coupée). */
export async function getMyPresentationVideo0512(): Promise<PresentationVideo655 | null> {
  const raw = await request<Record<string, unknown>>("/users/me/profile");
  const p = (raw && ((raw.profile as Record<string, unknown>) || (raw.user as Record<string, unknown>) || raw)) || {};
  return videoOf0512(p) || videoOf0512(raw);
}
/** La fonction est-elle ouverte ? Envoi SANS fichier : 404 VIDEO_DISABLED = coupée ; 400 VIDEO_REQUIRED = ouverte (rien
 *  n'est écrit ni compté : la place réservée est rendue par le serveur). Réseau en panne → on suppose ouverte. */
export async function videoFeatureOn0512(): Promise<boolean> {
  try {
    await request("/users/me/presentation-video", { method: "POST", body: new FormData() });
    return true;
  } catch (e) {
    return !(apiErrorCode(e) === "VIDEO_DISABLED");
  }
}
/** Envoi avec progression (XMLHttpRequest : fetch ne donne pas l'avancement de l'envoi). */
export function uploadPresentationVideo0512(file: File, onProgress: (pct: number) => void): { done: Promise<PresentationVideo655 | null>; abort: () => void } {
  const xhr = new XMLHttpRequest();
  const done = new Promise<PresentationVideo655 | null>((resolve, reject) => {
    const fd = new FormData();
    fd.append("video", file, file.name || "video.mp4");
    xhr.open("POST", `${BASE}/users/me/presentation-video`);
    const token = getStoredToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("X-App-Version", "web");
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable && ev.total > 0) onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100))); };
    xhr.onerror = () => reject(new ApiError(e667(uiLang655(), "err_network"), 0, null));
    xhr.onabort = () => reject(new ApiError("aborted", -1, { code: "ABORTED" }));
    xhr.onload = () => {
      let data: unknown = null;
      try { data = xhr.responseText ? JSON.parse(xhr.responseText) : null; } catch { data = xhr.responseText; }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(videoOf0512(data));
      const msg = data && typeof data === "object" && (data as Json).error ? String((data as Json).error) : `Request failed (${xhr.status})`;
      reject(new ApiError(msg, xhr.status, data));
    };
    xhr.send(fd);
  });
  return { done, abort: () => { try { xhr.abort(); } catch { /* déjà fini */ } } };
}
export async function deletePresentationVideo0512(): Promise<void> {
  await request("/users/me/presentation-video", { method: "DELETE" });
}
export async function reportPresentationVideo0512(role: "sitter" | "walker", userId: string, reason: string): Promise<{ already: boolean }> {
  const r = await request<{ already?: boolean }>("/users/presentation-video/report", { method: "POST", body: JSON.stringify({ role, userId, reason: reason.slice(0, 300) }) });
  return { already: r?.already === true };
}

// ─── 655 (05/12) — « Tes profils » : préférés + vus récemment (contrat CONTRAT_RETROUVER_655.md) ─────────────────
export type ProviderCard655 = { id: string; role: "sitter" | "walker"; name: string; firstName: string; avatar: string; city: string; rating: number; reviewsCount: number; identityVerified: boolean; profilePath: string; video: PresentationVideo655 | null };
export type Candidacy655 = { applicationId: string; postId: string; total: number | null; currency: string; status: string };
export type ProfileEntry655 = { providerId: string; providerRole: "sitter" | "walker"; at: string | null; provider: ProviderCard655 | null; candidacies: Candidacy655[] };
function card655(x: unknown, fallbackId: string, fallbackRole: "sitter" | "walker"): ProviderCard655 | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const role = o.role === "walker" ? "walker" : o.role === "sitter" ? "sitter" : fallbackRole;
  const id = String(o.id || fallbackId || "");
  if (!id) return null;
  const av = o.avatar && typeof o.avatar === "object" ? String((o.avatar as { url?: unknown }).url || "") : typeof o.avatar === "string" ? o.avatar : "";
  const name = String(o.name || "");
  const path = typeof o.profilePath === "string" && /^\/p\/(sitter|walker)\/[A-Za-z0-9_-]+$/.test(o.profilePath) ? o.profilePath : `/p/${role}/${encodeURIComponent(id)}`;
  return {
    id, role, name, firstName: String(o.firstName || name.split(" ")[0] || ""), avatar: /^https?:\/\//.test(av) ? av : "",
    city: String(o.city || ""), rating: Number(o.rating) > 0 ? Number(o.rating) : 0, reviewsCount: Math.max(0, Number(o.reviewsCount) || 0),
    identityVerified: o.identityVerified === true, profilePath: path, video: videoOf0512(o),
  };
}
function entry655(x: unknown, atKey: string): ProfileEntry655 | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const role = o.providerRole === "walker" ? "walker" : o.providerRole === "sitter" ? "sitter" : null;
  const pid = String(o.providerId || "");
  if (!role || !pid) return null;
  const cands = Array.isArray(o.candidacies) ? (o.candidacies as Record<string, unknown>[]).map((c) => ({
    applicationId: String(c.applicationId || ""), postId: String(c.postId || ""),
    total: typeof c.total === "number" && c.total > 0 ? c.total : null, currency: pickCurrency667(c.currency), status: String(c.status || ""),
  })).filter((c) => c.applicationId) : [];
  return { providerId: pid, providerRole: role, at: typeof o[atKey] === "string" ? (o[atKey] as string) : null, provider: card655(o.provider, pid, role), candidacies: cands };
}
export const parseFavorites655 = (raw: unknown): ProfileEntry655[] => (Array.isArray((raw as { favorites?: unknown })?.favorites) ? ((raw as { favorites: unknown[] }).favorites.map((x) => entry655(x, "addedAt")).filter(Boolean) as ProfileEntry655[]) : []);
export const parseViewed655 = (raw: unknown): ProfileEntry655[] => (Array.isArray((raw as { viewed?: unknown })?.viewed) ? ((raw as { viewed: unknown[] }).viewed.map((x) => entry655(x, "viewedAt")).filter(Boolean) as ProfileEntry655[]) : []);
export async function getFavorites0512(detail = false): Promise<ProfileEntry655[]> {
  return parseFavorites655(await request(`/users/me/favorites${detail ? "?detail=1" : ""}`));
}
export async function addFavorite0512(providerId: string, providerRole: "sitter" | "walker"): Promise<void> {
  await request("/users/me/favorites", { method: "POST", body: JSON.stringify({ providerId, providerRole }) });
}
export async function removeFavorite0512(providerId: string): Promise<void> {
  await request(`/users/me/favorites/${encodeURIComponent(providerId)}`, { method: "DELETE" });
}
export async function getViewedProviders0512(): Promise<ProfileEntry655[]> {
  return parseViewed655(await request("/users/me/viewed-providers"));
}
/** Jamais bloquant : une vue non enregistrée ne doit rien casser. */
export async function markProviderViewed0512(providerRole: "sitter" | "walker", providerId: string, applicationId?: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(providerId)) return;
  try {
    await request("/users/me/viewed-providers", { method: "POST", body: JSON.stringify({ providerRole, providerId, ...(applicationId ? { applicationId } : {}) }) });
  } catch { /* rien */ }
}
// 661 (Daniel, 09/12) — « Vus récemment » : retirer un profil, tout effacer, annuler (mêmes routes que l'app).
// Les entrées renvoyées servent à « Annuler » (POST …/restore les remet à leur place). Ne touche jamais les préférés.
export type ViewedRemoved661 = { providerId: string; providerRole: "sitter" | "walker"; applicationId?: string | null; viewedAt?: string | null };
const removed661 = (raw: unknown): ViewedRemoved661[] => (Array.isArray((raw as { removed?: unknown })?.removed) ? (raw as { removed: Record<string, unknown>[] }).removed
  .filter((x) => x && typeof x === "object" && x.providerId)
  .map((x) => ({ providerId: String(x.providerId), providerRole: x.providerRole === "walker" ? "walker" : "sitter", applicationId: x.applicationId ? String(x.applicationId) : null, viewedAt: x.viewedAt ? String(x.viewedAt) : null })) : []);
export async function removeViewedProvider661(providerId: string, providerRole: "sitter" | "walker"): Promise<ViewedRemoved661[]> {
  return removed661(await request(`/users/me/viewed-providers/${encodeURIComponent(providerId)}?providerRole=${providerRole}`, { method: "DELETE" }));
}
export async function clearViewedProviders661(): Promise<ViewedRemoved661[]> {
  return removed661(await request("/users/me/viewed-providers?all=1", { method: "DELETE" }));
}
export async function restoreViewedProviders661(entries: ViewedRemoved661[]): Promise<void> {
  if (!entries.length) return;
  await request("/users/me/viewed-providers/restore", { method: "POST", body: JSON.stringify({ entries }) });
}

// ─── 667 — rencontre gratuite avant de réserver (backend/src/routes/preMeet667Routes.js ; lecture : lib/preMeet667) ───
let meetOn667: { at: number; on: boolean } | null = null;
/** L'interrupteur du serveur, relu au plus toutes les 5 minutes. Éteint, absent ou en panne : le site ne montre RIEN. */
export async function preMeetStatus667(): Promise<boolean> {
  if (meetOn667 && Date.now() - meetOn667.at < 300000) return meetOn667.on;
  try { const r = await request<{ enabled?: boolean }>("/pre-meet667/status"); meetOn667 = { at: Date.now(), on: r?.enabled === true }; } catch (e) {
    if (e instanceof ApiError && e.status === 404) meetOn667 = { at: Date.now(), on: false };
  }
  return meetOn667?.on === true;
}
export const getMeetConversation667 = (conversationId: string) => request<unknown>(`/pre-meet667/conversation/${encodeURIComponent(conversationId)}`);
export const proposeMeet667 = (conversationId: string, body: Record<string, unknown>) => request<{ meet?: unknown }>(`/pre-meet667/conversation/${encodeURIComponent(conversationId)}`, { method: "POST", body: JSON.stringify(body) });
export const actMeet667 = (meetId: string, action: "accept" | "decline" | "cancel" | "reschedule" | "outcome", body: Record<string, unknown> = {}) => request<{ meet?: unknown }>(`/pre-meet667/${encodeURIComponent(meetId)}/${action}`, { method: "POST", body: JSON.stringify(body) });
export const myMeets667 = () => request<{ items?: unknown[] }>("/pre-meet667/mine");

// ─── 676 — la conversation « HoPetSit » (contrat_equipe.md) : un fil privé entre la personne et l'équipe ───
export type TeamMsg676 = { id: string; from: "team" | "user"; text: string; createdAt: string };
export type TeamChat676 = { canWrite: boolean; hasMessages: boolean; unread: number; lastFrom: string; lastText: string; lastAt: string; maxLength: number; hasMore: boolean; messages: TeamMsg676[] };
/** null = éteint, ancien serveur (404) ou panne : le site n'affiche RIEN. */
export async function getTeamChat676(o: { resume?: boolean; before?: string } = {}): Promise<TeamChat676 | null> {
  try {
    const r = await request<Partial<TeamChat676> & { enabled?: boolean }>(`/team-chat${o.before ? `?before=${encodeURIComponent(o.before)}` : o.resume ? "?resume=1" : ""}`);
    if (r?.enabled !== true) return null;
    return {
      canWrite: r.canWrite === true, hasMessages: r.hasMessages === true, unread: Math.max(0, Number(r.unread) || 0), lastFrom: String(r.lastFrom || ""), lastText: String(r.lastText || ""), lastAt: String(r.lastAt || ""),
      maxLength: Number(r.maxLength) || 1000, hasMore: r.hasMore === true, messages: Array.isArray(r.messages) ? r.messages.filter((m) => !!m?.id) : [],
    };
  } catch { return null; }
}
/** `key` : tirée au hasard par message, GARDÉE pour un nouvel essai du même message (jamais de doublon). */
export const sendTeamChat676 = (text: string, key: string) => request<{ message: TeamMsg676 }>("/team-chat", { method: "POST", body: JSON.stringify({ text, key }) });
export async function readTeamChat676(): Promise<void> { try { await request("/team-chat/read", { method: "POST" }); } catch { /* relu à la prochaine ouverture */ } }
