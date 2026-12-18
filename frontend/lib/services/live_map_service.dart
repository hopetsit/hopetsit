import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
// v23.1.294 — AndroidSettings.foregroundNotificationConfig pour garder le GPS
// vivant en arrière-plan (foreground service + notif persistante). Les
// permissions FOREGROUND_SERVICE(_LOCATION) + ACCESS_BACKGROUND_LOCATION sont
// déjà dans AndroidManifest.xml.
import 'package:geolocator_android/geolocator_android.dart' as gloc_android;
import 'package:geolocator_apple/geolocator_apple.dart' as gloc_apple;
import 'package:get/get.dart';
import 'package:get_storage/get_storage.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:hopetsit/views/map/widgets/pawmap_follow612.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_config.dart';
import 'package:hopetsit/data/network/secure_token_store.dart';
import 'package:hopetsit/services/live_tracking_bg.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/services/socket_service.dart';
import 'package:hopetsit/utils/storage_keys.dart';

/// Single friend's live position — used to drive the PawMap "friends layer".
class FriendPosition {
  final String userId;
  final String role;
  final double latitude;
  final double longitude;
  final DateTime at;
  final String city;
  // v565 — contrat §8 : le serveur garde la DERNIÈRE position 24 h et
  // renvoie `lastSeenAt` + `stale` (true si > 3 min). On les garde pour
  // afficher « actif / signal perdu · vu il y a X » chez les amis.
  final DateTime? lastSeenAt;
  final bool stale;

  /// v584 (25/09) — un PARTAGE est actif chez cet ami (session en cours).
  /// Sans partage, sa position n'est qu'un « vu il y a X » : jamais « en
  /// direct », jamais de suivi proposé.
  final bool sharing;

  /// v589 — tous les ids de profil de cette personne (envoyés par le
  /// serveur) : une personne = UN rond, même quand sa position arrive sous
  /// l'id d'un autre de ses profils.
  final List<String> personIds;

  /// v599 — nom et photo envoyés par le serveur avec la position : le rond
  /// du direct n'attend plus la liste d'amis (prestataire d'une réservation,
  /// contact ouvert depuis le chat → rond vide « Po de la Isla », 28/09).
  final String name;
  final String avatar;

  const FriendPosition({
    required this.userId,
    required this.role,
    required this.latitude,
    required this.longitude,
    required this.at,
    this.city = '',
    this.lastSeenAt,
    this.stale = false,
    this.sharing = false,
    this.personIds = const <String>[],
    this.name = '',
    this.avatar = '',
  });

  factory FriendPosition.fromJson(Map<String, dynamic> j, {DateTime? now}) {
    final at = DateTime.tryParse(j['at']?.toString() ?? '') ?? DateTime.now();
    // v587 (25/09) — Daniel : « le direct ne marche pas, je vois suspendu ».
    // L'âge du dernier signe de vie était calculé avec l'HEURE DU TÉLÉPHONE
    // contre un horodatage du SERVEUR : un téléphone en avance de 2 min
    // voyait un direct bien vivant « signal perdu ». Le serveur v587 envoie
    // `ageMs` (âge mesuré chez lui) : on le rapporte à l'heure locale.
    final ageMs = (j['ageMs'] as num?)?.toInt();
    final DateTime? seen = ageMs != null
        ? (now ?? DateTime.now()).subtract(Duration(milliseconds: ageMs))
        : DateTime.tryParse(j['lastSeenAt']?.toString() ?? '');
    return FriendPosition(
      userId: j['userId']?.toString() ?? '',
      role: (j['role'] as String?) ?? '',
      latitude: ((j['lat'] as num?) ?? 0).toDouble(),
      longitude: ((j['lng'] as num?) ?? 0).toDouble(),
      at: at,
      city: (j['city'] as String?) ?? '',
      lastSeenAt: seen ?? at,
      stale: j['stale'] == true,
      // Serveur v584 : `sharing` explicite. Un serveur plus ancien (v583) ne
      // le renvoie pas : on retombe sur son `stale` (false = signal < 3 min,
      // donc un partage réellement actif) — jamais sur une position de profil.
      sharing: j.containsKey('sharing') ? j['sharing'] == true : j['stale'] == false,
      personIds: <String>[
        if (j['personIds'] is List)
          for (final e in (j['personIds'] as List))
            if ((e ?? '').toString().isNotEmpty) e.toString(),
      ],
      name: (j['name'] ?? '').toString().trim(),
      avatar: (j['avatar'] ?? '').toString().trim(),
    );
  }

  /// v565 — dernier signe de vie connu (position ou battement).
  DateTime get seenAt => lastSeenAt ?? at;

  /// v565 — « signal perdu » : le serveur le dit (`stale`) OU aucun signe de
  /// vie depuis plus de 3 min (même seuil que le serveur, calculé en local
  /// pour rester juste entre deux rafraîchissements).
  bool get isStale =>
      stale || DateTime.now().difference(seenAt) > const Duration(minutes: 3);

  /// v584 (25/09) — état VRAI du direct, même règle que le serveur
  /// (`utils/liveState.js`), recalculée en local entre deux rafraîchissements.
  FriendLiveState get liveState => friendLiveState(
        sharing: sharing,
        seenAt: seenAt,
        now: DateTime.now(),
      );

  /// « En direct » : partage actif ET signe de vie < 2 min.
  bool get isLive => liveState == FriendLiveState.live;

  /// « Signal perdu » : partage actif, muet depuis 2 à 10 min.
  bool get isLost => liveState == FriendLiveState.lost;

  FriendPosition copyWith({
    double? latitude,
    double? longitude,
    DateTime? at,
    String? city,
    DateTime? lastSeenAt,
    bool? stale,
    bool? sharing,
    String? userId,
    List<String>? personIds,
    String? name,
    String? avatar,
  }) =>
      FriendPosition(
        userId: userId ?? this.userId,
        role: role,
        latitude: latitude ?? this.latitude,
        longitude: longitude ?? this.longitude,
        at: at ?? this.at,
        city: city ?? this.city,
        lastSeenAt: lastSeenAt ?? this.lastSeenAt,
        stale: stale ?? this.stale,
        sharing: sharing ?? this.sharing,
        personIds: personIds ?? this.personIds,
        name: name ?? this.name,
        avatar: avatar ?? this.avatar,
      );

  /// Tous les ids connus de la personne (l'id de la position compris).
  Set<String> get allIds => <String>{
        if (userId.isNotEmpty) userId.trim().toLowerCase(),
        for (final x in personIds)
          if (x.isNotEmpty) x.trim().toLowerCase(),
      };
}

/// v589 — Daniel : « je vois la même personne à deux endroits différents ».
/// Clé sous laquelle ranger [fp] : celle d'une position DÉJÀ connue de la
/// même personne (ids en commun), sinon son propre id. Pure, testée.
String friendPositionKey(Map<String, FriendPosition> current, FriendPosition fp) {
  final ids = fp.allIds;
  if (current.containsKey(fp.userId)) return fp.userId;
  for (final e in current.entries) {
    if (e.value.allIds.any(ids.contains) ||
        ids.contains(e.key.trim().toLowerCase())) {
      return e.key;
    }
  }
  return fp.userId;
}

/// Fusion des ids connus de la personne (ancienne + nouvelle position).
List<String> mergedPersonIds(FriendPosition? a, FriendPosition b) => <String>{
      ...?a?.personIds,
      ...b.personIds,
      if (a != null && a.userId.isNotEmpty) a.userId,
      if (b.userId.isNotEmpty) b.userId,
    }.toList();

/// v584 (25/09) — les trois états d'un ami sur la carte.
enum FriendLiveState { live, lost, seen }

const Duration kFriendLiveFresh = Duration(minutes: 2);
const Duration kFriendLiveLost = Duration(minutes: 10);

/// Règle PURE (testée) : « en direct » = partage actif ET < 2 min ; « signal
/// perdu » = partage actif, 2 à 10 min ; sinon « vu il y a X ».
FriendLiveState friendLiveState({
  required bool sharing,
  required DateTime? seenAt,
  required DateTime now,
}) {
  if (!sharing || seenAt == null) return FriendLiveState.seen;
  final age = now.difference(seenAt);
  if (age <= kFriendLiveFresh) return FriendLiveState.live;
  if (age <= kFriendLiveLost) return FriendLiveState.lost;
  return FriendLiveState.seen;
}

/// v587 — un événement `map:friend-position` reçu à [receivedAt] : c'est la
/// preuve d'un partage actif, et son signe de vie est l'heure de RÉCEPTION
/// (jamais l'horodatage du serveur comparé à l'horloge du téléphone). Pure,
/// testée.
FriendPosition applyLiveEvent(FriendPosition fp, DateTime receivedAt) =>
    fp.copyWith(stale: false, lastSeenAt: receivedAt, sharing: true);

/// v590 — tracé de balade (handoff design §5) : ajoute [p] si l'on a bougé
/// d'au moins [minM] mètres, garde les [max] derniers points. Pure, testée.
List<LatLng> appendTrailPoint(List<LatLng> trail, LatLng p,
    {int max = 240, double minM = 8}) {
  if (trail.isNotEmpty) {
    final last = trail.last;
    final d = Geolocator.distanceBetween(
        last.latitude, last.longitude, p.latitude, p.longitude);
    if (d < minM) return trail;
  }
  final out = <LatLng>[...trail, p];
  return out.length > max ? out.sublist(out.length - max) : out;
}

/// 641 — précision demandée au GPS pendant MON direct. Hors panne : la
/// meilleure (`best`), comme le bouton « Ma position » hors direct — avant,
/// le direct demandait `high` (≈ 10 m sur iPhone), donc MOINS que hors
/// direct. Android : `high` et `best` sont le même réglage. Mode dégradé
/// (flux en panne) : précision basse, inchangé.
LocationAccuracy liveGpsAccuracy641({required bool degraded}) =>
    degraded ? LocationAccuracy.low : LocationAccuracy.best;

/// 641 — distance mini (m) entre deux points du flux GPS (inchangée).
int liveGpsDistanceFilter641({required bool degraded}) => degraded ? 100 : 5;

/// v590 — tracé renvoyé par le serveur : [[lat, lng], …].
List<LatLng> parseTrail(dynamic raw) {
  if (raw is! List) return const <LatLng>[];
  final out = <LatLng>[];
  for (final e in raw) {
    if (e is List && e.length >= 2 && e[0] is num && e[1] is num) {
      out.add(LatLng((e[0] as num).toDouble(), (e[1] as num).toDouble()));
    }
  }
  return out;
}

/// v565 — durées de partage proposées au démarrage (contrat §8).
/// Défaut : jusqu'à l'arrêt manuel.
enum LiveShareDuration { oneHour, fourHours, untilStop }

