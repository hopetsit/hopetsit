// v565 (point 24 / contrat §7) — feuille « Animal récupéré » / « Animal rendu ».
//
// Remplace, pour le build 565, la feuille v532 `views/shared/handover_proof_sheet.dart`
// (conservée intacte : elle appartient à un autre lot). Différences :
//   • la PHOTO est FACULTATIVE dans les deux sens (Daniel, 14/09 : « photo
//     optionnelle, position GPS horodatée ») ;
//   • la POSITION GPS est capturée à l'ouverture (silencieuse, meilleure
//     précision possible en 8 s) et renvoyée avec la preuve (`lat`/`lng`) ;
//   • à la récupération, le CODE de remise dicté par le propriétaire reste
//     proposé : il faut au moins le code OU la photo OU la position pour valider.
//
// Renvoie `null` si l'utilisateur annule, sinon [HandoverActionResult].
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/booking/widgets/booking667_kit.dart' show ResaSheetHandle667;
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:image_picker/image_picker.dart';

import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/views/booking/handover/handover_kit667.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart' show hubPetName0812;
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart' show hubWhenLines664;
import 'package:hopetsit/views/booking/widgets/rdv661.dart'
    show hubIsWalk664, rdvCall661, rdvCodeOpensDayPhrase661, rdvCodeOpensPhrase661, rdvDialable661, rdvOtherFirstName661, rdvOtherPhone661;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/meet667/meet_kit667.dart' show RexLine667, RexPanel667;
import 'package:hopetsit/widgets/report_dialog.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/de_nom667.dart';

class HandoverActionResult {
  final File? photo;
  final String? code;
  final double? lat;
  final double? lng;
  const HandoverActionResult({this.photo, this.code, this.lat, this.lng});
}

/// 08/12 — essai réel : l'erreur s'affichait brute (« ApiException(statusCode:
/// 422… ») ou en anglais. Message clair et traduit selon le code serveur.
String handoverErrorText0812(Object e, {String name = ''}) {
  final String who = name.trim();
  if (e is NetworkUnreachableException ||
      e is TimeoutException ||
      e is SocketException) {
    return 'e0812_network'.tr;
  }
  if (e is ApiException) {
    final dynamic d = e.details;
    final code = d is Map ? '${d['code'] ?? ''}' : '';
    switch (code) {
      case 'HANDOVER_CODE_INVALID':
        final left = d is Map ? d['attemptsLeft'] : null;
        // 661 — « appelle Camille » : le bouton « Appeler » suit (feuille).
        if (who.isNotEmpty) {
          final base = 'rdv661_code_wrong'.tr.nom667('{name}', who);
          return left is num && left > 0
              ? '$base ${'rdv661_attempts_left'.tr.replaceAll('{n}', '${left.toInt()}')}'
              : base;
        }
        return left is num && left > 0
            ? 'e0812_code_wrong_n'.trParams({'n': '${left.toInt()}'})
            : 'e0812_code_wrong'.tr;
      case 'HANDOVER_CODE_LOCKED':
        if (who.isNotEmpty) {
          return 'rdv661_code_locked'.tr.nom667('{name}', who);
        }
        return 'e0812_code_locked'.tr;
      case 'HANDOVER_CODE_REQUIRED':
        return 'e0812_code_required'.tr;
      case 'HANDOVER_PHOTO_REQUIRED':
        return 'e0812_photo_required'.tr;
      case 'SERVICE_NOT_STARTED_YET':
        // 661 — l'heure exacte renvoyée par le serveur (`handoverOpensAt661`) :
        // « C'est encore trop tôt. Code disponible jeudi dès 7 h. »
        final raw = d is Map ? d['handoverOpensAt661'] : null;
        final opens = raw is String ? DateTime.tryParse(raw)?.toLocal() : null;
        if (opens != null) {
          // 11/12 — rendez-vous sans heure : on annonce le jour, sans heure.
          final bool dayOnly = d is Map && d['dayOnly661'] == true;
          final String when = dayOnly
              ? rdvCodeOpensDayPhrase661(opens)
              : rdvCodeOpensPhrase661(opens);
          return when.isEmpty
              ? 'rdv661_too_early'.tr
              : '${'rdv661_too_early'.tr} $when.';
        }
        return 'e0812_too_early'.tr;
      case 'BOOKING_NOT_PAID':
        return 'e0812_not_paid'.tr;
    }
    if (e.statusCode == 429) {
      return who.isNotEmpty
          ? 'rdv661_code_locked'.tr.nom667('{name}', who)
          : 'e0812_code_locked'.tr;
    }
    if (e.statusCode != null && e.statusCode! >= 500) {
      return 'e0812_server'.tr;
    }
  }
  return 'e0812_generic'.tr;
}

