// 667 — RENCONTRE GRATUITE avant de réserver : données, appels et état.
//
// Serveur : `backend/src/services/preMeet667.js`, routes `/pre-meet667`.
//   · éteint (`PRE_MEET_667` absent) : `GET /status` répond {enabled:false},
//     tout le reste 404 PRE_MEET_OFF → [PreMeetStore667.enabled] reste faux et
//     l'app ne montre RIEN de la rencontre ;
//   · le serveur est seul juge : l'app n'affiche que les gestes où `can` est
//     vrai, et relit l'état après un refus ;
//   · la carte du fil est UN message (`metadata.kind == 'pre_meet_667'`), mis à
//     jour en direct par `premeet667:update`.
//
// Jamais d'argent ici : aucune écriture dans une réservation ou un paiement.
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/place_names668.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/views/chat_shared/chat_context0812.dart' show ChatContext0812;

const String kMeetKind667 = 'pre_meet_667';

String _s(dynamic v) => v == null ? '' : v.toString().trim();
double? _n(dynamic v) => v is num ? v.toDouble() : double.tryParse(_s(v));
DateTime? _d(dynamic v) => DateTime.tryParse(_s(v))?.toUtc();

/// Une proposition passée (« ancien créneau »).
@immutable
class MeetStep667 {
  const MeetStep667({required this.startAt, required this.placeLabel, required this.by});
  final DateTime startAt;
  final String placeLabel;

  /// 'owner' | 'provider'
  final String by;
}

/// Une rencontre, vue par la personne connectée.
@immutable
class PreMeet667 {
  const PreMeet667({
    required this.id,
    required this.status,
    required this.startAt,
    required this.tz,
    this.conversationId = '',
    this.side = '',
    this.proposedBy = '',
    this.turn = '',
    this.providerRole = 'sitter',
    this.durationMin = 30,
    this.placeLabel = '',
    this.lat,
    this.lng,
    this.atHome676 = false,
    this.homeAddress676 = '',
    this.homeLat676,
    this.homeLng676,
    this.note = '',
    this.history = const <MeetStep667>[],
    this.outcome = '',
    this.after = false,
    this.canAccept = false,
    this.canDecline = false,
    this.canReschedule = false,
    this.canCancel = false,
    this.canOutcome = false,
    this.otherName = '',
    this.otherPhoto = '',
    this.otherId = '',
    this.otherRole = '',
    this.petName = '',
  });

  final String id;
  final String conversationId;

  /// PENDING | RESCHEDULE_PROPOSED | ACCEPTED | DECLINED | CANCELLED |
  /// COMPLETED | NO_SHOW | EXPIRED
  final String status;

  /// 'owner' | 'provider' — mon côté ('' quand seul le message est connu).
  final String side;
  final String proposedBy;

  /// À qui de répondre ('' = à personne).
  final String turn;
  final String providerRole;
  final DateTime startAt;
  final String tz;
  final int durationMin;
  final String placeLabel;
  final double? lat;
  final double? lng;

  /// 676 — chez le propriétaire (`placeKind: 'home'`).
  final bool atHome676;

  /// 676 — son adresse : le serveur ne la donne au prestataire qu'APRÈS l'accord des deux ('' avant).
  final String homeAddress676;

  /// 676 — la position de cette adresse, aux mêmes conditions ; absente si elle n'a pas été trouvée.
  final double? homeLat676;
  final double? homeLng676;
  final String note;
  final List<MeetStep667> history;

  /// MA réponse seulement : '' | happened | postponed | not_happened | stop.
  /// Celle de l'autre n'est jamais donnée par le serveur, ni montrée ici.
  final String outcome;

  /// Confirmée et terminée (heure prévue passée), ou déjà répondue par moi.
  final bool after;
  final bool canAccept;
  final bool canDecline;
  final bool canReschedule;
  final bool canCancel;
  final bool canOutcome;
  final String otherName;

