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
  // 661 (Daniel 11/12) — la fin du parcours se trouve sans chercher : une
  // réservation terminée reste quelques jours (« Laisser un avis », reçu).
  return recentDoneBooking661(bookings, isOwner: true, now: now);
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
  bool followIsDone = false,
}) {
  if (hasTodo) return OwnerMain661.todo;
  if (needsSetup) return OwnerMain661.setup;
  // 661 — une réservation TERMINÉE (avis, reçu) cède la place à une demande
  // en ligne : ce qui est en cours passe avant ce qui est fini.
  if (hasFollow && !(followIsDone && hasOpenRequest)) return OwnerMain661.follow;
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
    final bool another = onPublishAnother != null &&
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
        return Card661(
          key: const ValueKey<String>('home661_card_open'),
          onTap: onOpenRequest,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Pill661(
                icon: Icons.schedule_rounded,
                label: reachLine.isNotEmpty
                    ? reachLine
                    : 'home661_open_title'.tr,
              ),
              const SizedBox(height: 12),
              Card661Text(
                title: 'home661_open_title'.tr,
                subtitle: 'home661_open_sub'.tr,
              ),
              const SizedBox(height: 16),
              Button661(
                key: const ValueKey<String>('home661_open_cta'),
                label: 'home661_open_cta'.tr,
                color: AppColors.ownerAccent,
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

/// « 24 gardiens et promeneurs à Paris » + « Voir la PawMap ». Le nombre ne
/// s'affiche que s'il est déjà connu (/supply/city, chargé par l'accueil).
class OwnerNearby661 extends StatelessWidget {
  const OwnerNearby661({
    super.key,
    required this.count,
    required this.city,
    required this.onPawMap,
  });
  final int? count;
  final String city;
  final VoidCallback onPawMap;

  @override
  Widget build(BuildContext context) {
    final int n = count ?? 0;
    final String text = n > 0 && city.isNotEmpty
        ? 'home661_nearby_count'.tr
              .replaceAll('{n}', '$n')
              .replaceAll('{city}', city)
        : 'home661_nearby_none'.tr;
    // 661 (PAM, finition) — encart crème discret + bouton secondaire au
    // contour fin (le seul bouton plein de l'accueil reste celui de la carte).
    return Container(
      key: const ValueKey<String>('home661_nearby'),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
      decoration: BoxDecoration(
        color: U661.quiet(context),
        borderRadius: BorderRadius.circular(U661.rCard),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Padding(
                padding: const EdgeInsets.only(top: 1),
                child: Icon(Icons.groups_2_outlined, size: 20, color: U661.muted(context)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  text,
                  key: const ValueKey<String>('home661_nearby_text'),
                  style: T661.bodyStrong(context).copyWith(fontSize: 14.5, height: 1.35),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Secondary661(
            key: const ValueKey<String>('home661_pawmap_cta'),
            label: 'home661_pawmap_cta'.tr,
            icon: Icons.map_outlined,
            onTap: onPawMap,
          ),
        ],
      ),
    );
  }
}
