// 661 (Daniel, 11/12 — « vérifie bien que le rdv et le paiement via l'accueil
// et Réservations est vraiment facile à utiliser pour toute personne, la
// PawMap est un plus pour les gens plus techniques »).
//
// Le rendez-vous une fois payé, pour les DEUX rôles, sans passer par la
// PawMap :
//   · bloc « Le rendez-vous » en tête de la fiche : où (« Chez toi »,
//     « Chez Paul », « Point de rendez-vous » + adresse), quand (jour, heure
//     ou « dans la journée », durée), avec qui (prénom, photo) et trois gros
//     boutons : « Appeler » (tel:, seulement si le numéro existe), « Écrire »
//     (le fil existant), « Itinéraire » (application de plans DU TÉLÉPHONE) ;
//   · « Code disponible jeudi dès 7 h » : quand le code de remise s'ouvre
//     (`handoverOpensAt661` du serveur ; jour seul = 7 h locale, jamais la
//     veille, jamais « 2 h avant l'heure prévue ») ;
//   · « Suivre Rex en direct » pendant le service (propriétaire) ;
//   · la fin du parcours : avis + reçu (propriétaire), versement (prestataire).
//
// Données : `meeting661` de `GET /bookings/:id` (models/meeting661.dart). Un
// champ absent = pas de ligne et pas de bouton ; `meeting661` null (non payé,
// verrou contacts, serveur d'avant 661) = aucun bloc, l'affichage d'avant.
// ⚠️ Jamais de numéro de téléphone dans un journal.
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/services/live_map_service.dart';
import 'package:hopetsit/utils/booking_date_format.dart';
import 'package:hopetsit/utils/map_ui_state.dart' show openMainTab, openPawMapOnFriend;
import 'package:hopetsit/utils/time_phrase656.dart';
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub_view0812.dart' show hubSlotLabel0812;
import 'package:hopetsit/views/booking/widgets/booking_when655.dart';
import 'package:hopetsit/utils/slot663.dart';
import 'package:hopetsit/utils/slot_display663.dart';
import 'package:hopetsit/views/map/pawmap_friend_focus.dart';
import 'package:hopetsit/views/pet_owner/booking/provider_sheet656.dart' show bookingProviderRole656;
import 'package:hopetsit/views/service_provider/open_profile676.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart' show Face667, IconTile667;
import 'package:hopetsit/widgets/status0912.dart';

// ───────────────────────────── textes purs ─────────────────────────────

String _lang661() => Get.locale?.languageCode ?? 'fr';

String _fmtDate661(DateTime d, String Function(String lang) pattern) {
  final lang = _lang661();
  try {
    return DateFormat(pattern(lang), lang).format(d);
  } catch (_) {
    return DateFormat(pattern('en'), 'en').format(d);
  }
}

/// Nom du jour (« jeudi », « Thursday »…) dans la langue de l'app.
String rdvWeekday661(DateTime d) {
  final lang = _lang661();
  try {
    return DateFormat.EEEE(lang).format(d);
  } catch (_) {
    return DateFormat.EEEE('en').format(d);
  }
}

/// « 17 décembre », « December 17 »… dans la langue de l'app.
String rdvLongDay661(DateTime d) {
  final lang = _lang661();
  try {
    return DateFormat.MMMMd(lang).format(d);
  } catch (_) {
    return DateFormat.MMMMd('en').format(d);
  }
}

/// « 17 déc. », « Dec 17 »… dans la langue de l'app (jamais en anglais par
/// défaut quand la langue est connue — correctif du « Dec 17 · 1 h »).
String rdvShortDay661(DateTime d) => _fmtDate661(d, (_) => 'MMMd');

/// Réservation payée et toujours valable.
bool rdvPaidLive661(BookingModel b) {
  final st = b.status.toLowerCase().trim();
  final pay = (b.paymentStatus ?? '').toLowerCase().trim();
  if (pay != 'paid' && st != 'paid') return false;
  return st != 'cancelled' && st != 'refunded' && st != 'rejected';
}

/// L'animal est avec le prestataire (récupéré, pas encore rentré).
bool rdvServiceLive661(BookingModel b, {required bool isOwner, DateTime? now}) {
  final s = classifyHub0812(b, isOwner: isOwner, now: now).situation;
  return s == Hub0812Situation.inProgress || s == Hub0812Situation.pickupToConfirm;
}