  /// `/pre-meet667/mine` : photo, compte et rôle de l'autre personne.
  final String otherPhoto;
  final String otherId;
  final String otherRole;
  final String petName;

  DateTime get endAt => startAt.add(Duration(minutes: durationMin));
  bool get open => status == 'PENDING' || status == 'RESCHEDULE_PROPOSED';
  bool get accepted => status == 'ACCEPTED';

  /// Terminée sans suite : refusée, annulée, expirée, reportée, pas eu lieu.
  bool get closed => !open && !accepted && status != 'COMPLETED';
  bool get isOwner => side == 'owner';

  /// J'ai répondu « reportée », « pas eu lieu » ou « je ne continue pas » :
  /// pour moi la rencontre est finie, même si l'autre n'a pas encore répondu.
  bool get saidNo => const <String>{'postponed', 'not_happened', 'stop'}.contains(outcome);
  bool get myTurn => open && turn.isNotEmpty && turn == side;
  bool get hasGeo => lat != null && lng != null;

  static PreMeet667? tryParse(dynamic raw) {
    if (raw is! Map) return null;
    final String id = _s(raw['id']).isNotEmpty ? _s(raw['id']) : _s(raw['meetId']);
    final DateTime? start = _d(raw['startAt']);
    if (id.isEmpty || start == null) return null;
    final Map<dynamic, dynamic> can = raw['can'] is Map ? raw['can'] as Map : const <dynamic, dynamic>{};
    final List<dynamic> h = raw['history'] is List ? raw['history'] as List : const <dynamic>[];
    return PreMeet667(
      id: id,
      conversationId: _s(raw['conversationId']),
      status: _s(raw['status']).toUpperCase(),
      side: _s(raw['side']),
      proposedBy: _s(raw['proposedBy']),
      turn: _s(raw['turn']),
      providerRole: _s(raw['providerRole']) == 'walker' ? 'walker' : 'sitter',
      startAt: start,
      tz: _s(raw['tz']),
      durationMin: (_n(raw['durationMin']) ?? 30).round(),
      placeLabel: placeName668(_s(raw['placeLabel'])),
      lat: _n(raw['lat']),
      lng: _n(raw['lng']),
      atHome676: _s(raw['placeKind']) == 'home',
      homeAddress676: _s(raw['placeKind']) == 'home' ? _s(raw['homeAddress']) : '',
      homeLat676: _n(raw['homeLat676']),
      homeLng676: _n(raw['homeLng676']),
      note: _s(raw['note']),
      history: <MeetStep667>[
        for (final dynamic x in h)
          if (x is Map && _d(x['startAt']) != null)
            MeetStep667(startAt: _d(x['startAt'])!, placeLabel: placeName668(_s(x['placeLabel'])), by: _s(x['by'])),
      ],
      outcome: _s(raw['outcome']),
      after: raw['after'] == true,
      canAccept: can['accept'] == true,
      canDecline: can['decline'] == true,
      canReschedule: can['reschedule'] == true,
      canCancel: can['cancel'] == true,
      canOutcome: can['outcome'] == true,
      otherName: _s(raw['otherName']),
      otherPhoto: _s(raw['otherPhoto']),
      otherId: _s(raw['otherId']),
      otherRole: _s(raw['otherRole']),
      petName: _s(raw['petName']),
    );
  }
}

/// La rencontre d'un fil et de quoi remplir les écrans.
@immutable
class MeetConv667 {
  const MeetConv667({
    required this.side,
    required this.canPropose,
    required this.tz,
    this.meet,
    this.context,
    this.postId,
  });

  final String side;
  final bool canPropose;
  final String tz;
  final PreMeet667? meet;

  /// Même contexte que `/conversations/:id/context0812`.
  final ChatContext0812? context;
  final String? postId;

  bool get isOwner => side == 'owner';

