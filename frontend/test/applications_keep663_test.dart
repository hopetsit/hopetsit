// 663 (FINITIONS, vu par BOB) — une lecture des candidatures qui échoue (coupure réseau) ne vide plus la liste :
// la carte « Un candidat t'attend » de l'accueil ne disparaît plus pour revenir à la lecture suivante.
// Seule une session refusée (401 / 403) vide la liste (jamais les candidats d'un autre compte).
import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'lotd_harness.dart';

ApplicationModel _app(String id) => ApplicationModel.fromJson(<String, dynamic>{
      'id': id,
      'postId': 'p1',
      'status': 'pending',
      'petName': 'Rex',
      'startDate': '2026-12-12T17:25:00.000Z',
      'endDate': '2026-12-12T18:25:00.000Z',
      'createdAt': '2026-12-12T16:00:00.000Z',
      'description': '',
      'walker': <String, dynamic>{'id': 'w-$id', 'name': 'Paul Martin', 'currency': 'EUR', 'rating': 0, 'reviewsCount': 0},
    });

/// Dépôt factice : chaque lecture renvoie la réponse suivante de la file (liste ou erreur).
class _Repo extends OwnerRepository {
  _Repo()
      : super(ApiClient(
          httpClient: MockClient((http.Request r) async => http.Response('{}', 200)),
          storage: Get.find<GetStorage>(),
        ));
  final List<Object> next = <Object>[];
  @override
  Future<List<ApplicationModel>> getMyApplications() async {
    final r = next.removeAt(0);
    if (r is List<ApplicationModel>) return r;
    throw r;
  }
}

void main() {
  setUp(() async => lotdSetUp(role: 'owner'));
  tearDown(() async {
    await Get.deleteAll(force: true);
    Get.reset();
  });

  test('coupure réseau, délai, erreur 500 : la dernière liste connue reste affichée', () async {
    final repo = _Repo();
    repo.next.addAll(<Object>[
      <ApplicationModel>[_app('a1'), _app('a2')], // 1re lecture
      const SocketException('Network is unreachable'),
      TimeoutException('délai'),
      ApiException('Erreur serveur', statusCode: 500),
      http.ClientException('Connection closed before full header was received'),
    ]);
    final c = ApplicationsController(ownerRepository: repo);
    await c.loadApplications(); // 1re lecture (contrôleur créé sans Get.put : pas de lecture d'onInit)
    expect(c.applications.map((a) => a.id), <String>['a1', 'a2']);
    for (var i = 0; i < 4; i++) {
      await c.loadApplications();
      expect(c.applications.map((a) => a.id), <String>['a1', 'a2'], reason: 'échec n°${i + 1} : liste gardée');
      expect(c.isLoading.value, isFalse);
    }
  });

  test('une lecture réussie remplace la liste (y compris par une liste vide)', () async {
    final repo = _Repo();
    repo.next.addAll(<Object>[
      <ApplicationModel>[_app('a1')],
      <ApplicationModel>[_app('a3')],
      <ApplicationModel>[],
    ]);
    final c = ApplicationsController(ownerRepository: repo);
    await c.loadApplications();
    await c.loadApplications();
    expect(c.applications.map((a) => a.id), <String>['a3']);
    await c.loadApplications();
    expect(c.applications, isEmpty);
  });

  test('session refusée (401 / 403) : la liste est vidée (jamais les candidats d\'un autre compte)', () async {
    for (final code in <int>[401, 403]) {
      final repo = _Repo();
      repo.next.addAll(<Object>[
        <ApplicationModel>[_app('a1')],
        ApiException('Non autorisé', statusCode: code),
      ]);
      final c = ApplicationsController(ownerRepository: repo);
      await c.loadApplications();
      expect(c.applications, isNotEmpty);
      await c.loadApplications();
      expect(c.applications, isEmpty, reason: '$code');
    }
    expect(ApplicationsController.clearsOnFailure663(ApiException('x', statusCode: 404)), isFalse);
    expect(ApplicationsController.clearsOnFailure663(const SocketException('x')), isFalse);
  });
}
