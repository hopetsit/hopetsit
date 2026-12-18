// 667 (LEO, 17/12/2026) — rencontre gratuite : les mots de l'app (meet667.ts, généré) et ceux propres au site (on réserve et
// on paie ICI, pas « dans l'app »). 9 langues.
import type { Lang } from "./langs";
import { MEET667 } from "./meet667";
type S = { pay_note_owner: string; pay_note_provider: string; see: string; at: string; confirmed_s: string };
export const MEET_SITE_667: Record<Lang, S> = {
  fr: { pay_note_owner: "Pour garder le suivi, le code de remise et l'historique, réserve et paie sur HoPetSit.", pay_note_provider: "Payé sur HoPetSit : versement après le retour, avis et historique.", see: "Voir la rencontre", at: "{d} à {h}", confirmed_s: "Confirmée" },
  en: { pay_note_owner: "To keep tracking, the handover code and your history, book and pay on HoPetSit.", pay_note_provider: "Paid on HoPetSit: payout after the return, reviews and history.", see: "See the meet-up", at: "{d} at {h}", confirmed_s: "Confirmed" },
  es: { pay_note_owner: "Para conservar el seguimiento, el código de entrega y el historial, reserva y paga en HoPetSit.", pay_note_provider: "Pagado en HoPetSit: abono tras la devolución, opiniones e historial.", see: "Ver el encuentro", at: "{d} · {h}", confirmed_s: "Confirmado" },
  de: { pay_note_owner: "Damit Verfolgung, Übergabecode und Verlauf erhalten bleiben: auf HoPetSit buchen und bezahlen.", pay_note_provider: "Auf HoPetSit bezahlt: Auszahlung nach der Rückgabe, Bewertungen und Verlauf.", see: "Kennenlernen ansehen", at: "{d} um {h}", confirmed_s: "Bestätigt" },
  it: { pay_note_owner: "Per avere il monitoraggio, il codice di consegna e lo storico, prenota e paga su HoPetSit.", pay_note_provider: "Pagato su HoPetSit: versamento dopo la riconsegna, recensioni e storico.", see: "Vedi l'incontro", at: "{d} · {h}", confirmed_s: "Confermato" },
  pt: { pay_note_owner: "Para teres o acompanhamento, o código de entrega e o histórico, reserva e paga no HoPetSit.", pay_note_provider: "Pago no HoPetSit: transferência após a devolução, avaliações e histórico.", see: "Ver o encontro", at: "{d} · {h}", confirmed_s: "Confirmado" },
  ko: { pay_note_owner: "실시간 확인, 인계 코드, 이용 내역을 남기려면 HoPetSit에서 예약하고 결제하세요.", pay_note_provider: "HoPetSit 결제: 인계 완료 후 정산, 후기와 이용 내역 보관.", see: "만남 보기", at: "{d} {h}", confirmed_s: "확정" },
  ja: { pay_note_owner: "見守り、受け渡しコード、履歴を残すには、HoPetSit で予約してお支払いください。", pay_note_provider: "HoPetSit でのお支払い：お返しの後に入金、口コミと履歴も残ります。", see: "顔合わせを見る", at: "{d} {h}", confirmed_s: "確定" },
  pl: { pay_note_owner: "Aby mieć podgląd, kod przekazania i historię, rezerwuj i płać w HoPetSit.", pay_note_provider: "Opłacone w HoPetSit: wypłata po zwrocie, opinie i historia.", see: "Zobacz spotkanie", at: "{d}, {h}", confirmed_s: "Potwierdzone" },
};
export function m667(lang: string | null | undefined, key: string, vars?: Record<string, string | number>): string {
  const l = String(lang || "").toLowerCase().slice(0, 2) as Lang;
  let s = (MEET_SITE_667[l] as Record<string, string> | undefined)?.[key] ?? (MEET_SITE_667.fr as Record<string, string>)[key];
  const app = (MEET667[l] || MEET667.fr)[key] ?? MEET667.fr[key];
  if (app != null && !(key in MEET_SITE_667.fr)) s = app;
  s = s ?? key;
  // Français : « Payer », « rencontre ? » ne se coupent jamais en deux lignes.
  if (l === "fr") s = s.replace(/« /g, "«\u00a0").replace(/ ([»?!:;])/g, "\u00a0$1");
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
