// 662 — GARDE-FOU GLOBAL « zéro gris » (Daniel, 11/12/2026) :
//   « c'est toute l'app sans gris, la couleur gris est interdite sur toute
//     l'app et site web, mémorise ça ».
// Ce qu'il voit comme gris : aussi les neutres sable / taupe / beige peu
// saturés. À l'œil on doit dire « orange / bleu / vert très pâle ».
//
// Ce test parcourt TOUT lib/ (hors localization) et échoue si un fichier
// contient :
//   • Colors.grey*, Colors.blueGrey*, Colors.black12/26/38/45/54/87,
//     Colors.white10/12/24/30/38/54/60/70 ;
//   • Colors.black.withOpacity( / Colors.black.withValues( (noir translucide =
//     gris sur fond clair ; ombres → AppColors.shadow(alpha), voiles → encre
//     teintée) ;
//   • un hexadécimal TERNE : alpha > 0x30, luminosité HSL entre 14 % et
//     96,5 %, et écart max − min des canaux RVB < 14 — ou < 24 avec une
//     saturation HSL < 25 % (sable, taupe, beige-gris).
// Exceptions : liste `kExceptions662` (fichier + valeur + raison), la plus
// courte possible. Fichiers d'autres agents encore en cours : liste
// `enAttenteAutresAgents` (à vider).
//
// Il vérifie aussi le thème (utils/app_theme662.dart, branché dans main.dart) :
// aucune couleur des ColorScheme clair et sombre, ni des couleurs « héritées »
// de ThemeData, n'est terne, pour les 3 profils.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/app_theme662.dart';

/// Une exception tolérée : [file] relatif à lib/, [value] = le texte exact
/// relevé (hex `0xAARRGGBB` ou motif `Colors.…`).
class Gris662Exception {
  const Gris662Exception(this.file, this.value, this.reason);
  final String file;
  final String value;
  final String reason;
}

const List<Gris662Exception> kExceptions662 = <Gris662Exception>[
  // Identité PawSpot « noir et or » (légende PawMap validée le 23/09) :
  // dégradé noir du jeton PawSpot non doré. Couleur d'identité, pas un gris
  // d'habillage.
  Gris662Exception('views/map/widgets/pawmap_pins.dart', '0xFF3A3232',
      'noir du jeton PawSpot (identité noir et or, légende validée)'),
  // PawPremium = noir / or (« Premium #3A3028→#0F0B08 titre #FFD34D »,
  // handoff Paw Buttons validé le 12/09) : couleur d'identité.
  Gris662Exception('views/boost/coin_shop_screen.dart', '0xFF3A3028',
      'carte PawPremium noir et or (identité validée)'),
  Gris662Exception('widgets/boost_profile_card.dart', '0xFF3A3028',
      'pastille PawPremium noir et or (identité validée)'),
  // Bouton « Balade en direct » : maquette de Daniel du 13/12/2026, renvoyée deux fois (« c'est lui »), à suivre
  // à l'identique. Ivoire des minutes, gris-vert des secondes et du point hors ligne. Ce bouton seulement.
  Gris662Exception('views/map/widgets/walk_premium664.dart', '0xFFF7F3EA', 'minutes : maquette de Daniel (13/12)'),
  Gris662Exception('views/map/widgets/walk_premium664.dart', '0xFFA9B8AE', 'secondes : maquette de Daniel (13/12)'),
  Gris662Exception('views/map/widgets/walk_premium664.dart', '0xFF7E8F86', 'point hors ligne : maquette de Daniel (13/12)'),
];

/// Fichiers des autres agents (périmètres du 11/12) qui échouaient encore
/// quand PAM a rendu son lot. À VIDER au fur et à mesure.
const List<Gris662Exception> enAttenteAutresAgents = <Gris662Exception>[
];

final RegExp _hex = RegExp(r'\b0x([0-9A-Fa-f]{8})\b');
final RegExp _named = RegExp(
    r'(?<![A-Za-z0-9_])Colors\.(grey|blueGrey|black(?:12|26|38|45|54|87)\b|white(?:10|12|24|30|38|54|60|70)\b)');
final RegExp _blackAlpha =
    RegExp(r'(?<![A-Za-z0-9_])Colors\.black\.with(?:Opacity|Values)\(');

