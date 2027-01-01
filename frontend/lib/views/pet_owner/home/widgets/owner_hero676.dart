// 676 (PAM) — en-tête de l'accueil du propriétaire, maquette de Daniel du 21/12 :
// « Bonjour Camille ! », rôle et ville, le chiot qui salue.
//
// HABILLAGE SEULEMENT. Tout ce que l'en-tête faisait reste là : portrait,
// changement de profil, boutique (fusée), notifications (cloche et son point).
// Petit téléphone ou grands caractères : l'en-tête d'avant, en une rangée,
// avec le prénom seul ; la place va à la carte principale.
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:get/get.dart';

import 'package:hopetsit/utils/de_nom667.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/shared/widgets/home_hero3110.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/role_chip.dart' show roleIconData, roleLabelKey;

/// Écran trop petit pour le grand en-tête (hauteur, largeur ou caractères). Pure.
bool ownerHeroCompact676({required Size size, required double textScale}) =>
    size.height < 740 || size.width < 360 || textScale > 1.16;

/// Petit téléphone ET grands caractères : la carte principale monte son bouton. Pure.
bool ownerTight676({required Size size, required double textScale}) => size.height < 700 && textScale > 1.16;

class OwnerHero676 extends StatelessWidget {
  const OwnerHero676({
    super.key,
    required this.name,
    required this.city,
    required this.avatarUrl,
    required this.unreadCount,
    required this.onRocket,
    required this.onBell,
    required this.onRoleTap,
  });

  final String name;
  final String city;
  final String avatarUrl;
  final int unreadCount;
  final VoidCallback onRocket;
  final VoidCallback onBell;
  final VoidCallback onRoleTap;

  @override
  Widget build(BuildContext context) {
    final MediaQueryData mq = MediaQuery.of(context);
    final String first = name.trim().isEmpty ? name : name.trim().split(RegExp(r'\s+')).first;
    if (ownerHeroCompact676(size: mq.size, textScale: mq.textScaler.scale(100) / 100)) {
      return MediaQuery(
        data: mq.copyWith(textScaler: mq.textScaler.clamp(maxScaleFactor: 1.2)),
        child: HomeHero3110(
          role: 'owner',
          name: first,
          avatarUrl: avatarUrl,
          unreadCount: unreadCount,
          onRocket: onRocket,
          onBell: onBell,
          bottomPadding: 8,
          onRoleTap: onRoleTap,
          child: const SizedBox.shrink(),
        ),
      );
    }
    const HomeTokens3110 t = HomeTokens3110.owner;
    return Container(
      key: const ValueKey<String>('home_hero_3110'),
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: <Color>[t.heroStart, t.heroEnd],
        ),
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(D667.rHero)),
      ),
      padding: EdgeInsets.fromLTRB(18, math.max(mq.padding.top, 44), 18, 12),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Row(
            children: <Widget>[
              HeroAvatar3110(url: avatarUrl, name: name, accent: t.primary),
              const Spacer(),
              HeroRoundButton3110(
                key: const ValueKey<String>('home_hero_rocket'),
                icon: Icons.rocket_launch_outlined,
                onTap: onRocket,
                semanticLabel: 'home571_card_boost_title'.tr,
              ),
              const SizedBox(width: 8),
              HeroRoundButton3110(
                key: const ValueKey<String>('home_hero_bell'),
                icon: Icons.notifications_none_rounded,
                onTap: onBell,
                dot: unreadCount > 0,
                heroColor: t.heroEnd,
                semanticLabel: 'notifications_title'.tr,
              ),
            ],
          ),
          Row(
            children: <Widget>[
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[
                    const SizedBox(height: 4),
                    Text(
                      'acc676_hello'.tr.nom667('{name}', first),
                      key: const ValueKey<String>('home_hero_name'),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: pop3110(
                          fontSize: 24, fontWeight: FontWeight.w700, letterSpacing: -0.4, color: Colors.white, height: 1.2),
                    ),
                    _role(),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              // Pas de pastille crème ici : le fond orange est le même en clair et en sombre.
              Image.asset(
                'assets/rex/grand/rex-happy.png',
                key: const ValueKey<String>('hero676_rex'),
                width: 84,
                height: 84,
                fit: BoxFit.contain,
                filterQuality: FilterQuality.medium,
                excludeFromSemantics: true,
              ),
            ],
          ),
        ],
      ),
    );
  }

  /// « Propriétaire ⌄ » (toujours un bouton) puis la ville.
  Widget _role() {
    final TextStyle small = pop3110(fontSize: 12.5, fontWeight: FontWeight.w600, color: Colors.white, height: 1.2);
    return Row(
      children: <Widget>[
        Flexible(
          flex: 3,
          child: Semantics(
            button: true,
            label: '${roleLabelKey('owner').tr} · ${'h0812_switch_a11y'.tr}',
            excludeSemantics: true,
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                key: const ValueKey<String>('home_hero_role_switch661'),
                borderRadius: BorderRadius.circular(999),
                onTap: onRoleTap,
                child: SizedBox(
                  height: 44,
                  child: Align(
                    widthFactor: 1,
                    alignment: AlignmentDirectional.centerStart,
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 28),
                      padding: const EdgeInsets.fromLTRB(10, 3, 6, 3),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.22),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          Icon(roleIconData('owner'), size: 14, color: Colors.white),
                          const SizedBox(width: 5),
                          Flexible(
                            child: OneLine657(
                              child: Text(roleLabelKey('owner').tr, maxLines: 1, softWrap: false, style: small),
                            ),
                          ),
                          const SizedBox(width: 2),
                          const Icon(Icons.expand_more_rounded, size: 16, color: Colors.white),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        if (city.trim().isNotEmpty) ...<Widget>[
          const SizedBox(width: 8),
          Flexible(
            flex: 2,
            child: Text(
              city.trim(),
              key: const ValueKey<String>('hero676_city'),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: small,
            ),
          ),
        ],
      ],
    );
  }
}
