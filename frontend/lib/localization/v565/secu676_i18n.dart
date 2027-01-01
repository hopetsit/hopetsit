// 676 (NEO, lot A « sécurité des comptes ») — accès coupé par le serveur
// (retour à la connexion) et mot de passe changé (autres appareils
// déconnectés). Tutoiement, phrases courtes, aucun émoji. 9 langues.
const Map<String, Map<String, String>> secu676I18n =
    <String, Map<String, String>>{
  'fr': <String, String>{
    'secu676_revoked_title': "Cet appareil a été déconnecté",
    'secu676_revoked_body': "Le mot de passe de ton compte a été changé, ou ton compte a été confirmé sur un autre appareil. Reconnecte-toi pour continuer. Si ce n'est pas toi, touche « {forgot} ».",
    'secu676_changed_others': "Mot de passe changé. Tes autres appareils ont été déconnectés.",
  },
  'en': <String, String>{
    'secu676_revoked_title': "You've been signed out on this device",
    'secu676_revoked_body': "Your account password was changed, or your account was confirmed on another device. Sign in again to continue. If it wasn't you, tap “{forgot}”.",
    'secu676_changed_others': "Password changed. Your other devices have been signed out.",
  },
  'es': <String, String>{
    'secu676_revoked_title': "Se ha cerrado tu sesión en este dispositivo",
    'secu676_revoked_body': "La contraseña de tu cuenta ha cambiado, o tu cuenta se ha confirmado en otro dispositivo. Inicia sesión de nuevo para continuar. Si no has sido tú, toca «{forgot}».",
    'secu676_changed_others': "Contraseña cambiada. Se ha cerrado la sesión en tus otros dispositivos.",
  },
  'de': <String, String>{
    'secu676_revoked_title': "Du wurdest auf diesem Gerät abgemeldet",
    'secu676_revoked_body': "Das Passwort deines Kontos wurde geändert, oder dein Konto wurde auf einem anderen Gerät bestätigt. Melde dich wieder an, um weiterzumachen. Warst du das nicht, tippe auf „{forgot}“.",
    'secu676_changed_others': "Passwort geändert. Deine anderen Geräte wurden abgemeldet.",
  },
  'it': <String, String>{
    'secu676_revoked_title': "Questo dispositivo è stato disconnesso",
    'secu676_revoked_body': "La password del tuo account è stata cambiata, oppure il tuo account è stato confermato su un altro dispositivo. Accedi di nuovo per continuare. Se non sei stato tu, tocca «{forgot}».",
    'secu676_changed_others': "Password cambiata. I tuoi altri dispositivi sono stati disconnessi.",
  },
  'pt': <String, String>{
    'secu676_revoked_title': "A tua sessão foi terminada neste dispositivo",
    'secu676_revoked_body': "A palavra-passe da tua conta foi alterada, ou a tua conta foi confirmada noutro dispositivo. Inicia sessão de novo para continuar. Se não foste tu, toca em «{forgot}».",
    'secu676_changed_others': "Palavra-passe alterada. Os teus outros dispositivos foram desligados da conta.",
  },
  'ko': <String, String>{
    'secu676_revoked_title': "이 기기에서 로그아웃되었어요",
    'secu676_revoked_body': "계정 비밀번호가 변경되었거나 다른 기기에서 계정이 확인되었어요. 계속하려면 다시 로그인해 주세요. 본인이 한 일이 아니라면 ‘{forgot}’를 눌러 주세요.",
    'secu676_changed_others': "비밀번호를 변경했어요. 다른 기기에서는 로그아웃되었어요.",
  },
  'ja': <String, String>{
    'secu676_revoked_title': "この端末からログアウトされました",
    'secu676_revoked_body': "アカウントのパスワードが変更されたか、別の端末でアカウントが確認されました。続けるにはもう一度ログインしてください。心当たりがない場合は「{forgot}」をタップしてください。",
    'secu676_changed_others': "パスワードを変更しました。ほかの端末からはログアウトされました。",
  },
  'pl': <String, String>{
    'secu676_revoked_title': "Wylogowano Cię na tym urządzeniu",
    'secu676_revoked_body': "Hasło do Twojego konta zostało zmienione albo konto potwierdzono na innym urządzeniu. Zaloguj się ponownie, aby kontynuować. Jeśli to nie Ty, dotknij „{forgot}”.",
    'secu676_changed_others': "Hasło zmienione. Wylogowano Cię na pozostałych urządzeniach.",
  },
};
