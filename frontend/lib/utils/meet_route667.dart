// 667 (essai iPhone, « Voir l'itinéraire » d'une rencontre → boutique PawFollow).
// Pour une RENCONTRE GRATUITE, l'itinéraire est gratuit pour tout le monde.
// L'itinéraire de la PawMap est verrouillé PAR LE SERVEUR (GET
// /pawspots/directions → 402 PAWFOLLOW_REQUIRED, sauf ami ou peluche) : sans
// toucher au serveur, la rencontre ouvre l'app de cartes du TÉLÉPHONE vers le
// lieu (Plans sur iPhone, l'app de cartes choisie par la personne via `geo:`
// sur Android). Aucun lien web Google Maps (règle de Daniel, v585). Le verrou
// des AUTRES itinéraires (PawMap) ne change pas.
import 'dart:io' show Platform;

import 'package:get/get.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:hopetsit/widgets/custom_snackbar_widget.dart';

/// Adresse de l'app de cartes du téléphone vers le lieu. Pure.
///   · iPhone : Plans, trajet à pied (`maps://?daddr=…&dirflg=w`) ;
///   · Android : `geo:lat,lng?q=lat,lng(Nom)` (l'app de cartes de la personne) ;
///   · sans position : recherche par le nom du lieu.
/// Null si ni position ni nom.
Uri? meetMapsUri667({double? lat, double? lng, String label = '', required bool ios}) {
  final String name = label.trim();
  final bool pos = lat != null && lng != null && lat.isFinite && lng.isFinite && !(lat == 0 && lng == 0);
  if (!pos && name.isEmpty) return null;
  final String enc = Uri.encodeComponent(name);
  if (ios) {
    if (pos) {
      return Uri.parse('maps://?daddr=$lat,$lng&dirflg=w${name.isEmpty ? '' : '&q=$enc'}');
    }
    return Uri.parse('maps://?daddr=$enc&dirflg=w');
  }
  if (pos) {
    return Uri.parse('geo:$lat,$lng?q=$lat,$lng${name.isEmpty ? '' : '($enc)'}');
  }
  return Uri.parse('geo:0,0?q=$enc');
}

/// Repli iPhone si `maps://` ne s'ouvre pas : la page Plans d'Apple (ouvre Plans).
Uri? meetMapsWebUri667({double? lat, double? lng, String label = ''}) {
  final String name = label.trim();
  final bool pos = lat != null && lng != null && lat.isFinite && lng.isFinite && !(lat == 0 && lng == 0);
  if (!pos && name.isEmpty) return null;
  final String dest = pos ? '$lat,$lng' : Uri.encodeComponent(name);
  return Uri.parse('https://maps.apple.com/?daddr=$dest&dirflg=w');
}

/// Lanceur remplaçable par les tests.
Future<bool> Function(Uri uri) meetLaunch667 =
    (Uri uri) => launchUrl(uri, mode: LaunchMode.externalApplication);

/// Plateforme remplaçable par les tests.
bool Function() meetIsIos667 = () => Platform.isIOS;

/// Ouvre le chemin vers le lieu de la rencontre, sans abonnement.
Future<void> openMeetRoute667({double? lat, double? lng, String label = ''}) async {
  final bool ios = meetIsIos667();
  final Uri? uri = meetMapsUri667(lat: lat, lng: lng, label: label, ios: ios);
  bool ok = false;
  if (uri != null) {
    try {
      ok = await meetLaunch667(uri);
    } catch (_) {
      ok = false;
    }
    if (!ok && ios) {
      final Uri? web = meetMapsWebUri667(lat: lat, lng: lng, label: label);
      if (web != null) {
        try {
          ok = await meetLaunch667(web);
        } catch (_) {
          ok = false;
        }
      }
    }
  }
  if (!ok) {
    CustomSnackbar.showError(title: 'common_error'.tr, message: 'lists569_action_unavailable'.tr);
  }
}
