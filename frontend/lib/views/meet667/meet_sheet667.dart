// 667 — « ORGANISER UNE RENCONTRE GRATUITE » : grande fenêtre.
//
// Qui, quel animal, quel service et quelles dates ; puis jour, heure, durée,
// lieu public (propositions, texte libre, carte), message facultatif.
//   · toutes les heures sont celles du LIEU (`tz` du serveur) ;
//   · aucune adresse privée n'est proposée ;
//   · gratuit, sans engagement : rien n'est débité ni réservé ;
//   · fermée sans envoyer, la saisie est gardée pour ce fil.
// La même fenêtre sert à « Proposer un autre créneau ».
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/time_sheet667.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/services/pre_meet667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/meet_time667.dart';
import 'package:hopetsit/utils/slot663.dart' show durationText663;
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/utils/ux651.dart' show serviceLabel651;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/chat_shared/chat_context0812.dart';
import 'package:hopetsit/views/chat_shared/chat_open0812.dart';
import 'package:hopetsit/views/meet667/meet_kit667.dart';
import 'package:hopetsit/views/meet667/meet_places667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show Face667;
import 'package:hopetsit/widgets/ui661.dart';

/// Saisie gardée quand la fenêtre se ferme sans envoyer.
class MeetDraft667 {
  MeetDraft667({required this.day, required this.hour, required this.minute, required this.duration, this.place, this.placeText = '', this.note = ''});
  final DateTime day;
  final int hour;
  final int minute;
  final int duration;
  final MeetPlace667? place;
  final String placeText;
  final String note;

  static final Map<String, MeetDraft667> kept = <String, MeetDraft667>{};
}

const List<int> kMeetDurations667 = <int>[15, 30, 45, 60];
const List<(int, int)> _quick = <(int, int)>[(10, 0), (12, 30), (15, 0), (18, 0)];

/// Le serveur refuse un départ dans moins de 15 minutes. Pure.
bool meetTooSoon667(DateTime day, int h, int m, DateTime placeNow) =>
    DateTime(day.year, day.month, day.day, h, m).isBefore(placeNow.add(const Duration(minutes: 15)));

/// Renvoie la rencontre créée ou déplacée, null si fermée.
Future<PreMeet667?> showMeetSheet667(
  BuildContext context, {
  required String conversationId,
  required MeetConv667 conv,
  required String peerName,
  required Color accent,
  String peerImage = '',

  /// Déplacer cette rencontre (sinon : en proposer une).
  PreMeet667? move,
}) =>
    showModalBottomSheet<PreMeet667>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      barrierColor: D667.veilOf(context),
      builder: (BuildContext ctx) => MeetSheet667(
        conversationId: conversationId,
        conv: conv,
        peerName: peerName,
        peerImage: peerImage,
        accent: accent,
        move: move,
      ),
    );

class MeetSheet667 extends StatefulWidget {
  const MeetSheet667({
    super.key,
    required this.conversationId,
    required this.conv,
    required this.peerName,
    required this.accent,
    this.peerImage = '',
    this.move,
    this.now,
  });

  final String conversationId;
  final MeetConv667 conv;
  final String peerName;
  final String peerImage;
  final Color accent;
  final PreMeet667? move;

  /// Tests : l'heure qu'il est.
  final DateTime? now;

  @override
  State<MeetSheet667> createState() => _MeetSheet667State();
}

class _MeetSheet667State extends State<MeetSheet667> {
  late DateTime _day;
  int _hour = 18;
  int _minute = 0;
  int _duration = 30;
  MeetPlace667? _place;
  final TextEditingController _placeCtl = TextEditingController();
  final TextEditingController _noteCtl = TextEditingController();
  MeetOrigin667? _origin;
  List<MeetPlace667> _near = const <MeetPlace667>[];

  /// 667 (18/12) — tous les lieux publics proches chargés : la frappe les filtre (le serveur ne cherche pas par nom).
  List<MeetPlace667> _pool = const <MeetPlace667>[];
  final FocusNode _placeFocus = FocusNode();
  final GlobalKey _suggKey = GlobalKey();
  String _lastTyped = '';

