"use client";

// 09/12/2026 — « Mon compte bancaire » sur le site (même logique que l'app,
// IbanSetupScreen) : on choisit d'abord le PAYS DE LA BANQUE, puis seuls les
// champs de ce pays s'affichent — IBAN dans l'espace SEPA, ABA + compte aux
// États-Unis, code banque + compte en Corée, banque + agence + compte au
// Japon, sort code au Royaume-Uni, etc. Validation immédiate ; le serveur
// revalide et renvoie un code par champ (mêmes messages).

import { useEffect, useMemo, useState } from "react";
import type { Lang } from "@/lib/i18n/langs";
import { b0912 } from "@/lib/i18n/bank0912";
import {
  ApiError,
  deleteMyIban,
  getBankFields,
  getMyIban,
  IbanInfo,
  saveMyBankAccount,
} from "@/lib/api";
import {
  BankField,
  buildBody,
  defaultCurrency,
  flag,
  schemeFor,
  SUPPORTED_COUNTRIES,
  validateField,
  validateHolder,
  validatePostcode,
} from "@/lib/bankAccount0912";
import { colon667 } from "@/lib/fmt667";

type Props = { lang: Lang; roleColor: string; defaultHolder?: string };

const DIGIT_POSTCODES = ["US", "KR", "AU", "JP"];

