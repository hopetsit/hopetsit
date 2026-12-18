// v569 — « Modifier mon annonce » remis au format du lot « listes » :
// formulaire en BLOCS (Service · Dates · Description), champ commun de l'app
// (`CustomTextField`), bouton « Enregistrer » collé en bas au-dessus de la
// barre système (`appBottomInset`).
//
// ⚠️ DESIGN UNIQUEMENT : mêmes champs envoyés (`body`, `startDate`,
// `endDate`, `houseSittingVenue`), même `PostRepository.updatePost`, même
// rafraîchissement de `PostsController`, mêmes messages, même `pop(true)`.
import 'package:flutter/material.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/server_error_message.dart';
import 'package:hopetsit/utils/pay_state667.dart';
import 'package:hopetsit/utils/dates_notice667.dart';
import 'package:hopetsit/widgets/one_line657.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/controllers/posts_controller.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/models/post_model.dart';
import 'package:hopetsit/repositories/post_repository.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/views/pet_sitter/widgets/post_card_kit.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show pop667, inter667;
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/custom_text_field.dart';
import 'package:intl/intl.dart';

/// Edit post screen for the post owner.
///
/// Lets the owner tweak the body, the start/end date and the house‑sitting
/// venue ("at my house" / "at your house"). Photos are kept as‑is to avoid
/// re‑uploading the entire post.
class EditPostScreen extends StatefulWidget {
  const EditPostScreen({super.key, required this.post});

  final PostModel post;

  @override
  State<EditPostScreen> createState() => _EditPostScreenState();
}

class _EditPostScreenState extends State<EditPostScreen> {
  late final TextEditingController _bodyCtrl;
  DateTime? _startDate;
  DateTime? _endDate;
  String? _houseSittingVenue; // 'owners_home' | 'sitters_home' | null
  bool _isSaving = false;

  @override
  void initState() {
    super.initState();
    _bodyCtrl = TextEditingController(text: widget.post.body);
    _startDate = widget.post.startDate;
    _endDate = widget.post.endDate;
    // Not all PostModels expose this; default to null if unsupported.
    _houseSittingVenue = _readHouseVenueSafe(widget.post);
  }

  static String? _readHouseVenueSafe(PostModel post) {
    try {
      // If the field exists on the model it will be returned, otherwise null.
      final dynamic p = post;
      final v = p.houseSittingVenue;
      if (v is String && v.isNotEmpty) return v;
    } catch (_) {/* 655 : champ absent du modèle : valeur par défaut (voulu) */}
    return null;
  }