/// Capture GPS « meilleur effort » : jamais d'exception, null si refusé,
/// désactivé ou trop long. Utilisée par la feuille et réutilisable par le
/// bandeau d'accueil.
Future<Position?> captureHandoverPosition({
  Duration timeout = const Duration(seconds: 8),
}) async {
  try {
    if (!await Geolocator.isLocationServiceEnabled()) return null;
    var perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) {
      perm = await Geolocator.requestPermission();
    }
    if (perm == LocationPermission.denied ||
        perm == LocationPermission.deniedForever) {
      return null;
    }
    return await Geolocator.getCurrentPosition(
      locationSettings: LocationSettings(
        accuracy: LocationAccuracy.high,
        timeLimit: timeout,
      ),
    );
  } catch (_) {
    try {
      return await Geolocator.getLastKnownPosition();
    } catch (_) {
      return null;
    }
  }
}

class HandoverActionSheet extends StatefulWidget {
  /// true = récupération (début), false = rendu (fin).
  final bool isPickup;
  final Color accent;

  /// 08/12 — envoi FAIT PAR LA FEUILLE : un seul envoi à la fois (roue dans
  /// le bouton), erreur affichée sous le champ, la feuille ne se ferme
  /// qu'après l'accord du serveur. Une erreur lève une exception.
  final Future<void> Function(HandoverActionResult proof)? onSubmit;

  /// 661 — prénom de l'animal (titre « J'ai rendu Rex »), '' = inconnu.
  final String petName;

  /// 661 — prénom et téléphone du propriétaire : code faux ou bloqué →
  /// « appelle Camille » + bouton « Appeler » (seulement si le numéro existe).
  final String callName;
  final String callPhone;

  /// 667 — le dossier : carte de l'animal, dates, « Signaler un problème ».
  /// Sans lui (accès ancien) la fenêtre vit avec les prénoms donnés.
  final BookingModel? booking;

  /// 'sitter' | 'walker' : la pose de Rex. La couleur vient de [accent].
  final String role;

  /// 672 — code envoyé par le propriétaire dans le chat : déjà saisi (modifiable), rien à taper.
  final String presetCode;
  const HandoverActionSheet({
    super.key,
    required this.isPickup,
    required this.accent,
    this.onSubmit,
    this.petName = '',
    this.callName = '',
    this.callPhone = '',
    this.booking,
    this.role = '',
    this.presetCode = '',
  });

