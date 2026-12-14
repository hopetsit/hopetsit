// v573 — visionneuse photo plein écran COMMUNE (fiche animal, galerie animal).
//
// Elle remplace les `Scaffold(backgroundColor: Colors.black, appBar: AppBar(…))`
// bruts qui traînaient dans la fiche animal et dans la galerie : une AppBar
// noire sur fond noir, sans compteur, sans glissement entre les photos.
//
// Ce que fait celle-ci :
//   · fond noir plein écran, aucune AppBar (la photo occupe tout l'écran) ;
//   · bouton fermer ROND translucide en haut à gauche (zone tactile 44 dp) ;
//   · compteur « 3 / 8 » en pilule translucide quand il y a plusieurs photos ;
//   · zoom / déplacement par photo (`InteractiveViewer`), remis à zéro quand on
//     change de photo — sinon la photo suivante arrive déjà zoomée ;
//   · glissement horizontal entre les photos (`PageView`) ;
//   · décodage mémoire borné à la largeur de l'écran (×2 pour le zoom) : on ne
//     décode pas une image de 1600 px dans une vignette, ni 4000 px en plein
//     écran.
//
// AUCUNE nouvelle clé i18n : le compteur est numérique et le bouton fermer
// porte `common_close` (présent dans les 9 langues).
//
// 656 (ZOE, 06/12/2026) — signalé par Daniel : une CAPTURE D'ÉCRAN ajoutée à
// la galerie remplissait tout l'écran et passait pour l'app elle-même (ses
// faux boutons « ne répondaient pas »), le rond de fermeture se confondait
// avec l'image, et rien ne permettait de supprimer la photo d'ici. Désormais :
//   · la photo est ENCADRÉE par deux bandes noires (haut : « Fermer » en
//     toutes lettres + compteur ; bas : « Supprimer ») — une capture d'écran
//     ne peut plus se faire passer pour l'écran ;
//   · glisser vers le bas ferme la visionneuse (quand la photo n'est pas
//     zoomée) ;
//   · [onDelete] (sa propre galerie seulement) affiche « Supprimer ».
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/widgets/app_text.dart';

/// Suppression demandée depuis la visionneuse : rend `true` si la photo [url]
/// a bien été supprimée (la visionneuse se ferme alors).
typedef PhotoViewerDelete =
    Future<bool> Function(BuildContext context, String url);

/// Ouvre la visionneuse sur [urls], en commençant par [initialIndex].
///
/// Les URL vides sont ignorées ; si la liste est vide, rien ne s'ouvre.
/// [onDelete] : à fournir seulement quand l'utilisateur regarde SES photos.
void openPhotoViewer(
  List<String> urls, {
  int initialIndex = 0,
  PhotoViewerDelete? onDelete,
}) {
  final List<String> clean = urls
      .where((String u) => u.trim().isNotEmpty)
      .toList(growable: false);
  if (clean.isEmpty) return;
  final int start = initialIndex.clamp(0, clean.length - 1);
  Get.to(
    () =>
        PhotoViewerScreen(urls: clean, initialIndex: start, onDelete: onDelete),
    transition: Transition.fadeIn,
    fullscreenDialog: true,
  );
}

class PhotoViewerScreen extends StatefulWidget {
  /// Photos à afficher, dans l'ordre.
  final List<String> urls;

  /// Photo affichée à l'ouverture.
  final int initialIndex;

  /// Non nul = bouton « Supprimer » (sa propre galerie).
  final PhotoViewerDelete? onDelete;

  const PhotoViewerScreen({
    super.key,
    required this.urls,
    this.initialIndex = 0,
    this.onDelete,
  });

  @override
  State<PhotoViewerScreen> createState() => _PhotoViewerScreenState();
}

class _PhotoViewerScreenState extends State<PhotoViewerScreen> {
  late final PageController _pages;
  late final List<TransformationController> _zooms;
  late int _index;
  bool _zoomed = false;
  bool _deleting = false;
  double _dragDy = 0;

  @override
  void initState() {
    super.initState();
    _index = widget.urls.isEmpty
        ? 0
        : widget.initialIndex.clamp(0, widget.urls.length - 1);
    _pages = PageController(initialPage: _index);
    _zooms = List<TransformationController>.generate(
      widget.urls.length,
      (_) => TransformationController()..addListener(_onZoomChanged),
      growable: false,
    );
  }

  @override
  void dispose() {
    _pages.dispose();
    for (final TransformationController c in _zooms) {
      c.dispose();
    }
    super.dispose();
  }

  void _onZoomChanged() {
    if (_index < 0 || _index >= _zooms.length) return;
    final bool z = _zooms[_index].value.getMaxScaleOnAxis() > 1.01;
    if (z != _zoomed && mounted) setState(() => _zoomed = z);
  }

  void _onPageChanged(int i) {
    // La photo qu'on quitte revient à l'échelle 1 : sinon on retombe dessus
    // zoomée et décadrée.
    if (_index >= 0 && _index < _zooms.length) {
      _zooms[_index].value = Matrix4.identity();
    }
    setState(() {
      _index = i;
      _zoomed = false;
    });
  }

  void _close() => Navigator.of(context).maybePop();

  Future<void> _delete() async {
    final PhotoViewerDelete? onDelete = widget.onDelete;
    if (onDelete == null || _deleting || widget.urls.isEmpty) return;
    setState(() => _deleting = true);
    bool ok = false;
    try {
      ok = await onDelete(context, widget.urls[_index]);
    } catch (_) {
      ok = false;
    }
    if (!mounted) return;
    setState(() => _deleting = false);
    // Photo supprimée : retour à la galerie, qui s'est rechargée.
    if (ok) _close();
  }

