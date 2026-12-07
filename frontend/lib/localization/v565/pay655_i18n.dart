// 655 (PAM) — « réserver, payer plus tard » : l'échéance sur la carte de la
// réservation et dans l'accord (serveur 87f0e3c7 : `payLater2211View.deadline`
// sur /bookings/my et /bookings/:id). Côté gardien / promeneur :
// « Paiement attendu avant le … » (ce n'est pas lui qui paie). {date} = « lun. 7 déc. 19:39 ».
const Map<String, Map<String, String>> pay655I18n = {
  'fr': {'pay655_due': 'À payer avant le {date}', 'pay655_due_provider': 'Paiement attendu avant le {date}'},
  'en': {'pay655_due': 'Pay before {date}', 'pay655_due_provider': 'Payment expected before {date}'},
  'es': {'pay655_due': 'Paga antes del {date}', 'pay655_due_provider': 'Pago esperado antes del {date}'},
  'de': {'pay655_due': 'Zahlen bis {date}', 'pay655_due_provider': 'Zahlung erwartet bis {date}'},
  'it': {'pay655_due': 'Da pagare entro il {date}', 'pay655_due_provider': 'Pagamento atteso entro il {date}'},
  'pt': {'pay655_due': 'Paga até {date}', 'pay655_due_provider': 'Pagamento esperado até {date}'},
  'pl': {'pay655_due': 'Zapłać do {date}', 'pay655_due_provider': 'Płatność oczekiwana do {date}'},
  'ko': {'pay655_due': '{date}까지 결제하세요', 'pay655_due_provider': '{date}까지 결제 예정'},
  'ja': {'pay655_due': '{date}までにお支払いください', 'pay655_due_provider': '{date}までにお支払い予定'},
};
