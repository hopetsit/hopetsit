// 661 (Daniel, 09/12 — point 4, règles d et e) — accueil propriétaire
// simplifié : UNE carte principale en haut, puis le nombre de prestataires
// proches et l'accès PawMap.
//
// Choix de la carte (dans cet ordre, une seule) :
//   1. une action attend (payer, code, confirmer, candidats à choisir) →
//      carte « À faire » (`TodoCard661`, même bouton que Réservations) ;
//   2. compte incomplet (ville manquante — logique de complétude du Profil,
//      `profileCompletionItemsFor`) → « Terminer mon profil » et l'étape à
//      reprendre ;
//   3. un dossier suit son cours (en cours, à venir, réponse attendue) → son
//      statut et « Voir le rendez-vous » / « Voir les détails » ;
//   4. une demande en ligne sans candidat → « Ta demande est en ligne » +
//      « 12 gardiens prévenus · 0 candidat » (ligne existante 655) ;
//   5. sinon → « Publier une demande ».
// Rien n'est jugé sur une donnée pas encore chargée (jamais de faux
// « Terminer mon profil » pendant le chargement).
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/profile_completion.dart';
import 'package:hopetsit/views/booking/widgets/booking_hub0812.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/todo_card661.dart';
import 'package:hopetsit/widgets/follow_card661.dart';

/// État de la carte principale.
enum OwnerMain661 { todo, setup, follow, openRequest, publish }

/// Éléments de complétude qui BLOQUENT l'accueil (propriétaire) : la ville
/// seulement — sans elle, ni demande localisée ni prestataires proches.
/// L'animal n'en fait pas partie : depuis 649 (« publier d'abord ») une
/// demande part sans fiche animal (espèce choisie sur la demande) ; « Ajoute
/// ton animal » reste proposé plus bas sur l'accueil. Photo, téléphone,
/// adresse et présentation sont demandés au moment utile
/// (contact_info_gate), jamais en barrage.
const List<String> kOwnerBlockingItems661 = <String>['city'];

/// Première étape bloquante, ou null si le compte est prêt OU si on ne sait
/// pas encore ([cityKnown] / [petsKnown] faux = pas chargé). Pure.
ProfileFixItem? ownerSetupStep661({
  required bool cityKnown,
  required String city,
  required bool petsKnown,
  required int petsCount,
}) {
  final items = profileCompletionItemsFor(
    ProfileCompletionInput(city: city, petsCount: petsCount),
    'owner',
  );
  for (final key in kOwnerBlockingItems661) {
    if (key == 'city' && !cityKnown) continue;
    if (key == 'pets' && !petsKnown) continue;
    for (final i in items) {
      if (i.key == key && !i.done) return i;
    }
  }
  return null;
}

/// Dossier qui suit son cours sans attendre le propriétaire : « En cours »
/// épinglé, puis le prochain « À venir », puis la première réponse attendue.
/// Pure.
BookingModel? ownerFollowBooking661(
  Iterable<BookingModel> bookings, {
  DateTime? now,
}) {
  final g = groupHub0812(bookings, isOwner: true, now: now);
  if (g.pinned.isNotEmpty) return g.pinned.first;
  final up = g.sections[Hub0812Section.upcoming] ?? const <BookingModel>[];
  if (up.isNotEmpty) return up.first;
  final wait = g.sections[Hub0812Section.waiting] ?? const <BookingModel>[];
  if (wait.isNotEmpty) return wait.first;
  // 662 (Daniel 11/12 : « quand une action est finie elle reste affichée »)
  // — une réservation TERMINÉE, annulée, refusée ou expirée n'occupe plus
  // JAMAIS l'accueil. « Laisser un avis » et « Voir le reçu » restent dans
  // Réservations (onglet « Terminées »).
  return null;
}

/// Le propriétaire a-t-il une demande encore EN LIGNE ? Pure.
///
/// Dès que le serveur a donné son résumé ([summaryRequests] = demandes
/// ouvertes : ni fermées, ni réservées, ni passées), lui seul fait foi. Le
/// reste ([anyReachOpen], [myPostsCount]) compte aussi les demandes déjà
/// réservées : il ne sert que de repli tant que le résumé est inconnu.
bool ownerHasOpenRequest661({
  required int? summaryRequests,
  required bool anyReachOpen,
  required int myPostsCount,
}) {
  if (summaryRequests != null) return summaryRequests > 0;
  return anyReachOpen || myPostsCount > 0;
}