  static Future<HandoverActionResult?> show({
    required bool isPickup,
    // 663 (D4 du contrôle de ZOE, PAM) — sans couleur donnée, la feuille prend celle du PROFIL qui l'ouvre
    // (gardien bleu, promeneur vert). Avant : rouge propriétaire par défaut → fond rosé et bouton rouge chez un
    // promeneur, et la pastille GPS verte, translucide sur ce rose, virait au beige-gris (226, 224, 213).
    Color? accent,
    Future<void> Function(HandoverActionResult proof)? onSubmit,
    String petName = '',
    String callName = '',
    String callPhone = '',
    BookingModel? booking,
    String role = '',
    String presetCode = '',
  }) async {
    final r = await Get.bottomSheet<HandoverActionResult>(
      HandoverActionSheet(
        isPickup: isPickup,
        accent: accent ?? AppColors.activeRoleAccent(),
        onSubmit: onSubmit,
        petName: petName.trim().isNotEmpty || booking == null ? petName : hubPetName0812(booking),
        callName: callName.trim().isNotEmpty || booking == null ? callName : rdvOtherFirstName661(booking, isOwner: false),
        callPhone: callPhone.trim().isNotEmpty || booking == null ? callPhone : rdvOtherPhone661(booking, isOwner: false),
        booking: booking,
        role: role,
        presetCode: RegExp(r'^\d{4}$').hasMatch(presetCode.trim()) ? presetCode.trim() : '',
      ),
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Get.isDarkMode ? D667.veilDark : D667.veil, // 667 — voile brun, jamais gris
      // Pendant l'envoi, on ne ferme pas la feuille en glissant.
      enableDrag: true,
    );
    // Fermée par OK, Annuler, Retour ou glissement : le clavier ne doit
    // jamais rester ouvert sur l'écran d'en dessous.
    FocusManager.instance.primaryFocus?.unfocus();
    return r;
  }

  @override
  State<HandoverActionSheet> createState() => _HandoverActionSheetState();
}

class _HandoverActionSheetState extends State<HandoverActionSheet> {
  final ImagePicker _picker = ImagePicker();
  final TextEditingController _codeCtrl = TextEditingController();
  final FocusNode _codeFocus = FocusNode();
  bool _sending = false;
  String? _error;

  /// 661 — le dernier refus portait sur le code (faux / bloqué) : on propose
  /// d'appeler le propriétaire.
  bool _codeTrouble = false;

  /// « Un problème avec le code ? » : l'explication est ouverte.
  bool _help = false;
  File? _photo;
  bool _picking = false;
  // GPS : null tant que la recherche tourne ; `_gpsDone` = recherche finie.
  Position? _pos;
  bool _gpsDone = false;

  @override
  void initState() {
    super.initState();
    if (widget.presetCode.isNotEmpty) _codeCtrl.text = widget.presetCode; // 672
    captureHandoverPosition().then((p) {
      if (!mounted) return;
      setState(() {
        _pos = p;
        _gpsDone = true;
      });
    });
  }

  @override
  void dispose() {
    _codeCtrl.dispose();
    _codeFocus.dispose();
    super.dispose();
  }

  Future<void> _pick(ImageSource source) async {
    if (_picking) return;
    setState(() => _picking = true);
    try {
      final x = await _picker.pickImage(
        source: source,
        imageQuality: 70,
        maxWidth: 1600,
      );
      if (x != null && mounted) setState(() => _photo = File(x.path));
    } catch (_) {
      // Permission refusée / appareil indisponible : on peut valider sans.
    } finally {
      if (mounted) setState(() => _picking = false);
    }
  }

  bool get _canSubmit {
    if (widget.isPickup) {
      final code = _codeCtrl.text.trim();
      if (code.isNotEmpty && code.length != 4) return false;
      return code.length == 4 || _photo != null || _pos != null;
    }
    // 667 — au retour le code est FACULTATIF : vide, ou 4 chiffres.
    final code = _codeCtrl.text.trim();
    return code.isEmpty || code.length == 4;
  }

  HandoverActionResult _proof() => HandoverActionResult(
    photo: _photo,
    code: _codeCtrl.text.trim().length == 4
        ? _codeCtrl.text.trim()
        : null,
    lat: _pos?.latitude,
    lng: _pos?.longitude,
  );

