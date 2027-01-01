// 667 — PIÈCES de la remise et du retour, d'après les maquettes de Daniel
// (`reservations_667_daniel/recu` : Code, Photo, Retour, Attente, Versement) :
// la carte de l'animal, les 4 cases du code, l'encart de la règle, les lignes
// « Toi / Daniel / Versement ».
//
// HABILLAGE SEULEMENT. La couleur est celle du RÔLE qui regarde : rouge chez
// le propriétaire, bleu chez le gardien, vert chez le promeneur.
import 'package:hopetsit/widgets/care_text677.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/utils/de_nom667.dart';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';

import 'package:hopetsit/models/booking_model.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/slot663.dart' show clockText663;
import 'package:hopetsit/views/booking/widgets/booking_actions0812.dart' show hubPetName0812;
import 'package:hopetsit/views/booking/widgets/hub_labels664.dart' show hubWhenLines664;
import 'package:hopetsit/views/booking/widgets/rdv661.dart' show hubIsWalk664, rdvOtherFirstName661;
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/shared/pet_sheet655.dart' show PetSpeciesArt655, PetThumbStack655, bookingPets655;

/// « Rex » ; sans nom dans le dossier : « ton animal » pour le propriétaire, « l'animal » pour le prestataire (677).
/// À poser dans une phrase avec `nom667` (contractions, majuscule en tête).
String hoPet667(BookingModel? b, {required bool isOwner, String fallback = ''}) {
  final String n = b == null ? fallback.trim() : hubPetName0812(b).trim();
  return n.isNotEmpty ? n : anyPet677(isOwner: isOwner);
}

/// 677 — le nom court du service sur une fiche de remise : « Garde », « Garde en journée », « Promenade ».
String hoService677(BookingModel b) {
  if (hubIsWalk664(b)) return 'bh0812_step_walk'.tr;
  final String name = careName677(b.serviceType);
  return name.isEmpty ? 'svc677_care'.tr : name;
}

/// Prénom de l'autre personne, ou son rôle quand le dossier n'a pas de nom.
String hoName667(BookingModel b, {required bool isOwner}) {
  final String n = rdvOtherFirstName661(b, isOwner: isOwner);
  if (n.isNotEmpty) return n;
  return (isOwner ? (hubIsWalk664(b) ? 'role_walker' : 'role_sitter') : 'role_owner').tr;
}

/// « Rex avec Camille ».
String hoWith667(String pet, String name) =>
    (name.trim().isEmpty ? '{pet}' : 'ho667_with'.tr.replaceAll('{name}', name.trim())).nom667('{pet}', pet);

/// « Garde · 24 déc. – 1er janv. » / « Promenade · Demain · 11 h–11 h 30 ».
String hoLine667(BookingModel b, {DateTime? now}) {
  final w = hubWhenLines664(b, now: now);
  return <String>[
    hoService677(b),
    w.day,
    if (hubIsWalk664(b)) w.time.split(' · ').first,
  ].where((String s) => s.trim().isNotEmpty).join(' · ');
}

/// Jour et heure d'une échéance, à l'heure du téléphone : « 26 déc., 11 h 05 ».
String hoDeadline667(DateTime? at) {
  if (at == null) return '';
  final String l = Get.locale?.languageCode ?? 'fr';
  try {
    final DateTime d = at.toLocal();
    return '${DateFormat.MMMd(l).format(d)}, ${clockText663(d, l)}';
  } catch (_) {
    return '';
  }
}

/// Carte de l'animal (maquettes « Retour », « Attente », « Versement »).
class HandoverPet667 extends StatelessWidget {
  const HandoverPet667({
    super.key,
    required this.booking,
    required this.isOwner,
    required this.accent,
    this.onTap,
    this.now,
  });

  final BookingModel booking;
  final bool isOwner;
  final Color accent;

