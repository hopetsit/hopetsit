// « Carte » — choisir son adresse sur la carte.
//
// 665 (14/12, essai de Daniel : « localisation et ma position marche pas ») :
// sans position, l'écran s'ouvrait sur San Francisco ; il avait DEUX repères
// (un au centre, un là où on touchait) et ne rendait que la ville. Désormais :
// il s'ouvre sur la personne (ou sur l'endroit déjà connu), un seul repère au
// centre, on déplace la carte, l'adresse s'écrit en bas et elle est rendue
// avec la ville et le code postal.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:hopetsit/services/location_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/street_address665.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart';
import 'package:hopetsit/widgets/ui661.dart';

class LocationPickerMapScreen extends StatefulWidget {
  const LocationPickerMapScreen({super.key, this.initialLat, this.initialLng, this.accent});

  /// Endroit déjà connu (ville choisie, profil) : la carte s'y ouvre.
  final double? initialLat;
  final double? initialLng;

  /// Couleur du profil ; rouge propriétaire par défaut.
  final Color? accent;

  @override
  State<LocationPickerMapScreen> createState() => _LocationPickerMapScreenState();
}

class _LocationPickerMapScreenState extends State<LocationPickerMapScreen> {
  final LocationService _locationService = LocationService();
  GoogleMapController? _map;

  /// Centre de la carte = endroit choisi. Null : on cherche encore la personne.
  LatLng? _center;
  double _zoom = 17;
  Map<String, dynamic>? _address;
  bool _searching = true;
  bool _locating = false;
  bool _hasPosition = false;
  int _lookup = 0;

  Color get _accent => widget.accent ?? P662.owner;

  /// Fond du panneau à la couleur du profil (crème chez le propriétaire).
  Color _surface(BuildContext c) => _accent == P662.owner || _accent == AppColors.ownerAccent
      ? P662.surface(c)
      : Color.lerp(P662.dark(c) ? const Color(0xFF210702) : Colors.white, _accent, P662.dark(c) ? 0.13 : 0.05)!;
  String get _city => (_address?['city'] ?? '').toString();

  @override
  void initState() {
    super.initState();
    unawaited(_start());
  }

  @override
  void dispose() {
    _map?.dispose();
    super.dispose();
  }

  Future<void> _start() async {
    final lat = widget.initialLat, lng = widget.initialLng;
    if (lat != null && lng != null && (lat != 0 || lng != 0)) {
      setState(() => _center = LatLng(lat, lng));
      await _lookUp(LatLng(lat, lng));
      return;
    }
    final p = await _locationService.getCurrentLocation();
    if (!mounted) return;
    // Sans position du tout : toute l'Europe de l'Ouest, à déplacer soi-même
    // (jamais une ville au hasard).
    setState(() {
      _hasPosition = p != null;
      _center = p != null ? LatLng(p.latitude, p.longitude) : const LatLng(46.6, 2.4);
      if (p == null) _zoom = 4.6;
    });
    if (p != null) {
      await _lookUp(_center!);
    } else {
      setState(() => _searching = false);
    }
  }

  Future<void> _lookUp(LatLng at) async {
    final int n = ++_lookup;
    setState(() => _searching = true);
    Map<String, dynamic>? a;
    try {
      a = await _locationService.getAddressFromCoordinates(at.latitude, at.longitude);
    } catch (e) {
      AppLogger.logError('LocationPickerMap: adresse introuvable', error: e);
    }
    if (!mounted || n != _lookup) return; // la carte a encore bougé
    setState(() {
      _address = a;
      _searching = false;
    });
  }

  Future<void> _toMe() async {
    if (_locating) return;
    setState(() => _locating = true);
    final p = await _locationService.getCurrentLocation(precise: true);
    if (!mounted) return;
    setState(() {
      _locating = false;
      if (p != null) _hasPosition = true;
    });
    if (p == null) {
      Get.snackbar('location573_title'.tr, 'location573_not_found'.tr,
          backgroundColor: P662.surface(context), colorText: P662.ink(context), snackPosition: SnackPosition.TOP);
      return;
    }
    // L'arrêt de la caméra lance la recherche d'adresse.
    await _map?.animateCamera(CameraUpdate.newLatLngZoom(LatLng(p.latitude, p.longitude), 17));
  }

