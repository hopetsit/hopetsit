// 676 (Daniel, 23/12 : « aussi moderne comme sur sitter et walker ») — la fiche d'un PROPRIÉTAIRE (rouge) passe par ce
// même habillage : ni tarifs, ni rencontre, ni avis (le serveur n'en envoie pas pour lui).
//
// 670 (20/12/2026, pack « Candidats » de Daniel) — la fiche d'un gardien (bleu) ou d'un promeneur (vert) : photo en
// couverture, portrait rond qui la chevauche, badges, tarifs, rencontre gratuite, à propos, services et avis à déplier.
// Rendu seulement : les écrans gardent leurs données, leurs droits et leurs actions (cœur, partage, signalement, vidéo,
// Pionnier, réservation liée, barre du bas).
import 'dart:math' as math;

import 'package:hopetsit/widgets/bring_clients607.dart' show PioneerFicheBadge607;
import 'package:hopetsit/utils/de_nom667.dart';
import 'package:hopetsit/utils/note671.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/map/pawmap_rates.dart';
import 'package:hopetsit/views/service_provider/widgets/public_profile_kit.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:hopetsit/widgets/paw_pattern_background.dart';
import 'package:hopetsit/widgets/role_chip.dart' show roleLabelKey;

/// Couleurs du pack (theme.json).
class Tone670 {
  const Tone670(this.main, this.deep, this.surface, this.text, this.bright, this.night);
  final Color main;
  final Color deep;
  final Color surface;
  final Color text;
  final Color bright; // en sombre : texte
  final Color night; // en sombre : fond (opaque et coloré, jamais terne)

  static const Tone670 walker =
      Tone670(Color(0xFF078541), Color(0xFF046331), Color(0xFFE4F9EC), Color(0xFF045A30), Color(0xFF75E4A5), Color(0xFF0B4023));
  static const Tone670 sitter =
      Tone670(Color(0xFF245BDD), Color(0xFF1746B4), Color(0xFFE8F2FF), Color(0xFF153F9C), Color(0xFF96C4FF), Color(0xFF122F66));
  static const Tone670 owner =
      Tone670(Color(0xFFCF3A0B), Color(0xFFA82B05), Color(0xFFFFEADD), Color(0xFF9A2A06), Color(0xFFFFB89E), Color(0xFF5A1E0C));
  static Tone670 of(String role) => role == 'walker' ? walker : role == 'owner' ? owner : sitter;

  Color ink(BuildContext c) => D667.dark(c) ? bright : text;
  Color fill(BuildContext c) => D667.dark(c) ? night : surface;
  Color line(BuildContext c) => D667.dark(c) ? main.withValues(alpha: 0.75) : Color.lerp(surface, main, 0.28)!;
}

Color _page(BuildContext c) => D667.dark(c) ? const Color(0xFF20100C) : const Color(0xFFFFF8F0);
Color _card(BuildContext c) => D667.dark(c) ? const Color(0xFF362019) : const Color(0xFFFFFBF6);
Color _ink(BuildContext c) => D667.dark(c) ? const Color(0xFFFFF8F0) : const Color(0xFF28120C);
Color _second(BuildContext c) => D667.dark(c) ? const Color(0xFFE9C2AE) : const Color(0xFF693D30);
Color _rule(BuildContext c) => D667.dark(c) ? const Color(0xFF5A3A2E) : const Color(0xFFF3D9C8);

/// Carte de la fiche (compétences, réservation liée) : case d'icône à la couleur du profil, titre, contenu.
class ProfileCard670 extends StatelessWidget {
  const ProfileCard670({super.key, required this.role, required this.icon, required this.title, required this.child, this.count676 = 0});
  final String role;
  final IconData icon;
  final String title;
  final Widget child;

