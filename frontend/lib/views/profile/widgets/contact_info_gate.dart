// v565 — points 1 / 25 : porte de complétion « au bon moment ».
//
// ============================================================================
// API FIGÉE (utilisée par le lot app-home-bookings) — ne pas renommer.
// ============================================================================
//
//   bool profileHasContactInfo(ProfileModel profile)
//     → true si le téléphone ET l'adresse sont renseignés.
//
//   Future<bool> ensureContactInfo(BuildContext context, {required String role})
//     → role ∈ 'owner' | 'sitter' | 'walker'.
//       • Si le profil courant a déjà téléphone + adresse : renvoie true sans
//         rien afficher.
//       • Sinon : ouvre la feuille « Complète tes coordonnées » (indicatif
//         déduit du pays du compte + numéro + adresse + ville), enregistre via
//         PUT /users/me/profile (route « moi-même », 3 rôles), rafraîchit les
//         contrôleurs de profil, puis renvoie true.
//       • Renvoie false si l'utilisateur ferme la feuille sans enregistrer
//         (ou si l'enregistrement échoue).
//
//   Exemple (prestataire qui accepte une réservation) :
//     if (!await ensureContactInfo(context, role: 'sitter')) return;
//     … accepter la réservation …
//
//   Exemple (propriétaire qui envoie une demande) :
//     if (!await ensureContactInfo(context, role: 'owner')) return;
//
// La feuille est autonome : elle charge le profil courant elle-même si aucun
// contrôleur de profil n'est monté.
// ============================================================================
import 'package:hopetsit/utils/app_colors.dart';
import 'package:country_code_picker/country_code_picker.dart';
import 'package:flutter/foundation.dart' show kIsWeb, defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/widgets/status0912.dart' show Secondary662;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';

import 'package:hopetsit/views/shared/photo_nudge644.dart';
import 'package:hopetsit/controllers/profile_controller.dart';
import 'package:hopetsit/controllers/sitter_profile_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/profile_model.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/profile/widgets/phone_prefix_helper.dart';
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/widgets/city_location_picker.dart';
import 'package:hopetsit/services/app_log655.dart';
import 'package:hopetsit/utils/street_address665.dart';

/// Vrai si le téléphone ET l'adresse sont renseignés.
bool profileHasContactInfo(ProfileModel profile) => profile.hasContactInfo;

/// Profil courant selon le rôle (contrôleur monté), sinon null.
ProfileModel? _currentProfile(String role) {
  try {
    if (role == 'sitter' && Get.isRegistered<SitterProfileController>()) {
      return Get.find<SitterProfileController>().profile.value;
    }
    if (Get.isRegistered<ProfileController>()) {
      return Get.find<ProfileController>().profile.value;
    }
  } catch (_) {/* défensif */}
  return null;
}

/// Charge le profil « moi » depuis le serveur (best-effort, 3 rôles).
Future<ProfileModel?> _fetchProfile() async {
  try {
    final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();
    final r = await api.get('/users/me/profile', requiresAuth: true);
    if (r is Map) {
      final data = (r['profile'] is Map) ? Map<String, dynamic>.from(r['profile']) : Map<String, dynamic>.from(r);
      return ProfileModel.fromJson(data);
    }
  } catch (e) {
    AppLogger.logError('ensureContactInfo: profile fetch failed', error: e);
  }
  return null;
}

/// Rafraîchit les contrôleurs de profil montés après une sauvegarde.
Future<void> _refreshProfileControllers() async {
  try {
    if (Get.isRegistered<ProfileController>()) {
      await Get.find<ProfileController>().loadMyProfile();
    }
  } catch (e, st) {
    AppLog655.warn('LOAD_FAILED', screen: 'contact_info_gate', error: e, stack: st);
    /* best-effort */
  }
  try {
    if (Get.isRegistered<SitterProfileController>()) {
      await Get.find<SitterProfileController>().loadMyProfile();
    }
  } catch (e, st) {
    AppLog655.warn('LOAD_FAILED', screen: 'contact_info_gate', error: e, stack: st);
    /* best-effort */
  }
}

