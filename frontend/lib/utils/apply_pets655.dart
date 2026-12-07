// ZOE 655 (06/12) — une candidature porte TOUS les animaux de la demande.
// Avant : seul le premier partait (« [petId] » / « [r.petIds.first] ») ; la
// réservation de « Mia et Lou » ne contenait que Mia (le prestataire ne voyait
// pas Lou dans sa réservation, le bandeau du propriétaire disait « Mia »).
// Ordre gardé, doublons et vides retirés ; [fallback] si rien d'autre. Pure.
List<String> applyPetIds655(Iterable<String> ids, {String? fallback}) {
  final out = <String>[];
  for (final raw in ids) {
    final id = raw.trim();
    if (id.isNotEmpty && !out.contains(id)) out.add(id);
  }
  final f = (fallback ?? '').trim();
  if (out.isEmpty && f.isNotEmpty) out.add(f);
  return out;
}