  /// 676 — combien d'éléments, à droite du titre ; 0 = rien.
  final int count676;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: _card(context), borderRadius: BorderRadius.circular(20), border: Border.all(color: _rule(context))),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
          _head670(context, Tone670.of(role), icon, title, count: count676),
          const SizedBox(height: 10),
          child,
        ]),
      );
}

Widget _head670(BuildContext context, Tone670 t, IconData icon, String title, {int count = 0}) => Row(children: <Widget>[
      Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(gradient: LinearGradient(colors: <Color>[t.main, t.deep]), borderRadius: BorderRadius.circular(11)),
        child: Icon(icon, size: 20, color: Colors.white),
      ),
      const SizedBox(width: 11),
      Expanded(child: Semantics(header: true, child: Text(title, style: pop667(size: 17, color: _ink(context), height: 1.2)))),
      if (count > 0) ...<Widget>[
        const SizedBox(width: 8),
        Container(
          constraints: const BoxConstraints(minWidth: 28),
          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
          decoration: BoxDecoration(color: t.fill(context), borderRadius: BorderRadius.circular(999)),
          child: Text('$count', textAlign: TextAlign.center, style: inter667(size: 13.5, weight: FontWeight.w800, color: t.ink(context), height: 1.2)),
        ),
      ],
    ]);

/// 676 — un animal de la fiche : photo ronde (ou son espèce), nom, race et âge ; un appui ouvre sa fiche.
class ProfilePet676 extends StatelessWidget {
  const ProfilePet676({super.key, required this.role, required this.name, required this.meta, required this.photo, required this.species, this.onTap});
  final String role;
  final String name;
  final String meta;
  final String photo;
  final PawIcon species;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final Tone670 t = Tone670.of(role);
    final Widget none = ColoredBox(
      color: t.fill(context),
      child: Center(child: PawIconWidget(species, size: 26, color: t.ink(context))),
    );
    return Semantics(
      button: onTap != null,
      child: Material(
        color: _page(context),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: _rule(context))),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Row(children: <Widget>[
              ClipOval(
                child: SizedBox(
                  width: 52,
                  height: 52,
                  child: RegExp(r'^https?://').hasMatch(photo.trim())
                      ? CachedNetworkImage(
                          imageUrl: photo.trim(), fit: BoxFit.cover, memCacheWidth: 200, placeholder: (_, __) => none, errorWidget: (_, __, ___) => none)
                      : none,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                  Text(name, style: inter667(size: 15.5, weight: FontWeight.w800, color: _ink(context), height: 1.25)),
                  if (meta.isNotEmpty) ...<Widget>[
                    const SizedBox(height: 2),
                    Text(meta, style: inter667(size: 13.5, weight: FontWeight.w500, color: _second(context), height: 1.3)),
                  ],
                ]),
              ),
              if (onTap != null) ...<Widget>[const SizedBox(width: 8), Icon(Icons.chevron_right_rounded, size: 24, color: _ink(context))],
            ]),
          ),
        ),
      ),
    );
  }
}

/// « 1 avis », « 26 avis », « 3 opinie » : la bonne forme du pluriel. Pure (hors `.tr`).
String reviewsText670(int n, {String? lang}) {
  final String l = (lang ?? Get.locale?.languageCode ?? 'fr').toLowerCase();
  String key = n == 1 || (l == 'fr' && n == 0) ? 'p670_r_one' : 'p670_r_many';
  if (l == 'pl' && n != 1) {
    final int d = n % 10, h = n % 100;
    key = d >= 2 && d <= 4 && !(h >= 12 && h <= 14) ? 'p670_r_few' : 'p670_r_many';
  }
  return key.tr.replaceAll('{count}', '$n');
}

