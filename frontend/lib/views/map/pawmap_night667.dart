// 667 (PAM, 17/12/2026) — COULEURS DE LA CARTE : Automatique / Jour / Nuit.
//
// Décision (17/12) : « Automatique » par défaut = la carte suit le thème de
// l'app (clair ou sombre, donc aussi celui du téléphone) ; une personne qui
// avait déjà choisi « Mode nuit » garde « Nuit », toutes les autres passent en
// « Automatique ».
//
// Le compte ne connaît qu'un oui / non (`pawMap.nightMode`, partagé avec les
// autres téléphones et les versions d'avant) : il dit « Nuit » ou « pas Nuit ».
// La nuance « Automatique » ou « Jour » vit sur le téléphone.
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import '../../utils/pawmap_theme.dart';
import 'widgets/pawmap_chrome667.dart';
import 'widgets/pawmap_line667.dart';

enum PawNight667 { auto, day, night }

/// Choix retenu sur CE téléphone ('auto' | 'day' | 'night').
const String kPawNightKey667 = 'pawmap667_night';

/// Ancien drapeau du téléphone (v552), relu une seule fois pour la reprise.
const String kPawNightLegacyKey667 = 'pawmap_night_mode';

PawNight667? pawNightParse667(Object? saved) => switch (saved) {
      'auto' => PawNight667.auto,
      'day' => PawNight667.day,
      'night' => PawNight667.night,
      _ => null,
    };

/// Le choix à appliquer. Pure.
///   · le compte dit « Nuit » → Nuit (choisie ici, ailleurs ou avant le 667) ;
///   · le compte dit « pas Nuit » → Jour ou Automatique selon ce téléphone ; un
///     « Nuit » resté ici a été éteint ailleurs → Automatique ;
///   · le compte n'a rien dit (sans compte, hors ligne) → ce téléphone, sinon
///     l'ancien drapeau.
PawNight667 pawNightChoice667({
  required Object? saved,
  required bool? account,
  bool legacy = false,
}) {
  final PawNight667? mine = pawNightParse667(saved);
  if (account == true) return PawNight667.night;
  if (account == false) {
    return mine == null || mine == PawNight667.night ? PawNight667.auto : mine;
  }
  return mine ?? (legacy ? PawNight667.night : PawNight667.auto);
}

/// La carte est-elle de nuit ? Pure.
bool pawNightOn667(PawNight667 choice, {required bool appDark}) =>
    switch (choice) {
      PawNight667.auto => appDark,
      PawNight667.day => false,
      PawNight667.night => true,
    };

/// Dessin et textes de chaque choix.
({String icon, PawTone667 tone, String title, String sub}) pawNightLook667(
        PawNight667 c) =>
    switch (c) {
      PawNight667.auto => (
          icon: PawLine667.sunMoon,
          tone: PawTone667.orange,
          title: 'pm667_night_auto'.tr,
          sub: 'pm667_night_auto_b'.tr
        ),
      PawNight667.day => (
          icon: PawLine667.sun,
          tone: PawTone667.gold,
          title: 'pm667_night_day'.tr,
          sub: 'pm667_night_day_b'.tr
        ),
      PawNight667.night => (
          icon: PawLine667.moon,
          tone: PawTone667.blue,
          title: 'pm667_night_night'.tr,
          sub: 'pm667_night_night_b'.tr
        ),
    };

/// Les trois choix côte à côte, dans « Ce que je vois ».
class PawNightPicker667 extends StatelessWidget {
  const PawNightPicker667({super.key, required this.value, required this.onChanged});

  final PawNight667 value;
  final ValueChanged<PawNight667> onChanged;

  @override
  Widget build(BuildContext context) {
    final bool dark = PawMapTheme.isDark(context);
    return Row(children: [
      for (final c in PawNight667.values) ...[
        if (c != PawNight667.auto) const SizedBox(width: 7),
        Expanded(child: _cell(c, dark)),
      ],
    ]);
  }

  Widget _cell(PawNight667 c, bool dark) {
    final look = pawNightLook667(c);
    final (Color fg, Color bg) = PawChrome667.tone(look.tone, dark);
    final bool on = c == value;
    return PawTap667(
      key: ValueKey<String>('night667_${c.name}'),
      label: '${look.title}. ${look.sub}',
      selected: on,
      onTap: () => onChanged(c),
      child: Container(
        constraints: const BoxConstraints(minHeight: 62),
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
        decoration: BoxDecoration(
          color: on ? bg : PawChrome667.tile(dark),
          borderRadius: BorderRadius.circular(15),
          border: Border.all(color: on ? fg : PawChrome667.line(dark), width: on ? 1.5 : 1),
        ),
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          PawLineIcon667(look.icon, color: fg, size: 21),
          const SizedBox(height: 5),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(look.title,
                maxLines: 1,
                style: PawChrome667.text(dark, 12.5, weight: FontWeight.w700)),
          ),
        ]),
      ),
    );
  }
}

/// La petite feuille ouverte par « Jour / Nuit » dans les options de la carte.
class PawNightSheet667 extends StatelessWidget {
  const PawNightSheet667({super.key, required this.value, required this.onChanged});

  final PawNight667 value;
  final ValueChanged<PawNight667> onChanged;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PawSheetHead667(title: 'pm667_night_title'.tr),
            const SizedBox(height: 8),
            for (final c in PawNight667.values)
              Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Builder(builder: (_) {
                  final look = pawNightLook667(c);
                  return PawRow667(
                    key: ValueKey<String>('night667_row_${c.name}'),
                    icon: look.icon,
                    tone: look.tone,
                    title: look.title,
                    sub: look.sub,
                    chosen: c == value,
                    onTap: () => onChanged(c),
                  );
                }),
              ),
          ],
        ),
      );
}
