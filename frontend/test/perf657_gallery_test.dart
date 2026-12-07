// 657 — galerie de l'animal : l'envoi direct d'une vidéo À L'ÉCRAN
// (pourcentage, bouton d'annulation, message d'annulation, repli sur
// l'ancienne voie quand le serveur ne connaît pas la nouvelle).
import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hopetsit/models/pet_model.dart';
import 'package:hopetsit/repositories/pet_repository.dart';
import 'package:hopetsit/services/perf657.dart';
import 'package:hopetsit/services/pet_video_upload657.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_gallery_screen.dart';
import 'package:hopetsit/views/pet_owner/pet_profile/pet_media656.dart';

import 'lotd_harness.dart';

class _FakeUpload extends PetVideoUpload657 {
  _FakeUpload(super.repo, this.script);
  final Future<Map<String, dynamic>> Function(
      void Function(double)? onProgress, PetVideoCancel657? cancel) script;

  @override
  Future<Map<String, dynamic>> send({
    required String petId,
    required File file,
    void Function(double progress)? onProgress,
    PetVideoCancel657? cancel,
  }) =>
      script(onProgress, cancel);
}

PetModel _pet() => PetModel.fromJson(<String, dynamic>{
      '_id': 'p1',
      'petName': 'Rex',
      'category': 'dog',
      'photos': <dynamic>[],
      'videos': <dynamic>[],
    });

void main() {
  late File video;
  setUp(() async {
    await lotdSetUp(role: 'owner');
    Perf657.debugReset();
    Perf657.debugEnabled = true;
    final dir = await Directory.systemTemp.createTemp('gal657_');
    video = File('${dir.path}/rex.mp4')..writeAsBytesSync(List<int>.filled(2048, 1));
  });
  tearDown(() {
    debugPetVideoUploader657 = null;
    debugNextImage656 = null;
    Perf657.debugReset();
  });

  testWidgets('pourcentage affiché, annulation possible, « Envoi annulé »',
      (tester) async {
    lotdPhone(tester);
    final gate = Completer<Map<String, dynamic>>();
    void Function(double)? progress;
    PetVideoCancel657? token;
    debugPetVideoUploader657 = (PetRepository repo) => _FakeUpload(repo, (p, c) {
          progress = p;
          token = c;
          return gate.future;
        });
    debugNextImage656 = video;
    await tester.pumpWidget(lotdApp(PetGalleryScreen(pet: _pet())));
    await lotdSettle(tester);
    await tester.tap(find.byKey(const ValueKey<String>('pet_add_video')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('Envoi de la vidéo… 0 %'), findsOneWidget);
    progress!(0.42);
    await tester.pump();
    expect(find.text('Envoi de la vidéo… 42 %'), findsOneWidget);
    final cancelBtn = find.byKey(const ValueKey<String>('pet_video_cancel657'));
    expect(cancelBtn, findsOneWidget);
    expect(find.text("Annuler l'envoi"), findsOneWidget);
    expect(tester.getSize(cancelBtn).height >= 44, isTrue,
        reason: 'zone tactile confortable');
    // Tout est parti : « Presque fini », plus de bouton d'annulation.
    progress!(1.0);
    await tester.pump();
    expect(find.text('Presque fini, on range ta vidéo…'), findsOneWidget);
    expect(cancelBtn, findsNothing);
    // Retour à 42 % puis annulation.
    progress!(0.43);
    await tester.pump();
    await tester.tap(cancelBtn);
    expect(token!.cancelled, isTrue);
    gate.completeError(const PetVideoException657(PetVideoFail657.cancelled));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Envoi annulé.'), findsOneWidget);
    expect(find.textContaining('Envoi de la vidéo'), findsNothing);
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 1));
  });

  testWidgets('serveur sans envoi direct → ancienne voie (multipart), telle quelle',
      (tester) async {
    lotdPhone(tester);
    debugPetVideoUploader657 = (PetRepository repo) =>
        _FakeUpload(repo, (p, c) async => throw const PetVideoLegacy657());
    debugNextImage656 = video;
    await tester.pumpWidget(lotdApp(PetGalleryScreen(pet: _pet())));
    await lotdSettle(tester);
    // L'ancienne voie lit le fichier sur le disque : vraie attente.
    await tester.runAsync(() async {
      await tester.tap(find.byKey(const ValueKey<String>('pet_add_video')));
      for (var i = 0; i < 10; i++) {
        await tester.pump();
        await Future<void>.delayed(const Duration(milliseconds: 40));
      }
    });
    await tester.pump(const Duration(milliseconds: 400));
    expect(
        lotdRequests.where((r) =>
            r.method == 'POST' && r.path.contains('create-pet-profile/images')),
        isNotEmpty,
        reason: 'ancienne voie appelée : ${lotdRequests.map((r) => '${r.method} ${r.path}').toList()}');
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 1));
  });

  testWidgets('PERF657=off : jamais l\'envoi direct', (tester) async {
    Perf657.debugEnabled = false;
    lotdPhone(tester);
    var asked = 0;
    debugPetVideoUploader657 = (PetRepository repo) {
      asked++;
      return _FakeUpload(repo, (p, c) async => <String, dynamic>{});
    };
    debugNextImage656 = video;
    await tester.pumpWidget(lotdApp(PetGalleryScreen(pet: _pet())));
    await lotdSettle(tester);
    // L'ancienne voie lit le fichier sur le disque : vraie attente.
    await tester.runAsync(() async {
      await tester.tap(find.byKey(const ValueKey<String>('pet_add_video')));
      for (var i = 0; i < 10; i++) {
        await tester.pump();
        await Future<void>.delayed(const Duration(milliseconds: 40));
      }
    });
    await tester.pump(const Duration(milliseconds: 400));
    expect(asked, 0);
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 1));
  });
}
