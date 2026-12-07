// ZOE 655 (06/12) — le fil des demandes d'un gardien ne dépend plus de l'ordre
// d'arrivée de `/posts` et `/posts/requests` (capture de3 : « 1 Anfrage », pl :
// « Zlecenia: 2 » — même compte, même minute).
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/feed_merge655.dart';

PostModel _p(String id, {String? reservedFor}) => PostModel.fromJson(<String, dynamic>{
      'id': id,
      'postType': 'request',
      'body': 'x',
      'serviceTypes': <String>['pet_sitting'],
      'startDate': '2026-12-26T00:00:00.000Z',
      'endDate': '2026-12-29T00:00:00.000Z',
      'createdAt': '2026-12-06T00:00:00.000Z',
      if (reservedFor != null)
        'reservedBy': <String, dynamic>{
          'bookingId': 'b-$id',
          'providerRole': 'sitter',
          'providerId': reservedFor,
          'providerName': 'X',
        },
    });

void main() {
  final rex = _p('rex');
  final miaMine = _p('mia', reservedFor: 'ines');
  final autre = _p('autre', reservedFor: 'tom');

  List<String> ids(List<PostModel> l) => l.map((p) => p.id).toList();

  test('fil serveur absent : ancien comportement (liste brute)', () {
    expect(ids(mergeProviderFeed655(serverFeed: null, rawRequests: [rex, miaMine, autre], myId: 'ines')),
        ['rex', 'mia', 'autre']);
  });

  test('fil serveur présent : la réservée par un autre ne revient jamais, la mienne reste', () {
    final r = mergeProviderFeed655(serverFeed: [rex], rawRequests: [rex, miaMine, autre], myId: 'ines');
    expect(ids(r), ['rex', 'mia']);
  });

  test('même résultat quel que soit l\'ordre d\'arrivée', () {
    // /posts d'abord puis /posts/requests, ou l'inverse : la fusion est la même.
    final a = mergeProviderFeed655(serverFeed: [rex], rawRequests: [rex, miaMine, autre], myId: 'ines');
    final b = mergeProviderFeed655(serverFeed: [rex], rawRequests: [miaMine, autre, rex], myId: 'ines');
    expect(ids(a)..sort(), ids(b)..sort());
  });

  test('sans identifiant : seulement le fil serveur', () {
    expect(ids(mergeProviderFeed655(serverFeed: [rex], rawRequests: [miaMine], myId: null)), ['rex']);
  });
}