  static MeetConv667? tryParse(dynamic raw) {
    if (raw is! Map || raw['enabled'] != true) return null;
    final dynamic ctx = raw['context'];
    return MeetConv667(
      side: _s(raw['side']) == 'owner' ? 'owner' : 'provider',
      canPropose: raw['canPropose'] == true,
      tz: _s(raw['tz']),
      meet: PreMeet667.tryParse(raw['meet']),
      context: ChatContext0812.tryParse(<String, dynamic>{'context': ctx}),
      postId: ctx is Map && _s(ctx['postId']).isNotEmpty ? _s(ctx['postId']) : null,
    );
  }
}

/// Phrase claire pour un refus du serveur (codes MEET_*), jamais son anglais.
String meetErrorText667(Object error) {
  final String code = serverErrorCodeOf(error) ?? '';
  const Map<String, String> known = <String, String>{
    'MEET_DATE_INVALID': 'meet667_err_date',
    'MEET_DATE_PAST': 'meet667_err_past',
    'MEET_DATE_FAR': 'meet667_err_far',
    'MEET_PLACE_REQUIRED': 'meet667_err_place',
    'MEET_ADDRESS_REQUIRED': 'meet676_err_address',
    'MEET_BLOCKED': 'meet667_err_blocked',
    'MEET_ALREADY_BOOKED': 'meet667_err_booked',
    'MEET_ALREADY_ACTIVE': 'meet667_err_active',
    'MEET_EXPIRED': 'meet667_err_expired',
    'MEET_NOT_ALLOWED': 'meet667_err_changed',
    'MEET_CHANGED': 'meet667_err_changed',
    'MEET_BAD_ACTION': 'meet667_err_changed',
    'MEET_NOT_AVAILABLE': 'meet667_err_unavailable',
    'MEET_FORBIDDEN': 'meet667_err_unavailable',
    'MEET_NOT_FOUND': 'meet667_err_unavailable',
    'MEET_NO_CONVERSATION': 'meet667_err_unavailable',
    'PRE_MEET_OFF': 'meet667_err_unavailable',
  };
  return (known[code] ?? errorKeyFor(error, fallbackKey: 'meet667_err_generic')).tr;
}

typedef MeetGet667 = Future<dynamic> Function(String path);
typedef MeetPost667 = Future<dynamic> Function(String path, Map<String, dynamic> body);

/// État partagé : l'interrupteur, mes rencontres, la rencontre de chaque fil.
class PreMeetStore667 {
  PreMeetStore667._();

  static const String _root = '/pre-meet667';

  /// Faux tant que le serveur n'a pas dit oui : rien ne s'affiche.
  static final RxBool enabled = false.obs;

  /// Mes rencontres (accueil, Réservations › Rendez-vous).
  static final RxList<PreMeet667> mine = <PreMeet667>[].obs;

  /// Par fil. Absent = pas encore lu.
  static final RxMap<String, MeetConv667> convs = <String, MeetConv667>{}.obs;

  /// Les contrôleurs du chat mettent la carte du fil à jour sur place.
  static final RxMap<String, Map<String, dynamic>> cards = <String, Map<String, dynamic>>{}.obs;

  @visibleForTesting
  static MeetGet667? getOverride;
  @visibleForTesting
  static MeetPost667? postOverride;

  static DateTime? _statusAt;
  static Future<bool>? _statusFlight;
  static bool _hooked = false;
  static final Map<String, Future<PreMeet667>> _acts = <String, Future<PreMeet667>>{};

  @visibleForTesting
  static void resetForTest() {
    enabled.value = false;
    mine.clear();
    convs.clear();
    cards.clear();
    getOverride = null;
    postOverride = null;
    _statusAt = null;
    _statusFlight = null;
    _hooked = false;
    _acts.clear();
  }

  /// Changement de compte ou de profil : rien d'un autre ne reste affiché.
  static void clear() {
    mine.clear();
    convs.clear();
    cards.clear();
    _acts.clear();
  }

