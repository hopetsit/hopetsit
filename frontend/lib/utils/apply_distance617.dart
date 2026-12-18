// 617 (BOB, 16/10/2026) — DISTANCE MAXIMALE D'UNE CANDIDATURE.
//
// Au-delà, le serveur refuse la candidature (403 TOO_FAR) : l'app ne PROPOSE
// donc plus ces demandes au prestataire (accueil « Les plus proches de toi »,
// filtre de rayon, PawMap) — un gardien de Busan ne doit plus voir une garde à
// New York.
//
// 663 (PAM, 12/12/2026 — Daniel : « agrandir le rayon à 250 km », puis
// « 250 km partout ») : la limite n'est plus un « 100 » écrit dans l'app.
// Le SERVEUR la donne (`applyMaxKm` dans GET /posts/requests et
// /posts/requests/nearby, `limitKm` dans un refus TOO_FAR ; réglage
// APPLY_MAX_KM, 250 km par défaut) ; l'app la retient sur l'appareil et s'en
// sert partout via [applyMaxKm663]. Tant que le serveur n'a rien dit : 250.
import 'package:hopetsit/utils/units657.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/data/network/api_exception.dart';

/// Repli quand le serveur n'a pas encore donné sa limite (même valeur que
/// `applicationDistance1610.DEFAULT_MAX_KM`).
const double kApplyMaxKm617 = 250.0;

/// Clé de l'appareil : dernière limite donnée par le serveur.
const String kApplyMaxKmStore663 = 'apply_max_km_663';

/// Bornes de bon sens (les curseurs de l'app vont de 10 à 500 km).
const double kApplyMaxKmFloor663 = 10.0;
const double kApplyMaxKmCeil663 = 500.0;

double? _serverApplyMaxKm663;
bool _applyMaxKmRead663 = false;

/// Valeur du serveur → limite utilisable, ou null si illisible. `0` = refus
/// coupé côté serveur (aucune limite) → le plafond des curseurs. Pure.
double? applyMaxKmFromServer663(Object? v) {
  final num? n = v is num ? v : (v is String ? num.tryParse(v.trim()) : null);
  if (n == null) return null;
  final double d = n.toDouble();
  if (d.isNaN || d.isInfinite || d < 0) return null;
  if (d == 0) return kApplyMaxKmCeil663;
  return d.clamp(kApplyMaxKmFloor663, kApplyMaxKmCeil663).toDouble();
}

/// Limite de candidature en vigueur (km) : celle du serveur si elle est
/// connue (session, sinon appareil), sinon 250.
double applyMaxKm663() {
  final double? mem = _serverApplyMaxKm663;
  if (mem != null) return mem;
  if (!_applyMaxKmRead663) {
    _applyMaxKmRead663 = true;
    try {
      final double? stored = applyMaxKmFromServer663(GetStorage().read(kApplyMaxKmStore663));
      if (stored != null) {
        _serverApplyMaxKm663 = stored;
        return stored;
      }
    } catch (_) {/* stockage indisponible : repli */}
  }
  return kApplyMaxKm617;
}

/// Retient la limite donnée par le serveur ([v] = `applyMaxKm` d'une liste ou
/// `limitKm` d'un refus). Valeur illisible : ignorée. Renvoie vrai si la
/// limite a changé.
bool rememberApplyMaxKm663(Object? v) {
  final double? km = applyMaxKmFromServer663(v);
  if (km == null) return false;
  final bool changed = _serverApplyMaxKm663 != km;
  _serverApplyMaxKm663 = km;
  _applyMaxKmRead663 = true;
  if (changed && _persistApplyMaxKm663) {
    try {
      // Écriture en tâche de fond : un stockage indisponible ne remonte jamais.
      GetStorage().write(kApplyMaxKmStore663, km).catchError((Object _) {});
    } catch (_) {/* stockage plein : la session garde la valeur */}
  }
  return changed;
}

bool _persistApplyMaxKm663 = true;

