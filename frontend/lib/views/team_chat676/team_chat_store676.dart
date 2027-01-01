// 676 (point 36 de Daniel) — la conversation « HoPetSit » : un fil PRIVÉ entre la personne et l'équipe. Contrat :
// `~/hopetsit-social/build_676/contrat_equipe.md`.
//
// RÈGLE N° 1 : interrupteur éteint (`enabled: false`), serveur plus ancien (404) ou réseau en panne → [on] est faux et l'app
// ne montre RIEN : ni ligne, ni bouton, ni pastille. C'est l'état du jour de la sortie.
// Ce fil n'est pas une conversation entre membres : il n'est ni dans leur liste, ni regroupé, ni dans leurs contrôleurs.
import 'dart:async';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:hopetsit/controllers/notifications_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/storage_keys.dart';

String _s(dynamic v) => v == null ? '' : v.toString();

/// Un message du fil. [fromTeam] est la SEULE chose qui dit qui a écrit : le serveur le décide.
class TeamMessage676 {
  const TeamMessage676({required this.id, required this.fromTeam, required this.text, required this.at, this.key = '', this.pending = false, this.failed = false});
  final String id;
  final bool fromTeam;
  final String text;
  final DateTime at;

  /// Clé de l'envoi, gardée pour un nouvel essai du même message : jamais de doublon. '' = message confirmé.
  final String key;
  final bool pending;
  final bool failed;

  TeamMessage676 copy({bool? pending, bool? failed, String? key}) =>
      TeamMessage676(id: id, fromTeam: fromTeam, text: text, at: at, key: key ?? this.key, pending: pending ?? this.pending, failed: failed ?? this.failed);

  static TeamMessage676? tryParse(dynamic v) {
    if (v is! Map || _s(v['id']).isEmpty) return null;
    return TeamMessage676(id: _s(v['id']), fromTeam: v['from'] == 'team', text: _s(v['text']), at: DateTime.tryParse(_s(v['createdAt'])) ?? DateTime.now());
  }
}

/// Ce qui s'est passé à l'envoi.
enum TeamSend676 {
  sent,

  /// Pas parti (réseau, serveur) : la bulle le dit, un appui réessaie avec la même clé.
  failed,

  /// Le texte revient dans le champ, avec la raison.
  limit,
  tooLong,

  /// L'équipe n'a pas encore écrit : le champ disparaît.
  cannotWrite,

  /// Interrupteur éteint : le fil se ferme.
  off,
}

class TeamChat676 {
  TeamChat676._();

  static final RxBool on = false.obs;
  static final RxBool canWrite = false.obs;
  static final RxBool hasMessages = false.obs;
  static final RxInt unread = 0.obs;
  static final RxBool lastFromTeam = true.obs;
  static final RxString lastText = ''.obs;
  static final Rxn<DateTime> lastAt = Rxn<DateTime>();
  static final RxList<TeamMessage676> messages = <TeamMessage676>[].obs;
  static final RxBool hasMore = false.obs;
  static int maxLength = 1000;

  /// Le fil est à l'écran, app au premier plan : ce qui arrive est lu.
  static bool onScreen = false;

  /// La ligne épinglée ; l'entrée discrète du bas. Au plus l'une des deux.
  static bool get pinned => on.value && hasMessages.value;
  static bool get invite => on.value && !hasMessages.value && canWrite.value;

  static String _owner = '';

  /// Le compte dont on montre le fil.
  static String get owner => _owner;
  static DateTime? _quietUntil;

  /// Éteint : on ne redemande qu'après ce délai (un serveur plus ancien répond 404 à chaque fois).
  static const Duration quiet = Duration(minutes: 10);

  static String get _me {
    try {
      final dynamic p = GetStorage().read<dynamic>(StorageKeys.userProfile);
      return p is Map ? _s(p['id'] ?? p['_id']) : '';
    } catch (_) {
      return '';
    }
  }

  /// Compte changé (ou profil changé) : rien de l'ancien ne reste affiché.
  static void _sameOwner() {
    final String me = _me;
    if (me == _owner) return;
    _owner = me;
    _quietUntil = null;
    _hide();
  }

  static void _hide({bool unsent = false}) {
    on.value = false;
    canWrite.value = false;
    hasMessages.value = false;
    unread.value = 0;
    lastText.value = '';
    lastAt.value = null;
    hasMore.value = false;
    // Un message pas encore parti n'est jamais perdu par une panne ; il l'est au changement de compte.
    unsent ? messages.removeWhere((TeamMessage676 m) => m.key.isEmpty) : messages.clear();
  }

  @visibleForTesting
  static void reset() {
    _owner = '';
    _quietUntil = null;
    _sending.clear();
    _seenTimer?.cancel();
    onScreen = false;
    _hide();
  }

  // ── lire ──

  /// La ligne de la liste et la pastille. Rend les non-lus (0 quand tout est éteint). Ne lève jamais.
  static Future<int> resume() async {
    _sameOwner();
    if (_owner.isEmpty) return 0;
    final DateTime? until = _quietUntil;
    if (until != null && DateTime.now().isBefore(until)) return 0;
    await _read(const <String, dynamic>{'resume': '1'});
    return unread.value;
  }

