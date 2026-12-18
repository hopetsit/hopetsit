// 667 (LEO, 17/12/2026) — les cinq phrases d'erreur communes, en 9 langues, dans leur propre petit fichier : lib/api.ts les
// charge sur toutes les pages (le reste des mots du lot est dans us667.ts, chargé seulement là où il sert).
export type ErrKey667 = "err_network" | "err_image_type" | "err_image_size" | "err_generic" | "err_send";
export const ERR667: Record<string, Record<ErrKey667, string>> = {
  fr: { err_network: "Pas de connexion. Vérifie ton réseau, puis réessaie.", err_image_type: "Choisis une image (photo JPG ou PNG).", err_image_size: "Cette image est trop lourde : 10 Mo au maximum.", err_generic: "Ça n'a pas marché. Réessaie.", err_send: "Ton message n'est pas parti. Réessaie." },
  en: { err_network: "No connection. Check your network, then try again.", err_image_type: "Pick an image (JPG or PNG photo).", err_image_size: "This image is too large: 10 MB maximum.", err_generic: "Something went wrong. Try again.", err_send: "Your message wasn't sent. Try again." },
  es: { err_network: "Sin conexión. Comprueba tu red e inténtalo de nuevo.", err_image_type: "Elige una imagen (foto JPG o PNG).", err_image_size: "Esta imagen pesa demasiado: 10 MB como máximo.", err_generic: "No ha funcionado. Inténtalo de nuevo.", err_send: "Tu mensaje no se ha enviado. Inténtalo de nuevo." },
  de: { err_network: "Keine Verbindung. Prüfe dein Netz und versuch es noch einmal.", err_image_type: "Wähle ein Bild (Foto als JPG oder PNG).", err_image_size: "Dieses Bild ist zu groß: höchstens 10 MB.", err_generic: "Das hat nicht geklappt. Versuch es noch einmal.", err_send: "Deine Nachricht wurde nicht gesendet. Versuch es noch einmal." },
  it: { err_network: "Nessuna connessione. Controlla la rete e riprova.", err_image_type: "Scegli un'immagine (foto JPG o PNG).", err_image_size: "Questa immagine è troppo pesante: massimo 10 MB.", err_generic: "Non ha funzionato. Riprova.", err_send: "Il tuo messaggio non è partito. Riprova." },
  pt: { err_network: "Sem ligação. Verifica a tua rede e tenta de novo.", err_image_type: "Escolhe uma imagem (foto JPG ou PNG).", err_image_size: "Esta imagem é demasiado pesada: 10 MB no máximo.", err_generic: "Não resultou. Tenta de novo.", err_send: "A tua mensagem não foi enviada. Tenta de novo." },
  ko: { err_network: "연결이 안 돼요. 네트워크를 확인하고 다시 시도해 주세요.", err_image_type: "이미지를 선택해 주세요 (JPG 또는 PNG 사진).", err_image_size: "이미지가 너무 커요: 최대 10MB예요.", err_generic: "잘 안 됐어요. 다시 시도해 주세요.", err_send: "메시지가 전송되지 않았어요. 다시 시도해 주세요." },
  ja: { err_network: "接続できません。ネットワークを確認して、もう一度お試しください。", err_image_type: "画像（JPG または PNG の写真）を選んでください。", err_image_size: "画像が大きすぎます（最大 10 MB）。", err_generic: "うまくいきませんでした。もう一度お試しください。", err_send: "メッセージを送信できませんでした。もう一度お試しください。" },
  pl: { err_network: "Brak połączenia. Sprawdź sieć i spróbuj ponownie.", err_image_type: "Wybierz obraz (zdjęcie JPG lub PNG).", err_image_size: "Ten obraz jest za duży: maksymalnie 10 MB.", err_generic: "Nie udało się. Spróbuj ponownie.", err_send: "Twoja wiadomość nie została wysłana. Spróbuj ponownie." },
};
export function e667(lang: string | null | undefined, key: ErrKey667): string {
  return (ERR667[String(lang || "").toLowerCase().slice(0, 2)] || ERR667.fr)[key];
}