  /// 669 (cas d'Alex) — « Demander le code » : le propriétaire le reçoit tout de suite (notification + e-mail).
  bool _asking = false;
  String _asked = '';
  Future<void> _askCode669() async {
    final String id = widget.booking?.id ?? '';
    if (_asking || id.isEmpty || (_asked.isNotEmpty && _asked != 'code669_fail')) return;
    setState(() => _asking = true);
    String key = 'code669_sent';
    try {
      final dynamic r = await Get.find<ApiClient>().post('/bookings/$id/ask-code669', requiresAuth: true);
      if (r is Map && r['already'] == true) key = 'code669_already';
    } catch (_) {
      key = 'code669_fail';
    }
    if (!mounted) return;
    setState(() {
      _asking = false;
      _asked = key;
    });
  }

  Future<void> _submit() async {
    if (_sending || !_canSubmit) return; // double appui : ignoré
    _codeFocus.unfocus();
    final proof = _proof();
    if (widget.onSubmit == null) {
      Navigator.of(context).pop(proof);
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await widget.onSubmit!(proof);
      if (!mounted) return;
      // Accord du serveur : on ferme UNE fois, clavier déjà rangé.
      Navigator.of(context).pop(proof);
    } catch (e) {
      if (!mounted) return;
      final String code = e is ApiException && e.details is Map
          ? '${(e.details as Map)['code'] ?? ''}'
          : '';
      setState(() {
        _sending = false;
        _error = handoverErrorText0812(e, name: widget.callName);
        _codeTrouble = code == 'HANDOVER_CODE_INVALID' ||
            code == 'HANDOVER_CODE_LOCKED' ||
            (e is ApiException && e.statusCode == 429);
      });
      // Code refusé : les 4 chiffres sont sélectionnés, on retape par-dessus.
      if (e is ApiException &&
          '${(e.details is Map ? e.details['code'] : '')}' ==
              'HANDOVER_CODE_INVALID') {
        _codeCtrl.selection = TextSelection(
          baseOffset: 0,
          extentOffset: _codeCtrl.text.length,
        );
        _codeFocus.requestFocus();
      }
    }
  }

  /// Hauteur maximale : l'écran moins le clavier et la barre d'état (lue sur
  /// la vue : la route de `Get.bottomSheet` retire la marge du haut).
  double _maxSheetHeight(BuildContext context, double keyboard) {
    final screen = MediaQuery.of(context).size.height;
    final top = MediaQueryData.fromView(View.of(context)).padding.top;
    final h = screen - keyboard - top - 8;
    return h > 240 ? h : double.infinity;
  }

  String get _pet => widget.petName.trim().isNotEmpty ? widget.petName.trim() : anyPet677(isOwner: false); // 677 — lu par le prestataire
  String get _name => widget.callName.trim().isNotEmpty ? widget.callName.trim() : 'role_owner'.tr;
  bool get _walk => widget.booking != null ? hubIsWalk664(widget.booking!) : widget.role == 'walker';
  RexPose667 get _pose {
    final Role667 c = D667.of(widget.accent);
    return rexOf667(widget.role.isNotEmpty
        ? widget.role
        : (identical(c, D667.walker) ? 'walker' : (identical(c, D667.sitter) ? 'sitter' : 'owner')));
  }

  /// « Signaler un problème » (prestataire) : le signalement existant, lu par
  /// une personne dans l'admin. Le propriétaire, lui, bloque le versement.
  Future<void> _report() => ReportDialog.show(
        context: context,
        targetType: 'profile',
        targetId: widget.booking!.owner.id,
        initialReason: 'other',
      );

