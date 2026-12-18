// 667 (18/12/2026, demande de Daniel : « le choix de l'heure plus moderne et facile ») — UN SEUL choix d'heure
// pour toute l'app, à la place de l'horloge ronde de Material (`showTimePicker`).
//
//   ┌─────────────────────────────────────────┐
//   │  À quelle heure ?                    ✕  │
//   │              ( 18 h 30 )                │  ← l'heure choisie, en grand, mise à jour en direct
//   │  [Matin 9 h] [Midi 12 h] [Après-midi…]  │  ← pastilles rapides : un appui déplace les roues
//   │        ┌──── 18 : 30 ────┐              │  ← roues heures / minutes (+ AM/PM en 12 h)
//   │  [              Valider              ]  │  ← toujours visible, couleur du rôle
//   └─────────────────────────────────────────┘
//
// Même contrat que `showTimePicker` : `TimeOfDay` choisi, `null` si la personne ferme (croix, tirer vers le bas,
// voile). Les contrôles des appelants (heure passée, fin après début…) restent APRÈS le choix.
// Format : 12 h (AM/PM) seulement quand l'app est en anglais — règle déjà suivie par la rencontre et le chat
// (`alwaysUse24HourFormat: TimePhrase656.appLang() != 'en'`) et par `TimePhrase656.clock`.
// Couleurs : kit D667 (crème, voile brun, teinte du rôle), aucun gris. Polices : Poppins (titres), Inter (texte).
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart' show ProfileSheetHandle, showProfileSheet;
import 'package:hopetsit/widgets/ui661.dart' show Primary661;

String _t667(String k) => 'dz667_$k'.tr;

/// 12 h (AM / PM) en anglais, 24 h dans les 8 autres langues. Une seule règle pour toute l'app.
bool timeSheet12h667([String? lang]) => (lang ?? TimePhrase656.appLang()) == 'en';

/// Pastilles rapides : Matin 9 h, Midi 12 h, Après-midi 15 h, Soir 18 h.
const List<(String, int)> kTimeSheetQuick667 = <(String, int)>[
  ('tm_morning', 9),
  ('tm_noon', 12),
  ('tm_after', 15),
  ('tm_evening', 18),
];

/// Minutes proposées par la roue : pas de [step] (5 par défaut). Une minute de départ hors du pas (ex. 10 h 23)
/// est gardée dans la liste : « Valider » sans rien toucher rend exactement l'heure d'origine.
List<int> timeSheetMinutes667(int step, int initialMinute) {
  final int s = step <= 0 || step > 60 ? 5 : step;
  final List<int> out = <int>[for (int m = 0; m < 60; m += s) m];
  if (!out.contains(initialMinute) && initialMinute >= 0 && initialMinute < 60) {
    out
      ..add(initialMinute)
      ..sort();
  }
  return out;
}

/// Ouvre la feuille du choix de l'heure. Rend l'heure validée, ou `null` si la feuille est fermée sans valider.
/// 667 (essai iPhone, feuille ouverte sur « 3 h 02 ») — une heure qui vient de
/// « maintenant » est arrondie au pas SUPÉRIEUR (5 min par défaut) : 3 h 02 →
/// 3 h 05, 23 h 58 → 23 h 55 (jamais le lendemain). Une heure déjà choisie par
/// la personne ne passe pas par ici. Pure.
TimeOfDay ceilToStep667(TimeOfDay t, {int step = 5}) {
  if (step <= 1 || t.minute % step == 0) return t;
  final int total = t.hour * 60 + t.minute;
  int up = total + (step - t.minute % step);
  if (up >= 24 * 60) up = total - t.minute % step; // pas de passage au lendemain
  return TimeOfDay(hour: up ~/ 60, minute: up % 60);
}

Future<TimeOfDay?> showTimeSheet667(
  BuildContext context, {
  required TimeOfDay initial,
  Color? accent,
  String? title,
  int minuteStep = 5,
}) {
  final Color a = accent ?? AppColors.activeRoleAccent();
  return showProfileSheet<TimeOfDay>(
    context,
    builder: (BuildContext c) => TimeSheet667(initial: initial, accent: a, title: title, minuteStep: minuteStep),
  );
}

