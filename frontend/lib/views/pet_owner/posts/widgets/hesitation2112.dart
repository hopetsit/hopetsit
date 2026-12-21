// 21/12 (PAM, ordre de Daniel « site et app de suite ») — « Qu'est-ce qui te
// retient ? » : UNE question, un appui, en tête de la liste des candidats.
// Contrat commun site / app : ~/hopetsit-social/CONTRAT_HESITATION_2112.md.
//
//  · ~1,5 s après l'ouverture (le repère `POST /owner-signals/candidates-view`
//    part à l'ouverture), `GET /owner-signals/hesitation?postId=…` ;
//    la carte n'apparaît que si la réponse vaut `{ ask: true }`. 404 (route pas
//    encore en ligne), erreur réseau, réponse inattendue : RIEN ne s'affiche.
//  · 4 réponses (`price` | `trust` | `dates` | `searching`) et une croix
//    (`dismissed`) → `POST /owner-signals/hesitation { postId, reason }`
//    (erreurs ignorées : le serveur répond toujours 204).
//  · Après un appui : une phrase vraie, puis la carte disparaît pour de bon
//    (le serveur ne redemande plus ; l'app ne la remontre pas pendant la session).
//  · Couleurs du rôle propriétaire (orange), aucun gris, clair et sombre.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/utils/design667.dart';

/// Les 4 raisons du contrat, dans l'ordre d'affichage.
const List<String> kHesitationReasons2112 = <String>['price', 'trust', 'dates', 'searching'];

/// `true` seulement pour une réponse `{ "ask": true }` (booléen strict). Pure.
bool hesitationAsk2112(dynamic body) => body is Map && body['ask'] == true;

/// Lecture « faut-il poser la question ? ». Remplaçable en test. Toute erreur
/// (404 tant que la route n'est pas en ligne, réseau, format) = `false`.
Future<bool> Function(String postId) fetchHesitationAsk2112 = (postId) async {
  if (postId.isEmpty || !Get.isRegistered<ApiClient>()) return false;
  try {
    final dynamic r = await Get.find<ApiClient>().get('/owner-signals/hesitation',
        queryParameters: <String, dynamic>{'postId': postId}, requiresAuth: true);
    return hesitationAsk2112(r);
  } catch (_) {
    return false;
  }
};

/// Envoi de la réponse. Remplaçable en test. Erreurs ignorées.
Future<void> Function(String postId, String reason) sendHesitation2112 = (postId, reason) async {
  if (postId.isEmpty || !Get.isRegistered<ApiClient>()) return;
  try {
    await Get.find<ApiClient>().post('/owner-signals/hesitation',
        body: <String, dynamic>{'postId': postId, 'reason': reason}, requiresAuth: true);
  } catch (_) {/* signal facultatif */}
};

/// Demandes déjà répondues pendant cette session (la carte ne revient pas même
/// si le serveur, pas encore à jour, redisait `ask: true`).
final Set<String> _answered2112 = <String>{};

@visibleForTesting
void resetHesitation2112() => _answered2112.clear();

class HesitationCard2112 extends StatefulWidget {
  const HesitationCard2112({
    super.key,
    required this.postId,
    this.delay = const Duration(milliseconds: 1500),
    this.thanksFor = const Duration(milliseconds: 3800),
  });

  final String postId;

  /// Attente avant la lecture (le repère d'ouverture part d'abord).
  final Duration delay;

  /// Durée d'affichage de la phrase après un appui.
  final Duration thanksFor;

  @override
  State<HesitationCard2112> createState() => _HesitationCard2112State();
}

enum _Step2112 { hidden, ask, thanks, gone }

class _HesitationCard2112State extends State<HesitationCard2112> {
  _Step2112 _step = _Step2112.hidden;
  String _reason = '';
  Timer? _wait;
  Timer? _bye;

  @override
  void initState() {
    super.initState();
    if (widget.postId.isEmpty || _answered2112.contains(widget.postId)) return;
    _wait = Timer(widget.delay, _check);
  }