  static Future<dynamic> _get(String path) => getOverride != null
      ? getOverride!(path)
      : Get.find<ApiClient>().get('$_root$path', requiresAuth: true);

  static Future<dynamic> _post(String path, Map<String, dynamic> body) => postOverride != null
      ? postOverride!(path, body)
      : Get.find<ApiClient>().post('$_root$path', body: body, requiresAuth: true);

  /// L'interrupteur du serveur, relu au plus toutes les 5 minutes. Une panne
  /// réseau garde la dernière réponse ; un ancien serveur (404) = éteint.
  static Future<bool> ensureEnabled({bool force = false, DateTime? now}) {
    final DateTime t = now ?? DateTime.now();
    if (!force && _statusAt != null && t.difference(_statusAt!).inMinutes < 5) {
      return Future<bool>.value(enabled.value);
    }
    return _statusFlight ??= _readStatus(t).whenComplete(() => _statusFlight = null);
  }

  static Future<bool> _readStatus(DateTime t) async {
    await Future<void>.value(); // la course est posée avant la première réponse
    try {
      final dynamic r = await _get('/status');
      enabled.value = r is Map && r['enabled'] == true;
      _statusAt = t;
      if (enabled.value) {
        _bindSocket();
      } else {
        clear();
      }
    } on ApiException catch (e) {
      if ((e.statusCode ?? 0) == 404) {
        enabled.value = false;
        _statusAt = t;
        clear();
      }
    } catch (_) {/* réseau : on garde ce qu'on sait */}
    return enabled.value;
  }

  static Future<void> loadMine() async {
    if (!await ensureEnabled()) return;
    try {
      final dynamic r = await _get('/mine');
      final List<dynamic> l = r is Map && r['items'] is List ? r['items'] as List : const <dynamic>[];
      mine.assignAll(<PreMeet667>[
        for (final dynamic x in l)
          if (PreMeet667.tryParse(x) != null) PreMeet667.tryParse(x)!,
      ]);
    } on ApiException catch (e) {
      _offIfSaid(e);
    } catch (e) {
      AppLogger.logWarning('rencontre 667 : mes rencontres non lues ($e)');
    }
  }

  static Future<MeetConv667?> loadConversation(String conversationId) async {
    final String id = conversationId.trim();
    if (id.isEmpty || !await ensureEnabled()) return null;
    try {
      final MeetConv667? c = MeetConv667.tryParse(await _get('/conversation/$id'));
      if (c == null) {
        convs.remove(id);
      } else {
        convs[id] = c;
      }
      return c;
    } on ApiException catch (e) {
      _offIfSaid(e);
      // Fil sans propriétaire ni prestataire (deux amis), ou refus : rien.
      if ((e.statusCode ?? 0) == 409 || (e.statusCode ?? 0) == 403 || (e.statusCode ?? 0) == 404) convs.remove(id);
      return null;
    } catch (_) {
      return convs[id]; // réseau : la dernière lecture reste
    }
  }

  static void _offIfSaid(ApiException e) {
    if (serverErrorCodeOf(e) == 'PRE_MEET_OFF') {
      enabled.value = false;
      clear();
    }
  }

  static Future<PreMeet667> propose(
    String conversationId, {
    required String day,
    required String time,
    required int durationMin,
    required String placeLabel,
    double? lat,
    double? lng,
    String note = '',

    /// 676 — « Chez moi » : cette adresse part, sans lieu public ni position.
    String? homeAddress676,
  }) =>
      _once('propose:$conversationId', () async {
        final dynamic r = await _post('/conversation/$conversationId', <String, dynamic>{
          'day': day,
          'time': time,
          'durationMin': durationMin,
          if (homeAddress676 != null) ...<String, dynamic>{
            'placeKind': 'home',
            'homeAddress': homeAddress676.trim(),
          } else ...<String, dynamic>{
            'placeLabel': placeLabel.trim(),
            if (lat != null && lng != null) 'lat': lat,
            if (lat != null && lng != null) 'lng': lng,
          },
          if (note.trim().isNotEmpty) 'note': note.trim(),
        });
        return _done(r, conversationId);
      });

