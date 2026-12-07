// Lot 10 (PAM, 06/12/2026 — Daniel : « fais que la fiche des animaux et la
// fiche du chien dans l'annonce soient bien mises en avant : l'animal est
// essentiel dans l'annonce »).
//
// Une seule famille d'objets, partout où une demande parle d'un animal :
//   • [PetThumb655] — la photo de l'animal en carré arrondi (coins maison,
//     liseré blanc, ombre douce) ; sans photo : une illustration de l'espèce
//     aux couleurs HoPetSit (famille d'icônes maison), jamais un rond gris ;
//   • [PetThumbStack655] — plusieurs animaux : vignettes empilées ;
//   • [petLine655] — « Rex · Golden retriever · 3 ans », « Rex et Mia »… ;
//   • [PetSheet655] — la fiche complète en tête de la demande : grande photo
//     (galerie qui glisse, plein écran au toucher), identité, ce qui compte
//     pour un gardien (traitement mis en avant), habitudes, caractère.
//     Seulement ce qui est rempli, rien d'inventé ; un bloc par animal ;
//   • [MeetingAfterBooking655] — « Lieu de rendez-vous communiqué après la
//     réservation » (BOB 06/12), dans le bloc « Où et quand ».
import 'package:hopetsit/utils/units657.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:google_fonts/google_fonts.dart';

import 'package:hopetsit/models/booking_model.dart' show BookingPet;
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/widgets/app_text.dart';
import 'package:hopetsit/utils/name_dots655.dart' show masked655;
import 'package:hopetsit/utils/nbsp655.dart' show labelColon655;
import 'package:hopetsit/widgets/paw_icons.dart';
import 'package:hopetsit/widgets/photo_viewer_screen.dart';

/// Rouge propriétaire : l'animal appartient au propriétaire, sa fiche en
/// porte la couleur (vignette sans photo, puces d'identité).
const Color kPetOwnerRed655 = Color(0xFFC92A12);
const Color _amber655 = Color(0xFFB45309);
const Color _green655 = Color(0xFF15803D);

bool _okUrl(String u) => u.startsWith('https://') || u.startsWith('http://');

/// Photos de l'animal, avatar d'abord, sans doublon ni adresse invalide. Pure.
List<String> petPhotos655(PostPet p) {
  final out = <String>[];
  void add(String u) {
    final t = u.trim();
    if (_okUrl(t) && !out.contains(t)) out.add(t);
  }

  add(p.avatar);
  for (final ph in p.photos) {
    add(ph.url);
  }
  return out;
}

/// Espèce reconnue (dog / cat / bird / rabbit) ou '' . Pure.
String petSpecies655(String? category) {
  switch (petSpeciesPawIcon(category)) {
    case PawIcon.dog:
      return 'dog';
    case PawIcon.cat:
      return 'cat';
    case PawIcon.bird:
      return 'bird';
    case PawIcon.rabbit:
      return 'rabbit';
    default:
      return '';
  }
}

String petSpeciesLabel655(String? category) {
  final s = petSpecies655(category);
  return (s.isEmpty ? 'lot10_sp_other' : 'lot10_sp_$s').tr;
}

/// « 3 ans », « 1 an », « moins d'1 an » ; '' si inconnu. Pure (hors langue).
String petAge655(int? age) {
  if (age == null || age < 0) return '';
  if (age == 0) return 'lot10_age_0'.tr;
  if (age == 1) return 'lot10_age_1'.tr;
  return 'lot10_age_y'.tr.replaceAll('{n}', '$age');
}

