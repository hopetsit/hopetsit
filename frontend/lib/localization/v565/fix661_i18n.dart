// 661 (ZOE, contrôle phase 3 du 10-11/12/2026) — textes des corrections du
// parcours « demande → accord → paiement ». 9 langues, tutoiement en français.
//
// Ce paquet est le DERNIER de `v565Packs` : il remplace aussi trois libellés
// des fichiers de base (`translations/*.dart`) pour qu'UN seul nom désigne
// les frais partout dans l'app — « Frais de service » (consigne de Daniel) :
//   · booking_agreement_platform_fee_label (fiche « Accord de réservation »,
//     avant « Frais de plateforme ») ;
//   · earnings_fee_label (« Mes gains » du prestataire, avant « Frais ») ;
//   · send_request_commission_label (demande envoyée à un prestataire, avant
//     « Commission HoPetSit (20 %) »).
// Mêmes mots que `price661_row_fee` / `pay661_fee` / `m0812_fee_plain`.
const Map<String, Map<String, String>> fix661I18n = <String, Map<String, String>>{
  'fr': <String, String>{
    'fix661_what_position': "ta position : appuie sur « Utiliser ma position »",
    'fix661_position_required': "Appuie sur « Utiliser ma position » (ou indique ton code postal).",
    'fix661_offer_between': "Choisis un montant entre {min} et {max}.",
    'booking_agreement_platform_fee_label': "Frais de service",
    'earnings_fee_label': "Frais de service",
    'send_request_commission_label': "Frais de service (@percent %)",
  },
  'en': <String, String>{
    'fix661_what_position': "your location: tap “Use my location”",
    'fix661_position_required': "Tap “Use my location” (or enter your postal code).",
    'fix661_offer_between': "Choose an amount between {min} and {max}.",
    'booking_agreement_platform_fee_label': "Service fee",
    'earnings_fee_label': "Service fee",
    'send_request_commission_label': "Service fee (@percent%)",
  },
  'es': <String, String>{
    'fix661_what_position': "tu ubicación: toca «Usar mi ubicación»",
    'fix661_position_required': "Toca «Usar mi ubicación» (o indica tu código postal).",
    'fix661_offer_between': "Elige un importe entre {min} y {max}.",
    'booking_agreement_platform_fee_label': "Gastos de servicio",
    'earnings_fee_label': "Gastos de servicio",
    'send_request_commission_label': "Gastos de servicio (@percent %)",
  },
  'de': <String, String>{
    'fix661_what_position': "dein Standort: tippe auf „Meinen Standort verwenden“",
    'fix661_position_required': "Tippe auf „Meinen Standort verwenden“ (oder gib deine Postleitzahl ein).",
    'fix661_offer_between': "Wähle einen Betrag zwischen {min} und {max}.",
    'booking_agreement_platform_fee_label': "Servicegebühr",
    'earnings_fee_label': "Servicegebühr",
    'send_request_commission_label': "Servicegebühr (@percent %)",
  },
  'it': <String, String>{
    'fix661_what_position': "la tua posizione: tocca «Usa la mia posizione»",
    'fix661_position_required': "Tocca «Usa la mia posizione» (o indica il tuo CAP).",
    'fix661_offer_between': "Scegli un importo tra {min} e {max}.",
    'booking_agreement_platform_fee_label': "Costi di servizio",
    'earnings_fee_label': "Costi di servizio",
    'send_request_commission_label': "Costi di servizio (@percent %)",
  },
  'pt': <String, String>{
    'fix661_what_position': "a tua localização: toca em «Usar a minha localização»",
    'fix661_position_required': "Toca em «Usar a minha localização» (ou indica o teu código postal).",
    'fix661_offer_between': "Escolhe um valor entre {min} e {max}.",
    'booking_agreement_platform_fee_label': "Taxa de serviço",
    'earnings_fee_label': "Taxa de serviço",
    'send_request_commission_label': "Taxa de serviço (@percent %)",
  },
  'ko': <String, String>{
    'fix661_what_position': "내 위치: '내 위치 사용'을 눌러 줘",
    'fix661_position_required': "'내 위치 사용'을 눌러 줘 (또는 우편번호를 입력해 줘).",
    'fix661_offer_between': "{min}에서 {max} 사이의 금액을 골라 줘.",
    'booking_agreement_platform_fee_label': "서비스 수수료",
    'earnings_fee_label': "서비스 수수료",
    'send_request_commission_label': "서비스 수수료 (@percent%)",
  },
  'ja': <String, String>{
    'fix661_what_position': "現在地：「現在地を使う」をタップ",
    'fix661_position_required': "「現在地を使う」をタップしてください（または郵便番号を入力）。",
    'fix661_offer_between': "{min}〜{max}の金額を選んでください。",
    'booking_agreement_platform_fee_label': "サービス手数料",
    'earnings_fee_label': "サービス手数料",
    'send_request_commission_label': "サービス手数料（@percent%）",
  },
  'pl': <String, String>{
    'fix661_what_position': "twoja lokalizacja: stuknij „Użyj mojej lokalizacji”",
    'fix661_position_required': "Stuknij „Użyj mojej lokalizacji” (albo wpisz kod pocztowy).",
    'fix661_offer_between': "Wybierz kwotę od {min} do {max}.",
    'booking_agreement_platform_fee_label': "Opłata serwisowa",
    'earnings_fee_label': "Opłata serwisowa",
    'send_request_commission_label': "Opłata serwisowa (@percent%)",
  },
};