/// Tests : oublie la limite du serveur (retour au repli de 250 km) et ne
/// touche plus au stockage de l'appareil.
void resetApplyMaxKm663ForTests() {
  _serverApplyMaxKm663 = null;
  _applyMaxKmRead663 = true; // ne relit pas le stockage du test précédent
  _persistApplyMaxKm663 = false;
}

/// Garde seulement les demandes à moins de la limite en vigueur (borne
/// incluse). Fonction pure à limite donnée (testée dans test/bob617_test.dart).
List<T> withinApplyRange617<T>(Iterable<T> items, double? Function(T) kmOf, {double? maxKm}) {
  final double limit = maxKm ?? applyMaxKm663();
  final out = <T>[];
  for (final it in items) {
    final km = kmOf(it);
    if (km == null) continue;
    if (km <= limit) out.add(it);
  }
  return out;
}

// ── 663 — LE REFUS « TROP LOIN » S'EXPLIQUE ───────────────────────────────
// Essai de Daniel du 12/12 : trois appuis sur « Proposer mes services », trois
// bandeaux « Erreur » (journal de l'app : `common_error / texte`). Le texte
// venait du serveur, dans la langue du PROFIL, avec « 100 km ». Désormais
// l'app écrit elle-même le refus, dans SA langue, avec la distance et la
// limite que le serveur vient de donner (`km`, `limitKm`).

/// Refus TOO_FAR d'une candidature : distance et limite (km), si le serveur
/// les a données. Null quand [error] n'est pas ce refus.
({double? km, double? limitKm})? tooFarOf663(Object? error) {
  if (error is! ApiException) return null;
  final Object? d = error.details;
  if (d is! Map) return null;
  if ((d['code'] ?? '').toString().trim().toUpperCase() != 'TOO_FAR') return null;
  double? n(Object? v) {
    final num? x = v is num ? v : (v is String ? num.tryParse(v.trim()) : null);
    if (x == null) return null;
    final double y = x.toDouble();
    return (y.isNaN || y.isInfinite || y < 0) ? null : y;
  }

  return (km: n(d['km']), limitKm: n(d['limitKm']));
}

/// Nombre de km à afficher : entier au-delà de 10 km, une décimale en
/// dessous (« 262 », « 4,5 » / « 4.5 » selon [lang]). Pure.
String tooFarKmText663(double km, {String? lang}) {
  if (km >= 10) return km.round().toString();
  final double r = (km * 10).round() / 10;
  final String s = r == r.roundToDouble() ? r.round().toString() : r.toStringAsFixed(1);
  const comma = <String>{'fr', 'es', 'de', 'it', 'pt', 'pl'};
  final String l = (lang ?? '').toLowerCase();
  final String short = l.length >= 2 ? l.substring(0, 2) : l;
  return comma.contains(short) ? s.replaceAll('.', ',') : s;
}

/// Titre et message (clés déjà traduites par [tr]) du refus « trop loin »,
/// ou null si [error] n'en est pas un. Retient aussi la limite du serveur.
/// [tr] : `(clé) => clé.tr` en production ; injectable pour les tests.
({String title, String message})? tooFarText663(
  Object? error, {
  String Function(String key)? tr,
  String? lang,
}) {
  final t = tooFarOf663(error);
  if (t == null) return null;
  if (t.limitKm != null) rememberApplyMaxKm663(t.limitKm);
  final String Function(String) f = tr ?? (String k) => k.tr;
  final String l = lang ?? Get.locale?.languageCode ?? 'fr';
  final String max = tooFarKmText663(t.limitKm ?? applyMaxKm663(), lang: l);
  final String title = f('pm663_too_far_title');
  // 667 (ZOE) — miles pour un compte US en anglais, comme partout (Units657).
  String u(String s) => l.toLowerCase().startsWith('en') ? Units657.text(s) : s;
  if (t.km == null) {
    return (title: title, message: u(f('pm663_too_far_body_nokm').replaceAll('{max}', max)));
  }
  return (
    title: title,
    message: u(f('pm663_too_far_body')
        .replaceAll('{km}', tooFarKmText663(t.km!, lang: l))
        .replaceAll('{max}', max)),
  );
}
