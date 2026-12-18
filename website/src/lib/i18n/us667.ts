// 667 (LEO, 17/12/2026 — cas réel : deux Américains de Dallas ont lu « ✅ Paiement confirmé… » en français sur le site)
// Mots ajoutés par le lot « langue selon les pays », en 9 langues. Les deux messages automatiques du chat et les aperçus
// sont ceux de l'APP, mot pour mot (chat_system_* et cs_kind_*, comparés par scripts/test-chat667.mjs).
import type { Lang } from "./langs";

type D = {
  sys_paid: string; sys_meet: string; sys_see_booking: string; sys_label: string;
  k_photo: string; k_video: string; k_voice: string; k_phone: string; k_address: string; k_file: string; k_meet: string;
  live_none: string; live_one: string; live_many: string; family: string;
  dates_change: string; dates_change_sub: string; dates_before: string; dates_after: string; dates_same: string;
  dates_saved: string; dates_others: string; dates_price_tbc: string; dates_confirm: string; dates_recalc: string;
  pets_count: string; pets_less: string; pets_more: string; pets_saved: string; pets_save: string;
  miles_away: string;
};

export const US667: Record<Lang, D> = {
  fr: {
    sys_paid: "Paiement confirmé. La réservation est active — tu peux désormais discuter ici.", sys_meet: "Bonjour ! Discutons ici pour convenir du lieu et de l'heure de rencontre.", sys_see_booking: "Voir la réservation", sys_label: "Message automatique",
    k_photo: "Photo", k_video: "Vidéo", k_voice: "Message vocal", k_phone: "Numéro de téléphone", k_address: "Adresse", k_file: "Pièce jointe", k_meet: "Rencontre gratuite",
    live_none: "Aucun ami en direct pour le moment", live_one: "1 ami en direct", live_many: "{n} amis en direct", family: "Famille",
    pets_count: "Nombre d'animaux", pets_less: "Un animal de moins", pets_more: "Un animal de plus", pets_saved: "C'est noté. Nombre d'animaux : {n}. Les prix affichés ne changent pas. Dis-le aussi à tes candidats dans la conversation.", pets_save: "Enregistrer",
    dates_change: "Changer mes dates ou mes animaux", dates_change_sub: "Les prix de tous les candidats sont recalculés. Rien n'est débité.", dates_before: "Avant", dates_after: "Après", dates_same: "Même prix", dates_saved: "Dates changées. Voici les nouveaux prix.", dates_others: "Les autres candidats sont recalculés aussi.", dates_price_tbc: "Prix à confirmer", dates_confirm: "Garder ces dates", dates_recalc: "Calcul des nouveaux prix…",
    miles_away: "à {d}",
  },
  en: {
    sys_paid: "Payment confirmed. Your booking is active — you can now chat here.", sys_meet: "Hello! Let's chat here to agree on the meeting place and time.", sys_see_booking: "See the booking", sys_label: "Automatic message",
    k_photo: "Photo", k_video: "Video", k_voice: "Voice message", k_phone: "Phone number", k_address: "Address", k_file: "Attachment", k_meet: "Free meet-up",
    live_none: "No friends live right now", live_one: "1 friend live", live_many: "{n} friends live", family: "Family",
    pets_count: "Number of pets", pets_less: "One pet fewer", pets_more: "One pet more", pets_saved: "Noted. Number of pets: {n}. The prices shown stay the same. Tell your candidates in the chat too.", pets_save: "Save",
    dates_change: "Change my dates or my pets", dates_change_sub: "Every candidate's price is recalculated. Nothing is charged.", dates_before: "Before", dates_after: "After", dates_same: "Same price", dates_saved: "Dates changed. Here are the new prices.", dates_others: "The other candidates are recalculated too.", dates_price_tbc: "Price to be confirmed", dates_confirm: "Keep these dates", dates_recalc: "Working out the new prices…",
    miles_away: "{d} away",
  },
  es: {
    sys_paid: "Pago confirmado. La reserva está activa — ya pueden hablar aquí.", sys_meet: "¡Hola! Hablemos aquí para acordar el lugar y la hora del encuentro.", sys_see_booking: "Ver la reserva", sys_label: "Mensaje automático",
    k_photo: "Foto", k_video: "Vídeo", k_voice: "Mensaje de voz", k_phone: "Número de teléfono", k_address: "Dirección", k_file: "Archivo adjunto", k_meet: "Encuentro gratuito",
    live_none: "Ningún amigo en directo ahora mismo", live_one: "1 amigo en directo", live_many: "{n} amigos en directo", family: "Familia",
    pets_count: "Número de animales", pets_less: "Un animal menos", pets_more: "Un animal más", pets_saved: "Anotado. Número de animales: {n}. Los precios mostrados no cambian. Díselo también a tus candidatos en el chat.", pets_save: "Guardar",
    dates_change: "Cambiar mis fechas o mis animales", dates_change_sub: "Se recalculan los precios de todos los candidatos. No se cobra nada.", dates_before: "Antes", dates_after: "Después", dates_same: "Mismo precio", dates_saved: "Fechas cambiadas. Estos son los nuevos precios.", dates_others: "Los demás candidatos también se recalculan.", dates_price_tbc: "Precio por confirmar", dates_confirm: "Mantener estas fechas", dates_recalc: "Calculando los nuevos precios…",
    miles_away: "a {d}",
  },
  de: {
    sys_paid: "Zahlung bestätigt. Die Buchung ist aktiv — ihr könnt jetzt hier chatten.", sys_meet: "Hallo! Lass uns hier den Treffpunkt und die Uhrzeit besprechen.", sys_see_booking: "Buchung ansehen", sys_label: "Automatische Nachricht",
    k_photo: "Foto", k_video: "Video", k_voice: "Sprachnachricht", k_phone: "Telefonnummer", k_address: "Adresse", k_file: "Anhang", k_meet: "Kostenloses Kennenlernen",
    live_none: "Gerade ist niemand von deinen Freunden live", live_one: "1 Freund live", live_many: "{n} Freunde live", family: "Familie",
    pets_count: "Anzahl der Tiere", pets_less: "Ein Tier weniger", pets_more: "Ein Tier mehr", pets_saved: "Notiert. Anzahl der Tiere: {n}. Die angezeigten Preise bleiben gleich. Sag es deinen Kandidaten auch im Chat.", pets_save: "Speichern",
    dates_change: "Daten oder Tiere ändern", dates_change_sub: "Die Preise aller Kandidaten werden neu berechnet. Es wird nichts abgebucht.", dates_before: "Vorher", dates_after: "Nachher", dates_same: "Gleicher Preis", dates_saved: "Daten geändert. Hier sind die neuen Preise.", dates_others: "Die anderen Kandidaten werden auch neu berechnet.", dates_price_tbc: "Preis noch zu bestätigen", dates_confirm: "Diese Daten behalten", dates_recalc: "Neue Preise werden berechnet…",
    miles_away: "{d} entfernt",
  },
  it: {
    sys_paid: "Pagamento confermato. La prenotazione è attiva — potete ora chattare qui.", sys_meet: "Ciao! Parliamo qui per concordare il luogo e l'ora dell'incontro.", sys_see_booking: "Vedi la prenotazione", sys_label: "Messaggio automatico",
    k_photo: "Foto", k_video: "Video", k_voice: "Messaggio vocale", k_phone: "Numero di telefono", k_address: "Indirizzo", k_file: "Allegato", k_meet: "Incontro gratuito",
    live_none: "Nessun amico in diretta in questo momento", live_one: "1 amico in diretta", live_many: "{n} amici in diretta", family: "Famiglia",
    pets_count: "Numero di animali", pets_less: "Un animale in meno", pets_more: "Un animale in più", pets_saved: "Fatto. Numero di animali: {n}. I prezzi mostrati non cambiano. Dillo anche ai tuoi candidati in chat.", pets_save: "Salva",
    dates_change: "Cambia le mie date o i miei animali", dates_change_sub: "I prezzi di tutti i candidati vengono ricalcolati. Nessun addebito.", dates_before: "Prima", dates_after: "Dopo", dates_same: "Stesso prezzo", dates_saved: "Date cambiate. Ecco i nuovi prezzi.", dates_others: "Anche gli altri candidati vengono ricalcolati.", dates_price_tbc: "Prezzo da confermare", dates_confirm: "Tieni queste date", dates_recalc: "Calcolo dei nuovi prezzi…",
    miles_away: "a {d}",
  },
  pt: {
    sys_paid: "Pagamento confirmado. A reserva está ativa — já podem conversar aqui.", sys_meet: "Olá! Vamos conversar aqui para combinar o local e a hora do encontro.", sys_see_booking: "Ver a reserva", sys_label: "Mensagem automática",
    k_photo: "Foto", k_video: "Vídeo", k_voice: "Mensagem de voz", k_phone: "Número de telefone", k_address: "Morada", k_file: "Anexo", k_meet: "Encontro gratuito",
    live_none: "Nenhum amigo em direto neste momento", live_one: "1 amigo em direto", live_many: "{n} amigos em direto", family: "Família",
    pets_count: "Número de animais", pets_less: "Menos um animal", pets_more: "Mais um animal", pets_saved: "Anotado. Número de animais: {n}. Os preços mostrados não mudam. Diz também aos teus candidatos no chat.", pets_save: "Guardar",
    dates_change: "Mudar as minhas datas ou animais", dates_change_sub: "Os preços de todos os candidatos são recalculados. Nada é cobrado.", dates_before: "Antes", dates_after: "Depois", dates_same: "Mesmo preço", dates_saved: "Datas alteradas. Aqui estão os novos preços.", dates_others: "Os outros candidatos também são recalculados.", dates_price_tbc: "Preço por confirmar", dates_confirm: "Manter estas datas", dates_recalc: "A calcular os novos preços…",
    miles_away: "a {d}",
  },
  ko: {
    sys_paid: "결제가 완료됐어요. 예약이 확정되어 여기서 채팅할 수 있어요.", sys_meet: "안녕하세요! 여기서 만날 장소와 시간을 정해요.", sys_see_booking: "예약 보기", sys_label: "자동 메시지",
    k_photo: "사진", k_video: "동영상", k_voice: "음성 메시지", k_phone: "전화번호", k_address: "주소", k_file: "첨부 파일", k_meet: "무료 만남",
    live_none: "지금 실시간인 친구가 없어요", live_one: "실시간 친구 1명", live_many: "실시간 친구 {n}명", family: "가족",
    pets_count: "반려동물 수", pets_less: "한 마리 줄이기", pets_more: "한 마리 늘리기", pets_saved: "저장했어요. 반려동물 수: {n}마리. 표시된 가격은 그대로예요. 채팅으로 지원자에게도 알려 주세요.", pets_save: "저장",
    dates_change: "날짜 또는 반려동물 수 바꾸기", dates_change_sub: "모든 지원자의 가격이 다시 계산돼요. 결제되는 금액은 없어요.", dates_before: "이전", dates_after: "이후", dates_same: "같은 가격", dates_saved: "날짜를 바꿨어요. 새 가격이에요.", dates_others: "다른 지원자의 가격도 다시 계산돼요.", dates_price_tbc: "가격 확인 필요", dates_confirm: "이 날짜로 유지", dates_recalc: "새 가격을 계산하는 중…",
    miles_away: "{d} 거리",
  },
  ja: {
    sys_paid: "お支払いが完了しました。予約が有効になり、ここでチャットできます。", sys_meet: "こんにちは！こちらで待ち合わせ場所と時間を決めましょう。", sys_see_booking: "予約を見る", sys_label: "自動メッセージ",
    k_photo: "写真", k_video: "動画", k_voice: "ボイスメッセージ", k_phone: "電話番号", k_address: "住所", k_file: "添付ファイル", k_meet: "無料の顔合わせ",
    live_none: "今ライブ中の友だちはいません", live_one: "ライブ中の友だち 1 人", live_many: "ライブ中の友だち {n} 人", family: "家族",
    pets_count: "ペットの数", pets_less: "1匹減らす", pets_more: "1匹増やす", pets_saved: "保存しました。ペットの数：{n}匹。表示中の料金は変わりません。チャットで応募者にも伝えてください。", pets_save: "保存",
    dates_change: "日程やペットの数を変更する", dates_change_sub: "すべての応募者の料金を計算し直します。請求は発生しません。", dates_before: "変更前", dates_after: "変更後", dates_same: "同じ料金", dates_saved: "日程を変更しました。新しい料金はこちらです。", dates_others: "ほかの応募者の料金も計算し直します。", dates_price_tbc: "料金は確認中", dates_confirm: "この日程のままにする", dates_recalc: "新しい料金を計算中…",
    miles_away: "{d}先",
  },
  pl: {
    sys_paid: "Płatność potwierdzona. Twoja rezerwacja jest aktywna — możesz teraz rozmawiać tutaj.", sys_meet: "Cześć! Porozmawiajmy tutaj, aby ustalić miejsce i godzinę spotkania.", sys_see_booking: "Zobacz rezerwację", sys_label: "Wiadomość automatyczna",
    k_photo: "Zdjęcie", k_video: "Wideo", k_voice: "Wiadomość głosowa", k_phone: "Numer telefonu", k_address: "Adres", k_file: "Załącznik", k_meet: "Bezpłatne spotkanie",
    live_none: "Żaden znajomy nie jest teraz na żywo", live_one: "1 znajomy na żywo", live_many: "Znajomi na żywo: {n}", family: "Rodzina",
    pets_count: "Liczba zwierząt", pets_less: "Jedno zwierzę mniej", pets_more: "Jedno zwierzę więcej", pets_saved: "Zapisano. Liczba zwierząt: {n}. Wyświetlane ceny się nie zmieniają. Napisz o tym także kandydatom na czacie.", pets_save: "Zapisz",
    dates_change: "Zmień daty lub zwierzęta", dates_change_sub: "Ceny wszystkich kandydatów są przeliczane. Nic nie jest pobierane.", dates_before: "Przed", dates_after: "Po", dates_same: "Ta sama cena", dates_saved: "Daty zmienione. Oto nowe ceny.", dates_others: "Pozostali kandydaci też są przeliczani.", dates_price_tbc: "Cena do potwierdzenia", dates_confirm: "Zachowaj te daty", dates_recalc: "Obliczamy nowe ceny…",
    miles_away: "{d} stąd",
  },
};

/** Mot dans la langue (repli : français, langue par défaut du site). */
export function u667(lang: string | null | undefined, key: keyof D, vars?: Record<string, string | number>): string {
  const l = String(lang || "").toLowerCase().slice(0, 2) as Lang;
  let s = (US667[l] || US667.fr)[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