  @override
  Widget build(BuildContext context) {
    final MediaQueryData mq = MediaQuery.of(context);
    // Budget de décodage : la largeur physique de l'écran ×2 (on peut zoomer
    // jusqu'à 4, mais au-delà de ×2 la perte est invisible sur un téléphone).
    final int decodeWidth = (mq.size.width * mq.devicePixelRatio * 2)
        .round()
        .clamp(360, 2400);
    final bool multiple = widget.urls.length > 1;
    final bool canDelete = widget.onDelete != null;

    // 657 — fond noir : heure, réseau et batterie de la barre d'état en clair
    // (elles étaient invisibles, noir sur noir).
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
      backgroundColor: Colors.black,
      body: Column(
        children: <Widget>[
          // ── Bande du haut : « Fermer » + compteur ──────────────────────
          Container(
            color: Colors.black,
            padding: EdgeInsets.fromLTRB(12, mq.padding.top + 8, 12, 10),
            child: SizedBox(
              height: 44,
              child: Stack(
                alignment: Alignment.center,
                children: <Widget>[
                  Align(
                    alignment: Alignment.centerLeft,
                    child: _ViewerPill(
                      key: const ValueKey<String>('photo_viewer_close'),
                      icon: Icons.close_rounded,
                      label: 'common_close'.tr,
                      background: Colors.white,
                      foreground: Colors.black,
                      onTap: _close,
                    ),
                  ),
                  // Compteur « 3 / 8 » — seulement s'il y a plusieurs photos.
                  if (multiple)
                    Container(
                      key: const ValueKey<String>('photo_viewer_counter'),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.cardDarkForRole().withValues(alpha: 0.9),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: InterText(
                        text: '${_index + 1} / ${widget.urls.length}',
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                ],
              ),
            ),
          ),

          // ── La photo, encadrée ─────────────────────────────────────────
          Expanded(
            child: GestureDetector(
              // Glisser vers le bas = fermer (pas pendant un zoom : le geste
              // sert alors à déplacer la photo).
              onVerticalDragStart: _zoomed ? null : (_) => _dragDy = 0,
              onVerticalDragUpdate: _zoomed
                  ? null
                  : (DragUpdateDetails d) => _dragDy += d.delta.dy,
              onVerticalDragEnd: _zoomed
                  ? null
                  : (DragEndDetails d) {
                      if (_dragDy > 90 || (d.primaryVelocity ?? 0) > 700) {
                        _close();
                      }
                    },
              child: PageView.builder(
                controller: _pages,
                itemCount: widget.urls.length,
                onPageChanged: _onPageChanged,
                itemBuilder: (BuildContext context, int i) {
                  return Center(
                    child: InteractiveViewer(
                      transformationController: _zooms[i],
                      minScale: 1.0,
                      maxScale: 4.0,
                      child: CachedNetworkImage(
                        imageUrl: widget.urls[i],
                        fit: BoxFit.contain,
                        memCacheWidth: decodeWidth,
                        fadeInDuration: const Duration(milliseconds: 120),
                        placeholder: (BuildContext c, String _) => const Center(
                          child: SizedBox(
                            width: 28,
                            height: 28,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.4,
                              valueColor: AlwaysStoppedAnimation<Color>(
                                Colors.white,
                              ),
                            ),
                          ),
                        ),
                        errorWidget: (BuildContext c, String _, Object __) =>
                            const Icon(
                              Icons.broken_image_rounded,
                              color: AppColors.textSecondaryDark,
                              size: 48,
                            ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),

          // ── Bande du bas : « Supprimer » (sa propre galerie) ───────────
          Container(
            color: Colors.black,
            width: double.infinity,
            padding: EdgeInsets.fromLTRB(
              16,
              10,
              16,
              10 + appBottomInset(context),
            ),
            child: SizedBox(
              height: canDelete ? 48 : 8,
              child: canDelete
                  ? Center(
                      child: _ViewerPill(
                        key: const ValueKey<String>('photo_viewer_delete'),
                        icon: Icons.delete_outline_rounded,
                        label: 'post_action_delete'.tr,
                        background: AppColors.errorColor,
                        foreground: Colors.white,
                        height: 48,
                        busy: _deleting,
                        onTap: _deleting ? null : _delete,
                      ),
                    )
                  : null,
            ),
          ),
        ],
      ),
      ),
    );
  }
}

/// Bouton « pilule » de la visionneuse : icône + libellé en toutes lettres.
class _ViewerPill extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color background;
  final Color foreground;
  final double height;
  final bool busy;
  final VoidCallback? onTap;

  const _ViewerPill({
    super.key,
    required this.icon,
    required this.label,
    required this.background,
    required this.foreground,
    required this.onTap,
    this.height = 44,
    this.busy = false,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: background,
        shape: const StadiumBorder(),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            height: height,
            constraints: const BoxConstraints(minWidth: 44),
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (busy)
                  SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.2,
                      valueColor: AlwaysStoppedAnimation<Color>(foreground),
                    ),
                  )
                else
                  Icon(icon, color: foreground, size: 20),
                const SizedBox(width: 8),
                InterText(
                  text: label,
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                  color: foreground,
                  maxLines: 1,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