/// 655 (PAM, audit 17 de ZOE — « Promeneur : 3 écrans avant d'envoyer ») :
/// la candidature part au PREMIER geste ; les coordonnées (et la photo) sont
/// demandées APRÈS l'envoi, sans jamais le bloquer. Coupe-circuit : false =
/// coordonnées exigées avant, comme avant.
bool kApplyFirst655 = true;

/// 655 — après une candidature envoyée : propose de compléter les
/// coordonnées si elles manquent (jamais bloquant, le résultat est ignoré).
Future<void> contactAfterApply655(BuildContext context, {required String role}) async {
  if (!kApplyFirst655 || !context.mounted) return;
  // ZOE P3 (06/12) — la feuille photo vient d'être montrée pour cette
  // candidature : pas de seconde feuille derrière (les coordonnées seront
  // proposées à la prochaine candidature).
  final shown = PhotoNudge644.lastShownAt;
  if (shown != null && DateTime.now().difference(shown) < const Duration(minutes: 2)) return;
  try {
    await ensureContactInfo(context, role: role);
  } catch (e) {
    AppLogger.logError('contactAfterApply655', error: e);
  }
}

/// 661 (B, décision de Daniel du 10/12) — même règle pour le PROPRIÉTAIRE :
/// la demande part au premier appui sur « Publier » ; téléphone et adresse
/// sont proposés APRÈS, sans jamais bloquer. Ils restent demandés avant le
/// rendez-vous (carte « À faire » de la fiche de réservation, voir
/// `OwnerContactTodo661`). Coupe-circuit : false = feuille avant
/// « Publier », comme avant.
bool kPublishFirst661 = true;

/// 661 — après une demande publiée : propose de compléter les coordonnées
/// si elles manquent (le résultat est ignoré, rien n'est bloqué).
Future<void> contactAfterPublishOwner661(BuildContext context) async {
  if (!kPublishFirst661 || !context.mounted) return;
  try {
    await ensureContactInfo(context, role: 'owner');
  } catch (e) {
    AppLogger.logError('contactAfterPublishOwner661', error: e);
  }
}

/// Ouvre la feuille de complétion si téléphone/adresse manquent.
/// Renvoie true quand les coordonnées sont complètes (déjà ou après saisie).
Future<bool> ensureContactInfo(BuildContext context, {required String role}) async {
  final r = role.toLowerCase();
  ProfileModel? profile = _currentProfile(r);
  if (profile != null && profileHasContactInfo(profile)) return true;
  profile ??= await _fetchProfile();
  if (profile != null && profileHasContactInfo(profile)) return true;
  if (!context.mounted) return false;
  final saved = await showContactInfoSheet(context, role: r, profile: profile);
  return saved == true;
}

/// 665 — tons de la feuille à la couleur du PROFIL (avant : rouge et orange du
/// propriétaire chez le gardien et le promeneur). Propriétaire : inchangé.
class _Tint665 {
  const _Tint665(this.role);
  final String role;
  bool get _own => role == 'owner';
  Color get _a => profileAccentFor(role);
  static const Color _night = Color(0xFF210702);
  // 671 (ZOE, X22) — en clair, la crème des autres feuilles : 5 % de vert sur blanc se lisait presque gris.
  Color surface(BuildContext c) => _own || !P662.dark(c) ? P662.surface(c) : Color.lerp(_night, _a, 0.13)!;
  Color field(BuildContext c) => _own
      ? P662.field(c)
      : Color.lerp(P662.dark(c) ? _night : Colors.white, _a, P662.dark(c) ? 0.20 : 0.10)!;
  Color line(BuildContext c) => _own
      ? P662.fieldLine(c)
      : Color.lerp(P662.dark(c) ? _night : Colors.white, _a, P662.dark(c) ? 0.45 : 0.32)!;
  Color soft(BuildContext c) => _own
      ? P662.soft(c)
      : Color.lerp(_a, P662.dark(c) ? Colors.white : Colors.black, P662.dark(c) ? 0.65 : 0.45)!;
  Color action(BuildContext c) => _own ? P662.accentText(c) : P662.on(c, _a);
}