/// Ligne d'en-tête d'une demande : 1 animal → « Rex · Golden retriever ·
/// 3 ans » (race, sinon espèce) ; 2 → « Rex et Mia » ; 3 → « Rex, Mia et
/// Lou » ; 4+ → « Rex, Mia et 2 autres » (mêmes mots que le site). '' sans animal nommé.
String petLine655(List<PostPet> pets) {
  final named = pets.where((p) => p.petName.trim().isNotEmpty).toList();
  if (named.isEmpty) return '';
  if (named.length == 1) {
    final p = named.first;
    return <String>[
      p.petName.trim(),
      p.breed.trim().isNotEmpty ? p.breed.trim() : petSpeciesLabel655(p.category),
      petAge655(p.age),
    ].where((s) => s.isNotEmpty).join(' · ');
  }
  final a = named[0].petName.trim();
  final b = named[1].petName.trim();
  if (named.length == 2) {
    return 'lot10_two'.tr.replaceAll('{a}', a).replaceAll('{b}', b);
  }
  if (named.length == 3) {
    return 'lot10_three'.tr
        .replaceAll('{a}', a)
        .replaceAll('{b}', b)
        .replaceAll('{c}', named[2].petName.trim());
  }
  return 'lot10_more'.tr
      .replaceAll('{a}', a)
      .replaceAll('{b}', b)
      .replaceAll('{n}', '${named.length - 2}');
}

/// Illustration de l'espèce (famille d'icônes maison) sur un dégradé de la
/// couleur donnée — jamais une patte générique ni un rond gris.
class PetSpeciesArt655 extends StatelessWidget {
  const PetSpeciesArt655({
    super.key,
    required this.category,
    required this.size,
    this.color = kPetOwnerRed655,
    this.radius,
  });

  final String category;
  final double size;
  final Color color;
  final double? radius;

  @override
  Widget build(BuildContext context) {
    final PawIcon icon = petSpecies655(category).isEmpty ? PawIcon.heart : petSpeciesPawIcon(category);
    final Color light = Color.lerp(color, Colors.white, 0.55)!;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(radius ?? size * 0.3),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: <Color>[light, color],
        ),
      ),
      alignment: Alignment.center,
      child: PawIconWidget(
        icon,
        size: size * 0.56,
        color: Colors.white,
        fill: Colors.white.withValues(alpha: 0.28),
        semanticLabel: petSpeciesLabel655(category),
      ),
    );
  }
}

/// Vignette d'un animal (photo, sinon illustration de l'espèce).
class PetThumb655 extends StatelessWidget {
  const PetThumb655({
    super.key,
    required this.pet,
    this.size = 52,
    this.color = kPetOwnerRed655,
    this.border = true,
  });

  final PostPet pet;
  final double size;
  final Color color;
  final bool border;

  @override
  Widget build(BuildContext context) {
    final List<String> photos = petPhotos655(pet);
    final double r = size * 0.3;
    final Widget art = PetSpeciesArt655(category: pet.category, size: size, color: color, radius: r);
    final Widget inner = photos.isEmpty
        ? art
        : ClipRRect(
            borderRadius: BorderRadius.circular(r),
            child: CachedNetworkImage(
              imageUrl: photos.first,
              width: size,
              height: size,
              fit: BoxFit.cover,
              placeholder: (_, __) => art,
              errorWidget: (_, __, ___) => art,
            ),
          );
    return Container(
      key: ValueKey<String>('pet655_thumb_${pet.id}'),
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(r),
        border: border ? Border.all(color: Colors.white, width: 2) : null,
        boxShadow: <BoxShadow>[
          BoxShadow(color: color.withValues(alpha: 0.22), blurRadius: 10, offset: const Offset(0, 4)),
        ],
      ),
      child: inner,
    );
  }
}

/// Plusieurs animaux : vignettes empilées (3 au plus, puis « +N »).
class PetThumbStack655 extends StatelessWidget {
  const PetThumbStack655({super.key, required this.pets, this.size = 52, this.color = kPetOwnerRed655});

  final List<PostPet> pets;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    if (pets.isEmpty) return const SizedBox.shrink();
    if (pets.length == 1) return PetThumb655(pet: pets.first, size: size, color: color);
    final shown = pets.take(3).toList();
    final double s = size * 0.78;
    final double step = s * 0.55;
    final int extra = pets.length - shown.length;
    final double w = s + step * (shown.length - 1) + (extra > 0 ? step : 0);
    return SizedBox(
      key: const ValueKey<String>('pet655_stack'),
      width: w,
      height: size,
      child: Stack(
        clipBehavior: Clip.none,
        children: <Widget>[
          for (var i = shown.length - 1; i >= 0; i--)
            Positioned(left: step * i, top: (size - s) / 2, child: PetThumb655(pet: shown[i], size: s, color: color)),
          if (extra > 0)
            Positioned(
              left: step * shown.length,
              top: (size - s) / 2,
              child: Container(
                width: s,
                height: s,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(s * 0.3),
                  border: Border.all(color: color.withValues(alpha: 0.35), width: 1.4),
                ),
                child: Text('+$extra',
                    style: GoogleFonts.poppins(fontSize: s * 0.3, fontWeight: FontWeight.w800, color: color)),
              ),
            ),
        ],
      ),
    );
  }
}

