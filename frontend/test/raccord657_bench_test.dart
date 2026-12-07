// 657 (raccord 7) — point d'entrée de banc des sélecteurs de PHOTO DE PROFIL
// (3 rôles, inscription) et des PHOTOS D'UNE DEMANDE : hors release, une
// image déposée par le pilote (`dev_remote607`, opération `image657`) est
// rendue à la place du sélecteur du système, une seule fois ; sans image de
// banc, le sélecteur d'origine est appelé tel quel. En version publiée, tout
// ce qui touche à la file est derrière `kReleaseMode` (vérifié ici par
// lecture du source : aucun binaire release n'est compilé par ce test).
import 'dart:io';

import 'package:flutter/foundation.dart' show kReleaseMode;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get/get.dart';
import 'package:image_picker/image_picker.dart';

import 'package:hopetsit/controllers/publish_reservation_request_controller.dart';
import 'package:hopetsit/utils/pick_image657.dart';
import 'package:hopetsit/utils/publish_draft600.dart';

import 'lotd_harness.dart';

class _FakePicker extends ImagePicker {
  int singleCalls = 0;
  int multiCalls = 0;
  List<XFile> multiResult = <XFile>[];

  @override
  Future<XFile?> pickImage({
    required ImageSource source,
    double? maxWidth,
    double? maxHeight,
    int? imageQuality,
    CameraDevice preferredCameraDevice = CameraDevice.rear,
    bool requestFullMetadata = true,
  }) async {
    singleCalls++;
    return null;
  }

  @override
  Future<List<XFile>> pickMultiImage({
    double? maxWidth,
    double? maxHeight,
    int? imageQuality,
    int? limit,
    bool requestFullMetadata = true,
  }) async {
    multiCalls++;
    return multiResult;
  }
}

String _src(String path) => File(path).readAsStringSync();

/// Corps (entre accolades appariées) de la déclaration qui commence à
/// [signature] dans [src]. Une signature finie par « ( » : la liste des
/// paramètres (accolades des paramètres nommés comprises) est sautée.
String _bodyOf(String src, String signature) {
  final int at = src.indexOf(signature);
  expect(at, isNonNegative, reason: 'introuvable : $signature');
  int from = at + signature.length;
  if (signature.endsWith('(')) {
    int parens = 1;
    while (parens > 0) {
      if (src[from] == '(') parens++;
      if (src[from] == ')') parens--;
      from++;
    }
  }
  final int open = src.indexOf('{', from);
  int depth = 0;
  for (int i = open; i < src.length; i++) {
    if (src[i] == '{') depth++;
    if (src[i] == '}') {
      depth--;
      if (depth == 0) return src.substring(open + 1, i);
    }
  }
  fail('accolades non appariées : $signature');
}

