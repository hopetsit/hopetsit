// 676 (LEO, 01/01/2027) — accès coupé sur ce navigateur : mots de l'app (secu676_i18n.dart). À part : la page de connexion reste légère.
export const COUPE676: Record<string, Record<string, string>> = {
  fr: {
    title: "Cet appareil a été déconnecté",
    body: "Le mot de passe de ton compte a été changé, ou ton compte a été confirmé sur un autre appareil. Reconnecte-toi pour continuer. Si ce n'est pas toi, touche « {forgot} ».",
  },
  en: {
    title: "You've been signed out on this device",
    body: "Your account password was changed, or your account was confirmed on another device. Sign in again to continue. If it wasn't you, tap “{forgot}”.",
  },
  es: {
    title: "Se ha cerrado tu sesión en este dispositivo",
    body: "La contraseña de tu cuenta ha cambiado, o tu cuenta se ha confirmado en otro dispositivo. Inicia sesión de nuevo para continuar. Si no has sido tú, toca «{forgot}».",
  },
  de: {
    title: "Du wurdest auf diesem Gerät abgemeldet",
    body: "Das Passwort deines Kontos wurde geändert, oder dein Konto wurde auf einem anderen Gerät bestätigt. Melde dich wieder an, um weiterzumachen. Warst du das nicht, tippe auf „{forgot}“.",
  },
  it: {
    title: "Questo dispositivo è stato disconnesso",
    body: "La password del tuo account è stata cambiata, oppure il tuo account è stato confermato su un altro dispositivo. Accedi di nuovo per continuare. Se non sei stato tu, tocca «{forgot}».",
  },
  pt: {
    title: "A tua sessão foi terminada neste dispositivo",
    body: "A palavra-passe da tua conta foi alterada, ou a tua conta foi confirmada noutro dispositivo. Inicia sessão de novo para continuar. Se não foste tu, toca em «{forgot}».",
  },
  ko: {
    title: "이 기기에서 로그아웃되었어요",
    body: "계정 비밀번호가 변경되었거나 다른 기기에서 계정이 확인되었어요. 계속하려면 다시 로그인해 주세요. 본인이 한 일이 아니라면 ‘{forgot}’를 눌러 주세요.",
  },
  ja: {
    title: "この端末からログアウトされました",
    body: "アカウントのパスワードが変更されたか、別の端末でアカウントが確認されました。続けるにはもう一度ログインしてください。心当たりがない場合は「{forgot}」をタップしてください。",
  },
  pl: {
    title: "Wylogowano Cię na tym urządzeniu",
    body: "Hasło do Twojego konta zostało zmienione albo konto potwierdzono na innym urządzeniu. Zaloguj się ponownie, aby kontynuować. Jeśli to nie Ty, dotknij „{forgot}”.",
  },
};
export const coupe676 = (lang: string, key: string): string => (COUPE676[lang.slice(0, 2)] || COUPE676.en)[key] || COUPE676.en[key] || "";