export function BankAccountSection0912({ lang, roleColor, defaultHolder }: Props) {
  const t = (k: string, vars?: Record<string, string | number>) => b0912(lang, k, vars);

  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState<IbanInfo | null>(null);
  const [country, setCountry] = useState("FR");
  const [preferIban, setPreferIban] = useState(false);
  const [walletCurrency, setWalletCurrency] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [holder, setHolder] = useState(defaultHolder || "");
  const [values, setValues] = useState<Record<string, string>>({});
  const [addr, setAddr] = useState({ street: "", city: "", state: "", postcode: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const scheme = useMemo(() => schemeFor(country, preferIban), [country, preferIban]);
  const localScheme = useMemo(() => schemeFor(country), [country]);

  useEffect(() => {
    (async () => {
      const [ib, bf] = await Promise.all([
        getMyIban().catch(() => null),
        getBankFields().catch(() => null),
      ]);
      let c = "";
      if (ib && (ib.bankAccountMasked || ib.ibanNumberMasked || ib.ibanLast4)) {
        setSaved(ib);
        c = (ib.bankCountry || "").toUpperCase();
        if (ib.ibanHolder) setHolder(ib.ibanHolder);
        if (ib.accountCategory) setValues((v) => ({ ...v, accountCategory: ib.accountCategory || "" }));
        if (ib.bankAccountType === "iban" && c === "GB") setPreferIban(true);
      }
      if (bf) {
        if (!c) c = (bf.defaultCountry || "").toUpperCase();
        setWalletCurrency((bf.walletCurrency || "").toUpperCase());
        if (bf.prefill) {
          setAddr({
            street: bf.prefill.street || "",
            city: bf.prefill.city || "",
            state: (bf.prefill.state || "").toUpperCase(),
            postcode: bf.prefill.postcode || "",
          });
        }
      }
      if (!SUPPORTED_COUNTRIES.includes(c)) c = "FR";
      setCountry(c);
      const s = schemeFor(c, ib?.bankAccountType === "iban" && c === "GB");
      const savedCur = (ib?.bankAccountCurrency || "").toUpperCase();
      setCurrency(savedCur && s.currencies.includes(savedCur) ? savedCur : defaultCurrency(s, bf?.walletCurrency));
      setLoading(false);
    })();
  }, []);

  function changeCountry(c: string) {
    setCountry(c);
    setPreferIban(false);
    setValues({});
    setTouched({});
    setServerErrors({});
    setSubmitted(false);
    setCurrency(defaultCurrency(schemeFor(c), walletCurrency));
  }

  function changeGbMode(iban: boolean) {
    setPreferIban(iban);
    setServerErrors({});
    const s = schemeFor(country, iban);
    if (!s.currencies.includes(currency)) setCurrency(defaultCurrency(s, walletCurrency));
  }

  function errText(code: string, fd?: BankField): string {
    if (code === "length" && fd) {
      return fd.min > 0 && fd.min === fd.max
        ? t("bank0912_err_length_exact", { n: fd.max })
        : t("bank0912_err_length_range", { min: fd.min || 1, max: fd.max });
    }
    if (code === "iban_country_mismatch") return t("bank0912_err_iban_country_mismatch", { cc: country });
    const k = `bank0912_err_${code}`;
    const s = t(k);
    return s === k ? t("bank0912_fix_errors") : s;
  }

  const needsAddress = scheme.scheme !== "iban" && scheme.addressRequired;

  // Erreurs locales (validation immédiate), puis celles du serveur.
  const localErrors = useMemo(() => {
    const e: Record<string, string> = {};
    const h = validateHolder(holder, scheme);
    if (h) e.accountHolder = h;
    for (const fd of scheme.fields) {
      const c = validateField(fd, values[fd.key] || "", country);
      if (c) e[fd.key] = c;
    }
    if (needsAddress) {
      if (!addr.street.trim()) e["address.street"] = "required";
      if (!addr.city.trim()) e["address.city"] = "required";
      if (scheme.stateRequired) {
        if (!addr.state) e["address.state"] = "required";
        else if (!scheme.states.includes(addr.state)) e["address.state"] = "state_invalid";
      }
      const p = validatePostcode(country, addr.postcode, true);
      if (p) e["address.postcode"] = p;
    }
    return e;
  }, [holder, scheme, values, country, addr, needsAddress]);

  function shownError(key: string, fd?: BankField): string | null {
    if (serverErrors[key]) return errText(serverErrors[key], fd);
    if (!(touched[key] || submitted)) return null;
    // Champ facultatif vide (BIC) : pas d'erreur.
    const c = localErrors[key];
    return c ? errText(c, fd) : null;
  }

  function touch(key: string) {
    setTouched((x) => ({ ...x, [key]: true }));
    if (serverErrors[key]) setServerErrors((s) => { const n = { ...s }; delete n[key]; return n; });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setNotice(null);
    if (Object.keys(localErrors).length > 0) {
      setNotice({ ok: false, text: t("bank0912_fix_errors") });
      return;
    }
    setSaving(true);
    try {
      const body = buildBody(scheme, holder, currency, values, needsAddress ? addr : null);
      const res = await saveMyBankAccount(body);
      setSaved({
        ...res,
        bankCountry: res.bankCountry || country,
        bankAccountCurrency: res.bankAccountCurrency || currency,
        bankAccountMasked: res.bankAccountMasked || res.ibanNumberMasked,
      });
      setValues((v): Record<string, string> => (v.accountCategory ? { accountCategory: v.accountCategory } : {}));
      setTouched({});
      setSubmitted(false);
      setNotice({ ok: true, text: res.beneficiarySynced === false ? t("bank0912_partial") : t("bank0912_saved_ok") });
    } catch (err) {
      const details = err instanceof ApiError ? (err.details as { errors?: Record<string, string> } | undefined) : undefined;
      if (err instanceof ApiError && err.status === 400 && details?.errors && Object.keys(details.errors).length) {
        setServerErrors(details.errors);
        setNotice({ ok: false, text: t("bank0912_fix_errors") });
      } else {
        setNotice({ ok: false, text: t("bank0912_save_failed") });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm(t("bank0912_delete_confirm"))) return;
    try {
      await deleteMyIban();
      setSaved(null);
      setValues({});
      setNotice(null);
    } catch {
      setNotice({ ok: false, text: t("bank0912_save_failed") });
    }
  }

  const inputCls = (bad: boolean, mono = false) =>
    `w-full rounded-xl border px-3 py-2 text-sm ${mono ? "font-mono " : ""}${
      bad ? "border-red-400" : "border-line-strong"
    } focus:border-${roleColor} focus:outline-none focus:ring-2 focus:ring-${roleColor}/20`;
  const labelCls = "mb-1 block text-[14px] font-bold text-ink";
  const pill = (on: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs font-semibold ${
      on ? `border-${roleColor} bg-${roleColor} text-white` : "border-line-strong bg-white text-ink"
    }`;
  const help = (s: string) => <span className="mt-1 block text-xs text-ink-muted">{s}</span>;
  const err = (s: string | null) => (s ? <span className="mt-1 block text-xs font-semibold text-red-600">{s}</span> : null);

  function helpFor(fd: BankField): string {
    if (fd.key === "iban") return t("bank0912_iban_help", { cc: country });
    if (fd.key === "accountNumber") return t(`bank0912_accountNumber_help_${country}`);
    if (fd.key === "bankCode") return t(`bank0912_bankCode_help_${country}`);
    return t(`bank0912_${fd.key}_help`);
  }

  const savedSub = saved
    ? [saved.bankCountry ? `${flag(saved.bankCountry)} ${t(`bank0912_country_${saved.bankCountry}`)}` : "", saved.bankAccountCurrency || ""]
        .filter(Boolean)
        .join(" · ")
    : "";
  const savedMasked = saved ? saved.bankAccountMasked || saved.ibanNumberMasked || (saved.ibanLast4 ? `•••• ${saved.ibanLast4}` : "") : "";
  const selectField = scheme.fields.find((x) => x.kind === "select");

  return (
    <section className="mt-6 rounded-3xl bg-white p-6 shadow-card">
      <h2 className="text-lg font-bold text-ink">{t("bank0912_title")}</h2>
      <p className="mt-1 text-xs text-ink-muted">{t("bank0912_info")}</p>

      {loading ? (
        <p className="mt-4 text-sm text-ink-muted">…</p>
      ) : (
        <>
          {saved && savedMasked && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-bg-soft px-4 py-3 text-sm">
              <div>
                <div className="font-semibold text-ink">{saved.ibanHolder || "—"}</div>
                <div className="font-mono text-xs text-ink-muted">{savedMasked}</div>
                {savedSub && <div className="text-xs text-ink-muted">{savedSub}</div>}
                <div className={`mt-1 text-xs font-semibold ${saved.ibanVerified ? "text-green-600" : "text-amber-600"}`}>
                  {saved.ibanVerified ? t("bank0912_status_verified") : t("bank0912_status_pending")}
                </div>
                <div className="mt-1 text-xs text-ink-muted">{t("bank0912_replace_hint")}</div>
              </div>
              <button
                type="button"
                onClick={handleDelete}
                className="shrink-0 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                {t("bank0912_delete")}
              </button>
            </div>
          )}

          <form onSubmit={handleSave} noValidate className="mt-5 space-y-4">
            <label className="block">
              <span className={labelCls}>{t("bank0912_country_label")}</span>
              <select
                value={country}
                onChange={(e) => changeCountry(e.target.value)}
                className={inputCls(false)}
              >
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {flag(c)} {t(`bank0912_country_${c}`)}
                  </option>
                ))}
              </select>
              {help(t("bank0912_country_help"))}
            </label>

            {localScheme.ibanAlternative && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className={pill(!preferIban)} onClick={() => changeGbMode(false)}>
                  {t("bank0912_gb_local")}
                </button>
                <button type="button" className={pill(preferIban)} onClick={() => changeGbMode(true)}>
                  {t("bank0912_gb_iban")}
                </button>
              </div>
            )}

            <label className="block">
              <span className={labelCls}>{t("bank0912_holder_label")}</span>
              <input
                type="text"
                value={holder}
                onChange={(e) => { setHolder(e.target.value); touch("accountHolder"); }}
                placeholder={t("bank0912_holder_hint")}
                autoComplete="name"
                className={inputCls(!!shownError("accountHolder"))}
              />
              {err(shownError("accountHolder"))}
              {scheme.holderScript === "latin_or_katakana" && scheme.scheme !== "iban" && help(t("bank0912_holder_help_jp"))}
            </label>

            {scheme.fields.filter((x) => x.kind !== "select").map((fd) => {
              const digits = fd.kind === "digits";
              const e = shownError(fd.key, fd);
              return (
                <label key={`${country}-${fd.key}`} className="block">
                  <span className={labelCls}>{t(`bank0912_${fd.key}_label`)}</span>
                  <input
                    type="text"
                    inputMode={digits ? "numeric" : "text"}
                    autoComplete="off"
                    value={values[fd.key] || ""}
                    onChange={(ev) => {
                      const v = fd.kind === "iban" || fd.key === "bic" ? ev.target.value.toUpperCase() : ev.target.value;
                      setValues((x) => ({ ...x, [fd.key]: v }));
                      touch(fd.key);
                    }}
                    placeholder={
                      fd.kind === "iban"
                        ? saved?.bankCountry === country && savedMasked ? savedMasked : `${country}…`
                        : undefined
                    }
                    className={inputCls(!!e, true)}
                  />
                  {err(e)}
                  {help(helpFor(fd))}
                </label>
              );
            })}

            {selectField && (
              <div>
                <span className={labelCls}>{t("bank0912_accountCategory_label")}</span>
                <div className="flex flex-wrap gap-2">
                  {(selectField.options || []).map((o) => (
                    <button
                      key={o}
                      type="button"
                      className={pill(values.accountCategory === o)}
                      onClick={() => { setValues((x) => ({ ...x, accountCategory: o })); touch("accountCategory"); }}
                    >
                      {t(`bank0912_cat_${o}`)}
                    </button>
                  ))}
                </div>
                {err(shownError("accountCategory", selectField))}
              </div>
            )}

            {scheme.currencies.length > 1 ? (
              <div>
                <span className={labelCls}>{t("bank0912_currency_label")}</span>
                <div className="flex flex-wrap gap-2">
                  {scheme.currencies.map((c) => (
                    <button key={c} type="button" className={pill(currency === c)} onClick={() => setCurrency(c)}>
                      {c}
                    </button>
                  ))}
                </div>
                {err(serverErrors.accountCurrency ? errText(serverErrors.accountCurrency) : null)}
                {help(t("bank0912_currency_help"))}
              </div>
            ) : (
              help(`${t("bank0912_currency_label")}${colon667(lang)}${scheme.currencies[0]}`)
            )}

            {country === "JP" && scheme.scheme !== "iban" && help(t("bank0912_jp_note"))}

            {needsAddress && (
              <div className="space-y-4 rounded-xl border border-line p-4">
                <div>
                  <span className="text-sm font-bold text-ink">{t("bank0912_section_address")}</span>
                  {help(t("bank0912_address_help"))}
                </div>
                <label className="block">
                  <span className={labelCls}>{t("bank0912_street_label")}</span>
                  <input
                    type="text"
                    value={addr.street}
                    autoComplete="street-address"
                    onChange={(e) => { setAddr((a) => ({ ...a, street: e.target.value })); touch("address.street"); }}
                    className={inputCls(!!shownError("address.street"))}
                  />
                  {err(shownError("address.street"))}
                </label>
                <label className="block">
                  <span className={labelCls}>{t("bank0912_city_label")}</span>
                  <input
                    type="text"
                    value={addr.city}
                    autoComplete="address-level2"
                    onChange={(e) => { setAddr((a) => ({ ...a, city: e.target.value })); touch("address.city"); }}
                    className={inputCls(!!shownError("address.city"))}
                  />
                  {err(shownError("address.city"))}
                </label>
                {scheme.stateRequired && (
                  <label className="block">
                    <span className={labelCls}>{t(`bank0912_state_${country}`)}</span>
                    <select
                      value={addr.state}
                      onChange={(e) => { setAddr((a) => ({ ...a, state: e.target.value })); touch("address.state"); }}
                      className={inputCls(!!shownError("address.state"))}
                    >
                      <option value="">{t("bank0912_state_pick")}</option>
                      {scheme.states.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {err(shownError("address.state"))}
                  </label>
                )}
                <label className="block">
                  <span className={labelCls}>{t("bank0912_postcode_label")}</span>
                  <input
                    type="text"
                    inputMode={DIGIT_POSTCODES.includes(country) ? "numeric" : "text"}
                    value={addr.postcode}
                    autoComplete="postal-code"
                    onChange={(e) => { setAddr((a) => ({ ...a, postcode: e.target.value })); touch("address.postcode"); }}
                    className={inputCls(!!shownError("address.postcode"))}
                  />
                  {err(shownError("address.postcode"))}
                </label>
              </div>
            )}

            {notice && (
              <div className={`rounded-xl px-3 py-2 text-xs ${notice.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                {notice.text}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className={`rounded-full bg-${roleColor} px-5 py-2 text-sm font-semibold text-white disabled:opacity-60`}
            >
              {saving ? t("bank0912_saving") : saved ? t("bank0912_update") : t("bank0912_save")}
            </button>
            <p className="text-xs text-ink-muted">{t("bank0912_security")}</p>
          </form>
        </>
      )}
    </section>
  );
}