class Profile670 extends StatefulWidget {
  const Profile670({
    super.key,
    required this.role,
    required this.name,
    required this.photo,
    required this.title,
    required this.rates,
    required this.bottomBar,
    this.location = '',
    this.verified = false,
    this.available671 = '',
    this.pioneerId671 = '',
    this.rating = 0,
    this.reviewsCount = 0,
    this.done = 0,
    this.doneLabel = '',
    this.total = '',
    this.heart,
    this.actions = const <Widget>[],
    this.top = const <Widget>[],
    this.booking,
    this.noRates,
    this.onMeet,
    this.bio = '',
    this.emptyBio = '',
    this.language = '',
    this.sections = const <Widget>[],
    this.services,
    this.reviews = const <Widget>[],
    this.facts676 = const <(IconData, String)>[],
  });

  final String role;
  final String name;
  final String? photo;
  final Widget title;
  final PawProviderRates rates;
  final Widget bottomBar;
  final String location;
  final bool verified;
  /// 671 — « Disponible » : même forme que les autres pastilles, en vert ; '' = rien à dire.
  final String available671;

  /// 671 — identifiant du prestataire : pastille « Pionnier » rangée avec les autres ('' = jamais).
  final String pioneerId671;
  final double rating;
  final int reviewsCount;

  /// Gardes ou promenades réalisées ; 0 = rien d'écrit.
  final int done;
  final String doneLabel;

  /// Total de CETTE demande, frais compris (depuis « Mes candidats »).
  final String total;
  final Widget? heart;
  final List<Widget> actions;

  /// Sous l'en-tête : Pionnier, vidéo…
  final List<Widget> top;
  final Widget? booking;
  final Widget? noRates;
  final Future<void> Function()? onMeet;
  final String bio;
  final String emptyBio;
  final String language;

  /// Sections de plus (compétences).
  final List<Widget> sections;
  final Widget? services;
  final List<Widget> reviews;

  /// 676 — pastilles de plus (« 3 animaux », « Membre depuis mars 2026 »).
  final List<(IconData, String)> facts676;

  @override
  State<Profile670> createState() => _Profile670State();
}

class _Profile670State extends State<Profile670> {
  final ScrollController _scroll = ScrollController();
  final ValueNotifier<double> _solid = ValueNotifier<double>(0);
  bool _services = false;
  bool _reviews = false;
  bool _meeting = false;