/// Quelle carte afficher. Pure.
OwnerMain661 ownerMainPick661({
  required bool hasTodo,
  required bool needsSetup,
  required bool hasFollow,
  required bool hasOpenRequest,
  // 662 — gardé pour la compatibilité des appels, IGNORÉ : une réservation
  // terminée n'est plus jamais une carte de l'accueil
  // ([ownerFollowBooking661] ne la renvoie plus).
  @Deprecated('662 — ignoré : une réservation terminée ne s\'affiche plus')
  bool followIsDone = false,
}) {
  if (hasTodo) return OwnerMain661.todo;
  if (needsSetup) return OwnerMain661.setup;
  if (hasFollow) return OwnerMain661.follow;
  if (hasOpenRequest) return OwnerMain661.openRequest;
  return OwnerMain661.publish;
}

/// La carte principale. Toutes les données arrivent déjà lues (l'accueil la
/// construit DANS son Obx) ; ce widget ne lit aucun observable.
class OwnerMainCard661 extends StatelessWidget {
  const OwnerMainCard661({
    super.key,
    required this.kind,
    this.todo,
    this.setupStep,
    this.follow,
    this.reachLine = '',
    this.requestLine = '',
    required this.onPublish,
    required this.onOpenRequest,
    required this.onSetup,
    this.onPublishAnother,
    this.publishAnchorKey,
    this.now,
  });

  final OwnerMain661 kind;
  final Todo661? todo;
  final ProfileFixItem? setupStep;
  final BookingModel? follow;

  /// « 12 gardiens prévenus · 0 candidat » (vide si inconnu).
  final String reachLine;

  /// 662 — « Garde · 25 déc. » : service et jour de la demande en ligne
  /// (vide si inconnu).
  final String requestLine;
  final VoidCallback onPublish;
  final VoidCallback onOpenRequest;
  final void Function(ProfileFixItem step) onSetup;

  /// Accès SECONDAIRE « Publier une autre demande » (lien texte sous la
  /// carte) quand la carte montre une demande, une action ou un dossier.
  /// Jamais en état « publier » (doublon) ni « terminer mon profil » (le
  /// seul bouton, règle e).
  final VoidCallback? onPublishAnother;

