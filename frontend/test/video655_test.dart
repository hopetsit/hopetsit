import 'dart:async';
// 655 (PAM, lot 3) — présentation vidéo : logique pure + bloc du prestataire
// + côté propriétaire (badge, lecture, signalement). Contrat :
// CONTRAT_VIDEO_655.md (+ précisions du serveur).
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/localization/v565/video655_i18n.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/services/video655_service.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/my_video655_block.dart';
import 'package:hopetsit/widgets/video655_owner.dart';
import 'package:hopetsit/widgets/video655_player.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/utils/storage_keys.dart';

import 'lotd_harness.dart';

String fr(String k) => video655I18n['fr']!['vid655_$k'] ?? video655AppI18n['fr']![k]!;

/// Service simulé : chaque appel renvoie ce que le test a prévu.
class FakeVideo655 extends Video655Service {
  FakeVideo655({this.mineVideo, this.uploadResult, this.deleteResult, this.reportResult});
  PresentationVideo655? mineVideo;
  Video655Result? uploadResult;
  Video655Result? deleteResult;
  Video655Result? reportResult;
  int uploads = 0;
  int deletes = 0;
  Map<String, String>? lastReport;
  Video655Cancel? lastCancel;
  Future<void>? hold;

  bool off = false;

  @override
  Future<({bool ok, PresentationVideo655? video})> mine() async => (ok: true, video: mineVideo);

  @override
  Future<bool> isOff() async => off;

  @override
  Future<Video655Result> upload(File file, {void Function(double)? onProgress, Video655Cancel? cancel}) async {
    uploads++;
    lastCancel = cancel;
    onProgress?.call(0.42);
    if (hold != null) await hold;
    if (cancel?.cancelled == true) return const Video655Result('CANCELLED');
    return uploadResult ?? const Video655Result('OK');
  }

  @override
  Future<Video655Result> delete() async {
    deletes++;
    return deleteResult ?? const Video655Result('OK');
  }

  @override
  Future<Video655Result> report({required String role, required String userId, String reason = ''}) async {
    lastReport = <String, String>{'role': role, 'userId': userId, 'reason': reason};
    return reportResult ?? const Video655Result('OK');
  }
}

PresentationVideo655 vid({String status = 'visible', String reason = '', int sec = 24}) =>
    PresentationVideo655(url: 'https://x.test/v.mp4', thumbUrl: '', durationSec: sec, status: status, hiddenReason: reason);

/// Une boîte `mvhd` (version 0) : échelle 1000, durée `ms`.
Uint8List mvhd(int ms) {
  final b = BytesBuilder();
  b.add(<int>[0, 0, 0, 108]);
  b.add('mvhd'.codeUnits);
  final d = ByteData(100);
  d.setUint8(0, 0); // version
  d.setUint32(4, 0); // création
  d.setUint32(8, 0); // modification
  d.setUint32(12, 1000); // échelle
  d.setUint32(16, ms); // durée
  b.add(d.buffer.asUint8List());
  return b.toBytes();
}

late Directory tmp;
File tmpFile(String name, int bytes, {Uint8List? content}) {
  final f = File('${tmp.path}/$name');
  if (content != null) {
    f.writeAsBytesSync(content);
  } else {
    final raf = f.openSync(mode: FileMode.write);
    raf.setPositionSync(bytes - 1);
    raf.writeByteSync(0);
    raf.closeSync();
  }
  return f;
}