/// « Lieu de rendez-vous communiqué après la réservation » (BOB 06/12) :
/// une ligne claire aux couleurs du rôle, jamais un champ vide ni « — ».
class MeetingAfterBooking655 extends StatelessWidget {
  const MeetingAfterBooking655({super.key, required this.accent});
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey<String>('mp655_after_booking'),
      padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 10.h),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(14.r),
        border: Border.all(color: accent.withValues(alpha: 0.30)),
      ),
      child: Row(
        children: <Widget>[
          PawIconWidget(PawIcon.lock, size: 18.sp, color: accent),
          SizedBox(width: 10.w),
          Expanded(
            child: InterText(
              text: 'mp655_after_booking'.tr,
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: AppColors.accentOn(context, accent),
              maxLines: 3,
            ),
          ),
        ],
      ),
    );
  }
}

/// Une puce de la fiche (identité, santé, entente).
class _Chip655 extends StatelessWidget {
  const _Chip655(this.label, this.color, {this.icon, this.strong = false});
  final String label;
  final Color color;
  final IconData? icon;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    final Color ink = AppColors.accentOn(context, color);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: 10.w, vertical: 6.h),
      decoration: BoxDecoration(
        color: color.withValues(alpha: strong ? 0.16 : 0.09),
        borderRadius: BorderRadius.circular(12.r),
        border: Border.all(color: color.withValues(alpha: strong ? 0.55 : 0.28)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          if (icon != null) ...<Widget>[
            Icon(icon, size: 14.sp, color: ink),
            SizedBox(width: 5.w),
          ],
          Flexible(
            child: InterText(text: label, fontSize: 12, fontWeight: FontWeight.w700, color: ink, maxLines: 2),
          ),
        ],
      ),
    );
  }
}

/// Traduction d'une valeur enregistrée (« indoor », « playful »…) : la clé
/// de l'app si elle existe, sinon le texte tel quel (jamais la clé brute).
String trOr655(String key, String raw) {
  final t = key.tr;
  return t == key ? raw : t;
}

/// Puces d'entente / santé (seulement ce qui est rempli). MÊMES MOTS que le
/// site (LEO, pet0612.ts) : « Vaccins · À jour », « Stérilisé », « Puce
/// électronique », « Avec les chiens · Compatible ». « Non renseigné » ne
/// s'affiche jamais : `sterilized=false` d'un ancien serveur ne dit rien.
List<({String label, Color color, IconData icon, bool strong})> petCareChips655(PostPet p) {
  final out = <({String label, Color color, IconData icon, bool strong})>[];
  final vax = 'pet_vaccination_status'.tr;
  switch (p.vaccinationStatus) {
    case 'up_to_date':
      out.add((label: '$vax · ${'pet_vax_up_to_date'.tr}', color: _green655, icon: Icons.verified_user_rounded, strong: false));
    case 'partial':
      out.add((label: '$vax · ${'pet_vax_partial'.tr}', color: _amber655, icon: Icons.verified_user_rounded, strong: true));
    case 'late':
      out.add((label: '$vax · ${'pet_vax_late'.tr}', color: _amber655, icon: Icons.verified_user_rounded, strong: true));
  }
  if (p.sterilized) out.add((label: 'pet_sterilized'.tr, color: _green655, icon: Icons.check_rounded, strong: false));
  if (p.microchipped) out.add((label: 'pet_microchipped'.tr, color: _green655, icon: Icons.check_rounded, strong: false));
  void compat(String v, String who, IconData icon) {
    final w = who.tr;
    if (v == 'compatible') out.add((label: '$w · ${'pet_compat_yes'.tr}', color: _green655, icon: icon, strong: false));
    if (v == 'supervised') out.add((label: '$w · ${'pet_compat_supervised'.tr}', color: _amber655, icon: icon, strong: false));
    if (v == 'no') out.add((label: '$w · ${'pet_compat_no'.tr}', color: _amber655, icon: icon, strong: true));
  }

  final c = p.compatibilities;
  compat(c.withDogs, 'pet_compat_dogs', Icons.pets_rounded);
  compat(c.withCats, 'pet_compat_cats', Icons.pets_rounded);
  compat(c.withChildren, 'pet_compat_children', Icons.child_care_rounded);
  return out;
}