  /// 642 — repère du bouton « Publier » : l'accueil vérifie qu'il est visible
  /// au-dessus du menu (sinon il épingle son double).
  final GlobalKey? publishAnchorKey;
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final Widget card = _card(context);
    final bool another =
        onPublishAnother != null &&
        kind != OwnerMain661.publish &&
        kind != OwnerMain661.setup;
    if (!another) return card;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        card,
        const SizedBox(height: 4),
        // 661 (PAM, finition) — accès secondaire en lien discret du kit.
        Center(
          child: Link661(
            key: const ValueKey<String>('home661_publish_another'),
            label: 'home661_publish_another'.tr,
            icon: Icons.add_rounded,
            color: U661.ink(context),
            onTap: onPublishAnother,
          ),
        ),
      ],
    );
  }

  Widget _card(BuildContext context) {
    switch (kind) {
      case OwnerMain661.todo:
        return KeyedSubtree(
          key: const ValueKey<String>('home661_card_todo'),
          child: TodoCard661(todo: todo!, role: 'owner', now: now),
        );
      case OwnerMain661.setup:
        final step = setupStep!;
        return Card661(
          key: const ValueKey<String>('home661_card_setup'),
          onTap: () => onSetup(step),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Card661Text(
                title: 'home661_setup_title'.tr,
                subtitle: 'home661_setup_step'.tr.replaceAll(
                  '{step}',
                  step.labelKey.tr,
                ),
              ),
              const SizedBox(height: 16),
              Button661(
                key: const ValueKey<String>('home661_setup_cta'),
                label: 'home661_setup_cta'.tr,
                color: AppColors.ownerAccent,
                onTap: () => onSetup(step),
              ),
            ],
          ),
        );
      case OwnerMain661.follow:
        // 661 — carte commune propriétaire / prestataire (code « dès 7 h »,
        // suivre en direct, avis + reçu une fois terminé).
        return FollowCard661(booking: follow!, role: 'owner', now: now);
      case OwnerMain661.openRequest:
        // 662 — « Ta demande » : pastille « En ligne » à la couleur du
        // profil, le jour et le service, puis « N prévenus · N candidats ».
        const Color owner = AppColors.ownerAccent;
        return Card661(
          key: const ValueKey<String>('home661_card_open'),
          onTap: onOpenRequest,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Pill661(
                key: const ValueKey<String>('home662_request_live'),
                tone: Pill661Tone.neutral,
                accent: owner,
                icon: Icons.wifi_tethering_rounded,
                label: 'home662_request_live'.tr,
              ),
              const SizedBox(height: 12),
              Card661Text(
                title: 'home661_open_title'.tr,
                subtitle: requestLine.isNotEmpty
                    ? requestLine
                    : 'home661_open_sub'.tr,
              ),
              if (reachLine.isNotEmpty) ...<Widget>[
                const SizedBox(height: 10),
                Row(
                  key: const ValueKey<String>('home662_request_reach'),
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Padding(
                      padding: const EdgeInsets.only(top: 1),
                      child: Icon(
                        Icons.campaign_rounded,
                        size: 18,
                        color: U661.accentText(context, owner),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        reachLine,
                        style: T661
                            .bodyStrong(
                              context,
                              color: U661.accentDeep(context, owner),
                            )
                            .copyWith(fontSize: 14),
                      ),
                    ),
                  ],
                ),
              ],
              const SizedBox(height: 16),
              Button661(
                key: const ValueKey<String>('home661_open_cta'),
                label: 'home661_open_cta'.tr,
                color: owner,
                onTap: onOpenRequest,
              ),
            ],
          ),
        );
      case OwnerMain661.publish:
        return Card661(
          key: const ValueKey<String>('home661_card_publish'),
          onTap: onPublish,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Card661Text(
                title: 'home661_publish_title'.tr,
                subtitle: 'home661_publish_sub'.tr,
              ),
              const SizedBox(height: 16),
              KeyedSubtree(
                key: publishAnchorKey,
                child: Button661(
                  // Même clé que l'ancien bouton « Publier » (tests 642).
                  key: const ValueKey<String>('owner_first_post_cta'),
                  label: 'home661_publish_cta'.tr,
                  icon: Icons.add_rounded,
                  color: AppColors.ownerAccent,
                  onTap: onPublish,
                ),
              ),
            ],
          ),
        );
    }
  }
}

/// 662 — un visage de la rangée « Près de chez toi » (gardien ou promeneur
/// déjà chargé par l'accueil : aucun nouvel appel).
class NearbyFace662 {
  const NearbyFace662({
    required this.id,
    required this.name,
    required this.avatarUrl,
    required this.walker,
  });
  final String id;
  final String name;
  final String avatarUrl;
  final bool walker;
}

/// 662 (Daniel 11/12 : « la page d'accueil owner est moche ») — « Près de
/// chez toi » : carte crème, photos rondes des gardiens (anneau bleu) et
/// promeneurs (anneau vert) proches, « 27 gardiens et promeneurs à Paris »,
/// et un lien DISCRET vers la PawMap (« un plus », pas le chemin principal).
/// Sans visage chargé : une ligne teintée seulement. Le nombre ne s'affiche
/// que s'il est déjà connu (/supply/city, chargé par l'accueil).
class OwnerNearby661 extends StatelessWidget {
  const OwnerNearby661({
    super.key,
    required this.count,
    required this.city,
    required this.onPawMap,
    this.faces = const <NearbyFace662>[],
    this.onFaceTap,
    this.onSeeAll,
  });
  final int? count;
  final String city;
  final VoidCallback onPawMap;

  /// Jusqu'à 4 visages affichés (une seule rangée, même à 320 dp).
  final List<NearbyFace662> faces;
  final void Function(NearbyFace662 face)? onFaceTap;

  /// Appui sur la ligne du nombre : la liste des gardiens (onglet du bas).
  final VoidCallback? onSeeAll;

  static const Color _sitter = Color(0xFF2563EB);
  static const Color _walker = Color(0xFF16A34A);
  static const Color _owner = Color(0xFFC92A12);

