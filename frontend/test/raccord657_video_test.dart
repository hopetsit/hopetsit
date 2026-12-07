// 657 — raccords 1 et 9 (vidéo de l'animal).
//
// Raccord 1 : sélecteur à 60 s, textes de limite selon la voie réellement
// prise (directe 60 Mo / 60 s ; repli ancienne voie 10 Mo), refus AVANT
// l'envoi (taille et durée).
// Raccord 9 : vidéo lourde « en préparation » — faux client qui répond 423
// puis 200 : tuile « Vidéo en préparation… », aucun bandeau, jamais le
// lecteur sur un 423, réessai toutes les 20 s tant que l'écran est visible,
// 10 fois au plus, bascule sur la tuile normale au 200.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:hopetsit/localization/app_translations.dart';
import 'package:hopetsit/localization/v565/perf657_i18n.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/pet_video_upload657.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_gallery_screen.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_media656.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_video_ready657.dart';

import 'lotd_harness.dart';

const String _v1 = 'https://res.test/video/upload/pets/p1/v657/v_1.mp4';

/// Faux stockage : chaque vérification lit [status] (423 puis 200…).
class _Probe {
  int status = 423;
  Object? error;
  final List<http.BaseRequest> seen = <http.BaseRequest>[];

  http.Client client() => MockClient((http.Request req) async {
        seen.add(req);
        final Object? e = error;
        if (e != null) throw e;
        return http.Response('', status);
      });
}

class _FakeUpload extends PetVideoUpload657 {
  _FakeUpload(super.repo, this.result);
  final Map<String, dynamic> result;

  @override
  Future<Map<String, dynamic>> send({
    required String petId,
    required File file,
    void Function(double progress)? onProgress,
    PetVideoCancel657? cancel,
  }) async =>
      result;
}

Map<String, dynamic> _petJson({List<dynamic> videos = const <dynamic>[]}) =>
    <String, dynamic>{
      '_id': 'p1',
      'petName': 'Rex',
      'category': 'dog',
      'photos': <dynamic>[],
      'videos': videos,
    };

Map<String, dynamic> _video(String url) =>
    <String, dynamic>{'url': url, 'publicId': 'pets/p1/v657/v_1'};

