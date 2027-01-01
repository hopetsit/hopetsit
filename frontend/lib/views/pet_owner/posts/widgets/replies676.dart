// 676 (PAM, lot C, point 11) — « Demande publiée » : les réponses qui arrivent.
//
// Mesure de BOB (31/12/2026) : le 1er candidat arrive en 70 secondes (médiane),
// 6 propriétaires sur 12 n'ouvrent jamais leurs candidats. L'écran ne bougeait
// pas quand quelqu'un répondait. Ici : chaque réponse s'affiche toute seule
// (photo, prénom, prix total du serveur) avec « Voir », qui ouvre la feuille
// des candidats sur cette personne. Rien n'est choisi ni payé ici.
import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/applications_controller.dart';
import 'package:hopetsit/models/application_model.dart';
import 'package:hopetsit/repositories/owner_repository.dart';
import 'package:hopetsit/services/funnel654.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/pet_owner/posts/widgets/cand661.dart' show candPrice661;
import 'package:hopetsit/views/pet_owner/posts/widgets/dates620_candidates.dart';
import 'package:hopetsit/views/pet_owner/posts/widgets/post_candidates_sheet.dart';
import 'package:hopetsit/views/pet_owner/reservation_request/widgets/pub662_kit.dart' show Link662;
import 'package:hopetsit/widgets/ui661.dart';

/// Mesure, sans aucun identifiant (même voie que les autres parcours).
const String kFunnelPathPublished676 = '/app/demande-publiee';
const String kEvRepliesShown676 = 'app_publiee_reponse_vue';
const String kEvRepliesOpen676 = 'app_publiee_reponse_ouverte';

/// Nombre de réponses montrées sur l'écran ; le reste par « Voir les N réponses ».
const int kRepliesShown676 = 3;

/// Les réponses en attente pour CETTE demande, dans l'ordre de la feuille.
/// Pure. Sans identifiant de demande : rien (jamais celles d'une autre).
List<ApplicationModel> repliesOf676(Iterable<ApplicationModel> all, String postId) {
  if (postId.isEmpty) return const <ApplicationModel>[];
  return orderCandidates628(
      all.where((a) => a.postId == postId && a.status.toLowerCase().trim() == 'pending'), null);
}

class LiveReplies676 extends StatefulWidget {
  const LiveReplies676({
    super.key,
    required this.postId,
    required this.waiting,
    required this.fast,
    this.onSee,
  });
  final String postId;

  /// Montrer « Tes réponses arrivent ici » tant que personne n'a répondu.
  final bool waiting;

  /// Dire « souvent en quelques minutes » (des gardiens proches ont été prévenus).
  final bool fast;

  /// Tests : à la place de la feuille des candidats.
  final void Function(ApplicationModel? app)? onSee;

  /// Relecture de secours quand le temps réel ne passe pas ; s'arrête seule.
  static const Duration every = Duration(seconds: 20);
  static const int maxReads = 45; // 15 minutes

  @override
  State<LiveReplies676> createState() => _LiveReplies676State();
}

