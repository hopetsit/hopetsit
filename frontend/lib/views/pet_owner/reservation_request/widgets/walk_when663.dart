// 663 (lot FORMULAIRE, essai de Daniel du 12/12/2026) — « Quand ? » d'une PROMENADE en trois blocs bien séparés :
//   Jour            : Aujourd'hui · Demain · Choisir une date   (+ la date complète choisie, en grand)
//   Heure de départ : Dès que possible · Dans 30 min (l'heure obtenue) · Choisir une heure   (aujourd'hui)
//                     Choisir une heure                                                      (autre jour)
//                     + le délai avant le départ (« Départ dans 30 min »), distinct de la durée
//                     + la correction quand le départ est déjà passé
//   Durée           : 30 min · 1 h · 1 h 30 · … (couleur promeneur)
// Widget SANS état ni Rx : toutes les valeurs sont lues par l'Obx de l'écran (règle d'or GetX) et passées ici.
// Couleurs : kit 662 uniquement (zéro gris).
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667;

import 'package:hopetsit/widgets/time_sheet667.dart';

import 'pub662_kit.dart';

/// 663 — sélecteur de l'HEURE DE DÉPART (24 h, saisie directe, tons du kit 662, aucun gris) : le même pour le
/// formulaire connecté et pour le parcours sans compte (« publier d'abord »).
Future<TimeOfDay?> showWalkTimePicker663(BuildContext context, TimeOfDay initial) =>
    // 667 (18/12, Daniel : « plus moderne et facile ») — la feuille commune du choix de l'heure.
    showTimeSheet667(context, initial: initial);

class WalkWhen663 extends StatelessWidget {
  const WalkWhen663({
    super.key,
    required this.dayKind,
    required this.dayLabel,
    required this.startMode,
    required this.timeLabel,
    required this.in30Label,
    required this.asapLabel,
    required this.leadLabel,
    required this.durations,
    required this.selectedDuration,
    required this.durationLabel,
    required this.past,
    required this.missingTime,
    required this.onToday,
    required this.onTomorrow,
    required this.onPickDate,
    required this.onAsap,
    required this.onIn30,
    required this.onPickTime,
    required this.onDuration,
    required this.onFixAsap,
  });

  /// 'today' | 'tomorrow' | 'other' | '' (rien de choisi).
  final String dayKind;

  /// « Demain, dimanche 13 décembre » ('' sans jour).
  final String dayLabel;

  /// '' | 'asap' | 'in30' | 'at'.
  final String startMode;

  /// Heure retenue (« 10 h 30 »), '' sans heure.
  final String timeLabel;

  /// Heure obtenue par « Dans 30 min » (« 15 h 25 »).
  final String in30Label;

  /// Heure obtenue par « Dès que possible » (« 15 h 10 »).
  final String asapLabel;

  /// Délai avant le départ (« Départ dans 30 min »), '' si sans objet.
  final String leadLabel;

  final List<String> durations;
  final String? selectedDuration;
  final String Function(String minutes) durationLabel;

  /// Le départ choisi est déjà passé : la correction s'affiche.
  final bool past;

  /// « Publier » a été touché sans heure : le bloc se marque.
  final bool missingTime;

  final VoidCallback onToday;
  final VoidCallback onTomorrow;
  final VoidCallback onPickDate;
  final VoidCallback onAsap;
  final VoidCallback onIn30;
  final VoidCallback onPickTime;
  final ValueChanged<String> onDuration;
  final VoidCallback onFixAsap;

