// 655 (PAM, audit ZOE P1 n°1) — accueil gardien / promeneur : une annonce =
// une carte COURTE (service · animal, dates, « à 2 km », « Tu reçois 600 € »
// en gros, bouton « Voir ») ; la fiche complète s'ouvre au toucher, en place.
// Les annonces sont classées de la plus proche à la plus lointaine.
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/views/shared/my_price665.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/utils/km655.dart';
import 'package:flutter/material.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';

import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/post_price_estimator.dart';
import 'package:hopetsit/views/shared/pet_sheet655.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// `--dart-define=SHORT_POSTS_655=false` : les cartes complètes d'avant.
const bool kShortPosts655 = bool.fromEnvironment('SHORT_POSTS_655', defaultValue: true);

/// Réglage effectif (les tests peuvent le forcer).
class ShortPosts655 {
  ShortPosts655._();
  static bool on = kShortPosts655;
  static void reset() => on = kShortPosts655;
}

/// ZOE P2 (06/12) — le prix de MA candidature (négocié s'il a été accepté,
/// `pricing.negotiated2211`) remplace l'estimation calculée sur mes tarifs :
/// la carte et la fiche disent ce que la réservation dira (« Tu reçois
/// 16,67 € », pas 20 €). Candidatures en attente ou acceptées seulement.
/// postId → estimation. Pure.
Map<String, PostPriceEstimate> myApplicationPrices655(Iterable<Map<String, dynamic>> apps) {
  double? n(dynamic v) {
    if (v is num) return v.isFinite ? v.toDouble() : null;
    if (v is String) return double.tryParse(v.trim());
    return null;
  }

  final out = <String, PostPriceEstimate>{};
  for (final a in apps) {
    final st = (a['status']?.toString() ?? '').toLowerCase();
    if (st != 'pending' && st != 'accepted') continue;
    final pv = a['postId'];
    final postId = (pv is Map ? (pv['_id'] ?? pv['id']) : pv)?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    final pr = a['pricing'];
    if (pr is! Map) continue;
    final total = n(pr['totalPrice']);
    final net = n(pr['netPayout']) ?? n(pr['netAmount']);
    if (total == null || total <= 0 || net == null || net <= 0) continue;
    final cur = (pr['currency']?.toString() ?? '').trim().toUpperCase();
    out[postId] = PostPriceEstimate(
      brut: total,
      net: net,
      commission: (total - net) < 0 ? 0 : total - net,
      currency: cur.isEmpty ? 'EUR' : cur,
      breakdown: '',
      unit: '',
    );
  }
  return out;
}

/// 655 (audit ZOE n°16) — annonces où le propriétaire M'A CHOISI et n'a pas
/// encore payé : postId → prénom du propriétaire. Une candidature « accepted »
/// dont la réservation est payée, annulée ou refusée n'y est pas. Pure.
Map<String, String> chosenAwaitingPay655(Iterable<Map<String, dynamic>> apps) {
  final out = <String, String>{};
  for (final a in apps) {
    if ((a['status']?.toString() ?? '').toLowerCase() != 'accepted') continue;
    final postId = a['postId']?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    final b = a['bookingId'];
    if (b is Map) {
      final pay = (b['paymentStatus']?.toString() ?? '').toLowerCase();
      final st = (b['status']?.toString() ?? '').toLowerCase();
      if (pay == 'paid' || pay == 'refunded' || pay == 'refund') continue;
      if (const <String>{'cancelled', 'refunded', 'completed', 'rejected', 'expired'}.contains(st)) continue;
    }
    final o = a['owner'];
    String first = '';
    if (o is Map) {
      first = (o['firstName']?.toString() ?? '').trim();
      if (first.isEmpty) first = (o['name']?.toString() ?? '').trim().split(RegExp(r'\s+')).first;
    }
    out[postId] = first;
  }
  return out;
}

/// ZOE P3 (06/12) — demandes où MA candidature a été retenue (payée ou non,
/// hors annulée / refusée) : postId → prénom du propriétaire. Sur la fiche
/// complète, « Déjà réservé » (cadenas) devient « Camille a retenu ta
/// candidature » pour CE prestataire. Pure.
Map<String, String> chosenMine655(Iterable<Map<String, dynamic>> apps) {
  final out = <String, String>{};
  for (final a in apps) {
    if ((a['status']?.toString() ?? '').toLowerCase() != 'accepted') continue;
    final pv = a['postId'];
    final postId = (pv is Map ? (pv['_id'] ?? pv['id']) : pv)?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    final b = a['bookingId'];
    if (b is Map) {
      final st = (b['status']?.toString() ?? '').toLowerCase();
      if (const <String>{'cancelled', 'rejected', 'expired', 'refunded'}.contains(st)) continue;
    }
    final o = a['owner'];
    String first = '';
    if (o is Map) {
      first = (o['firstName']?.toString() ?? '').trim();
      if (first.isEmpty) first = (o['name']?.toString() ?? '').trim().split(RegExp(r'\s+')).first;
    }
    out[postId] = first;
  }
  return out;
}