  /// Ouvre la fiche ; sans elle, pas de chevron.
  final VoidCallback? onTap;
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final pets = bookingPets655(booking.pets);
    final Widget row = Padding(
      padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
      child: Row(
        children: <Widget>[
          if (pets.isNotEmpty)
            PetThumbStack655(pets: pets, size: 52, color: accent)
          else
            PetSpeciesArt655(category: '', size: 52, color: accent),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(
                  hoWith667(hoPet667(booking, isOwner: isOwner), rdvOtherFirstName661(booking, isOwner: isOwner)),
                  key: const ValueKey<String>('ho667_pet_name'),
                  style: pop667(size: 17, color: D667.ink(context), height: 1.25),
                ),
                const SizedBox(height: 2),
                CareText677(hoLine667(booking, now: now), style: inter667(size: 13.5, color: D667.soft(context), height: 1.35)),
              ],
            ),
          ),
          if (onTap != null) Icon(Icons.chevron_right_rounded, size: 24, color: D667.accent(context, accent)),
        ],
      ),
    );
    return Material(
      key: const ValueKey<String>('ho667_pet'),
      color: D667.card(context),
      borderRadius: BorderRadius.circular(D667.rCard),
      clipBehavior: Clip.antiAlias,
      child: onTap == null ? row : InkWell(onTap: onTap, child: row),
    );
  }
}

/// Les 4 cases. [digits] = ce qui est écrit ; [active] = la case attendue.
class CodeBoxes667 extends StatelessWidget {
  const CodeBoxes667({super.key, required this.digits, required this.accent, this.active = -1, this.error = false});

  final String digits;
  final Color accent;
  final int active;
  final bool error;

  static const double height = 76;

  @override
  Widget build(BuildContext context) {
    final bool dark = D667.dark(context);
    final Color bad = dark ? const Color(0xFFFFB4A8) : const Color(0xFFB42318);
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: <Widget>[
        for (int i = 0; i < 4; i++)
          Flexible(
            child: Container(
              key: ValueKey<String>('ho667_box_$i'),
              constraints: const BoxConstraints(maxWidth: 68),
              height: height,
              margin: EdgeInsets.only(left: i == 0 ? 0 : 12),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                // Blanc franc, comme les maquettes : la case se voit sur la crème.
                color: dark ? D667.quiet(context) : const Color(0xFFFFFFFF),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: error ? bad : (i == active ? D667.accent(context, accent) : D667.line(context, accent)),
                  width: error || i == active ? 2.2 : 1.6,
                ),
              ),
              child: i < digits.length
                  ? FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        digits[i],
                        textScaler: TextScaler.noScaling,
                        style: pop667(size: 34, weight: FontWeight.w800, color: error ? bad : D667.accent(context, accent), height: 1.1),
                      ),
                    )
                  : (i == active
                      ? Container(
                          width: 3.5,
                          height: 32,
                          decoration: BoxDecoration(color: D667.accent(context, accent), borderRadius: BorderRadius.circular(2)),
                        )
                      : null),
            ),
          ),
      ],
    );
  }
}