extension LiveShareDurationApi on LiveShareDuration {
  /// Valeur envoyée au serveur (`duration` de POST /friends/live-position).
  String get apiValue {
    switch (this) {
      case LiveShareDuration.oneHour:
        return '1h';
      case LiveShareDuration.fourHours:
        return '4h';
      case LiveShareDuration.untilStop:
        return 'until_stop';
    }
  }

  Duration? get length {
    switch (this) {
      case LiveShareDuration.oneHour:
        return const Duration(hours: 1);
      case LiveShareDuration.fourHours:
        return const Duration(hours: 4);
      case LiveShareDuration.untilStop:
        return null;
    }
  }

  static LiveShareDuration fromApi(String? v) {
    switch (v) {
      case '1h':
        return LiveShareDuration.oneHour;
      case '4h':
        return LiveShareDuration.fourHours;
      default:
        return LiveShareDuration.untilStop;
    }
  }
}

/// v565 — état RÉEL de mon partage, affiché dans le bandeau PawMap.
///   off    : je ne partage pas
///   active : positions livrées (socket vivante, ou battement HTTP passé)
///   lost   : socket coupée ET dernier battement HTTP en échec (ou GPS muet)
enum LiveShareStatus { off, active, lost }


/// Bridges the socket layer with the PawMap UI:
///   - Emits `map:identify` after connection so backend knows who we are.
///   - Emits `map:position-update` when we want to broadcast our location.
///   - Listens to `map:friend-position` / `map:friend-offline` and keeps a
///     reactive map of `userId → FriendPosition` that the UI can observe.
///
/// This service is a GetX service so we can inject it once at app boot and
/// have the subscription outlive individual screens.
/// v589 — décision prise à la lecture de `GET /friends/live-state`.
///   · arrêté par la personne (n'importe quel appareil) alors que CE
///     téléphone diffuse → on coupe ici ;
///   · direct actif alors que ce téléphone ne diffuse pas → « autre téléphone ».
/// Un direct simplement absent (serveur redémarré, session RAM perdue) ne
/// coupe JAMAIS le téléphone qui diffuse : seul un arrêt voulu le fait.
class LiveStateDecision {
  const LiveStateDecision(
      {required this.stopLocal, required this.elsewhere, this.ownOrphan = false});
  final bool stopLocal;
  final bool elsewhere;

  /// 632 — le serveur tient encore une balade de CE téléphone alors qu'il ne
  /// diffuse plus : à refermer (arrêt renvoyé), jamais « autre téléphone ».
  final bool ownOrphan;
}

LiveStateDecision liveStateDecision(Map<String, dynamic> state,
    {required bool broadcasting, DateTime? localStartedAt, String? myDeviceId}) {
  final bool active = state['active'] == true;
  final bool stopped = state['stopped'] == true;
  if (broadcasting) {
    // Un arrêt ANTÉRIEUR à mon démarrage ici est périmé : je viens de relancer
    // le direct et le serveur n'a pas encore reçu ma première position.
    final DateTime? stoppedAt =
        DateTime.tryParse((state['stoppedAt'] ?? '').toString());
    final bool fresh = stoppedAt != null &&
        (localStartedAt == null || stoppedAt.isAfter(localStartedAt));
    return LiveStateDecision(
        stopLocal: stopped && !active && fresh, elsewhere: false);
  }
  // 632 (PAM, 01/11) — Daniel : « En direct · autre téléphone » alors qu'il
  // n'était en direct sur AUCUN autre téléphone. La session serveur peut être
  // celle de CE téléphone (arrêt perdu sur un réseau faible, app relancée) :
  // ce n'est pas « ailleurs ». Appareil inconnu (serveur ≤ 631) = ailleurs.
  if (active && pawLiveSessionIsThisDevice632(state['deviceId'], myDeviceId)) {
    return const LiveStateDecision(stopLocal: false, elsewhere: false, ownOrphan: true);
  }
  return LiveStateDecision(stopLocal: false, elsewhere: active);
}

/// 632 — la session serveur est tenue par CE téléphone (même identifiant
/// d'appareil 611, non vide). Pure, testée.
bool pawLiveSessionIsThisDevice632(Object? serverDeviceId, String? myDeviceId) {
  final a = (serverDeviceId ?? '').toString().trim();
  final b = (myDeviceId ?? '').trim();
  return a.isNotEmpty && a == b;
}

/// 632 (PAM, 01/11) — Daniel (vidéo 2, 14 h 03) : « En balade » retombait en
/// « Connexion… » au premier envoi raté en pleine marche (réseau mobile
/// faible). Une Balade CONFIRMÉE par le serveur le reste tant qu'un envoi a
/// réussi depuis moins de [kLiveConfirmGrace632] ; au-delà, l'écran redit
/// honnêtement « Connexion… ». Un refus explicite (`ignored`) coupe tout de
/// suite. Pure, testée.
const Duration kLiveConfirmGrace632 = Duration(seconds: 90);

bool pawLiveStillConfirmed632({
  required DateTime? lastOkAt,
  required DateTime now,
  Duration grace = kLiveConfirmGrace632,
}) {
  if (lastOkAt == null) return false;
  return now.difference(lastOkAt) <= grace;
}

/// 632 — délais des nouveaux essais de l'ARRÊT (« offline ») quand le réseau
/// ne passe pas : avant 3 essais en 18 s, puis plus rien — la balade restait
/// ouverte côté serveur et le téléphone se voyait « en direct ailleurs ».
const List<int> kLiveOfflineRetrySeconds632 = <int>[3, 6, 10, 20, 40, 60, 90];

/// 632 (contrôle ZOE) — corps de l'arrêt : l'appareil qui l'envoie, et
/// `onlyIfMine` quand il ne doit pas couper la balade d'un autre téléphone.
Map<String, dynamic> pawLiveOfflineBody632({String? deviceId, bool onlyIfMine = false}) =>
    <String, dynamic>{
      'offline': true,
      if (deviceId != null && deviceId.trim().isNotEmpty) 'deviceId': deviceId.trim(),
      if (onlyIfMine) 'onlyIfMine': true,
    };

/// v604 — Daniel (30/09) : « Balade arrêter reste en direct ». Juste après
/// un arrêt fait ICI, le serveur peut encore dire « actif » quelques
/// secondes (événement `map:self-live` de mon propre démarrage arrivé en
/// retard, battement HTTP parti avant l'arrêt, position socket en cours de
/// traitement) : l'app affichait alors « en direct sur un autre téléphone »
/// (pilule, drapeau Balade et chat restaient verts). Un état serveur « actif »
/// est ignoré s'il arrive moins de [kLiveStopGrace] après mon arrêt, ou s'il
/// décrit une session commencée AVANT mon arrêt (au plus 2 min après).
const Duration kLiveStopGrace = Duration(seconds: 20);

/// 631 — heure de début de MA balade : un départ voulu commence MAINTENANT ;
/// seule la reprise d'une session persistée (app relancée pendant une balade)
/// garde le début enregistré. Avant, un `kBgLiveActive` resté à vrai faisait
/// hériter un vieux début, et un arrêt serveur plus récent que ce vieux début
/// coupait la balade neuve (« Direct arrêté depuis ton autre téléphone »).
DateTime pawLiveSessionStart631({
  required bool resume,
  required int? storedStartMs,
  required DateTime now,
}) {
  if (resume && storedStartMs != null && storedStartMs > 0) {
    return DateTime.fromMillisecondsSinceEpoch(storedStartMs);
  }
  return now;
}

bool liveActiveIsStaleAfterStop({
  required DateTime? localStopAt,
  required DateTime now,
  DateTime? serverStartedAt,
}) {
  if (localStopAt == null) return false;
  final since = now.difference(localStopAt);
  if (since < kLiveStopGrace) return true;
  if (since < const Duration(minutes: 2) &&
      serverStartedAt != null &&
      serverStartedAt.isBefore(localStopAt)) {
    return true;
  }
  return false;
}

/// v604 — double appui : un départ demandé moins de 1,5 s après un arrêt
/// est ignoré (le 2e appui d'un double-tap ne relance pas le direct).
const Duration kLiveRestartDebounce = Duration(milliseconds: 1500);

/// v605 — une position « en direct » que le serveur ne liste plus doit
/// s'éteindre : vraie si elle est encore live/lost et que son dernier signe
/// de vie a plus de [grace]. Pure, testée.
bool pawLiveEntryVanished(FriendPosition fp, DateTime now,
    {Duration grace = const Duration(seconds: 30)}) {
  if (fp.liveState == FriendLiveState.seen) return false;
  return now.difference(fp.seenAt) > grace;
}

/// v605 — prénoms des suiveurs envoyés par le serveur (liste de chaînes ou
/// d'objets `{name}`). Pure.
/// 610 (PAM, 04/10) — une personne qui suit MON direct (serveur ≥ 610 :
/// `/friends/live-state` → `followerList`, `map:followers` → `list`).
class PawFollower610 {
  const PawFollower610({
    required this.id,
    required this.name,
    this.avatar = '',
    this.role = 'owner',
    this.since,
    this.isFriend = false,
  });
  final String id;
  final String name;
  final String avatar;
  final String role;
  final DateTime? since;
  final bool isFriend;
}

/// Lecture tolérante de la liste des suiveurs (ancien serveur : vide).
List<PawFollower610> parseFollowerList610(dynamic raw) {
  if (raw is! List) return const <PawFollower610>[];
  final out = <PawFollower610>[];
  final seen = <String>{};
  for (final e in raw) {
    if (e is! Map) continue;
    final id = (e['id'] ?? '').toString().trim();
    final name = (e['name'] ?? '').toString().trim();
    if (id.isEmpty || name.isEmpty || !seen.add(id)) continue;
    out.add(PawFollower610(
      id: id,
      name: name,
      avatar: (e['avatar'] ?? '').toString(),
      role: (e['role'] ?? 'owner').toString(),
      since: DateTime.tryParse((e['since'] ?? '').toString())?.toLocal(),
      isFriend: e['isFriend'] == true,
    ));
  }
  return out;
}

List<String> parseFollowerNames(dynamic raw) {
  if (raw is! List) return const <String>[];
  final out = <String>[];
  for (final e in raw) {
    final n = e is Map ? (e['name'] ?? '').toString() : (e ?? '').toString();
    if (n.trim().isNotEmpty) out.add(n.trim());
  }
  return out;
}

/// v605 — état du bouton Balade (barre de droite) = le tableau de bord du
/// direct. Noir = rien ; vert = je partage ; violet = je suis quelqu'un sans
/// partager ; vert + pastille violette = les deux.
enum PawLiveButtonState { off, sharing, following, both }

PawLiveButtonState pawLiveButtonState(
    {required bool meLive, required bool following}) {
  if (meLive && following) return PawLiveButtonState.both;
  if (meLive) return PawLiveButtonState.sharing;
  if (following) return PawLiveButtonState.following;
  return PawLiveButtonState.off;
}

class LiveMapService extends GetxService {
  LiveMapService({GetStorage? storage}) : _storage = storage ?? GetStorage();