class TimeSheet667 extends StatefulWidget {
  const TimeSheet667({
    super.key,
    required this.initial,
    required this.accent,
    this.title,
    this.minuteStep = 5,
    this.use12h,
  });

  final TimeOfDay initial;
  final Color accent;
  final String? title;
  final int minuteStep;

  /// Forcé dans les tests ; sinon la règle de l'app ([timeSheet12h667]).
  final bool? use12h;

  @override
  State<TimeSheet667> createState() => _TimeSheet667State();
}

class _TimeSheet667State extends State<TimeSheet667> {
  late int _h = widget.initial.hour.clamp(0, 23);
  late int _m = widget.initial.minute.clamp(0, 59);
  late final List<int> _minutes = timeSheetMinutes667(widget.minuteStep, _m);
  late final bool _twelve = widget.use12h ?? timeSheet12h667();

  late final FixedExtentScrollController _hourCtl =
      FixedExtentScrollController(initialItem: _twelve ? _h % 12 : _h);
  late final FixedExtentScrollController _minCtl =
      FixedExtentScrollController(initialItem: _minutes.indexOf(_m).clamp(0, _minutes.length - 1));
  late final FixedExtentScrollController _ampmCtl = FixedExtentScrollController(initialItem: _h < 12 ? 0 : 1);

  /// Pendant qu'une pastille fait tourner les roues, les heures intermédiaires ne comptent pas.
  int _moving = 0;

  @override
  void dispose() {
    _hourCtl.dispose();
    _minCtl.dispose();
    _ampmCtl.dispose();
    super.dispose();
  }

  bool get _pm => _h >= 12;

  void _onHour(int i) {
    if (_moving > 0) return;
    setState(() => _h = _twelve ? (i % 12) + (_pm ? 12 : 0) : i);
  }

  void _onMinute(int i) {
    if (_moving > 0 || i < 0 || i >= _minutes.length) return;
    setState(() => _m = _minutes[i]);
  }

  void _onAmPm(int i) {
    if (_moving > 0) return;
    setState(() => _h = (_h % 12) + (i == 1 ? 12 : 0));
  }

  Future<void> _quick(int hour) async {
    HapticFeedback.selectionClick();
    setState(() {
      _h = hour;
      _m = 0;
    });
    _moving++;
    const Duration d = Duration(milliseconds: 260);
    const Curve cv = Curves.easeOutCubic;
    try {
      await Future.wait(<Future<void>>[
        if (_hourCtl.hasClients)
          _hourCtl.animateToItem(_near(_hourCtl, _twelve ? hour % 12 : hour, _twelve ? 12 : 24), duration: d, curve: cv),
        if (_minCtl.hasClients)
          _minCtl.animateToItem(_near(_minCtl, _minutes.indexOf(0), _minutes.length), duration: d, curve: cv),
        if (_twelve && _ampmCtl.hasClients) _ampmCtl.animateToItem(hour < 12 ? 0 : 1, duration: d, curve: cv),
      ]);
    } finally {
      _moving--;
    }
  }

  /// Roue en boucle : la position « brute » la plus proche qui affiche [index] (le chemin le plus court).
  static int _near(FixedExtentScrollController c, int index, int n) {
    final int cur = c.selectedItem;
    final int base = cur - (cur % n);
    int best = base + index;
    for (final int cand in <int>[best - n, best + n]) {
      if ((cand - cur).abs() < (best - cur).abs()) best = cand;
    }
    return best;
  }

  void _validate() => Navigator.of(context).pop(TimeOfDay(hour: _h, minute: _m));