/// Saisie du code : un VRAI champ (clavier chiffres, coller, lecteur d'écran)
/// posé, invisible, sur les 4 cases. Jamais prérempli.
class CodeField667 extends StatelessWidget {
  const CodeField667({
    super.key,
    required this.controller,
    required this.focusNode,
    required this.accent,
    required this.semanticsLabel,
    this.error = false,
    this.enabled = true,
    this.onChanged,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final Color accent;
  final String semanticsLabel;
  final bool error;
  final bool enabled;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.center,
      children: <Widget>[
        ExcludeSemantics(
          child: AnimatedBuilder(
            animation: Listenable.merge(<Listenable>[controller, focusNode]),
            builder: (BuildContext context, _) {
              final String d = controller.text.trim();
              return CodeBoxes667(
                digits: d,
                accent: accent,
                active: focusNode.hasFocus && enabled ? math.min(d.length, 3) : -1,
                error: error,
              );
            },
          ),
        ),
        Positioned.fill(
          child: Semantics(
            label: semanticsLabel,
            child: TextField(
              key: const ValueKey<String>('handover667_code'),
              controller: controller,
              focusNode: focusNode,
              enabled: enabled,
              keyboardType: TextInputType.number,
              textInputAction: TextInputAction.done,
              maxLength: 4,
              expands: true,
              maxLines: null,
              textAlign: TextAlign.center,
              showCursor: false,
              scrollPadding: const EdgeInsets.only(bottom: 180),
              // Le code reste privé : ni suggestion ni correction du clavier.
              autocorrect: false,
              enableSuggestions: false,
              style: const TextStyle(fontSize: 26, color: Colors.transparent, height: 1),
              inputFormatters: <TextInputFormatter>[FilteringTextInputFormatter.digitsOnly],
              onChanged: onChanged,
              onSubmitted: (_) => focusNode.unfocus(),
              decoration: const InputDecoration(
                counterText: '',
                filled: false,
                fillColor: Colors.transparent,
                hoverColor: Colors.transparent,
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                disabledBorder: InputBorder.none,
                errorBorder: InputBorder.none,
                contentPadding: EdgeInsets.zero,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// Question centrée et sa précision (« As-tu rendu Rex à Camille ? »).
class HandoverAsk667 extends StatelessWidget {
  const HandoverAsk667({super.key, required this.title, required this.sub});
  final String title;
  final String sub;

  @override
  Widget build(BuildContext context) => Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Semantics(
            header: true,
            child: Text(title, textAlign: TextAlign.center, style: pop667(size: 19, color: D667.ink(context), height: 1.3)),
          ),
          if (sub.isNotEmpty) ...<Widget>[
            const SizedBox(height: 5),
            Text(sub, textAlign: TextAlign.center, style: inter667(size: 15, color: D667.soft(context), height: 1.4)),
          ],
        ],
      );
}

/// Encart teinté à bouclier : titre facultatif et règle.
class HandoverRule667 extends StatelessWidget {
  const HandoverRule667({super.key, required this.accent, required this.text, this.title = '', this.icon = Icons.verified_user_outlined});
  final Color accent;
  final String title;
  final String text;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final Color fg = D667.onTint(context, accent);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      decoration: BoxDecoration(color: D667.tint(context, accent), borderRadius: BorderRadius.circular(20)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (title.isNotEmpty) ...<Widget>[
            Row(
              children: <Widget>[
                Icon(icon, size: 22, color: fg),
                const SizedBox(width: 10),
                Expanded(child: Text(title, style: pop667(size: 15.5, color: fg, height: 1.3))),
              ],
            ),
            const SizedBox(height: 5),
            Text(text, style: inter667(size: 14, weight: FontWeight.w500, color: D667.ink(context), height: 1.4)),
          ] else
            Row(
              children: <Widget>[
                Icon(icon, size: 22, color: fg),
                const SizedBox(width: 12),
                Expanded(child: Text(text, style: inter667(size: 14, weight: FontWeight.w600, color: fg, height: 1.4))),
              ],
            ),
        ],
      ),
    );
  }
}

/// Une ligne « icône · libellé · état » de la carte blanche.
@immutable
class HandoverStep667 {
  const HandoverStep667(this.icon, this.label, this.value, {this.key});
  final IconData icon;
  final String label;
  final String value;
  final Key? key;
}

class HandoverSteps667 extends StatelessWidget {
  const HandoverSteps667({super.key, required this.steps, required this.accent});
  final List<HandoverStep667> steps;
  final Color accent;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 4),
        decoration: BoxDecoration(
          color: D667.card(context),
          borderRadius: BorderRadius.circular(D667.rCard),
          boxShadow: D667.cardShadow(context, accent),
        ),
        child: Column(
          children: <Widget>[
            for (int i = 0; i < steps.length; i++) ...<Widget>[
              if (i > 0) Container(height: 1, color: D667.line(context, accent)),
              Padding(
                key: steps[i].key,
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Row(
                  children: <Widget>[
                    Icon(steps[i].icon, size: 22, color: D667.accent(context, accent)),
                    const SizedBox(width: 14),
                    Expanded(child: Text(steps[i].label, style: inter667(size: 15.5, weight: FontWeight.w600, color: D667.ink(context)))),
                    const SizedBox(width: 10),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 170),
                      child: Text(steps[i].value,
                          textAlign: TextAlign.end,
                          style: inter667(size: 15, weight: FontWeight.w700, color: D667.accent(context, accent))),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      );
}