  final GetStorage _storage;

  /// userId → latest FriendPosition from the socket
  final RxMap<String, FriendPosition> friendPositions =
      <String, FriendPosition>{}.obs;

  /// v590 — tracés de balade : ceux des amis (clé = celle de
  /// [friendPositions]) et le mien pendant que je suis en direct.
  final RxMap<String, List<LatLng>> friendTrails =
      <String, List<LatLng>>{}.obs;
  final RxList<LatLng> myTrail = <LatLng>[].obs;

  /// Has the user agreed to broadcast their position at all.
  final RxBool broadcasting = false.obs;

  /// v589 — mon direct tourne sur un AUTRE de mes téléphones (lu sur le
  /// serveur : `GET /friends/live-state`, puis `map:self-live`). Ce téléphone
  /// ne diffuse pas, mais la pilule le dit au lieu d'afficher « Direct » éteint.
  final RxBool liveElsewhere = false.obs;

  /// 631 (PAM) — depuis quand mon direct tourne sur mon AUTRE téléphone
  /// (`/friends/live-state` → `startedAt`, `map:self-live` → `at`) : la
  /// feuille « En direct » le montre au lieu d'un simple « autre téléphone ».
  final Rxn<DateTime> elsewhereSince = Rxn<DateTime>();

  /// v589 — nombre de personnes qui suivent MON direct (jamais leurs noms).
  final RxInt myFollowers = 0.obs;

  // ─── v604 — UNE seule vérité par personne et par sens ────────────────────
  // Lue par la pilule Direct, le bouton / drapeau Balade, la feuille, le
  // bouton « Suivre / Arrêter de suivre » de la carte ET l'en-tête du chat.
  //   · je diffuse          → [meLive] (ce téléphone OU un autre des miens)
  //   · il diffuse          → [isFriendLive] (couche amis, état serveur)
  //   · je le suis          → [followingUserId] / [isFollowing]
  //   · il me suit          → [myFollowers] (nombre seulement, jamais les noms)
  // Les deux sens sont indépendants : arrêter MON direct ne touche pas à qui
  // je suis ; arrêter de suivre quelqu'un ne touche pas à mon direct.

  /// Je diffuse (ici ou sur un autre de mes appareils).
  final RxBool meLive = false.obs;

  /// Personne dont je suis le direct sur la carte (null = personne).
  final RxnString followingUserId = RxnString();

  /// Heure de mon dernier arrêt fait sur CE téléphone.
  DateTime? _localStopAt;
  DateTime? get localStopAt => _localStopAt;
  bool _staleOfflineResent = false;

  /// Arrêt fait il y a moins de [kLiveRestartDebounce] (anti double-appui).
  bool get justStopped {
    final t = _localStopAt;
    return t != null && DateTime.now().difference(t) < kLiveRestartDebounce;
  }

  /// Personnes dont j'ai volontairement arrêté le suivi : la carte ne les
  /// re-suit plus d'elle-même (onglet PawMap « un seul ami en balade »).
  final Set<String> followDeclined = <String>{};

  /// v605 — Daniel : « après avoir arrêté le suivi, le pop-up Suivre le
  /// direct sort ». Une personne lâchée n'est plus JAMAIS reproposée tant
  /// qu'elle n'a pas relancé une NOUVELLE session de direct : sa session
  /// d'alors doit d'abord finir (`map:friend-offline`, ou le serveur ne la
  /// dit plus en partage), puis un nouveau direct arriver.
  final Set<String> _declinedSessionEnded = <String>{};

  /// v605 — je lâche [userId] (tous ses ids connus) : plus de re-suivi
  /// automatique ni de proposition pour la session en cours.
  void declineFollow(String userId, {Iterable<String> personIds = const []}) {
    for (final id in <String>{userId, ...personIds}) {
      final k = id.trim().toLowerCase();
      if (k.isEmpty) continue;
      followDeclined.add(k);
      if (id != k) followDeclined.add(id);
      _declinedSessionEnded.remove(k);
    }
  }

  /// v605 — cette personne a-t-elle été lâchée (session en cours) ?
  bool isFollowDeclined(FriendPosition fp) {
    for (final id in <String>{fp.userId, ...fp.personIds, ...fp.allIds}) {
      if (followDeclined.contains(id) ||
          followDeclined.contains(id.trim().toLowerCase())) {
        return true;
      }
    }
    return false;
  }

  /// v605 — suivi de la session de direct d'une personne lâchée : fin de
  /// session notée, puis au 1er direct d'une NOUVELLE session la personne
  /// redevient proposable.
  void _trackDeclinedSession(FriendPosition fp, {required bool live}) {
    if (!isFollowDeclined(fp)) return;
    final ids = <String>{
      for (final id in <String>{fp.userId, ...fp.personIds})
        if (id.trim().isNotEmpty) id.trim().toLowerCase(),
    };
    if (!live) {
      _declinedSessionEnded.addAll(ids);
      return;
    }
    if (ids.any(_declinedSessionEnded.contains)) {
      for (final id in <String>{fp.userId, ...fp.personIds}) {
        followDeclined.remove(id);
        followDeclined.remove(id.trim().toLowerCase());
      }
      _declinedSessionEnded.removeAll(ids);
    }
  }

  /// v605 — nom / photo / rôle de la personne que je suis (feuille unique
  /// « En direct », pilule, chat).
  final RxString followingName = ''.obs;
  final RxString followingAvatar = ''.obs;
  final RxString followingRole = ''.obs;

  /// v605 — prénoms des personnes qui me suivent, quand le serveur les
  /// envoie (`map:followers` → `names`, `/friends/live-state` →
  /// `followerNames`). Vide = on n'affiche que le nombre.
  final RxList<String> followerNames = <String>[].obs;

  /// 610 — QUI me suit (photo, prénom, depuis quand). Vide = ancien serveur :
  /// on garde le nombre et les prénoms.
  final RxList<PawFollower610> followerList = <PawFollower610>[].obs;

  /// v604 — MON direct est lancé mais ma position ne part plus (GPS muet,
  /// réseau coupé) : contour rouge de la patte du menu. Lit des observables
  /// (à appeler dans un Obx).
  bool get myLiveIsLost =>
      broadcasting.value && liveStatus.value == LiveShareStatus.lost;

  bool isFriendLive(String userId) {
    final p = friendPositions[userId];
    return p != null && p.liveState != FriendLiveState.seen;
  }

  bool isFollowing(String userId) =>
      userId.isNotEmpty && followingUserId.value == userId;

  void _recomputeMeLive() {
    final v = broadcasting.value || liveElsewhere.value;
    if (meLive.value != v) meLive.value = v;
  }

  /// Je commence à suivre [userId] (caméra de la carte collée sur lui).
  void markFollowing(String userId,
      {String name = '', String avatar = '', String role = ''}) {
    if (userId.isEmpty) return;
    followDeclined.remove(userId);
    followDeclined.remove(userId.trim().toLowerCase());
    final fp = friendPositions[userId];
    if (fp != null) {
      for (final id in fp.allIds) {
        followDeclined.remove(id);
      }
    }
    followingName.value = name.isNotEmpty ? name : (fp?.name ?? '');
    followingAvatar.value = avatar.isNotEmpty ? avatar : (fp?.avatar ?? '');
    followingRole.value = role.isNotEmpty ? role : (fp?.role ?? '');
    followingUserId.value = userId;
  }

  /// Fin du suivi. [byUser] = bouton « Arrêter de suivre » : la personne
  /// n'est plus re-suivie automatiquement, et le serveur termine la demande
  /// de suivi dont ELLE est le partageur et MOI le suiveur (ce sens-là
  /// seulement : si elle me suit aussi, son suivi continue).
  Future<void> stopFollowing(String userId, {bool byUser = false}) async {
    if (userId.isEmpty) return;
    if (followingUserId.value == userId) {
      followingUserId.value = null;
      followingName.value = '';
      followingAvatar.value = '';
      followingRole.value = '';
    }
    await followPresence(userId, false);
    if (!byUser) return;
    final fp = friendPositions[userId];
    declineFollow(userId, personIds: fp?.personIds ?? const <String>[]);
    // v605 — « le pin reste vert » : après l'arrêt, le serveur peut ne plus
    // me donner cette personne ; on relit sa liste pour ne pas garder un
    // « direct » fantôme jusqu'à 10 min.
    unawaited(Future<void>.delayed(
        const Duration(milliseconds: 1500), refreshFriendPositions));
    try {
      if (!Get.isRegistered<ApiClient>()) return;
      await Get.find<ApiClient>().post('/friends/follow-stop',
          body: {'targetId': userId}, requiresAuth: true);
    } catch (e) {
      debugPrint('[LiveMap] follow-stop failed: $e');
    }
  }

  /// Un état serveur « actif » est-il le vestige de mon propre arrêt ?
  bool _staleActive({DateTime? serverStartedAt}) {
    final stale = liveActiveIsStaleAfterStop(
      localStopAt: _localStopAt,
      now: DateTime.now(),
      serverStartedAt: serverStartedAt,
    );
    if (stale && !_staleOfflineResent) {
      // Le serveur croit encore au direct : on le lui redit, une fois.
      _staleOfflineResent = true;
      unawaited(_postOfflineHttp(onlyIfMine: true)); // 632
    }
    return stale;
  }

  /// v599 — Daniel (29/09) : « voir qu'un ami est en balade SANS ouvrir le
  /// menu ». Nombre de personnes (amis, famille, prestataire suivi) dont le
  /// direct est vivant ou en « signal perdu » — jamais une simple position
  /// « vue il y a ». Recompté à chaque position reçue et toutes les 30 s
  /// (l'état « seen » arrive aussi par simple écoulement du temps).
  final RxInt liveFriendsCount = 0.obs;

  void recountLiveFriends() {
    var n = 0;
    for (final p in friendPositions.values) {
      if (p.liveState != FriendLiveState.seen) n += 1;
    }
    if (liveFriendsCount.value != n) liveFriendsCount.value = n;
  }

  /// 610 — début de la balade de chaque ami (clé = clé de `friendPositions`),
  /// lu dans `GET /friends/live-positions` (`startedAt`).
  final Map<String, DateTime> friendLiveSince = <String, DateTime>{};

  /// 610 — les personnes en direct (ou signal perdu), triées par prénom.
  List<FriendPosition> get liveFriendList {
    final out = friendPositions.values
        .where((p) => p.liveState != FriendLiveState.seen)
        .toList()
      ..sort((a, b) => a.name.toLowerCase().compareTo(b.name.toLowerCase()));
    return out;
  }

  /// 667 — la personne que je suis est-elle (encore) en direct ?
  bool get isFollowingSomeoneLive {
    final id = (followingUserId.value ?? '').trim().toLowerCase();
    return id.isNotEmpty &&
        liveFriendList.any((p) => p.allIds.any((x) => x.trim().toLowerCase() == id));
  }