  /// « Utiliser “ce que j'ai tapé” » : la liste se replie jusqu'à la prochaine frappe.
  bool _keepTyped = false;

  /// Verrou synchrone : un double appui n'envoie qu'une fois.
  bool _inFlight = false;
  bool _sent = false;
  String _err = '';

  String get _tz => widget.move?.tz.isNotEmpty == true ? widget.move!.tz : widget.conv.tz;
  DateTime get _now => placeNow667(_tz, now: widget.now);
  String get _key => widget.move == null ? widget.conversationId : 'move:${widget.move!.id}';
  ChatContext0812? get _ctx => widget.conv.context;

  @override
  void initState() {
    super.initState();
    final DateTime n = _now;
    _day = DateTime(n.year, n.month, n.day).add(const Duration(days: 1));
    final MeetDraft667? d = MeetDraft667.kept[_key];
    if (d != null) {
      _day = d.day;
      _hour = d.hour;
      _minute = d.minute;
      _duration = d.duration;
      _place = d.place;
      _placeCtl.text = d.placeText;
      _noteCtl.text = d.note;
      if (_day.isBefore(DateTime(n.year, n.month, n.day))) _day = DateTime(n.year, n.month, n.day).add(const Duration(days: 1));
    } else if (widget.move != null) {
      final PreMeet667 m = widget.move!;
      final DateTime w = placeWall667(m.startAt, _tz);
      _day = DateTime(w.year, w.month, w.day);
      _hour = w.hour;
      _minute = w.minute;
      _duration = kMeetDurations667.contains(m.durationMin) ? m.durationMin : 30;
      _place = MeetPlace667(label: m.placeLabel, lat: m.lat, lng: m.lng);
      _placeCtl.text = m.placeLabel;
    }
    _placeCtl.addListener(_onPlaceTyped);
    unawaited(_loadPlaces());
  }

  @override
  void dispose() {
    if (_sent) {
      MeetDraft667.kept.remove(_key);
    } else {
      MeetDraft667.kept[_key] = MeetDraft667(
        day: _day,
        hour: _hour,
        minute: _minute,
        duration: _duration,
        place: _place,
        placeText: _placeCtl.text,
        note: _noteCtl.text,
      );
    }
    _placeCtl.dispose();
    _placeFocus.dispose();
    _noteCtl.dispose();
    super.dispose();
  }

  Future<void> _loadPlaces() async {
    final MeetOrigin667? o = await MeetPlaces667.origin(widget.conv.postId ?? _ctx?.postId);
    if (!mounted || o == null) return;
    _origin = o;
    final List<MeetPlace667> l = await MeetPlaces667.nearby(o, limit: 60);
    if (!mounted) return;
    setState(() {
      _pool = l;
      _near = l.take(3).toList();
      // Un lieu public par défaut : le plus proche, modifiable.
      if (_placeCtl.text.trim().isEmpty && _place == null && _near.isNotEmpty) _setPlace(_near.first);
    });
  }