void main() {
  late Directory tmp;
  File img(String name) => File('${tmp.path}/$name')..writeAsBytesSync(<int>[1, 2, 3]);

  setUp(() {
    tmp = Directory.systemTemp.createTempSync('bench657');
    BenchImages657.clear();
  });
  tearDown(() {
    BenchImages657.clear();
    try {
      tmp.deleteSync(recursive: true);
    } catch (_) {/* déjà parti */}
  });

  group('une photo (profil des 3 rôles, inscription)', () {
    test('image de banc rendue à la place du sélecteur, UNE seule fois', () async {
      expect(kReleaseMode, isFalse, reason: 'les tests tournent hors release');
      final File a = img('profil.jpg');
      int real = 0;
      Future<XFile?> pick() async {
        real++;
        return XFile('${tmp.path}/vrai.jpg');
      }

      expect(BenchImages657.put(a, target: BenchPick657.profile), isTrue);
      expect(BenchImages657.pending, 1);

      final XFile? first = await pickImageOrBench657(BenchPick657.profile, pick);
      expect(first!.path, a.path);
      expect(real, 0, reason: 'le sélecteur du système n\'est pas ouvert');
      expect(BenchImages657.pending, 0, reason: 'image consommée');

      final XFile? second = await pickImageOrBench657(BenchPick657.profile, pick);
      expect(second!.path, '${tmp.path}/vrai.jpg');
      expect(real, 1, reason: 'sans image de banc : le sélecteur d\'origine');
    });

    test('sans image de banc : sélecteur d\'origine, annulation et erreur intactes', () async {
      int real = 0;
      final XFile? none = await pickImageOrBench657(BenchPick657.profile, () async {
        real++;
        return null; // l'utilisateur annule
      });
      expect(none, isNull);
      expect(real, 1);
      await expectLater(
        pickImageOrBench657(BenchPick657.profile, () async => throw StateError('refus')),
        throwsStateError,
      );
    });

    test('une image destinée à la demande n\'est pas prise par le profil ; « any » l\'est', () async {
      final File req = img('demande.jpg');
      final File any = img('libre.jpg');
      BenchImages657.put(req, target: BenchPick657.request);
      int real = 0;
      Future<XFile?> pick() async {
        real++;
        return null;
      }

      expect(await pickImageOrBench657(BenchPick657.profile, pick), isNull);
      expect(real, 1);
      expect(BenchImages657.pending, 1, reason: 'l\'image de la demande attend toujours');

      BenchImages657.put(any);
      final XFile? got = await pickImageOrBench657(BenchPick657.profile, pick);
      expect(got!.path, any.path);
      expect(real, 1);
      expect(BenchImages657.pending, 1);
    });

    test('nom de cible lu par le pilote', () {
      expect(benchPickFromName657('profile'), BenchPick657.profile);
      expect(benchPickFromName657('Profil'), BenchPick657.profile);
      expect(benchPickFromName657('request'), BenchPick657.request);
      expect(benchPickFromName657('demande'), BenchPick657.request);
      expect(benchPickFromName657(null), BenchPick657.any);
      expect(benchPickFromName657('autre'), BenchPick657.any);
    });
  });

  group('plusieurs photos (demande publiée)', () {
    // Harnais des écrans réels (dépôts sur un faux réseau) : hors du temps
    // simulé de `testWidgets`, donc dans `setUp`.
    setUp(() async {
      await lotdSetUp(role: 'owner');
      clearPublishDraft600();
    });
    tearDown(() async {
      await Get.deleteAll(force: true);
      Get.reset();
    });

    test('toutes les images de la demande, dans l\'ordre ; celles du profil restent', () async {
      final File a = img('a.jpg');
      final File b = img('b.jpg');
      final File p = img('p.jpg');
      BenchImages657.put(a, target: BenchPick657.request);
      BenchImages657.put(p, target: BenchPick657.profile);
      BenchImages657.put(b, target: BenchPick657.request);
      int real = 0;
      Future<List<XFile>> pick() async {
        real++;
        return <XFile>[];
      }

      final List<XFile> got = await pickMultiImageOrBench657(BenchPick657.request, pick);
      expect(got.map((XFile x) => x.path).toList(), <String>[a.path, b.path]);
      expect(real, 0);
      expect(BenchImages657.pending, 1);

      expect(await pickMultiImageOrBench657(BenchPick657.request, pick), isEmpty);
      expect(real, 1, reason: 'file vide pour la demande : sélecteur d\'origine');
    });

    testWidgets('« Ajouter une photo » de la demande : banc puis vrai sélecteur', (t) async {
      lotdPhone(t);
      await t.pumpWidget(lotdApp(const Scaffold(body: SizedBox.shrink())));
      final _FakePicker picker = _FakePicker();
      final PublishReservationRequestController c =
          Get.put(PublishReservationRequestController(imagePicker: picker));
      // Écritures synchrones : `testWidgets` tourne en temps simulé.
      final File a = img('a.jpg');
      final File b = img('b.jpg');
      BenchImages657.put(a, target: BenchPick657.request);
      BenchImages657.put(b, target: BenchPick657.request);

      await c.pickImages();
      expect(c.imageFiles.map((File f) => f.path).toList(), <String>[a.path, b.path]);
      expect(picker.multiCalls, 0);

      picker.multiResult = <XFile>[XFile('${tmp.path}/c.jpg')];
      await c.pickImages();
      expect(picker.multiCalls, 1, reason: 'banc vide : le sélecteur injecté est appelé');
      expect(c.imageFiles.length, 3);

      c.removeImageAt(0);
      expect(c.imageFiles.map((File f) => f.path).first, b.path);
      await lotdSettle(t, frames: 2);
    });
  });

  group('garde de release (lecture du source)', () {
    final String entry = _src('lib/utils/pick_image657.dart');

    test('la file ne se remplit ni ne se lit sans passer par kReleaseMode', () {
      // Chaque fonction qui touche à la file commence par la garde.
      for (final String sig in <String>[
        'static bool put(',
        'static void clear()',
        'static int get pending',
        'static File? _take(',
        'static List<File> _takeAll(',
      ]) {
        final String body = _bodyOf(entry, sig).trimLeft();
        expect(body.startsWith('if (kReleaseMode) return'), isTrue, reason: sig);
      }
      // Les deux points d'entrée ne lisent la file que sous `!kReleaseMode`,
      // et finissent toujours par le sélecteur d'origine.
      for (final String sig in <String>[
        'Future<XFile?> pickImageOrBench657(',
        'Future<List<XFile>> pickMultiImageOrBench657(',
      ]) {
        final String body = _bodyOf(entry, sig);
        final String trimmed = body.trimLeft();
        expect(trimmed.startsWith('if (!kReleaseMode) {'), isTrue, reason: sig);
        final String guarded = _bodyOf(body, 'if (!kReleaseMode) ');
        final String outside = body.replaceFirst(guarded, '');
        expect(outside.contains('BenchImages657'), isFalse,
            reason: '$sig : aucune lecture de la file hors de la garde');
        expect(body.trimRight().endsWith('return pick();'), isTrue, reason: sig);
      }
      // `kReleaseMode` est bien la constante de compilation de Flutter.
      expect(entry.contains("import 'package:flutter/foundation.dart' show kReleaseMode;"), isTrue);
      // La file est privée (seul ce fichier peut la lire) et n'est touchée
      // que dans les cinq fonctions gardées ci-dessus.
      expect(entry.contains('static final List<({BenchPick657 target, File file})> _queue'), isTrue);
      String rest = entry;
      for (final String sig in <String>[
        'static bool put(',
        'static void clear()',
        'static int get pending',
        'static File? _take(',
        'static List<File> _takeAll(',
      ]) {
        rest = rest.replaceFirst(_bodyOf(entry, sig), '');
      }
      expect(RegExp(r'_queue\b').allMatches(rest).length, 1,
          reason: 'la file n\'apparaît hors des fonctions gardées que dans sa déclaration');
    });

    test('seul le pilote de banc dépose une image, et il ne démarre que hors release', () {
      final List<String> writers = <String>[];
      final List<String> starters = <String>[];
      for (final FileSystemEntity e in Directory('lib').listSync(recursive: true)) {
        if (e is! File || !e.path.endsWith('.dart')) continue;
        final String s = e.readAsStringSync();
        final String p = e.path.replaceAll('\\', '/');
        if (s.contains('BenchImages657.put(')) writers.add(p);
        if (RegExp(r'(?<!void )startDevRemote607\(\)').hasMatch(s)) starters.add(p);
      }
      expect(writers, <String>['lib/dev/dev_remote607.dart']);
      expect(starters, <String>['lib/main.dart']);

      final List<String> main = _src('lib/main.dart').split('\n');
      final int call = main.indexWhere((String l) => l.contains('startDevRemote607()'));
      expect(call, isNonNegative);
      // L'appel est dans le bloc `if (!kReleaseMode) {` qui le précède.
      int open = -1;
      for (int i = call; i >= 0 && i > call - 6; i--) {
        if (main[i].trim() == 'if (!kReleaseMode) {') {
          open = i;
          break;
        }
      }
      expect(open, isNonNegative, reason: 'startDevRemote607 doit rester sous !kReleaseMode');
      for (int i = open + 1; i < call; i++) {
        expect(main[i].contains('}'), isFalse, reason: 'bloc fermé avant l\'appel : ${main[i]}');
      }
    });

    test('les sélecteurs visés passent tous par le point d\'entrée', () {
      const Map<String, String> sites = <String, String>{
        'lib/controllers/profile_controller.dart': 'pickImageOrBench657(',
        'lib/controllers/edit_owner_profile_controller.dart': 'pickImageOrBench657(',
        'lib/controllers/edit_sitter_profile_controller.dart': 'pickImageOrBench657(',
        'lib/controllers/edit_walker_profile_controller.dart': 'pickImageOrBench657(',
        'lib/controllers/sign_up_controller.dart': 'pickImageOrBench657(',
        'lib/controllers/publish_reservation_request_controller.dart': 'pickMultiImageOrBench657(',
      };
      final RegExp direct = RegExp(r'await\s+_\w*[pP]icker\s*\.\s*pick(Image|MultiImage)\(');
      sites.forEach((String path, String call) {
        final String s = _src(path);
        expect(s.contains(call), isTrue, reason: path);
        expect(direct.hasMatch(s), isFalse, reason: '$path : appel direct du sélecteur');
        // Mêmes réglages qu'avant : galerie, qualité 85 (une photo).
        if (call == 'pickImageOrBench657(') {
          expect(s.contains('source: ImageSource.gallery'), isTrue, reason: path);
          expect(s.contains('imageQuality: 85'), isTrue, reason: path);
        } else {
          expect(s.contains('() => _imagePicker.pickMultiImage()'), isTrue, reason: path);
        }
      });
    });

    test('clés stables des boutons photo (pilote : tapKey)', () {
      const Map<String, String> keys = <String, String>{
        'lib/views/profile/widgets/profile_hero.dart': "ValueKey<String>('hero657_camera')",
        'lib/views/profile/widgets/edit_profile_widgets.dart': "ValueKey<String>('edit657_avatar')",
        'lib/views/auth/signup_wizard_screen.dart': "ValueKey<String>('signup657_photo')",
        'lib/views/pet_owner/reservation_request/publish_reservation_request_screen.dart':
            "ValueKey<String>('publish657_photo_add')",
      };
      keys.forEach((String path, String key) {
        expect(_src(path).contains(key), isTrue, reason: '$path : $key');
      });
      expect(
        _src('lib/views/pet_owner/reservation_request/publish_reservation_request_screen.dart')
            .contains(r"ValueKey<String>('publish657_photo_remove_$i')"),
        isTrue,
      );
      final String remote = _src('lib/dev/dev_remote607.dart');
      expect(remote.contains("op == 'image657'"), isTrue);
      expect(remote.contains("op == 'photos657'"), isTrue);
    });
  });
}