  /// Le panneau teinté, avec Rex. Clavier ouvert : une ligne, pour que les
  /// cases restent visibles.
  Widget _panel(BuildContext context, {required bool compact}) {
    final BookingModel? b = widget.booking;
    final String service = b != null ? hoService677(b) : (_walk ? 'bh0812_step_walk' : 'bh0812_step_sit').tr;
    if (!widget.isPickup) {
      return RexPanel667(
        accent: widget.accent,
        eyebrow: 'ho667_end'.tr,
        title: 'ho667_same'.tr,
        pose: _pose,
        compact: compact,
        lines: <RexLine667>[RexLine667((_walk ? 'ho667_end_walk' : 'ho667_end_sit').tr)],
      );
    }
    final w = b == null ? null : hubWhenLines664(b);
    final String hour = w == null || !_walk ? '' : w.time.split(' · ').first;
    return RexPanel667(
      accent: widget.accent,
      eyebrow: <String>[service, if (hour.isNotEmpty) hour].join(' · '),
      title: hoWith667(_pet, widget.callName),
      pose: _pose,
      compact: compact,
      lines: <RexLine667>[if (w != null && w.day.isNotEmpty) RexLine667(w.day)],
    );
  }

  /// Photo facultative (maquette « Photo ») : envoyée AVEC la confirmation.
  Widget _photoCard(BuildContext context) {
    final Color accent = widget.accent;
    final Color fg = D667.onTint(context, accent);
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
      decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(D667.rCard)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Text('ho667_photo_t'.tr.nom667('{pet}', _pet), style: pop667(size: 16.5, color: D667.ink(context))),
          const SizedBox(height: 2),
          Text('ho667_photo_opt'.tr.nom667('{pet}', _pet), style: inter667(size: 13.5, color: D667.soft(context))),
          const SizedBox(height: 10),
          Semantics(
            button: true,
            label: 'handover_take_photo'.tr,
            excludeSemantics: true,
            child: Material(
              color: D667.tint(context, accent),
              borderRadius: BorderRadius.circular(20),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                key: const ValueKey<String>('ho667_photo'),
                onTap: _picking ? null : () => _pick(ImageSource.camera),
                child: _photo != null
                    ? Stack(
                        alignment: Alignment.bottomRight,
                        children: <Widget>[
                          Image.file(_photo!, height: 168, width: double.infinity, fit: BoxFit.cover),
                          Container(
                            margin: const EdgeInsets.all(12),
                            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
                            decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(22)),
                            child: Text('ho667_retake'.tr, style: inter667(size: 14.5, weight: FontWeight.w700, color: D667.ink(context))),
                          ),
                        ],
                      )
                    : Padding(
                        padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 14),
                        child: Column(
                          children: <Widget>[
                            Icon(Icons.photo_camera_outlined, size: 34, color: fg),
                            const SizedBox(height: 8),
                            Text('handover_take_photo'.tr,
                                textAlign: TextAlign.center, style: pop667(size: 15.5, color: fg)),
                            const SizedBox(height: 2),
                            Text((widget.isPickup ? 'ho667_photo_in' : 'ho667_photo_out').tr,
                                textAlign: TextAlign.center, style: inter667(size: 13.5, color: D667.ink(context))),
                          ],
                        ),
                      ),
              ),
            ),
          ),
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 16,
            children: <Widget>[
              Link661(
                label: 'handover_from_gallery'.tr,
                icon: Icons.image_outlined,
                color: D667.accent(context, accent),
                onTap: _picking ? null : () => _pick(ImageSource.gallery),
              ),
              if (_photo != null)
                Link661(
                  label: 'handover_remove_photo'.tr,
                  icon: Icons.close_rounded,
                  color: D667.accent(context, accent),
                  onTap: () => setState(() => _photo = null),
                ),
            ],
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final double bottom = MediaQuery.of(context).viewInsets.bottom;
    final bool kb = bottom > 0;
    // Daniel : on ne réduit que sur les petits téléphones (moins de 700 de haut).
    final bool small = MediaQuery.sizeOf(context).height < 700;
    final Color accent = widget.accent;
    final int typed = _codeCtrl.text.trim().length;
    final Color bad = D667.dark(context) ? const Color(0xFFFFB4A8) : const Color(0xFFB42318);
    // Retour système pendant l'envoi : ignoré (une seule transition).
    // ZOE 658 (vu au simulateur) : `Get.bottomSheet` décale DÉJÀ la feuille
    // de la hauteur du clavier. `bottom` ne sert qu'à savoir s'il est ouvert.
    return PopScope(
      canPop: !_sending,
      // ZOE 658 — la feuille s'arrête sous l'heure et l'encoche : clavier
      // ouvert, le contenu défile au lieu de passer sous la barre d'état.
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: _maxSheetHeight(context, bottom)),
        child: Material(
          color: Colors.transparent,
          child: Container(
            // Fond de page : la carte, le panneau et les cases s'en détachent.
            decoration: BoxDecoration(
              color: D667.page(context),
              borderRadius: const BorderRadius.vertical(top: Radius.circular(D667.rSheet)),
              border: D667.dark(context) ? Border.all(color: D667.lineDark) : null,
            ),
            // v569 — le bas d'une feuille modale n'est jamais protégé par Flutter :
            // on complète ce que le SafeArea applique (0 sur le Samsung de Daniel).
            padding: EdgeInsets.only(top: 10, bottom: 10 + (kb ? 0 : appBottomInsetInsideSafeArea(context))),
            child: SafeArea(
              top: false,
              // 08/12 (essai réel de Daniel) : le clavier cachait « Confirmer ».
              // Le contenu défile, le bouton reste épinglé au-dessus du clavier.
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  ResaSheetHandle667(accent: accent),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 8, 8, 4),
                    child: Row(
                      children: <Widget>[
                        Expanded(
                          child: Semantics(
                            header: true,
                            child: Text(
                              widget.isPickup
                                  ? 'bh0812_a_enter_code'.tr
                                  : 'ho667_back_title'.tr.nom667('{pet}', _pet),
                              style: pop667(size: 21, color: D667.ink(context)),
                            ),
                          ),
                        ),
                        IconButton(
                          key: const ValueKey<String>('ho667_close'),
                          tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                          constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                          onPressed: _sending ? null : () => Navigator.of(context).pop(),
                          icon: Icon(Icons.close_rounded, size: 24, color: D667.ink(context)),
                        ),
                      ],
                    ),
                  ),
                  Flexible(
                    child: GestureDetector(
                      behavior: HitTestBehavior.translucent,
                      onTap: () => FocusScope.of(context).unfocus(),
                      child: SingleChildScrollView(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: <Widget>[
                            // La carte de l'animal (au retour ; à la remise, le
                            // panneau dit déjà « Rex avec Camille »).
                            if (!widget.isPickup && widget.booking != null && !kb) ...<Widget>[
                              DecoratedBox(
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(D667.rCard),
                                  boxShadow: D667.cardShadow(context, accent),
                                ),
                                child: HandoverPet667(booking: widget.booking!, isOwner: false, accent: accent),
                              ),
                              const SizedBox(height: 12),
                            ],
                            _panel(context, compact: kb || small),
                            SizedBox(height: kb || small ? 14 : 22),
                            HandoverAsk667(
                              title: (widget.isPickup ? 'ho667_ask' : 'ho667_q_returned')
                                  .tr
                                  .nom667('{pet}', _pet)
                                  .nom667('{name}', _name),
                              sub: (widget.isPickup ? 'ho667_ask_sub' : 'ho667_q_returned_sub')
                                  .tr
                                  .nom667('{pet}', _pet)
                                  .nom667('{name}', _name),
                            ),
                            const SizedBox(height: 16),

                            // ── Le code : 4 cases, jamais prérempli. Au retour,
                            // le MÊME code, FACULTATIF.
                            CodeField667(
                              controller: _codeCtrl,
                              focusNode: _codeFocus,
                              accent: accent,
                              error: _codeTrouble && _error != null,
                              enabled: !_sending,
                              semanticsLabel: (widget.isPickup ? 'handover_code_label' : 'ret667_code_label').tr,
                              onChanged: (String v) {
                                setState(() {
                                  _error = null;
                                  _codeTrouble = false;
                                });
                                // 4 chiffres saisis : on range le clavier, le bouton
                                // « Confirmer » est alors entièrement visible.
                                if (v.trim().length == 4) _codeFocus.unfocus();
                              },
                            ),
                            const SizedBox(height: 10),
                            if (_error != null && (widget.isPickup || _codeTrouble))
                              Semantics(
                                liveRegion: true,
                                child: Text(
                                  displayError667(_error!), // jamais un texte technique
                                  key: const ValueKey<String>('ho667_error'),
                                  textAlign: TextAlign.center,
                                  style: inter667(size: 14, weight: FontWeight.w600, color: bad, height: 1.4),
                                ),
                              )
                            else
                              Text(
                                typed == 4
                                    ? 'ho667_full'.tr
                                    : (typed == 0 && !widget.isPickup
                                        ? 'ret667_code_label'.tr
                                        : 'ho667_count'.tr.replaceAll('{n}', '$typed')),
                                key: const ValueKey<String>('ho667_count'),
                                textAlign: TextAlign.center,
                                style: inter667(size: 13.5, weight: FontWeight.w600, color: D667.soft(context)),
                              ),
                            if (widget.isPickup && typed < 4 && (widget.booking?.id ?? '').isNotEmpty) ...<Widget>[
                              const SizedBox(height: 10),
                              if (_asked.isNotEmpty)
                                Semantics(
                                  liveRegion: true,
                                  child: Text(
                                    _asked.tr.nom667('{name}', _name),
                                    key: const ValueKey<String>('code669_asked'),
                                    textAlign: TextAlign.center,
                                    style: inter667(size: 14, weight: FontWeight.w600, color: D667.ink(context), height: 1.4),
                                  ),
                                ),
                              if (_asked.isEmpty || _asked == 'code669_fail')
                                Secondary662(
                                  key: const ValueKey<String>('code669_ask'),
                                  label: 'code669_ask'.tr.nom667('{name}', _name),
                                  icon: Icons.sms_rounded,
                                  loading: _asking,
                                  onTap: _asking || _sending ? null : _askCode669,
                                ),
                            ],
                            if ((_codeTrouble || _help) && rdvDialable661(widget.callPhone).isNotEmpty) ...<Widget>[
                              const SizedBox(height: 10),
                              Secondary662(
                                key: const ValueKey<String>('rdv661_sheet_call'),
                                label: 'rdv661_call_name'.tr.nom667('{name}', _name),
                                icon: Icons.call_rounded,
                                onTap: () => rdvCall661(widget.callPhone),
                              ),
                            ],
                            if (_help) ...<Widget>[
                              const SizedBox(height: 12),
                              Text(
                                'ho667_help_p'.tr.nom667('{pet}', _pet).nom667('{name}', _name),
                                key: const ValueKey<String>('ho667_help_text'),
                                textAlign: TextAlign.center,
                                style: inter667(size: 14, color: D667.ink(context), height: 1.45),
                              ),
                            ],
                            const SizedBox(height: 18),

                            // ── La règle, la vraie : le début, ou le versement.
                            if (widget.isPickup)
                              HandoverRule667(
                                accent: accent,
                                title: 'ho667_valid_start'.tr,
                                text: 'code669_without'.tr.nom667('{pet}', _pet),
                              )
                            else
                              HandoverRule667(
                                key: const ValueKey<String>('ho667_rule'),
                                accent: accent,
                                title: 'ho667_rule_t'.tr,
                                text: 'ho667_rule_p'.tr.nom667('{name}', _name),
                              ),
                            const SizedBox(height: 14),
                            _photoCard(context),
                            const SizedBox(height: 12),
                            _GpsChip(done: _gpsDone, pos: _pos, accent: accent),
                          ],
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 6, 16, 0),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: <Widget>[
                        if (_error != null && !widget.isPickup && !_codeTrouble) ...<Widget>[
                          Text(
                            displayError667(_error!), // 667 — jamais un texte technique
                            textAlign: TextAlign.center,
                            style: inter667(size: 14, weight: FontWeight.w600, color: bad, height: 1.4),
                          ),
                          const SizedBox(height: 8),
                        ],
                        Primary661(
                          key: const ValueKey<String>('st0912_handover_submit'),
                          // 09/12 (lot E, §6) — code saisi : « Valider le code ».
                          // Au retour : toujours « J'ai rendu Rex ».
                          label: widget.isPickup
                              ? (typed > 0 ? 'st0912_validate_code' : 'rdv661_validate').tr
                              : 'rdv661_p_returned'.tr.nom667('{pet}', _pet),
                          icon: Icons.check_rounded,
                          accent: accent,
                          loading: _sending,
                          twoLines: true,
                          onTap: _canSubmit && !_sending ? _submit : null,
                        ),
                        Center(
                          // Clavier ouvert : « Fermer le clavier » (la saisie
                          // reste). Fermé : l'aide, ou le signalement.
                          child: kb
                              ? Link661(
                                  label: 'e0812_close_keyboard'.tr,
                                  icon: Icons.keyboard_hide_rounded,
                                  color: D667.accent(context, accent),
                                  onTap: () => FocusScope.of(context).unfocus(),
                                )
                              : widget.isPickup
                                  ? Link661(
                                      key: const ValueKey<String>('ho667_code_help'),
                                      label: 'ho667_code_help'.tr,
                                      color: D667.accent(context, accent),
                                      onTap: () => setState(() => _help = !_help),
                                    )
                                  : (widget.booking?.owner.id ?? '').isEmpty
                                      ? const SizedBox(height: 8)
                                      : Link661(
                                          key: const ValueKey<String>('ho667_report'),
                                          label: 'service_card_dispute_btn'.tr,
                                          color: D667.accent(context, accent),
                                          onTap: _sending ? null : _report,
                                        ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _GpsChip extends StatelessWidget {
  final bool done;
  final Position? pos;
  final Color accent;
  const _GpsChip({required this.done, required this.pos, required this.accent});

  @override
  Widget build(BuildContext context) {
    final ok = pos != null;
    final label = !done
        ? 'v565_ho_gps_pending'.tr
        : ok
        ? 'v565_ho_gps_captured'.tr
        : 'v565_ho_gps_none'.tr;
    final color = !done
        ? G662.soft(context)
        : ok
        ? const Color(0xFF078A3C)
        : const Color(0xFFE28800);
    return Container(
      key: const ValueKey<String>('aff663_gps_chip'),
      padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 8.h),
      decoration: BoxDecoration(
        // 663 (D4) — fond OPAQUE dans la teinte de l'état (vert « enregistrée », ambre « indisponible », profil
        // pendant la recherche) : un ton translucide posé sur un fond d'une autre teinte vire au gris.
        color: gpsChipFill663(context, done: done, ok: ok),
        borderRadius: BorderRadius.circular(12.r),
      ),
      child: Row(
        children: [
          if (!done)
            SizedBox(
              width: 14.w,
              height: 14.w,
              child: CircularProgressIndicator(strokeWidth: 2, color: color),
            )
          else
            Icon(
              ok ? Icons.gps_fixed_rounded : Icons.gps_off_rounded,
              size: 16.sp,
              color: color,
            ),
          SizedBox(width: 8.w),
          Expanded(
            child: InterText(
              text: label,
              fontSize: 12.sp,
              fontWeight: FontWeight.w600,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

/// 663 (D4 du contrôle de ZOE) — fond de la pastille « Position GPS » : ton pâle OPAQUE de la couleur de l'état.
/// Écart max − min des canaux ≥ 24 (règle « zéro gris » des pastilles), en clair comme en sombre.
Color gpsChipFill663(BuildContext context, {required bool done, required bool ok}) {
  if (!done) return G662.quiet(context);
  return G662.quiet(context, accent: ok ? const Color(0xFF078A3C) : const Color(0xFFE28800));
}