/// Feuille « Complète tes coordonnées » (utilisable aussi depuis la barre de
/// complétion du profil). Renvoie true si enregistré.
Future<bool?> showContactInfoSheet(
  BuildContext context, {
  required String role,
  ProfileModel? profile,
}) {
  // 662 (PAM) — même feuille que `showProfileSheet` (mêmes marges, 48 px
  // réservés en bas sur Android edge-to-edge), avec un voile brun-rouge au
  // lieu du noir à 54 % (qui se lit gris) et un fond crème teinté.
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    barrierColor: AppColors.modalBarrier(),
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
      child: Container(
        decoration: BoxDecoration(
          color: _Tint665(role).surface(ctx),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
        ),
        child: SafeArea(
          top: false,
          minimum: EdgeInsets.only(
            bottom: (!kIsWeb &&
                    defaultTargetPlatform == TargetPlatform.android &&
                    MediaQuery.of(ctx).viewInsets.bottom == 0)
                ? 48
                : 0,
          ),
          child: _ContactInfoSheet(role: role, profile: profile),
        ),
      ),
    ),
  );
}

/// Position simulée (tests seulement, jamais en prod).
@visibleForTesting
Future<Map<String, dynamic>?> Function()? detectForTests665;

class _ContactInfoSheet extends StatefulWidget {
  const _ContactInfoSheet({required this.role, required this.profile});
  final String role;
  final ProfileModel? profile;

  @override
  State<_ContactInfoSheet> createState() => _ContactInfoSheetState();
}

class _ContactInfoSheetState extends State<_ContactInfoSheet> {
  final _formKey = GlobalKey<FormState>();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  final _city = TextEditingController();
  String _dial = '';
  String _iso = '';
  bool _saving = false;
  // v610 NEO — ville CHOISIE (liste / position / carte) + ses coordonnées.
  double? _pickedLat;
  double? _pickedLng;
  String _detectedCity = '';
  bool _locating = false;

  /// 665 — adresse posée par « Ma position » ou la carte : elle peut être
  /// remplacée par la suivante ; une adresse TAPÉE à la main ne l'est jamais.
  String _autoAddress = '';

  /// 665 — ce qui vient d'être trouvé (sous le champ), '' sinon.
  String _addressNote = '';

  void _fillAddress(Map<String, dynamic>? a) {
    final line = addressLine665(a);
    final typed = _address.text.trim();
    final mayReplace = typed.isEmpty || typed == _autoAddress;
    setState(() {
      if (line.isNotEmpty && mayReplace) {
        _address.text = line;
        _autoAddress = line;
      }
      _addressNote = line.isEmpty
          ? (_address.text.trim().isEmpty ? 'addr665_city_only' : '')
          : (_address.text.trim() == line ? 'addr665_found' : '');
    });
    // L'erreur rouge « Entre ton adresse » d'un premier essai s'efface.
    if (_address.text.trim().isNotEmpty) _formKey.currentState?.validate();
  }
  final LocationService _locationService = LocationService();

  /// 650d — erreur du téléphone affichée SOUS la rangée, sur toute la largeur
  /// de la feuille (dans le champ étroit, à côté de l'indicatif, elle sortait
  /// coupée : « Veuillez entrer un numéro de t… »).
  String? _phoneError;

  /// 668 — après un premier essai, chaque champ se juge à la frappe :
  /// « Entre ton adresse » ne reste plus sous une adresse déjà écrite.
  bool _tried668 = false;

  String? _phoneProblem(String? v) {
    final n = PhonePrefix.nationalNumber(v ?? '', _dial);
    if (n.isEmpty) return 'error_phone_required'.tr;
    final full = _dial.replaceAll(RegExp(r'\D'), '') + n.replaceAll(RegExp(r'\D'), '');
    if (!RegExp(r'^\d{7,15}$').hasMatch(full)) return 'error_phone_invalid'.tr;
    return null;
  }

