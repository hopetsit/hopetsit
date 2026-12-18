// 667 (essai Android, p_87) — une promenade « jour seul » du 17/12 ne reste
// plus « Nouveau » sur l'accueil du promeneur le 18/12 ; le jour même, oui.
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/home_priority663.dart';

PostModel _post(String id, {required String day, bool dayOnly = true}) => PostModel.fromJson(<String, dynamic>{
      'id': id,
      'postType': 'request',
      'body': 'x',
      'startDate': '${day}T00:00:00.000Z',
      'endDate': '${day}T00:00:00.000Z',
      'startDay': day,
      'endDay': day,
      'dayOnly': dayOnly,
      'serviceTypes': <String>['dog_walking'],
      'owner': <String, dynamic>{'id': 'o', 'name': 'Camille', 'email': '', 'avatar': ''},
    });

void main() {
  test('dayOnlyPast667 : passé seulement après le jour', () {
    final p = _post('a', day: '2026-12-17');
    expect(dayOnlyPast667(p, DateTime(2026, 12, 17, 23, 59)), isFalse);
    expect(dayOnlyPast667(p, DateTime(2026, 12, 18, 2, 0)), isTrue);
    expect(dayOnlyPast667(p, DateTime(2026, 12, 16, 9)), isFalse);
  });

  test('accueil : la promenade du 17/12 n’est plus « Nouveau » le 18/12 à 2 h, le jour même oui', () {
    final posts = <PostModel>[_post('hier', day: '2026-12-17'), _post('demain', day: '2026-12-19')];
    final signals = <NewRequestSignal663>[
      NewRequestSignal663(postId: 'hier', alertedAt: DateTime(2026, 12, 17, 10)),
      NewRequestSignal663(postId: 'demain', alertedAt: DateTime(2026, 12, 17, 10)),
    ];
    final at2h = pickNewRequests663(signals: signals, posts: posts, now: DateTime(2026, 12, 18, 2));
    expect(at2h.map((r) => r.postId).toList(), <String>['demain']);
    final sameDay = pickNewRequests663(signals: signals, posts: posts, now: DateTime(2026, 12, 17, 20));
    expect(sameDay.map((r) => r.postId).toList(), <String>['hier', 'demain']);
  });
}