/// « À savoir » — ce qui est DÉCISIF pour un gardien : (titre, texte).
/// Mêmes titres que le site. Pure (hors langue).
List<(String, String)> petNeeds655(PostPet p) => <(String, String)>[
      if (p.currentTreatments.isNotEmpty) ('pet_current_treatments'.tr, p.currentTreatments),
      if (p.medicationAllergies.isNotEmpty) ('lot10_allergies'.tr, p.medicationAllergies),
      if (p.foodRestrictions.isNotEmpty) ('pet_food_restrictions'.tr, p.foodRestrictions),
      if (p.particularities.isNotEmpty) ('lot10_special'.tr, p.particularities.join(', ')),
    ];

/// Habitudes : (titre, valeur) déjà traduites ; les tags à part. Pure.
List<(String, String)> petHabits655(PostPet p) {
  String leash(String v) => switch (v) {
        'off_leash' => 'pet_leash_off'.tr,
        'on_leash' => 'pet_leash_on'.tr,
        'reliable_recall' => 'pet_leash_recall'.tr,
        _ => v,
      };
  return <(String, String)>[
    if (p.habitsEnergy.isNotEmpty) ('pet_energy_level'.tr, trOr655('pet_energy_${p.habitsEnergy}', p.habitsEnergy)),
    if (p.habitsSleep.isNotEmpty) ('pet_sleep'.tr, trOr655('pet_sleep_${p.habitsSleep}', p.habitsSleep)),
    if (p.habitsHousetrained.isNotEmpty)
      ('pet_housetrained'.tr, trOr655('pet_housetrained_${p.habitsHousetrained}', p.habitsHousetrained)),
    if (p.habitsLeash.isNotEmpty) ('pet_leash'.tr, leash(p.habitsLeash)),
    if (p.habitsFears.isNotEmpty) ('pet_fears'.tr, p.habitsFears),
    if (p.habitsLikes.isNotEmpty) ('pet_likes'.tr, p.habitsLikes),
    if (p.habitsDislikes.isNotEmpty) ('pet_dislikes'.tr, p.habitsDislikes),
    if (p.habitsFood.isNotEmpty) ('lot10_food'.tr, p.habitsFood),
    if (p.habitsAlone.isNotEmpty) ('lot10_alone'.tr, p.habitsAlone),
  ];
}

/// Fiche complète d'UN animal, en tête de la demande.
class PetSheet655 extends StatefulWidget {
  const PetSheet655({
    super.key,
    required this.pet,
    this.accent = kPetOwnerRed655,
    this.onAddPhoto,
  });

  final PostPet pet;

  /// Couleur du rôle de celui qui lit (bleu gardien, vert promeneur, rouge
  /// propriétaire) : titres et liserés.
  final Color accent;

  /// Propriétaire sur SA demande : photo absente → « Ajoute une photo de
  /// Rex : les gardiens répondent plus volontiers » (ouvre la fiche animal).
  final VoidCallback? onAddPhoto;

  @override
  State<PetSheet655> createState() => _PetSheet655State();
}

class _PetSheet655State extends State<PetSheet655> {
  int _page = 0;