/// « Code disponible jeudi dès 7 h » / « Code disponible dès 16 h » ; '' quand
/// il n'y a rien à annoncer (non payé, code déjà ouvert, animal déjà remis,
/// heure inconnue). Pure (hors `.tr` et formats de date).
String rdvCodeOpensText661(BookingModel b, {DateTime? now}) {
  if (!rdvPaidLive661(b)) return '';
  final t = now ?? DateTime.now();
  final s = classifyHub0812(b, isOwner: true, now: t).situation;
  // Seulement tant que rien n'a commencé (payée, pas encore la remise).
  if (s != Hub0812Situation.confirmed && s != Hub0812Situation.handoverDue) {
    return '';
  }
  final opens = hub0812CodeOpensAt(b);
  if (opens == null) return '';
  if (!t.isBefore(opens)) return '';
  // 664 (Daniel 13/12) — « demain » et « dès 18 h » à l'heure du LIEU de la
  // prestation : lu à New York, un rendez-vous du 14 à Paris disait
  // « aujourd'hui » la veille, voire plus rien.
  final Duration? off = hubPlaceOffset664(b);
  final DateTime n = hubWallAt664(t, off);
  final DateTime o = hubWallAt664(opens, off);
  // 11/12 — rendez-vous sans heure : le code marche tout le jour du
  // rendez-vous ; on annonce le JOUR, sans heure (« Code disponible jeudi »).
  if (b.isDayOnly661) {
    return rdvCodeOpensDayPhrase661(hubServiceDay664(b) ?? o, now: n);
  }
  return rdvCodeOpensPhrase661(o, now: n);
}

/// Rendez-vous sans heure : « Code disponible demain / jeudi / le 17 déc. ».
String rdvCodeOpensDayPhrase661(DateTime opensLocal, {DateTime? now}) {
  final t = now ?? DateTime.now();
  final o = opensLocal;
  final int days = DateTime.utc(o.year, o.month, o.day)
      .difference(DateTime.utc(t.year, t.month, t.day))
      .inDays;
  if (days <= 0) return '';
  if (days == 1) return 'rdv661_code_day_tomorrow'.tr;
  if (days <= 6) {
    return 'rdv661_code_day_weekday'.tr.replaceAll('{day}', rdvWeekday661(o));
  }
  return 'rdv661_code_day_date'.tr.replaceAll('{date}', rdvLongDay661(o));
}

/// La phrase seule, pour un instant d'ouverture donné (heure locale).
String rdvCodeOpensPhrase661(DateTime opensLocal, {DateTime? now}) {
  final t = now ?? DateTime.now();
  final o = opensLocal;
  // 662 — « 12 h » ne se coupe jamais en fin de ligne (« dès 12 / h »).
  final time = TimePhrase656.clock(o.hour, o.minute).replaceAll(' ', '\u00A0');
  final int days = DateTime.utc(o.year, o.month, o.day)
      .difference(DateTime.utc(t.year, t.month, t.day))
      .inDays;
  if (days <= 0) return 'rdv661_code_today'.tr.replaceAll('{time}', time);
  if (days == 1) return 'rdv661_code_tomorrow'.tr.replaceAll('{time}', time);
  if (days <= 6) {
    return 'rdv661_code_weekday'
        .tr
        .replaceAll('{day}', rdvWeekday661(o))
        .replaceAll('{time}', time);
  }
  return 'rdv661_code_date'
      .tr
      .replaceAll('{date}', rdvLongDay661(o))
      .replaceAll('{time}', time);
}

/// 664 — créneau court d'une promenade à heure précise (« Demain · 10 h 30–11 h »),
/// '' sinon : le jour et « aujourd'hui / demain » au LIEU de la prestation.
String hubWalkSlot664(BookingModel b, {DateTime? now}) {
  final span = walkSpanOfBooking663(b);
  if (span == null) return '';
  return slotShort663(
    startDate: hubStart664(b) ?? span.start,
    walkDurationMinutes: span.minutes,
    dayOnly: false,
    now: hubPlaceNow664(b, now: now),
    lang: _lang661(),
  );
}

/// 664 — rendez-vous sans heure : « Toute la journée » pour une garde ;
/// « dans la journée » pour une promenade (elle ne dure pas toute la journée).
String hubAllDayText664(BookingModel b) => hubIsWalk664(b)
    ? 'rdv661_in_the_day'.tr
    : _small671('resa664_all_day'.tr); // 671 — au milieu d'une ligne : pas de majuscule

/// Première lettre seulement : « ganzer Tag » garde son T.
String _small671(String s) => s.isEmpty ? s : s[0].toLowerCase() + s.substring(1);