  void _confirm() {
    final c = _center;
    if (c == null || _city.isEmpty) return;
    Get.back<Map<String, dynamic>>(result: <String, dynamic>{
      'city': _city,
      'latitude': c.latitude,
      'longitude': c.longitude,
      'street': (_address?['street'] ?? '').toString(),
      'postalCode': (_address?['postalCode'] ?? '').toString(),
      'country': (_address?['country'] ?? '').toString(),
      'countryCodeIso': (_address?['countryCodeIso'] ?? '').toString(),
    });
  }

  String get _line1 {
    if (_searching) return 'addr665_map_searching'.tr;
    if (_city.isEmpty) return 'addr665_map_none'.tr;
    final s = addressLine665(_address, withPostal: false);
    return s.isEmpty ? _city : s;
  }

  String get _line2 {
    if (_searching || _city.isEmpty) return 'addr665_map_help'.tr;
    final postal = (_address?['postalCode'] ?? '').toString().trim();
    final street = addressLine665(_address, withPostal: false);
    if (street.isEmpty) return postal.isEmpty ? 'addr665_map_help'.tr : postal;
    return [postal, _city].where((e) => e.isNotEmpty).join(' ');
  }

  @override
  Widget build(BuildContext context) {
    final Color accent = _accent;
    return Scaffold(
      backgroundColor: _surface(context),
      appBar: AppBar(
        backgroundColor: _surface(context),
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        leading: IconButton(
          onPressed: () => Get.back<Map<String, dynamic>>(),
          icon: Icon(Icons.arrow_back_rounded, color: P662.on(context, accent)),
        ),
        title: Text('addr665_map_title'.tr, style: P662.title(context).copyWith(fontSize: 18)),
      ),
      body: Column(
        children: [
          Expanded(
            child: _center == null
                ? Center(child: CircularProgressIndicator(color: accent, strokeWidth: 3))
                : Stack(
                    alignment: Alignment.center,
                    children: [
                      GoogleMap(
                        // v585 — jamais la barre native « ouvrir dans Google Maps ».
                        mapToolbarEnabled: false,
                        zoomControlsEnabled: false,
                        compassEnabled: false,
                        myLocationEnabled: _hasPosition,
                        myLocationButtonEnabled: false,
                        initialCameraPosition: CameraPosition(target: _center!, zoom: _zoom),
                        onMapCreated: (c) => _map = c,
                        onCameraMove: (pos) => _center = pos.target,
                        onCameraIdle: () => _lookUp(_center!),
                        onTap: (at) => _map?.animateCamera(CameraUpdate.newLatLng(at)),
                      ),
                      // Un seul repère : sa pointe est le centre exact.
                      IgnorePointer(
                        child: Padding(
                          padding: const EdgeInsets.only(bottom: 48),
                          child: Icon(Icons.location_on_rounded, size: 52, color: accent),
                        ),
                      ),
                    ],
                  ),
          ),
          Container(
            decoration: BoxDecoration(
              color: _surface(context),
              border: Border(top: BorderSide(color: P662.paleLine(context, accent))),
            ),
            padding: EdgeInsets.fromLTRB(20, 18, 20, 18 + appBottomInset(context)),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(_line1, key: const Key('addr665_map_line1'), style: P662.title(context).copyWith(fontSize: 18)),
                const SizedBox(height: 4),
                Text(_line2, style: P662.help(context)),
                const SizedBox(height: 16),
                Primary661(
                  label: 'addr665_map_use'.tr,
                  accent: accent,
                  height: 56,
                  icon: Icons.check_rounded,
                  loading: _searching,
                  onTap: (_searching || _city.isEmpty) ? null : _confirm,
                ),
                const SizedBox(height: 10),
                Secondary661(
                  label: 'city610_use_my_position'.tr,
                  icon: Icons.my_location_rounded,
                  accent: accent,
                  loading: _locating,
                  onTap: _locating ? null : _toMe,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
