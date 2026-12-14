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
import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:geolocator/geolocator.dart';
import 'package:get/get.dart';
import 'package:image_picker/image_picker.dart';

import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/views/booking/widgets/rdv661.dart'
    show rdvCall661, rdvCodeOpensDayPhrase661, rdvCodeOpensPhrase661, rdvDialable661;
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/ui661.dart';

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
          final base = 'rdv661_code_wrong'.tr.replaceAll('{name}', who);
          return left is num && left > 0
              ? '$base ${'rdv661_attempts_left'.tr.replaceAll('{n}', '${left.toInt()}')}'
              : base;
        }
        return left is num && left > 0
            ? 'e0812_code_wrong_n'.trParams({'n': '${left.toInt()}'})
            : 'e0812_code_wrong'.tr;
      case 'HANDOVER_CODE_LOCKED':
        if (who.isNotEmpty) {
          return 'rdv661_code_locked'.tr.replaceAll('{name}', who);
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
          ? 'rdv661_code_locked'.tr.replaceAll('{name}', who)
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
  const HandoverActionSheet({
    super.key,
    required this.isPickup,
    required this.accent,
    this.onSubmit,
    this.petName = '',
    this.callName = '',
    this.callPhone = '',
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
  }) async {
    final r = await Get.bottomSheet<HandoverActionResult>(
      HandoverActionSheet(
        isPickup: isPickup,
        accent: accent ?? AppColors.activeRoleAccent(),
        onSubmit: onSubmit,
        petName: petName,
        callName: callName,
        callPhone: callPhone,
      ),
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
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
  File? _photo;
  bool _picking = false;
  // GPS : null tant que la recherche tourne ; `_gpsDone` = recherche finie.
  Position? _pos;
  bool _gpsDone = false;

  @override
  void initState() {
    super.initState();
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
    return true;
  }

  HandoverActionResult _proof() => HandoverActionResult(
    photo: _photo,
    code: widget.isPickup && _codeCtrl.text.trim().length == 4
        ? _codeCtrl.text.trim()
        : null,
    lat: _pos?.latitude,
    lng: _pos?.longitude,
  );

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
      if (widget.isPickup &&
          e is ApiException &&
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

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.of(context).viewInsets.bottom;
    final accent = widget.accent;
    final sub = G662.soft(context);
    // Retour système pendant l'envoi : ignoré (une seule transition).
    // ZOE 658 (vu au simulateur) : `Get.bottomSheet` décale DÉJÀ la feuille
    // de la hauteur du clavier. La marge ajoutée ici la doublait : feuille
    // projetée sous l'heure, champ du code coupé en haut, grand vide au-dessus
    // du clavier, et deux marges animées en même temps (clignotement).
    // `bottom` ne sert plus qu'à savoir si le clavier est ouvert.
    return PopScope(
      canPop: !_sending,
      // ZOE 658 — la feuille s'arrête sous l'heure et l'encoche : clavier
      // ouvert, le contenu défile au lieu de passer sous la barre d'état.
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: _maxSheetHeight(context, bottom),
        ),
        child: Container(
          decoration: BoxDecoration(
            color: G662.bg(context, accent: accent),
            borderRadius: BorderRadius.vertical(top: Radius.circular(24.r)),
          ),
          // v569 — le bas d'une feuille modale n'est jamais protégé par Flutter :
          // on complète ce que le SafeArea applique (0 sur le Samsung de Daniel).
          padding: EdgeInsets.fromLTRB(
            20.w,
            10.h,
            20.w,
            16.h + (bottom > 0 ? 0 : appBottomInsetInsideSafeArea(context)),
          ),
          child: SafeArea(
            top: false,
            // 08/12 (essai réel de Daniel) : le clavier cachait « Confirmer ».
            // Le contenu défile, le bouton reste épinglé au-dessus du clavier.
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Flexible(
                  child: GestureDetector(
                    behavior: HitTestBehavior.translucent,
                    onTap: () => FocusScope.of(context).unfocus(),
                    child: SingleChildScrollView(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Center(
                            child: Container(
                              width: 40.w,
                              height: 4.h,
                              decoration: BoxDecoration(
                                color: G662.line(context),
                                borderRadius: BorderRadius.circular(2.r),
                              ),
                            ),
                          ),
                          SizedBox(height: 16.h),
                          Row(
                            children: [
                              Container(
                                width: 40.w,
                                height: 40.w,
                                decoration: BoxDecoration(
                                  color: AppColors.softTint(accent, 0.12),
                                  borderRadius: BorderRadius.circular(12.r),
                                ),
                                child: Icon(
                                  widget.isPickup
                                      ? Icons.pets_rounded
                                      : Icons.home_rounded,
                                  color: accent,
                                  size: 22.sp,
                                ),
                              ),
                              SizedBox(width: 12.w),
                              Expanded(
                                child: PoppinsText(
                                  // 661 — un seul vocabulaire : « Saisir le
                                  // code » / « J'ai rendu Rex ».
                                  text: widget.isPickup
                                      ? 'bh0812_a_enter_code'.tr
                                      : 'rdv661_p_returned'.tr.replaceAll(
                                          '{pet}',
                                          widget.petName.trim().isNotEmpty
                                              ? widget.petName.trim()
                                              : 'bh0812_pet_fallback'.tr),
                                  fontSize: 18.sp,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.textPrimary(context),
                                ),
                              ),
                            ],
                          ),
                          SizedBox(height: 8.h),
                          InterText(
                            text: widget.isPickup
                                ? 'v565_ho_sheet_pickup_desc'.tr
                                : 'v565_ho_sheet_return_desc'.tr,
                            fontSize: 13.sp,
                            color: sub,
                          ),
                          SizedBox(height: 14.h),

                          // ── Code de remise (récupération) — EN PREMIER (08/12) ────
                          if (widget.isPickup) ...[
                            InterText(
                              text: 'handover_code_label'.tr,
                              fontSize: 14.sp,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimary(context),
                            ),
                            SizedBox(height: 8.h),
                            TextField(
                              controller: _codeCtrl,
                              focusNode: _codeFocus,
                              keyboardType: TextInputType.number,
                              textInputAction: TextInputAction.done,
                              maxLength: 4,
                              textAlign: TextAlign.center,
                              scrollPadding: EdgeInsets.only(bottom: 160.h),
                              style: TextStyle(
                                fontSize: 26.sp,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 12,
                                color: AppColors.textPrimary(context),
                              ),
                              inputFormatters: [
                                FilteringTextInputFormatter.digitsOnly,
                              ],
                              onChanged: (v) {
                                setState(() {
                                  _error = null;
                                  _codeTrouble = false;
                                });
                                // 4 chiffres saisis : on range le clavier, le bouton
                                // « Confirmer » est alors entièrement visible.
                                if (v.trim().length == 4) _codeFocus.unfocus();
                              },
                              onSubmitted: (_) => _codeFocus.unfocus(),
                              decoration: InputDecoration(
                                counterText: '',
                                hintText: '––––',
                                errorText: _error,
                                errorMaxLines: 3,
                                contentPadding: EdgeInsets.symmetric(
                                  vertical: 14.h,
                                ),
                                // Cadre neutre au repos, couleur du rôle au focus
                                // (le rouge du thème faisait croire à une erreur).
                                enabledBorder: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(14.r),
                                  borderSide: BorderSide(
                                    color: G662.line(context),
                                  ),
                                ),
                                focusedBorder: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(14.r),
                                  borderSide: BorderSide(
                                    color: accent,
                                    width: 2,
                                  ),
                                ),
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(14.r),
                                ),
                              ),
                            ),
                            SizedBox(height: 4.h),
                            InterText(
                              text: 'handover_code_hint'.tr,
                              fontSize: 11.sp,
                              color: sub,
                            ),
                            if (_codeTrouble &&
                                rdvDialable661(widget.callPhone).isNotEmpty) ...[
                              SizedBox(height: 10.h),
                              Secondary662(
                                key: const ValueKey<String>('rdv661_sheet_call'),
                                label: 'rdv661_call_name'.tr.replaceAll(
                                    '{name}',
                                    widget.callName.trim().isNotEmpty
                                        ? widget.callName.trim()
                                        : 'role_owner'.tr),
                                icon: Icons.call_rounded,
                                onTap: () => rdvCall661(widget.callPhone),
                              ),
                            ],
                            SizedBox(height: 14.h),
                          ],

                          // ── Position GPS ──────────────────────────────────────────
                          _GpsChip(done: _gpsDone, pos: _pos, accent: accent),
                          SizedBox(height: 14.h),

                          // ── Photo (facultative) ───────────────────────────────────
                          InterText(
                            text: 'v565_ho_photo_optional'.tr,
                            fontSize: 13.sp,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textPrimary(context),
                          ),
                          SizedBox(height: 8.h),
                          GestureDetector(
                            onTap: _picking
                                ? null
                                : () => _pick(ImageSource.camera),
                            child: Container(
                              height: 130.h,
                              width: double.infinity,
                              decoration: BoxDecoration(
                                color: G662.quiet(context),
                                borderRadius: BorderRadius.circular(16.r),
                                border: Border.all(
                                  color: _photo != null
                                      ? accent
                                      : G662.line(context),
                                  width: 1.2,
                                ),
                                image: _photo != null
                                    ? DecorationImage(
                                        image: FileImage(_photo!),
                                        fit: BoxFit.cover,
                                      )
                                    : null,
                              ),
                              child: _photo != null
                                  ? null
                                  : Column(
                                      mainAxisAlignment:
                                          MainAxisAlignment.center,
                                      children: [
                                        Icon(
                                          Icons.photo_camera_rounded,
                                          size: 30.sp,
                                          color: accent,
                                        ),
                                        SizedBox(height: 6.h),
                                        InterText(
                                          text: 'handover_take_photo'.tr,
                                          fontSize: 13.sp,
                                          fontWeight: FontWeight.w600,
                                          color: AppColors.textPrimary(context),
                                        ),
                                      ],
                                    ),
                            ),
                          ),
                          Row(
                            children: [
                              TextButton.icon(
                                onPressed: _picking
                                    ? null
                                    : () => _pick(ImageSource.gallery),
                                icon: Icon(Icons.image_outlined, size: 18.sp),
                                label: InterText(
                                  text: 'handover_from_gallery'.tr,
                                  fontSize: 12.sp,
                                ),
                              ),
                              if (_photo != null)
                                TextButton.icon(
                                  onPressed: () =>
                                      setState(() => _photo = null),
                                  icon: Icon(Icons.close_rounded, size: 18.sp),
                                  label: InterText(
                                    text: 'handover_remove_photo'.tr,
                                    fontSize: 12.sp,
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                if (_error != null && !widget.isPickup) ...[
                  SizedBox(height: 10.h),
                  InterText(
                    text: _error!,
                    fontSize: 13.sp,
                    fontWeight: FontWeight.w600,
                    color: AppColors.errorColor,
                  ),
                ],
                SizedBox(height: 12.h),
                // 662 (ZOE 11/12) — le bouton plein du kit (couleur du profil,
                // à plat), plus le dégradé vert : même bouton que la fiche.
                Primary661(
                  key: const ValueKey<String>('st0912_handover_submit'),
                  // 09/12 (lot E, §6) — code saisi : « Valider le code ».
                  // Le bouton reste épinglé hors du défilement, au-dessus du
                  // clavier (jamais caché par lui).
                  label: widget.isPickup
                      ? (_codeCtrl.text.trim().isNotEmpty
                          ? 'st0912_validate_code'.tr
                          : 'rdv661_validate'.tr)
                      : 'rdv661_validate'.tr,
                  accent: accent,
                  loading: _sending,
                  onTap: _canSubmit && !_sending ? _submit : null,
                ),
                SizedBox(height: 4.h),
                Center(
                  // Clavier ouvert : « Fermer le clavier » (la saisie reste) ;
                  // fermé : « Annuler ».
                  child: bottom > 0
                      ? TextButton.icon(
                          onPressed: () => FocusScope.of(context).unfocus(),
                          icon: Icon(
                            Icons.keyboard_hide_rounded,
                            size: 18.sp,
                            color: sub,
                          ),
                          label: InterText(
                            text: 'e0812_close_keyboard'.tr,
                            fontSize: 13.sp,
                            color: sub,
                          ),
                        )
                      : TextButton(
                          onPressed: _sending
                              ? null
                              : () => Navigator.of(context).pop(),
                          child: InterText(
                            text: 'common_cancel'.tr,
                            fontSize: 13.sp,
                            color: sub,
                          ),
                        ),
                ),
              ],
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