  @override
  void dispose() {
    _bodyCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickStartDate() async {
    final picked = await showDatePicker(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      initialDate: _startDate ?? DateTime.now(),
      firstDate: DateTime.now().subtract(const Duration(days: 30)),
      lastDate: DateTime.now().add(const Duration(days: 730)),
    );
    if (picked != null) setState(() => _startDate = picked);
  }

  Future<void> _pickEndDate() async {
    final picked = await showDatePicker(
      context: context,
      barrierColor: D667.veilOf(context), // 667 — voile brun
      initialDate: _endDate ?? _startDate ?? DateTime.now(),
      firstDate: _startDate ?? DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 730)),
    );
    if (picked != null) setState(() => _endDate = picked);
  }

  Future<void> _save() async {
    if (_bodyCtrl.text.trim().isEmpty) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'edit_post_body_required'.tr,
      );
      return;
    }
    setState(() => _isSaving = true);
    try {
      final repo = PostRepository(Get.find<ApiClient>());
      final Map<String, dynamic> res667 = await repo.updatePost(
        widget.post.id,
        body: _bodyCtrl.text.trim(),
        startDate: _startDate,
        endDate: _endDate,
        dayOnly: false, // 650f — comme le formulaire complet
        houseSittingVenue: _houseSittingVenue,
      );
      if (Get.isRegistered<PostsController>()) {
        await Get.find<PostsController>().refreshPosts();
      }
      await acknowledgeDates667(res667); // 667 — lu avant de continuer
      CustomSnackbar.showSuccess(
        title: 'common_success'.tr,
        message: <String>['edit_post_saved'.tr, datesNotice667(res667)].where((String x) => x.isNotEmpty).join(' '),
      );
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: postLockedText667(e).isNotEmpty
            ? postLockedText667(e)
            : (payRefusalOf667(e) == PayRefusal667.other ? 'edit_post_failed'.tr : errorKeyFor(e).tr),
      );
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  /// v569 — la date s'affichait en `j/m/aaaa` brut (table maison). Elle suit
  /// désormais la langue de l'app.
  String _dateLabel(DateTime? d, String placeholderKey) {
    if (d == null) return placeholderKey.tr;
    return DateFormat.yMMMd(Get.locale?.toLanguageTag()).format(d);
  }

  // 667 (lot A) — tuile de date du nouveau design : carte crème, filet de la
  // couleur du profil, icône et libellé sur teinte ; même `onTap`.
  Widget _dateTile({
    required String label,
    required DateTime? value,
    required String placeholderKey,
    required VoidCallback onTap,
  }) {
    final bool empty = value == null;
    final Color a = _accent;
    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: D667.card(context),
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Container(
            constraints: const BoxConstraints(minHeight: 60),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: D667.line(context, a)),
            ),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: D667.tint(context, a), borderRadius: BorderRadius.circular(11)),
                  child: Icon(Icons.calendar_month_rounded, size: 18, color: D667.onTint(context, a)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      OneLine657(
                        child: Text(label,
                            maxLines: 1, style: inter667(size: 12, weight: FontWeight.w600, color: D667.soft(context))),
                      ),
                      const SizedBox(height: 2),
                      OneLine657(
                        child: Text(_dateLabel(value, placeholderKey),
                            maxLines: 1,
                            style: inter667(
                                size: 14.5,
                                weight: FontWeight.w700,
                                color: empty ? D667.soft(context) : D667.ink(context))),
                      ),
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

  Color get _accent => AppColors.primaryColor;

  /// Option de lieu en tuile sélectionnable (les `RadioListTile` empilés
  /// débordaient en allemand et en polonais). 667 : tuile du nouveau design.
  Widget _venueOption(String value, String labelKey, IconData icon) {
    final bool selected = _houseSittingVenue == value;
    final Color a = _accent;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? D667.tint(context, a) : D667.card(context),
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          onTap: () => setState(() => _houseSittingVenue = value),
          borderRadius: BorderRadius.circular(18),
          child: Container(
            constraints: BoxConstraints(minHeight: PostCardKit.tapTarget.w),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: selected ? D667.accent(context, a) : D667.line(context, a), width: selected ? 1.6 : 1),
            ),
            child: Row(
              children: [
                Icon(selected ? Icons.check_circle_rounded : icon, size: 20, color: D667.onTint(context, a)),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(labelKey.tr,
                      maxLines: 3,
                      style: inter667(
                          size: 14.5,
                          weight: selected ? FontWeight.w700 : FontWeight.w500,
                          color: selected ? D667.onTint(context, a) : D667.ink(context))),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _section(String title, IconData icon, Widget child) => Padding(
        padding: const EdgeInsets.only(bottom: 18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(4, 0, 4, 10),
              child: Row(
                children: [
                  Icon(icon, size: 20, color: D667.onTint(context, _accent)),
                  const SizedBox(width: 8),
                  Expanded(child: Text(title, style: pop667(size: 17, color: D667.ink(context)))),
                ],
              ),
            ),
            child,
          ],
        ),
      );

  @override
  Widget build(BuildContext context) {
    // 667 (lot A) — page du nouveau design : barre centrée, fond crème à
    // pattes, sections titrées, « Enregistrer » sous le contenu (jamais
    // posé dessus). Mêmes champs, même `_save`.
    return EntryPage667(
      accent: _accent,
      title: 'edit_post_title'.tr,
      onBack: () => Navigator.of(context).maybePop(),
      bottom: Primary661(
        label: 'edit_post_save_button'.tr,
        icon: Icons.check_rounded,
        accent: _accent,
        loading: _isSaving,
        onTap: _isSaving ? null : _save,
      ),
      children: [
        _section(
          'lists569_section_service'.tr,
          Icons.home_work_rounded,
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 0, 4, 10),
                child: Text('house_sitting_venue_title'.tr,
                    style: inter667(size: 13.5, weight: FontWeight.w500, color: D667.soft(context))),
              ),
              _venueOption('owners_home', 'house_sitting_venue_owner_home', Icons.house_rounded),
              const SizedBox(height: 8),
              _venueOption('sitters_home', 'house_sitting_venue_sitter_home', Icons.cottage_rounded),
            ],
          ),
        ),
        _section(
          'lists569_section_dates'.tr,
          Icons.event_rounded,
          // Les deux dates côte à côte, l'une sous l'autre sur un petit écran
          // ou en texte agrandi (jamais coupées).
          LayoutBuilder(builder: (context, c) {
            final Widget start = _dateTile(
              label: 'edit_post_start_date'.tr,
              value: _startDate,
              placeholderKey: 'edit_post_start_date',
              onTap: _pickStartDate,
            );
            final Widget end = _dateTile(
              label: 'edit_post_end_date'.tr,
              value: _endDate,
              placeholderKey: 'edit_post_end_date',
              onTap: _pickEndDate,
            );
            if (c.maxWidth < 330 || MediaQuery.textScalerOf(context).scale(10) > 11.5) {
              return Column(children: [start, const SizedBox(height: 8), end]);
            }
            return Row(children: [Expanded(child: start), const SizedBox(width: 10), Expanded(child: end)]);
          }),
        ),
        _section(
          'lists569_section_description'.tr,
          Icons.notes_rounded,
          CustomTextField(
            controller: _bodyCtrl,
            labelText: 'edit_post_body_label'.tr,
            hintText: 'edit_post_body_hint'.tr,
            maxLines: 6,
            minLines: 4,
            maxLength: 2000,
            radius: 16,
          ),
        ),
      ],
    );
  }
}