  Future<void> _detectCity() async {
    if (_locating) return;
    setState(() => _locating = true);
    try {
      final data = await (detectForTests665 ?? _locationService.getUserLocationWithCity)();
      if (!mounted) return;
      final city = (data?['city'] as String? ?? '').trim();
      if (city.isNotEmpty) {
        markCityPicked610(_city, city);
        setState(() {
          _detectedCity = city;
          _pickedLat = data?['latitude'] as double?;
          _pickedLng = data?['longitude'] as double?;
          _city.text = city;
        });
        _fillAddress(data);
      } else {
        CustomSnackbar.showWarning(
          title: 'location573_title'.tr,
          message: 'location573_not_found'.tr,
        );
      }
    } catch (_) {
      if (mounted) {
        CustomSnackbar.showWarning(
          title: 'location573_title'.tr,
          message: 'location573_not_found'.tr,
        );
      }
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  @override
  void initState() {
    super.initState();
    final p = widget.profile;
    _iso = (p?.country ?? '').isNotEmpty
        ? p!.country
        : (PhonePrefix.isoForDial(p?.countryCode).isNotEmpty
            ? PhonePrefix.isoForDial(p?.countryCode)
            : PhonePrefix.deviceIso());
    _dial = PhonePrefix.resolveDial(
      storedCode: p?.countryCode,
      countryIso: _iso,
      rawMobile: p?.mobile,
    );
    _phone.text = PhonePrefix.nationalNumber(p?.mobile ?? '', _dial);
    _address.text = p?.address ?? '';
    _city.text = p?.city ?? '';
    // ZOE P3 — jamais de clavier ouvert d'office : on lit la feuille d'abord.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) FocusManager.instance.primaryFocus?.unfocus();
    });
  }