void main() {
  late _Probe probe;
  final Future<double?> Function(File file) realDurationOf =
      PetVideoUpload657.durationOf;

  setUp(() async {
    await lotdSetUp(role: 'owner');
    Perf657.debugReset();
    Perf657.debugEnabled = true;
    PetVideoReadyStore657.debugReset();
    probe = _Probe();
    petVideoProbeClient657 = probe.client;
  });

  tearDown(() {
    petVideoProbeClient657 = http.Client.new;
    PetVideoReadyStore657.debugReset();
    PetVideoWatch657.every = const Duration(seconds: 20);
    PetVideoWatch657.maxTries = 10;
    PetVideoUpload657.durationOf = realDurationOf;
    debugPetVideoUploader657 = null;
    debugNextImage656 = null;
    Perf657.debugReset();
  });

  // ── Raccord 1 ─────────────────────────────────────────────────────────────
  group('raccord 1 — limites selon la voie prise', () {
    test('sélecteur : 60 s (657), 30 s sous PERF657=off (656)', () {
      expect(petVideoPickerMaxSec657(), 60);
      Perf657.debugEnabled = false;
      expect(petVideoPickerMaxSec657(), 30);
    });

    group('repli ancienne voie : refus avant l\'envoi au-delà de 10 Mo', () {
      late Directory tmp;
      setUp(() async {
        tmp = await Directory.systemTemp.createTemp('rac657v_');
        Get.addTranslations(AppTranslations().keys);
        Get.locale = const Locale('fr', 'FR');
      });
      tearDown(() async {
        try {
          await tmp.delete(recursive: true);
        } catch (_) {}
      });

      Future<File> sized(int bytes) async {
        final File f = File('${tmp.path}/v.mp4');
        final RandomAccessFile raf = await f.open(mode: FileMode.write);
        await raf.truncate(bytes);
        await raf.close();
        return f;
      }

      test('≤ 10 Mo : rien à dire', () async {
        expect(petVideoTooBigMessage656(await sized(10 * 1024 * 1024)), isNull);
      });

      test('657 : « 10 Mo au plus », sans les « 30 secondes » du 656',
          () async {
        final String? m =
            petVideoTooBigMessage656(await sized(11 * 1024 * 1024), lang: 'fr');
        expect(m, perf657Text('petvid657_too_big', lang: 'fr')
            .replaceAll('{mb}', '10'));
        expect(m, contains('10 Mo'));
        expect(m, isNot(contains('30')));
        expect(m, isNot(contains('{')));
      });

      test('PERF657=off : texte 656 inchangé (10 Mo, environ 30 s)', () async {
        Perf657.debugEnabled = false;
        final String? m =
            petVideoTooBigMessage656(await sized(11 * 1024 * 1024));
        expect(m, contains('10 Mo'));
        expect(m, contains('30 secondes'));
      });
    });

    group('voie directe : durée contrôlée avant l\'envoi', () {
      late Directory tmp;
      late File video;
      setUp(() async {
        tmp = await Directory.systemTemp.createTemp('rac657d_');
        video = File('${tmp.path}/rex.mp4')
          ..writeAsBytesSync(List<int>.filled(4096, 7));
        lotdResponder = (http.Request req) {
          if (req.url.path.endsWith('/media/sign')) {
            return <String, dynamic>{
              'uploadUrl': 'https://stockage.test/v1_1/demo/video/upload',
              'fields': <String, dynamic>{'signature': 'abc'},
              'fileField': 'file',
              'publicId': 'pets/p1/v657/v_1',
              'uploadToken': 'jeton-serveur-test',
              'limits': <String, dynamic>{
                'maxBytes': 60 * 1024 * 1024,
                'maxMb': 60,
                'maxSeconds': 60,
                'maxVideos': 5,
              },
              'videos': 1,
            };
          }
          if (req.url.path.endsWith('/media/attach')) {
            return <String, dynamic>{
              'video': _video(_v1),
              'videos': 2,
              'processing': false,
            };
          }
          return <String, dynamic>{};
        };
      });
      tearDown(() async {
        try {
          await tmp.delete(recursive: true);
        } catch (_) {}
      });

      PetVideoUpload657 uploader(List<String> storage) => PetVideoUpload657(
            Get.find<PetRepository>(),
            newClient: () => MockClient.streaming((req, body) async {
              await body.drain<void>();
              storage.add('${req.method} ${req.url}');
              return http.StreamedResponse(
                  Stream<List<int>>.value(utf8.encode(
                      jsonEncode(<String, dynamic>{'public_id': 'x'}))),
                  200);
            }),
          );

      test('75 s > 60 s : refus AVANT l\'envoi, avec la limite du serveur',
          () async {
        PetVideoUpload657.durationOf = (File _) async => 75.0;
        final List<String> storage = <String>[];
        await expectLater(
            uploader(storage).send(petId: 'p1', file: video),
            throwsA(isA<PetVideoException657>()
                .having((e) => e.kind, 'kind', PetVideoFail657.tooLong)
                .having((e) => e.maxSec, 'maxSec', 60)
                .having((e) => e.maxMb, 'maxMb', 60)));
        expect(storage, isEmpty, reason: 'rien ne part au stockage');
        expect(
            lotdRequests.where((r) => r.path.endsWith('/media/attach')),
            isEmpty);
        // Le message dit la limite de la voie directe (60 s).
        final String msg = petVideoMessage657(const PetVideoException657(
            PetVideoFail657.tooLong,
            maxSec: 60));
        expect(msg, contains('60'));
      });

      test('61,5 s (tolérance de 2 s du serveur) : l\'envoi part', () async {
        PetVideoUpload657.durationOf = (File _) async => 61.5;
        final List<String> storage = <String>[];
        final Map<String, dynamic> res =
            await uploader(storage).send(petId: 'p1', file: video);
        expect(res['videos'], 2);
        expect(storage.length, 1);
      });

      test('durée illisible : l\'envoi part (le serveur tranche)', () async {
        PetVideoUpload657.durationOf = (File _) async => null;
        final List<String> storage = <String>[];
        await uploader(storage).send(petId: 'p1', file: video);
        expect(storage.length, 1);
      });
    });
  });

  // ── Raccord 9 ─────────────────────────────────────────────────────────────
  group('raccord 9 — réponse de /attach', () {
    test('processing: true → adresse de lecture en préparation', () {
      expect(
          petVideoProcessingUrls657(<String, dynamic>{
            'video': _video(_v1),
            'videos': 2,
            'processing': true,
            'playUrl': _v1,
          }),
          <String>{_v1});
      expect(
          petVideoProcessingUrls657(<String, dynamic>{
            'data': <String, dynamic>{
              'video': _video(_v1),
              'processing': true,
              'alreadyAttached': true,
            },
          }),
          <String>{_v1});
    });

    test('processing: false / absent / réponse vide → rien', () {
      expect(petVideoProcessingUrls657(null), isEmpty);
      expect(
          petVideoProcessingUrls657(<String, dynamic>{
            'video': _video(_v1),
            'processing': false,
          }),
          isEmpty);
      expect(petVideoProcessingUrls657(<String, dynamic>{'video': _video(_v1)}),
          isEmpty);
    });
  });

  group('raccord 9 — question au stockage', () {
    test('423 → en préparation ; 200/206 → prête ; 404, panne → inconnu',
        () async {
      probe.status = 423;
      expect(await probePetVideo657(_v1), PetVideoReady657.preparing);
      probe.status = 200;
      expect(await probePetVideo657(_v1), PetVideoReady657.ready);
      probe.status = 206;
      expect(await probePetVideo657(_v1), PetVideoReady657.ready);
      probe.status = 404;
      expect(await probePetVideo657(_v1), PetVideoReady657.unknown);
      probe.error = const SocketException('hors ligne');
      expect(await probePetVideo657(_v1), PetVideoReady657.unknown);
      // Seuls les en-têtes comptent : GET d'un seul octet.
      expect(probe.seen.first.method, 'GET');
      expect(probe.seen.first.headers['Range'], 'bytes=0-0');
    });

    test('adresse non http(s) : aucune question', () async {
      expect(await probePetVideo657('file:///tmp/x.mp4'),
          PetVideoReady657.unknown);
      expect(probe.seen, isEmpty);
    });

    test('à vérifier : voie directe (/v657/) ou annoncée ; jamais l\'ancienne',
        () {
      expect(PetVideoReadyStore657.needsCheck(_v1), isTrue);
      expect(
          PetVideoReadyStore657.needsCheck(
              'https://res.test/video/upload/pets/p1/old.mp4'),
          isFalse);
      PetVideoReadyStore657.markReady(_v1);
      expect(PetVideoReadyStore657.needsCheck(_v1), isFalse);
      Perf657.debugEnabled = false;
      PetVideoReadyStore657.markPreparing(_v1);
      expect(PetVideoReadyStore657.needsCheck(_v1), isFalse);
    });
  });

  group('raccord 9 — réessais (faux client 423 puis 200)', () {
    PetVideoWatch657 watch(List<String> urls, bool Function() visible,
            void Function() changed) =>
        PetVideoWatch657(
            urls: () => urls, isVisible: visible, onChanged: changed);

    testWidgets('arrivée 423 → réessai toutes les 20 s → 200 : bascule, arrêt',
        (tester) async {
      int changes = 0;
      final w = watch(<String>[_v1], () => true, () => changes++);
      await w.arrive();
      expect(probe.seen.length, 1);
      expect(w.preparing(_v1), isTrue);
      expect(changes, 1);
      expect(w.running, isTrue);

      await tester.pump(const Duration(seconds: 19));
      expect(probe.seen.length, 1, reason: 'rien avant 20 s');
      await tester.pump(const Duration(seconds: 1));
      expect(probe.seen.length, 2);
      expect(w.tries, 1);
      expect(w.preparing(_v1), isTrue);

      probe.status = 200;
      await tester.pump(const Duration(seconds: 20));
      expect(probe.seen.length, 3);
      expect(w.preparing(_v1), isFalse);
      expect(PetVideoReadyStore657.isReady(_v1), isTrue);
      expect(changes, 2);
      expect(w.running, isFalse, reason: 'plus rien à attendre');

      await tester.pump(const Duration(minutes: 2));
      expect(probe.seen.length, 3);
      w.dispose();
    });

    testWidgets('écran caché : aucune question, le réessai ne compte pas',
        (tester) async {
      bool visible = true;
      final w = watch(<String>[_v1], () => visible, () {});
      await w.arrive();
      expect(probe.seen.length, 1);
      visible = false;
      await tester.pump(const Duration(minutes: 3));
      expect(probe.seen.length, 1);
      expect(w.tries, 0);
      // Retour sur l'écran : la prochaine échéance vérifie.
      visible = true;
      probe.status = 200;
      await tester.pump(const Duration(seconds: 20));
      expect(probe.seen.length, 2);
      expect(w.preparing(_v1), isFalse);
      w.dispose();
    });

    testWidgets('app en arrière-plan : rien ; retour au premier plan : tout de suite',
        (tester) async {
      final w = watch(<String>[_v1], () => true, () {});
      await w.arrive();
      Perf657.onLifecycle(AppLifecycleState.paused);
      await tester.pump(const Duration(minutes: 2));
      expect(probe.seen.length, 1);
      probe.status = 200;
      Perf657.onLifecycle(AppLifecycleState.resumed);
      await tester.pump();
      expect(probe.seen.length, 2);
      expect(w.preparing(_v1), isFalse);
      w.dispose();
    });

    testWidgets('10 réessais au plus, puis arrêt (relancé par un retour)',
        (tester) async {
      final w = watch(<String>[_v1], () => true, () {});
      await w.arrive();
      for (int i = 0; i < 15; i++) {
        await tester.pump(const Duration(seconds: 20));
      }
      expect(w.tries, 10);
      expect(probe.seen.length, 11, reason: 'arrivée + 10 réessais');
      expect(w.running, isFalse);
      expect(w.preparing(_v1), isTrue, reason: 'la tuile reste « en préparation »');
      // Retour au premier plan : nouvelle série.
      Perf657.onLifecycle(AppLifecycleState.paused);
      Perf657.onLifecycle(AppLifecycleState.resumed);
      await tester.pump();
      expect(probe.seen.length, 12);
      expect(w.tries, 0);
      expect(w.running, isTrue);
      w.dispose();
    });

    testWidgets('tap : jamais le lecteur sur un 423 ; oui sur un 200',
        (tester) async {
      final w = watch(<String>[_v1], () => true, () {});
      expect(await w.canOpen(_v1), isFalse);
      expect(w.preparing(_v1), isTrue);
      expect(w.running, isTrue, reason: 'le tap relance les réessais');
      probe.status = 200;
      expect(await w.canOpen(_v1), isTrue);
      // Prête une fois : plus aucune question.
      final int n = probe.seen.length;
      expect(await w.canOpen(_v1), isTrue);
      expect(probe.seen.length, n);
      // Réponse inattendue : comportement d'avant (le lecteur s'ouvre).
      const String other = 'https://res.test/video/upload/pets/p1/v657/v_2.mp4';
      probe.status = 404;
      expect(await w.canOpen(other), isTrue);
      // Ancienne voie : jamais de question.
      expect(await w.canOpen('https://res.test/video/upload/old.mp4'), isTrue);
      expect(probe.seen.length, n + 1);
      w.dispose();
      await tester.pump(const Duration(seconds: 30));
    });

    testWidgets('PERF657=off : aucune question, comportement 656',
        (tester) async {
      Perf657.debugEnabled = false;
      final w = watch(<String>[_v1], () => true, () {});
      await w.arrive();
      expect(await w.canOpen(_v1), isTrue);
      expect(w.preparing(_v1), isFalse);
      await tester.pump(const Duration(minutes: 2));
      expect(probe.seen, isEmpty);
      w.dispose();
    });
  });

  group('raccord 9 — galerie de l\'animal', () {
    const ValueKey<String> prep = ValueKey<String>('pet_video_preparing_0');
    const ValueKey<String> open = ValueKey<String>('pet_video_open_0');

    testWidgets(
        'vidéo en 423 : tuile « Vidéo en préparation… », tap sans bandeau ni '
        'lecteur, tuile normale au 200', (tester) async {
      lotdPhone(tester);
      final PetModel pet =
          PetModel.fromJson(_petJson(videos: <dynamic>[_video(_v1)]));
      await tester.pumpWidget(lotdApp(PetGalleryScreen(pet: pet)));
      await lotdSettle(tester);
      expect(probe.seen.length, 1, reason: 'vérifiée à l\'arrivée');
      expect(find.byKey(prep), findsOneWidget);
      expect(find.text('Vidéo en préparation…'), findsOneWidget);

      await tester.ensureVisible(find.byKey(prep));
      // Vraie attente : si le lecteur était tenté, son absence en test
      // ferait apparaître le bandeau « impossible d'ouvrir ».
      await tester.runAsync(() async {
        await tester.tap(find.byKey(prep));
        for (int i = 0; i < 5; i++) {
          await tester.pump();
          await Future<void>.delayed(const Duration(milliseconds: 20));
        }
      });
      await lotdSettle(tester);
      expect(probe.seen.length, 2, reason: 'le tap redemande');
      expect(find.text('cs_video_cannot_open'.tr), findsNothing,
          reason: 'un 423 n\'est pas une erreur : aucun bandeau');
      expect(find.byKey(prep), findsOneWidget);

      probe.status = 200;
      await tester.pump(const Duration(seconds: 20));
      await lotdSettle(tester);
      expect(find.byKey(open), findsOneWidget);
      expect(find.byKey(prep), findsNothing);
      expect(find.text('Vidéo en préparation…'), findsNothing);

      // Prête : le tap va au lecteur (absent en test → bandeau existant
      // « impossible d'ouvrir », qui prouve que le lecteur est tenté).
      final int n = probe.seen.length;
      await tester.runAsync(() async {
        await tester.tap(find.byKey(open));
        for (int i = 0; i < 5; i++) {
          await tester.pump();
          await Future<void>.delayed(const Duration(milliseconds: 20));
        }
      });
      await tester.pump(const Duration(milliseconds: 400));
      expect(probe.seen.length, n, reason: 'adresse prête : plus de question');
      expect(find.text('cs_video_cannot_open'.tr), findsOneWidget);

      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets('anglais : la tuile parle anglais', (tester) async {
      lotdPhone(tester);
      final PetModel pet =
          PetModel.fromJson(_petJson(videos: <dynamic>[_video(_v1)]));
      await tester.pumpWidget(lotdApp(PetGalleryScreen(pet: pet),
          locale: const Locale('en', 'US')));
      await lotdSettle(tester);
      expect(find.text('Preparing video…'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 1));
    });

    testWidgets(
        'envoi direct avec processing: true → tuile en préparation SANS '
        'question, puis réessai à 20 s', (tester) async {
      lotdPhone(tester);
      // I/O synchrone : une attente réelle bloquerait l'horloge simulée.
      final Directory dir = Directory.systemTemp.createTempSync('rac657g_');
      final File video = File('${dir.path}/rex.mp4')
        ..writeAsBytesSync(List<int>.filled(2048, 1));
      bool attached = false;
      lotdResponder = (http.Request req) {
        if (req.method == 'GET' && req.url.path.endsWith('/pets/p1')) {
          return <String, dynamic>{
            'pet': _petJson(
                videos: attached ? <dynamic>[_video(_v1)] : <dynamic>[]),
          };
        }
        return <String, dynamic>{};
      };
      debugPetVideoUploader657 = (PetRepository repo) {
        attached = true;
        return _FakeUpload(repo, <String, dynamic>{
          'video': _video(_v1),
          'videos': 1,
          'processing': true,
          'playUrl': _v1,
        });
      };
      debugNextImage656 = video;
      await tester.pumpWidget(
          lotdApp(PetGalleryScreen(pet: PetModel.fromJson(_petJson()))));
      await lotdSettle(tester);
      expect(probe.seen, isEmpty, reason: 'aucune vidéo à l\'arrivée');

      await tester.tap(find.byKey(const ValueKey<String>('pet_add_video')));
      await lotdSettle(tester);
      expect(find.byKey(prep), findsOneWidget);
      expect(find.text('Vidéo en préparation…'), findsOneWidget);
      expect(probe.seen, isEmpty,
          reason: '/attach l\'a dit : pas besoin de demander tout de suite');

      probe.status = 200;
      await tester.pump(const Duration(seconds: 20));
      await lotdSettle(tester);
      expect(probe.seen.length, 1);
      expect(find.byKey(open), findsOneWidget);

      await tester.pump(const Duration(seconds: 6));
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pump(const Duration(seconds: 1));
      try {
        dir.deleteSync(recursive: true);
      } catch (_) {}
    });
  });
}