/// 664 — l'heure d'un rendez-vous d'UN jour, sur une carte ou dans une phrase :
/// « 9 h – 12 h », « Matin », ou [hubAllDayText664] quand aucune heure n'est
/// choisie (le créneau « All Day » posé par défaut compris). '' si inconnue.
String hubDayTime664(BookingModel b) {
  if (bookingShowsSlot655(b) && BookingDateFormat.namedSlot(b.timeSlot, 'en') != 'All day') {
    return hubSlotLabel0812(b);
  }
  if (b.isDayOnly661 || b.timeSlot.trim().isNotEmpty) return hubAllDayText664(b);
  return '';
}

/// Le service est-il une promenade ?
bool hubIsWalk664(BookingModel b) =>
    isWalkService663(b.serviceType) || (b.providerRole ?? '').toLowerCase() == 'walker';

/// « 17 déc. 2026 · dans la journée » pour un rendez-vous sans heure (quand
/// aucun créneau n'est affiché), sinon le libellé habituel des cartes.
String rdvWhenLine661(BookingModel b, {String Function(BookingModel)? fallback}) {
  // 663 (G2 + D2) — promenade à heure précise : le même créneau que partout (« Aujourd'hui · 19 h 45–20 h 45 »).
  final walk = hubWalkSlot664(b);
  if (walk.isNotEmpty) return walk;
  final day = bookingWhen655(b);
  if (!bookingMultiDay655(b) && hubDayTime664(b) == hubAllDayText664(b)) {
    final String all = hubAllDayText664(b);
    return day.isEmpty ? all : '$day · $all';
  }
  return fallback != null ? fallback(b) : day;
}

/// Titre du lieu : « Chez toi », « Chez Paul », « Point de rendez-vous ».
String rdvPlaceTitle661(Meeting661 m, {required bool isOwner, required String otherName}) {
  if (m.placeLabel == 'meeting_point') return 'rdv661_place_meeting'.tr;
  if (m.atViewerHome(viewerIsOwner: isOwner)) return 'rdv661_place_you'.tr;
  final n = otherName.trim().isNotEmpty ? otherName.trim() : '—';
  return 'rdv661_place_other'.tr.replaceAll('{name}', n);
}

/// Prénom de l'autre personne : celui du serveur (bloc 661), sinon le nom du
/// dossier.
String rdvOtherFirstName661(BookingModel b, {required bool isOwner}) {
  final fromMeeting = b.meeting661?.otherFirstName(viewerIsOwner: isOwner) ?? '';
  if (fromMeeting.isNotEmpty) return fromMeeting;
  final n = hubFirstName0812(isOwner ? b.sitter.name : b.owner.name);
  return n == '—' ? '' : n;
}

/// Téléphone de l'autre personne : bloc 661 d'abord, sinon ce que la liste
/// porte déjà (le serveur ne l'envoie que si l'échange est permis). '' sinon.
String rdvOtherPhone661(BookingModel b, {required bool isOwner}) {
  final m = b.meeting661?.otherPhone(viewerIsOwner: isOwner) ?? '';
  if (m.isNotEmpty) return m;
  return (isOwner ? b.sitter.mobile : b.owner.mobile).trim();
}

/// « Suivre Rex en direct ».
String rdvFollowLabel661(BookingModel b) {
  final pet = hubPetName0812(b);
  return 'rdv661_follow_live'.tr.nom667('{pet}', pet.isNotEmpty ? pet : 'bh0812_pet_fallback'.tr);
}

/// « J'ai rendu Rex » (gardien / promeneur).
String rdvReturnedLabel661(BookingModel b) {
  final pet = hubPetName0812(b);
  return 'rdv661_p_returned'.tr.nom667('{pet}', pet.isNotEmpty ? pet : anyPet677(isOwner: false));
}

/// Fin du service (heure locale) : retour confirmé, sinon rendu, sinon fin
/// prévue, sinon dernière mise à jour.
DateTime? rdvDoneAt661(BookingModel b) {
  final h = b.handover;
  for (final s in <String?>[
    h?.returnOwnerConfirmedAt,
    h?.returnAutoConfirmedAt,
    h?.returnProviderAt,
    b.serviceEndedAt,
    b.endDate,
    b.updatedAt,
  ]) {
    final d = DateTime.tryParse((s ?? '').trim());
    if (d != null) return d.toLocal();
  }
  return b.plannedEnd;
}

/// Combien de jours une réservation terminée reste sur l'accueil.
const int kRdvDoneDays661 = 5;

