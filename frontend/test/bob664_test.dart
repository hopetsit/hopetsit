// 664 (BOB, essai de Daniel du 13/12/2026) — zone de recherche, sons, bannière à patte, traits blancs, retrait.
import 'dart:async';
import 'dart:ui' as ui;

import 'package:audioplayers/audioplayers.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/home_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/localization/v565/bob664_i18n.dart';
import 'package:hopetsit/models/sitter_model.dart';
import 'package:hopetsit/models/walker_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/repositories/walker_repository.dart';
import 'package:hopetsit/services/app_update_service.dart';
import 'package:hopetsit/services/foreground_alert664.dart';
import 'package:hopetsit/services/notif_diag664.dart';
import 'package:hopetsit/services/notif_sound664.dart';
import 'package:hopetsit/services/search_zone664.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/storage_keys.dart';
import 'package:hopetsit/views/wallet/wallet_screen.dart' show parseAmount664;
import 'package:hopetsit/widgets/paw_banner664.dart';
import 'package:hopetsit/widgets/paw_glyph664.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';

const alhama = (lat: 37.7322, lng: -1.3472);
const paris = (lat: 48.8566, lng: 2.3522);

SitterModel _sitter(String name) => SitterModel.fromJson(<String, dynamic>{'id': name, 'name': name});

class _Owners extends OwnerRepository {
  _Owners() : super(ApiClient());
  final calls = <({double lat, double lng, int radius})>[];
  final waits = <Completer<List<SitterModel>>>[];
  int worldCalls = 0;

  @override
  Future<List<SitterModel>> getNearbySitters({required double lat, required double lng, int? radiusInMeters}) {
    calls.add((lat: lat, lng: lng, radius: radiusInMeters ?? 0));
    final c = Completer<List<SitterModel>>();
    waits.add(c);
    return c.future;
  }

  @override
  Future<List<SitterModel>> getSitters() async {
    worldCalls++;
    return <SitterModel>[_sitter('Parisien')];
  }
}