  /// Tout le fil. Faux = rien à montrer (éteint, ancien serveur, réseau).
  static Future<bool> load() async {
    _sameOwner();
    if (_owner.isEmpty) return false;
    return _read(const <String, dynamic>{});
  }

  static bool _older = false;

  /// La page d'avant.
  static Future<void> older() async {
    final int i = messages.indexWhere((TeamMessage676 m) => m.key.isEmpty);
    if (!hasMore.value || i < 0 || _older) return;
    _older = true;
    try {
      final String me = _owner;
      final dynamic r = await Get.find<ApiClient>().get('/team-chat', queryParameters: <String, dynamic>{'before': messages[i].id}, requiresAuth: true);
      if (me != _me || r is! Map || r['enabled'] != true) return;
      final Set<String> have = messages.map((TeamMessage676 m) => m.id).toSet();
      messages.insertAll(0, _parse(r['messages']).where((TeamMessage676 m) => !have.contains(m.id)));
      hasMore.value = r['hasMore'] == true;
    } catch (_) {/* le début du fil se redemande en remontant */} finally {
      _older = false;
    }
  }

  static List<TeamMessage676> _parse(dynamic l) =>
      l is List ? <TeamMessage676>[for (final dynamic m in l) ?TeamMessage676.tryParse(m)] : <TeamMessage676>[];

  static Future<bool> _read(Map<String, dynamic> query) async {
    final String me = _owner;
    dynamic r;
    bool said = true; // le serveur a répondu (éteint, ou route inconnue d'un serveur plus ancien)
    try {
      r = await Get.find<ApiClient>().get('/team-chat', queryParameters: query.isEmpty ? null : query, requiresAuth: true);
    } catch (e) {
      said = e is ApiException && e.statusCode == 404;
    }
    if (me != _me) return false; // la personne a changé de compte pendant la lecture
    if (r is! Map || r['enabled'] != true) {
      if (said) {
        _quietUntil = DateTime.now().add(quiet);
        _hide();
      } else if (!onScreen) {
        _hide(unsent: true); // réseau : rien à montrer, et on redemande à la prochaine occasion
      }
      return false;
    }
    _quietUntil = null;
    canWrite.value = r['canWrite'] == true;
    hasMessages.value = r['hasMessages'] == true;
    lastFromTeam.value = r['lastFrom'] != 'user';
    lastText.value = _s(r['lastText']);
    lastAt.value = DateTime.tryParse(_s(r['lastAt']));
    if (r['maxLength'] is num && (r['maxLength'] as num) > 0) maxLength = (r['maxLength'] as num).toInt();
    unread.value = r['unread'] is num ? max(0, (r['unread'] as num).toInt()) : 0;
    if (query.isEmpty) {
      // Ce qui part, ou n'est pas parti, reste au bout du fil.
      final List<TeamMessage676> mine = messages.where((TeamMessage676 m) => m.key.isNotEmpty).toList();
      messages.assignAll(<TeamMessage676>[..._parse(r['messages']), ...mine]);
      hasMore.value = r['hasMore'] == true;
    }
    on.value = true;
    return true;
  }

  // ── lu ──

  /// À l'ouverture du fil et à chaque message reçu fil ouvert.
  static Future<void> markRead() async {
    _setUnread(0);
    try {
      await Get.find<ApiClient>().post('/team-chat/read', requiresAuth: true);
    } catch (_) {/* redit à la prochaine ouverture */}
  }

  /// Change les non-lus du fil, et la pastille Messages du même écart (elle se recale ensuite sur le serveur).
  static void _setUnread(int n) {
    final int diff = n - unread.value;
    if (diff == 0) return;
    unread.value = n;
    if (!Get.isRegistered<NotificationsController>()) return;
    final NotificationsController nc = Get.find<NotificationsController>();
    nc.unreadChat.value = max(0, nc.unreadChat.value + diff);
    nc.scheduleChatBadgeResync();
  }

  // ── écrire ──

  static final Set<String> _sending = <String>{};
  static final Random _random = Random.secure();
  static String newKey() => List<String>.generate(24, (_) => 'abcdefghijklmnopqrstuvwxyz0123456789'[_random.nextInt(36)]).join();

  static Future<TeamSend676> send(String raw) {
    final String text = raw.trim();
    if (text.length > maxLength) return Future<TeamSend676>.value(TeamSend676.tooLong);
    final String key = newKey();
    messages.add(TeamMessage676(id: 'local-$key', fromTeam: false, text: text, at: DateTime.now(), key: key, pending: true));
    return _post(key);
  }

  /// Le même message, avec la même clé.
  static Future<TeamSend676> retry(String key) => _post(key);