/// Terminée depuis moins de [kRdvDoneDays661] jours. Pure.
bool rdvRecentlyDone661(BookingModel b, {required bool isOwner, DateTime? now}) {
  final t = now ?? DateTime.now();
  if (classifyHub0812(b, isOwner: isOwner, now: t).situation != Hub0812Situation.done) {
    return false;
  }
  final at = rdvDoneAt661(b);
  if (at == null) return false;
  return t.difference(at) <= const Duration(days: kRdvDoneDays661);
}

// ───────────────────────────── gestes ─────────────────────────────

/// Numéro composable : chiffres et « + » de tête seulement.
String rdvDialable661(String phone) {
  final p = phone.trim();
  final plus = p.startsWith('+');
  final digits = p.replaceAll(RegExp(r'[^0-9]'), '');
  return digits.isEmpty ? '' : '${plus ? '+' : ''}$digits';
}

/// Tests : remplace l'ouverture d'un lien externe (appel, plans).
@visibleForTesting
Future<bool> Function(Uri uri)? rdvLaunchForTest661;

Future<bool> _launch661(Uri uri) async {
  final f = rdvLaunchForTest661;
  if (f != null) return f(uri);
  try {
    return await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}

/// « Appeler » : ouvre le téléphone avec le numéro de l'autre personne.
Future<void> rdvCall661(String phone) async {
  final n = rdvDialable661(phone);
  if (n.isEmpty) return;
  final ok = await _launch661(Uri(scheme: 'tel', path: n));
  if (!ok) {
    CustomSnackbar.showError(title: 'common_error'.tr, message: 'rdv661_call_fail'.tr);
  }
}

/// Liens « Itinéraire », du plus natif au plus sûr : Plans (iOS) ou
/// l'application de cartes par défaut du téléphone (`geo:`, Android), puis
/// OpenStreetMap sur le web en dernier recours (jamais de lien Google Maps
/// dans l'app — garde-fou pawmap585). Pure.
List<Uri> rdvDirectionsUris661(Meeting661 m, {TargetPlatform? platform}) {
  final String dest = m.hasCoords ? '${m.lat},${m.lng}' : m.address;
  if (dest.trim().isEmpty) return const <Uri>[];
  final String q = Uri.encodeComponent(dest);
  final Uri web = m.hasCoords
      ? Uri.parse('https://www.openstreetmap.org/?mlat=${m.lat}&mlon=${m.lng}#map=17/${m.lat}/${m.lng}')
      : Uri.parse('https://www.openstreetmap.org/search?query=$q');
  final p = platform ?? defaultTargetPlatform;
  if (p == TargetPlatform.iOS || p == TargetPlatform.macOS) {
    return <Uri>[Uri.parse('https://maps.apple.com/?daddr=$q'), web];
  }
  final String label = m.address.trim();
  final Uri geo = m.hasCoords
      ? Uri.parse('geo:${m.lat},${m.lng}?q=${m.lat},${m.lng}'
          '${label.isEmpty ? '' : '(${Uri.encodeComponent(label)})'}')
      : Uri.parse('geo:0,0?q=$q');
  return <Uri>[geo, web];
}

/// « Itinéraire » : l'application de plans du téléphone, jamais la PawMap.
Future<void> rdvDirections661(Meeting661 m) async {
  for (final u in rdvDirectionsUris661(m)) {
    if (await _launch661(u)) return;
  }
  CustomSnackbar.showError(title: 'common_error'.tr, message: 'rdv661_maps_fail'.tr);
}

/// « Suivre Rex en direct » : même chemin que la fiche propriétaire d'avant
/// (`owner_booking_detail_screen._followProviderLive`) — la PawMap s'ouvre
/// centrée sur le prestataire en direct. L'ENTRÉE est dans la fiche et sur
/// l'accueil ; la PawMap n'est que l'écran de suivi.
Future<void> rdvFollowLive661(BookingModel b) async {
  final pid = b.sitter.id;
  FriendPosition? fp;
  if (Get.isRegistered<LiveMapService>()) {
    final live = Get.find<LiveMapService>();
    try {
      await live.refreshFriendPositions();
    } catch (_) {/* la dernière position connue sert */}
    fp = live.friendPositions[pid];
    if (fp == null) {
      for (final v in live.friendPositions.values) {
        if (v.allIds.contains(pid.trim().toLowerCase())) {
          fp = v;
          break;
        }
      }
    }
  }
  if (fp == null || fp.liveState == FriendLiveState.seen) {
    CustomSnackbar.showInfo(
      title: 'booking589_follow_title'.tr,
      message: 'booking589_follow_not_live'.tr,
    );
    return;
  }
  openPawMapOnFriend(PawMapFriendFocus(
    userId: fp.userId,
    role: (b.providerRole ?? 'walker').toLowerCase(),
    name: b.sitter.name,
    avatar: b.sitter.avatar.url,
    lat: fp.latitude,
    lng: fp.longitude,
    live: true,
    online: true,
    personIds: fp.personIds,
  ));
}

/// 676 (Daniel, 23/12) — « Retour à mes réservations » : UN appui, d'où qu'on vienne, jusqu'à l'onglet
/// Réservations avec son menu du bas (jamais un écran-onglet empilé). Aucun appel, aucune règle de réservation.
void backToBookings676(BuildContext context) {
  if (!openMainTab(3)) Navigator.of(context).maybePop();
}

/// Le bouton, le même sur « Mon rendez-vous », « Confirmation du retour » et « Retour confirmé ».
class BackToBookings676 extends StatelessWidget {
  const BackToBookings676({super.key, required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) => Secondary662(
        key: const ValueKey<String>('back676_bookings'),
        label: 'back676_bookings'.tr,
        icon: Icons.event_note_rounded,
        accent: accent,
        onTap: () => backToBookings676(context),
      );
}

// ───────────────────────────── bloc « Le rendez-vous » ─────────────────────────────

class _RdvAct {
  final String keyName;
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  const _RdvAct(this.keyName, this.icon, this.label, this.onTap);
}

/// Le bloc en tête de la fiche d'une réservation payée. Ne s'affiche que si
/// `booking.meeting661` existe (sinon : rien, l'écran d'avant).
class RdvBlock661 extends StatelessWidget {
  const RdvBlock661({
    super.key,
    required this.booking,
    required this.isOwner,
    required this.accent,
    required this.onWrite,
    this.durationLabel,
    this.now,
  });

  final BookingModel booking;
  final bool isOwner;
  final Color accent;

  /// « Écrire » : le fil existant avec l'autre personne.
  final VoidCallback? onWrite;

  /// « 1 h », « 3 jours » (déjà calculé par la fiche) ; null = rien.
  final String? durationLabel;
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final m = booking.meeting661;
    if (m == null) return const SizedBox.shrink();
    final b = booking;
    final other = rdvOtherFirstName661(b, isOwner: isOwner);
    final phone = rdvOtherPhone661(b, isOwner: isOwner);
    final place = rdvPlaceTitle661(m, isOwner: isOwner, otherName: other);
    final when = rdvWhenLine661(b, fallback: _cardWhen);
    final avatarUrl = isOwner ? b.sitter.avatar.url : b.owner.avatar.url;
    final otherFull = (isOwner ? b.sitter.name : b.owner.name).trim();
    final hasOther = (isOwner ? b.sitter.id : b.owner.id).trim().isNotEmpty;

    final acts = <_RdvAct>[
      if (rdvDialable661(phone).isNotEmpty)
        _RdvAct('rdv661_call', Icons.call_rounded, 'rdv661_call'.tr, () => rdvCall661(phone)),
      if (hasOther && onWrite != null)
        _RdvAct('rdv661_write', Icons.chat_bubble_outline_rounded, 'rdv661_write'.tr, onWrite!),
      if (m.hasPlace && !m.atViewerHome(viewerIsOwner: isOwner))
        _RdvAct('rdv661_directions', Icons.directions_rounded, 'rdv661_directions'.tr,
            () => rdvDirections661(m)),
    ];

    // 667 — carte principale crème des accueils v2 (coins 28, ombre douce
    // du rôle un peu plus large, titre Poppins), cases d'icône teintées.
    return Container(
      key: const ValueKey<String>('rdv661_block'),
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(D667.pad, D667.pad, D667.pad, D667.pad),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rMain),
        boxShadow: D667.cardShadow(context, accent, main: true),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text('rdv661_block_title'.tr, style: T661.title(context, 19)),
          const SizedBox(height: 14),
          _line(
            context,
            key: 'rdv661_where',
            icon: m.placeLabel == 'meeting_point' ? Icons.place_rounded : Icons.home_rounded,
            title: place,
            sub: m.address,
          ),
          _line(
            context,
            key: 'rdv661_when',
            icon: Icons.event_rounded,
            title: when,
            sub: (durationLabel ?? '').trim().isEmpty
                ? ''
                : 'rdv661_duration'.tr.replaceAll('{d}', durationLabel!.trim()),
          ),
          // 676 (point 8) — toucher la photo ou le nom ouvre la fiche de la personne.
          ProfileTap676(
            key: const ValueKey<String>('rdv676_who_tap'),
            id: isOwner ? b.sitter.id : b.owner.id,
            role: isOwner ? bookingProviderRole656(b) : 'owner',
            name: otherFull,
            avatar: avatarUrl,
            child: _who(context, other.isNotEmpty ? other : otherFull, avatarUrl),
          ),
          // 672 — « Code disponible … » : bandeau `CodeSoon672` EN TÊTE de la fiche (plus ici, au milieu).
          if (acts.isNotEmpty) ...<Widget>[
            const SizedBox(height: 12),
            _buttons(context, acts),
          ],
          // 676 — la sortie en un appui (avant : une ou deux flèches).
          const SizedBox(height: 10),
          BackToBookings676(accent: accent),
        ],
      ),
    );
  }

  static String _cardWhen(BookingModel b) {
    // Même libellé que les cartes de Réservations (date · heure).
    final day = bookingWhen655(b);
    if (!bookingShowsSlot655(b)) return day;
    final t = BookingModel.slotTime0812(b.timeSlot);
    if (t == null) return day;
    final slot = TimePhrase656.clock(t.$1, t.$2);
    return day.isEmpty ? slot : '$day · $slot';
  }

  Widget _line(BuildContext context,
      {required String key, required IconData icon, required String title, String sub = ''}) {
    return Padding(
      key: ValueKey<String>(key),
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          IconTile667(icon: icon, accent: accent, size: 36),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                const SizedBox(height: 1),
                Text(title, style: T661.bodyStrong(context).copyWith(fontSize: 15.5)),
                if (sub.trim().isNotEmpty) ...<Widget>[
                  const SizedBox(height: 2),
                  Text(sub.trim(), style: G662.secondary(context)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _who(BuildContext context, String name, String avatarUrl) {
    final n = name.trim().isNotEmpty ? name.trim() : '—';
    return Padding(
      key: const ValueKey<String>('rdv661_who'),
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: <Widget>[
          // 667 — portrait cerclé de la couleur du rôle (accueils v2).
          Face667(name: n == '—' ? '' : n, url: avatarUrl, accent: accent, size: 36),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'rdv661_with'.tr.replaceAll('{name}', n),
              style: T661.bodyStrong(context).copyWith(fontSize: 15.5),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buttons(BuildContext context, List<_RdvAct> acts) {
    return LayoutBuilder(builder: (context, c) {
      final double scale = MediaQuery.textScalerOf(context).scale(14) / 14;
      final bool row = c.maxWidth / acts.length >= 96 && scale <= 1.3;
      if (row) {
        return Row(
          children: <Widget>[
            for (int i = 0; i < acts.length; i++) ...<Widget>[
              if (i > 0) const SizedBox(width: 10),
              Expanded(child: _tile(context, acts[i], vertical: true)),
            ],
          ],
        );
      }
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          for (int i = 0; i < acts.length; i++) ...<Widget>[
            if (i > 0) const SizedBox(height: 10),
            _tile(context, acts[i], vertical: false),
          ],
        ],
      );
    });
  }

  Widget _tile(BuildContext context, _RdvAct a, {required bool vertical}) {
    final Color fg = D667.onTint(context, accent);
    final BorderRadius r = BorderRadius.circular(22);
    final Widget label = Text(
      a.label,
      textAlign: TextAlign.center,
      style: T661.button(fg).copyWith(fontSize: 14.5),
    );
    return Semantics(
      button: true,
      label: a.label,
      excludeSemantics: true,
      // 667 — tuile pâle du rôle, SANS contour (boutons secondaires v2).
      child: Material(
        key: ValueKey<String>(a.keyName),
        color: D667.tint(context, accent),
        borderRadius: r,
        child: InkWell(
          borderRadius: r,
          onTap: a.onTap,
          child: Container(
            constraints: BoxConstraints(minHeight: vertical ? 68 : U661.hSecondary, minWidth: double.infinity),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
            child: vertical
                ? Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Icon(a.icon, size: 22, color: fg),
                      const SizedBox(height: 6),
                      label,
                    ],
                  )
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: <Widget>[
                      Icon(a.icon, size: 20, color: fg),
                      const SizedBox(width: 10),
                      Flexible(child: label),
                    ],
                  ),
          ),
        ),
      ),
    );
  }
}