  @override
  Widget build(BuildContext context) {
    final p = widget.pet;
    final accent = widget.accent;
    final photos = petPhotos655(p);
    final name = p.petName.trim();
    final String speciesLine = <String>[
      petSpeciesLabel655(p.category),
      if (p.breed.trim().isNotEmpty) p.breed.trim(),
    ].join(' · ');
    final String w = p.weight.trim();
    final idChips = <String>[
      petAge655(p.age),
      if (p.sex == 'male') 'lot10_male'.tr,
      if (p.sex == 'female') 'lot10_female'.tr,
      if (w.isNotEmpty && w != '0')
        '${'pet_weight'.tr} ${double.tryParse(w.replaceAll(',', '.')) != null ? Units657.text('lot10_kg'.tr.replaceAll('{w}', Units657.imperial ? w.replaceAll(',', '.') : w)) : w}',
      if (p.height.trim().isNotEmpty && p.height.trim() != '0') '${'pet_height'.tr} ${p.height.trim()}',
    ].where((s) => s.isNotEmpty).toList();
    final care = petCareChips655(p);
    final needs = petNeeds655(p);
    final habits = petHabits655(p);
    final tags = p.habitsTags;
    final about = <String>[
      if (p.bio.trim().isNotEmpty) p.bio.trim(),
      if (p.behavior.isNotEmpty) p.behavior,
    ];
    final traits = p.characterTraits;
    final bool dark = Theme.of(context).brightness == Brightness.dark;

    Widget hero() {
      final double h = 230.h;
      if (photos.isEmpty) {
        return SizedBox(
          height: 150.h,
          child: Stack(
            children: <Widget>[
              Positioned.fill(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: <Color>[Color.lerp(accent, Colors.white, 0.82)!, Color.lerp(accent, Colors.white, 0.62)!],
                    ),
                  ),
                ),
              ),
              Center(child: PetSpeciesArt655(category: p.category, size: 96.w, color: accent)),
              if (widget.onAddPhoto != null)
                Positioned(
                  left: 12.w,
                  right: 12.w,
                  bottom: 10.h,
                  child: Material(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14.r),
                    child: InkWell(
                      key: ValueKey<String>('pet655_add_photo_${p.id}'),
                      borderRadius: BorderRadius.circular(14.r),
                      onTap: widget.onAddPhoto,
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: 12.w, vertical: 9.h),
                        child: Row(
                          children: <Widget>[
                            PawIconWidget(PawIcon.camera, size: 18.sp, color: accent),
                            SizedBox(width: 8.w),
                            Expanded(
                              child: InterText(
                                text: 'lot10_add_photo'.tr.replaceAll('{name}', name),
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: accent,
                                maxLines: 2,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );
      }
      return SizedBox(
        height: h,
        child: Stack(
          children: <Widget>[
            PageView.builder(
              key: ValueKey<String>('pet655_gallery_${p.id}'),
              itemCount: photos.length,
              onPageChanged: (i) => setState(() => _page = i),
              itemBuilder: (_, i) => GestureDetector(
                key: ValueKey<String>('pet655_photo_${p.id}_$i'),
                onTap: () => openPhotoViewer(photos, initialIndex: i),
                child: CachedNetworkImage(
                  imageUrl: photos[i],
                  fit: BoxFit.cover,
                  width: double.infinity,
                  height: h,
                  placeholder: (_, __) => ColoredBox(color: Color.lerp(accent, Colors.white, 0.85)!),
                  errorWidget: (_, __, ___) => Center(
                    child: PetSpeciesArt655(category: p.category, size: 96.w),
                  ),
                ),
              ),
            ),
            if (photos.length > 1)
              Positioned(
                right: 10.w,
                top: 10.h,
                child: Container(
                  padding: EdgeInsets.symmetric(horizontal: 9.w, vertical: 4.h),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.45),
                    borderRadius: BorderRadius.circular(20.r),
                  ),
                  child: InterText(
                    text: 'lot10_photo_n'.tr.replaceAll('{i}', '${_page + 1}').replaceAll('{n}', '${photos.length}'),
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                  ),
                ),
              ),
            if (photos.length > 1)
              Positioned(
                left: 0,
                right: 0,
                bottom: 10.h,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: <Widget>[
                    for (var i = 0; i < photos.length && i < 8; i++)
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: EdgeInsets.symmetric(horizontal: 3.w),
                        width: i == _page ? 16.w : 6.w,
                        height: 6.w,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: i == _page ? 1 : 0.6),
                          borderRadius: BorderRadius.circular(6),
                        ),
                      ),
                  ],
                ),
              ),
          ],
        ),
      );
    }

    Widget section(String title) => Padding(
          padding: EdgeInsets.only(top: 14.h, bottom: 8.h),
          child: InterText(
            text: title,
            fontSize: 13,
            fontWeight: FontWeight.w800,
            color: AppColors.accentOn(context, accent),
          ),
        );

    return Container(
      key: ValueKey<String>('pet655_sheet_${p.id}'),
      width: double.infinity,
      margin: EdgeInsets.only(bottom: 14.h),
      decoration: BoxDecoration(
        color: AppColors.card(context),
        borderRadius: BorderRadius.circular(24.r),
        border: Border.all(color: accent.withValues(alpha: dark ? 0.35 : 0.14)),
        boxShadow: <BoxShadow>[
          BoxShadow(color: accent.withValues(alpha: 0.10), blurRadius: 22, offset: const Offset(0, 10)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          hero(),
          Padding(
            padding: EdgeInsets.fromLTRB(16.w, 14.h, 16.w, 16.h),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                InterText(
                  text: 'lot10_sheet_title'.tr.replaceAll('{name}', name).toUpperCase(),
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: AppColors.accentOn(context, accent),
                  letterSpacing: 0.4,
                ),
                SizedBox(height: 2.h),
                Text(
                  name,
                  key: ValueKey<String>('pet655_name_${p.id}'),
                  maxLines: 1,
                  overflow: TextOverflow.fade,
                  softWrap: false,
                  style: GoogleFonts.poppins(
                    fontSize: 24.sp,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimary(context),
                    height: 1.15,
                  ),
                ),
                InterText(
                  key: ValueKey<String>('pet655_species_${p.id}'),
                  text: speciesLine,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: AppColors.accentOn(context, accent),
                  maxLines: 2,
                ),
                if (idChips.isNotEmpty) ...<Widget>[
                  SizedBox(height: 8.h),
                  Wrap(
                    spacing: 6.w,
                    runSpacing: 6.h,
                    children: <Widget>[for (final s in idChips) _Chip655(s, accent)],
                  ),
                ],
                if (needs.isNotEmpty)
                  Container(
                    key: const ValueKey<String>('pet655_need'),
                    width: double.infinity,
                    margin: EdgeInsets.only(top: 12.h, bottom: 4.h),
                    padding: EdgeInsets.all(12.w),
                    decoration: BoxDecoration(
                      color: _amber655.withValues(alpha: dark ? 0.16 : 0.12),
                      borderRadius: BorderRadius.circular(16.r),
                      border: Border.all(color: _amber655.withValues(alpha: 0.60), width: 1.4),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: <Widget>[
                        Row(
                          children: <Widget>[
                            Icon(Icons.warning_amber_rounded, size: 18.sp, color: AppColors.accentOn(context, _amber655)),
                            SizedBox(width: 6.w),
                            Flexible(
                              child: InterText(
                                text: 'lot10_for_sitter'.tr.toUpperCase(),
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: AppColors.accentOn(context, _amber655),
                                letterSpacing: 0.4,
                              ),
                            ),
                          ],
                        ),
                        SizedBox(height: 6.h),
                        for (final n in needs)
                          Padding(
                            padding: EdgeInsets.only(bottom: 4.h),
                            child: RichText(
                              text: TextSpan(
                                style: GoogleFonts.inter(fontSize: 13.5.sp, height: 1.35, color: AppColors.textPrimary(context)),
                                children: <TextSpan>[
                                  TextSpan(text: labelColon655(n.$1, Get.locale?.languageCode), style: const TextStyle(fontWeight: FontWeight.w800)),
                                  TextSpan(text: masked655(n.$2)),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                if (care.isNotEmpty) SizedBox(height: 10.h),
                if (care.isNotEmpty)
                  Wrap(
                    spacing: 6.w,
                    runSpacing: 6.h,
                    children: <Widget>[
                      for (final c in care) _Chip655(c.label, c.color, icon: c.icon, strong: c.strong),
                    ],
                  ),
                if (habits.isNotEmpty || tags.isNotEmpty) ...<Widget>[
                  section('lot10_habits'.tr),
                  if (tags.isNotEmpty)
                    Padding(
                      padding: EdgeInsets.only(bottom: 8.h),
                      child: Wrap(
                        spacing: 6.w,
                        runSpacing: 6.h,
                        children: <Widget>[for (final t in tags) _Chip655(trOr655('pet_habit_$t', t), accent)],
                      ),
                    ),
                  for (final h in habits)
                    Padding(
                      padding: EdgeInsets.only(bottom: 4.h),
                      child: RichText(
                        text: TextSpan(
                          style: GoogleFonts.inter(fontSize: 13.sp, color: AppColors.textPrimary(context)),
                          children: <TextSpan>[
                            TextSpan(text: '${h.$1} · ', style: const TextStyle(fontWeight: FontWeight.w800)),
                            TextSpan(text: masked655(h.$2)),
                          ],
                        ),
                      ),
                    ),
                ],
                if (about.isNotEmpty || traits.isNotEmpty) section('lot10_about'.tr),
                if (traits.isNotEmpty)
                  Padding(
                    padding: EdgeInsets.only(bottom: 8.h),
                    child: Wrap(
                      spacing: 6.w,
                      runSpacing: 6.h,
                      children: <Widget>[for (final t in traits) _Chip655(trOr655('pet_trait_$t', t), accent)],
                    ),
                  ),
                for (final a in about)
                  Padding(
                    padding: EdgeInsets.only(bottom: 6.h),
                    child: InterText(text: a, fontSize: 13.5, color: AppColors.textPrimary(context), maxLines: 12, height: 1.4),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Un bloc par animal, dans l'ordre de la demande.
class PetSheets655 extends StatelessWidget {
  const PetSheets655({super.key, required this.pets, this.accent = kPetOwnerRed655, this.onAddPhoto});

  final List<PostPet> pets;
  final Color accent;
  final void Function(PostPet pet)? onAddPhoto;

  @override
  Widget build(BuildContext context) {
    if (pets.isEmpty) return const SizedBox.shrink();
    return Column(
      key: const ValueKey<String>('pet655_sheets'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        for (final p in pets)
          PetSheet655(
            pet: p,
            accent: accent,
            onAddPhoto: (onAddPhoto != null && petPhotos655(p).isEmpty) ? () => onAddPhoto!(p) : null,
          ),
      ],
    );
  }
}

/// Lot 10 — animaux d'une RÉSERVATION vus comme ceux d'une demande (vignette
/// + nom). Pure.
List<PostPet> bookingPets655(List<BookingPet> pets) => <PostPet>[
      for (final b in pets)
        PostPet(
          id: b.id,
          petName: b.petName,
          avatar: b.avatar.url,
          photos: const <PostImage>[],
          category: b.category,
          breed: b.breed,
        ),
    ];

/// Lot 10 — en tête d'une carte de réservation et de l'accord : vignette(s)
/// de l'animal + « Rex · Corgi » (ou « Rex et Mia »). Rien sans animal nommé.
class BookingPetHeader655 extends StatelessWidget {
  const BookingPetHeader655({super.key, required this.pets, this.size, this.color = kPetOwnerRed655});
  final List<BookingPet> pets;
  final double? size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final list = bookingPets655(pets);
    final line = petLine655(list);
    if (line.isEmpty) return const SizedBox.shrink();
    return Padding(
      key: const ValueKey<String>('booking655_pet_header'),
      padding: EdgeInsets.only(bottom: 12.h),
      child: Row(
        children: <Widget>[
          PetThumbStack655(pets: list, size: size ?? 46.w, color: color),
          SizedBox(width: 10.w),
          Expanded(
            child: PoppinsText(
              text: line,
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.textPrimary(context),
            ),
          ),
        ],
      ),
    );
  }
}