  @override
  void dispose() {
    _phone.dispose();
    _address.dispose();
    _city.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    FocusScope.of(context).unfocus();
    final phoneError = _phoneProblem(_phone.text);
    setState(() {
      _phoneError = phoneError;
      _tried668 = true;
    });
    final fieldsOk = _formKey.currentState?.validate() ?? false;
    if (!fieldsOk || phoneError != null) return;
    setState(() => _saving = true);
    try {
      final api = Get.isRegistered<ApiClient>() ? Get.find<ApiClient>() : ApiClient();
      final national = PhonePrefix.nationalNumber(_phone.text, _dial);
      final payload = <String, dynamic>{
        'mobile': national,
        'countryCode': _dial,
        'address': _address.text.trim(),
      };
      final city = _city.text.trim();
      final p = widget.profile;
      if (city.isNotEmpty) {
        // v575 — la ville PLATE est envoyée en plus de `location` : sans GPS,
        // le serveur ne pouvait la déduire que du chemin de secours, et
        // l'élément « Ville » de la complétion restait rouge.
        payload['city'] = city;
        // v610 — coordonnées de la ville CHOISIE ; sinon (ville inchangée)
        // celles du profil, comme avant.
        final sameAsProfile =
            city.toLowerCase() == (p?.city ?? '').trim().toLowerCase();
        payload['location'] = {
          if (_pickedLat != null && _pickedLng != null) ...{
            'lat': _pickedLat,
            'lng': _pickedLng,
          } else if (sameAsProfile &&
              p?.latitude != null &&
              p?.longitude != null) ...{
            'lat': p!.latitude,
            'lng': p.longitude,
          },
          'city': city,
        };
      }
      await api.put('/users/me/profile', body: payload, requiresAuth: true);
      try {
        final box = GetStorage();
        final raw = box.read(StorageKeys.userProfile);
        final map = raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
        map['mobile'] = national;
        map['countryCode'] = _dial;
        map['address'] = _address.text.trim();
        await box.write(StorageKeys.userProfile, map);
      } catch (_) {/* best-effort */}
      await _refreshProfileControllers();
      if (!mounted) return;
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: 'contact_gate_saved'.tr,
      );
      Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      AppLogger.logError('ensureContactInfo save failed', error: e.message);
      if (mounted) {
        // v576 — jamais le texte serveur brut (anglais) dans le bandeau.
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: errorKeyFor(e, fallbackKey: 'profile_update_failed'),
        );
      }
    } catch (e) {
      AppLogger.logError('ensureContactInfo save failed', error: e);
      if (mounted) {
        CustomSnackbar.showError(title: 'common_error'.tr, message: 'profile_update_failed'.tr);
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  /// 662 — champ du kit « zéro gris » (crème teinté, contour orange pâle).
  late final _Tint665 _tint = _Tint665(widget.role);

  Widget _field662({
    required TextEditingController controller,
    String? label,
    String? hint,
    TextInputType? keyboardType,
    TextInputAction? textInputAction,
    int maxLines = 1,
    TextCapitalization textCapitalization = TextCapitalization.none,
    String? Function(String?)? validator,
    ValueChanged<String>? onChanged,
  }) {
    return TextFormField(
      controller: controller,
      enabled: !_saving,
      keyboardType: keyboardType,
      textInputAction: textInputAction,
      maxLines: maxLines,
      minLines: 1,
      textCapitalization: textCapitalization,
      validator: validator,
      autovalidateMode: _tried668 ? AutovalidateMode.always : AutovalidateMode.disabled,
      onChanged: onChanged,
      cursorColor: profileAccentFor(widget.role),
      style: P662.body(context),
      decoration: _decoration665(hint, label),
    );
  }

  InputDecoration _decoration665(String? hint, String? label) {
    final InputDecoration d = P662.fieldDecoration(context, hint: hint, label: label).copyWith(
      errorStyle: P662.caption(context, color: P662.error),
    );
    if (widget.role == 'owner') return d;
    InputBorder edge(Color color, double w) => OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: color, width: w),
        );
    return d.copyWith(
      fillColor: _tint.field(context),
      hintStyle: (d.hintStyle ?? P662.body(context)).copyWith(color: _tint.soft(context)),
      border: edge(_tint.line(context), 1.2),
      enabledBorder: edge(_tint.line(context), 1.2),
      focusedBorder: edge(profileAccentFor(widget.role), 1.6),
    );
  }

  @override
  Widget build(BuildContext context) {
    final accent = profileAccentFor(widget.role);
    final isProvider = widget.role != 'owner';
    return Padding(
      padding: EdgeInsets.fromLTRB(20.w, 0, 20.w, 20.h),
      child: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 662 (PAM) — feuille « zéro gris » : poignée orange pâle,
              // pastille illustrée, titre fort, aide brun chaud, champs crème
              // teinté à contour orange pâle.
              Center(
                child: Container(
                  width: 40,
                  height: 5,
                  margin: EdgeInsets.only(top: 10.h, bottom: 16.h),
                  decoration: BoxDecoration(
                    color: P662.paleLine(context, accent),
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: accent, shape: BoxShape.circle),
                    child: const Icon(Icons.contact_phone_rounded, color: Colors.white, size: 23),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // 650d — plus aucun texte coupé sur cette feuille.
                        Text('contact_gate_title'.tr, style: P662.title(context).copyWith(fontSize: 20)),
                        const SizedBox(height: 4),
                        Text(
                          isProvider ? 'contact_gate_body_provider'.tr : 'contact_gate_body_owner'.tr,
                          style: P662.help(context).copyWith(color: _tint.soft(context)),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'common_cancel'.tr,
                    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                    onPressed: _saving ? null : () => Navigator.of(context).pop(false),
                    icon: Icon(Icons.close_rounded, color: _tint.action(context)),
                  ),
                ],
              ),
              SizedBox(height: 20.h),
              Text('label_mobile_number'.tr, style: P662.strong(context, color: _tint.soft(context), size: 13.5)),
              const SizedBox(height: 6),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    constraints: const BoxConstraints(minHeight: 50),
                    decoration: BoxDecoration(
                      color: _tint.field(context),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: _tint.line(context), width: 1.2),
                    ),
                    child: CountryCodePicker(
                      onChanged: (cc) {
                        setState(() {
                          _dial = cc.dialCode ?? _dial;
                          _iso = cc.code ?? _iso;
                        });
                      },
                      initialSelection: _iso.isNotEmpty ? _iso : _dial,
                      favorite: const ['FR', 'US', 'BE', 'CH', 'ES'],
                      showFlagDialog: true,
                      padding: EdgeInsets.symmetric(horizontal: 4.w),
                      textStyle: P662.strong(context, size: 14.5),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _field662(
                      // 650d — un exemple de numéro, pas une phrase.
                      hint: (_iso == 'US' || _iso == 'CA') ? '201 555 0123' : '6 12 34 56 78',
                      controller: _phone,
                      keyboardType: TextInputType.phone,
                      textInputAction: TextInputAction.next,
                      onChanged: (_) {
                        if (_phoneError != null) setState(() => _phoneError = null);
                      },
                    ),
                  ),
                ],
              ),
              if (_phoneError != null)
                Padding(
                  padding: EdgeInsets.only(top: 6.h, left: 4.w),
                  child: InterText(
                    key: const Key('contact_gate_phone_error'),
                    text: _phoneError!,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: P662.error,
                  ),
                ),
              SizedBox(height: 14.h),
              Text('label_address'.tr, style: P662.strong(context, color: _tint.soft(context), size: 13.5)),
              const SizedBox(height: 6),
              // 665 — « Remplir avec ma position » : un appui remplit la rue, le
              // code postal et la ville (avant : la ville seule).
              Secondary662(
                key: const Key('addr665_use_position'),
                label: 'addr665_use_position'.tr,
                icon: Icons.my_location_rounded,
                accent: accent,
                loading: _locating,
                onTap: (_locating || _saving) ? null : _detectCity,
              ),
              const SizedBox(height: 10),
              _field662(
                hint: 'addr665_hint'.tr,
                controller: _address,
                maxLines: 2,
                textInputAction: TextInputAction.next,
                textCapitalization: TextCapitalization.sentences,
                validator: (v) => (v ?? '').trim().length < 2 ? 'error_address_required'.tr : null,
                onChanged: (_) {
                  if (_addressNote.isNotEmpty) setState(() => _addressNote = '');
                },
              ),
              if (_addressNote.isNotEmpty)
                Padding(
                  padding: EdgeInsets.only(top: 6.h, left: 4.w),
                  child: Text(
                    _addressNote.tr,
                    key: const Key('addr665_note'),
                    style: P662.caption(context, color: P662.on(context, accent)),
                  ),
                ),
              SizedBox(height: 14.h),
              // v610 NEO (Daniel, 04/10) — la ville se CHOISIT dans la liste
              // (ou « Ma position » / carte), jamais du texte libre.
              CityLocationPicker(
                accent: accent,
                fill671: widget.role == 'owner' ? null : _tint.field(context),
                line671: widget.role == 'owner' ? null : _tint.line(context),
                soft671: widget.role == 'owner' ? null : _tint.soft(context),
                kit661: true,
                cityController: _city,
                onGetLocation: _detectCity,
                isGettingLocation: _locating,
                detectedCity: _detectedCity,
                showAutoChip665: false,
                showDetectedNote665: false,
                initialLat665: _pickedLat ?? widget.profile?.latitude,
                initialLng665: _pickedLng ?? widget.profile?.longitude,
                onAddress665: _fillAddress,
                onLocationSelected: (city, lat, lng) {
                  setState(() {
                    _pickedLat = lat;
                    _pickedLng = lng;
                  });
                },
              ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 1),
                    child: Icon(Icons.lock_rounded, size: 15, color: _tint.soft(context)),
                  ),
                  const SizedBox(width: 6),
                  Expanded(child: Text('contact_gate_privacy'.tr, style: P662.caption(context, color: _tint.soft(context)))),
                ],
              ),
              SizedBox(height: 20.h),
              Primary661(
                label: 'contact_gate_save'.tr,
                accent: accent,
                height: 56,
                icon: Icons.check_rounded,
                loading: _saving,
                onTap: _saving ? null : _save,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
