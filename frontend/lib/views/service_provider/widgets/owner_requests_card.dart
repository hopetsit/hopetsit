// v586 (point 9 de Daniel, 25/09/2026) — carte « Demandes en cours » sur la
// fiche d'un PROPRIÉTAIRE vue par un gardien / promeneur : service, dates,
// animal, budget, ville · distance (jamais l'adresse exacte) et la
// candidature en UN appui (« Postuler », bouton signature à la
// couleur du rôle du SPECTATEUR). Widget PUR : l'écran fournit les demandes,
// les états et le rappel.
import 'package:hopetsit/widgets/ui661.dart';
import 'package:hopetsit/utils/units657.dart';
import 'package:hopetsit/utils/ux651.dart' show dateRange651;
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:hopetsit/models/owner_active_request.dart';
import 'package:hopetsit/services/propose_services_service.dart';
import 'package:hopetsit/utils/app_colors.dart';
import 'package:hopetsit/utils/conclure1011.dart';
import 'package:hopetsit/utils/post_date_label.dart';
import 'package:hopetsit/utils/care677.dart';
import 'package:hopetsit/views/map/widgets/pawmap_buttons.dart';
import 'package:hopetsit/views/map/widgets/pawmap_pins.dart';
import 'package:hopetsit/views/service_provider/widgets/profile_kit670.dart';
import 'package:hopetsit/widgets/app_text.dart';

class OwnerRequestsCard extends StatelessWidget {
  const OwnerRequestsCard({
    super.key,
    required this.requests,
    required this.viewerRole,
    required this.states,
    required this.onPropose,
    this.onProposePrice665,
  });

  /// 665 — « Proposer un autre prix » (null = pas proposé).
  final void Function(OwnerActiveRequest r)? onProposePrice665;

  final List<OwnerActiveRequest> requests;

  /// 'sitter' | 'walker' — couleur du bouton (rôle du SPECTATEUR).
  final String viewerRole;
  final Map<String, OwnerRequestApplyState> states;
  final void Function(OwnerActiveRequest r) onPropose;

  @override
  Widget build(BuildContext context) {
    return ProfileCard670(
      key: const ValueKey<String>('owner_requests_card'),
      role: 'owner', // 676 — même carte que les autres sections de la fiche
      icon: Icons.campaign_rounded,
      title: 'pawmap586b_requests_title'.tr,
      count676: requests.length,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          for (int i = 0; i < requests.length; i++) ...<Widget>[
            if (i > 0)
              Padding(
                padding: EdgeInsets.symmetric(vertical: 12.h),
                child: Divider(height: 1, color: AppColors.divider(context)),
              ),
            _RequestTile(
              request: requests[i],
              viewerRole: viewerRole,
              state: states[requests[i].id] ?? applyStateFromServer(requests[i].myApplication),
              onPropose: () => onPropose(requests[i]),
              onProposePrice665: onProposePrice665 == null ? null : () => onProposePrice665!(requests[i]),
            ),
          ],
        ],
      ),
    );
  }
}

class _RequestTile extends StatelessWidget {
  const _RequestTile({
    required this.request,
    required this.viewerRole,
    required this.state,
    this.onProposePrice665,
    required this.onPropose,
  });

  final OwnerActiveRequest request;
  final String viewerRole;
  final OwnerRequestApplyState state;
  final VoidCallback? onProposePrice665;
  final VoidCallback onPropose;

  String _dates() {
    // 650e (ZOE) — demande « jour seul » (minuit UTC) : le jour écrit par le
    // serveur, sans conversion de fuseau (un jour de moins à Dallas sinon).
    final bare = PostDateLabel.bareDays650(request.startDate, request.endDate,
        timeFrom: request.timeFrom, timeTo: request.timeTo);
    final s = PostDateLabel.dayFor650(request.startDate, bare);
    final e = PostDateLabel.dayFor650(request.endDate, bare);
    // 676 — la règle commune des dates : « 21 → 24 janv. », l'année une fois
    // quand ce n'est pas l'année en cours. Jours déjà choisis ci-dessus :
    // passés tels quels, sans nouvelle conversion de fuseau.
    String? day(DateTime? d) => d == null ? null : DateTime.utc(d.year, d.month, d.day).toIso8601String().substring(0, 10);
    return dateRange651(serviceDay: day(s ?? e), endDay: s == null ? null : day(e), dayOnly: true);
  }