  static const double _cover = 196;
  static const double _face = 96;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() => _solid.value = (_scroll.offset / (_cover * 0.55)).clamp(0.0, 1.0));
  }

  @override
  void dispose() {
    _scroll.dispose();
    _solid.dispose();
    super.dispose();
  }

  Tone670 get _t => Tone670.of(widget.role);
  bool get _owner => widget.role == 'owner';
  bool get _photo => RegExp(r'^https?://').hasMatch((widget.photo ?? '').trim());
  String get _first => widget.name.trim().split(RegExp(r'\s+')).first;

  @override
  Widget build(BuildContext context) {
    final double safe = MediaQuery.paddingOf(context).top;
    return ColoredBox(
      color: _page(context),
      child: Column(children: <Widget>[
        Expanded(
          child: Stack(children: <Widget>[
            Positioned.fill(
              child: SingleChildScrollView(
                key: const ValueKey<String>('profile670_scroll'),
                controller: _scroll,
                padding: const EdgeInsets.only(bottom: 24),
                child: Stack(children: <Widget>[
                  _coverPhoto(context, safe),
                  Padding(padding: EdgeInsets.only(top: safe + _cover - 26), child: _panel(context)),
                  PositionedDirectional(start: 16, top: safe + _cover - 26 - _face * 0.42, child: _portrait(context)),
                ]),
              ),
            ),
            Positioned(top: 0, left: 0, right: 0, child: _bar(context, safe)),
          ]),
        ),
        widget.bottomBar,
      ]),
    );
  }

  // ── Couverture et barre du haut ──
  Widget _coverPhoto(BuildContext context, double safe) {
    final double h = safe + _cover;
    return SizedBox(
      height: h,
      width: double.infinity,
      child: Stack(fit: StackFit.expand, children: <Widget>[
        DecoratedBox(
          decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: <Color>[_t.main, _t.deep])),
          child: const CustomPaint(painter: PawPatternPainter(color: Colors.white, opacity: 0.10, cell: 74)),
        ),
        if (_photo)
          CachedNetworkImage(
            key: const ValueKey<String>('profile670_cover'),
            imageUrl: widget.photo!.trim(),
            fit: BoxFit.cover,
            alignment: const Alignment(0, -0.35),
            memCacheWidth: math.min(1400, (MediaQuery.sizeOf(context).width * MediaQuery.devicePixelRatioOf(context)).round()),
            fadeInDuration: const Duration(milliseconds: 180),
            errorWidget: (_, __, ___) => const SizedBox.shrink(),
          ),
        // Le dégradé du profil : l'heure, le titre et les boutons restent lisibles sur n'importe quelle photo.
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: <Color>[_t.deep, _t.main.withValues(alpha: 0.88), _t.main.withValues(alpha: 0)],
              stops: <double>[0, (safe + 40) / h, math.min(0.95, (safe + 104) / h)],
            ),
          ),
        ),
      ]),
    );
  }

  Widget _bar(BuildContext context, double safe) => AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.light,
        child: ValueListenableBuilder<double>(
          valueListenable: _solid,
          builder: (BuildContext c, double v, Widget? child) => DecoratedBox(
            decoration: BoxDecoration(gradient: LinearGradient(colors: <Color>[_t.main.withValues(alpha: v), _t.deep.withValues(alpha: v)])),
            child: child,
          ),
          child: Padding(
            padding: EdgeInsets.fromLTRB(4, safe + 4, 12, 6),
            child: Row(children: <Widget>[
              IconButton(
                key: const ValueKey<String>('profile670_back'),
                tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                onPressed: () => Navigator.of(context).maybePop(),
                icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 22, color: Colors.white),
              ),
              Expanded(child: Center(child: widget.title)),
              ...widget.actions,
              if (widget.heart != null) widget.heart! else if (widget.actions.isEmpty) const SizedBox(width: 40),
            ]),
          ),
        ),
      );

  Widget _portrait(BuildContext context) => Container(
        padding: const EdgeInsets.all(3.5),
        decoration: BoxDecoration(
          color: _t.main,
          shape: BoxShape.circle,
          boxShadow: const <BoxShadow>[BoxShadow(color: Color(0x33421A0C), blurRadius: 14, offset: Offset(0, 5))],
        ),
        child: PublicProfileAvatar(name: widget.name, accent: _t.main, imageUrl: widget.photo, diameter: _face, verified: widget.verified),
      );

  // ── Panneau ──
  Widget _panel(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(color: _page(context), borderRadius: const BorderRadius.vertical(top: Radius.circular(28))),
      child: PawPatternBackground(
        color: D667.dark(context) ? _t.main : const Color(0xFFFFB48F),
        paintBase: false,
        opacity: D667.dark(context) ? 0.06 : 0.10,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
          _identity(context),
          ...widget.top,
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
              if (widget.booking != null) ...<Widget>[widget.booking!, const SizedBox(height: 12)],
              if (!widget.rates.isEmpty || widget.noRates != null) ...<Widget>[_rates(context), const SizedBox(height: 12)],
              if (widget.onMeet != null) ...<Widget>[_meet(context), const SizedBox(height: 12)],
              if (widget.bio.isNotEmpty || widget.emptyBio.isNotEmpty || widget.language.isNotEmpty) ...<Widget>[_about(context), const SizedBox(height: 12)],
              for (final Widget s in widget.sections) ...<Widget>[s, const SizedBox(height: 12)],
              if (!_owner || widget.services != null || widget.reviews.isNotEmpty || widget.reviewsCount > 0) _more(context),
            ]),
          ),
        ]),
      ),
    );
  }

  Widget _chip(BuildContext context, IconData icon, String label, {Key? key, bool gold = false, bool plain = false, bool ok = false}) {
    final bool night = D667.dark(context);
    final Color fg = ok ? (night ? const Color(0xFF8DF0AE) : const Color(0xFF066B33)) : gold ? (D667.dark(context) ? const Color(0xFFFFDF9E) : const Color(0xFF5B3300)) : _t.ink(context);
    return Container(
      key: key,
      padding: EdgeInsets.symmetric(horizontal: plain ? 2 : 10, vertical: 5),
      decoration: plain
          ? null
          : BoxDecoration(
              color: ok ? (night ? const Color(0xFF0F3D22) : const Color(0xFFE3F9E9)) : gold ? (D667.dark(context) ? const Color(0xFF4A3212) : const Color(0xFFFFF4DC)) : _t.fill(context),
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: ok ? (night ? const Color(0xFF2C7A4B) : const Color(0xFF9CDDB2)) : gold ? const Color(0xFFF2C365) : _t.line(context)),
            ),
      child: Row(mainAxisSize: MainAxisSize.min, children: <Widget>[
        Icon(icon, size: 16, color: gold ? const Color(0xFFF5A300) : fg),
        const SizedBox(width: 5),
        Flexible(
          // Une ville ou une adresse longue passe à la ligne ; un badge tient sur une ligne (jamais un mot coupé en deux).
          child: plain
              ? Text(label, style: inter667(size: 13.5, weight: FontWeight.w500, color: _second(context), height: 1.2))
              : OneLine657(child: Text(label, maxLines: 1, softWrap: false, style: inter667(size: 13.5, weight: FontWeight.w700, color: fg, height: 1.2))),
        ),
      ]),
    );
  }

  Widget _identity(BuildContext context) {
    final bool rated = widget.reviewsCount > 0 && widget.rating > 0;
    return Padding(
      padding: const EdgeInsetsDirectional.fromSTEB(16, 10, 16, 0),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
        ConstrainedBox(
          constraints: const BoxConstraints(minHeight: _face * 0.58 + 4),
          child: Padding(
            padding: const EdgeInsetsDirectional.only(start: _face + 26),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
              Text(widget.name, key: const ValueKey<String>('profile670_name'), style: pop667(size: 23, color: _ink(context), height: 1.15)),
              const SizedBox(height: 6),
              Wrap(spacing: 6, runSpacing: 6, crossAxisAlignment: WrapCrossAlignment.center, children: <Widget>[
                _chip(context, widget.role == 'walker' ? Icons.directions_walk_rounded : _owner ? Icons.pets_rounded : Icons.home_outlined, roleLabelKey(widget.role).tr),
                if (widget.location.trim().isNotEmpty) _chip(context, Icons.location_on_rounded, widget.location.trim(), plain: true),
              ]),
            ]),
          ),
        ),
        const SizedBox(height: 10),
        Wrap(spacing: 8, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: <Widget>[
          if (widget.verified) _chip(context, Icons.verified_user_rounded, 'p670_verified'.tr, key: const ValueKey<String>('profile670_verified')),
          if (rated)
            _chip(context, Icons.star_rounded, '${_note(widget.rating)} · ${reviewsText670(widget.reviewsCount)}',
                key: const ValueKey<String>('public_profile_rating'), gold: true)
          else if (!_owner) // 676 — propriétaire : le serveur ne dit rien de ses avis, on n'écrit pas « Nouveau »
            _chip(context, Icons.auto_awesome_rounded, 'p670_new'.tr, key: const ValueKey<String>('profile670_new')),
          for (final (IconData icon, String label) in widget.facts676) _chip(context, icon, label),
          if (widget.done > 0)
            _chip(context, widget.role == 'walker' ? Icons.pets_rounded : Icons.task_alt_rounded, '${widget.doneLabel}${Get.locale?.languageCode == 'fr' ? '\u00A0:' : ':'} ${widget.done}',
                key: const ValueKey<String>('profile670_done')),
          if (widget.available671.isNotEmpty) _chip(context, Icons.check_circle_rounded, widget.available671, key: const ValueKey<String>('profile671_available'), ok: true),
          if (widget.pioneerId671.isNotEmpty)
            PioneerFicheBadge607(
              role: widget.role,
              providerId: widget.pioneerId671,
              chip: _chip(context, Icons.flag_rounded, 'neo607_pioneer_badge'.tr, key: const ValueKey<String>('neo607_pioneer_badge')),
            ),
        ]),
      ]),
    );
  }

  static String _note(double v) => note671(v);

  // ── Cartes ──
  Widget _box(BuildContext context, {required Widget child, bool tinted = false, EdgeInsets padding = const EdgeInsets.all(14), Key? key}) => Container(
        key: key,
        width: double.infinity,
        padding: padding,
        decoration: BoxDecoration(
          color: tinted ? _t.fill(context) : _card(context),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: tinted ? _t.line(context) : _rule(context)),
        ),
        child: child,
      );

  Widget _head(BuildContext context, IconData icon, String title) => _head670(context, _t, icon, title);

  Widget _line(BuildContext context) => Container(height: 1, margin: const EdgeInsets.symmetric(vertical: 7), color: _rule(context));

  Widget _rates(BuildContext context) {
    final lines = widget.rates.lines;
    Widget row(String label, String value, {bool strong = false}) => Row(children: <Widget>[
          Expanded(child: Text(label, style: inter667(size: 15, weight: strong ? FontWeight.w800 : FontWeight.w600, color: _ink(context), height: 1.25))),
          const SizedBox(width: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
            decoration: BoxDecoration(
              color: strong ? _t.main : (D667.dark(context) ? _t.deep : Color.lerp(_t.surface, _t.main, 0.14)),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(value, style: pop667(size: 15, color: strong || D667.dark(context) ? Colors.white : _t.ink(context), height: 1.2)),
          ),
        ]);
    return _box(
      context,
      key: const ValueKey<String>('profile670_rates'),
      tinted: true,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
        _head(context, Icons.account_balance_wallet_outlined, 'p670_rates'.tr),
        const SizedBox(height: 10),
        if (lines.isEmpty) widget.noRates! else
          for (int i = 0; i < lines.length; i++) ...<Widget>[if (i > 0) _line(context), row(lines[i].label, lines[i].value)],
        if (widget.total.isNotEmpty) ...<Widget>[_line(context), KeyedSubtree(key: const ValueKey<String>('profile670_total'), child: row('p670_total'.tr, widget.total, strong: true))],
        if (widget.rates.feesIncluded && lines.isNotEmpty) ...<Widget>[
          _line(context),
          Row(key: const ValueKey<String>('fees655_included'), children: <Widget>[
            Icon(Icons.verified_user_outlined, size: 18, color: _second(context)),
            const SizedBox(width: 8),
            Expanded(child: Text('p670_fees'.tr, style: inter667(size: 13.5, weight: FontWeight.w500, color: _second(context), height: 1.25))),
          ]),
        ],
      ]),
    );
  }

  Widget _meet(BuildContext context) => Semantics(
        button: true,
        child: Material(
          color: _card(context),
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20), side: BorderSide(color: D667.dark(context) ? const Color(0xFF8A4326) : const Color(0xFFF0B597))),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: const ValueKey<String>('profile670_meet'),
            onTap: _meeting
                ? null
                : () async {
                    setState(() => _meeting = true);
                    try {
                      await widget.onMeet!();
                    } finally {
                      if (mounted) setState(() => _meeting = false);
                    }
                  },
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 60),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                child: Row(children: <Widget>[
                  ExcludeSemantics(
                    child: Container(
                      padding: EdgeInsets.all(D667.dark(context) ? 4 : 0),
                      decoration: D667.dark(context) ? const BoxDecoration(color: Color(0xFFFFF5EE), shape: BoxShape.circle) : null,
                      child: Image.asset('assets/rex/notif/heart670.png', height: D667.dark(context) ? 42 : 52),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(child: Text('p670_meet'.tr, style: pop667(size: 16.5, color: _ink(context), height: 1.2))),
                  _meeting
                      ? SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.4, color: _t.ink(context)))
                      : Icon(Icons.chevron_right_rounded, size: 26, color: _ink(context)),
                ]),
              ),
            ),
          ),
        ),
      );

  Widget _about(BuildContext context) => _box(
        context,
        key: const ValueKey<String>('profile670_about'),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
          _head(context, Icons.person_rounded, 'p670_about'.tr.nom667('{firstName}', _first)),
          if (widget.bio.isNotEmpty || widget.emptyBio.isNotEmpty) ...<Widget>[
            const SizedBox(height: 8),
            Text(widget.bio.isNotEmpty ? widget.bio : widget.emptyBio,
                style: inter667(size: 14.5, weight: FontWeight.w400, color: widget.bio.isNotEmpty ? _ink(context) : _second(context), height: 1.45)),
          ],
          if (widget.language.isNotEmpty) ...<Widget>[
            _line(context),
            Semantics(
              label: 'p670_languages'.tr,
              child: Row(children: <Widget>[
                Icon(Icons.language_rounded, size: 20, color: _second(context)),
                const SizedBox(width: 10),
                Expanded(child: Text(widget.language, style: inter667(size: 14.5, weight: FontWeight.w500, color: _ink(context), height: 1.3))),
              ]),
            ),
          ],
        ]),
      );

  /// Services et avis : une ligne chacun, qui s'ouvre sur place. Pas de flèche quand il n'y a rien à ouvrir.
  Widget _more(BuildContext context) {
    Widget row(String id, IconData icon, String title, String sub, bool open, VoidCallback? onTap) => Semantics(
          button: onTap != null,
          expanded: onTap == null ? null : open,
          child: InkWell(
            key: ValueKey<String>('profile670_$id'),
            borderRadius: BorderRadius.circular(16),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(children: <Widget>[
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: <Widget>[
                      _head(context, icon, title),
                      if (sub.isNotEmpty)
                        Padding(
                          padding: const EdgeInsetsDirectional.only(start: 47),
                          child: Text(sub, style: inter667(size: 13.5, weight: FontWeight.w500, color: _second(context), height: 1.25)),
                        ),
                    ]),
                  ),
                  if (onTap != null)
                    AnimatedRotation(
                      turns: open ? 0.25 : 0,
                      duration: const Duration(milliseconds: 160),
                      child: Icon(Icons.chevron_right_rounded, size: 26, color: _ink(context)),
                    ),
                ]),
              ),
            ),
          ),
        );
    final bool has = widget.reviews.isNotEmpty;
    return _box(
      context,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[
        if (widget.services != null) ...<Widget>[
          row('services', Icons.work_rounded, 'p670_services'.tr, '', _services, () => setState(() => _services = !_services)),
          if (_services) Padding(padding: const EdgeInsets.only(top: 4, bottom: 10), child: widget.services!),
          _line(context),
        ],
        row('reviews', Icons.star_rounded, 'p670_reviews'.tr, has || widget.reviewsCount > 0 ? reviewsText670(math.max(widget.reviewsCount, widget.reviews.length)) : 'p670_none'.tr, _reviews,
            has ? () => setState(() => _reviews = !_reviews) : null),
        if (_reviews && has)
          Padding(
            padding: const EdgeInsets.only(top: 6, bottom: 10),
            child: Column(children: <Widget>[
              for (int i = 0; i < widget.reviews.length; i++) ...<Widget>[if (i > 0) const SizedBox(height: 10), widget.reviews[i]],
            ]),
          ),
      ]),
    );
  }
}
