// 657 — LOT « vitesse, réseau, connexion » : textes de l'envoi direct d'une
// vidéo de la galerie de l'animal (progression, annulation, erreurs).
// Tutoiement, phrases courtes, aucun émoji. 9 langues (portugais du Portugal).
//
// Ces textes sont lus par [perf657Text] (ci-dessous), qui choisit la langue
// de l'app tout seul : ils s'affichent donc traduits MÊME si ce paquet n'est
// pas encore fusionné dans `v565_i18n.dart`. Une fois fusionné, `.tr` marche
// aussi (mêmes clés).
import 'package:get/get.dart';

const Map<String, Map<String, String>> perf657I18n =
    <String, Map<String, String>>{
  'fr': <String, String>{
    'petvid657_sending': 'Envoi de la vidéo… {p} %',
    'petvid657_finishing': 'Presque fini, on range ta vidéo…',
    'petvid657_cancel': "Annuler l'envoi",
    'petvid657_cancelled': 'Envoi annulé.',
    'petvid657_too_big':
        'Cette vidéo est trop lourde : {mb} Mo au plus. Choisis-en une plus courte.',
    'petvid657_too_long':
        'Cette vidéo est trop longue : {n} secondes au plus.',
    'petvid657_stalled':
        "La connexion est trop lente ou s'est coupée. Réessaie, de préférence en Wi-Fi.",
    'petvid657_failed':
        "La vidéo n'a pas pu être envoyée. Réessaie dans un instant.",
    'petvid657_format':
        "Ce format de vidéo n'est pas accepté. Choisis une vidéo MP4 ou MOV.",
  },
  'en': <String, String>{
    'petvid657_sending': 'Sending your video… {p}%',
    'petvid657_finishing': 'Almost done, saving your video…',
    'petvid657_cancel': 'Cancel upload',
    'petvid657_cancelled': 'Upload cancelled.',
    'petvid657_too_big':
        'This video is too heavy: {mb} MB at most. Pick a shorter one.',
    'petvid657_too_long': 'This video is too long: {n} seconds at most.',
    'petvid657_stalled':
        'The connection is too slow or dropped. Try again, ideally on Wi-Fi.',
    'petvid657_failed': "Your video couldn't be sent. Try again in a moment.",
    'petvid657_format':
        "This video format isn't accepted. Pick an MP4 or MOV video.",
  },
  'es': <String, String>{
    'petvid657_sending': 'Enviando tu vídeo… {p} %',
    'petvid657_finishing': 'Casi listo, guardando tu vídeo…',
    'petvid657_cancel': 'Cancelar el envío',
    'petvid657_cancelled': 'Envío cancelado.',
    'petvid657_too_big':
        'Este vídeo pesa demasiado: {mb} MB como máximo. Elige uno más corto.',
    'petvid657_too_long':
        'Este vídeo es demasiado largo: {n} segundos como máximo.',
    'petvid657_stalled':
        'La conexión es demasiado lenta o se ha cortado. Inténtalo de nuevo, mejor con wifi.',
    'petvid657_failed':
        'No se ha podido enviar tu vídeo. Inténtalo de nuevo en un momento.',
    'petvid657_format':
        'Este formato de vídeo no se acepta. Elige un vídeo MP4 o MOV.',
  },
  'de': <String, String>{
    'petvid657_sending': 'Dein Video wird gesendet … {p} %',
    'petvid657_finishing': 'Fast fertig, dein Video wird gespeichert …',
    'petvid657_cancel': 'Senden abbrechen',
    'petvid657_cancelled': 'Senden abgebrochen.',
    'petvid657_too_big':
        'Dieses Video ist zu groß: höchstens {mb} MB. Wähle ein kürzeres.',
    'petvid657_too_long':
        'Dieses Video ist zu lang: höchstens {n} Sekunden.',
    'petvid657_stalled':
        'Die Verbindung ist zu langsam oder wurde unterbrochen. Versuch es noch einmal, am besten im WLAN.',
    'petvid657_failed':
        'Dein Video konnte nicht gesendet werden. Versuch es gleich noch einmal.',
    'petvid657_format':
        'Dieses Videoformat wird nicht unterstützt. Wähle ein MP4- oder MOV-Video.',
  },
  'it': <String, String>{
    'petvid657_sending': 'Invio del tuo video… {p} %',
    'petvid657_finishing': 'Quasi fatto, salviamo il tuo video…',
    'petvid657_cancel': "Annulla l'invio",
    'petvid657_cancelled': 'Invio annullato.',
    'petvid657_too_big':
        'Questo video è troppo pesante: {mb} MB al massimo. Scegline uno più corto.',
    'petvid657_too_long':
        'Questo video è troppo lungo: {n} secondi al massimo.',
    'petvid657_stalled':
        'La connessione è troppo lenta o si è interrotta. Riprova, meglio con il Wi-Fi.',
    'petvid657_failed':
        'Non è stato possibile inviare il tuo video. Riprova tra un attimo.',
    'petvid657_format':
        'Questo formato video non è accettato. Scegli un video MP4 o MOV.',
  },
  'pt': <String, String>{
    'petvid657_sending': 'A enviar o teu vídeo… {p} %',
    'petvid657_finishing': 'Quase pronto, a guardar o teu vídeo…',
    'petvid657_cancel': 'Cancelar o envio',
    'petvid657_cancelled': 'Envio cancelado.',
    'petvid657_too_big':
        'Este vídeo é demasiado pesado: {mb} MB no máximo. Escolhe um mais curto.',
    'petvid657_too_long':
        'Este vídeo é demasiado longo: {n} segundos no máximo.',
    'petvid657_stalled':
        'A ligação está demasiado lenta ou caiu. Tenta de novo, de preferência com Wi-Fi.',
    'petvid657_failed':
        'Não foi possível enviar o teu vídeo. Tenta de novo daqui a pouco.',
    'petvid657_format':
        'Este formato de vídeo não é aceite. Escolhe um vídeo MP4 ou MOV.',
  },
  'ko': <String, String>{
    'petvid657_sending': '동영상 보내는 중… {p}%',
    'petvid657_finishing': '거의 다 됐어, 동영상을 저장하고 있어…',
    'petvid657_cancel': '전송 취소',
    'petvid657_cancelled': '전송을 취소했어.',
    'petvid657_too_big': '동영상 용량이 너무 커. 최대 {mb}MB까지 가능해. 더 짧은 걸 골라 줘.',
    'petvid657_too_long': '동영상이 너무 길어. 최대 {n}초까지 가능해.',
    'petvid657_stalled': '연결이 너무 느리거나 끊겼어. 가능하면 Wi-Fi에서 다시 시도해 줘.',
    'petvid657_failed': '동영상을 보내지 못했어. 잠시 후 다시 시도해 줘.',
    'petvid657_format': '지원하지 않는 동영상 형식이야. MP4나 MOV 동영상을 골라 줘.',
  },
  'ja': <String, String>{
    'petvid657_sending': '動画を送信中… {p}%',
    'petvid657_finishing': 'もう少しだよ、動画を保存しているよ…',
    'petvid657_cancel': '送信をキャンセル',
    'petvid657_cancelled': '送信をキャンセルしたよ。',
    'petvid657_too_big': 'この動画は大きすぎるよ。{mb}MBまでにしてね。もっと短い動画を選んでね。',
    'petvid657_too_long': 'この動画は長すぎるよ。{n}秒までにしてね。',
    'petvid657_stalled': '通信が遅いか、切れてしまったよ。できればWi-Fiでもう一度試してね。',
    'petvid657_failed': '動画を送信できなかったよ。少ししてからもう一度試してね。',
    'petvid657_format': 'この動画形式は使えないよ。MP4かMOVの動画を選んでね。',
  },
  'pl': <String, String>{
    'petvid657_sending': 'Wysyłanie filmu… {p}%',
    'petvid657_finishing': 'Prawie gotowe, zapisujemy twój film…',
    'petvid657_cancel': 'Anuluj wysyłanie',
    'petvid657_cancelled': 'Wysyłanie anulowane.',
    'petvid657_too_big':
        'Ten film jest za ciężki: najwyżej {mb} MB. Wybierz krótszy.',
    'petvid657_too_long': 'Ten film jest za długi: najwyżej {n} sekund.',
    'petvid657_stalled':
        'Połączenie jest zbyt wolne albo zostało przerwane. Spróbuj ponownie, najlepiej przez Wi-Fi.',
    'petvid657_failed':
        'Nie udało się wysłać twojego filmu. Spróbuj ponownie za chwilę.',
    'petvid657_format':
        'Ten format filmu nie jest obsługiwany. Wybierz film MP4 lub MOV.',
  },
};

/// Texte [key] dans la langue [lang] (défaut : celle de l'app), repli sur
/// l'anglais puis le français. Ne dépend pas de la fusion dans GetX.
String perf657Text(String key, {String? lang}) {
  final String code = (lang ?? Get.locale?.languageCode ?? 'en').toLowerCase();
  return perf657I18n[code]?[key] ??
      perf657I18n['en']?[key] ??
      perf657I18n['fr']?[key] ??
      key;
}