  @override
  Widget build(BuildContext context) {
    final Size size = MediaQuery.sizeOf(context);
    final double wheelH = (size.height * 0.30).clamp(156.0, 216.0);
    final double extent = (wheelH / 4).clamp(42.0, 54.0);
    final String clock = TimePhrase656.clock(_h, _m);
    return Column(
      key: const ValueKey<String>('time667_sheet'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        const ProfileSheetHandle(),
        Padding(
          padding: const EdgeInsets.fromLTRB(D667.gutter + 4, 0, 6, 0),
          child: Row(
            children: <Widget>[
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    widget.title ?? _t667('tm_title'),
                    style: pop667(size: 20, color: D667.ink(context)),
                  ),
                ),
              ),
              IconButton(
                key: const ValueKey<String>('time667_close'),
                tooltip: _t667('tm_close'),
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                icon: Icon(Icons.close_rounded, color: D667.ink(context), size: 24),
                onPressed: () => Navigator.of(context).pop(),
              ),
            ],
          ),
        ),
        Flexible(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: D667.gutter),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                const SizedBox(height: 6),
                _big(context, clock),
                const SizedBox(height: 16),
                _quickRow(context),
                const SizedBox(height: 14),
                _wheels(context, wheelH, extent),
                const SizedBox(height: 14),
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(D667.gutter, 4, D667.gutter, 12),
          child: Primary661(
            key: const ValueKey<String>('time667_ok'),
            label: _t667('tm_ok'),
            semanticsLabel: '${_t667('tm_ok')} · $clock',
            accent: widget.accent,
            icon: Icons.check_rounded,
            height: D667.hSheet,
            onTap: _validate,
          ),
        ),
      ],
    );
  }

  Widget _big(BuildContext context, String clock) {
    return Semantics(
      liveRegion: true,
      label: _t667('tm_chosen').replaceAll('@time', clock),
      excludeSemantics: true,
      child: Center(
        child: Container(
          key: const ValueKey<String>('time667_big'),
          padding: const EdgeInsets.symmetric(horizontal: 26, vertical: 8),
          decoration: BoxDecoration(
            color: D667.tint(context, widget.accent),
            borderRadius: BorderRadius.circular(D667.rCard),
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              clock,
              maxLines: 1,
              style: pop667(size: 40, color: D667.onTint(context, widget.accent), letterSpacing: -0.5),
            ),
          ),
        ),
      ),
    );
  }

  Widget _quickRow(BuildContext context) {
    return LayoutBuilder(builder: (BuildContext context, BoxConstraints box) {
      final double scale = MediaQuery.textScalerOf(context).scale(14) / 14;
      final int cols = box.maxWidth / scale >= 330 ? 4 : 2;
      const double gap = 8;
      final double w = (box.maxWidth - gap * (cols - 1)) / cols;
      return Wrap(
        spacing: gap,
        runSpacing: gap,
        children: <Widget>[
          for (final (String, int) q in kTimeSheetQuick667)
            SizedBox(width: w, child: _quickTile(context, q.$1, q.$2)),
        ],
      );
    });
  }

  Widget _quickTile(BuildContext context, String key, int hour) {
    final bool on = _h == hour && _m == 0;
    final Color fill = AppColors.textFor(widget.accent);
    final Color fg = on ? Colors.white : D667.ink(context);
    final Color fg2 = on ? Colors.white : D667.soft(context);
    final String clock = TimePhrase656.clock(hour, 0);
    return Semantics(
      button: true,
      selected: on,
      label: '${_t667(key)}, $clock',
      excludeSemantics: true,
      child: GestureDetector(
        key: ValueKey<String>('time667_quick_$hour'),
        behavior: HitTestBehavior.opaque,
        onTap: () => _quick(hour),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 140),
          constraints: const BoxConstraints(minHeight: 54),
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 7),
          decoration: BoxDecoration(
            color: on ? fill : D667.card(context),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: on ? fill : D667.line(context, widget.accent)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(_t667(key), maxLines: 1, style: inter667(size: 13, weight: FontWeight.w700, color: fg)),
              ),
              const SizedBox(height: 2),
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(clock, maxLines: 1, style: inter667(size: 12, weight: FontWeight.w500, color: fg2)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _wheels(BuildContext context, double height, double extent) {
    final Color band = D667.tint(context, widget.accent);
    final List<int> hours = _twelve ? <int>[12, for (int i = 1; i < 12; i++) i] : <int>[for (int i = 0; i < 24; i++) i];
    final int hourIndex = _twelve ? _h % 12 : _h;
    return SizedBox(
      height: height,
      child: Stack(
        alignment: Alignment.center,
        children: <Widget>[
          // Bande de sélection SOUS les chiffres (teinte du rôle, jamais un voile gris par-dessus).
          Container(
            height: extent,
            decoration: BoxDecoration(color: band, borderRadius: BorderRadius.circular(16)),
          ),
          Row(
            children: <Widget>[
              Expanded(
                child: _wheel(
                  context,
                  key: 'time667_hours',
                  label: _t667('tm_hours'),
                  controller: _hourCtl,
                  extent: extent,
                  onChanged: _onHour,
                  items: <String>[for (final int h in hours) _twelve ? '$h' : h.toString().padLeft(2, '0')],
                  selected: hourIndex,
                  looping: true,
                ),
              ),
              ExcludeSemantics(
                child: Text(':', style: pop667(size: 28, color: D667.onTint(context, widget.accent))),
              ),
              Expanded(
                child: _wheel(
                  context,
                  key: 'time667_minutes',
                  label: _t667('tm_minutes'),
                  controller: _minCtl,
                  extent: extent,
                  onChanged: _onMinute,
                  items: <String>[for (final int m in _minutes) m.toString().padLeft(2, '0')],
                  selected: _minutes.indexOf(_m),
                  looping: true,
                ),
              ),
              if (_twelve)
                Expanded(
                  child: _wheel(
                    context,
                    key: 'time667_ampm',
                    label: _t667('tm_ampm'),
                    controller: _ampmCtl,
                    extent: extent,
                    onChanged: _onAmPm,
                    items: const <String>['AM', 'PM'],
                    selected: _pm ? 1 : 0,
                    looping: false,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _wheel(
    BuildContext context, {
    required String key,
    required String label,
    required FixedExtentScrollController controller,
    required double extent,
    required ValueChanged<int> onChanged,
    required List<String> items,
    required int selected,
    required bool looping,
  }) {
    final Color on = D667.onTint(context, widget.accent);
    final Color off = D667.soft(context);
    final List<Widget> children = <Widget>[
      for (int i = 0; i < items.length; i++)
        Center(
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              items[i],
              key: ValueKey<String>('${key}_${items[i]}'),
              style: i == selected
                  ? pop667(size: 28, color: on)
                  : inter667(size: 22, weight: FontWeight.w500, color: off),
            ),
          ),
        ),
    ];
    final int n = items.length;
    final int sel = selected < 0 ? 0 : selected;
    final bool canUp = looping || sel + 1 < n;
    final bool canDown = looping || sel > 0;
    // Lecteur d'écran : la roue dit son nom et sa valeur ; glisser vers le haut / le bas = cran suivant / précédent.
    return Semantics(
      container: true,
      label: label,
      value: items[sel],
      increasedValue: canUp ? items[(sel + 1) % n] : null,
      decreasedValue: canDown ? items[(sel - 1 + n) % n] : null,
      onIncrease: canUp
          ? () => controller.animateToItem(controller.selectedItem + 1,
              duration: const Duration(milliseconds: 160), curve: Curves.easeOut)
          : null,
      onDecrease: canDown
          ? () => controller.animateToItem(controller.selectedItem - 1,
              duration: const Duration(milliseconds: 160), curve: Curves.easeOut)
          : null,
      child: ExcludeSemantics(
        // Roue « à plat » : les chiffres au-dessus et au-dessous restent pleinement lisibles (pas de voile,
        // contrairement à `CupertinoPicker` qui les passe à 45 % d'opacité, ce qui les rendait ternes).
        child: ListWheelScrollView.useDelegate(
          key: ValueKey<String>(key),
          controller: controller,
          itemExtent: extent,
          diameterRatio: 1.6,
          squeeze: 1.05,
          physics: const FixedExtentScrollPhysics(),
          overAndUnderCenterOpacity: 1,
          onSelectedItemChanged: (int i) {
            HapticFeedback.selectionClick();
            onChanged(i);
          },
          childDelegate: looping
              ? ListWheelChildLoopingListDelegate(children: children)
              : ListWheelChildListDelegate(children: children),
        ),
      ),
    );
  }
}