/// BOB 06/12 — le propriétaire a retenu UNE AUTRE candidature de la même
/// demande sans payer : le serveur pose `otherChosen655: true` sur la mienne
/// (encore en attente). Absent (ancien serveur) → rien. Pure.
Set<String> otherChosen655(Iterable<Map<String, dynamic>> apps) {
  final out = <String>{};
  for (final a in apps) {
    if ((a['status']?.toString() ?? '').toLowerCase() != 'pending') continue;
    if (a['otherChosen655'] != true) continue;
    final pv = a['postId'];
    final postId = (pv is Map ? (pv['_id'] ?? pv['id']) : pv)?.toString() ?? '';
    if (postId.isEmpty || postId == 'null') continue;
    out.add(postId);
  }
  return out;
}

/// « Camille t'a choisi · paiement attendu » (prénom inconnu : « Le propriétaire »).
String chosenLine655(String first) =>
    'post655_chosen_line'.tr.nom667('{name}', first.isNotEmpty ? first : 'ux651_owner_fallback'.tr);

class ShortPostCard655 extends StatelessWidget {
  const ShortPostCard655({
    super.key,
    required this.postId,
    required this.accent,
    required this.title,
    required this.dates,
    required this.km,
    required this.city,
    required this.gain,
    required this.hint,
    required this.sent,
    required this.reserved,
    required this.boosted,
    required this.onOpen,
    this.chosenBy,
    this.kmExact,
    this.kmServer,
    this.pets = const <PostPet>[],
    this.keptBy,
    this.otherChosen = false,
    this.time = '',
    this.duration = '',
    this.place = '',
  });

  /// 667 — « Tu gardes son chien chez Corinne » ; '' = rien à dire.
  final String place;
  /// 661 — heure (« 14:00 → 15:00 ») ; '' = aucune heure réelle.
  final String time;
  /// 661 — durée lisible (« 45 min », « 3 jours ») ; '' = inconnue.
  final String duration;

  /// ZOE P3 — ma candidature retenue (payée ou non) : prénom du propriétaire.
  final String? keptBy;
  /// BOB 06/12 — un autre profil est retenu, ma candidature reste ouverte.
  final bool otherChosen;

  final String postId;
  final Color accent;
  /// « Garde à domicile · Rex ».
  final String title;
  final String dates;
  final int? km;
  /// 655 (lot 8) — distance exacte (profil → point affiché) : écrite comme
  /// sur la PawMap (« 500 m », « 3.8 km ») ; prioritaire sur [km].
  final double? kmExact;

  /// Lot 9 (BOB B) — `distanceKm655` du serveur (« à ~8 km », la même que
  /// chez le propriétaire) : passe avant [kmExact] et [km].
  final double? kmServer;

  /// Lot 10 (Daniel : « l'animal est essentiel ») — vignette(s) à gauche et
  /// 1re ligne « Rex · Golden retriever · 3 ans » AVANT le service.
  final List<PostPet> pets;
  final String city;
  /// Montant net déjà formaté (« 600 € ») ; '' = inconnu.
  final String gain;
  /// Phrase à la place du gain quand le tarif manque.
  final String hint;
  final bool sent;
  final bool reserved;
  final bool boosted;
  final VoidCallback onOpen;

  /// 655 — prénom du propriétaire qui m'a choisi (paiement attendu) ; null sinon.
  final String? chosenBy;

