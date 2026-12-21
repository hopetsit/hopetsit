// 21/12/2026 (FLO) — retrait qui attend le règlement Airwallex : l'argent du propriétaire n'est pas encore réglé,
// le virement part tout seul vers la date prévue (GET /wallet → nextTransferAt). Même texte que l'app (m2112_w_planned).
const V2112: Record<string, { planned: string; why: string }> = {
  fr: { planned: "Virement prévu vers le {date}", why: "L'argent du propriétaire est en cours de règlement, le virement part tout seul." },
  en: { planned: "Transfer planned around {date}", why: "The owner's payment is still settling, the transfer will go out on its own." },
  es: { planned: "Transferencia prevista hacia el {date}", why: "El pago del propietario aún se está liquidando, la transferencia saldrá sola." },
  de: { planned: "Überweisung geplant um den {date}", why: "Die Zahlung des Halters wird noch abgewickelt, die Überweisung geht automatisch raus." },
  it: { planned: "Bonifico previsto verso il {date}", why: "Il pagamento del proprietario è ancora in regolamento, il bonifico partirà da solo." },
  pt: { planned: "Transferência prevista por volta de {date}", why: "O pagamento do dono ainda está a ser liquidado, a transferência sai sozinha." },
  ko: { planned: "{date}경 송금 예정", why: "보호자의 결제가 아직 정산 중이에요. 송금은 자동으로 진행돼요." },
  ja: { planned: "{date}頃に振込予定", why: "飼い主のお支払いはまだ精算中です。振込は自動で行われます。" },
  pl: { planned: "Przelew planowany około {date}", why: "Płatność właściciela jest jeszcze rozliczana, przelew wyjdzie automatycznie." },
};

export function virement2112(lang: string | null | undefined, key: "planned" | "why", date = ""): string {
  const d = V2112[String(lang || "fr")] || V2112.en;
  return d[key].split("{date}").join(date);
}