void main() {
  setUpAll(() {
    tmp = Directory.systemTemp.createTempSync('video655');
  });
  tearDownAll(() => tmp.deleteSync(recursive: true));

  group('logique pure', () {
    test('tryParse : absent, vide, masquée, plafond 30 s', () {
      expect(PresentationVideo655.tryParse(null), isNull);
      expect(PresentationVideo655.tryParse(<String, dynamic>{'url': ''}), isNull);
      expect(PresentationVideo655.tryParse('x'), isNull);
      final v = PresentationVideo655.tryParse(<String, dynamic>{
        'url': 'https://a/b.mp4', 'thumbUrl': 'https://a/b.jpg', 'durationSec': 31.6,
        'uploadedAt': '2026-12-05T19:00:00.000Z', 'status': 'hidden', 'hiddenReason': 'Musique',
      })!;
      expect(v.durationSec, 30);
      expect(v.hidden, isTrue);
      expect(v.hiddenReason, 'Musique');
      expect(PresentationVideo655.tryParse(<String, dynamic>{'url': 'https://x.test/u.mp4', 'durationSec': '12'})!.durationSec, 12);
      expect(PresentationVideo655.tryParse(<String, dynamic>{'url': 'https://x.test/u.mp4'})!.hidden, isFalse);
    });

    test('horloge du badge', () {
      expect(videoClock655(24), '0:24');
      expect(videoClock655(5), '0:05');
      expect(videoClock655(60), '1:00');
      expect(videoClock655(-3), '0:00');
    });

    test('réponses du serveur → codes', () {
      expect(video655ResultOf(201, '{"presentationVideo655":{"url":"https://x.test/u.mp4","durationSec":12}}').video!.durationSec, 12);
      expect(video655ResultOf(200, '{"ok":true,"already":true}').code, 'ALREADY');
      final big = video655ResultOf(413, '{"error":"x","code":"VIDEO_TOO_LARGE","maxMb":60}');
      expect(big.code, 'VIDEO_TOO_LARGE');
      expect(big.maxMb, 60);
      expect(video655ResultOf(422, '{"code":"VIDEO_TOO_LONG","maxSec":30}').maxSec, 30);
      expect(video655ResultOf(500, '<html>').code, 'HTTP_500');
      expect(findVideoField655(<String, dynamic>{'profile': <String, dynamic>{'presentationVideo655': <String, dynamic>{'url': 'https://x.test/u.mp4'}}}), isNotNull);
    });

    test('mvhd : durée lue sans lecteur', () {
      final bytes = Uint8List.fromList(<int>[...List<int>.filled(40, 7), ...mvhd(24500), ...List<int>.filled(30, 1)]);
      expect(mvhdDurationSec655(bytes), closeTo(24.5, 0.001));
      expect(mvhdDurationSec655(Uint8List.fromList(List<int>.filled(200, 3))), isNull);
    });

    test('fichier : durée lue (début et fin du fichier)', () async {
      final f = tmpFile('fin.mp4', 0, content: Uint8List.fromList(<int>[...List<int>.filled(64, 0), ...mvhd(40000)]));
      expect(await videoFileDurationSec655(f), closeTo(40, 0.001));
      expect(await videoFileDurationSec655(File('${tmp.path}/absent.mp4')), isNull);
    });
  });

  group('textes (9 langues, mêmes clés partout)', () {
    test('chaque langue a toutes les clés, variables conservées', () {
      for (final m in <Map<String, Map<String, String>>>[video655I18n, video655AppI18n]) {
        final keys = m['fr']!.keys.toSet();
        for (final l in const ['en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
          expect(m[l]!.keys.toSet(), keys, reason: l);
          for (final k in keys) {
            for (final v in RegExp(r'\{\w+\}').allMatches(m['fr']![k]!).map((x) => x.group(0))) {
              expect(m[l]![k], contains(v), reason: '$l $k');
            }
          }
        }
      }
    });
  });

  group('widgets', () {
    setUp(() async {
      await lotdSetUp(role: 'sitter');
      Video655Flags.reset();
    });
    tearDown(Video655Flags.reset);

    /// Appui suivi de vraies lectures de fichier (hors du temps simulé).
    Future<void> tapIo(WidgetTester t, String key) async {
      await t.tap(find.byKey(ValueKey(key)));
      for (int i = 0; i < 12; i++) {
        await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 40)));
        await t.pump(const Duration(milliseconds: 100));
      }
      await lotdSettle(t);
    }

    Future<void> pump(WidgetTester t, Widget w, {Locale locale = const Locale('fr', 'FR')}) async {
      await t.pumpWidget(lotdApp(Scaffold(body: SingleChildScrollView(child: Padding(padding: const EdgeInsets.all(16), child: w))), locale: locale));
      await lotdSettle(t);
    }

    testWidgets('codes d\'erreur → texte du site', (t) async {
      await pump(t, const SizedBox());
      expect(videoUploadErrorText655('VIDEO_REQUIRED'), fr('err_required'));
      expect(videoUploadErrorText655('VIDEO_FORMAT'), fr('err_format'));
      expect(videoUploadErrorText655('VIDEO_TOO_LARGE', maxMb: 60), startsWith(fr('err_big').replaceAll('{mb}', '60'))); // + conseil ZOE 06/12
      expect(videoUploadErrorText655('VIDEO_TOO_LONG', maxSec: 30), fr('err_long').replaceAll('{n}', '30'));
      expect(videoUploadErrorText655('VIDEO_RATE'), fr('err_rate'));
      expect(videoUploadErrorText655('USER_NOT_FOUND'), fr('err_user'));
      expect(videoUploadErrorText655('VIDEO_UPLOAD_FAILED'), fr('err_failed'));
      expect(videoUploadErrorText655('NET'), fr('err_net'));
      expect(videoUploadErrorText655('CANCELLED'), '');
      expect(videoReportText655('OK'), fr('vid_report_ok'));
      expect(videoReportText655('ALREADY'), fr('vid_report_already'));
      expect(videoReportText655('VIDEO_REPORT_SELF'), fr('vid_report_self'));
      expect(videoReportText655('VIDEO_NOT_FOUND'), fr('vid_report_gone'));
      expect(videoReportText655('VIDEO_DISABLED'), fr('vid_report_gone'));
      expect(videoReportText655('VIDEO_REPORT_INVALID'), fr('vid_report_err'));
      expect(videoLocalCheck655(bytes: 61 * 1024 * 1024), fr('err_local_big').replaceAll('{mb}', '61'));
      expect(videoLocalCheck655(bytes: 1000, durationSec: 40), fr('err_local_long').replaceAll('{n}', '40'));
      expect(videoLocalCheck655(bytes: 1000, durationSec: 31.5), '');
      expect(videoLocalCheck655(bytes: 1000), '');
    });

    testWidgets('vide : 3 questions, Choisir / Filmer ; choisir → aperçu → envoyer → en ligne', (t) async {
      lotdPhone(t);
      final events = <String>[];
      funnelSink654 = (n, p) => events.add(n);
      addTearDown(() => funnelSink654 = null);
      final svc = FakeVideo655(uploadResult: Video655Result('OK', video: vid(sec: 12)));
      final f = tmpFile('ok.mp4', 0, content: Uint8List.fromList(mvhd(12000)));
      await pump(t, MyVideo655Block(role: 'sitter', service: svc, picker: (_) async => f));
      expect(find.byKey(const ValueKey('video655_empty')), findsOneWidget);
      expect(find.text(fr('my_q1')), findsOneWidget);
      expect(find.text(fr('my_q3')), findsOneWidget);
      await tapIo(t, 'video655_pick');
      expect(find.byKey(const ValueKey('video655_send')), findsOneWidget);
      expect(find.textContaining(fr('my_preview')), findsOneWidget);
      await t.tap(find.byKey(const ValueKey('video655_send')));
      await lotdSettle(t);
      expect(svc.uploads, 1);
      expect(find.byKey(const ValueKey('video655_online')), findsOneWidget);
      expect(find.text(fr('my_online').replaceAll('{n}', '12')), findsOneWidget);
      expect(find.text(fr('my_sent')), findsOneWidget);
      expect(events, contains(kEvVideoAdded655));
    });

    testWidgets('667 : accueil + profil, une vidéo envoyée ou supprimée d’un côté se voit de l’autre', (t) async {
      lotdPhone(t);
      final svc = FakeVideo655(uploadResult: Video655Result('OK', video: vid(sec: 12)));
      final other = FakeVideo655();
      final f = tmpFile('deux.mp4', 0, content: Uint8List.fromList(mvhd(12000)));
      await pump(
        t,
        Column(children: <Widget>[
          MyVideo655Block(key: const ValueKey('A'), role: 'sitter', service: svc, picker: (_) async => f),
          MyVideo655Block(key: const ValueKey('B'), role: 'sitter', service: other),
        ]),
      );
      final inA = find.descendant(of: find.byKey(const ValueKey('A')), matching: find.byKey(const ValueKey('video655_online')));
      final inB = find.descendant(of: find.byKey(const ValueKey('B')), matching: find.byKey(const ValueKey('video655_online')));
      expect(inA, findsNothing);
      expect(inB, findsNothing);
      await t.runAsync(() async {
        await t.tap(find.descendant(of: find.byKey(const ValueKey('A')), matching: find.byKey(const ValueKey('video655_pick'))));
        await Future<void>.delayed(const Duration(milliseconds: 300));
      });
      await lotdSettle(t);
      other.mineVideo = vid(sec: 12); // le serveur a la vidéo : l'autre bloc la lira
      await t.tap(find.byKey(const ValueKey('video655_send')));
      await lotdSettle(t);
      expect(svc.uploads, 1);
      expect(inA, findsOneWidget);
      expect(inB, findsOneWidget, reason: 'le bloc du profil / de l’accueil se relit tout seul');
    });

    testWidgets('lot 8 : deux appuis dans la même image = un seul envoi ; écran détruit = envoi annulé', (t) async {
      lotdPhone(t);
      final gate = Completer<void>();
      final svc = FakeVideo655(uploadResult: Video655Result('OK', video: vid(sec: 12)))..hold = gate.future;
      final f = tmpFile('double.mp4', 0, content: Uint8List.fromList(mvhd(12000)));
      await pump(t, MyVideo655Block(role: 'sitter', service: svc, picker: (_) async => f));
      await tapIo(t, 'video655_pick');
      final send = find.byKey(const ValueKey('video655_send'));
      final Primary661 b = t.widget<Primary661>(send);
      b.onTap!();
      b.onTap!(); // même image : le 2e appui ne repart pas
      await t.pump();
      expect(svc.uploads, 1);
      await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox())));
      expect(svc.lastCancel?.cancelled, isTrue);
      gate.complete();
      await t.pump();
    });

    testWidgets('vidéo > 40 Mo envoyée : « Ta vidéo se prépare… », pas une erreur', (t) async {
      lotdPhone(t);
      final svc = FakeVideo655(uploadResult: Video655Result('OK', video: vid(sec: 28)));
      final f = tmpFile('gros.mp4', 45 * 1024 * 1024);
      await pump(t, MyVideo655Block(role: 'walker', service: svc, picker: (_) async => f));
      await tapIo(t, 'video655_pick');
      await t.tap(find.byKey(const ValueKey('video655_send')));
      await lotdSettle(t);
      expect(find.text(fr('my_preparing')), findsOneWidget);
      expect(find.byKey(const ValueKey('video655_error')), findsNothing);
    });

    for (final c in <List<Object>>[
      <Object>['VIDEO_TOO_LONG', 'err_long', 422],
      <Object>['VIDEO_RATE', 'err_rate', 429],
      <Object>['VIDEO_FORMAT', 'err_format', 415],
      <Object>['VIDEO_TOO_LARGE', 'err_big', 413],
      <Object>['VIDEO_UPLOAD_FAILED', 'err_failed', 503],
      <Object>['USER_NOT_FOUND', 'err_user', 404],
      <Object>['VIDEO_REQUIRED', 'err_required', 400],
    ]) {
      testWidgets('envoi refusé ${c[0]} → message', (t) async {
        lotdPhone(t);
        final svc = FakeVideo655(uploadResult: Video655Result(c[0] as String, status: c[2] as int, maxMb: 60, maxSec: 30));
        final f = tmpFile('x${c[0]}.mp4', 0, content: Uint8List.fromList(mvhd(10000)));
        await pump(t, MyVideo655Block(role: 'sitter', service: svc, picker: (_) async => f));
        await tapIo(t, 'video655_pick');
        await t.tap(find.byKey(const ValueKey('video655_send')));
        await lotdSettle(t);
        final String want = fr(c[1] as String).replaceAll('{mb}', '60').replaceAll('{n}', '30');
        // ZOE 06/12 — « trop lourde » dit aussi QUOI faire (qualité standard, plus court).
        expect(find.textContaining(want), findsOneWidget);
      });
    }

    testWidgets('trop longue AVANT l\'envoi (contrôle local) : rien n\'est envoyé', (t) async {
      lotdPhone(t);
      final svc = FakeVideo655();
      final f = tmpFile('long.mp4', 0, content: Uint8List.fromList(mvhd(41000)));
      await pump(t, MyVideo655Block(role: 'sitter', service: svc, picker: (_) async => f));
      await tapIo(t, 'video655_pick');
      expect(find.text(fr('err_local_long').replaceAll('{n}', '41')), findsOneWidget);
      expect(svc.uploads, 0);
    });

    testWidgets('envoi en cours : pourcentage + Annuler l\'envoi', (t) async {
      lotdPhone(t);
      final svc = FakeVideo655();
      final gate = Completer0();
      svc.hold = gate.future;
      final f = tmpFile('c.mp4', 0, content: Uint8List.fromList(mvhd(10000)));
      await pump(t, MyVideo655Block(role: 'sitter', service: svc, picker: (_) async => f));
      await tapIo(t, 'video655_pick');
      await t.tap(find.byKey(const ValueKey('video655_send')));
      await t.pump();
      await t.pump();
      expect(find.text(fr('my_sending').replaceAll('{pct}', '42')), findsOneWidget);
      await t.tap(find.byKey(const ValueKey('video655_cancel')));
      gate.complete();
      await lotdSettle(t);
      expect(svc.lastCancel!.cancelled, isTrue);
      expect(find.byKey(const ValueKey('video655_send')), findsOneWidget); // retour à l'aperçu
    });

    testWidgets('masquée par l\'équipe : message + raison + « en envoyer une nouvelle »', (t) async {
      lotdPhone(t);
      await pump(t, MyVideo655Block(role: 'sitter', service: FakeVideo655(mineVideo: vid(status: 'hidden', reason: 'Musique protégée'))));
      expect(find.byKey(const ValueKey('video655_hidden')), findsOneWidget);
      expect(find.text(fr('my_hidden')), findsOneWidget);
      expect(find.text(fr('my_hidden_reason').replaceAll('{reason}', 'Musique protégée')), findsOneWidget);
      expect(find.text(fr('my_hidden_next')), findsOneWidget);
      expect(find.byKey(const ValueKey('video655_online')), findsNothing);
    });

    testWidgets('supprimer : confirmation, puis « Ta vidéo est supprimée. »', (t) async {
      lotdPhone(t);
      final events = <String>[];
      funnelSink654 = (n, p) => events.add(n);
      addTearDown(() => funnelSink654 = null);
      final svc = FakeVideo655(mineVideo: vid());
      await pump(t, MyVideo655Block(role: 'sitter', service: svc));
      await t.ensureVisible(find.byKey(const ValueKey('video655_delete')));
      await t.tap(find.byKey(const ValueKey('video655_delete')));
      await lotdSettle(t);
      await t.tap(find.byKey(const ValueKey('video655_delete_yes')));
      await lotdSettle(t);
      expect(svc.deletes, 1);
      expect(find.text(fr('my_deleted')), findsOneWidget);
      expect(find.byKey(const ValueKey('video655_empty')), findsOneWidget);
      expect(events, contains(kEvVideoDeleted655));
    });

    testWidgets('fonction coupée (VIDEO_DISABLED) : le bloc disparaît', (t) async {
      lotdPhone(t);
      final svc = FakeVideo655(mineVideo: vid(), deleteResult: const Video655Result('VIDEO_DISABLED', status: 404));
      await pump(t, MyVideo655Block(role: 'sitter', service: svc));
      await t.ensureVisible(find.byKey(const ValueKey('video655_delete')));
      await t.tap(find.byKey(const ValueKey('video655_delete')));
      await lotdSettle(t);
      await t.tap(find.byKey(const ValueKey('video655_delete_yes')));
      await lotdSettle(t);
      expect(find.byKey(const ValueKey('video655_block')), findsNothing);
      expect(find.byKey(const ValueKey('video655_off')), findsOneWidget);
    });

    testWidgets('fonction coupée au serveur, sans vidéo : bloc absent dès l\'ouverture', (t) async {
      lotdPhone(t);
      await pump(t, MyVideo655Block(role: 'walker', service: FakeVideo655()..off = true));
      expect(find.byKey(const ValueKey('video655_block')), findsNothing);
      expect(find.byKey(const ValueKey('video655_off')), findsOneWidget);
    });

    testWidgets('interrupteur de l\'app éteint : ni bloc, ni badge, ni lecteur', (t) async {
      Video655Flags.on = false;
      await pump(t, Column(children: <Widget>[
        MyVideo655Block(role: 'sitter', service: FakeVideo655(mineVideo: vid())),
        ProfileVideo655(video: vid(), name: 'Nora', role: 'sitter', providerId: 'p1'),
      ]));
      expect(find.byKey(const ValueKey('video655_block')), findsNothing);
      expect(find.byKey(const ValueKey('video655_profile')), findsNothing);
    });

    testWidgets('caméra indisponible : message clair, pas de plantage', (t) async {
      lotdPhone(t);
      await pump(t, MyVideo655Block(role: 'sitter', service: FakeVideo655(), picker: (s) async {
        if (s == ImageSource.camera) throw Exception('no camera');
        return null;
      }));
      await t.tap(find.byKey(const ValueKey('video655_film')));
      await lotdSettle(t);
      expect(find.text(fr('vid655_app_camera_off')), findsOneWidget);
    });

    testWidgets('propriétaire : badge « Présentation vidéo · 0:24 », profil, signaler', (t) async {
      lotdPhone(t);
      final svc = FakeVideo655(reportResult: const Video655Result('ALREADY'));
      await pump(t, Column(children: <Widget>[
        VideoBadge655(video: vid()),
        ProfileVideo655(video: vid(), name: 'Nora', role: 'sitter', providerId: 'p1'),
        VideoReportLink655(role: 'walker', providerId: 'p2', service: svc),
      ]));
      expect(find.text('${fr('vid_badge')} · 0:24'), findsOneWidget);
      // 655 lot 5 — profil : VIGNETTE (cadre ≤ 250 pt), plus de lecteur plein écran.
      final thumb = find.byKey(const ValueKey('video655_profile_thumb'));
      expect(thumb, findsOneWidget);
      expect(t.getSize(thumb).height, lessThanOrEqualTo(250));
      expect(t.getSize(thumb).width, lessThanOrEqualTo(260));
      expect(find.byType(Video655Player), findsNothing);
      expect(find.byKey(const ValueKey('video655_thumb_duration')), findsOneWidget);
      // dernier lien = celui du service simulé
      await t.tap(find.byKey(const ValueKey('video655_report')).last);
      await lotdSettle(t);
      await t.enterText(find.byKey(const ValueKey('video655_report_reason')), 'Pas une présentation');
      await t.tap(find.byKey(const ValueKey('video655_report_send')));
      await lotdSettle(t);
      expect(svc.lastReport, <String, String>{'role': 'walker', 'userId': 'p2', 'reason': 'Pas une présentation'});
      expect(find.text(fr('vid_report_already')), findsOneWidget);
    });

    testWidgets('lot 5 — sa propre vidéo : vignette, feuille SANS « Signaler »', (t) async {
      lotdPhone(t);
      // profil actif de la personne connectée = « moi »
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'id': 'moi655', 'name': 'Moi'});
      await pump(t, Builder(builder: (ctx) => Column(children: <Widget>[
        ProfileVideo655(video: vid(), name: 'Moi', role: 'sitter', providerId: 'moi655'),
        TextButton(
          key: const ValueKey('open_sheet'),
          onPressed: () => showVideoSheet655(ctx, video: vid(), name: 'Moi', role: 'sitter', providerId: 'moi655'),
          child: const Text('x'),
        ),
      ])));
      expect(find.byKey(const ValueKey('video655_profile_thumb')), findsOneWidget);
      expect(find.byKey(const ValueKey('video655_report')), findsNothing);
      await t.tap(find.byKey(const ValueKey('open_sheet')));
      await lotdSettle(t);
      expect(find.byKey(const ValueKey('video655_sheet_player')), findsOneWidget);
      expect(find.byKey(const ValueKey('video655_report')), findsNothing);
    });

    testWidgets('lot 5 — fonction coupée : aucun trou laissé par le bloc (espace porté par le bloc)', (t) async {
      lotdPhone(t);
      await pump(t, Column(children: <Widget>[
        MyVideo655Block(role: 'sitter', service: FakeVideo655()..off = true, bottomGap: 12),
      ]));
      expect(find.byKey(const ValueKey('video655_off')), findsOneWidget);
      expect(t.getSize(find.byType(MyVideo655Block)).height, 0);
    });

    testWidgets('vidéo masquée ou absente : rien côté propriétaire', (t) async {
      await pump(t, Column(children: <Widget>[
        ProfileVideo655(video: null, name: 'A', role: 'sitter', providerId: 'p'),
        ProfileVideo655(video: vid(status: 'hidden'), name: 'B', role: 'sitter', providerId: 'p'),
        VideoAvatarPlay655(video: null, name: 'A', onPlay: () {}, child: const SizedBox(width: 40, height: 40)),
      ]));
      expect(find.byKey(const ValueKey('video655_profile')), findsNothing);
      expect(find.byKey(const ValueKey('video655_avatar_play')), findsNothing);
    });

    testWidgets('9 langues × 320 px × texte 1,5 : aucune clé brute, aucun débordement', (t) async {
      for (final l in const ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'ko', 'ja']) {
        for (final v in <PresentationVideo655?>[null, vid(), vid(status: 'hidden', reason: 'R')]) {
          lotdPhone(t, width: 320, height: 1400);
          await t.pumpWidget(lotdApp(
            MediaQuery(
              data: const MediaQueryData(size: Size(320, 1400), textScaler: TextScaler.linear(1.5)),
              child: Scaffold(body: SingleChildScrollView(child: MyVideo655Block(key: ValueKey('$l$v'), role: 'walker', service: FakeVideo655(mineVideo: v)))),
            ),
            locale: Locale(l),
          ));
          await lotdSettle(t);
          expect(t.takeException(), isNull, reason: '$l $v');
          final raw = find.byWidgetPredicate((w) => w is Text && (w.data ?? '').startsWith('vid655_'));
          expect(raw, findsNothing, reason: l);
        }
      }
    });
  });
}

/// Petit verrou pour retenir un envoi « en cours ».
class Completer0 {
  final _c = <void Function()>[];
  bool _done = false;
  late final Future<void> future = Future<void>(() async {
    while (!_done) {
      await Future<void>.delayed(const Duration(milliseconds: 50));
    }
  });
  void complete() {
    _done = true;
    for (final f in _c) {
      f();
    }
  }
}