  String get _service {
    if (request.serviceTypes.isEmpty) return 'pawmap586b_request_generic'.tr;
    // 677 — « Garde · chez toi » : aucun autre endroit de la carte ne dit le lieu.
    if (request.serviceTypes.length == 1) {
      return careLabel677(
        serviceType: request.serviceTypes.first,
        location: request.serviceLocation,
        chosen: request.placeChosen667,
        viewerIsOwner: false,
      );
    }
    return careNames677(request.serviceTypes, separator: ' · ');
  }

  String get _place {
    final String city = request.city.trim();
    final int? km = request.distanceKm;
    final String dist = km == null ? '' : Units657.text('pawmap586b_km'.trParams({'km': '$km'}));
    if (city.isEmpty) return dist;
    return dist.isEmpty ? city : '$city · $dist';
  }

  @override
  Widget build(BuildContext context) {
    final Color color = PawMapLegend.roleColor(viewerRole);
    final String dates = _dates();
    final String pets = request.pets.map((p) => p.name.trim()).where((n) => n.isNotEmpty).join(', ');
    final String budget = request.budgetLabel;
    final String place = _place;

    final (String label, IconData icon, bool enabled) = switch (state) {
      OwnerRequestApplyState.sent => ('pawmap586b_sent'.tr, Icons.check_circle_rounded, false),
      OwnerRequestApplyState.already => ('pawmap586b_already'.tr, Icons.check_circle_rounded, false),
      OwnerRequestApplyState.accepted => ('pawmap586b_accepted'.tr, Icons.verified_rounded, false),
      OwnerRequestApplyState.rejected => ('pawmap586b_rejected'.tr, Icons.do_not_disturb_on_rounded, false),
      _ => ('apply661_apply'.tr, Icons.send_rounded, true),
    };

    return Column(
      key: ValueKey<String>('owner_request_${request.id}'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        PoppinsText(
          text: _service,
          fontSize: 15,
          fontWeight: FontWeight.w700,
          color: AppColors.textPrimary(context),
          maxLines: 3,
        ),
        SizedBox(height: 6.h),
        if (dates.isNotEmpty) _line(context, Icons.event_rounded, dates),
        if (pets.isNotEmpty) _line(context, Icons.pets_rounded, pets),
        if (budget.isNotEmpty)
          _line(context, Icons.payments_rounded, 'pawmap586b_budget'.trParams({'amount': budget})),
        // 1011 — horaires souhaités et « sans voiture » (lignes masquées si vides).
        if (request.hoursLabel.isNotEmpty)
          _line(context, Icons.schedule_rounded, request.hoursLabel),
        if (request.ownerNoCar)
          _line(context, Icons.directions_car_rounded, 'c1011_owner_no_car'.tr),
        // 639 — nourriture fournie / à prévoir (ligne masquée si non précisé).
        if (request.foodProvided != null)
          _line(context, Icons.restaurant_rounded, foodLabel639(request.foodProvided)),
        if (place.isNotEmpty) _line(context, Icons.place_rounded, place),
        SizedBox(height: 10.h),
        PawSignatureButton(
          key: ValueKey<String>('owner_request_propose_${request.id}'),
          label: label,
          icon: icon,
          color: color,
          kind: enabled ? PawButtonKind.primary : PawButtonKind.secondary,
          action: PawButtonAction.send,
          loading: state == OwnerRequestApplyState.busy,
          enabled: enabled || state == OwnerRequestApplyState.busy,
          onTap: enabled ? onPropose : null,
        ),
        if (enabled && onProposePrice665 != null && state != OwnerRequestApplyState.busy && request.startDate != null) ...<Widget>[
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: Secondary661(
              key: ValueKey<String>('owner_request_price665_${request.id}'),
              label: 'price665_propose'.tr,
              icon: Icons.edit_rounded,
              accent: color,
              onTap: onProposePrice665,
            ),
          ),
        ],
      ],
    );
  }

  Widget _line(BuildContext context, IconData icon, String text) {
    return Padding(
      padding: EdgeInsets.only(bottom: 4.h),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Icon(icon, size: 16.sp, color: AppColors.accentOn(context, PawMapLegend.roleColor('owner'))),
          SizedBox(width: 8.w),
          Expanded(
            child: InterText(
              text: text,
              fontSize: 13,
              fontWeight: FontWeight.w500,
              color: AppColors.textSecondaryStrong(context),
              maxLines: 3,
            ),
          ),
        ],
      ),
    );
  }
}
