// 662 (PAM, 11/12/2026) — accueil PROPRIÉTAIRE repensé. Daniel, sur le build
// 661 installé : « la page d'accueil owner est moche, retravaille ça », « la
// règle de aucun gris n'est pas respectée ».
//
// Deux blocs, purement visuels (aucun contrôleur lu ici sauf « Mes préférés »,
// qui lit `Ret655Controller` dans SON Obx — règle d'or GetX) :
//   · [OwnerNeeds662] — « De quoi as-tu besoin ? » TOUJOURS visible : deux
//     grandes tuiles côte à côte, « Faire garder » en BLEU gardien et « Faire
//     promener » en VERT promeneur (préférence du build 571), qui ouvrent la
//     publication avec le service pré-choisi ;
//   · [OwnerFavorites662] — « Mes préférés » (+ « Vus récemment ») sur une
//     carte crème, vignettes à anneau de la couleur du rôle. Mêmes gestes que
//     l'ancien bloc « Tes profils » : ouvrir, cœur, retirer (× + « Annuler »),
//     tout effacer, vidéo de présentation.
//
// Zéro gris : surfaces crème du kit, filets et pastilles teintés du profil.
import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/ret655_controller.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/net_image620.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart'
    show FavHeart655, openRetProfile655;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/video655_owner.dart';

const Color _kOwner662 = Color(0xFFC92A12);
const Color _kSitter662 = Color(0xFF2563EB);
const Color _kWalker662 = Color(0xFF16A34A);

/// Dégradés des tuiles (mêmes couleurs que le menu et les boutons du rôle).
const List<Color> kSittingGradient662 = <Color>[
  Color(0xFF2F6FD6),
  Color(0xFF1E4FB0),
];
const List<Color> kWalkingGradient662 = <Color>[
  Color(0xFF22A04A),
  Color(0xFF15803D),
];

// ───────────────────────── « De quoi as-tu besoin ? » ─────────────────────────

class OwnerNeeds662 extends StatelessWidget {
  const OwnerNeeds662({
    super.key,
    required this.onSitting,
    required this.onWalking,
    this.anchorKey,
  });

  final VoidCallback onSitting;
  final VoidCallback onWalking;

  /// 642 — repère des tuiles : l'accueil vérifie qu'elles sont visibles
  /// au-dessus du menu (sinon il épingle « Publier une demande »).
  final GlobalKey? anchorKey;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Padding(
          padding: const EdgeInsets.only(left: 2),
          child: Text(
            'home662_need_title'.tr,
            key: const ValueKey<String>('home662_need_title'),
            style: T661.screenTitle(context).copyWith(fontSize: 21),
          ),
        ),
        const SizedBox(height: 12),
        LayoutBuilder(
          builder: (BuildContext context, BoxConstraints box) {
            // 662 (retouche) — les deux titres sur UNE ligne, à la MÊME taille :
            // la taille commune est celle qui fait tenir le plus long (mesuré
            // avec la vraie police et le vrai agrandissement du texte).
            final double avail = box.hasBoundedWidth
                ? (box.maxWidth - 12) / 2 - 30
                : 200;
            final TextScaler scaler = MediaQuery.textScalerOf(context);
            double widest = 0;
            for (final String t in <String>[
              'home662_need_sitting'.tr,
              'home662_need_walking'.tr,
            ]) {
              final TextPainter tp = TextPainter(
                text: TextSpan(text: t, style: _tileTitle(context, 18)),
                textDirection:
                    Directionality.maybeOf(context) ?? TextDirection.ltr,
                textScaler: scaler,
                maxLines: 1,
              )..layout();
              if (tp.width > widest) widest = tp.width;
              tp.dispose();
            }
            final double size = widest <= avail || widest == 0
                ? 18
                : (18 * avail / widest).clamp(11.0, 18.0).floorToDouble();
            return KeyedSubtree(
              key: anchorKey,
              // Table : les deux tuiles ont TOUJOURS la même hauteur (celle de la
              // plus haute), quelle que soit la langue ou la taille du texte.
              child: Table(
                columnWidths: const <int, TableColumnWidth>{
                  0: FlexColumnWidth(),
                  1: FixedColumnWidth(12),
                  2: FlexColumnWidth(),
                },
                defaultVerticalAlignment:
                    TableCellVerticalAlignment.intrinsicHeight,
                children: <TableRow>[
                  TableRow(
                    children: <Widget>[
                      NeedTile662(
                        key: const ValueKey<String>('home662_need_sitting'),
                        title: 'home662_need_sitting'.tr,
                        subtitle: 'home662_need_sitting_sub'.tr,
                        icon: Icons.home_rounded,
                        titleSize: size,
                        colors: kSittingGradient662,
                        onTap: onSitting,
                      ),
                      const SizedBox.shrink(),
                      NeedTile662(
                        key: const ValueKey<String>('home662_need_walking'),
                        title: 'home662_need_walking'.tr,
                        subtitle: 'home662_need_walking_sub'.tr,
                        icon: Icons.directions_walk_rounded,
                        titleSize: size,
                        colors: kWalkingGradient662,
                        onTap: onWalking,
                      ),
                    ],
                  ),
                ],
              ),
            );
          },
        ),
      ],
    );
  }
}

