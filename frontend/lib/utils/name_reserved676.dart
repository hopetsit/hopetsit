// 676 — un nom qui contient « hopetsit » est refusé par le serveur (contrat_equipe.md, § 5) : sa phrase, déjà dans la langue
// de la personne, s'affiche telle quelle. Pour CE code seulement : tous les autres refus gardent leur texte de l'app.
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/server_error_message.dart';

/// La phrase du serveur ; null pour tout autre refus, ou s'il n'en donne pas (l'appelant garde sa phrase).
String? nameReserved676(Object error) {
  if (serverErrorCodeOf(error) != 'NAME_RESERVED_676') return null;
  final dynamic said = ((error as ApiException).details as Map<dynamic, dynamic>)['error'];
  return said is String && said.trim().isNotEmpty ? said.trim() : null;
}
