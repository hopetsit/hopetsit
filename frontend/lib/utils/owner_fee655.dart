// 655 (PAM, audit 12 de ZOE — « un seul prix partout ») — le propriétaire voit
// PARTOUT ce qu'il paie, frais compris ; le détail tarif + frais reste dans
// « Détail du prix ». Le taux vient du serveur (`GET /pricing/commission-rate`,
// même fonction que la réservation : 15 % Top, 20 % sinon) ; tant qu'il n'a pas
// répondu, la fiche applique la même règle à partir du drapeau Top qu'elle a
// déjà lu (jamais un tarif hors frais montré à celui qui paie).
import 'package:get/get.dart';

import '../data/network/api_client.dart';
import '../data/network/api_endpoints.dart';
import 'commission_rate.dart';
import 'package:hopetsit/services/app_log655.dart';
// 655 (lot 8, ZOE P1 n°1) — la formule vit dans owner_price655.dart.
export 'package:hopetsit/utils/owner_price655.dart' show ownerPays655;

/// Taux connus, par id de prestataire (une requête par fiche).
final RxMap<String, double> ownerFees655 = <String, double>{}.obs;
final Set<String> _asked655 = <String>{};

/// Celui qui regarde paie-t-il ? Propriétaire ou invité (qui réservera comme
/// propriétaire) : oui, il voit les prix frais compris. Gardien / promeneur :
/// il voit les tarifs bruts, comparables aux siens (ce qu'un prestataire reçoit).
bool viewerPays655(String viewerRole) {
  final r = viewerRole.toLowerCase().trim();
  return r.isEmpty || r == 'owner' || r == 'pet_owner';
}

/// Règle du serveur (`commissionRateForProvider`) : 15 % Top, 20 % sinon.
double ownerFeeRule655({required bool isTop}) => isTop ? 0.15 : 0.20;

/// Taux à appliquer pour [providerId] : celui du serveur s'il est connu.
double ownerFeeFor655(String providerId, {required bool isTop}) =>
    ownerFees655[providerId] ?? ownerFeeRule655(isTop: isTop);


/// Taux à appliquer sur une carte vue par [viewerRole] : null si le spectateur
/// ne paie pas (gardien / promeneur, il voit les tarifs bruts). Pure.
double? cardOwnerFee655(String viewerRole, String providerId, {required bool isTop}) =>
    viewerPays655(viewerRole) ? ownerFeeFor655(providerId, isTop: isTop) : null;

/// Va chercher le taux du serveur (une fois par prestataire et par session).
/// Vrai seulement quand un taux NOUVEAU vient d'arriver (à redessiner).
Future<bool> loadOwnerFee655(String providerId, String role) async {
  if (providerId.isEmpty || _asked655.contains(providerId)) return false;
  if (!Get.isRegistered<ApiClient>()) return false;
  _asked655.add(providerId);
  try {
    final res = await Get.find<ApiClient>().get(
      ApiEndpoints.pricingCommissionRate,
      queryParameters: <String, dynamic>{
        'providerId': providerId,
        'role': role == 'walker' ? 'walker' : 'sitter',
      },
    );
    final r = res is Map ? parseCommissionRate(res['commissionRate']) : null;
    if (r != null && ownerFees655[providerId] != r) {
      ownerFees655[providerId] = r;
      return true;
    }
  } catch (e, st) {
    AppLog655.warn('LOAD_FAILED', screen: 'owner_fee655', error: e, stack: st);
    _asked655.remove(providerId); // retenté à la prochaine ouverture
  }
  return false;
}

/// Tests.
void resetOwnerFees655() {
  ownerFees655.clear();
  _asked655.clear();
}