  @override
  Widget build(BuildContext context) {
    final String where = <String>[
      if (kmServer != null && approxKm655(kmServer!).isNotEmpty)
        'post655_dist'.tr.replaceAll('{d}', approxKm655(kmServer!))
      else if (kmExact != null && pawKm655(kmExact!).isNotEmpty)
        'post655_dist'.tr.replaceAll('{d}', pawKm655(kmExact!))
      else if (km != null)
        Units657.text('post655_km'.tr.replaceAll('{km}', '${km! < 1 ? 1 : km}')),
      if (city.isNotEmpty) city,
    ].join(' · ');
    // 09/12 (lot E) — grammaire de statut commune : une candidature retenue
    // n'est plus jamais « Candidature envoyée » ; acceptée → « Candidature
    // acceptée » + « En attente du paiement du propriétaire », puis
    // « Réservation payée ».
    final List<StatusLabel0912> statusAll = providerPostStatus0912(
      chosenAwaitingPay: chosenBy != null,
      kept: keptBy != null,
      reserved: reserved,
      sent: sent,
      otherChosen: otherChosen,
    );
    // 661 — une seule pastille partout, sauf « acceptée » + « en attente du
    // paiement » : la 2e dit ce qui se passe ensuite, on la garde.
    final List<StatusLabel0912> status = statusAll;
    final bool a661 = Apply661.on;
    final String when = a661
        ? <String>[dates, time].where((x) => x.trim().isNotEmpty).join(' · ')
        : dates;
    final String note = a661 ? applyNote661(pets) : '';
    final bool canApply = !sent && !reserved && chosenBy == null && keptBy == null;
    // 667 — maquettes « accueils v2 » : la photo de l'animal en tête avec « Tu
    // reçois 40 € », puis l'animal, le service, quand / combien de temps / où,
    // le lieu de la garde dans un encart teinté, « À savoir », les statuts et
    // le bouton. Sans photo : la vignette à gauche, comme avant.
    final String photo = pets.isEmpty
        ? ''
        : (pets.first.avatar.isNotEmpty
            ? pets.first.avatar
            : (pets.first.photos.isNotEmpty ? pets.first.photos.first.url : ''));
    final bool hero = photo.startsWith('http');
    final Color deep = D667.onTint(context, accent);
    final Widget gainPill = gain.isEmpty
        ? const SizedBox.shrink()
        : Container(
            key: ValueKey<String>('short655_gain_$postId'),
            constraints: const BoxConstraints(minHeight: 34),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            decoration: BoxDecoration(
              color: D667.card(context),
              borderRadius: BorderRadius.circular(17),
              boxShadow: <BoxShadow>[
                BoxShadow(color: AppColors.shadow(0.12), blurRadius: 12, offset: const Offset(0, 4)),
              ],
            ),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                '${'post_gain_you_get'.tr} $gain',
                maxLines: 1,
                style: T661.title(context, 15, color: deep),
              ),
            ),
          );
    final String pl = keepDots667(petLine655(pets));
    final Widget head = hero
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(pl.isNotEmpty ? pl : title,
                  key: pl.isNotEmpty ? ValueKey<String>('short655_pet_$postId') : null,
                  style: T661.title(context, 18)),
              if (pl.isNotEmpty && title.isNotEmpty)
                OneLine657(
                  child: Text(title,
                      maxLines: 1,
                      style: T661.bodyStrong(context, color: D667.accent(context, accent)).copyWith(fontSize: 13.5)),
                ),
            ],
          )
        : Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (pets.isNotEmpty) ...[
                PetThumbStack655(pets: pets, size: 56, color: accent),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(pl.isNotEmpty ? pl : title,
                        key: pl.isNotEmpty ? ValueKey<String>('short655_pet_$postId') : null,
                        style: T661.title(context, 17)),
                    if (pl.isNotEmpty && title.isNotEmpty)
                      OneLine657(
                        child: Text(title,
                            maxLines: 1,
                            style: T661.bodyStrong(context, color: D667.accent(context, accent)).copyWith(fontSize: 13)),
                      ),
                  ],
                ),
              ),
              if (gain.isNotEmpty) ...[
                const SizedBox(width: 10),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 120),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text('post_gain_you_get'.tr, style: T661.caption(context, color: D667.soft(context))),
                      FittedBox(
                        key: ValueKey<String>('short655_gain_$postId'),
                        fit: BoxFit.scaleDown,
                        child: Text(gain, maxLines: 1, style: T661.title(context, 22, color: deep)),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          );
    Widget meta2(IconData icon, String text) => Row(
          children: [
            Icon(icon, size: 16, color: D667.accent(context, accent)),
            const SizedBox(width: 7),
            // 662 — chacun sur UNE ligne (réduit légèrement plutôt que coupé).
            Expanded(
              child: OneLine657(
                allowTwoLines: false,
                child: Text(text,
                    maxLines: 1,
                    softWrap: false,
                    style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 13.5)),
              ),
            ),
          ],
        );
    Widget metaLoose(IconData icon, String text) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 16, color: D667.accent(context, accent)),
            const SizedBox(width: 7),
            Flexible(
              child: Text(text,
                  maxLines: 2,
                  style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 13.5)),
            ),
          ],
        );
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: RepaintBoundary(
        child: Card661u(
          accent: accent,
          onTap: onOpen,
          padding: EdgeInsets.zero,
          borderColor: boosted ? accent : null,
          child: Column(
            key: ValueKey<String>('short655_$postId'),
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (hero)
                SizedBox(
                  height: 150,
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Image(
                        image: CachedNetworkImageProvider(photo, maxWidth: 900),
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => ColoredBox(color: D667.tint(context, accent)),
                      ),
                      if (gain.isNotEmpty) Positioned(left: 12, bottom: 12, child: gainPill),
                    ],
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    head,
                    const SizedBox(height: 8),
                    if (when.isNotEmpty) meta2(Icons.calendar_today_rounded, when),
                    // Durée et lieu côte à côte quand ils tiennent ; sinon le lieu
                    // passe dessous (« 300 Min. » n'est jamais coupé).
                    if ((a661 && duration.isNotEmpty) || where.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 14,
                        runSpacing: 6,
                        children: [
                          if (a661 && duration.isNotEmpty) metaLoose(Icons.timelapse_rounded, duration),
                          if (where.isNotEmpty) metaLoose(Icons.place_rounded, where),
                        ],
                      ),
                    ],
                    // 667 — chez qui se passe la garde, en pleine largeur.
                    if (place.isNotEmpty)
                      Padding(
                        key: ValueKey<String>('short667_place_$postId'),
                        padding: const EdgeInsets.only(top: 12),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                          decoration: BoxDecoration(
                            color: D667.tint(context, accent),
                            borderRadius: BorderRadius.circular(D667.rInfo),
                          ),
                          child: Row(
                            children: [
                              Icon(Icons.home_rounded, size: 18, color: deep),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  place,
                                  maxLines: 2,
                                  style: T661.bodyStrong(context, color: deep).copyWith(fontSize: 14.5, fontWeight: FontWeight.w700),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    // 662 — sans tarif, la phrase « Ajoute ton prix… » en pleine largeur.
                    if (gain.isEmpty && hint.isNotEmpty)
                      Padding(
                        key: ValueKey<String>('short655_hint_$postId'),
                        padding: const EdgeInsets.only(top: 10),
                        child: Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                          decoration: BoxDecoration(
                            color: D667.quiet(context),
                            borderRadius: BorderRadius.circular(D667.rInfo),
                          ),
                          child: Row(
                            children: [
                              Icon(Icons.euro_rounded, size: 15, color: deep),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(hint,
                                    maxLines: 4,
                                    style: T661.bodyStrong(context, color: deep).copyWith(fontSize: 13)),
                              ),
                            ],
                          ),
                        ),
                      ),
                    if (note.isNotEmpty)
                      Padding(
                        key: ValueKey<String>('apply661_short_note_$postId'),
                        padding: const EdgeInsets.only(top: 10),
                        child: Text.rich(
                          TextSpan(children: [
                            TextSpan(
                              text: '${'apply661_to_know'.tr} : ',
                              style: T661.bodyStrong(context).copyWith(fontSize: 13.5),
                            ),
                            TextSpan(text: note),
                          ]),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 13.5),
                        ),
                      ),
                    if (status.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      StatusChips0912(
                        key: ValueKey<String>('st0912_post_$postId'),
                        labels: status,
                        expand: false,
                        dense: true,
                      ),
                    ],
                    const SizedBox(height: 14),
                    KeyedSubtree(
                      key: ValueKey<String>('short655_open_$postId'),
                      child: a661 && canApply
                          ? Primary661(
                              label: 'apply661_see_apply'.tr,
                              icon: Icons.arrow_forward_rounded,
                              accent: accent,
                              height: 52,
                              fontSize: 16,
                              onTap: onOpen,
                            )
                          : Secondary661(
                              label: 'post655_see'.tr,
                              icon: Icons.visibility_rounded,
                              accent: accent,
                              height: 46,
                              onTap: onOpen,
                            ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 667 (BOB) — « Rex · Golden retriever » : quand la ligne passe à la ligne,
/// le « · » reste en fin de ligne 1 (espace insécable avant lui), jamais en
/// tête de ligne 2. Affichage seulement.
String keepDots667(String s) => s.replaceAll(' · ', '\u00A0· ');

// ════════════════════════════════════════════════════════════════════════════
// 661 (Daniel, 09/12 — « 2 ter ») — côté gardien et promeneur : LIRE une
// demande et POSTULER, beaucoup plus lisible. Rendu seulement : aucune logique
// métier ni aucun appel réseau ici (le montant est celui que l'écran fournit).
// `--dart-define=APPLY_661=false` : la fiche et la carte d'avant.
// ════════════════════════════════════════════════════════════════════════════

const bool kApply661 = bool.fromEnvironment('APPLY_661', defaultValue: true);

/// Réglage effectif (les tests peuvent le forcer).
class Apply661 {
  Apply661._();
  static bool on = kApply661;
  static void reset() => on = kApply661;
}

/// Consigne qui compte AVANT de s'engager (comportement à connaître,
/// particularités, allergies) — texte libre saisi par le propriétaire ;
/// '' sinon. Plusieurs animaux : « Rex : … ». Pure.
String applyNote661(List<PostPet> pets) {
  for (final p in pets) {
    final parts = <String>[
      p.behavior.trim(),
      ...p.particularities.map((e) => e.trim()),
      p.medicationAllergies.trim(),
    ].where((s) => s.isNotEmpty).toList();
    if (parts.isEmpty) continue;
    final txt = parts.join(' · ');
    final name = p.petName.trim();
    return pets.length > 1 && name.isNotEmpty ? '$name : $txt' : txt;
  }
  return '';
}

/// Durée lisible : promenade → « 45 min » ; garde → « 3 jours » (nuits pour
/// une garde de nuit / longue). '' si inconnue. Pure (hors langue).
String applyDuration661({
  required String serviceType,
  int? walkMinutes,
  DateTime? start,
  DateTime? end,

  /// 667 (« 2 jours partout ») — la demande : son nombre de jours vient du
  /// serveur (`billing667`), sinon du repli commun de l'app.
  PostModel? post,
}) {
  final s = serviceType.trim().toLowerCase().replaceAll('-', '_').replaceAll(' ', '_');
  if (s == 'dog_walking' || s == 'walking') {
    if (walkMinutes == null || walkMinutes <= 0) return '';
    return 'apply661_min'.tr.replaceAll('{n}', '$walkMinutes');
  }
  if (start == null || end == null) return '';
  final a = DateTime(start.toLocal().year, start.toLocal().month, start.toLocal().day);
  final b = DateTime(end.toLocal().year, end.toLocal().month, end.toLocal().day);
  final diff = b.difference(a).inDays;
  if (diff < 0) return '';
  final bool nights = s == 'overnight_stay' || s == 'overnight' || s == 'long_stay' || s == 'longstay';
  if (nights) {
    if (diff <= 0) return '';
    return diff == 1 ? 'apply661_night_one'.tr : 'apply661_nights'.tr.replaceAll('{n}', '$diff');
  }
  // Visites et garderie : un passage par jour de calendrier. Garde : le nombre
  // facturé, jamais un autre calcul ici.
  final bool perDay = s == 'home_visit' || s == 'day_care' || s == 'garderie';
  final int days = perDay
      ? diff + 1
      : ((post == null ? null : ServerBilling667.daysOf(post.id)) ??
          billedDays667(start, end,
              dayOnly: post?.dayOnly, startDay: post?.startDay ?? '', endDay: post?.endDay ?? '', dateMode: post?.dateMode ?? ''));
  return days == 1 ? 'apply661_day_one'.tr : 'apply661_days'.tr.replaceAll('{n}', '$days');
}

/// Une ligne icône + texte (sans pastille ni encadré).
/// 661 (PAM, finition) — icône discrète, texte anthracite.
class _Fact661 extends StatelessWidget {
  const _Fact661({required this.icon, required this.text, required this.ink});
  final IconData icon;
  final String text;
  // ignore: unused_element_parameter
  final Color ink;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(icon, size: 18, color: U661.muted(context)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: CareText677(text, maxLines: 3, style: T661.bodyStrong(context).copyWith(fontWeight: FontWeight.w500)),
          ),
        ],
      ),
    );
  }
}