  /// accept | decline | cancel | reschedule | outcome
  static Future<PreMeet667> act(PreMeet667 m, String action, [Map<String, dynamic> body = const <String, dynamic>{}]) =>
      _once('${m.id}:act', () async {
        try {
          return await _done(await _post('/${m.id}/$action', body), m.conversationId);
        } on ApiException {
          // Refus : l'autre a peut-être répondu entre-temps, on relit.
          if (m.conversationId.isNotEmpty) unawaited(loadConversation(m.conversationId));
          unawaited(loadMine());
          rethrow;
        }
      });

  /// Double appui : le second rejoint le premier, un seul envoi.
  static Future<PreMeet667> _once(String key, Future<PreMeet667> Function() run) {
    final Future<PreMeet667>? flying = _acts[key];
    if (flying != null) return flying;
    final Future<PreMeet667> f = run();
    _acts[key] = f;
    f.then((_) {}, onError: (_) {}).whenComplete(() {
      if (identical(_acts[key], f)) _acts.remove(key);
    });
    return f;
  }

  static Future<PreMeet667> _done(dynamic r, String conversationId) async {
    final PreMeet667? m = PreMeet667.tryParse(r is Map ? r['meet'] : null);
    if (m == null) throw ApiException('meet response', statusCode: 500);
    final String cid = m.conversationId.isNotEmpty ? m.conversationId : conversationId;
    final MeetConv667? was = convs[cid];
    if (was != null) {
      convs[cid] = MeetConv667(
        side: was.side,
        canPropose: m.closed,
        tz: was.tz,
        meet: m,
        context: was.context,
        postId: was.postId,
      );
    }
    unawaited(loadConversation(cid));
    unawaited(loadMine());
    return m;
  }

  // ── temps réel ───────────────────────────────────────────────────────────
  static void _bindSocket() {
    if (_hooked || !Get.isRegistered<SocketService>()) return;
    _hooked = true;
    final SocketService svc = Get.find<SocketService>();
    svc.addOnConnectedHook(() {
      final s = svc.socket;
      if (s == null) return;
      s.off('premeet667:update', onSocketUpdate);
      s.on('premeet667:update', onSocketUpdate);
      if (enabled.value) unawaited(loadMine()); // ce qui a changé pendant la coupure
    });
  }

  /// `premeet667:update` {conversationId, messageId, metadata, body}.
  static void onSocketUpdate(dynamic raw) {
    try {
      if (raw is! Map) return;
      final String cid = _s(raw['conversationId']);
      final String mid = _s(raw['messageId']);
      final dynamic md = raw['metadata'];
      if (mid.isNotEmpty && md is Map) cards[mid] = Map<String, dynamic>.from(md);
      if (cid.isNotEmpty && convs.containsKey(cid)) unawaited(loadConversation(cid));
      unawaited(loadMine());
    } catch (e) {
      AppLogger.logError('premeet667:update', error: e);
    }
  }
}

/// Rangement pour l'accueil : une seule carte, la plus utile. Pure.
///   1. on attend MA réponse ; 2. elle est passée et je n'ai rien dit ;
///   3. la prochaine confirmée ; 4. celle qui attend l'autre.
PreMeet667? pickHomeMeet667(Iterable<PreMeet667> all) {
  final List<PreMeet667> l = all.toList()..sort((a, b) => a.startAt.compareTo(b.startAt));
  for (final bool Function(PreMeet667) test in <bool Function(PreMeet667)>[
    (m) => m.myTurn,
    (m) => m.after && m.canOutcome,
    (m) => m.accepted && !m.after,
    (m) => m.open,
  ]) {
    for (final PreMeet667 m in l) {
      if (test(m)) return m;
    }
  }
  return null;
}