/// Style du titre des tuiles (Poppins, blanc).
TextStyle _tileTitle(BuildContext context, double size) => T661
    .cardTitle(context)
    .copyWith(color: Colors.white, fontSize: size, height: 1.2);

/// Grande tuile colorée : dégradé du rôle, disque blanc avec l'icône pleine,
/// titre et sous-titre blancs, flèche ; grande patte décorative en filigrane.
class NeedTile662 extends StatefulWidget {
  const NeedTile662({
    super.key,
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.colors,
    required this.onTap,
    this.titleSize = 18,
  });

  /// Taille commune des deux titres (une ligne chacun).
  final double titleSize;
  final String title;
  final String subtitle;
  final IconData icon;
  final List<Color> colors;
  final VoidCallback onTap;

  @override
  State<NeedTile662> createState() => _NeedTile662State();
}

class _NeedTile662State extends State<NeedTile662> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final Color deep = widget.colors.last;
    final BorderRadius r = BorderRadius.circular(22);
    return Semantics(
      button: true,
      label: '${widget.title}. ${widget.subtitle}',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => setState(() => _down = true),
        onTapCancel: () => setState(() => _down = false),
        onTapUp: (_) => setState(() => _down = false),
        onTap: widget.onTap,
        child: AnimatedScale(
          scale: _down ? 0.97 : 1,
          duration: const Duration(milliseconds: 160),
          curve: Curves.easeOut,
          child: Container(
            constraints: const BoxConstraints(minHeight: 148),
            decoration: BoxDecoration(
              borderRadius: r,
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: widget.colors,
              ),
              boxShadow: <BoxShadow>[
                BoxShadow(
                  color: deep.withValues(
                    alpha: U661.dark(context) ? 0.0 : 0.20,
                  ),
                  blurRadius: 14,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: r,
              child: Stack(
                children: <Widget>[
                  // Patte en filigrane (bleu / vert plus clair, jamais gris).
                  // (entièrement DANS la tuile : rien ne déborde.)
                  PositionedDirectional(
                    end: 12,
                    bottom: 10,
                    child: ExcludeSemantics(
                      child: Icon(
                        Icons.pets_rounded,
                        size: 30,
                        color: Color.lerp(
                          widget.colors.first,
                          Colors.white,
                          0.10,
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 14, 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        Row(
                          children: <Widget>[
                            Container(
                              width: 44,
                              height: 44,
                              decoration: const BoxDecoration(
                                color: Colors.white,
                                shape: BoxShape.circle,
                              ),
                              alignment: Alignment.center,
                              child: Icon(widget.icon, size: 24, color: deep),
                            ),
                            const Spacer(),
                            Container(
                              width: 30,
                              height: 30,
                              decoration: BoxDecoration(
                                color: Color.lerp(
                                  widget.colors.first,
                                  Colors.white,
                                  0.20,
                                ),
                                shape: BoxShape.circle,
                              ),
                              alignment: Alignment.center,
                              child: const Icon(
                                Icons.arrow_forward_rounded,
                                size: 17,
                                color: Colors.white,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        // Une ligne, taille commune aux deux tuiles ; le
                        // FittedBox n'est qu'un filet de sécurité.
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: AlignmentDirectional.centerStart,
                          child: Text(
                            widget.title,
                            maxLines: 1,
                            softWrap: false,
                            style: _tileTitle(context, widget.titleSize),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          widget.subtitle,
                          style: T661
                              .caption(context, color: const Color(0xFFF4F8FF))
                              .copyWith(
                                // Jamais plus grand que le titre réduit.
                                fontSize: (widget.titleSize * 0.8).clamp(10.5, 13.5).toDouble(),
                                fontWeight: FontWeight.w500,
                              ),
                        ),
                        // Bande réservée à la patte décorative : la phrase ne
                        // passe jamais dessus.
                        const SizedBox(height: 34),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────── « Mes préférés » ───────────────────────────────

/// Carte crème « Mes préférés » (+ « Vus récemment »). Absente tant que les
/// deux listes sont vides (aucun espace).
class OwnerFavorites662 extends StatefulWidget {
  const OwnerFavorites662({super.key, this.padding = EdgeInsets.zero});
  final EdgeInsets padding;

  @override
  State<OwnerFavorites662> createState() => _OwnerFavorites662State();
}

class _OwnerFavorites662State extends State<OwnerFavorites662> {
  @override
  void initState() {
    super.initState();
    if (Ret655Flags.on) unawaited(Ret655Controller.to.refreshAll());
  }

  Future<void> _remove(RetProfile655 p) async {
    final ctrl = Ret655Controller.to;
    final snapshot = List<RetProfile655>.of(ctrl.viewed);
    final entries = await ctrl.removeViewed661(p);
    if (!mounted) return;
    _snack(
      entries == null ? 'ret661_viewed_err'.tr : 'ret661_viewed_removed'.tr,
      key: entries == null ? 'ret661_viewed_err' : 'ret661_viewed_removed',
      onUndo: entries == null
          ? null
          : () => ctrl.undoViewed661(snapshot, entries),
    );
  }

  Future<void> _clear() async {
    final ctrl = Ret655Controller.to;
    final snapshot = List<RetProfile655>.of(ctrl.viewed);
    final entries = await ctrl.clearViewed661();
    if (!mounted) return;
    _snack(
      entries == null ? 'ret661_viewed_err'.tr : 'ret661_viewed_cleared'.tr,
      key: entries == null ? 'ret661_viewed_err' : 'ret661_viewed_cleared',
      onUndo: entries == null
          ? null
          : () => ctrl.undoViewed661(snapshot, entries),
    );
  }

  void _snack(String text, {required String key, VoidCallback? onUndo}) {
    final m = ScaffoldMessenger.maybeOf(context);
    if (m == null) return;
    m
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          key: Key(key),
          content: Text(text),
          behavior: SnackBarBehavior.floating,
          margin: EdgeInsets.fromLTRB(16, 0, 16, 96 + appBottomInset(context)),
          duration: const Duration(seconds: 5),
          persist: false,
          action: onUndo == null
              ? null
              : SnackBarAction(
                  key: const Key('ret661_viewed_undo'),
                  label: 'ret661_viewed_undo'.tr,
                  textColor: const Color(0xFFFFB4A6),
                  onPressed: onUndo,
                ),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    if (!Ret655Flags.on) return const SizedBox.shrink();
    final ctrl = Ret655Controller.to;
    return Obx(() {
      final ids = ctrl.favs.favoriteIds;
      final favs = ctrl.favorites.where((p) => ids.contains(p.id)).toList();
      final viewed = viewedWithoutFavs657(ctrl.viewed, favs.map((p) => p.id));
      if (favs.isEmpty && viewed.isEmpty) return const SizedBox.shrink();
      final Color red = U661.accentText(context, _kOwner662);
      return Padding(
        padding: widget.padding,
        child: Card661u(
          key: const Key('home662_favorites'),
          color: U661.surface(context),
          borderColor: U661.lineFor(context, _kOwner662),
          padding: const EdgeInsets.fromLTRB(18, 16, 0, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Padding(
                padding: const EdgeInsets.only(right: 18),
                child: Row(
                  children: <Widget>[
                    Container(
                      width: 36,
                      height: 36,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: U661.quietFor(context, _kOwner662),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.favorite_rounded, size: 19, color: red),
                    ),
                    const SizedBox(width: 10),
                    Flexible(
                      child: Text(
                        'home662_fav_title'.tr,
                        style: T661.cardTitle(context),
                      ),
                    ),
                    if (favs.isNotEmpty) ...<Widget>[
                      const SizedBox(width: 8),
                      _Count662(n: favs.length),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 12),
              if (favs.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(right: 18, bottom: 2),
                  child: Text(
                    'ret655_row_fav_empty'.tr,
                    key: const Key('ret655_row_fav_empty'),
                    style: T661.secondary(context),
                  ),
                )
              else
                _Strip662(keyName: 'fav', items: favs),
              if (viewed.isNotEmpty) ...<Widget>[
                const SizedBox(height: 16),
                Padding(
                  padding: const EdgeInsets.only(right: 18),
                  child: Row(
                    children: <Widget>[
                      Icon(
                        Icons.history_rounded,
                        size: 17,
                        color: U661.softFor(context, _kOwner662),
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          'ret655_row_viewed'.tr,
                          style: T661
                              .bodyStrong(
                                context,
                                color: U661.softFor(context, _kOwner662),
                              )
                              .copyWith(fontSize: 14),
                        ),
                      ),
                      const SizedBox(width: 8),
                      _Count662(n: viewed.length),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                _Strip662(
                  keyName: 'viewed',
                  items: viewed,
                  onRemove: _remove,
                  onClearAll: _clear,
                ),
              ],
            ],
          ),
        ),
      );
    });
  }
}

class _Count662 extends StatelessWidget {
  const _Count662({required this.n});
  final int n;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
    decoration: BoxDecoration(
      color: U661.quietFor(context, _kOwner662),
      borderRadius: BorderRadius.circular(999),
    ),
    child: Text(
      '$n',
      style: T661
          .caption(context, color: U661.accentDeep(context, _kOwner662))
          .copyWith(fontWeight: FontWeight.w700),
    ),
  );
}

class _Strip662 extends StatelessWidget {
  const _Strip662({
    required this.keyName,
    required this.items,
    this.onRemove,
    this.onClearAll,
  });
  final String keyName;
  final List<RetProfile655> items;
  final Future<void> Function(RetProfile655 p)? onRemove;
  final Future<void> Function()? onClearAll;

  @override
  Widget build(BuildContext context) {
    // Vignettes de même hauteur (la plus haute) : rien n'est coupé, quelle
    // que soit la taille du texte. Aucun Expanded dans cette rangée.
    return SingleChildScrollView(
      key: Key('home662_strip_$keyName'),
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.only(right: 18, top: 2, bottom: 2),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            for (var i = 0; i < items.length; i++) ...<Widget>[
              if (i > 0) const SizedBox(width: 10),
              _Tile662(
                keyName: keyName,
                p: items[i],
                onRemove: onRemove == null ? null : () => onRemove!(items[i]),
              ),
            ],
            if (onClearAll != null && items.isNotEmpty) ...<Widget>[
              const SizedBox(width: 10),
              _ClearAll662(onTap: onClearAll!),
            ],
          ],
        ),
      ),
    );
  }
}

class _Tile662 extends StatelessWidget {
  const _Tile662({required this.keyName, required this.p, this.onRemove});
  final String keyName;
  final RetProfile655 p;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final Color role = p.isWalker ? _kWalker662 : _kSitter662;
    final Color roleOn = U661.accentText(context, role);
    final c = p.openCandidacy;
    final String price = retPrice655(
      c,
      soon: 'ret655_price_soon'.tr,
      format: (cur, v) => CurrencyHelper.formatCompact(cur, v),
    );
    final video = PresentationVideo655.tryParse(p.video);
    final String sub = p.rating > 0
        ? '★ ${p.rating.toStringAsFixed(1)}'
        : p.city;
    final String first = p.displayFirst;
    final BorderRadius r = BorderRadius.circular(18);
    return Stack(
      children: <Widget>[
        Semantics(
          button: true,
          label: first,
          child: Material(
            color: U661.quietFor(context, role),
            borderRadius: r,
            child: InkWell(
              key: Key('ret655_tile_${keyName}_${p.id}'),
              borderRadius: r,
              onTap: () => openRetProfile655(context, p),
              child: Container(
                width: 120,
                padding: const EdgeInsets.fromLTRB(8, 12, 8, 10),
                decoration: BoxDecoration(
                  borderRadius: r,
                  border: Border.all(color: U661.lineFor(context, role)),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    VideoAvatarPlay655(
                      video: video,
                      name: first,
                      size: 12,
                      color: role,
                      onPlay: () => showVideoSheet655(
                        context,
                        video: video!,
                        name: first,
                        role: p.role,
                        providerId: p.id,
                      ),
                      child: Container(
                        width: 58,
                        height: 58,
                        padding: const EdgeInsets.all(2.5),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: role,
                        ),
                        child: CircleAvatar(
                          backgroundColor: Color.lerp(role, Colors.white, 0.35),
                          onBackgroundImageError: p.avatarUrl.isNotEmpty
                              ? netImageOnError620
                              : null,
                          backgroundImage: p.avatarUrl.isNotEmpty
                              ? CachedNetworkImageProvider(
                                  p.avatarUrl,
                                  maxWidth: 160,
                                )
                              : null,
                          child: p.avatarUrl.isEmpty
                              ? Text(
                                  first.isEmpty
                                      ? '?'
                                      : first.characters.first.toUpperCase(),
                                  style: T661
                                      .cardTitle(context)
                                      .copyWith(
                                        color: Colors.white,
                                        fontSize: 20,
                                      ),
                                )
                              : null,
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    // 662 (Daniel 11/12 : « la ville ne dépasse pas du petit
                    // cadre ») — prénom, ville / note : une ligne chacun,
                    // centrés, TOUJOURS dans le cadre ; trop long → « … ».
                    // L'icône de rôle fait partie de la même ligne de texte
                    // (WidgetSpan) : elle ne peut pas sortir du cadre.
                    Padding(
                      key: Key('home662_tile_name_${keyName}_${p.id}'),
                      padding: const EdgeInsets.symmetric(horizontal: 2),
                      child: Text(
                        first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        softWrap: false,
                        textAlign: TextAlign.center,
                        style: T661.bodyStrong(context).copyWith(fontSize: 14),
                      ),
                    ),
                    if (sub.isNotEmpty)
                      Padding(
                        key: Key('home662_tile_sub_${keyName}_${p.id}'),
                        padding: const EdgeInsets.fromLTRB(2, 2, 2, 0),
                        child: Text.rich(
                          TextSpan(children: <InlineSpan>[
                            WidgetSpan(
                              alignment: PlaceholderAlignment.middle,
                              child: Padding(
                                padding: const EdgeInsetsDirectional.only(end: 3),
                                child: Icon(
                                  p.isWalker
                                      ? Icons.directions_walk_rounded
                                      : Icons.home_rounded,
                                  size: 13,
                                  color: roleOn,
                                ),
                              ),
                            ),
                            TextSpan(text: sub),
                          ]),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          softWrap: false,
                          textAlign: TextAlign.center,
                          style: T661.caption(context, color: roleOn).copyWith(
                            fontWeight: FontWeight.w700,
                            fontSize: 12,
                          ),
                        ),
                      ),
                    if (price.isNotEmpty) ...<Widget>[
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: U661.surface(context),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            price,
                            key: Key('ret655_price_${keyName}_${p.id}'),
                            maxLines: 1,
                            style: T661
                                .caption(
                                  context,
                                  color: U661.accentText(context, _kOwner662),
                                )
                                .copyWith(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 12.5,
                                ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 2),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          'ret655_applied'.tr,
                          maxLines: 1,
                          style: T661
                              .caption(
                                context,
                                color: U661.softFor(context, role),
                              )
                              .copyWith(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                              ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
        Positioned(
          top: 0,
          right: 0,
          child: FavHeart655(
            providerId: p.id,
            providerRole: p.role,
            name: first,
            size: 13,
            disc: true,
          ),
        ),
        if (onRemove != null)
          Positioned(
            top: 0,
            left: 0,
            child: Semantics(
              button: true,
              label: 'ret661_viewed_remove_name'.tr.replaceAll('{name}', first),
              excludeSemantics: true,
              child: InkResponse(
                key: Key('ret661_remove_${p.id}'),
                radius: 22,
                onTap: onRemove,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    minWidth: 40,
                    minHeight: 40,
                  ),
                  child: Center(
                    child: Container(
                      width: 24,
                      height: 24,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: U661.surface(context),
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: U661.lineFor(context, _kOwner662),
                        ),
                      ),
                      child: Icon(
                        Icons.close_rounded,
                        size: 14,
                        color: U661.accentDeep(context, _kOwner662),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _ClearAll662 extends StatelessWidget {
  const _ClearAll662({required this.onTap});
  final Future<void> Function() onTap;

  @override
  Widget build(BuildContext context) {
    final Color fg = U661.accentDeep(context, _kOwner662);
    final BorderRadius r = BorderRadius.circular(18);
    return Semantics(
      button: true,
      label: 'ret661_viewed_clear_all'.tr,
      excludeSemantics: true,
      child: Material(
        color: U661.surface(context),
        borderRadius: r,
        child: InkWell(
          key: const Key('ret661_viewed_clear_all'),
          borderRadius: r,
          onTap: () => onTap(),
          child: Container(
            width: 92,
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
            decoration: BoxDecoration(
              borderRadius: r,
              border: Border.all(color: U661.lineFor(context, _kOwner662)),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                Icon(Icons.delete_sweep_rounded, size: 24, color: fg),
                const SizedBox(height: 6),
                Text(
                  'ret661_viewed_clear_all'.tr,
                  textAlign: TextAlign.center,
                  style: T661
                      .caption(context, color: fg)
                      .copyWith(fontWeight: FontWeight.w700),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