  /// L'unique personne en balade, s'il n'y en a qu'une (sinon null).
  FriendPosition? get singleLiveFriend {
    FriendPosition? one;
    for (final p in friendPositions.values) {
      if (p.liveState == FriendLiveState.seen) continue;
      if (one != null) return null;
      one = p;
    }
    return one;
  }

  Timer? _recountTimer;

  /// v589 — je suis le direct de [targetId] (on) / j'arrête (off). Appelé au
  /// début du suivi, toutes les 60 s pendant, et à la fin.
  Future<void> followPresence(String targetId, bool on) async {
    try {
      if (targetId.isEmpty || !Get.isRegistered<ApiClient>()) return;
      await Get.find<ApiClient>().post('/friends/follow-presence',
          body: {'targetId': targetId, 'on': on}, requiresAuth: true);
    } catch (e) {
      debugPrint('[LiveMap] follow-presence failed: $e');
    }
  }

  Timer? _broadcastTicker;
  // v23.1 part 238 — Daniel : "suivre famille sa me donne pas la bonne
  // position". v237 fix utilisait _userPosition mais NE LE RAFRAICHIT
  // PAS pendant le broadcast (le user bouge, la position emise reste
  // l'initiale). FIX : on s'abonne au stream Geolocator continu pendant
  // le broadcast. Chaque mise a jour GPS = nouveau dernier-known stocke,
  // utilise par le ticker 10s + le _emitPosition immediate.
  StreamSubscription<Position>? _gpsSub;
  LatLng? _lastKnownGps;
  bool _hookRegistered = false;

  // v23.1.294 — position GPS live de l'utilisateur, observée par la PawMap pour
  // faire suivre la caméra "à la trace" quand « Me suivre » est actif.
  final Rxn<LatLng> myLivePosition = Rxn<LatLng>();
  /// 611 — précision (m) du dernier point GPS de MA Balade (0 = inconnue) :
  /// tolérance de capture des peluches (vidéo d'Alhama).
  final RxDouble myLiveAccuracy = 0.0.obs;
  // v565 — Daniel (14/09) : « le partage s'arrête tout seul en < 2 h, j'ai
  // rien touché ». Les anciennes causes d'arrêt automatique (cap de session
  // 2 h, session gratuite 30 min, immobilité 30 min) sont SUPPRIMÉES : le
  // partage ne s'arrête plus QUE sur action de l'utilisateur ou à la fin de
  // la durée qu'il a choisie (1 h / 4 h / jusqu'à l'arrêt — contrat §8).
  /// Durée choisie au démarrage de la session.
  final Rx<LiveShareDuration> sessionDuration =
      LiveShareDuration.untilStop.obs;
  /// Échéance de la session (null = jusqu'à l'arrêt manuel).
  final Rxn<DateTime> sessionEndsAt = Rxn<DateTime>();
  /// v587 — début du partage (pilule « En direct · 12 min »), gardé en local
  /// pour survivre à une relance de l'app.
  final Rxn<DateTime> sessionStartedAt = Rxn<DateTime>();
  static const String _kStartedAt = 'bg_live_started_v587';
  /// État réel de mon partage (actif / signal perdu).
  final Rx<LiveShareStatus> liveStatus = LiveShareStatus.off.obs;
  /// Compteur bumpé toutes les 30 s : les Obx qui affichent « vu il y a X »
  /// ou l'état « signal perdu » des amis se rafraîchissent sans nouvel event.
  final RxInt staleTick = 0.obs;
  Timer? _durationTimer;
  Timer? _staleTicker;
  Timer? _refreshTimer;
  Timer? _gpsRetryTimer;
  /// v584 — nouvel essai de branchement socket (voir `attach`).
  Timer? _attachRetry;
  int _attachRetries = 0;
  String? _city;
  DateTime? _lastGpsAt;

  /// 641 — porte des points GPS de MA balade : garde la PRÉCISION du dernier
  /// point retenu, pour qu'un point imprécis (cache du téléphone) ne bloque
  /// plus le vrai point GPS qui suit. Voir [PawGpsGate641].
  final PawGpsGate641 _gpsGate641 = PawGpsGate641();
  DateTime? _lastHttpAt;
  bool _gpsDegraded = false;
  /// Rafraîchissement des positions amis (stale / lastSeenAt) par HTTP.
  static const Duration _refreshEvery = Duration(minutes: 2);
  /// v587 — relecture rapide quand au moins un ami partage.
  static const Duration _refreshFastEvery = Duration(seconds: 30);

