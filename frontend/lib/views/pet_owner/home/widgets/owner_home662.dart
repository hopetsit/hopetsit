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
import 'package:hopetsit/utils/note671.dart';
import 'package:hopetsit/widgets/hps_banner670.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/controllers/ret655_controller.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/utils/ret655.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/ret655_widgets.dart'
    show FavHeart655, openRetProfile655;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home667_kit.dart';
import 'package:hopetsit/widgets/video655_owner.dart';

const Color _kOwner662 = Color(0xFFE53715);
const Color _kSitter662 = Color(0xFF2B6AFD);
const Color _kWalker662 = Color(0xFF078A3C);

// ───────────────────────── « De quoi as-tu besoin ? » ─────────────────────────

/// 667 (Daniel, 17/12 : « fais gaffe que ce soit pas gêné ») — taille des deux
/// tuiles. L'accueil prend la plus grande qui tient ENTIÈRE au-dessus du menu :
/// dessin plein, petit dessin, ou titre seul. Jamais un titre coupé.
enum NeedFit667 { full, small, mini }

class OwnerNeeds662 extends StatelessWidget {
  const OwnerNeeds662({
    super.key,
    required this.onSitting,
    required this.onWalking,
    this.anchorKey,
    this.fit = NeedFit667.full,
    this.another = false,
  });