  /// Le texte a été réécrit : le point de la carte ne correspond plus.
  void _onPlaceTyped() {
    final String now = _placeCtl.text;
    final bool typed = now != _lastTyped;
    _lastTyped = now;
    if (typed) _keepTyped = false;
    if (_place != null && _placeCtl.text.trim() != _place!.label) {
      setState(() => _place = null);
    } else if (mounted) {
      setState(() {});
    }
    // Le clavier ne cache pas la liste : elle est amenée à l'écran après chaque frappe.
    if (typed && _suggesting) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final BuildContext? c = _suggKey.currentContext;
        if (c != null && c.mounted) {
          Scrollable.ensureVisible(c,
              duration: const Duration(milliseconds: 180),
              alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd);
        }
      });
    }
  }

  /// 667 (essai Android, p_26) — « Indique un lieu public » disparaît dès qu'un
  /// lieu est écrit ou choisi ; les autres messages restent jusqu'au prochain envoi.
  String get _shownErr =>
      _err == 'meet667_err_place'.tr && _placeCtl.text.trim().isNotEmpty ? '' : _err;

  /// Suggestions pendant la frappe : 2 lettres au moins, aucun lieu déjà retenu.
  bool get _suggesting => _place == null && !_keepTyped && meetFold667(_placeCtl.text).length >= 2;

  void _choose(MeetPlace667 p) {
    HapticFeedback.selectionClick();
    setState(() => _setPlace(p));
    _lastTyped = _placeCtl.text;
    FocusScope.of(context).unfocus();
  }

  void _useTyped() {
    setState(() => _keepTyped = true);
    FocusScope.of(context).unfocus();
  }

  void _setPlace(MeetPlace667 p) {
    _place = p;
    _placeCtl.text = p.label;
  }

  Future<void> _pickOnMap() async {
    FocusScope.of(context).unfocus();
    final MeetPlace667? p = await pickMeetPlace667(context, accent: widget.accent, origin: _origin, current: _place);
    if (p != null && mounted) setState(() => _setPlace(p));
  }

  Future<void> _pickTime() async {
    FocusScope.of(context).unfocus();
    final TimeOfDay? t = await showTimeSheet667(context, initial: TimeOfDay(hour: _hour, minute: _minute), accent: widget.accent); // 667 — choix de l'heure commun
    if (t != null && mounted) {
      setState(() {
        _hour = t.hour;
        _minute = t.minute;
        _err = '';
      });
    }
  }

  Future<void> _send() async {
    if (_inFlight) return;
    final String place = _placeCtl.text.trim();
    if (place.isEmpty) {
      setState(() => _err = 'meet667_err_place'.tr);
      return;
    }
    if (meetTooSoon667(_day, _hour, _minute, _now)) {
      setState(() => _err = 'meet667_err_past'.tr);
      return;
    }
    _inFlight = true;
    setState(() => _err = '');
    try {
      final String day = meetDayBody667(_day);
      final String time = meetTimeBody667(_hour, _minute);
      final MeetPlace667? p = _place;
      final PreMeet667 m = widget.move == null
          ? await PreMeetStore667.propose(
              widget.conversationId,
              day: day,
              time: time,
              durationMin: _duration,
              placeLabel: place,
              lat: p?.lat,
              lng: p?.lng,
              note: _noteCtl.text,
            )
          : await PreMeetStore667.act(widget.move!, 'reschedule', <String, dynamic>{
              'day': day,
              'time': time,
              'durationMin': _duration,
              'placeLabel': place,
              'lat': p?.lat,
              'lng': p?.lng,
            });
      // Verrou gardé : la fenêtre se ferme, un 2e appui n'envoie rien.
      _sent = true;
      if (mounted) Navigator.of(context).pop(m);
    } catch (e) {
      _inFlight = false;
      if (mounted) setState(() => _err = meetErrorText667(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final bool moving = widget.move != null;
    return RexSheet667(
      key: const ValueKey<String>('meet667_sheet'),
      accent: widget.accent,
      title: (moving ? 'meet667_sheet_move' : 'meet667_sheet_title').tr,
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          _who(context),
          _section(context, 'meet667_day'.tr, Icons.calendar_month_rounded),
          _calendar(context),
          _section(context, 'meet667_time'.tr, Icons.schedule_rounded),
          _times(context),
          if (otherZone667(widget.now ?? DateTime.now(), _tz))
            RexNote667(
              key: const ValueKey<String>('meet667_tz_note'),
              icon: Icons.public_rounded,
              accent: widget.accent,
              text: 'meet667_tz_note'.tr.replaceAll('{time}', meetClock667(widget.now ?? DateTime.now(), _tz)),
            ),
          _section(context, 'meet667_duration'.tr, Icons.hourglass_bottom_rounded),
          _choices(<Widget>[
            for (final int m in kMeetDurations667)
              _chip(
                context,
                key: ValueKey<String>('meet667_dur_$m'),
                label: durationText663(m, TimePhrase656.appLang()),
                on: _duration == m,
                onTap: () => setState(() => _duration = m),
              ),
          ]),
          _section(context, 'meet667_place'.tr, Icons.place_rounded),
          _field(
            context,
            key: const ValueKey<String>('meet667_place_field'),
            controller: _placeCtl,
            hint: 'meet667_place_hint'.tr,
            max: 140,
            focus: _placeFocus,
            suffix: _place != null && _place!.lat != null
                ? Semantics(
                    key: const ValueKey<String>('meet667_place_ok'),
                    label: 'dz667_mp_chosen'.tr,
                    child: Icon(Icons.check_circle_rounded, color: D667.accent(context, widget.accent), size: 22),
                  )
                : null,
          ),
          if (_suggesting) ...<Widget>[
            const SizedBox(height: 8),
            _suggestions(context),
          ] else if (_near.isNotEmpty) ...<Widget>[
            const SizedBox(height: 8),
            _choices(<Widget>[
              for (int i = 0; i < _near.length; i++)
                _chip(
                  context,
                  key: ValueKey<String>('meet667_near_$i'),
                  label: _near[i].label,
                  on: _place?.label == _near[i].label,
                  onTap: () => setState(() => _setPlace(_near[i])),
                ),
            ]),
          ],
          const SizedBox(height: 10),
          Secondary661(
            key: const ValueKey<String>('meet667_on_map'),
            label: 'meet667_on_map'.tr,
            icon: Icons.map_rounded,
            accent: widget.accent,
            onTap: _pickOnMap,
          ),
          RexNote667(text: 'meet667_place_safe'.tr, accent: widget.accent),
          if (!moving) ...<Widget>[
            _section(context, 'meet667_note'.tr, Icons.edit_note_rounded),
            _field(
              context,
              key: const ValueKey<String>('meet667_note_field'),
              controller: _noteCtl,
              hint: 'meet667_note_hint'.tr,
              max: 300,
              lines: 3,
            ),
          ],
          const SizedBox(height: 6),
        ],
      ),
      bottom: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (_shownErr.isNotEmpty)
            Container(
              key: const ValueKey<String>('meet667_sheet_err'),
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 10),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: D667.tint(context, D667.amber.main),
                borderRadius: BorderRadius.circular(D667.rInfo),
              ),
              child: Text(_shownErr, style: inter667(size: 14, weight: FontWeight.w600, color: D667.onTint(context, D667.amber.main))),
            ),
          Primary661(
            key: const ValueKey<String>('meet667_send'),
            label: (moving ? 'meet667_send_move' : 'meet667_send').tr,
            icon: Icons.event_available_rounded,
            accent: widget.accent,
            loading: _inFlight,
            twoLines: true,
            onTap: _send,
          ),
          const SizedBox(height: 6),
          Text(
            'meet667_free'.tr,
            textAlign: TextAlign.center,
            style: inter667(size: 12.5, color: D667.soft(context)),
          ),
        ],
      ),
    );
  }

  Widget _who(BuildContext context) {
    final String first = ChatOpen0812.firstNameOf(widget.peerName);
    final String pet = chatPetsLabel0812(_ctx?.petNames ?? const <String>[]);
    final String service = _ctx == null ? '' : serviceLabel651(_ctx!.serviceType);
    final String slot = _ctx == null ? '' : chatSlotLabel0812(_ctx!, now: widget.now);
    final String sub = <String>[service, slot].where((String s) => s.trim().isNotEmpty).join(' · ');
    return Container(
      key: const ValueKey<String>('meet667_who'),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: D667.tint(context, widget.accent), borderRadius: BorderRadius.circular(22)),
      child: Row(
        children: <Widget>[
          Face667(name: widget.peerName, url: widget.peerImage, accent: widget.accent, size: 50),
          if (pet.isNotEmpty) ...<Widget>[
            const SizedBox(width: 8),
            Face667(name: pet, url: _ctx?.petPhoto ?? '', icon: Icons.pets_rounded, accent: widget.accent, size: 50),
          ],
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(
                  pet.isEmpty ? first : 'meet667_pair'.tr.replaceAll('{pet}', pet).replaceAll('{name}', first),
                  style: pop667(size: 17, color: D667.ink(context)),
                ),
                if (sub.isNotEmpty) ...<Widget>[
                  const SizedBox(height: 2),
                  Text(sub, style: inter667(size: 13.5, weight: FontWeight.w600, color: D667.onTint(context, widget.accent))),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _section(BuildContext context, String text, IconData icon) => Padding(
        padding: const EdgeInsets.fromLTRB(2, 18, 2, 8),
        child: Row(
          children: <Widget>[
            Icon(icon, size: 19, color: D667.accent(context, widget.accent)),
            const SizedBox(width: 8),
            Expanded(child: Text(text, style: pop667(size: 16, color: D667.ink(context)))),
          ],
        ),
      );

  Widget _calendar(BuildContext context) {
    final DateTime n = _now;
    final DateTime first = DateTime(n.year, n.month, n.day);
    return Container(
      decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(22)),
      clipBehavior: Clip.antiAlias,
      child: Theme(
        data: U661.pickerTheme(context, widget.accent),
        // Texte agrandi : la grille des jours reste entière.
        child: MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.25,
          child: CalendarDatePicker(
            key: const ValueKey<String>('meet667_calendar'),
            initialDate: _day.isBefore(first) ? first : _day,
            firstDate: first,
            lastDate: first.add(const Duration(days: 59)),
            currentDate: first,
            onDateChanged: (DateTime d) => setState(() {
              _day = DateTime(d.year, d.month, d.day);
              _err = '';
            }),
          ),
        ),
      ),
    );
  }

  Widget _times(BuildContext context) {
    final DateTime n = _now;
    // Une heure rapide déjà passée pour ce jour reste lisible dans « Autre heure ».
    final bool custom = !_quick.contains((_hour, _minute)) || meetTooSoon667(_day, _hour, _minute, n);
    return _choices(<Widget>[
      for (final (int, int) t in _quick)
        if (!meetTooSoon667(_day, t.$1, t.$2, n))
          _chip(
            context,
            key: ValueKey<String>('meet667_time_${t.$1}_${t.$2}'),
            label: TimePhrase656.clock(t.$1, t.$2),
            on: _hour == t.$1 && _minute == t.$2,
            onTap: () => setState(() {
              _hour = t.$1;
              _minute = t.$2;
              _err = '';
            }),
          ),
      _chip(
        context,
        key: const ValueKey<String>('meet667_time_other'),
        label: custom ? TimePhrase656.clock(_hour, _minute) : 'meet667_time_other'.tr,
        icon: Icons.edit_rounded,
        on: custom,
        onTap: _pickTime,
      ),
    ]);
  }

  Widget _choices(List<Widget> children) => Wrap(spacing: 8, runSpacing: 8, children: children);

  Widget _chip(
    BuildContext context, {
    required Key key,
    required String label,
    required bool on,
    required VoidCallback onTap,
    IconData? icon,
  }) {
    final Color fg = on ? Colors.white : D667.ink(context);
    return Semantics(
      button: true,
      selected: on,
      child: Material(
        color: on ? D667.of(widget.accent).end : D667.card(context),
        borderRadius: BorderRadius.circular(22),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: key,
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 44),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  if (icon != null) ...<Widget>[
                    Icon(icon, size: 16, color: on ? Colors.white : D667.accent(context, widget.accent)),
                    const SizedBox(width: 6),
                  ],
                  Flexible(
                    child: Text(label, style: inter667(size: 14.5, weight: FontWeight.w600, color: fg, height: 1.2)),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// 667 (18/12) — liste sous le champ : lieux publics dont le nom contient la frappe, le plus proche d'abord
  /// (5 au plus) ; sans résultat, « Utiliser “…” » et « Choisir sur la carte ».
  Widget _suggestions(BuildContext context) {
    final List<MeetPlace667> hits = meetSuggest667(_pool, _placeCtl.text);
    final String typed = _placeCtl.text.trim();
    final List<Widget> rows = <Widget>[
      for (int i = 0; i < hits.length; i++)
        _suggRow(
          context,
          key: ValueKey<String>('meet667_sugg_$i'),
          icon: meetPlaceIcon667(hits[i].category),
          title: hits[i].label,
          trailing: meetDistance667(hits[i].km),
          onTap: () => _choose(hits[i]),
        ),
      if (hits.isEmpty) ...<Widget>[
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: Text('dz667_mp_none'.tr, style: inter667(size: 13.5, color: D667.soft(context))),
        ),
        _suggRow(
          context,
          key: const ValueKey<String>('meet667_use_typed'),
          icon: Icons.edit_location_alt_rounded,
          title: 'dz667_mp_use'.tr.replaceAll('@text', typed),
          onTap: _useTyped,
        ),
        _suggRow(
          context,
          key: const ValueKey<String>('meet667_sugg_map'),
          icon: Icons.map_rounded,
          title: 'meet667_on_map'.tr,
          onTap: _pickOnMap,
        ),
      ],
    ];
    return Container(
      key: _suggKey,
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: D667.line(context, widget.accent), width: 1.2),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        key: const ValueKey<String>('meet667_suggestions'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          for (int i = 0; i < rows.length; i++) ...<Widget>[
            if (i > 0) Container(height: 1, color: D667.line(context, widget.accent)),
            rows[i],
          ],
        ],
      ),
    );
  }

  Widget _suggRow(
    BuildContext context, {
    required Key key,
    required IconData icon,
    required String title,
    required VoidCallback onTap,
    String trailing = '',
  }) {
    return Semantics(
      button: true,
      label: trailing.isEmpty ? title : '$title, $trailing',
      excludeSemantics: true,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          key: key,
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 54),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              child: Row(
                children: <Widget>[
                  Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(color: D667.tint(context, widget.accent), shape: BoxShape.circle),
                    child: Icon(icon, size: 19, color: D667.onTint(context, widget.accent)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: inter667(size: 15, weight: FontWeight.w600, color: D667.ink(context), height: 1.25)),
                  ),
                  if (trailing.isNotEmpty) ...<Widget>[
                    const SizedBox(width: 8),
                    Text(trailing, style: inter667(size: 13.5, weight: FontWeight.w500, color: D667.soft(context))),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _field(
    BuildContext context, {
    required Key key,
    required TextEditingController controller,
    required String hint,
    required int max,
    int lines = 1,
    FocusNode? focus,
    Widget? suffix,
  }) {
    final OutlineInputBorder b = OutlineInputBorder(
      borderRadius: BorderRadius.circular(18),
      borderSide: BorderSide(color: D667.line(context, widget.accent), width: 1.4),
    );
    return TextField(
      key: key,
      controller: controller,
      focusNode: focus,
      minLines: lines,
      maxLines: lines == 1 ? 2 : 5,
      inputFormatters: <TextInputFormatter>[LengthLimitingTextInputFormatter(max)],
      textCapitalization: TextCapitalization.sentences,
      style: inter667(size: 15, color: D667.ink(context)),
      cursorColor: widget.accent,
      decoration: InputDecoration(
        hintText: hint,
        hintMaxLines: 2,
        suffixIcon: suffix,
        hintStyle: inter667(size: 15, color: D667.soft(context)),
        filled: true,
        fillColor: D667.card(context),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: b,
        enabledBorder: b,
        focusedBorder: b.copyWith(borderSide: BorderSide(color: D667.of(widget.accent).main, width: 2)),
      ),
    );
  }
}