class _Walkers extends WalkerRepository {
  _Walkers() : super(ApiClient());
  @override
  Future<List<WalkerModel>> getNearbyWalkers({required double lat, required double lng, int? radiusInMeters}) async =>
      <WalkerModel>[];
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/path_provider'), (_) async => '.');
    await GetStorage.init();
  });
  setUp(() async {
    Get.testMode = true;
    await GetStorage().erase();
    ForegroundAlert664.resetForTests();
    SocketService.visibleConversationId = '';
  });
  tearDown(() {
    PawBanner664.dismiss();
    NotifSound664.debugPlay = null;
    NotifSound664.debugVibrate = null;
    Get.reset();
  });

  group('zone', () {
    Future<(HomeController, _Owners)> open() async {
      final o = _Owners();
      final c = HomeController(ownerRepository: o, walkerRepository: _Walkers());
      addTearDown(c.dispose);
      return (c, o);
    }

    test('ordre : ville choisie, téléphone, dernière ville, profil ; (0,0) jamais utilisé', () {
      const z = Zone664(lat: 1, lng: 1, label: 'choisie');
      const p = Zone664(lat: 2, lng: 2, source: ZoneSource664.phone);
      const l = Zone664(lat: 3, lng: 3, source: ZoneSource664.lastPicked);
      const h = Zone664(lat: 4, lng: 4, source: ZoneSource664.profile);
      expect(pickZone664(picked: z, phone: p, lastPicked: l, profile: h), z);
      expect(pickZone664(phone: p, lastPicked: l, profile: h), p);
      expect(pickZone664(lastPicked: l, profile: h), l);
      expect(pickZone664(profile: h), h);
      expect(pickZone664(phone: const Zone664(lat: 0, lng: 0), profile: h), h);
      expect(pickZone664(), isNull);
    });

    test('la dernière ville est rangée par compte ET par rôle', () async {
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'id': 'a'});
      SearchZone664.write('owner', label: 'Alhama de Murcia', lat: alhama.lat, lng: alhama.lng);
      expect(SearchZone664.read('owner')?.label, 'Alhama de Murcia');
      expect(SearchZone664.read('walker'), isNull);
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'id': 'b'});
      expect(SearchZone664.read('owner'), isNull, reason: 'un autre compte ne reprend pas la ville du précédent');
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'id': 'a'});
      SearchZone664.clear('owner');
      expect(SearchZone664.read('owner'), isNull);
    });

    test('recharger (après publication, reconnexion, « Réessayer ») ne demande JAMAIS la liste du monde entier', () async {
      final (c, o) = await open();
      c.setSearchCity('Alhama de Murcia', alhama.lat, alhama.lng);
      await pumpEventQueue();
      o.waits.last.complete(<SitterModel>[_sitter('Jesús')]);
      await pumpEventQueue();
      unawaited(c.reloadNearby664());
      await pumpEventQueue();
      o.waits.last.complete(<SitterModel>[_sitter('Jesús')]);
      await pumpEventQueue();
      expect(o.worldCalls, 0);
      expect(o.calls.every((x) => x.lat == alhama.lat && x.lng == alhama.lng), isTrue);
      expect(c.sitters.map((s) => s.name), <String>['Jesús']);
      expect(c.zoneLabel.value, 'Alhama de Murcia');
    });

    test('Paris puis Alhama : la réponse de Paris, arrivée en retard, est ignorée', () async {
      final (c, o) = await open();
      c.setSearchCity('Paris', paris.lat, paris.lng);
      await pumpEventQueue();
      c.setSearchCity('Alhama de Murcia', alhama.lat, alhama.lng);
      await pumpEventQueue();
      expect(o.waits.length, 2);
      o.waits[1].complete(<SitterModel>[_sitter('Jesús')]);
      await pumpEventQueue();
      o.waits[0].complete(<SitterModel>[_sitter('Parisien')]); // en retard
      await pumpEventQueue();
      expect(c.sitters.map((s) => s.name), <String>['Jesús']);
      expect(c.zoneLabel.value, 'Alhama de Murcia');
      expect(c.isLoadingSitters.value, isFalse);
    });

    test('une panne n\'est pas « aucun profil » : message d\'erreur, et propre à sa liste', () async {
      final (c, o) = await open();
      c.setSearchCity('Alhama de Murcia', alhama.lat, alhama.lng);
      await pumpEventQueue();
      o.waits.last.completeError(Exception('panne'));
      await pumpEventQueue();
      expect(c.sittersError.value, isNotEmpty);
      expect(c.walkersError.value, isEmpty);
    });

    test('zoom de la carte : plus le rayon est grand, plus on voit large', () {
      expect(zoomForRadius664(10), greaterThan(zoomForRadius664(50)));
      expect(zoomForRadius664(50), greaterThan(zoomForRadius664(500)));
      expect(zoomForRadius664(double.nan), zoomForRadius664(50));
    });
  });

  group('sons', () {
    test('chaque choix a son fichier ; vibreur et silencieux n\'en ont pas', () {
      expect(<String>['frog', 'bark', 'meow', 'tweet'].map(soundAsset664).toSet().length, 4);
      expect(soundAsset664('default'), 'sounds/chime.m4a');
      expect(soundAsset664('vibrate'), isNull);
      expect(soundAsset664('silent'), isNull);
    });

    test('les fichiers existent vraiment dans l\'app', () async {
      for (final s in <String>['frog', 'bark', 'meow', 'tweet', 'default']) {
        final d = await rootBundle.load('assets/${soundAsset664(s)}');
        expect(d.lengthInBytes, greaterThan(2000), reason: s);
      }
    });

    test('« Écouter » s\'entend même en silencieux ; un événement respecte le téléphone', () async {
      final played = <(String, AudioContext)>[];
      var vib = 0;
      NotifSound664.debugPlay = (a, c) async => played.add((a, c));
      NotifSound664.debugVibrate = () => vib++;
      expect(await NotifSound664.preview('bark'), isTrue);
      expect(played.single.$1, 'sounds/bark.m4a');
      expect(played.single.$2.iOS.category, AVAudioSessionCategory.playback);
      expect(played.single.$2.android.usageType, AndroidUsageType.media);
      await NotifSound664.playForEvent('meow');
      expect(played.last.$1, 'sounds/meow.m4a');
      expect(played.last.$2.iOS.category, AVAudioSessionCategory.ambient);
      expect(played.last.$2.android.usageType, AndroidUsageType.notification);
      final n = played.length;
      final v = vib;
      await NotifSound664.playForEvent('silent');
      expect(played.length, n);
      expect(vib, v);
      await NotifSound664.playForEvent('vibrate');
      expect(played.length, n);
      expect(vib, v + 1);
    });

    test('un fichier illisible est dit (faux), jamais avalé', () async {
      NotifSound664.debugPlay = (_, __) async => throw Exception('format');
      expect(await NotifSound664.preview('frog'), isFalse);
    });

    test('le son retenu suit le compte : pas celui de la personne d\'avant', () async {
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'email': 'a@x.test'});
      NotifSound664.learnFromServer('bark');
      expect(NotifSound664.current(), 'bark');
      await GetStorage().write(StorageKeys.userProfile, <String, dynamic>{'email': 'b@x.test'});
      expect(NotifSound664.current(), 'default');
    });
  });

  group('bannière à patte', () {
    Map<String, dynamic> push(String id, {String type = 'application_new', String? conv}) => <String, dynamic>{
          'notificationId': id,
          'type': type,
          'recipientRole': 'owner',
          if (conv != null) 'conversationId': conv,
        };
    Future<List<String>> app(WidgetTester t) async {
      final sounds = <String>[];
      NotifSound664.debugPlay = (a, _) async => sounds.add(a);
      NotifSound664.debugVibrate = () {};
      await t.pumpWidget(const GetMaterialApp(home: Scaffold(body: Text('accueil'))));
      return sounds;
    }

    testWidgets('patte + titre + une ligne, un seul son ; le même événement par la prise temps réel : rien de plus',
        (t) async {
      final sounds = await app(t);
      final r = ForegroundAlert664.show(
          payload: push('n1'), title: 'Nouveau candidat', body: 'Une personne a répondu\nà ta demande', sound: 'bark');
      await t.pump();
      await t.pump(const Duration(milliseconds: 300));
      expect(r, AlertOutcome664.shown);
      expect(find.byKey(const ValueKey<String>('paw_banner664')), findsOneWidget);
      expect(find.text('Nouveau candidat'), findsOneWidget);
      expect(find.text('Une personne a répondu · à ta demande'), findsOneWidget);
      expect(sounds, <String>['sounds/bark.m4a']);
      // forme de la prise temps réel : l'id s'appelle « id », les détails sont dans « data »
      expect(
          ForegroundAlert664.show(
              payload: <String, dynamic>{'id': 'n1', 'type': 'application_new', 'data': <String, dynamic>{'postId': 'p'}},
              title: 'Nouveau candidat',
              body: 'x',
              sound: 'bark'),
          AlertOutcome664.duplicate);
      expect(sounds.length, 1);
      await t.pump(const Duration(seconds: 6));
      await t.pump(const Duration(milliseconds: 300));
      expect(find.byKey(const ValueKey<String>('paw_banner664')), findsNothing, reason: 'se ferme seule');
    });

    testWidgets('app qu\'on vient de quitter : rien dans l\'app, c\'est au système d\'afficher et de sonner', (t) async {
      for (final s in <AppLifecycleState>[AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused]) {
        expect(ForegroundAlert664.onScreen(s), isFalse);
      }
      expect(ForegroundAlert664.onScreen(AppLifecycleState.resumed), isTrue);
      expect(ForegroundAlert664.onScreen(null), isTrue);
      ForegroundAlert664.resetForTests();
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      addTearDown(() => t.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed));
      const p = <String, dynamic>{'notificationId': 'quitte-1', 'type': 'price_offer_accepted', 'sound': 'bark'};
      expect(ForegroundAlert664.show(payload: p, title: 'Ton prix est accepté', body: 'Paul'), AlertOutcome664.hidden);
      // Pas marqué « déjà vu » : de retour dans l'app, rien n'est perdu.
      expect(ForegroundAlert664.show(payload: p, title: 'Ton prix est accepté', body: 'Paul'), AlertOutcome664.hidden);
    });

    testWidgets('deux événements de suite : une seule bannière, la dernière', (t) async {
      await app(t);
      ForegroundAlert664.show(payload: push('n1'), title: 'Un', body: 'a');
      ForegroundAlert664.show(payload: push('n2'), title: 'Deux', body: 'b');
      await t.pump();
      await t.pump(const Duration(milliseconds: 300));
      expect(find.byKey(const ValueKey<String>('paw_banner664')), findsOneWidget);
      expect(find.text('Deux'), findsOneWidget);
      PawBanner664.dismiss();
      await t.pump(const Duration(seconds: 6));
    });

    testWidgets('conversation déjà ouverte et demande d\'ami reçue : ni bannière ni son', (t) async {
      final sounds = await app(t);
      SocketService.visibleConversationId = 'c1';
      expect(ForegroundAlert664.show(payload: push('m1', type: 'NEW_MESSAGE', conv: 'c1'), title: 'Kate', body: 'Hi'),
          AlertOutcome664.muted);
      expect(ForegroundAlert664.show(payload: push('f1', type: 'friend_request_received'), title: 'Ami', body: ''),
          AlertOutcome664.muted);
      expect(sounds, isEmpty);
    });

    testWidgets('petit écran, texte agrandi ×2, clair et sombre : aucun débordement', (t) async {
      t.view.physicalSize = const Size(320, 568);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.reset);
      NotifSound664.debugPlay = (_, __) async {};
      NotifSound664.debugVibrate = () {};
      for (final mode in ThemeMode.values) {
        await t.pumpWidget(GetMaterialApp(
          theme: ThemeData.light(),
          darkTheme: ThemeData.dark(),
          themeMode: mode,
          builder: (c, w) => MediaQuery(
              data: MediaQuery.of(c).copyWith(textScaler: const TextScaler.linear(2)), child: w!),
          home: const Scaffold(body: SizedBox()),
        ));
        ForegroundAlert664.show(
            payload: push('long-$mode'),
            title: 'Ein neuer Bewerber möchte deinen Hund ausführen',
            body: 'Für deinen Spaziergang am Montag, 14. Dezember, 10:30–11:30 Uhr in Alhama de Murcia');
        await t.pump();
        await t.pump(const Duration(milliseconds: 300));
        expect(t.takeException(), isNull);
        PawBanner664.dismiss();
        await t.pump(const Duration(seconds: 6));
      }
    });
  });

  test('temps réel : deux demandes de connexion rapprochées = UNE seule prise, celle du nouveau profil', () async {
    final SocketService s = SocketService();
    Object? first, afterTwice, afterSwitch;
    int twice = 0, switched = 0;
    Object? token;
    // Le banc de Flutter refuse tout réseau : l'échec de la prise elle-même n'est pas le sujet ici.
    await runZonedGuarded(() async {
      await s.connect(tokenOverride: 'jeton-promeneur');
      first = s.socket;
      await s.connect(); // un autre écran, 0,1 s après, avec le jeton relu du stockage
      await s.connect();
      twice = s.createdForTests;
      afterTwice = s.socket;
      await s.reconnectWithToken('jeton-gardien');
      switched = s.createdForTests;
      afterSwitch = s.socket;
      token = (s.socket!.auth as Map)['token'];
      s.disconnect();
      await Future<void>.delayed(const Duration(milliseconds: 50));
    }, (_, __) {});
    expect(twice, 1, reason: 'avant : une 2e prise remplaçait la bonne');
    expect(first, isNotNull);
    expect(identical(afterTwice, first), isTrue);
    expect(switched, 2);
    expect(identical(afterSwitch, first), isFalse, reason: 'avant : la bibliothèque rendait l\'ancienne prise');
    expect(token, 'jeton-gardien', reason: 'se présente avec le jeton du nouveau profil');
    expect(s.socket, isNull);
    final DateTime t0 = DateTime(2026, 12, 13, 21);
    expect(SocketService.reuseExisting664(t0, t0.add(const Duration(seconds: 2))), isTrue);
    expect(SocketService.reuseExisting664(t0, t0.add(const Duration(seconds: 30))), isFalse);
    expect(SocketService.reuseExisting664(null, t0), isFalse);
  });

  test('réglages iPhone → ce qui bloque, dit en clair', () {
    List<NotifIssue664> read({
      AuthorizationStatus status = AuthorizationStatus.authorized,
      AppleNotificationSetting alert = AppleNotificationSetting.enabled,
      AppleNotificationSetting sound = AppleNotificationSetting.enabled,
      AppleNotificationSetting urgent = AppleNotificationSetting.enabled,
    }) =>
        iosIssues664(status: status, alert: alert, sound: sound, lockScreen: AppleNotificationSetting.enabled, timeSensitive: urgent);
    expect(read(), isEmpty);
    expect(read(alert: AppleNotificationSetting.disabled), <NotifIssue664>[NotifIssue664.bannersOff]);
    expect(read(sound: AppleNotificationSetting.disabled), <NotifIssue664>[NotifIssue664.soundOff]);
    expect(read(urgent: AppleNotificationSetting.disabled), <NotifIssue664>[NotifIssue664.focusBlocks]);
    expect(read(urgent: AppleNotificationSetting.notSupported), isEmpty);
    expect(read(status: AuthorizationStatus.denied, alert: AppleNotificationSetting.disabled), <NotifIssue664>[NotifIssue664.denied]);
  });

  test('montant du retrait : toutes les façons de l\'écrire', () {
    expect(parseAmount664('9,60'), 9.60);
    expect(parseAmount664('9.60 €'), 9.60);
    expect(parseAmount664('1 234,50'), 1234.50);
    expect(parseAmount664('1.234,50'), 1234.50);
    expect(parseAmount664('1,234.50'), 1234.50);
    expect(parseAmount664('1.234'), 1234);
    expect(parseAmount664('0,500'), 0.5);
    expect(parseAmount664('25'), 25);
    expect(parseAmount664(''), isNull);
    expect(parseAmount664('€'), isNull);
    expect(parseAmount664('-5'), isNull);
  });

  test('mise à jour : reproposée 3 jours après « Plus tard »', () {
    final now = DateTime(2026, 12, 20, 12);
    expect(updateReminderDue664(null, now), isTrue);
    expect(updateReminderDue664(true, now), isTrue); // choix d'une app ≤ 663, sans date
    expect(updateReminderDue664(now.subtract(const Duration(days: 1)).millisecondsSinceEpoch, now), isFalse);
    expect(updateReminderDue664(now.subtract(const Duration(days: 3)).millisecondsSinceEpoch, now), isTrue);
  });

  test('traits blancs : aucun point du fond n\'est plus clair que le fond, 3 profils, clair et sombre, tous les motifs', () async {
    for (final role in const <Color>[Color(0xFFE53715), Color(0xFF2B6AFD), Color(0xFF078A3C)]) {
      for (final dark in <bool>[false, true]) {
        final base = dark ? Color.lerp(const Color(0xFF210702), role, 0.18)! : Color.lerp(role, Colors.white, 0.885)!;
        final ink = dark ? Color.lerp(role, Colors.white, 0.35)! : role;
        final rec = ui.PictureRecorder();
        PawPatternPainter(color: ink, opacity: dark ? 0.10 : 0.09, motifs: PawMotif.values.toSet(), base: base)
            .paint(Canvas(rec), const Size(400, 800));
        final img = await rec.endRecording().toImage(400, 800);
        final px = (await img.toByteData(format: ui.ImageByteFormat.rawRgba))!;
        // Une seule teinte pleine : chaque pixel est le fond, le motif, ou le bord lissé ENTRE les deux.
        final full = Color.alphaBlend(ink.withValues(alpha: dark ? 0.10 : 0.09), base);
        int lo(double a, double b) => ((a < b ? a : b) * 255).floor() - 2;
        int hi(double a, double b) => ((a > b ? a : b) * 255).ceil() + 2;
        var outside = 0;
        for (var i = 0; i < px.lengthInBytes; i += 4) {
          final ok = px.getUint8(i) >= lo(base.r, full.r) && px.getUint8(i) <= hi(base.r, full.r) &&
              px.getUint8(i + 1) >= lo(base.g, full.g) && px.getUint8(i + 1) <= hi(base.g, full.g) &&
              px.getUint8(i + 2) >= lo(base.b, full.b) && px.getUint8(i + 2) <= hi(base.b, full.b);
          if (!ok) outside++;
        }
        // Deux motifs voisins peuvent se frôler (quelques points) ; un trait clair, lui, en fait des centaines.
        expect(outside, lessThan(40), reason: '$role sombre=$dark');
        if (!dark) {
          var lighter = 0;
          for (var i = 0; i < px.lengthInBytes; i += 4) {
            if (px.getUint8(i + 1) > (base.g * 255).round() + 2) lighter++;
          }
          expect(lighter, 0, reason: 'trait plus clair que le fond : $role');
        }
      }
    }
  });

  test('textes 664 : 9 langues, mêmes clés, variables intactes', () {
    expect(bob664I18n.keys.toSet(), <String>{'fr', 'en', 'es', 'de', 'it', 'pt', 'ko', 'ja', 'pl'});
    final keys = bob664I18n['fr']!.keys.toSet();
    bob664I18n.forEach((l, m) {
      expect(m.keys.toSet(), keys, reason: l);
      m.forEach((k, v) => expect(v.trim(), isNotEmpty, reason: '$l $k'));
      expect(m['zone664_none_body'], allOf(contains('{zone}'), contains('{km}')), reason: l);
    });
  });
}