  @override
  Widget build(BuildContext context) {
    final int n = count ?? 0;
    final String text = n > 0 && city.isNotEmpty
        ? 'home661_nearby_count'.tr
              .replaceAll('{n}', '$n')
              .replaceAll('{city}', city)
        : 'home661_nearby_none'.tr;
    final List<NearbyFace662> shown = faces.take(4).toList();
    return Card661u(
      key: const ValueKey<String>('home661_nearby'),
      color: U661.surface(context),
      borderColor: U661.lineFor(context, _owner),
      padding: const EdgeInsets.fromLTRB(18, 16, 12, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text('home662_nearby_title'.tr, style: T661.cardTitle(context)),
          const SizedBox(height: 12),
          if (shown.isNotEmpty) ...<Widget>[
            Wrap(
              key: const ValueKey<String>('home662_nearby_faces'),
              spacing: 8,
              runSpacing: 8,
              children: <Widget>[
                for (final NearbyFace662 f in shown)
                  _Face662(
                    face: f,
                    ring: f.walker ? _walker : _sitter,
                    onTap: onFaceTap == null ? null : () => onFaceTap!(f),
                  ),
              ],
            ),
            const SizedBox(height: 12),
          ],
          InkWell(
            borderRadius: BorderRadius.circular(12),
            onTap: onSeeAll,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44),
              child: Row(
                children: <Widget>[
                  Container(
                    width: 32,
                    height: 32,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: U661.quietFor(context, _sitter),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      Icons.home_rounded,
                      size: 17,
                      color: U661.accentText(context, _sitter),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      text,
                      key: const ValueKey<String>('home661_nearby_text'),
                      style: T661
                          .bodyStrong(context)
                          .copyWith(fontSize: 14.5, height: 1.35),
                    ),
                  ),
                  if (onSeeAll != null)
                    Icon(
                      Icons.chevron_right_rounded,
                      size: 22,
                      color: U661.accentText(context, _owner),
                    ),
                ],
              ),
            ),
          ),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: Link661(
                key: const ValueKey<String>('home661_pawmap_cta'),
                label: 'home662_nearby_pawmap'.tr,
                icon: Icons.map_rounded,
                color: U661.accentText(context, _owner),
                onTap: onPawMap,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Face662 extends StatelessWidget {
  const _Face662({required this.face, required this.ring, this.onTap});
  final NearbyFace662 face;
  final Color ring;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final String first = face.name.trim().split(RegExp(r'\s+')).first;
    final String initial = first.isEmpty
        ? '?'
        : first.characters.first.toUpperCase();
    return Semantics(
      button: onTap != null,
      label: first,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: SizedBox(
          width: 54,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Container(
                width: 52,
                height: 52,
                padding: const EdgeInsets.all(2.5),
                decoration: BoxDecoration(shape: BoxShape.circle, color: ring),
                child: Container(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: U661.surface(context),
                  ),
                  padding: const EdgeInsets.all(2),
                  child: ClipOval(
                    child: face.avatarUrl.isEmpty
                        ? ColoredBox(
                            color: U661.quietFor(context, ring),
                            child: Center(
                              child: Text(
                                initial,
                                style: T661
                                    .cardTitle(context)
                                    .copyWith(
                                      color: U661.accentText(context, ring),
                                      fontSize: 18,
                                    ),
                              ),
                            ),
                          )
                        : Image(
                            image: CachedNetworkImageProvider(
                              face.avatarUrl,
                              maxWidth: 160,
                            ),
                            fit: BoxFit.cover,
                            width: 43,
                            height: 43,
                            errorBuilder: (_, __, ___) => ColoredBox(
                              color: U661.quietFor(context, ring),
                              child: Center(
                                child: Text(
                                  initial,
                                  style: T661
                                      .cardTitle(context)
                                      .copyWith(
                                        color: U661.accentText(context, ring),
                                        fontSize: 18,
                                      ),
                                ),
                              ),
                            ),
                          ),
                  ),
                ),
              ),
              const SizedBox(height: 4),
              // Prénom entier, réduit si besoin (jamais coupé).
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  first,
                  maxLines: 1,
                  textAlign: TextAlign.center,
                  style: T661
                      .caption(context, color: U661.ink(context))
                      .copyWith(fontSize: 12, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