/// « Tu touches  45 € » en grand ; sans montant : la phrase qui dit quoi faire
/// (un appui ouvre Mes tarifs si [onHintTap]).
/// 661 (PAM, finition) — encart crème, montant ANTHRACITE (l'accent du profil
/// reste réservé au bouton « Postuler »).
class ApplyGainPanel661 extends StatelessWidget {
  const ApplyGainPanel661({
    super.key,
    required this.accent,
    required this.gain,
    this.hint = '',
    this.onHintTap,
    this.gainNote = '',
  });

  final Color accent;
  /// Montant net déjà formaté (« 45 € ») ; '' = inconnu.
  final String gain;
  final String hint;
  final VoidCallback? onHintTap;
  /// Sous-titre du montant ('' = « Montant net pour toi… ») ; 661 : « Prix
  /// fixé par le propriétaire » quand la demande porte ce marqueur.
  final String gainNote;

  @override
  Widget build(BuildContext context) {
    if (gain.isEmpty && hint.isEmpty) return const SizedBox.shrink();
    final Widget body = gain.isNotEmpty
        ? Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: <Widget>[
              Expanded(
                flex: 3,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Text('apply661_you_get'.tr, maxLines: 1, style: T661.bodyStrong(context)),
                    const SizedBox(height: 2),
                    KeyedSubtree(
                      key: const ValueKey<String>('apply661_gain_note'),
                      child: Text(
                        gainNote.trim().isNotEmpty ? gainNote.trim() : 'apply661_net_note'.tr,
                        maxLines: 3,
                        style: T661.caption(context).copyWith(fontSize: 12.5),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Flexible(
                flex: 2,
                child: FittedBox(
                  key: const ValueKey<String>('apply661_gain'),
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerEnd,
                  child: Text(
                    gain,
                    maxLines: 1,
                    style: T661.amount(context, total: true).copyWith(fontSize: 26, letterSpacing: -0.4),
                  ),
                ),
              ),
            ],
          )
        : Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Icon(Icons.euro_rounded, size: 18, color: U661.muted(context)),
              const SizedBox(width: 10),
              Expanded(
                child: KeyedSubtree(
                  key: const ValueKey<String>('apply661_gain_hint'),
                  child: Text(hint, maxLines: 4, style: T661.bodyStrong(context).copyWith(fontSize: 14)),
                ),
              ),
              if (onHintTap != null) Icon(Icons.chevron_right_rounded, size: 20, color: U661.muted(context)),
            ],
          );
    return Material(
      color: U661.quiet(context),
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: gain.isEmpty ? onHintTap : null,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          child: body,
        ),
      ),
    );
  }
}