  @override
  Widget build(BuildContext context) {
    final bool today = dayKind == 'today';
    final bool hasDay = dayKind.isNotEmpty;
    return Column(
      key: const Key('form663_walk_when'),
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        // ── Jour ──────────────────────────────────────────────────────────
        _Block663(
          key: const Key('form663_block_day'),
          icon: Icons.calendar_month_rounded,
          title: 'form663_day'.tr,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: <Widget>[
                  Chip662(
                    key: const Key('form663_today'),
                    label: 'form663_today'.tr,
                    selected: dayKind == 'today',
                    onTap: onToday,
                  ),
                  Chip662(
                    key: const Key('form663_tomorrow'),
                    label: 'form663_tomorrow'.tr,
                    selected: dayKind == 'tomorrow',
                    onTap: onTomorrow,
                  ),
                  Chip662(
                    key: const Key('dem661_day_start'),
                    label: 'form663_pick_date'.tr,
                    selected: dayKind == 'other',
                    leading: Icon(Icons.event_rounded,
                        size: 18, color: dayKind == 'other' ? Colors.white : P662.accentText(context)),
                    onTap: onPickDate,
                  ),
                ],
              ),
              if (dayLabel.isNotEmpty) ...<Widget>[
                const SizedBox(height: 10),
                Text(
                  dayLabel,
                  key: const Key('form663_day_value'),
                  maxLines: 2,
                  style: P662.strong(context, size: 16.5),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 10),
        // ── Heure de départ ───────────────────────────────────────────────
        _Block663(
          key: const Key('form663_block_start'),
          icon: Icons.schedule_rounded,
          title: 'form663_start'.tr,
          error: missingTime || past,
          child: !hasDay
              ? Text('form663_choose_time_hint'.tr, style: P662.help(context))
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: <Widget>[
                        if (today) ...<Widget>[
                          Chip662(
                            key: const Key('form663_asap'),
                            label: 'form663_asap'.tr,
                            selected: startMode == 'asap',
                            onTap: onAsap,
                          ),
                          Chip662(
                            key: const Key('form663_in30'),
                            label: '${'form663_in30'.tr} · $in30Label',
                            selected: startMode == 'in30',
                            onTap: onIn30,
                          ),
                        ],
                        Chip662(
                          key: const Key('form663_pick_time'),
                          label: startMode == 'at' && timeLabel.isNotEmpty ? timeLabel : 'form663_pick_time'.tr,
                          selected: startMode == 'at' && timeLabel.isNotEmpty,
                          leading: Icon(Icons.access_time_rounded,
                              size: 18,
                              color: startMode == 'at' && timeLabel.isNotEmpty
                                  ? Colors.white
                                  : P662.accentText(context)),
                          onTap: onPickTime,
                        ),
                      ],
                    ),
                    if (startMode == 'asap' && !past) ...<Widget>[
                      const SizedBox(height: 10),
                      _Pill663(
                        key: const Key('form663_asap_hint'),
                        icon: Icons.directions_walk_rounded,
                        text: 'form663_asap_hint'.tr.replaceAll('{time}', asapLabel),
                      ),
                    ] else if (leadLabel.isNotEmpty && !past) ...<Widget>[
                      const SizedBox(height: 10),
                      _Pill663(
                        key: const Key('form663_lead'),
                        icon: Icons.hourglass_bottom_rounded,
                        text: leadLabel,
                      ),
                    ] else if (startMode == 'at' && timeLabel.isNotEmpty && !past) ...<Widget>[
                      const SizedBox(height: 10),
                      _Pill663(
                        key: const Key('form663_at_hint'),
                        icon: Icons.directions_walk_rounded,
                        text: 'form663_at_hint'.tr.replaceAll('{time}', timeLabel),
                      ),
                    ],
                    if (past) ...<Widget>[
                      const SizedBox(height: 10),
                      _PastFix663(asapLabel: asapLabel, onFixAsap: onFixAsap, onPickTime: onPickTime),
                    ],
                  ],
                ),
        ),
        const SizedBox(height: 10),
        // ── Durée ─────────────────────────────────────────────────────────
        _Block663(
          key: const Key('form663_block_duration'),
          icon: Icons.timer_outlined,
          title: 'form663_duration'.tr,
          child: Wrap(
            key: const Key('dem661_duration'),
            spacing: 8,
            runSpacing: 8,
            children: <Widget>[
              for (final m in durations)
                Chip662(
                  key: Key('dem661_walk_$m'),
                  label: durationLabel(m),
                  selected: selectedDuration == m,
                  onTap: () => onDuration(m),
                  selectedColor: P662.walker,
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Un des trois blocs : petit titre avec icône, contenu ; filet rouge si oublié.
class _Block663 extends StatelessWidget {
  const _Block663({super.key, required this.icon, required this.title, required this.child, this.error = false});
  final IconData icon;
  final String title;
  final Widget child;
  final bool error;

  @override
  Widget build(BuildContext context) {
    // 667 (lot A) — plus de boîte dans la carte : un titre Poppins et ses
    // pastilles, posés sur la carte du formulaire. Le filet rouge ne revient
    // que si le bloc a été oublié (même règle qu'avant).
    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      width: double.infinity,
      padding: error ? const EdgeInsets.fromLTRB(12, 10, 12, 12) : const EdgeInsets.fromLTRB(2, 6, 2, 6),
      decoration: BoxDecoration(
        color: error ? P662.surface(context) : Colors.transparent,
        borderRadius: BorderRadius.circular(18),
        border: error ? Border.all(color: P662.error, width: 1.5) : null,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              Container(
                width: 32,
                height: 32,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: P662.chipBg(context), borderRadius: BorderRadius.circular(10)),
                child: Icon(icon, size: 18, color: P662.chipFg(context)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(title, maxLines: 2, style: pop667(size: 16, color: P662.ink(context))),
              ),
            ],
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }
}

/// Le délai avant le départ (ou l'heure prévue) : pastille orange pâle, distincte des puces de durée (vertes).
class _Pill663 extends StatelessWidget {
  const _Pill663({super.key, required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: P662.pale(context, P662.owner),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Icon(icon, size: 17, color: P662.accentText(context)),
          const SizedBox(width: 8),
          Flexible(
            child: Text(text, maxLines: 2, style: P662.strong(context, color: P662.chipFg(context), size: 14)),
          ),
        ],
      ),
    );
  }
}

/// Départ déjà passé : ce qui se passe, et deux corrections en un appui.
class _PastFix663 extends StatelessWidget {
  const _PastFix663({required this.asapLabel, required this.onFixAsap, required this.onPickTime});
  final String asapLabel;
  final VoidCallback onFixAsap;
  final VoidCallback onPickTime;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('form663_past'),
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: P662.surface(context),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: P662.error, width: 1.2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              const Icon(Icons.error_outline_rounded, size: 18, color: P662.error),
              const SizedBox(width: 8),
              Expanded(
                child: Text('form663_past_title'.tr, style: P662.strong(context, color: P662.error, size: 14.5)),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text('form663_past_body'.tr, style: P662.help(context)),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: <Widget>[
              Chip662(
                key: const Key('form663_past_asap'),
                label: 'form663_past_asap'.tr.replaceAll('{time}', asapLabel),
                selected: true,
                onTap: onFixAsap,
              ),
              Chip662(
                key: const Key('form663_past_pick'),
                label: 'form663_past_pick'.tr,
                selected: false,
                onTap: onPickTime,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
