import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/auth_controller.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/widgets/city_location_picker.dart';
import 'package:hopetsit/widgets/rex667.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

/// v565 audit-inscription — dernière étape d'une inscription Google / Apple.
///
/// Un NOUVEL utilisateur social reçoit 400 ROLE_REQUIRED → il choisit son
/// rôle (SignUpAs) → on lui demande ici sa VILLE (obligatoire, décision
/// point 25 ; téléphone et adresse restent facultatifs et sont demandés au
/// moment utile), puis on relance le fournisseur avec `role` + `user`
/// (ville, coordonnées, pays, langue) : le serveur crée le compte vérifié.
class SocialCityScreen extends StatefulWidget {
  final String provider; // 'google' | 'apple'
  final String userType; // 'pet_owner' | 'pet_sitter' | 'pet_walker'

  const SocialCityScreen({
    super.key,
    required this.provider,
    required this.userType,
  });

  @override
  State<SocialCityScreen> createState() => _SocialCityScreenState();
}

class _SocialCityScreenState extends State<SocialCityScreen> {
  final TextEditingController _cityController = TextEditingController();
  final LocationService _locationService = LocationService();
  bool _gettingLocation = false;
  bool _submitting = false;
  String _detectedCity = '';
  double? _lat;
  double? _lng;
  String _country = '';

  String get _apiRole => widget.userType == 'pet_walker'
      ? 'walker'
      : widget.userType == 'pet_sitter'
          ? 'sitter'
          : 'owner';

  Color get _accent => widget.userType == 'pet_sitter'
      ? AppColors.sitterAccent
      : widget.userType == 'pet_walker'
          ? AppColors.greenColor
          : AppColors.primaryColor;

  @override
  void dispose() {
    _cityController.dispose();
    super.dispose();
  }

  Future<void> _detectLocation() async {
    if (_gettingLocation) return;
    setState(() => _gettingLocation = true);
    try {
      final data = await _locationService.getUserLocationWithCity();
      if (!mounted) return;
      if (data != null) {
        final city = (data['city'] as String? ?? '').trim();
        setState(() {
          _lat = data['latitude'] as double?;
          _lng = data['longitude'] as double?;
          _detectedCity = city;
          final iso = (data['countryCodeIso'] as String?)?.toUpperCase() ?? '';
          if (RegExp(r'^[A-Z]{2}$').hasMatch(iso)) _country = iso;
          if (city.isNotEmpty) {
            // v610 NEO — ville trouvée par la position = ville validée.
            markCityPicked610(_cityController, city);
            _cityController.text = city;
          }
        });
      } else {
        // v573 — BUG : les deux clés étaient passées BRUTES (sans `.tr`),
        // donc l'utilisateur lisait « snackbar_text_location_not_found ».
        // On passe au passage sur les messages `location573_*`, qui disent
        // POURQUOI la localisation a échoué au lieu d'un message unique.
        CustomSnackbar.showWarning(
          title: 'location573_title'.tr,
          message: _locationFailureMessage(),
        );
      }
    } catch (_) {
      if (mounted) {
        CustomSnackbar.showError(
          title: 'common_error'.tr,
          message: 'map_load_error'.tr,
        );
      }
    } finally {
      if (mounted) setState(() => _gettingLocation = false);
    }
  }

  /// Message adapté à la raison du dernier échec de `LocationService`
  /// ('service_off' | 'denied' | 'denied_forever' | autre).
  String _locationFailureMessage() {
    switch (_locationService.lastFailure) {
      case 'service_off':
        return 'location573_service_off'.tr;
      case 'denied':
        return 'location573_denied'.tr;
      case 'denied_forever':
        return 'location573_denied_forever'.tr;
      default:
        return 'location573_not_found'.tr;
    }
  }

  Future<void> _continue() async {
    final city = _cityController.text.trim();
    if (city.isEmpty) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'signup_error_city_required'.tr,
      );
      return;
    }
    // v610 NEO — une ville tapée sans être choisie dans la liste est refusée.
    if (!cityPickedFromList610(_cityController)) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'city610_pick_from_list'.tr,
      );
      return;
    }
    if (!Get.isRegistered<AuthController>()) return;
    final auth = Get.find<AuthController>();
    setState(() => _submitting = true);
    try {
      if (widget.provider == 'apple') {
        await auth.loginWithApple(
          role: _apiRole,
          city: city,
          lat: _lat,
          lng: _lng,
          country: _country,
        );
      } else {
        await auth.loginWithGoogle(
          role: _apiRole,
          city: city,
          lat: _lat,
          lng: _lng,
          country: _country,
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return EntryPage667(
      accent: _accent,
      title: dz667('r_title'),
      onBack: () => Navigator.of(context).maybePop(),
      bottom: Primary661(
        label: 'social_city_continue'.tr,
        accent: _accent,
        loading: _submitting,
        onTap: _submitting ? null : _continue,
      ),
      children: <Widget>[
        EntryHero667(
          accent: _accent,
          title: 'social_city_title'.tr,
          sub: 'social_city_sub'.tr,
          pose: RexPose667.gps,
        ),
        CityLocationPicker(
          cityController: _cityController,
          onGetLocation: _detectLocation,
          isGettingLocation: _gettingLocation,
          detectedCity: _detectedCity,
          accent: _accent,
          onLocationSelected: (city, latitude, longitude) {
            setState(() {
              _lat = latitude;
              _lng = longitude;
              _detectedCity = city;
            });
          },
        ),
        EntryNote667('social_city_optional_hint'.tr, align: TextAlign.start),
      ],
    );
  }
}