  Future<void> _check() async {
    final bool ask = await fetchHesitationAsk2112(widget.postId);
    if (!mounted || !ask || _answered2112.contains(widget.postId)) return;
    setState(() => _step = _Step2112.ask);
  }

  void _answer(String reason) {
    if (_step != _Step2112.ask) return;
    _answered2112.add(widget.postId);
    unawaited(sendHesitation2112(widget.postId, reason));
    if (reason == 'dismissed') {
      setState(() => _step = _Step2112.gone);
      return;
    }
    setState(() {
      _reason = reason;
      _step = _Step2112.thanks;
    });
    _bye = Timer(widget.thanksFor, () {
      if (mounted) setState(() => _step = _Step2112.gone);
    });
  }

  @override
  void dispose() {
    _wait?.cancel();
    _bye?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final Widget child = switch (_step) {
      _Step2112.ask => _card(context, ask: true),
      _Step2112.thanks => _card(context, ask: false),
      _ => const SizedBox(width: double.infinity, key: ValueKey<String>('hes2112_none')),
    };
    return AnimatedSize(
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOutCubic,
      alignment: Alignment.topCenter,
      child: AnimatedSwitcher(duration: const Duration(milliseconds: 220), child: child),
    );
  }

  Widget _card(BuildContext context, {required bool ask}) {
    const Role667 o = D667.owner;
    final bool dark = D667.dark(context);
    final Color ink = D667.ink(context);
    final Color soft = D667.soft(context);
    final Color accentText = D667.accent(context, o.main);
    return Container(
      key: ValueKey<String>(ask ? 'hes2112_card' : 'hes2112_thanks'),
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(14, 12, 6, 14),
      decoration: BoxDecoration(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(D667.rInfo + 4),
        border: Border.all(color: dark ? D667.lineDark : o.line, width: 1.2),
        boxShadow: D667.cardShadow(context, o.main),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: <Color>[o.start, o.end],
                  ),
                ),
                child: Icon(ask ? Icons.pets_rounded : Icons.favorite_rounded,
                    size: 18, color: const Color(0xFFFFFFFF)),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: 1),
                  child: ask
                      ? Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: <Widget>[
                            Text('hes2112_title'.tr,
                                style: TextStyle(
                                    fontSize: 15.5, fontWeight: FontWeight.w800, color: ink, height: 1.2)),
                            const SizedBox(height: 2),
                            Text('hes2112_sub'.tr,
                                style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: soft)),
                          ],
                        )
                      : Padding(
                          padding: const EdgeInsets.only(top: 6, right: 8),
                          child: Text('hes2112_a_$_reason'.tr,
                              key: const ValueKey<String>('hes2112_thanks_text'),
                              style: TextStyle(
                                  fontSize: 14, fontWeight: FontWeight.w700, color: ink, height: 1.3)),
                        ),
                ),
              ),
              if (ask)
                Semantics(
                  button: true,
                  label: 'hes2112_close'.tr,
                  child: InkResponse(
                    key: const ValueKey<String>('hes2112_close'),
                    onTap: () => _answer('dismissed'),
                    radius: 22,
                    child: Padding(
                      padding: const EdgeInsets.all(8),
                      child: Icon(Icons.close_rounded, size: 20, color: accentText),
                    ),
                  ),
                ),
            ],
          ),
          if (ask) ...<Widget>[
            const SizedBox(height: 12),
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: <Widget>[
                  for (final String r in kHesitationReasons2112)
                    Material(
                      color: D667.tint(context, o.main),
                      shape: StadiumBorder(
                          side: BorderSide(color: dark ? D667.lineDark : o.line)),
                      child: InkWell(
                        key: ValueKey<String>('hes2112_$r'),
                        customBorder: const StadiumBorder(),
                        onTap: () => _answer(r),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                          child: Text('hes2112_$r'.tr,
                              style: TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  color: D667.onTint(context, o.main))),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