  /// 676 (maquette du 21/12) — quelque chose est déjà en cours : « Une autre
  /// demande ? », tuiles plus basses (dessin et titre), la carte du haut prime.
  final bool another;
  final NeedFit667 fit;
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
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Text(
            (another ? 'acc676_another' : 'home662_need_title').tr,
            key: const ValueKey<String>('home662_need_title'),
            style: T661.title(context, 23),
          ),
        ),
        const SizedBox(height: 14),
        LayoutBuilder(
          builder: (BuildContext context, BoxConstraints box) {
            // 662 (retouche) — les deux titres sur UNE ligne, à la MÊME taille :
            // la taille commune est celle qui fait tenir le plus long (mesuré
            // avec la vraie police et le vrai agrandissement du texte).
            final double avail = box.hasBoundedWidth
                ? (box.maxWidth - 12) / 2 - 20
                : 200;
            final TextScaler scaler = MediaQuery.textScalerOf(context);
            double widest = 0;
            for (final String t in <String>[
              'home662_need_sitting'.tr,
              'home662_need_walking'.tr,
            ]) {
              final TextPainter tp = TextPainter(
                text: TextSpan(text: t, style: _tileTitle(context, 19)),
                textDirection:
                    Directionality.maybeOf(context) ?? TextDirection.ltr,
                textScaler: scaler,
                maxLines: 1,
              )..layout();
              if (tp.width > widest) widest = tp.width;
              tp.dispose();
            }
            final double size = widest <= avail || widest == 0
                ? 19
                : (19 * avail / widest).clamp(11.0, 19.0).floorToDouble();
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
                        art: Art667.garder,
                        titleSize: size,
                        fit: fit,
                        plain: another,
                        accent: _kSitter662,
                        onTap: onSitting,
                      ),
                      const SizedBox.shrink(),
                      NeedTile662(
                        key: const ValueKey<String>('home662_need_walking'),
                        title: 'home662_need_walking'.tr,
                        subtitle: 'home662_need_walking_sub'.tr,
                        art: Art667.promener,
                        titleSize: size,
                        fit: fit,
                        plain: another,
                        accent: _kWalker662,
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

/// Style du titre des tuiles (Poppins).
TextStyle _tileTitle(BuildContext context, double size) => T661.title(context, size);

/// Grande tuile (667) : teinte pâle du rôle, dessin, titre et phrase centrés,
/// flèche ronde pleine en haut à droite (jamais posée sur le dessin).
class NeedTile662 extends StatefulWidget {
  const NeedTile662({
    super.key,
    required this.title,
    required this.subtitle,
    required this.art,
    required this.accent,
    required this.onTap,
    this.titleSize = 19,
    this.fit = NeedFit667.full,
    this.plain = false,
  });

  /// 676 — dessin et titre seuls (la phrase reste lue par les lecteurs d'écran).
  final bool plain;
  final NeedFit667 fit;

  /// Taille commune des deux titres (une ligne chacun).
  final double titleSize;
  final String title;
  final String subtitle;
  final Art667 art;
  final Color accent;
  final VoidCallback onTap;

  @override
  State<NeedTile662> createState() => _NeedTile662State();
}

class _NeedTile662State extends State<NeedTile662> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final bool mini = widget.fit == NeedFit667.mini;
    final bool small = widget.fit == NeedFit667.small;
    final bool plain = widget.plain && !mini;
    // Petite tuile : la flèche ne touche jamais le dessin.
    final double arrow = mini ? 26 : (small ? 22 : 32);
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
            decoration: BoxDecoration(
              color: D667.tile(context, widget.accent),
              borderRadius: BorderRadius.circular(D667.rTile),
            ),
            child: Stack(
              children: <Widget>[
                if (!plain) PositionedDirectional(
                  top: mini ? 0 : (small ? 8 : 12),
                  bottom: mini ? 0 : null,
                  end: mini || small ? 8 : 12,
                  child: Container(
                    width: arrow,
                    height: arrow,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: D667.of(widget.accent).main,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.arrow_forward_rounded, size: arrow * 0.6, color: Colors.white),
                  ),
                ),
                Padding(
                  padding: mini
                      ? const EdgeInsetsDirectional.fromSTEB(12, 15, 40, 15)
                      : EdgeInsetsDirectional.fromSTEB(
                          10, small || plain ? 14 : 42, 10, small ? 12 : (plain ? 16 : 18)),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      if (!mini) ...<Widget>[
                        SizedBox(
                          width: double.infinity,
                          height: small ? 58 : 108,
                          child: HomeArt667(widget.art, height: small ? 58 : 108),
                        ),
                        const SizedBox(height: 6),
                      ],
                      // Une ligne, taille commune aux deux tuiles ; le
                      // FittedBox n'est qu'un filet de sécurité.
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          widget.title,
                          maxLines: 1,
                          softWrap: false,
                          // 676 — titre de la couleur du service.
                          style: _tileTitle(context, widget.titleSize).copyWith(color: D667.onTint(context, widget.accent)),
                        ),
                      ),
                      if (!mini && !plain) ...<Widget>[
                        const SizedBox(height: 3),
                        Text(
                          widget.subtitle,
                          textAlign: TextAlign.center,
                          style: T661.caption(context, color: D667.soft(context)).copyWith(
                                // Jamais plus grand que le titre réduit.
                                fontSize: (widget.titleSize * 0.68).clamp(10.5, 12.5).toDouble(),
                              ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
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

  void _snack(String text, {required String key, VoidCallback? onUndo}) => HpsBanner670.push(BannerEvent670(
        kind: onUndo == null ? BannerKind670.error : BannerKind670.info,
        title: text,
        cardKey: Key(key),
        actionKey: const Key('ret661_viewed_undo'),
        actionLabel: onUndo == null ? '' : 'ret661_viewed_undo'.tr,
        onAction: onUndo,
      ));

  @override
  Widget build(BuildContext context) {
    if (!Ret655Flags.on) return const SizedBox.shrink();
    final ctrl = Ret655Controller.to;
    return Obx(() {
      final ids = ctrl.favs.favoriteIds;
      final favs = ctrl.favorites.where((p) => ids.contains(p.id)).toList();
      final viewed = viewedWithoutFavs657(ctrl.viewed, favs.map((p) => p.id));
      if (favs.isEmpty && viewed.isEmpty) return const SizedBox.shrink();
      // 667 — deux sections à même le fond, vignettes crème ; « Tout effacer »
      // est le lien à droite du titre « Vus récemment ».
      return Padding(
        padding: EdgeInsets.only(top: widget.padding.top),
        child: Column(
          key: const Key('home662_favorites'),
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Padding(
              padding: _side,
              child: SectionTitle667(
                'home662_fav_title'.tr,
                // Le compteur à droite du titre (même ligne).
                trailing: favs.isEmpty ? null : _Count662(n: favs.length),
              ),
            ),
            if (favs.isEmpty)
              Padding(
                padding: _side.add(const EdgeInsets.symmetric(horizontal: 4)),
                child: Text(
                  'ret655_row_fav_empty'.tr,
                  key: const Key('ret655_row_fav_empty'),
                  style: T661.secondary(context),
                ),
              )
            else
              _Strip662(keyName: 'fav', items: favs, side: _side),
            if (viewed.isNotEmpty) ...<Widget>[
              const SizedBox(height: D667.beforeTitle - 8),
              Padding(
                padding: _side,
                child: SectionTitle667(
                  'ret655_row_viewed'.tr,
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  trailing: SectionLink667(
                    key: const Key('ret661_viewed_clear_all'),
                    label: 'ret661_viewed_clear_all'.tr,
                    accent: _kOwner662,
                    chevron: false,
                    onTap: () => unawaited(_clear()),
                  ),
                ),
              ),
              const SizedBox(height: 4),
              _Strip662(
                keyName: 'viewed',
                items: viewed,
                side: _side,
                onRemove: _remove,
              ),
            ],
          ],
        ),
      );
    });
  }

  EdgeInsets get _side => EdgeInsets.only(left: widget.padding.left, right: widget.padding.right);
}

class _Count662 extends StatelessWidget {
  const _Count662({required this.n});
  final int n;

  @override
  Widget build(BuildContext context) => DotPill667(label: '$n', accent: _kOwner662, dot: false);
}

class _Strip662 extends StatelessWidget {
  const _Strip662({
    required this.keyName,
    required this.items,
    required this.side,
    this.onRemove,
  });
  final String keyName;
  final List<RetProfile655> items;

  /// Marge de la page : la rangée défile de bord à bord.
  final EdgeInsets side;
  final Future<void> Function(RetProfile655 p)? onRemove;

  @override
  Widget build(BuildContext context) {
    // Vignettes de même hauteur (la plus haute) : rien n'est coupé, quelle
    // que soit la taille du texte. Aucun Expanded dans cette rangée.
    return SingleChildScrollView(
      key: Key('home662_strip_$keyName'),
      scrollDirection: Axis.horizontal,
      clipBehavior: Clip.none,
      padding: EdgeInsets.fromLTRB(side.left, 4, side.right, 8),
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

  static const double _w = 112;
  static const double _photo = 66;
  static const double _left = (_w - _photo) / 2;

  @override
  Widget build(BuildContext context) {
    final Color role = p.isWalker ? _kWalker662 : _kSitter662;
    final c = p.openCandidacy;
    final String price = retPrice655(
      c,
      soon: 'ret655_price_soon'.tr,
      format: (cur, v) => CurrencyHelper.formatCompact(cur, v),
    );
    final video = PresentationVideo655.tryParse(p.video);
    final String sub = p.rating > 0
        ? '★ ${note671(p.rating)}'
        : p.city;
    final String first = p.displayFirst;
    final BorderRadius r = BorderRadius.circular(22);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: r,
        boxShadow: D667.dark(context)
            ? const <BoxShadow>[]
            : <BoxShadow>[
                BoxShadow(
                  color: D667.owner.main.withValues(alpha: 0.07),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ],
      ),
      child: Stack(
        // 671 (ZOE) — la carte remplit la hauteur de la rangée : plus d'ombre sans carte sous les plus courtes.
        fit: StackFit.passthrough,
        children: <Widget>[
          Semantics(
            button: true,
            label: first,
            child: Material(
              color: D667.card(context),
              borderRadius: r,
              child: InkWell(
                key: Key('ret655_tile_${keyName}_${p.id}'),
                borderRadius: r,
                onTap: () => openRetProfile655(context, p),
                child: Container(
                  width: _w,
                  padding: const EdgeInsets.fromLTRB(8, 12, 8, 12),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      Face667(name: first.isEmpty ? '?' : first, url: p.avatarUrl, accent: role, size: _photo),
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
                          style: T661.title(context, 14.5),
                        ),
                      ),
                      if (sub.isNotEmpty)
                        Padding(
                          key: Key('home662_tile_sub_${keyName}_${p.id}'),
                          padding: const EdgeInsets.fromLTRB(2, 1, 2, 0),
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
                                    color: D667.accent(context, role),
                                  ),
                                ),
                              ),
                              TextSpan(text: sub),
                            ]),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            softWrap: false,
                            textAlign: TextAlign.center,
                            style: T661.caption(context, color: D667.soft(context)).copyWith(fontSize: 12),
                          ),
                        ),
                      if (price.isNotEmpty) ...<Widget>[
                        const SizedBox(height: 3),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            price,
                            key: Key('ret655_price_${keyName}_${p.id}'),
                            maxLines: 1,
                            style: T661
                                .caption(context, color: D667.accent(context, _kOwner662))
                                .copyWith(fontWeight: FontWeight.w700, fontSize: 12.5),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: D667.tint(context, _kOwner662),
                            borderRadius: BorderRadius.circular(9),
                          ),
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              'ret655_applied'.tr,
                              maxLines: 1,
                              style: T661
                                  .caption(context, color: D667.onTint(context, _kOwner662))
                                  .copyWith(fontSize: 11, fontWeight: FontWeight.w700),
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
          // Cœur : coin bas-droit de la photo (zone d'appui 44).
          Positioned(
            top: 12 + _photo - 32,
            left: _left + _photo - 30,
            child: FavHeart655(
              providerId: p.id,
              providerRole: p.role,
              name: first,
              size: 13,
              disc: true,
            ),
          ),
          // Vidéo de présentation : au centre de la photo.
          if (showVideo655(video))
            Positioned(
              top: 12,
              left: _left,
              width: _photo,
              height: _photo,
              child: VideoAvatarPlay655(
                video: video,
                name: first,
                center667: true,
                color: role,
                onPlay: () => showVideoSheet655(
                  context,
                  video: video!,
                  name: first,
                  role: p.role,
                  providerId: p.id,
                ),
                child: const SizedBox.shrink(),
              ),
            ),
          if (onRemove != null)
            Positioned(
              top: 0,
              left: 4,
              child: Semantics(
                button: true,
                label: 'ret661_viewed_remove_name'.tr.replaceAll('{name}', first),
                excludeSemantics: true,
                child: InkResponse(
                  key: Key('ret661_remove_${p.id}'),
                  radius: 22,
                  onTap: onRemove,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
                    child: Center(
                      child: Container(
                        width: 26,
                        height: 26,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: D667.tint(context, _kOwner662),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          Icons.close_rounded,
                          size: 15,
                          color: D667.onTint(context, _kOwner662),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
