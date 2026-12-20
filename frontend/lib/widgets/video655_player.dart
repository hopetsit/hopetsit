// 655 (PAM, lot 3) — lecteur de la présentation vidéo.
//
// Miniature d'abord (jamais de lecture automatique) ; au toucher, une petite
// page web `<video controls playsinline>` prend la place (l'app n'embarque pas
// de lecteur natif : WKWebView / WebView lisent le mp4 du serveur). Si le mp4
// n'est pas encore prêt (vidéo > 40 Mo préparée en tâche de fond) ou ne se
// charge pas : « La vidéo se prépare… » + « Réessayer », comme le site.
import 'package:hopetsit/utils/app_colors.dart';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';
import 'package:hopetsit/utils/video655.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/utils/de_nom667.dart';

/// Fond du lecteur (brun très sombre, le même que le site — pas un gris).
const Color kVideoBg655 = Color(0xFF210702);

/// Page web du lecteur (pure, testée). `src` et `poster` sont échappés.
String videoPlayerHtml655(
    {required String src, String poster = '', bool autoplay = false, bool preview = false}) {
  const HtmlEscape esc = HtmlEscape(HtmlEscapeMode.attribute);
  final String p = poster.isEmpty ? '' : ' poster="${esc.convert(poster)}"';
  return '<!DOCTYPE html><html><head><meta name="viewport" '
      'content="width=device-width,initial-scale=1,maximum-scale=1">'
      '<style>html,body{margin:0;height:100%;background:#231815;overflow:hidden}'
      'video{width:100%;height:100%;object-fit:cover;background:#231815}</style></head>'
      '<body><video id="v" src="${esc.convert(src)}"$p controls playsinline '
      'webkit-playsinline preload="${preview ? 'auto' : 'metadata'}"></video><script>'
      'var v=document.getElementById("v"),f=false;'
      'function m(x){try{Hps655.postMessage(x)}catch(e){}}'
      'v.addEventListener("play",function(){if(!f){f=true;m("play")}});'
      'v.addEventListener("error",function(){m("error")});'
      'v.addEventListener("loadedmetadata",function(){m("ready")});'
      // Lot 8 (ZOE P2 n°8) — aperçu avant envoi : une vraie image, pas un
      // cadre noir (iOS ne peint la 1re image qu'après une position lue).
      '${preview ? 'v.addEventListener("loadeddata",function(){if(v.currentTime<0.05){try{v.currentTime=0.1}catch(e){}}});v.load();' : ''}'
      '${autoplay ? 'v.play().catch(function(){});' : ''}'
      '</script></body></html>';
}

String _originOf655(String url) {
  final Uri? u = Uri.tryParse(url);
  return (u != null && u.hasScheme && u.host.isNotEmpty) ? '${u.origin}/' : 'https://hopetsit.com/';
}

/// Lecteur : miniature + bouton lecture, puis la vidéo.
class Video655Player extends StatefulWidget {
  const Video655Player({
    super.key,
    required this.video,
    this.name = '',
    this.onFirstPlay,
    this.localFile,
    this.aspectRatio = 4 / 5,
    this.badge,
    this.startOpen = false,
    this.autoPlay = false,
    this.badgeColor,
    this.playColor = const Color(0xFF077A38),
  });

  /// 671 — triangle de lecture à la couleur du métier.
  final Color playColor;

  /// Couleur du texte de la pastille (couleur du rôle).
  final Color? badgeColor;

  /// Vidéo du serveur (url mp4 + miniature) ; ignorée si `localFile`.
  final PresentationVideo655? video;

  /// Aperçu avant l'envoi : fichier du téléphone.
  final File? localFile;

  /// Prénom (texte d'accessibilité « Voir la vidéo de {name} »).
  final String name;

  /// Première lecture (mesure).
  final VoidCallback? onFirstPlay;

  final double aspectRatio;

  /// Pastille en haut à gauche (ex. « Aperçu avant l'envoi · 6 s »).
  final String? badge;

  /// Ouvre directement la vidéo (aperçu avant l'envoi).
  final bool startOpen;

  /// Avec `startOpen` : lance la lecture (l'utilisateur vient de toucher
  /// « lecture » ailleurs, jamais à l'ouverture d'un écran).
  final bool autoPlay;

  @override
  State<Video655Player> createState() => _Video655PlayerState();
}

/// Pilote du banc (debug) : dernier lecteur ouvert, pour lire l'état de la
/// vidéo (`readyState`, `currentTime`) — les appuis simulés n'atteignent pas
/// la vue web native.
WebViewController? debugLastVideoController655;

class _Video655PlayerState extends State<Video655Player> {
  bool _open = false;
  bool _failed = false;
  int _gen = 0;
  WebViewController? _ctl;

  @override
  void initState() {
    super.initState();
    if (widget.startOpen) _start(autoplay: widget.autoPlay);
  }

  @override
  void didUpdateWidget(covariant Video655Player old) {
    super.didUpdateWidget(old);
    if (old.video?.url != widget.video?.url || old.localFile?.path != widget.localFile?.path) {
      _ctl = null;
      _failed = false;
      _open = false;
      if (widget.startOpen) _start(autoplay: false);
    }
  }