/// « À savoir : … » — la consigne qui compte, toujours visible avant de
/// s'engager. 661 (PAM, finition) : encart jaune doux (attention), texte
/// anthracite, jamais la couleur seule : icône + mot.
class ApplyNote661 extends StatelessWidget {
  const ApplyNote661({super.key, required this.note});
  final String note;

  @override
  Widget build(BuildContext context) {
    if (note.trim().isEmpty) return const SizedBox.shrink();
    final bool dark = U661.dark(context);
    return Padding(
      key: const ValueKey<String>('apply661_note'),
      padding: const EdgeInsets.only(top: 12),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
        decoration: BoxDecoration(
          color: dark ? U661.todoBgDark : U661.todoBgLight,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Padding(
              padding: const EdgeInsets.only(top: 1),
              child: Icon(Icons.info_outline_rounded, size: 18,
                  color: dark ? U661.todoFgDark : U661.todoFgLight),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text.rich(
                TextSpan(children: <InlineSpan>[
                  TextSpan(
                    text: '${'apply661_to_know'.tr} : ',
                    style: T661.bodyStrong(context, color: dark ? U661.todoFgDark : U661.todoFgLight)
                        .copyWith(fontSize: 14),
                  ),
                  TextSpan(text: note.trim(), style: T661.body(context).copyWith(fontSize: 14)),
                ]),
                maxLines: 4,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// LE résumé en haut de la fiche (prestataire) : animal (photo, prénom),
/// service, date et heure, durée, zone et distance, « Tu touches », consigne.
class ApplyFacts661 extends StatelessWidget {
  const ApplyFacts661({
    super.key,
    required this.accent,
    required this.pets,
    required this.service,
    this.date = '',
    this.time = '',
    this.duration = '',
    this.where = '',
    this.gain = '',
    this.hint = '',
    this.onHintTap,
    this.onPetTap,
    this.gainNote = '',
    this.place = '',
  });

  /// 667 — le lieu de la garde, en une phrase.
  final String place;

  final Color accent;
  final List<PostPet> pets;
  final String service;
  final String date;
  final String time;
  final String duration;
  final String where;
  final String gain;
  final String hint;
  final VoidCallback? onHintTap;
  final VoidCallback? onPetTap;
  final String gainNote;

  @override
  Widget build(BuildContext context) {
    final Color ink = U661.muted(context);
    final String petText = keepDots667(petLine655(pets));
    final String when = <String>[date, time].where((s) => s.trim().isNotEmpty).join(' · ');
    final String note = applyNote661(pets);
    return Column(
      key: const ValueKey<String>('apply661_facts'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: <Widget>[
            if (pets.isNotEmpty) ...<Widget>[
              GestureDetector(
                onTap: onPetTap,
                child: PetThumbStack655(pets: pets, size: 60.w, color: accent),
              ),
              const SizedBox(width: 14),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  if (petText.isNotEmpty)
                    KeyedSubtree(
                      key: const ValueKey<String>('apply661_pet'),
                      child: Text(petText, maxLines: 2, style: T661.cardTitle(context).copyWith(fontSize: 18)),
                    ),
                  if (service.trim().isNotEmpty) ...<Widget>[
                    const SizedBox(height: 2),
                    KeyedSubtree(
                      key: const ValueKey<String>('apply661_service'),
                      child: Text(
                        service,
                        maxLines: 2,
                        style: petText.isNotEmpty
                            ? T661.bodyStrong(context, color: U661.accentText(context, accent)).copyWith(fontSize: 14.5)
                            : T661.cardTitle(context).copyWith(fontSize: 18),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        if (when.isNotEmpty) _Fact661(icon: Icons.event_outlined, text: when, ink: ink),
        if (duration.isNotEmpty) _Fact661(icon: Icons.schedule_rounded, text: duration, ink: ink),
        if (where.isNotEmpty) _Fact661(icon: Icons.place_outlined, text: where, ink: ink),
        if (place.isNotEmpty)
          KeyedSubtree(
            key: const ValueKey<String>('apply667_place'),
            child: _Fact661(icon: Icons.home_outlined, text: place, ink: ink),
          ),
        if (gain.isNotEmpty || hint.isNotEmpty) ...<Widget>[
          const SizedBox(height: 16),
          ApplyGainPanel661(accent: accent, gain: gain, hint: hint, onHintTap: onHintTap, gainNote: gainNote),
        ],
        ApplyNote661(note: note),
      ],
    );
  }
}

/// Section repliée (« Tous les détails », « Fiche de Rex ») : un appui ouvre.
class Collapsible661 extends StatefulWidget {
  const Collapsible661({
    super.key,
    required this.title,
    required this.accent,
    required this.child,
    this.icon = Icons.expand_more_rounded,
    this.openTitle,
    this.initiallyOpen = false,
  });

  final String title;
  final String? openTitle;
  final Color accent;
  final IconData icon;
  final Widget child;
  final bool initiallyOpen;

  @override
  State<Collapsible661> createState() => _Collapsible661State();
}

class _Collapsible661State extends State<Collapsible661> {
  late bool _open = widget.initiallyOpen;

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — rubrique repliée sobre : texte anthracite,
    // icônes discrètes (plus de couleur du rôle).
    final Color ink = U661.ink(context);
    final Color icon = U661.muted(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Semantics(
          button: true,
          expanded: _open,
          child: InkWell(
            key: widget.key is ValueKey<String>
                ? ValueKey<String>('${(widget.key! as ValueKey<String>).value}_toggle')
                : null,
            borderRadius: BorderRadius.circular(12.r),
            onTap: () => setState(() => _open = !_open),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 2),
              child: Row(
                children: <Widget>[
                  Icon(widget.icon, size: 18, color: icon),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      _open ? (widget.openTitle ?? widget.title) : widget.title,
                      maxLines: 2,
                      style: T661.bodyStrong(context, color: ink),
                    ),
                  ),
                  Icon(
                    _open ? Icons.keyboard_arrow_up_rounded : Icons.keyboard_arrow_down_rounded,
                    size: 22,
                    color: icon,
                  ),
                ],
              ),
            ),
          ),
        ),
        if (_open) widget.child,
      ],
    );
  }
}

/// État de la barre collante.
enum ApplyBarState661 { apply, loading, sent }

/// 661 — la barre « Postuler » TOUJOURS visible (hors défilement), au-dessus
/// du menu : « Tu touches 45 € » + le bouton. Après l'envoi : « Candidature
/// envoyée » + « Suivre ».
class ApplyBar661 extends StatelessWidget {
  const ApplyBar661({
    super.key,
    required this.accent,
    required this.state,
    required this.onApply,
    this.gain = '',
    this.title = '',
    this.onTrack,
  });

  final Color accent;
  final ApplyBarState661 state;
  final String gain;
  /// Service · animal, quand le montant n'est pas connu.
  final String title;
  final VoidCallback onApply;
  final VoidCallback? onTrack;

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — barre blanche à filet fin, sans ombre colorée ;
    // montant anthracite, « Postuler » plein et à plat.
    final bool sent = state == ApplyBarState661.sent;
    final Widget left = sent
        ? Row(
            children: <Widget>[
              Icon(Icons.check_circle_rounded, size: 20, color: U661.accentText(context, accent)),
              const SizedBox(width: 8),
              Expanded(
                child: Text('apply661_sent_title'.tr, maxLines: 2, style: T661.bodyStrong(context)),
              ),
            ],
          )
        : Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: gain.isNotEmpty
                ? <Widget>[
                    Text('apply661_you_get'.tr, maxLines: 1, style: T661.caption(context).copyWith(fontSize: 12)),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerStart,
                      child: Text(gain, maxLines: 1, style: T661.amount(context, total: true).copyWith(fontSize: 21)),
                    ),
                  ]
                : <Widget>[
                    Text(title, maxLines: 2, style: T661.bodyStrong(context).copyWith(fontSize: 14)),
                  ],
          );
    return Material(
      key: const ValueKey<String>('apply661_bar'),
      // 18/12 (contrôle 667) : fond crème sur la page crème = barre grisâtre ;
      // teinte pâle du rôle (opaque), filet du même rôle.
      color: D667.tint(context, accent),
      elevation: 0,
      borderRadius: BorderRadius.circular(U661.rCard),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(U661.rCard),
          border: Border.all(color: D667.line(context, accent)),
          boxShadow: U661.dark(context)
              ? const <BoxShadow>[]
              : <BoxShadow>[
                  BoxShadow(color: AppColors.shadow(0.06), blurRadius: 14, offset: const Offset(0, 4)),
                ],
        ),
        padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
        child: Row(
          children: <Widget>[
            Expanded(child: left),
            const SizedBox(width: 10),
            if (sent)
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: 160.w),
                child: Secondary661(
                  key: const ValueKey<String>('apply661_bar_track'),
                  label: 'apply661_track_short'.tr,
                  icon: Icons.event_note_outlined,
                  onTap: onTrack,
                ),
              )
            else
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: 170.w, minWidth: 120),
                child: Primary661(
                  key: const ValueKey<String>('apply661_bar_apply'),
                  label: 'apply661_apply'.tr,
                  accent: accent,
                  height: 48,
                  loading: state == ApplyBarState661.loading,
                  onTap: state == ApplyBarState661.loading ? null : onApply,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// 665 — devise du prix que je propose : celle de la demande, sinon de mon
/// estimation, sinon la mienne (euro par défaut). Pure.
String priceCurrency665(PostModel post, PostPriceEstimate? e) {
  final String p = post.budgetCurrency.trim().toUpperCase();
  if (p.isNotEmpty) return p;
  final String c = (e?.currency ?? '').trim().toUpperCase();
  return c.isEmpty ? 'EUR' : c;
}

/// 661 — la feuille COURTE avant l'envoi : ce que je fais, ce que je touche,
/// ce qui se passe ensuite. Un bouton « Envoyer ma candidature ». Rend `true`
/// si la personne confirme. Aucun appel réseau ici : c'est l'écran qui envoie.
Future<bool> showApplySheet661(
  BuildContext context, {
  required Color accent,
  required List<PostPet> pets,
  required String service,
  String date = '',
  String time = '',
  String where = '',
  String place = '', // 667
  String gain = '',
  String hint = '',
  String ownerFirst = '',
  String duration = '',
  String gainNote = '',
  // 665 — « Proposer un autre prix » : demande concernée ('' = pas proposé),
  // prix de départ (net), devise.
  String postId = '',
  double? net665,
  String currency665 = 'EUR',
}) async {
  ApplyPrice665.put(postId, null); // rien d'un essai précédent
  final bool? ok = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: U661.bg(context),
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    builder: (ctx) => ApplySheet661(
      accent: accent,
      pets: pets,
      service: service,
      date: date,
      time: time,
      where: where,
      place: place,
      gain: gain,
      hint: hint,
      ownerFirst: ownerFirst,
      duration: duration,
      gainNote: gainNote,
      postId: postId,
      net665: net665,
      currency665: currency665,
    ),
  );
  if (ok != true) ApplyPrice665.put(postId, null);
  return ok == true;
}

/// Contenu de la feuille (testable seul).
class ApplySheet661 extends StatefulWidget {
  const ApplySheet661({
    super.key,
    required this.accent,
    required this.pets,
    required this.service,
    this.date = '',
    this.time = '',
    this.where = '',
    this.place = '',
    this.gain = '',
    this.hint = '',
    this.ownerFirst = '',
    this.duration = '',
    this.gainNote = '',
    this.postId = '',
    this.net665,
    this.currency665 = 'EUR',
  });

  final Color accent;
  final List<PostPet> pets;
  final String service;
  final String date;
  final String time;
  final String where;
  final String place;
  final String gain;
  final String hint;
  final String ownerFirst;
  final String duration;
  final String gainNote;
  final String postId;
  final double? net665;
  final String currency665;

  @override
  State<ApplySheet661> createState() => _ApplySheet661State();
}

class _ApplySheet661State extends State<ApplySheet661> {
  /// 665 — mon prix pour cette demande ; null = le prix de départ.
  double? _mine;

  Future<void> _editPrice665() async {
    final double? v = await showMyPriceSheet665(
      context,
      accent: widget.accent,
      currency: widget.currency665,
      currentNet: widget.net665,
      ownerFirst: widget.ownerFirst,
    );
    if (v == null || !mounted) return;
    ApplyPrice665.put(widget.postId, v);
    setState(() => _mine = v);
  }

  void _resetPrice665() {
    ApplyPrice665.put(widget.postId, null);
    setState(() => _mine = null);
  }

  @override
  Widget build(BuildContext context) {
    final Color accent = widget.accent;
    final List<PostPet> pets = widget.pets;
    final String service = widget.service, date = widget.date, time = widget.time, where = widget.where;
    final String ownerFirst = widget.ownerFirst, duration = widget.duration;
    final double? mine = _mine;
    final String mineText = mine == null ? '' : CurrencyHelper.formatCompact(widget.currency665, mine);
    final String gain = mine == null ? widget.gain : mineText;
    final String hint = widget.hint;
    final String gainNote = mine == null
        ? widget.gainNote
        : 'price665_mine_note'
            .tr
            .nom667('{name}', ownerFirst.trim().isEmpty ? 'ux651_owner_fallback'.tr : ownerFirst.trim())
            .replaceAll('{total}', CurrencyHelper.format(widget.currency665, ownerTotal665(mine, 0.2, widget.currency665)));
    final String info = ownerFirst.trim().isNotEmpty
        ? 'apply661_sheet_info'.tr.nom667('{name}', ownerFirst.trim())
        : 'apply661_sheet_info_anon'.tr;
    return Column(
      key: const ValueKey<String>('apply661_sheet'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Flexible(
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(20.w, 10.h, 20.w, 4.h),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Center(
                  child: Container(
                    width: 40.w,
                    height: 4.h,
                    decoration: BoxDecoration(
                      color: U661.line(context),
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Text('apply661_sheet_title'.tr, maxLines: 2, style: T661.screenTitle(context).copyWith(fontSize: 20)),
                const SizedBox(height: 16),
                ApplyFacts661(
                  accent: accent,
                  pets: pets,
                  service: service,
                  date: date,
                  time: time,
                  duration: duration,
                  where: where,
                  place: widget.place,
                  gain: gain,
                  hint: hint,
                  gainNote: gainNote,
                ),
                // 665 — négocier AVANT d'envoyer : mon prix part avec ma
                // candidature ; le propriétaire choisit ou répond.
                if (widget.postId.isNotEmpty) ...<Widget>[
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: Secondary661(
                      key: const ValueKey<String>('price665_open'),
                      label: (gain.isEmpty ? 'price665_propose_first' : 'price665_propose').tr,
                      icon: Icons.edit_rounded,
                      accent: accent,
                      onTap: _editPrice665,
                    ),
                  ),
                  if (mine != null)
                    Center(
                      child: Link661(
                        key: const ValueKey<String>('price665_reset'),
                        label: 'price665_back'.tr,
                        onTap: _resetPrice665,
                      ),
                    ),
                ],
                const SizedBox(height: 16),
                Text(info, maxLines: 4, style: T661.secondary(context)),
              ],
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(20.w, 10.h, 20.w, 6.h + appBottomInset(context)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Primary661(
                key: const ValueKey<String>('apply661_sheet_send'),
                label: mine == null ? 'apply661_send'.tr : 'price665_send_at'.tr.replaceAll('{amount}', mineText),
                accent: accent,
                onTap: () => Navigator.of(context).pop(true),
              ),
              const SizedBox(height: 4),
              Center(
                child: Link661(
                  key: const ValueKey<String>('apply661_sheet_cancel'),
                  label: 'apply661_cancel'.tr,
                  onTap: () => Navigator.of(context).pop(false),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// 661 — après l'envoi, sur la fiche : « Candidature envoyée », le statut, la
/// prochaine étape, puis « Suivre dans Réservations » et « Ajouter un message ».
class ApplySent661 extends StatelessWidget {
  const ApplySent661({
    super.key,
    required this.accent,
    this.ownerFirst = '',
    this.onTrack,
    this.onMessage,
  });

  final Color accent;
  final String ownerFirst;
  final VoidCallback? onTrack;
  final VoidCallback? onMessage;

  @override
  Widget build(BuildContext context) {
    // 661 (PAM, finition) — carte blanche à filet fin : coche de l'accent,
    // titre, statut et prochaine étape en deux lignes calmes, puis le bouton.
    final String name = ownerFirst.trim();
    Widget line(String label, String value) => Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text.rich(
            TextSpan(children: <InlineSpan>[
              TextSpan(text: '$label : ', style: T661.body(context, color: U661.soft(context)).copyWith(fontSize: 14)),
              TextSpan(text: value, style: T661.body(context).copyWith(fontSize: 14)),
            ]),
            maxLines: 4,
          ),
        );
    return Card661u(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Icon(Icons.check_circle_rounded, size: 22, color: U661.accentText(context, accent)),
              const SizedBox(width: 10),
              Expanded(
                child: KeyedSubtree(
                  key: const ValueKey<String>('apply661_sent_title'),
                  child: Text('apply661_sent_title'.tr, maxLines: 2, style: T661.cardTitle(context)),
                ),
              ),
            ],
          ),
          line(
            'apply661_status_label'.tr,
            name.isNotEmpty ? 'apply661_status'.tr.nom667('{name}', name) : 'apply661_status_anon'.tr,
          ),
          line(
            'apply661_next_label'.tr,
            'post655_next'.tr.nom667('{name}', name.isNotEmpty ? name : 'ux651_owner_fallback'.tr),
          ),
          if (onTrack != null) ...<Widget>[
            const SizedBox(height: 16),
            Primary661(
              key: const ValueKey<String>('apply661_track'),
              label: 'apply661_track'.tr,
              accent: accent,
              onTap: onTrack,
            ),
          ],
          if (onMessage != null) ...<Widget>[
            const SizedBox(height: 8),
            Secondary661(
              key: const ValueKey<String>('apply661_message'),
              label: 'apply661_add_message'.tr,
              icon: Icons.chat_bubble_outline_rounded,
              onTap: onMessage,
            ),
          ],
        ],
      ),
    );
  }
}