/// Teinte « terne » selon la règle chiffrée du 11/12.
bool isTerne662(int argb) {
  final a = (argb >> 24) & 0xFF;
  if (a <= 0x30) return false;
  final r = (argb >> 16) & 0xFF, g = (argb >> 8) & 0xFF, b = argb & 0xFF;
  final mx = [r, g, b].reduce((x, y) => x > y ? x : y);
  final mn = [r, g, b].reduce((x, y) => x < y ? x : y);
  final l = (mx + mn) / 2 / 255;
  if (l < 0.14 || l > 0.965) return false;
  if ((mx - mn) < 14) return true;
  // « Sable / taupe » (Daniel les voit gris) : écart < 24 ET saturation HSL
  // < 25 %.
  if ((mx - mn) < 24) {
    final d = (mx - mn) / 255;
    final s = d / (1 - (2 * l - 1).abs());
    if (s < 0.25) return true;
  }
  return false;
}

int _spread(Color c) {
  final v = c.toARGB32();
  final r = (v >> 16) & 0xFF, g = (v >> 8) & 0xFF, b = v & 0xFF;
  final mx = [r, g, b].reduce((x, y) => x > y ? x : y);
  final mn = [r, g, b].reduce((x, y) => x < y ? x : y);
  return mx - mn;
}

