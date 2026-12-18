import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:hopetsit/data/network/api_client.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/services/deep_link_service.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/utils/logger.dart';
import 'package:hopetsit/views/auth/widgets/entry667.dart';
import 'package:hopetsit/views/chat_shared/chat667_kit.dart' show inter667, pop667;
import 'package:hopetsit/views/profile/widgets/profile_ui_kit.dart';
import 'package:hopetsit/widgets/custom_snackbar_widget.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// 636 — connexion SANS mot de passe pour les propriétaires créés par le site
/// (pub Meta : compte « lead »). Encart sur l'écran de connexion → feuille
/// avec l'e-mail → `POST /auth/owner-link { email, next, lang }` (route LEO du
/// 06/11 : 200 neutre que le compte existe ou non ; `next` = la route
/// mémorisée par le lien reçu sans session, sinon /posts).
const Color _orange = Color(0xFFE53715);

/// Réponse attendue par l'utilisateur selon la réponse du serveur. Pure.
///   null statusCode / 2xx → `ownerlink636_sent` (neutre)
///   400 → `ownerlink636_email_invalid` ; 429 → `ownerlink636_too_many` ;
///   autre → `common_error_message`.
String ownerLinkMessageKey636(int? statusCode) {
  if (statusCode == null || (statusCode >= 200 && statusCode < 300)) {
    return 'ownerlink636_sent';
  }
  if (statusCode == 400) return 'ownerlink636_email_invalid';
  if (statusCode == 429) return 'ownerlink636_too_many';
  return 'common_error_message';
}

/// Forme minimale d'un e-mail (même règle que le serveur). Pure.
bool ownerLinkEmailLooksValid636(String email) =>
    RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email.trim());

/// Encart « Pas de mot de passe ? Reçois ton lien par e-mail » (écran de
/// connexion). [emailOf] lit l'e-mail déjà saisi pour pré-remplir la feuille.
class OwnerLinkCard636 extends StatelessWidget {
  const OwnerLinkCard636({super.key, required this.emailOf, this.muted});
  final String Function() emailOf;
  final Color? muted;

  @override
  Widget build(BuildContext context) => EntryRow667(
        key: const Key('ownerlink636_card'),
        icon: Icons.mark_email_unread_outlined,
        label: 'ownerlink636_title'.tr,
        onTap: () => OwnerLinkSheet636.show(context, email: emailOf()),
      );
}

/// Feuille : e-mail + bouton « Recevoir mon lien ».
class OwnerLinkSheet636 extends StatefulWidget {
  const OwnerLinkSheet636({super.key, this.email = ''});
  final String email;

  static Future<void> show(BuildContext context, {String email = ''}) {
    return showProfileSheet<void>(
      context,
      builder: (_) => OwnerLinkSheet636(email: email),
    );
  }

  @override
  State<OwnerLinkSheet636> createState() => _OwnerLinkSheet636State();
}

class _OwnerLinkSheet636State extends State<OwnerLinkSheet636> {
  late final TextEditingController _email = TextEditingController(
    text: widget.email.trim(),
  );
  bool _sending = false;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final email = _email.text.trim().toLowerCase();
    if (!ownerLinkEmailLooksValid636(email)) {
      CustomSnackbar.showError(
        title: 'common_error'.tr,
        message: 'ownerlink636_email_invalid'.tr,
      );
      return;
    }
    setState(() => _sending = true);
    int? status;
    try {
      if (!Get.isRegistered<ApiClient>()) throw StateError('ApiClient absent');
      await Get.find<ApiClient>().post(
        '/auth/owner-link',
        body: <String, dynamic>{
          'email': email,
          'next': DeepLinkService.pendingRouteForOwnerLink636(),
          'lang': Get.locale?.languageCode ?? 'en',
        },
      );
    } on ApiException catch (e) {
      status = e.statusCode ?? 500;
      AppLogger.logWarning('owner-link refusé (${e.statusCode})');
    } catch (e) {
      status = 500;
      AppLogger.logWarning('owner-link échec : $e');
    }
    if (!mounted) return;
    setState(() => _sending = false);
    final key = ownerLinkMessageKey636(status);
    if (key == 'ownerlink636_sent') {
      Navigator.of(context).maybePop();
      CustomSnackbar.showSuccess(title: 'common_success'.tr, message: key.tr);
    } else {
      CustomSnackbar.showError(title: 'common_error'.tr, message: key.tr);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const ProfileSheetHandle(),
          Text('ownerlink636_title'.tr,
              textAlign: TextAlign.center, style: pop667(size: 18, color: D667.ink(context))),
          const SizedBox(height: 6),
          Text('ownerlink636_body'.tr,
              textAlign: TextAlign.center,
              style: inter667(size: 14, weight: FontWeight.w500, color: D667.soft(context), height: 1.4)),
          const SizedBox(height: 14),
          Container(
            decoration: BoxDecoration(
              color: D667.card(context),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: D667.line(context, _orange)),
            ),
            child: TextField(
              key: const Key('ownerlink636_email'),
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              autocorrect: false,
              textInputAction: TextInputAction.send,
              onSubmitted: (_) => _sending ? null : _send(),
              style: inter667(size: 15.5, weight: FontWeight.w600, color: D667.ink(context)),
              decoration: InputDecoration(
                filled: false,
                hintText: 'ownerlink636_email_hint'.tr,
                hintStyle: inter667(size: 14.5, color: D667.soft(context)),
                prefixIcon: Icon(Icons.alternate_email_rounded, size: 20, color: D667.soft(context)),
                contentPadding: const EdgeInsets.symmetric(vertical: 17),
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Primary661(
            key: const Key('ownerlink636_send'),
            label: 'ownerlink636_send'.tr,
            accent: _orange,
            loading: _sending,
            onTap: _sending ? null : _send,
          ),
        ],
      ),
    );
  }
}
