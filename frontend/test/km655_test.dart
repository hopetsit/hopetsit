import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:hopetsit/localization/v565/cand655_i18n.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';

void main() {
  test('distances lisibles', () {
    // Lot 8 (ZOE P2 n°6) : jamais de mètres, virgule décimale selon la langue.
    expect(pawKm655(0.35, lang: 'fr'), 'moins de 1 km');
    expect(pawKm655(0.35, lang: 'en'), 'less than 1 km');
    expect(pawKm655(4.24, lang: 'fr'), '4,2 km');
    for (final l in ['de', 'es', 'it', 'pt', 'pl']) {
      expect(pawKm655(2.1, lang: l), '2,1 km', reason: l);
    }
    expect(pawKm655(4.24, lang: 'en'), '4.2 km');
    expect(pawKm655(38.4, lang: 'fr'), '38 km');
    expect(pawKm655(12698.1, lang: 'fr'), '12 698 km');
    expect(pawKm655(12698.1, lang: 'en'), '12,698 km');
    for (final l in ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      expect(pawKm655(0.2, lang: l), isNot(contains(' m')), reason: l);
    }
    expect(pawKm655(0), '');
  });
  test('« 1 demande autour » dans les 9 langues', () {
    for (final l in ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
      final m = cand655I18n[l] ?? cand655I18n.entries.firstWhere((e) => e.key.startsWith(l)).value;
      expect(m['pawmap655_requests_one'], isNotNull, reason: l);
    }
  });

  test('distance d\'un candidat : le chiffre du serveur passe avant le calcul', () {
    ApplicationModel app(Map<String, dynamic> sitter) => ApplicationModel.fromJson({
          'id': 'a1', 'postId': 'p1', 'status': 'pending',
          'sitter': {'id': 's1', 'name': 'Nora', ...sitter},
        });
    final withServer = app({'distanceKm655': 3.4, 'location': {'lat': 48.0, 'lng': 2.0}});
    expect(withServer.sitter.distanceKm655, 3.4);
    expect(candidateKmOf655(withServer, 48.0, 2.0), 3);
    final local = app({'location': {'lat': 48.0, 'lng': 2.0}});
    expect(candidateKmOf655(local, 48.0, 2.0), 1);
    final walker = ApplicationModel.fromJson({
      'id': 'a2', 'postId': 'p1', 'status': 'pending',
      'walker': {'id': 'w1', 'name': 'Tom', 'distanceKm655': 12},
    });
    expect(candidateKmOf655(walker, null, null), 12);
  });

  test('cartes de l\'accueil : « À ~2 km de toi » (lot 9 : entier, jamais de décimale)', () {
    Get.locale = const Locale('fr', 'FR');
    Get.addTranslations(<String, Map<String, String>>{
      'fr_FR': <String, String>{'card_distance_from_you': 'À @km km de toi'},
    });
    expect(cardDistance655(2.04), 'À ~2 km de toi');
    expect(cardDistance655(0.3), 'À ~1 km de toi');
    expect(cardDistance655(38.4), 'À ~38 km de toi');
    expect(cardDistance655(2.6, serverKm: 3), 'À ~3 km de toi');
    expect(approxKm655(1234.4, lang: 'fr'), contains('~'));
  });
}