double _contrast(Color a, Color b) {
  final la = a.computeLuminance(), lb = b.computeLuminance();
  final hi = la > lb ? la : lb, lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

/// Retire le commentaire de fin de ligne (`//` qui n'est pas dans une URL).
String _code(String line) {
  final m = RegExp(r'(?<!:)//').firstMatch(line);
  return m == null ? line : line.substring(0, m.start);
}

class _Hit {
  _Hit(this.file, this.line, this.value);
  final String file;
  final int line;
  final String value;
  @override
  String toString() => '$file:$line  $value';
}

List<_Hit> _scanLib662() {
  final hits = <_Hit>[];
  final root = Directory('lib');
  for (final e in root.listSync(recursive: true)) {
    if (e is! File || !e.path.endsWith('.dart')) continue;
    final rel = e.path.substring('lib/'.length);
    if (rel.startsWith('localization/')) continue;
    final lines = e.readAsLinesSync();
    for (var i = 0; i < lines.length; i++) {
      final code = _code(lines[i]);
      for (final m in _hex.allMatches(code)) {
        if (isTerne662(int.parse(m.group(1)!, radix: 16))) {
          hits.add(_Hit(rel, i + 1, '0x${m.group(1)!.toUpperCase()}'));
        }
      }
      for (final m in _named.allMatches(code)) {
        hits.add(_Hit(rel, i + 1, 'Colors.${m.group(1)}'));
      }
      for (final _ in _blackAlpha.allMatches(code)) {
        hits.add(_Hit(rel, i + 1, 'Colors.black.withValues('));
      }
    }
  }
  return hits;
}

bool _listed(List<Gris662Exception> list, _Hit h) => list.any((x) =>
    x.file == h.file &&
    (x.value.toUpperCase() == h.value.toUpperCase() ||
        (x.value.startsWith('Colors.black.with') && h.value.startsWith('Colors.black.with'))));

void main() {
  test('662 — aucun gris écrit dans lib/ (hors exceptions listées)', () {
    final hits = _scanLib662();
    final bad = hits
        .where((h) => !_listed(kExceptions662, h) && !_listed(enAttenteAutresAgents, h))
        .toList();
    expect(bad, isEmpty,
        reason: 'Gris interdits (règle Daniel 11/12) :\n${bad.join('\n')}');
  });

  test('662 — les exceptions servent encore (liste la plus courte possible)', () {
    final hits = _scanLib662();
    final stale = kExceptions662
        .where((x) => !hits.any((h) => _listed(<Gris662Exception>[x], h)))
        .map((x) => '${x.file}  ${x.value}')
        .toList();
    expect(stale, isEmpty, reason: 'Exceptions devenues inutiles : retirez-les.\n${stale.join('\n')}');
    // Les entrées « en attente » qui ne servent plus sont simplement signalées.
    for (final x in enAttenteAutresAgents) {
      if (!hits.any((h) => _listed(<Gris662Exception>[x], h))) {
        // ignore: avoid_print
        print('enAttenteAutresAgents : ${x.file} ${x.value} est corrigé — à retirer.');
      }
    }
  });

  // Voiles des modales : showModalBottomSheet / showDialog / sélecteurs de
  // date et d'heure prennent le voile du THÈME (testé plus bas) ; GetX et
  // showGeneralDialog / showCupertino* ont leur propre noir par défaut
  // (Colors.black54, 0x80000000) → `barrierColor:` obligatoire dans l'appel.
  test('662 — chaque Get.dialog / Get.bottomSheet / showGeneralDialog passe un voile teinté', () {
    final calls = RegExp(
        r'(?<![A-Za-z0-9_])(Get\.dialog|Get\.defaultDialog|Get\.bottomSheet|Get\.generalDialog|showGeneralDialog|showCupertinoModalPopup|showCupertinoDialog)\(');
    final bad = <String>[];
    for (final e in Directory('lib').listSync(recursive: true)) {
      if (e is! File || !e.path.endsWith('.dart')) continue;
      final src = e.readAsStringSync();
      for (final m in calls.allMatches(src)) {
        // Contenu de l'appel : parenthèses équilibrées.
        final int start = m.end;
        var depth = 0, i = start - 1, stop = src.length;
        for (; i < src.length; i++) {
          final ch = src[i];
          if (ch == '(') depth++;
          if (ch == ')') {
            depth--;
            if (depth == 0) {
              stop = i;
              break;
            }
          }
        }
        final body = src.substring(start, stop);
        final line = '\n'.allMatches(src.substring(0, m.start)).length + 1;
        if (!body.contains('barrierColor:')) {
          bad.add('${e.path}:$line  ${m.group(1)}( sans barrierColor');
        }
      }
      // Un voile explicite n'est jamais du noir translucide.
      for (final m in RegExp(r'barrierColor:\s*(const\s+)?Colors\.black').allMatches(src)) {
        final line = '\n'.allMatches(src.substring(0, m.start)).length + 1;
        bad.add('${e.path}:$line  barrierColor noir');
      }
    }
    expect(bad, isEmpty, reason: bad.join('\n'));
  });

  test('662 — main.dart utilise le thème teinté AppTheme662', () {
    final src = File('lib/main.dart').readAsStringSync();
    expect(src.contains('theme: AppTheme662.light()'), isTrue);
    expect(src.contains('darkTheme: AppTheme662.dark()'), isTrue);
    expect(src.contains('ColorScheme.fromSeed'), isFalse,
        reason: 'un fromSeed direct ramène les neutres gris de Material');
  });

  const roles = <String, Color>{
    'owner': Color(0xFFC92A12),
    'sitter': Color(0xFF2563EB),
    'walker': Color(0xFF16A34A),
  };

  Map<String, Color> schemeColors(ColorScheme s) => <String, Color>{
        'primary': s.primary, 'onPrimary': s.onPrimary,
        'primaryContainer': s.primaryContainer, 'onPrimaryContainer': s.onPrimaryContainer,
        'secondary': s.secondary, 'onSecondary': s.onSecondary,
        'secondaryContainer': s.secondaryContainer, 'onSecondaryContainer': s.onSecondaryContainer,
        'tertiary': s.tertiary, 'onTertiary': s.onTertiary,
        'tertiaryContainer': s.tertiaryContainer, 'onTertiaryContainer': s.onTertiaryContainer,
        'error': s.error, 'onError': s.onError,
        'errorContainer': s.errorContainer, 'onErrorContainer': s.onErrorContainer,
        'surface': s.surface, 'onSurface': s.onSurface,
        'onSurfaceVariant': s.onSurfaceVariant,
        'surfaceDim': s.surfaceDim, 'surfaceBright': s.surfaceBright,
        'surfaceContainerLowest': s.surfaceContainerLowest,
        'surfaceContainerLow': s.surfaceContainerLow,
        'surfaceContainer': s.surfaceContainer,
        'surfaceContainerHigh': s.surfaceContainerHigh,
        'surfaceContainerHighest': s.surfaceContainerHighest,
        'outline': s.outline, 'outlineVariant': s.outlineVariant,
        'inverseSurface': s.inverseSurface, 'onInverseSurface': s.onInverseSurface,
        'inversePrimary': s.inversePrimary,
        'shadow': s.shadow, 'scrim': s.scrim,
      };

  for (final role in roles.keys) {
    test('662 — ColorScheme clair et sombre sans terne ($role)', () {
      final tint = roles[role]!;
      for (final dark in <bool>[false, true]) {
        final s = dark ? AppTheme662.darkScheme(tint) : AppTheme662.lightScheme(tint);
        final ternes = schemeColors(s)
            .entries
            .where((e) => isTerne662(e.value.toARGB32()))
            .map((e) => '${dark ? 'sombre' : 'clair'}.${e.key} = ${e.value}')
            .toList();
        expect(ternes, isEmpty, reason: ternes.join('\n'));
        // Pastilles / traits / textes atténués : écart ≥ 24.
        for (final c in <Color>[s.outline, s.outlineVariant, s.onSurfaceVariant]) {
          expect(_spread(c), greaterThanOrEqualTo(24), reason: '$role ${dark ? 'sombre' : 'clair'} $c');
        }
        // Fonds clairs : écart ≥ 14.
        if (!dark) {
          for (final c in <Color>[
            s.surfaceContainerLow, s.surfaceContainer, s.surfaceContainerHigh,
            s.surfaceContainerHighest, s.surfaceDim,
          ]) {
            expect(_spread(c), greaterThanOrEqualTo(14), reason: '$role clair $c');
          }
        }
        // Texte atténué lisible : ≥ 4,5:1 sur la surface.
        expect(_contrast(s.onSurfaceVariant, s.surface), greaterThanOrEqualTo(4.5),
            reason: '$role ${dark ? 'sombre' : 'clair'} onSurfaceVariant');
      }
    });

    test('662 — couleurs héritées de ThemeData sans gris ($role)', () {
      AppColors.activeRoleOverride = role;
      try {
        for (final dark in <bool>[false, true]) {
          final t = dark
              ? AppTheme662.dark(tint: roles[role], fonts: false)
              : AppTheme662.light(tint: roles[role], fonts: false);
          final m = <String, Color>{
            'disabledColor': t.disabledColor,
            'hintColor': t.hintColor,
            'unselectedWidgetColor': t.unselectedWidgetColor,
            'dividerColor': t.dividerColor,
            'shadowColor': t.shadowColor,
            'scaffoldBackgroundColor': t.scaffoldBackgroundColor,
            'canvasColor': t.canvasColor,
            'cardColor': t.cardColor,
            'secondaryHeaderColor': t.secondaryHeaderColor,
            'dividerTheme.color': t.dividerTheme.color!,
            'slider.inactiveTrack': t.sliderTheme.inactiveTrackColor!,
            'tabBar.unselectedLabel': t.tabBarTheme.unselectedLabelColor!,
            'progress.linearTrack': t.progressIndicatorTheme.linearTrackColor!,
            'chip.background': t.chipTheme.backgroundColor!,
            'snackBar.background': t.snackBarTheme.backgroundColor!,
            'bottomSheet.background': t.bottomSheetTheme.backgroundColor!,
            'bottomSheet.barrier': t.bottomSheetTheme.modalBarrierColor!,
            'dialog.barrier': t.dialogTheme.barrierColor!,
            'datePicker.background': t.datePickerTheme.backgroundColor!,
            'timePicker.dial': t.timePickerTheme.dialBackgroundColor!,
            'switch.thumbOff': t.switchTheme.thumbColor!.resolve(<WidgetState>{})!,
            'switch.trackOff': t.switchTheme.trackColor!.resolve(<WidgetState>{})!,
            'radio.off': t.radioTheme.fillColor!.resolve(<WidgetState>{})!,
            'appBar.background': t.appBarTheme.backgroundColor!,
          };
          final bad = m.entries
              .where((e) => isTerne662(e.value.toARGB32()))
              .map((e) => '${dark ? 'sombre' : 'clair'}.${e.key} = ${e.value}')
              .toList();
          expect(bad, isEmpty, reason: bad.join('\n'));
          // Aucun voile ni ombre en noir ou blanc pur translucide.
          for (final c in <Color>[
            t.shadowColor,
            t.bottomSheetTheme.modalBarrierColor!,
            t.dialogTheme.barrierColor!,
          ]) {
            expect(_spread(c.withValues(alpha: 1)), greaterThanOrEqualTo(24), reason: '$role $c');
          }
        }
      } finally {
        AppColors.activeRoleOverride = null;
      }
    });
  }

  test('662 — jetons AppColors : neutres teintés', () {
    final tokens = <String, Color>{
      'greyColor': AppColors.greyColor,
      'grey300Color': AppColors.grey300Color,
      'grey500Color': AppColors.grey500Color,
      'grey700Color': AppColors.grey700Color,
      'hintColor': AppColors.hintColor,
      'lightGreyColor': AppColors.lightGreyColor,
      'textFieldBorder': AppColors.textFieldBorder,
      'greyText': AppColors.greyText,
      'textSecondaryDark': AppColors.textSecondaryDark,
      'dividerDark': AppColors.dividerDark,
      'dividerDarkSitter': AppColors.dividerDarkSitter,
      'dividerDarkWalker': AppColors.dividerDarkWalker,
    };
    for (final e in tokens.entries) {
      expect(_spread(e.value), greaterThanOrEqualTo(24), reason: e.key);
    }
    for (final c in <Color>[
      AppColors.lightGrey, AppColors.chatFieldColor, AppColors.textPrimaryDark,
      AppColors.scaffoldOwnerLight, AppColors.scaffoldSitterLight, AppColors.scaffoldWalkerLight,
      AppColors.inputFillOwnerLight, AppColors.inputFillSitterLight, AppColors.inputFillWalkerLight,
    ]) {
      expect(_spread(c), greaterThanOrEqualTo(14), reason: '$c');
    }
    // Texte secondaire lisible sur blanc.
    expect(_contrast(AppColors.greyText, Colors.white), greaterThanOrEqualTo(4.5));
    expect(_contrast(AppColors.grey500Color, Colors.white), greaterThanOrEqualTo(4.5));
  });
}
