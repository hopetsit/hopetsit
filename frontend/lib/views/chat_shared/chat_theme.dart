// v565 — couleurs du chat selon le rôle courant (CLAUDE.md « Marque »).
//   owner  = orange #C92A12   walker = vert #16A34A   sitter = bleu #2563EB
import 'package:flutter/material.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/storage_keys.dart';

/// Rouge d'action destructive (supprimer, signaler, bloquer) posé en TEXTE ou
/// en ICÔNE sur une surface : `AppColors.errorColor` tombe à ~3:1 sur un fond
/// sombre. Mode clair : valeur d'origine, rendu inchangé.
Color chatDanger(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
        ? const Color(0xFFF5837C)
        : AppColors.errorColor;

class ChatRoleTheme {
  const ChatRoleTheme._({
    required this.role,
    required this.accent,
    required this.accentDark,
    required this.tint,
    required this.tintStrong,
  });

  final String role;

  /// Couleur principale (bulles envoyées, boutons, pastilles).
  final Color accent;
  final Color accentDark;

  /// Fond très pâle (arrière-plan de la discussion en mode clair).
  final Color tint;

  /// Fond pâle plus marqué (badges, chips).
  final Color tintStrong;

  static const owner = ChatRoleTheme._(
    role: 'owner',
    accent: Color(0xFFE53715),
    accentDark: Color(0xFFA82E06),
    tint: Color(0xFFFFFAF1),
    tintStrong: Color(0xFFFFE7D7),
  );
  static const walker = ChatRoleTheme._(
    role: 'walker',
    accent: Color(0xFF078A3C),
    accentDark: Color(0xFF066B32),
    tint: Color(0xFFDEF9E9),
    tintStrong: Color(0xFFCFF5DF),
  );
  static const sitter = ChatRoleTheme._(
    role: 'sitter',
    accent: Color(0xFF2B6AFD),
    accentDark: Color(0xFF1B50CC),
    tint: Color(0xFFF1F6FF),
    tintStrong: Color(0xFFDDE8FF),
  );

  static const online = Color(0xFF09B950);

  /// v583 (lot A, captures de Daniel du 23/09) — pastille « hors ligne » et
  /// « Vu il y a » : caramel chaud PLEIN (saturation 84 %), plus jamais le
  /// beige-gris #B9A7A2 (saturation 12 %, mesuré gris sur ses captures).
  static const offline = Color(0xFFC06F00);

  static ChatRoleTheme forRole(String? raw) {
    final r = (raw ?? '').toLowerCase();
    if (r.contains('walker')) return walker;
    if (r.contains('sitter')) return sitter;
    return owner;
  }

  /// Thème du rôle actif (lu dans GetStorage, comme AppColors).
  static ChatRoleTheme current() {
    try {
      final box = GetStorage();
      final byRole = box.read<String>(StorageKeys.userRole);
      if (byRole != null && byRole.isNotEmpty) return forRole(byRole);
      final p = box.read<Map>(StorageKeys.userProfile);
      return forRole((p?['role'] ?? '').toString());
    } catch (_) {
      return owner;
    }
  }

  bool isDark(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  /// 667 — couleurs du nouveau design (accueils v2) pour ce rôle.
  Role667 get r667 => D667.role(role);

  /// 667 — bulle envoyée : dégradé 135° du rôle.
  LinearGradient get sentGradient => r667.gradient;

  /// Fond de la zone des messages. 667 : crème (brun foncé en sombre), les
  /// 3 rôles — la couleur du rôle vient des bulles, des pastilles et du motif.
  Color background(BuildContext context) => D667.page(context);

  /// Bulle reçue. 667 : carte crème (brun profond en sombre), jamais blanche.
  Color receivedBubble(BuildContext context) => D667.card(context);

  Color receivedText(BuildContext context) => D667.ink(context);

  /// Fond pâle (aperçu de citation, bandeaux). Les pastels `tint` /
  /// `tintStrong` sont quasi blancs : posés tels quels en mode sombre ils
  /// donnent un pavé éblouissant sous un texte clair. En sombre on garde la
  /// teinte du rôle, mais en voile transparent sur la surface sombre.
  /// Mode clair : valeur d'origine, rendu inchangé.
  /// 667 : la teinte pâle du rôle des maquettes (#FFE4D4 / #E6EDFF /
  /// #DFF3E6), OPAQUE en sombre (un ton translucide sur du brun vire au gris).
  Color softTint(BuildContext context) => D667.tint(context, accent);

  /// Idem pour les disques / pastilles teintés (bouton « + », icône d'état…).
  Color softTintStrong(BuildContext context) => D667.tint(context, accent);

  /// Accent utilisé en TEXTE ou en ICÔNE sur une surface (carte, bulle reçue,
  /// barre du haut) : le rouge propriétaire et le bleu gardien tombent à ~2,9:1
  /// sur un fond sombre. On l'éclaircit alors de 40 %. Mode clair : valeur
  /// d'origine, rendu inchangé. À NE PAS utiliser comme couleur de fond.
  Color accentOn(BuildContext context) => isDark(context)
      ? (Color.lerp(accent, Colors.white, 0.40) ?? accent)
      : accent;

  /// Bulle envoyée.
  Color get sentBubble => accent;
  Color get sentText => Colors.white;

  /// Fond de la citation à l'intérieur d'une bulle.
  /// 667 : sur ma bulle (teinte pâle), la carte crème ; sur une bulle reçue
  /// (crème), la teinte pâle PLEINE du rôle.
  Color quoteBackground(bool mine, BuildContext context) => mine
      ? D667.card(context)
      : D667.tint(context, accent);
}