class _LiveReplies676State extends State<LiveReplies676> with WidgetsBindingObserver {
  ApplicationsController? _c;
  Timer? _timer;
  int _reads = 0;
  bool _away = false;
  bool _tracked = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (widget.postId.isEmpty) return;
    if (Get.isRegistered<ApplicationsController>()) {
      _c = Get.find<ApplicationsController>();
      unawaited(_c!.reloadQuiet663());
    } else if (Get.isRegistered<OwnerRepository>()) {
      _c = Get.put(ApplicationsController()); // onInit lit la liste
    }
    if (_c == null) return;
    _timer = Timer.periodic(LiveReplies676.every, (Timer t) {
      if (_away) return;
      if (++_reads > LiveReplies676.maxReads) return t.cancel();
      unawaited(_c!.reloadQuiet663());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final bool away = state == AppLifecycleState.paused || state == AppLifecycleState.hidden;
    if (_away && state == AppLifecycleState.resumed) unawaited(_c?.reloadQuiet663());
    if (away || state == AppLifecycleState.resumed) _away = away;
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    super.dispose();
  }

  void _see(ApplicationModel? app) {
    track654(kEvRepliesOpen676, path: kFunnelPathPublished676);
    if (widget.onSee != null) return widget.onSee!(app);
    unawaited(PostCandidatesSheet.show(
        context: context, postId: widget.postId, highlightApplicationId: app?.id));
  }

  @override
  Widget build(BuildContext context) {
    final ApplicationsController? c = _c;
    if (c == null) return _waiting(context);
    return Obx(() {
      final List<ApplicationModel> list = repliesOf676(c.applications.toList(), widget.postId);
      if (list.isEmpty) return _waiting(context);
      if (!_tracked) {
        _tracked = true;
        track654(kEvRepliesShown676, path: kFunnelPathPublished676);
      }
      return _replies(context, list);
    });
  }

  Widget _card(BuildContext context, {required Key key, required List<Widget> children}) => Container(
        key: key,
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.fromLTRB(14, 13, 14, 13),
        decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(22)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
      );

  Widget _waiting(BuildContext context) {
    if (!widget.waiting) return const SizedBox.shrink();
    return _card(context, key: const Key('pub676_wait'), children: <Widget>[
      Row(children: <Widget>[
        Icon(Icons.forum_rounded, size: 22, color: D667.accent(context, AppColors.primaryColor)),
        const SizedBox(width: 10),
        Expanded(
            child: Text('pub676_wait_title'.tr, style: pop667(size: 16, color: D667.ink(context)))),
      ]),
      const SizedBox(height: 5),
      Text((widget.fast ? 'pub676_wait_fast' : 'pub676_wait_sub').tr,
          key: Key(widget.fast ? 'pub676_wait_fast' : 'pub676_wait_sub'),
          style: inter667(size: 14, color: D667.soft(context), height: 1.4)),
    ]);
  }

  Widget _replies(BuildContext context, List<ApplicationModel> list) {
    final int n = list.length;
    return _card(context, key: const Key('pub676_replies'), children: <Widget>[
      Semantics(
        liveRegion: true,
        child: Text(
            n == 1 ? 'pub676_got_one'.tr : 'pub676_got'.tr.replaceAll('{n}', '$n'),
            key: const Key('pub676_got'),
            style: pop667(size: 17, color: D667.ink(context))),
      ),
      const SizedBox(height: 3),
      Text('pub676_got_sub'.tr, style: inter667(size: 13.5, color: D667.soft(context), height: 1.4)),
      for (final ApplicationModel a in list.take(kRepliesShown676)) _row(context, a),
      if (n > kRepliesShown676)
        Center(
          child: Link662(
            key: const Key('pub676_see_all'),
            label: 'pub676_see_all'.tr.replaceAll('{n}', '$n'),
            color: D667.accent(context, AppColors.primaryColor),
            onTap: () => _see(null),
          ),
        ),
    ]);
  }

  Widget _fit(Widget child) =>
      FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: child);

  Widget _row(BuildContext context, ApplicationModel a) {
    final bool walker = a.providerRole == 'walker';
    final Color role = walker ? AppColors.walkerAccent : AppColors.sitterAccent;
    final String name = a.sitter.name.trim().isEmpty ? 'provider_unknown'.tr : a.sitter.name.trim();
    final String first = name.split(RegExp(r'\s+')).first;
    final String price = candPrice661(a);
    final String url = a.sitter.avatar.url;
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: InkWell(
        key: Key('pub676_row_${a.id}'),
        borderRadius: BorderRadius.circular(18),
        onTap: () => _see(a),
        child: Row(children: <Widget>[
          Avatar661(
            initial: first.characters.first.toUpperCase(),
            accent: role,
            size: 50,
            image: url.startsWith('http') ? CachedNetworkImageProvider(url, maxWidth: 150) : null,
            onImageError: url.startsWith('http') ? (_, __) {} : null,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
              // Un long prénom ou un grand montant rétrécit, jamais coupé.
              _fit(Text(first, maxLines: 1, style: pop667(size: 16, color: D667.ink(context)))),
              if (price.isNotEmpty)
                _fit(Text(price,
                    key: Key('pub676_price_${a.id}'),
                    maxLines: 1,
                    style: inter667(size: 15, weight: FontWeight.w700, color: D667.ink(context)))),
              if (price.isNotEmpty && !applicationIsStale620(a))
                Text('cand661_total_all_in'.tr,
                    style: inter667(size: 12, color: D667.soft(context), height: 1.3)),
            ]),
          ),
          const SizedBox(width: 10),
          SizedBox(
            width: 96,
            child: Secondary661(
              key: Key('pub676_see_${a.id}'),
              label: 'pub676_see'.tr,
              accent: AppColors.primaryColor,
              height: 46,
              onTap: () => _see(a),
            ),
          ),
        ]),
      ),
    );
  }
}