  static Future<TeamSend676> _post(String key, {bool again = true}) async {
    final int i = messages.indexWhere((TeamMessage676 m) => m.key == key);
    if (i < 0 || !_sending.add(key)) return TeamSend676.sent; // déjà parti, ou en route : un double appui n'envoie qu'une fois
    final TeamMessage676 m = messages[i].copy(pending: true, failed: false);
    messages[i] = m;
    final String me = _owner;
    try {
      final dynamic r = await Get.find<ApiClient>().post('/team-chat', body: <String, dynamic>{'text': m.text, 'key': key}, requiresAuth: true);
      if (me != _me) return TeamSend676.sent;
      final TeamMessage676? sent = r is Map ? TeamMessage676.tryParse(r['message']) : null;
      if (sent == null) return _fail(key);
      _drop(key);
      _insert(sent);
      return TeamSend676.sent;
    } on ApiException catch (e) {
      final String code = e.details is Map ? _s((e.details as Map)['code']) : '';
      switch (code) {
        case 'TEAM_CHAT_OFF':
          _quietUntil = DateTime.now().add(quiet);
          _hide();
          return TeamSend676.off;
        case 'TEAM_CHAT_CANNOT_WRITE':
          _drop(key);
          canWrite.value = false;
          return TeamSend676.cannotWrite;
        case 'TEAM_CHAT_LIMIT':
          _drop(key);
          return TeamSend676.limit;
        case 'TEAM_CHAT_TOO_LONG':
          _drop(key);
          return TeamSend676.tooLong;
        case 'TEAM_CHAT_EMPTY':
          _drop(key);
          return TeamSend676.sent;
        case 'TEAM_CHAT_KEY':
          // Erreur du client : ce message n'a pas été gardé par le serveur, une autre clé ne peut pas le doubler.
          final int at = messages.indexWhere((TeamMessage676 x) => x.key == key);
          if (!again || at < 0) return _fail(key);
          final String fresh = newKey();
          messages[at] = messages[at].copy(key: fresh);
          return await _post(fresh, again: false);
      }
      return _fail(key);
    } catch (_) {
      return _fail(key);
    } finally {
      _sending.remove(key);
    }
  }

  static void _drop(String key) => messages.removeWhere((TeamMessage676 m) => m.key == key);

  static TeamSend676 _fail(String key) {
    final int i = messages.indexWhere((TeamMessage676 m) => m.key == key);
    if (i >= 0) messages[i] = messages[i].copy(pending: false, failed: true);
    return TeamSend676.failed;
  }

  /// Ajoute un message confirmé, une seule fois, avant ceux qui ne sont pas encore partis.
  static void _insert(TeamMessage676 m) {
    if (!messages.any((TeamMessage676 x) => x.id == m.id)) {
      final int at = messages.indexWhere((TeamMessage676 x) => x.key.isNotEmpty);
      at < 0 ? messages.add(m) : messages.insert(at, m);
    }
    hasMessages.value = true;
    lastFromTeam.value = m.fromTeam;
    lastText.value = m.text;
    lastAt.value = m.at;
  }

  // ── le direct ──

  /// Branché à chaque connexion de la prise (salles habituelles : rien à rejoindre).
  static void attach(SocketService s) {
    s.socket?.off('team:message', onTeamMessage);
    s.socket?.on('team:message', onTeamMessage);
    s.socket?.off('team:read', onTeamRead);
    s.socket?.on('team:read', onTeamRead);
  }

  static void onTeamMessage(dynamic raw) {
    if (raw is! Map) return;
    final TeamMessage676? m = TeamMessage676.tryParse(raw['message']);
    if (m == null) return;
    _sameOwner();
    if (_owner.isEmpty) return;
    final bool known = messages.any((TeamMessage676 x) => x.id == m.id);
    // Mon message, revenu par la prise avant la réponse de l'envoi : il remplace sa bulle « en cours ».
    final int mine = m.fromTeam || known ? -1 : messages.indexWhere((TeamMessage676 x) => x.pending && x.text == m.text);
    if (mine >= 0) messages.removeAt(mine);
    on.value = true;
    _quietUntil = null;
    if (raw['canWrite'] is bool) canWrite.value = raw['canWrite'] as bool;
    _insert(m);
    if (onScreen) {
      if (m.fromTeam && !known) unawaited(markRead());
    } else if (raw['unread'] is num) {
      _setUnread(max(0, (raw['unread'] as num).toInt()));
    }
  }

  static void onTeamRead(dynamic _) => _setUnread(0);

  /// La notification de ce fil (`admin_private_2712` avec `teamChat: "1"`) ; les anciens messages privés : non.
  static bool isTeamAlert(String type, Map<dynamic, dynamic> data) => type.toLowerCase() == 'admin_private_2712' && _s(data['teamChat']) == '1';

  static Timer? _seenTimer;

  /// L'alerte de ce fil arrive pendant qu'on le lit : ni bannière ni son, et le message est lu. Le fil se relit aussi, au cas
  /// où la prise temps réel serait tombée (push et prise préviennent ensemble : une seule relecture).
  static bool mutesAlert(String type, Map<dynamic, dynamic> data) {
    if (!onScreen || !isTeamAlert(type, data)) return false;
    _seenTimer?.cancel();
    _seenTimer = Timer(const Duration(milliseconds: 400), () async {
      if (onScreen && await load()) await markRead();
    });
    return true;
  }
}