  /// v23.1 part 240 — Daniel (3eme tentative) : "personne en live sa marche
  /// toujour pas sa me donne ma geolocalisation au lieu de la geolocalisation
  /// reel de la personne corrige sa sa fais deja 3 fois que je tele dis,
  /// donc le bouton me suivre marcha pas car jai fais les test et apres qd
  /// la personne met voir en live sa lui donne sa geolocalisation au lieu de
  /// la mienne". ROOT CAUSE trouvee : attach() etait UNIQUEMENT appele dans
  /// paw_map_screen.dart. Si user ne visite jamais PawMap → map:identify
  /// jamais emis → backend rejette map:position-update (cf mapSocket.js
  /// L122 `if (!identity) return;`) → broadcast silencieusement no-op.
  ///
  /// FIX : on enregistre attach() en hook onConnected du SocketService.
  /// Comme ca des que la socket connect (boot, reconnect background→fg,
  /// network hiccup), on emet map:identify automatiquement. Idempotent
  /// grace aux .off() avant .on() dans attach().
  @override
  void onInit() {
    super.onInit();
    // v604 — « je diffuse » : une seule valeur, tenue à jour ici.
    ever<bool>(broadcasting, (_) => _recomputeMeLive());
    ever<bool>(liveElsewhere, (_) => _recomputeMeLive());
    // v599 — point vert sur l'onglet PawMap : recompte à chaque changement
    // de position et toutes les 30 s (fin de direct par écoulement du temps).
    ever<Map<String, FriendPosition>>(friendPositions, (_) => recountLiveFriends());
    _recountTimer?.cancel();
    _recountTimer = Timer.periodic(const Duration(seconds: 30), (_) => recountLiveFriends());
    // v590 — mon tracé suit ma position en direct ; effacé à l'arrêt.
    ever<LatLng?>(myLivePosition, (p) {
      if (p == null) {
        if (myTrail.isNotEmpty) myTrail.clear();
        return;
      }
      final cur = myTrail.toList();
      final next = appendTrailPoint(cur, p);
      if (!identical(next, cur)) myTrail.assignAll(next);
    });
    try {
      final svc = Get.find<SocketService>();
      if (!_hookRegistered) {
        _hookRegistered = true;
        svc.addOnConnectedHook(attach);
        // v23.1.300 — Daniel : "quand je me déco/reco, ça ne se réajoute pas
        // automatiquement". À chaque (re)connexion socket, si je partage ma
        // position, je la ré-émets IMMÉDIATEMENT (sans attendre le ticker 10s)
        // → je réapparais tout de suite chez mes amis/famille. attach() (hook
        // précédent, même liste, ordre garanti) a déjà ré-émis map:identify.
        svc.addOnConnectedHook(() {
          if (!broadcasting.value) return;
          final pos = _lastKnownGps;
          if (pos != null) _emitPosition(pos);
        });
      }
      // Si la socket est deja connectee, addOnConnectedHook fire le
      // callback immediatement (cf SocketService.addOnConnectedHook).
      // Sinon, tentative defensive d'attach maintenant (no-op si pas
      // de socket — attach() return early).
      if (svc.isConnected) {
        attach();
      }
    } catch (e) {
      debugPrint('[LiveMap] onInit hook failed: $e');
    }
    // 632 — horloge commune des durées de balade.
    // 633 — à la SECONDE : le rond vert affiche les secondes (design de
    // Daniel du 03/11) ; pilule, barre et rond lisent la même horloge.
    _clockTicker?.cancel();
    _clockTicker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (broadcasting.value || liveElsewhere.value) liveNow.value = DateTime.now();
    });
    // v565 — « vu il y a X » et « signal perdu » se recalculent toutes les
    // 30 s même sans nouvel event socket.
    _staleTicker?.cancel();
    _staleTicker = Timer.periodic(const Duration(seconds: 30), (_) {
      staleTick.value++;
    });
    // v565 — session persistée (app relancée après un swipe-kill ou un
    // redémarrage) : on reprend le partage au lieu d'afficher « OFF » alors
    // que le service de fond diffuse encore (cf. bug v532).
    unawaited(_resumePersistedSession());
  }

  /// v565 — reprend une session de partage persistée dans GetStorage si elle
  /// n'est pas échue. Best-effort : sans dernière position GPS connue, on
  /// attend le premier fix du flux (le ticker n'émet rien tant qu'il n'y a
  /// pas de position).
  Future<void> _resumePersistedSession() async {
    try {
      if (broadcasting.value) return;
      if (_storage.read(kBgLiveActive) != true) return;
      final until = (_storage.read(kBgUntil) as num?)?.toInt() ?? 0;
      if (until > 0 && DateTime.now().millisecondsSinceEpoch >= until) {
        // Échue pendant que l'app était fermée : on nettoie proprement.
        stopBroadcasting();
        return;
      }
      LatLng? last;
      try {
        final p = await Geolocator.getLastKnownPosition();
        if (p != null) last = LatLng(p.latitude, p.longitude);
      } catch (_) {/* pas de dernière position */}
      final duration = LiveShareDurationApi.fromApi(
          (_storage.read(kBgDuration) ?? '').toString());
      final city = (_storage.read(kBgCity) ?? '').toString();
      startBroadcasting(
        () => last ?? const LatLng(0, 0),
        city: city.isEmpty ? null : city,
        duration: duration,
        endsAt: until > 0 ? DateTime.fromMillisecondsSinceEpoch(until) : null,
        resume: true, // 631 — la reprise garde son vrai début
      );
      debugPrint('[LiveMap] session persistée reprise (${duration.apiValue})');
    } catch (e) {
      debugPrint('[LiveMap] resume persisted session failed: $e');
    }
  }

  /// v565 — temps restant de la session (null = jusqu'à l'arrêt).
  Duration? get remaining {
    final end = sessionEndsAt.value;
    if (end == null) return null;
    final d = end.difference(DateTime.now());
    return d.isNegative ? Duration.zero : d;
  }

  /// Register socket listeners — idempotent.
  void attach() {
    // v584 (25/09) — Daniel : « les amis n'apparaissent pas sur le
    // téléphone (ils apparaissent sur le site) ». Avant, TOUT ce qui suit
    // — y compris l'hydratation HTTP des positions d'amis — attendait la
    // socket : ouverte avant qu'elle ne soit prête, la carte restait sans
    // aucun ami tant que rien ne bougeait. L'hydratation ne dépend pas de la
    // socket : elle part tout de suite, et on retente `attach()` un peu plus
    // tard pour brancher les événements live dès que la socket existe.
    _hydrateLastKnownPositions();
    final svc = Get.isRegistered<SocketService>() ? Get.find<SocketService>() : null;
    final socket = svc?.socket;
    if (socket == null) {
      debugPrint('[LiveMap] socket not ready yet — positions hydratées par HTTP, nouvel essai dans 3 s');
      _attachRetry?.cancel();
      if (_attachRetries < 10) {
        _attachRetries += 1;
        _attachRetry = Timer(const Duration(seconds: 3), attach);
      }
      return;
    }
    _attachRetries = 0;
    _attachRetry?.cancel();
    _attachRetry = null;

    // Identify on the map channel (separate from chat identify).
    final role = _storage.read<String>(StorageKeys.userRole);
    final profile = _storage.read<Map<String, dynamic>>(StorageKeys.userProfile);
    final userId = profile?['id']?.toString();
    // 607 (PAM) — sans profil local (vu après une réinstallation) on
    // n'identifiait JAMAIS la socket : le serveur jetait toutes mes
    // positions. Le serveur prend l'identité dans le jeton : on s'identifie
    // toujours, avec ce qu'on a.
    socket.emit('map:identify', {
      if (role != null) 'role': role,
      if (userId != null) 'userId': userId,
    });

    // v23.1.351 — Daniel : "à la 1re connexion sur la PawMap, tous les amis/
    // famille doivent apparaître". Avant : friendPositions n'était rempli QUE
    // par les events live map:friend-position → carte vide d'amis tant que
    // LEUR téléphone n'émettait pas. On hydrate maintenant avec la dernière
    // position connue (<24h, mêmes règles d'accès que le live) en un appel.
    _hydrateLastKnownPositions();

    socket.off('map:friend-position');
    socket.on('map:friend-position', (raw) {
      try {
        final map = (raw as Map).cast<String, dynamic>();
        ingestLivePosition(FriendPosition.fromJson(map));
      } catch (e) {
        debugPrint('[LiveMap] friend-position parse error: $e');
      }
    });

    socket.off('map:friend-offline');
    socket.on('map:friend-offline', (raw) {
      try {
        final map = (raw as Map).cast<String, dynamic>();
        final uid = map['userId']?.toString();
        // v584 (25/09) — l'ami a COUPÉ son partage : on garde sa dernière
        // position (« vu il y a X »), mais plus rien de « direct ».
        if (uid != null) {
          // v589 — même personne sous un autre id : on retrouve SA position.
          final probe = FriendPosition(
            userId: uid,
            role: '',
            latitude: 0,
            longitude: 0,
            at: DateTime.now(),
            personIds: <String>[
              if (map['personIds'] is List)
                for (final e in (map['personIds'] as List)) e.toString(),
            ],
          );
          final key = friendPositionKey(friendPositions, probe);
          final cur = friendPositions[key];
          if (cur != null) {
            friendPositions[key] = cur.copyWith(sharing: false, stale: true);
            _trackDeclinedSession(cur, live: false);
          }
        }
      } catch (_) {}
    });

    // v565 — contrat §8 : à l'échéance de la durée choisie, le serveur
    // prévient le DIFFUSEUR (`map:live-session-ended`) : on coupe localement
    // (sans ré-émettre go-offline : le serveur a déjà tout fermé).
    socket.off('map:live-session-ended');
    socket.on('map:live-session-ended', (_) {
      if (!broadcasting.value) return;
      _durationTimer?.cancel();
      _durationTimer = null;
      final wasEnd = sessionEndsAt.value != null;
      stopBroadcasting();
      if (wasEnd) {
        CustomSnackbar.showInfo(
          title: 'v565_live_ended_title'.tr,
          message: 'v565_live_ended_msg'.tr,
        );
      }
    });

    // v589 — mon direct suit la PERSONNE : lancé ou arrêté depuis un autre
    // de mes téléphones, le serveur prévient les autres (`map:self-live`).
    // v589 — nombre de personnes qui suivent mon direct.
    socket.off('map:followers');
    socket.on('map:followers', (raw) {
      try {
        final n = ((raw as Map)['count'] as num?)?.toInt() ?? 0;
        myFollowers.value = n < 0 ? 0 : n;
        followerNames.assignAll(parseFollowerNames(raw['names']));
        followerList.assignAll(parseFollowerList610(raw['list']));
      } catch (_) {/* payload inattendu */}
    });

    socket.off('map:self-live');
    socket.on('map:self-live', (raw) {
      try {
        handleSelfLive611((raw as Map).cast<String, dynamic>());
      } catch (_) {/* payload inattendu */}
    });
    unawaited(syncLiveState());

    // v565 — contrat §6 : présence « en ligne » en temps réel. On retire
    // UNIQUEMENT notre propre handler (d'autres écrans écoutent le même
    // event) avant de le remettre → idempotent à chaque reconnexion.
    socket.off('presence:update', _onPresenceUpdate);
    socket.on('presence:update', _onPresenceUpdate);
  }

  /// v605 — une position EN DIRECT reçue (`map:friend-position`) : rangée
  /// par personne, signe de vie = heure de réception, tracé allongé, et
  /// session suivie pour les personnes lâchées (voir [declineFollow]).
  void ingestLivePosition(FriendPosition fp) {
    // v565 — une position live = signe de vie frais : jamais « stale ».
    // v584 — et c'est la preuve d'un PARTAGE actif.
    // v587 — l'événement arrive EN DIRECT : sa réception EST le signe de
    // vie, mesuré à l'heure du téléphone (avant : `at` du serveur, faux
    // si l'horloge du téléphone dérive, et faux pour un battement qui
    // rejoue une position plus ancienne).
    // v589 — rangée PAR PERSONNE : jamais un second rond.
    final key = friendPositionKey(friendPositions, fp);
    final prev = friendPositions[key];
    final merged = fp.copyWith(
        userId: key,
        personIds: mergedPersonIds(prev, fp),
        // v599 — un serveur qui n'envoie pas encore nom/photo ne les
        // efface pas.
        name: fp.name.isNotEmpty ? fp.name : prev?.name,
        avatar: fp.avatar.isNotEmpty ? fp.avatar : prev?.avatar);
    friendPositions[key] = applyLiveEvent(merged, DateTime.now());
    _trackDeclinedSession(friendPositions[key]!, live: true);
    // v590 — le tracé de l'ami avance avec son direct.
    friendTrails[key] = appendTrailPoint(
        friendTrails[key] ?? const <LatLng>[],
        LatLng(fp.latitude, fp.longitude));
  }

  /// v565 — contrat §6 : `userId → en ligne ?` alimenté par `presence:update`.
  /// La PawMap (fiche membre, marqueurs) lit ici en priorité sur le champ
  /// `isOnline` figé renvoyé au chargement.
  final RxMap<String, bool> presence = <String, bool>{}.obs;

  void _onPresenceUpdate(dynamic raw) {
    try {
      final map = (raw as Map).cast<String, dynamic>();
      final uid = map['userId']?.toString();
      if (uid == null || uid.isEmpty) return;
      presence[uid] = map['online'] == true;
    } catch (_) {/* payload inattendu */}
  }

  /// v565 — en ligne ? (null = inconnu → l'appelant garde sa valeur chargée).
  bool? isOnline(String userId) => presence[userId];

  /// v589 — relit l'état du direct de la PERSONNE sur le serveur (3 profils,
  /// tous appareils) : à l'ouverture, à chaque (re)connexion socket.
  Future<void> syncLiveState() async {
    try {
      if (!Get.isRegistered<ApiClient>()) return;
      final raw = await Get.find<ApiClient>()
          .get('/friends/live-state', requiresAuth: true);
      if (raw is! Map) return;
      myFollowers.value = (raw['followers'] as num?)?.toInt() ?? 0;
      followerNames.assignAll(parseFollowerNames(raw['followerNames']));
      followerList.assignAll(parseFollowerList610(raw['followerList']));
      final d = liveStateDecision(raw.cast<String, dynamic>(),
          broadcasting: broadcasting.value,
          localStartedAt: sessionStartedAt.value,
          myDeviceId: liveDeviceId);
      if (d.stopLocal) {
        _applyRemoteLive(active: false, announce: true);
      } else if (d.ownOrphan) {
        // 632 — ma propre balade, restée ouverte côté serveur : « Direct
        // off » ici, et l'arrêt est renvoyé (sauf si une reprise de balade
        // persistée est en cours sur ce téléphone).
        liveElsewhere.value = false;
        elsewhereSince.value = null;
        if (_storage.read(kBgLiveActive) != true && !_orphanOfflineSent) {
          _orphanOfflineSent = true;
          unawaited(_postOfflineHttp(onlyIfMine: true));
        }
      } else {
        // v604 — un « actif » qui date de mon propre arrêt ne rallume rien.
        final started = DateTime.tryParse((raw['startedAt'] ?? '').toString());
        liveElsewhere.value =
            d.elsewhere && !_staleActive(serverStartedAt: started);
        elsewhereSince.value = liveElsewhere.value ? started : null; // 631
      }
    } catch (e) {
      debugPrint('[LiveMap] live-state failed: $e');
    }
  }

  bool _orphanOfflineSent = false;

  void _applyRemoteLive(
      {required bool active, bool announce = false, DateTime? at, String? deviceId}) {
    if (active) {
      // 632 — mon PROPRE départ (même appareil) n'est jamais « ailleurs ».
      if (pawLiveSessionIsThisDevice632(deviceId, liveDeviceId)) return;
      // Mon propre démarrage revient aussi dans mon salon : rien à faire.
      // v604 — ni un démarrage antérieur à mon arrêt d'ici (événement en
      // retard) : sinon « Balade arrêtée » restait « en direct ».
      if (!broadcasting.value && !_staleActive(serverStartedAt: at)) {
        liveElsewhere.value = true;
        elsewhereSince.value = at ?? DateTime.now(); // 631
      }
      return;
    }
    liveElsewhere.value = false;
    elsewhereSince.value = null; // 631
    if (!broadcasting.value && _storage.read(kBgLiveActive) != true) return;
    stopBroadcasting(notifyServer: false);
    if (announce) {
      CustomSnackbar.showInfo(
        title: 'pawmap587_sig_live_off'.tr,
        message: 'live589_stopped_elsewhere'.tr,
      );
    }
  }

  /// 611 (PAM) — identifiant de CE téléphone pour le direct (voir
  /// `liveDeviceId611`, live_tracking_bg.dart).
  String get liveDeviceId => liveDeviceId611(_storage);

  /// 611 — événement `map:self-live` d'un autre de mes appareils.
  /// `reason: device_takeover` (Cam, 04/10 : « direct bloqué sur l'iPhone
  /// resté à la maison ») : le téléphone qui reprend ignore ses deux
  /// messages ; l'ANCIEN s'arrête sans rien envoyer au serveur (un
  /// « offline » couperait le direct repris), puis voit « direct ailleurs ».
  /// Tout le reste suit le chemin v589/v604 (filtre de l'écho de mon arrêt).
  void handleSelfLive611(Map<String, dynamic> map) {
    final at = DateTime.tryParse((map['at'] ?? '').toString());
    if ((map['reason'] ?? '').toString() != 'device_takeover') {
      _applyRemoteLive(
          active: map['active'] == true,
          announce: true,
          at: at,
          deviceId: (map['deviceId'] ?? '').toString()); // 632
      return;
    }
    final mine = liveDeviceId;
    if (map['active'] == true) {
      if ((map['deviceId'] ?? '').toString() == mine) {
        liveElsewhere.value = false;
        return;
      }
      if (!broadcasting.value) {
        liveElsewhere.value = true;
        elsewhereSince.value = at ?? DateTime.now(); // 631
      }
      return;
    }
    if ((map['keepDeviceId'] ?? '').toString() == mine) return;
    final bool was = broadcasting.value || _storage.read(kBgLiveActive) == true;
    if (!was) return;
    stopBroadcasting(notifyServer: false);
    liveElsewhere.value = true;
    try {
      CustomSnackbar.showInfo(
        title: 'pawmap587_sig_live_off'.tr,
        message: 'pm611_taken_over'.tr,
      );
    } catch (_) {/* pas d'écran (test, arrière-plan) */}
  }

  /// 611 — « Passer en direct sur ce téléphone » : la Balade qui tourne sur
  /// mon autre téléphone passe sur celui-ci (même départ, mêmes suiveurs).
  /// Vrai si le serveur a accepté ; le direct démarre ensuite ici
  /// (`LiveShareStarter.takeOverHere`).
  Future<bool> requestTakeover() async {
    try {
      if (!Get.isRegistered<ApiClient>()) return false;
      final res = await Get.find<ApiClient>().post(
        '/friends/live-takeover',
        body: <String, dynamic>{'deviceId': liveDeviceId},
        requiresAuth: true,
      );
      final ok = res is Map && res['ok'] == true;
      if (ok) liveElsewhere.value = false;
      return ok;
    } catch (e) {
      debugPrint('[LiveMap] takeover failed: $e');
      return false;
    }
  }

  /// v589 — arrêter depuis CE téléphone un direct lancé sur un autre : le
  /// serveur coupe les 3 profils et fait taire le service de fond de l'autre.
  Future<void> stopEverywhere() async {
    liveElsewhere.value = false;
    if (broadcasting.value) {
      stopBroadcasting();
      return;
    }
    // v604 — même garde que l'arrêt local : l'écho « actif » est ignoré.
    _localStopAt = DateTime.now();
    _staleOfflineResent = false;
    await _postOfflineHttp(retriesOnlyIfMine: false); // 632 : arrêt voulu ailleurs
  }

  // v23.1.351 — garde anti-spam : 1 hydratation par session (attach() est
  // ré-appelé à chaque reconnexion socket ; le live prend le relais ensuite).
  bool _hydratedOnce = false;

  /// Hydrate `friendPositions` avec la DERNIÈRE position connue (<24h) de
  /// chaque ami/famille traçable — GET /friends/live-positions (mêmes règles
  /// d'accès que le live : opt-out > famille > PawFollow > partage). On
  /// n'écrase JAMAIS une position live déjà reçue (plus fraîche par nature).
  Future<void> _hydrateLastKnownPositions() async {
    if (_hydratedOnce) return;
    _hydratedOnce = true;
    final ok = await refreshFriendPositions();
    if (!ok) _hydratedOnce = false; // retentera à la prochaine (re)connexion
    // v565 — puis rafraîchissement périodique : `stale` / `lastSeenAt` restent
    // justes même si la socket ne livre plus rien (signal perdu côté ami).
    // v587 — toutes les 30 s dès qu'un ami partage (ou qu'on en suit un) :
    // si la socket ne livre rien, la relecture garde l'ami « en direct »
    // (seuil 2 min) au lieu de le faire clignoter en « signal perdu » ;
    // sinon toutes les 2 min comme avant.
    _refreshTimer?.cancel();
    var ticks = 0;
    _refreshTimer = Timer.periodic(_refreshFastEvery, (_) {
      ticks += 1;
      final fast = friendPositions.values.any((p) => p.sharing);
      if (fast || ticks % (_refreshEvery.inSeconds ~/ _refreshFastEvery.inSeconds) == 0) {
        unawaited(refreshFriendPositions());
      }
    });
  }

  /// v565 — GET /friends/live-positions : fusionne `stale` + `lastSeenAt`
  /// dans les positions connues, sans jamais reculer une position plus
  /// fraîche reçue par la socket. Renvoie false en cas d'échec réseau.
  Future<bool> refreshFriendPositions() async {
    try {
      if (!Get.isRegistered<ApiClient>()) return false;
      final r = await Get.find<ApiClient>()
          .get('/friends/live-positions', requiresAuth: true);
      final list = (r is Map && r['positions'] is List)
          ? r['positions'] as List
          : const [];
      final seenKeys = <String>{};
      for (final item in list) {
        if (item is! Map) continue;
        final raw = FriendPosition.fromJson(item.cast<String, dynamic>());
        if (raw.userId.isEmpty) continue;
        seenKeys.add(friendPositionKey(friendPositions, raw));
        // v589 — rangée PAR PERSONNE (voir friendPositionKey).
        final key = friendPositionKey(friendPositions, raw);
        final cur = friendPositions[key];
        // v590 — tracé de la balade renvoyé par le serveur (session en
        // direct) : il fait foi ; vide = plus de balade en cours.
        if (item['trail'] is List) {
          final t = parseTrail(item['trail']);
          if (t.isEmpty) {
            friendTrails.remove(key);
          } else {
            friendTrails[key] = t;
          }
        }
        // 610 — « en balade · 12 min » dans la liste de la patte verte.
        final since = DateTime.tryParse(item['startedAt']?.toString() ?? '');
        if (since != null) {
          friendLiveSince[key] = since.toLocal();
        } else if (raw.liveState == FriendLiveState.seen) {
          friendLiveSince.remove(key);
        }
        final fp = raw.copyWith(
            userId: key, personIds: mergedPersonIds(cur, raw));
        if (cur == null) {
          friendPositions[key] = fp;
        } else if (!fp.at.isBefore(cur.at)) {
          friendPositions[key] = fp; // serveur au moins aussi frais
        } else {
          // live plus frais : on ne garde du serveur que l'état de session.
          friendPositions[key] = cur.copyWith(
            personIds: fp.personIds,
            stale: fp.stale && cur.isStale,
            lastSeenAt: fp.seenAt.isAfter(cur.seenAt) ? fp.seenAt : cur.seenAt,
            // v584 — le serveur fait foi sur « partage actif ou non ».
            sharing: fp.sharing,
          );
        }
      }
      // v605 — « le pin reste vert » : une personne que le serveur ne me
      // donne PLUS (suivi arrêté, partage coupé, droit retiré) ne peut pas
      // rester « en direct » chez moi jusqu'à 10 min. Seulement si son
      // dernier signe de vie a plus de 30 s (pas de course avec un direct
      // qui vient de démarrer et que le serveur n'a pas encore listé).
      final now = DateTime.now();
      for (final e in friendPositions.entries.toList()) {
        if (seenKeys.contains(e.key)) continue;
        if (!pawLiveEntryVanished(e.value, now)) continue;
        friendPositions[e.key] = e.value.copyWith(sharing: false, stale: true);
        _trackDeclinedSession(e.value, live: false);
      }
      for (final e in friendPositions.entries.toList()) {
        if (e.value.liveState == FriendLiveState.seen) {
          _trackDeclinedSession(e.value, live: false);
        }
      }
      recountLiveFriends();
      debugPrint('[LiveMap] refreshed ${list.length} friend position(s)');
      return true;
    } catch (e) {
      debugPrint('[LiveMap] refresh friend positions failed: $e');
      return false;
    }
  }

  /// Start broadcasting my position to friends. Call [stopBroadcasting] when
  /// the user toggles sharing off.
  ///
  /// v565 — contrat §8. La session dure [duration] (1 h / 4 h / jusqu'à
  /// l'arrêt, défaut jusqu'à l'arrêt) ; [endsAt] sert à REPRENDRE une session
  /// persistée sans repartir de zéro. Plus aucun cap de session ni d'arrêt
  /// sur immobilité : `map:go-offline` ne part QUE sur action de
  /// l'utilisateur ou à l'échéance choisie.
  ///
  /// `latestPosition` est conservé en fallback si le flux GPS n'a pas encore
  /// livré sa première position (cold start du LocationManager) ; (0,0) est
  /// ignoré (jamais envoyé).
  void startBroadcasting(
    LatLng Function() latestPosition, {
    String? city,
    LiveShareDuration duration = LiveShareDuration.untilStop,
    DateTime? endsAt,
    bool resume = false,
  }) {
    if (broadcasting.value) return;
    // v604 — nouveau départ voulu : l'arrêt précédent ne filtre plus rien.
    _localStopAt = null;
    _staleOfflineResent = false;
    _orphanOfflineSent = false; // 632
    _lastOkAt = null; // 632
    liveNow.value = DateTime.now(); // 632
    broadcasting.value = true;
    liveElsewhere.value = false;
    liveStatus.value = LiveShareStatus.active;
    _city = city;
    sessionDuration.value = duration;
    // v587 — reprise d'une session persistée : on garde son vrai début.
    // 631 (PAM, Daniel 31/10 : « je me mets en balade et ça se déconnecte
    // seul ») — AVANT, un départ voulu reprenait l'ANCIENNE heure de début
    // dès que `kBgLiveActive` traînait dans le stockage (balade précédente
    // jamais arrêtée proprement : app tuée, arrêt fait depuis l'autre
    // téléphone). Le serveur répondait alors « arrêté » avec une heure
    // d'arrêt POSTÉRIEURE à ce vieux début → `liveStateDecision` coupait la
    // balade neuve et affichait « Direct arrêté depuis ton autre téléphone ».
    // Seule la REPRISE d'une session persistée ([resume]) garde son début.
    sessionStartedAt.value = pawLiveSessionStart631(
      resume: resume || endsAt != null,
      storedStartMs: (_storage.read(_kStartedAt) as num?)?.toInt(),
      now: DateTime.now(),
    );
    try {
      _storage.write(_kStartedAt, sessionStartedAt.value!.millisecondsSinceEpoch);
    } catch (_) {/* stockage plein */}
    final len = duration.length;
    sessionEndsAt.value = endsAt ?? (len == null ? null : DateTime.now().add(len));

    // v416 — Daniel : "le direct doit rester allumé même app fermée de force".
    // On arme le SERVICE DE FOND (isolate séparé, survit au swipe-kill sur
    // Android) : on lui dépose le token + l'URL + la ville + la durée dans
    // GetStorage (il n'a pas accès au secure storage), puis on le démarre.
    // v565 — pour TOUT le monde (plus de session « gratuite » qui meurt avec
    // l'app) : c'est la robustesse demandée au point 23. Best-effort : si ça
    // échoue, le flux socket + le battement HTTP en avant-plan continuent.
    try {
      final token = SecureTokenStore.instance.tokenSync ??
          SecureTokenStore.currentToken();
      _storage.write(kBgLiveActive, true);
      _storage.write(kBgToken, token ?? '');
      _storage.write(kBgBaseUrl, ApiConfig.baseUrl);
      _storage.write(kBgCity, city ?? '');
      _storage.write(kBgDuration, duration.apiValue);
      _storage.write(
          kBgUntil, sessionEndsAt.value?.millisecondsSinceEpoch ?? 0);
      if (defaultTargetPlatform == TargetPlatform.android) {
        startLiveTrackingService();
      }
    } catch (e) {
      debugPrint('[LiveMap] background service start failed: $e');
    }

    // Init last known from the closure (typically _userPosition fresh).
    final initial = latestPosition();
    final hasInitial = !(initial.latitude == 0 && initial.longitude == 0);
    _lastKnownGps = hasInitial ? initial : null;
    // 641 — la position de départ vient de l'écran (précision moyenne) :
    // le premier vrai point GPS la remplacera, un point en cache non.
    _gpsGate641.seed(_lastKnownGps, DateTime.now());
    myLivePosition.value = hasInitial ? initial : null;

    _startGpsStream();

    // Emit once immediately (si on a une position), puis toutes les 10 s.
    // 607 — et CONFIRMATION serveur tout de suite, par HTTP.
    serverConfirmed.value = false;
    if (hasInitial) _emitPosition(initial, city: city);
    unawaited(_postHttp(hasInitial ? initial : null));
    _broadcastTicker?.cancel();
    _broadcastTicker = Timer.periodic(const Duration(seconds: 10), (_) {
      if (!broadcasting.value) return;
      final fromClosure = latestPosition();
      final pos = _lastKnownGps ??
          ((fromClosure.latitude == 0 && fromClosure.longitude == 0)
              ? null
              : fromClosure);
      _tick(pos);
    });

    // v565 — fin de la durée choisie : la SEULE fin automatique.
    _durationTimer?.cancel();
    final end = sessionEndsAt.value;
    if (end != null) {
      final wait = end.difference(DateTime.now());
      _durationTimer = Timer(wait.isNegative ? Duration.zero : wait, () {
        if (!broadcasting.value) return;
        stopBroadcasting();
        CustomSnackbar.showInfo(
          title: 'v565_live_ended_title'.tr,
          message: 'v565_live_ended_msg'.tr,
        );
      });
    }
  }

  /// v565 — flux GPS. iOS : `allowsBackgroundLocationUpdates` (barre bleue),
  /// et si le flux tombe en erreur on repart en mode DÉGRADÉ (précision
  /// réduite, filtre 100 m ≈ « changements significatifs ») qui consomme
  /// moins et survit mieux à la mise en veille ; on retente la haute
  /// précision 5 min plus tard. Android : service de premier plan
  /// (notification persistante) via foregroundNotificationConfig.
  void _startGpsStream() {
    _gpsSub?.cancel();
    _gpsRetryTimer?.cancel();
    try {
      _gpsSub = Geolocator.getPositionStream(
        locationSettings: _buildLocationSettings(degraded: _gpsDegraded),
      ).listen((pos) {
        final p = LatLng(pos.latitude, pos.longitude);
        // 612 (Daniel, capture 5 : tracé en étoile autour du Mercadona) —
        // un point imprécis (> 40 m) ou un saut impossible à pied, juste
        // après un bon point, n'est ni envoyé à ceux qui me suivent, ni
        // dessiné. Après 25 s sans bon point, on reprend ce qui vient.
        // 641 (testeur, 10/11 : « Pas précis dans la géoloc direct ») — la
        // porte retient aussi la PRÉCISION du dernier point gardé : le 1er
        // point du flux (cache du téléphone) n'est plus pris d'office, et il
        // ne fait plus refuser le vrai point GPS qui arrive juste après.
        if (!_gpsGate641.offer(p, pos.accuracy, DateTime.now())) {
          return;
        }
        final bool firstFix = _lastKnownGps == null;
        _lastKnownGps = p;
        _lastGpsAt = DateTime.now();
        _gpsError = false;
        myLiveAccuracy.value =
            pawAccuracyKnown642(pos.accuracy) ? pos.accuracy : 0; // 611, 642
        myLivePosition.value = p; // la PawMap suit la caméra « à la trace »
        // 607 (PAM, mesuré au simulateur) — Balade lancée SANS position :
        // « Connexion… » restait ~10 s (attente du tick). Dès le 1er point
        // GPS, on fait confirmer par le serveur tout de suite.
        if (broadcasting.value &&
            !serverConfirmed.value &&
            (firstFix || !_lastHttpHadPos) &&
            !_httpInFlight) {
          unawaited(_postHttp(p));
        }
      }, onError: (e) {
        debugPrint('[LiveMap] GPS stream error: $e');
        _gpsError = true;
        _scheduleGpsRestart(degraded: true);
      }, onDone: () {
        if (broadcasting.value) _scheduleGpsRestart(degraded: _gpsDegraded);
      });
      if (_gpsDegraded) {
        // Retour à la haute précision après 5 min de mode dégradé.
        _gpsRetryTimer = Timer(const Duration(minutes: 5), () {
          if (!broadcasting.value) return;
          _gpsDegraded = false;
          _startGpsStream();
        });
      }
    } catch (e) {
      debugPrint('[LiveMap] failed to start GPS stream: $e');
      _scheduleGpsRestart(degraded: true);
    }
  }

  void _scheduleGpsRestart({required bool degraded}) {
    if (!broadcasting.value) return;
    _gpsDegraded = degraded;
    _gpsRetryTimer?.cancel();
    _gpsRetryTimer = Timer(const Duration(seconds: 5), () {
      if (broadcasting.value) _startGpsStream();
    });
  }

  /// v565 — un tick (10 s) : socket vivante → émission socket ; socket
  /// coupée → reconnexion automatique + battement HTTP toutes les 60 s
  /// (position si on en a une, sinon simple `heartbeat`). L'état affiché
  /// (`liveStatus`) reflète ce qui est RÉELLEMENT passé.
  void _tick(LatLng? pos) {
    final svc = Get.find<SocketService>();
    final bool socketUp = svc.isConnected && svc.socket != null;
    // 607 — la socket accélère (amis à jour en temps réel)…
    if (socketUp && pos != null) _emitPosition(pos, city: _city);
    if (!socketUp) unawaited(svc.reconnectIfNeeded());
    // … mais c'est le HTTP qui fait foi : tant que le serveur n'a pas
    // confirmé, à chaque tick (10 s) ; ensuite toutes les 30 s, et tout de
    // suite pour la 1re vraie position après un battement vide.
    final last = _lastHttpAt;
    final bool firstRealPos = pos != null && !_lastHttpHadPos;
    final bool due = !serverConfirmed.value ||
        last == null ||
        firstRealPos ||
        DateTime.now().difference(last) >= _httpConfirmedEvery;
    // 632 — réseau lent : on n'empile pas un 2e envoi tant que le 1er
    // n'a pas répondu (sauf s'il traîne depuis plus de 35 s).
    final st = _httpStartedAt;
    final bool stuck = _httpInFlight &&
        st != null &&
        DateTime.now().difference(st) < const Duration(seconds: 35);
    if (due && !stuck) {
      unawaited(_postHttp(pos));
    } else if (due) {
      // envoi précédent encore en route : on attend sa réponse.
    } else {
      _setStatus(serverConfirmed.value && !_gpsSilent && pos != null
          ? LiveShareStatus.active
          : LiveShareStatus.lost);
    }
  }

  /// GPS en panne depuis plus de 3 min alors qu'on diffuse.
  /// v587 — un téléphone IMMOBILE ne reçoit aucune nouvelle position (filtre
  /// de 5 m) : ce n'est pas une panne. Avant, 3 min assis suffisaient pour
  /// que MON direct s'affiche « signal perdu » alors que la position partait
  /// bien toutes les 10 s. Seule une ERREUR du flux GPS compte désormais.
  bool _gpsError = false;
  bool get _gpsSilent {
    if (!_gpsError) return false;
    final at = _lastGpsAt;
    if (at == null) return true;
    return DateTime.now().difference(at) > const Duration(minutes: 3);
  }

  void _setStatus(LiveShareStatus s) {
    if (!broadcasting.value) return;
    if (liveStatus.value != s) liveStatus.value = s;
  }

  /// v565 — POST /friends/live-position (contrat §8) : position + `duration`,
  /// ou `heartbeat: true` seul quand on n'a pas de position.
  bool _lastHttpHadPos = false;

  /// 607 (PAM, 02/10) — LE SERVEUR FAIT FOI. Vu à l'écran : bouton « En
  /// direct » vert, pilule « En balade », mais le serveur répondait
  /// `walkActive:false` pendant plus d'une minute (session sans profil local
  /// → la socket n'était jamais identifiée → positions ignorées, et la voie
  /// HTTP n'était tentée que socket coupée). Désormais chaque Balade est
  /// confirmée par HTTP (POST /friends/live-position, réponse avec `session`)
  /// et réaffirmée toutes les 30 s ; la socket n'est qu'un accélérateur.
  /// Tant que ce n'est pas confirmé, l'écran dit « connexion… », pas « en
  /// direct ».
  final RxBool serverConfirmed = false.obs;
  static const Duration _httpConfirmedEvery = Duration(seconds: 30);

  /// 632 — dernier envoi accepté par le serveur (balade en cours).
  DateTime? _lastOkAt;

  /// 632 — début de l'envoi en cours (anti-empilement sur réseau lent).
  DateTime? _httpStartedAt;

  /// 632 (Daniel, vidéo 2 : pilule « 1 min », bouton rond « 2 min » au même
  /// instant) — UNE horloge pour la pilule, le bouton Balade de la barre et
  /// le bouton rond flottant : tous lisent [liveNow], rafraîchie toutes les
  /// 5 s pendant une balade (ici ou sur un autre téléphone).
  final Rx<DateTime> liveNow = DateTime.now().obs;
  Timer? _clockTicker;

  /// 607 — test : rejoue la confirmation HTTP sans GPS ni socket.
  @visibleForTesting
  Future<void> postHttpForTest(LatLng? pos) => _postHttp(pos);

  bool _httpInFlight = false;

  Future<void> _postHttp(LatLng? pos) async {
    _lastHttpAt = DateTime.now();
    _httpStartedAt = _lastHttpAt; // 632
    _lastHttpHadPos = pos != null;
    _httpInFlight = true;
    try {
      if (!Get.isRegistered<ApiClient>()) throw StateError('no api');
      final res = await Get.find<ApiClient>().post(
        '/friends/live-position',
        body: {
          if (pos != null) 'lat': pos.latitude,
          if (pos != null) 'lng': pos.longitude,
          if (pos == null) 'heartbeat': true,
          if ((_city ?? '').isNotEmpty) 'city': _city,
          'duration': sessionDuration.value.apiValue,
          'deviceId': liveDeviceId, // 611 — reprise d'appareil
        },
        requiresAuth: true,
      );
      // Confirmé seulement si le serveur renvoie une session en cours.
      final confirmed = res is Map && res['session'] is Map && res['ignored'] != true;
      // 611 — ma Balade a été reprise par mon autre téléphone (le message
      // socket a pu se perdre) : on s'arrête ici, sans « offline ».
      if (res is Map && res['takenOver'] == true && broadcasting.value) {
        handleSelfLive611(<String, dynamic>{
          'active': false, 'reason': 'device_takeover', 'keepDeviceId': '',
        });
        return;
      }
      final bool refused = res is Map && res['ignored'] == true;
      if (confirmed) _lastOkAt = DateTime.now(); // 632
      if (broadcasting.value) {
        // 632 — un refus explicite coupe ; une réponse sans session (serveur
        // redémarré, battement sans position) garde la confirmation récente :
        // la position suivante recrée la session.
        serverConfirmed.value = confirmed ||
            (!refused && pawLiveStillConfirmed632(lastOkAt: _lastOkAt, now: DateTime.now()));
      }
      _setStatus(!serverConfirmed.value || _gpsSilent || pos == null
          ? LiveShareStatus.lost
          : LiveShareStatus.active);
    } catch (e) {
      // 632 — réseau qui saute en marchant : la Balade confirmée il y a
      // moins de 90 s reste « En balade » ; le prochain tick (10 s) réessaie.
      if (broadcasting.value) {
        serverConfirmed.value =
            pawLiveStillConfirmed632(lastOkAt: _lastOkAt, now: DateTime.now());
      }
      _setStatus(LiveShareStatus.lost);
      debugPrint('[LiveMap] HTTP heartbeat failed: $e');
    } finally {
      _httpInFlight = false;
    }
  }

  /// v23.1.294 — réglages GPS. Sur Android on attache un foreground service
  /// (notif persistante) pour que le partage survive en arrière-plan.
  LocationSettings _buildLocationSettings({bool degraded = false}) {
    final accuracy = liveGpsAccuracy641(degraded: degraded);
    final int filter = liveGpsDistanceFilter641(degraded: degraded);
    if (defaultTargetPlatform == TargetPlatform.android) {
      return gloc_android.AndroidSettings(
        accuracy: accuracy,
        distanceFilter: filter,
        foregroundNotificationConfig: gloc_android.ForegroundNotificationConfig(
          notificationTitle: 'live_share_notif_title'.tr,
          notificationText: 'live_share_notif_text'.tr,
          enableWakeLock: true,
          setOngoing: true,
        ),
      );
    }
    // v414 — Daniel : "le direct s'éteint quand l'app se ferme". Sur iOS,
    // AppleSettings.allowBackgroundLocationUpdates garde le GPS vivant en
    // arrière-plan (UIBackgroundModes>location est déjà dans Info.plist) et
    // showBackgroundLocationIndicator affiche la barre bleue obligatoire.
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      return gloc_apple.AppleSettings(
        accuracy: accuracy,
        distanceFilter: filter,
        activityType: ActivityType.fitness,
        allowBackgroundLocationUpdates: true,
        pauseLocationUpdatesAutomatically: false,
        showBackgroundLocationIndicator: true,
      );
    }
    return LocationSettings(accuracy: accuracy, distanceFilter: filter);
  }

  /// Arrêt du partage — UNIQUEMENT sur action de l'utilisateur ou fin de la
  /// durée choisie (contrat §8). Coupe tout : flux GPS, tickers, service de
  /// fond, état persisté, et émet `map:go-offline`.
  /// v565 (18/09) — changer la durée PENDANT un partage (feuille rouverte) :
  /// nouvelle échéance calculée depuis maintenant, persistée pour le service
  /// de fond, timer réarmé, serveur prévenu par HTTP (`duration`).
  void changeDuration(LiveShareDuration d) {
    if (!broadcasting.value) return;
    sessionDuration.value = d;
    final len = d.length;
    sessionEndsAt.value = len == null ? null : DateTime.now().add(len);
    try {
      _storage.write(kBgDuration, d.apiValue);
      _storage.write(
          kBgUntil, sessionEndsAt.value?.millisecondsSinceEpoch ?? 0);
    } catch (_) {/* best-effort */}
    _durationTimer?.cancel();
    _durationTimer = null;
    final end = sessionEndsAt.value;
    if (end != null) {
      _durationTimer = Timer(end.difference(DateTime.now()), () {
        if (!broadcasting.value) return;
        stopBroadcasting();
        CustomSnackbar.showInfo(
          title: 'v565_live_ended_title'.tr,
          message: 'v565_live_ended_msg'.tr,
        );
      });
    }
    unawaited(_postHttp(_lastKnownGps));
  }

  /// [notifyServer] = false quand l'arrêt vient DÉJÀ du serveur (arrêté
  /// depuis un autre appareil, `map:self-live`) : rien à lui renvoyer.
  void stopBroadcasting({bool notifyServer = true}) {
    _broadcastTicker?.cancel();
    _broadcastTicker = null;
    _durationTimer?.cancel();
    _durationTimer = null;
    _gpsRetryTimer?.cancel();
    _gpsRetryTimer = null;
    _gpsSub?.cancel();
    _gpsSub = null;
    _lastKnownGps = null;
    _lastGpsAt = null;
    _gpsGate641.reset();
    _gpsError = false;
    _lastHttpAt = null;
    _lastHttpHadPos = false; // 607
    _gpsDegraded = false;
    myLivePosition.value = null;
    sessionEndsAt.value = null;
    sessionStartedAt.value = null;
    try {
      _storage.write(_kStartedAt, 0);
    } catch (_) {/* stockage plein */}
    liveStatus.value = LiveShareStatus.off;
    serverConfirmed.value = false; // 607
    _lastOkAt = null; // 632
    // v532 — CE `return` RENDAIT L'ARRÊT IMPOSSIBLE APRÈS UN SWIPE-KILL.
    // `broadcasting` ne vit qu'en mémoire, alors que le service de fond, lui,
    // survit à la fermeture de l'app (START_STICKY). On coupe donc TOUJOURS
    // l'état persisté et le service de fond, même si l'app se croit déjà à
    // l'arrêt.
    final wasBroadcasting = broadcasting.value;
    broadcasting.value = false;
    // v604 — arrêt voulu ici : plus de « en direct ailleurs » qui serait en
    // fait l'écho de ce direct-ci (voir [liveActiveIsStaleAfterStop]).
    if (notifyServer) {
      _localStopAt = DateTime.now();
      _staleOfflineResent = false;
      liveElsewhere.value = false;
    }
    if (wasBroadcasting && notifyServer) {
      // v604 — Daniel : « Arrêter mon direct marche pas ». La socket seule
      // pouvait se perdre (connexion à moitié morte, événement parti avant
      // l'identification) : le serveur gardait le direct. On prévient
      // TOUJOURS par HTTP aussi (idempotent), en plus de la socket.
      try {
        final svc = Get.find<SocketService>();
        final socket = svc.socket;
        if (socket != null && svc.isConnected) {
          socket.emit('map:go-offline');
        }
      } catch (_) {/* pas de socket : HTTP ci-dessous */}
      unawaited(_postOfflineHttp());
      // Puis on relit l'état serveur : une position partie juste avant
      // l'arrêt a pu le rallumer — il est alors ré-éteint (une fois).
      Timer(const Duration(seconds: 5), () {
        if (!broadcasting.value) unawaited(syncLiveState());
      });
    }
    // v416 — coupe aussi le service de fond (il enverra un ping offline final).
    try {
      _storage.write(kBgLiveActive, false);
      _storage.write(kBgToken, '');
      _storage.write(kBgUntil, 0);
      stopLiveTrackingService();
    } catch (e) {
      debugPrint('[LiveMap] background service stop failed: $e');
    }
  }

  /// 632 (contrôle ZOE) — `onlyIfMine` : le serveur n'arrête la balade que
  /// si c'est CE téléphone qui la tient (sinon il ignore l'arrêt). Un arrêt
  /// voulu part sans condition au 1er envoi ; ses relances tardives, la
  /// fermeture d'une balade orpheline et le renvoi « vestige » ne peuvent
  /// plus couper une balade relancée entre-temps sur un autre téléphone.
  /// `stopEverywhere` garde des relances sans condition (c'est son but).
  Future<void> _postOfflineHttp(
      {int attempt = 0, bool onlyIfMine = false, bool retriesOnlyIfMine = true}) async {
    final bool conditional = attempt == 0 ? onlyIfMine : retriesOnlyIfMine;
    try {
      if (!Get.isRegistered<ApiClient>()) return;
      await Get.find<ApiClient>().post(
        '/friends/live-position',
        body: pawLiveOfflineBody632(deviceId: liveDeviceId, onlyIfMine: conditional),
        requiresAuth: true,
      );
    } catch (e) {
      debugPrint('[LiveMap] offline HTTP failed: $e');
      // 607 — l'arrêt doit arriver au serveur. 632 — 7 essais sur ~4 min
      // (avant : 3 en 18 s, puis la balade restait ouverte côté serveur).
      if (attempt < kLiveOfflineRetrySeconds632.length && !broadcasting.value) {
        Timer(
            Duration(seconds: kLiveOfflineRetrySeconds632[attempt]),
            () => unawaited(_postOfflineHttp(
                attempt: attempt + 1,
                onlyIfMine: onlyIfMine,
                retriesOnlyIfMine: retriesOnlyIfMine)));
      }
    }
  }

  void _emitPosition(LatLng pos, {String? city}) {
    final svc = Get.find<SocketService>();
    final socket = svc.socket;
    if (socket == null) return;
    socket.emit('map:position-update', {
      'lat': pos.latitude,
      'lng': pos.longitude,
      if (city != null) 'city': city,
      // v565 — contrat §8 : durée choisie (le serveur l'ignore s'il ne la
      // lit pas sur la socket ; elle fait foi via HTTP).
      'duration': sessionDuration.value.apiValue,
      'deviceId': liveDeviceId, // 611 — reprise d'appareil
    });
  }

  @override
  void onClose() {
    _staleTicker?.cancel();
    _clockTicker?.cancel(); // 632
    _recountTimer?.cancel(); // v605 — oublié jusqu'ici
    _refreshTimer?.cancel();
    stopBroadcasting();
    super.onClose();
  }
}
