// 667 (18/12/2026) — « Changer mes dates ou mes animaux » : compteur du
// NOMBRE D'ANIMAUX d'une demande, dans la feuille des dates (candidats) et dans
// celle de la conversation / des réservations. Demande de Daniel : avant, il
// fallait passer par Profil › Mes annonces › Modifier l'annonce.
//
// Serveur : PATCH /posts/:id { animalCount } (1 à 50). Le prix d'un candidat
// ne change PAS tout seul ; chaque candidat reçoit « … 2 animaux au lieu de 1.
// Vérifie ton prix. » (seulement si la demande avait déjà un nombre connu).
// Même compteur que le site (− 2 +, mêmes mots).
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;

const int kPetsMin667 = 1;
const int kPetsMax667 = 50;

/// Valeur de départ : le nombre de la demande ; s'il vaut 0 (inconnu), le
/// nombre d'animaux liés à la demande ; sinon 1. Toujours entre 1 et 50. Pure.
int startPets667(PostModel p) {
  if (p.animalCount > 0) return p.animalCount.clamp(kPetsMin667, kPetsMax667);
  final int linked = p.pets.isNotEmpty ? p.pets.length : p.petIds.where((String s) => s.trim().isNotEmpty).length;
  if (linked > 0) return linked.clamp(kPetsMin667, kPetsMax667);
  return kPetsMin667;
}

/// Les candidats seront-ils prévenus ? Le serveur ne prévient que si la
/// demande avait déjà un nombre (avant > 0). Pure.
bool petsWillBeTold667(PostModel p) => true; // 18/12 : le serveur déduit le nombre d'avant (animaux liés, sinon 1)

/// Compteur « Nombre d'animaux » : − valeur +, boutons de 48 pt, couleur du
/// rôle, aucun gris. Annonce « Nombre d'animaux : 2 » au lecteur d'écran.
class PetsCounter667 extends StatelessWidget {
  const PetsCounter667({
    super.key,
    required this.value,
    required this.start,
    required this.accent,
    required this.onChanged,
    this.enabled = true,
    this.told = true,
  });

  final int value;
  final int start;
  final Color accent;
  final ValueChanged<int> onChanged;
  final bool enabled;

  /// Montrer « Les personnes qui ont répondu seront prévenues… » quand la
  /// valeur a changé (faux si le serveur ne préviendra personne).
  final bool told;

  @override
  Widget build(BuildContext context) {
    final bool changed = value != start;
    return Column(
      key: const ValueKey<String>('dates2610_pets'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Container(
          padding: const EdgeInsets.fromLTRB(16, 8, 8, 8),
          decoration: BoxDecoration(color: D667.card(context), borderRadius: BorderRadius.circular(18)),
          child: LayoutBuilder(
            builder: (BuildContext c, BoxConstraints box) {
              final TextStyle st = inter667(size: 14.5, weight: FontWeight.w600, color: D667.ink(context));
              final Widget label = Row(
                children: <Widget>[
                  ExcludeSemantics(child: Icon(Icons.pets_rounded, size: 22, color: D667.accent(context, accent))),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ExcludeSemantics(child: Text('pets667_count'.tr, style: st)),
                  ),
                ],
              );
              // 320 px, gros texte : le libellé passe au-dessus du compteur
              // plutôt que de couper un mot (« animau-x »).
              final bool stack = _longestWord(c, 'pets667_count'.tr, st) > box.maxWidth - _kStepperW - 56;
              if (!stack) {
                return Row(
                  children: <Widget>[
                    Expanded(child: label),
                    const SizedBox(width: 6),
                    _stepper(context),
                  ],
                );
              }
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  Padding(padding: const EdgeInsets.only(top: 4, right: 8), child: label),
                  const SizedBox(height: 6),
                  Align(alignment: AlignmentDirectional.centerEnd, child: _stepper(context)),
                ],
              );
            },
          ),
        ),
        if (changed && told)
          Padding(
            key: const ValueKey<String>('dates2610_pets_told'),
            padding: const EdgeInsets.fromLTRB(4, 8, 4, 0),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Icon(Icons.campaign_outlined, size: 17, color: D667.accent(context, accent)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text('pets667_told'.tr, style: inter667(size: 12.5, color: D667.soft(context), height: 1.4)),
                ),
              ],
            ),
          ),
      ],
    );
  }

  static const double _kStepperW = 48 + 40 + 48;

  static double _longestWord(BuildContext c, String text, TextStyle st) {
    double w = 0;
    for (final String word in text.split(RegExp(r'\s+'))) {
      final TextPainter tp = TextPainter(
        text: TextSpan(text: word, style: st),
        textDirection: TextDirection.ltr,
        textScaler: MediaQuery.textScalerOf(c),
        maxLines: 1,
      )..layout();
      if (tp.width > w) w = tp.width;
    }
    return w;
  }

  Widget _stepper(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: <Widget>[
      _round(
        context,
        key: const ValueKey<String>('dates2610_pets_minus'),
        icon: Icons.remove_rounded,
        label: 'pets667_less'.tr,
        on: enabled && value > kPetsMin667,
        onTap: () => onChanged(value - 1),
      ),
      Semantics(
        label: 'pets667_count_sr'.tr.replaceAll('{n}', '$value'),
        liveRegion: true,
        excludeSemantics: true,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 40),
          child: Text(
            '$value',
            key: const ValueKey<String>('dates2610_pets_value'),
            textAlign: TextAlign.center,
            style: pop667(size: 20, weight: FontWeight.w800, color: D667.ink(context)),
          ),
        ),
      ),
      _round(
        context,
        key: const ValueKey<String>('dates2610_pets_plus'),
        icon: Icons.add_rounded,
        label: 'pets667_more'.tr,
        on: enabled && value < kPetsMax667,
        onTap: () => onChanged(value + 1),
      ),
    ],
  );

  Widget _round(
    BuildContext context, {
    required Key key,
    required IconData icon,
    required String label,
    required bool on,
    required VoidCallback onTap,
  }) {
    // Inactif (1 ou 50) : case crème au repos, icône brune — jamais grise.
    final Color bg = on ? D667.tint(context, accent) : D667.quiet(context);
    final Color fg = on ? D667.onTint(context, accent) : D667.soft(context);
    return Semantics(
      button: true,
      enabled: on,
      label: label,
      excludeSemantics: true,
      child: Material(
        color: bg,
        shape: const CircleBorder(),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: key,
          onTap: on ? onTap : null,
          child: SizedBox(width: 48, height: 48, child: Icon(icon, size: 24, color: fg)),
        ),
      ),
    );
  }
}