  void _start({bool autoplay = true}) {
    _gen++;
    final int gen = _gen;
    // Les tests (pas de plateforme WebView) : on s'arrête à l'état « ouvert ».
    if (WebViewPlatform.instance == null) {
      setState(() {
        _open = true;
        _failed = false;
      });
      return;
    }
    late final PlatformWebViewControllerCreationParams params;
    if (WebViewPlatform.instance is WebKitWebViewPlatform) {
      params = WebKitWebViewControllerCreationParams(
        allowsInlineMediaPlayback: true,
        mediaTypesRequiringUserAction: const <PlaybackMediaTypes>{},
      );
    } else {
      params = const PlatformWebViewControllerCreationParams();
    }
    final WebViewController c = WebViewController.fromPlatformCreationParams(params)
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(kVideoBg655)
      ..addJavaScriptChannel('Hps655', onMessageReceived: (m) {
        if (!mounted || gen != _gen) return;
        if (m.message == 'error') setState(() => _failed = true);
        if (m.message == 'play') widget.onFirstPlay?.call();
      });
    final File? f = widget.localFile;
    if (f != null) {
      // Aperçu : la page est écrite à côté du fichier (accès en lecture au
      // seul dossier du fichier choisi).
      final String dir = f.parent.path;
      final String name = f.uri.pathSegments.last;
      final File html = File('$dir/hps655_apercu.html');
      // « #t=0.1 » : iOS affiche la 1re image au lieu d'un cadre vide.
      html.writeAsStringSync(videoPlayerHtml655(src: '$name#t=0.1', autoplay: false, preview: true));
      c.loadFile(html.path);
    } else if (widget.video != null) {
      c.loadHtmlString(
          videoPlayerHtml655(src: widget.video!.url, poster: widget.video!.thumbUrl, autoplay: autoplay),
          // Origine de la vidéo (jamais une page https qui charge du http).
          baseUrl: _originOf655(widget.video!.url));
    }
    if (kDebugMode) debugLastVideoController655 = c;
    setState(() {
      _ctl = c;
      _open = true;
      _failed = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final BorderRadius r = BorderRadius.circular(22.r);
    return AspectRatio(
      aspectRatio: widget.aspectRatio,
      child: ClipRRect(
        borderRadius: r,
        child: DecoratedBox(
          decoration: const BoxDecoration(color: kVideoBg655),
          child: Stack(
            fit: StackFit.expand,
            children: <Widget>[
              if (_failed)
                _preparing(context)
              else if (_open && _ctl != null)
                WebViewWidget(
                  key: ValueKey<String>('video655_web_$_gen'),
                  controller: _ctl!,
                  gestureRecognizers: const <Factory<OneSequenceGestureRecognizer>>{},
                )
              else if (_open)
                const SizedBox(key: ValueKey<String>('video655_open'))
              else
                _poster(context),
              if (widget.badge != null && !_failed)
                Positioned(
                  left: 12.w,
                  top: 12.h,
                  child: Container(
                    padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 5.h),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20.r),
                    ),
                    child: InterText(
                      text: widget.badge!,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: widget.badgeColor ?? const Color(0xFF215DEB),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _poster(BuildContext context) {
    final String thumb = widget.video?.thumbUrl ?? '';
    return Semantics(
      button: true,
      label: 'vid655_vid_play'.tr.nom667('{name}', widget.name),
      excludeSemantics: true,
      child: GestureDetector(
        key: const ValueKey<String>('video655_play'),
        behavior: HitTestBehavior.opaque,
        onTap: () => _start(),
        child: Stack(
          fit: StackFit.expand,
          children: <Widget>[
            if (thumb.isNotEmpty)
              Image.network(thumb,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => const SizedBox.shrink()),
            Center(
              child: Container(
                width: 68.w,
                height: 68.w,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.92),
                  shape: BoxShape.circle,
                  boxShadow: <BoxShadow>[
                    BoxShadow(color: AppColors.shadow(0.25), blurRadius: 16, offset: const Offset(0, 6)),
                  ],
                ),
                child: Icon(Icons.play_arrow_rounded, size: 40.w, color: widget.playColor),
              ),
            ),
            if ((widget.video?.durationSec ?? 0) > 0)
              Positioned(
                right: 12.w,
                bottom: 12.h,
                child: Container(
                  padding: EdgeInsets.symmetric(horizontal: 8.w, vertical: 3.h),
                  decoration: BoxDecoration(
                    color: AppColors.scrim(0.55),
                    borderRadius: BorderRadius.circular(10.r),
                  ),
                  child: InterText(
                    text: videoClock655(widget.video!.durationSec),
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _preparing(BuildContext context) {
    return Padding(
      key: const ValueKey<String>('video655_preparing'),
      padding: EdgeInsets.all(20.w),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: <Widget>[
          InterText(
            text: 'vid655_vid_preparing'.tr,
            fontSize: 15,
            fontWeight: FontWeight.w700,
            color: Colors.white,
            textAlign: TextAlign.center,
          ),
          SizedBox(height: 14.h),
          Material(
            color: Colors.white,
            borderRadius: BorderRadius.circular(28.r),
            child: InkWell(
              key: const ValueKey<String>('video655_retry'),
              borderRadius: BorderRadius.circular(28.r),
              onTap: () => _start(),
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: 22.w, vertical: 12.h),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    Icon(Icons.play_arrow_rounded, size: 20.sp, color: const Color(0xFF215DEB)),
                    SizedBox(width: 6.w),
                    InterText(
                      text: 'vid655_vid_retry'.tr,
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: const Color(0xFF215DEB),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
