// 676 (lot I, ZOE, 01/01/2027) — TÉLÉPHONE PLEIN. Le 27/12, un iPhone a refusé
// d'écrire pendant 3 minutes : le journal notait l'erreur, réécrivait sa file
// sur ce même disque, échouait encore… 99 erreurs, une toutes les 2 secondes.
// Vrai GetStorage, vrai journal, vraies minuteries ; seul le disque est truqué
// (banc de BOB, preuves/zone_fs_2712). Sans la correction : 3 rouges.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/services/app_log655.dart';

bool _diskFull = false;
int _refused = 0;

final class _Overrides extends IOOverrides {
  @override
  File createFile(String path) {
    final real = super.createFile(path);
    if (path.endsWith('GetStorage.gs')) {
      return _DiskFile(real);
    }
    return real;
  }
}

class _DiskFile implements File {
  _DiskFile(this._f);
  final File _f;
  @override
  String get path => _f.path;
  @override
  String readAsStringSync({Encoding encoding = utf8}) => _f.readAsStringSync(encoding: encoding);
  @override
  bool existsSync() => _f.existsSync();
  @override
  void createSync({bool recursive = false, bool exclusive = false}) =>
      _f.createSync(recursive: recursive, exclusive: exclusive);
  @override
  Future<RandomAccessFile> open({FileMode mode = FileMode.read}) async =>
      _DiskRaf(await _f.open(mode: mode), _f.path);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _DiskRaf implements RandomAccessFile {
  _DiskRaf(this._r, this._path);
  final RandomAccessFile _r;
  final String _path;
  @override
  String get path => _path;
  @override
  Future<RandomAccessFile> lock(
      [FileLock mode = FileLock.exclusive, int start = 0, int end = -1]) async {
    await _r.lock(mode, start, end);
    return this;
  }

  @override
  Future<RandomAccessFile> unlock([int start = 0, int end = -1]) async {
    await _r.unlock(start, end);
    return this;
  }

  @override
  Future<RandomAccessFile> setPosition(int position) async {
    await _r.setPosition(position);
    return this;
  }

  @override
  Future<RandomAccessFile> writeFrom(List<int> buffer, [int start = 0, int? end]) async {
    if (_diskFull) {
      _refused++;
      throw FileSystemException(
          'writeFrom failed', _path, const OSError('No space left on device', 28));
    }
    await _r.writeFrom(buffer, start, end);
    return this;
  }

  @override
  Future<RandomAccessFile> truncate(int length) async {
    await _r.truncate(length);
    return this;
  }

  @override
  int lengthSync() => _r.lengthSync();
  @override
  Future<int> length() => _r.length();
  @override
  Future<int> readInto(List<int> buffer, [int start = 0, int? end]) =>
      _r.readInto(buffer, start, end);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}


Map<String, dynamic> _ctx() => <String, dynamic>{'build': 676, 'platform': 'ios', 'locale': 'es', 'role': 'sitter'};

Future<void> _ms(int n) => Future<void>.delayed(Duration(milliseconds: n));

List<Map<String, dynamic>> _disk() => AppLog655.queue.where((e) => '${e['message']}'.contains('FileSystem')).toList();

/// `expect` appelé depuis la zone gardée : il doit parler à la zone du test.
late Zone _testZone;
void _check(Object? actual, Object? matcher, {String? reason}) =>
    _testZone.run(() => expect(actual, matcher, reason: reason));

void main() {
  late Directory tmp;

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    tmp = await Directory.systemTemp.createTemp('hps_676_plein_');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/path_provider'), (_) async => tmp.path);
    IOOverrides.global = _Overrides();
    await GetStorage.init();
  });
  tearDownAll(() => IOOverrides.global = null);

  /// Le moteur de Flutter : une erreur que personne n'attend arrive au journal (`installErrorHooks`).
  Future<int> phone(Future<void> Function() body) async {
    _testZone = Zone.current;
    var errors = 0;
    final every = AppLog655.persistEvery;
    AppLog655.debugReset();
    AppLog655.contextOverride = _ctx;
    AppLog655.timersOverride = true;
    AppLog655.sender = (_) async {};
    AppLog655.persistEvery = const Duration(milliseconds: 40); // 2 s sur le téléphone
    _refused = 0;
    late Zone guarded;
    // Un échec d'attente doit revenir au test : une erreur ne passe pas d'une zone gardée à l'autre.
    Object? failed;
    await Zone.root.run(() => runZonedGuarded(() async {
          guarded = Zone.current;
          try {
            await body();
          } catch (e) {
            failed = e;
          }
          _diskFull = false;
          await _ms(100);
        }, (Object e, StackTrace st) {
          errors++;
          guarded.run(() => AppLog655.error('ZONE_ERROR', screen: 'paw_map_screen', error: e, stack: st));
        }))!;
    AppLog655.persistEvery = every;
    AppLog655.debugReset();
    if (failed != null) throw failed!; // ignore: only_throw_errors
    return errors;
  }

  test('disque plein : UNE erreur notée, pas de boucle', () async {
    final errors = await phone(() async {
      _diskFull = true;
      unawaited(GetStorage().write('carte', 'position 1')); // UNE écriture ordinaire de l'app
      await _ms(1200); // = 30 tours de la boucle d'avant
      _check(_disk(), hasLength(1));
      _check(_disk().single['_n'] ?? 1, 1, reason: 'pas de « ×15 »');
      final detail = '${_disk().single['detail']}';
      _check(detail, contains('errno 28, GetStorage.gs'), reason: 'le numéro donné par le téléphone');
      _check(detail, isNot(contains(tmp.path)), reason: 'jamais le chemin');
      unawaited(GetStorage().write('carte', 'position 2')); // l'app écrit encore : refusé, pas renoté
      await _ms(200);
      _check(_disk().single['_n'] ?? 1, 1);
      _diskFull = false;
      await _ms(100);
    });
    expect(errors, 2, reason: 'les 2 écritures de l\'app, aucune ajoutée par le journal');
  });

  test('rien d\'autre n\'est perdu : les autres erreurs restent en file et s\'écrivent quand le disque revient', () async {
    await phone(() async {
      _diskFull = true;
      unawaited(GetStorage().write('carte', 'position 3'));
      await _ms(100);
      AppLog655.error('CHAT_SEND_FAILED', screen: 'chat_screen', message: 'essai');
      await _ms(300);
      _check(AppLog655.queue.map((e) => e['code']), <String>['ZONE_ERROR', 'CHAT_SEND_FAILED']);
      _check(_disk().single['_n'] ?? 1, 1);
      _check(_refused, greaterThanOrEqualTo(2), reason: 'le journal a bien essayé d\'écrire la seconde erreur');
      _diskFull = false;
      AppLog655.error('LOGIN_FAILED', screen: 'login_screen', message: 'essai');
      await _ms(300);
      final onDisk = File('${tmp.path}/GetStorage.gs').readAsStringSync();
      for (final c in <String>['ZONE_ERROR', 'CHAT_SEND_FAILED', 'LOGIN_FAILED', 'position 3']) {
        _check(onDisk, contains(c));
      }
    });
  });

  test('app qui passe derrière : l\'erreur gardée en mémoire est écrite', () async {
    await phone(() async {
      _diskFull = true;
      unawaited(GetStorage().write('carte', 'position 4'));
      await _ms(100);
      _diskFull = false;
      AppLog655.persistPending();
      await _ms(200);
      _check(File('${tmp.path}/GetStorage.gs').readAsStringSync(), contains('errno 28'));
    });
  });

  test('ce qui est un refus d\'écriture, et ce qui n\'en est pas un', () {
    FileSystemException f(String p, int n) => FileSystemException('x', p, OSError('', n));
    expect(isDiskRefusal676(f('/a/GetStorage.gs', 5)), isTrue);
    expect(isDiskRefusal676(f('/a/GetStorage.bak', 24)), isTrue);
    expect(isDiskRefusal676(f('/a/photo.jpg', 28)), isTrue, reason: 'plus de place');
    expect(isDiskRefusal676(f('/a/photo.jpg', 2)), isFalse);
    expect(isDiskRefusal676(const FormatException('x')), isFalse);
    expect(isDiskRefusal676(null), isFalse);
    expect(diskRefusalDetail676(f('/a/Camille.jpg', 28)), 'errno 28', reason: 'jamais le nom d\'un fichier de la personne');
  });

  test('une autre erreur de fichier se note comme avant', () {
    AppLog655.debugReset();
    AppLog655.contextOverride = _ctx;
    for (var i = 0; i < 3; i++) {
      AppLog655.error('ZONE_ERROR', screen: 'paw_map_screen', error: const FileSystemException('x', '/a/photo.jpg', OSError('', 2)));
    }
    expect(_disk().single['_n'], 3);
    AppLog655.debugReset();
  });
}
