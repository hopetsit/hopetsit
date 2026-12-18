// 665 (Daniel, 14/12 : « vérifie que le sitter et walker ont l'option négocier
// le prix et que tout marche ») — le gardien / promeneur PROPOSE SON PRIX.
//
//   · en postulant : [ApplyPrice665.put] retient le prix pour CETTE demande ;
//     `SitterRepository.createApplication` le joint à l'envoi (`proposedNet`) ;
//   · après, dans « Mes candidatures » : POST /applications/:id/my-price.
//
// Il dit ce qu'il veut TOUCHER ; l'écran montre ce que le propriétaire paiera.
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:get/get.dart';
import 'package:hopetsit/utils/design667.dart';
import 'package:hopetsit/data/network/api_exception.dart';
import 'package:hopetsit/utils/bottom_inset.dart';
import 'package:hopetsit/utils/currency_helper.dart';
import 'package:hopetsit/widgets/status0912.dart';
import 'package:hopetsit/widgets/ui661.dart';

/// Prix choisi pour une demande, le temps de l'envoi (lu UNE fois).
class ApplyPrice665 {
  ApplyPrice665._();
  static final Map<String, double> _net = <String, double>{};
  static void put(String postId, double? net) {
    if (postId.isEmpty) return;
    if (net == null || net <= 0) {
      _net.remove(postId);
    } else {
      _net[postId] = net;
    }
  }

  static double? peek(String? postId) => _net[postId ?? ''];
  static double? take(String? postId) => _net.remove(postId ?? '');
}

bool _noDecimals665(String c) => const <String>{'KRW', 'JPY'}.contains(c.toUpperCase());

/// Total payé par le propriétaire pour ce net (frais compris). Pure : même
/// calcul que le serveur (arrondi au centime, à l'unité en won et en yen).
double ownerTotal665(double net, double rate, String currency) {
  final double t = net * (1 + rate);
  return _noDecimals665(currency) ? t.roundToDouble() : (t * 100 + 1e-6).round() / 100;
}

/// Bornes du serveur (services/providerPrice665.bounds). Pure.
({double min, double max}) priceBounds665(double? currentNet, String currency) {
  final double unit = switch (currency.toUpperCase()) { 'KRW' => 1000, 'JPY' => 100, _ => 1 };
  final double free = switch (currency.toUpperCase()) { 'KRW' => 7500000, 'JPY' => 800000, _ => 5000 };
  if (currentNet == null || currentNet <= 0) return (min: unit, max: free);
  final double m = currentNet * 5;
  return (min: unit, max: m < unit * 20 ? unit * 20 : m);
}

/// Texte saisi → montant, null si illisible. Pure.
double? parsePrice665(String raw) {
  final s = raw.replaceAll(RegExp(r'[\s  ]'), '').replaceAll(',', '.');
  final v = double.tryParse(s);
  return (v == null || !v.isFinite || v <= 0) ? null : v;
}

/// Refus du serveur → phrase claire.
String myPriceErrorKey665(Object e) {
  final d = e is ApiException ? e.details : null;
  switch (d is Map ? (d['code'] ?? '').toString() : '') {
    case 'PRICE_TOO_LOW':
    case 'PRICE_TOO_HIGH':
    case 'PRICE_INVALID':
      return 'price665_err_range';
    case 'PRICE_AGREED':
      return 'price665_err_agreed';
    case 'PRICE_LIMIT':
      return 'price665_err_limit';
    case 'PRICE_CLOSED':
      return 'price665_err_closed';
    case 'DATES_REQUIRED':
      return 'price665_err_dates';
    default:
      return 'price665_err_retry';
  }
}

/// Feuille « Ton prix ». Rend le net choisi, ou null si fermée.
Future<double?> showMyPriceSheet665(
  BuildContext context, {
  required Color accent,
  required String currency,
  double? currentNet,
  double rate = 0.2,
  double? minNet,
  double? maxNet,
  String ownerFirst = '',
  String? sendLabel,
}) {
  final b = priceBounds665(currentNet, currency);
  return showModalBottomSheet<double>(
    context: context,
    barrierColor: D667.veilOf(context), // 667 — voile brun
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: U661.bg(context),
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
      child: MyPriceSheet665(
        accent: accent,
        currency: currency.isEmpty ? 'EUR' : currency.toUpperCase(),
        currentNet: currentNet,
        rate: rate,
        minNet: minNet ?? b.min,
        maxNet: maxNet ?? b.max,
        ownerFirst: ownerFirst,
        sendLabel: sendLabel,
      ),
    ),
  );
}

class MyPriceSheet665 extends StatefulWidget {
  const MyPriceSheet665({
    super.key,
    required this.accent,
    required this.currency,
    required this.minNet,
    required this.maxNet,
    this.currentNet,
    this.rate = 0.2,
    this.ownerFirst = '',
    this.sendLabel,
  });
  final Color accent;
  final String currency;
  final double? currentNet;
  final double rate;
  final double minNet;
  final double maxNet;
  final String ownerFirst;
  final String? sendLabel;

  @override
  State<MyPriceSheet665> createState() => _MyPriceSheet665State();
}

class _MyPriceSheet665State extends State<MyPriceSheet665> {
  late final TextEditingController _field = TextEditingController(
    text: widget.currentNet == null ? '' : _plain(widget.currentNet!),
  );

  bool get _whole => _noDecimals665(widget.currency);

  String _plain(double v) {
    final String s = (_whole || v == v.roundToDouble()) ? v.toStringAsFixed(0) : v.toStringAsFixed(2);
    return (Get.locale?.languageCode ?? 'fr') == 'en' ? s : s.replaceAll('.', ',');
  }

  double get _step => switch (widget.currency) { 'KRW' => 1000, 'JPY' => 100, _ => 1 };
  double? get _value => parsePrice665(_field.text);
  bool get _inRange => _value != null && _value! >= widget.minNet && _value! <= widget.maxNet;
  bool get _same => _value != null && widget.currentNet != null && (_value! - widget.currentNet!).abs() < 0.011;

  void _bump(double by) {
    final double next = ((_value ?? widget.currentNet ?? 0) + by).clamp(widget.minNet, widget.maxNet).toDouble();
    final String t = _plain(next);
    setState(() => _field.value = TextEditingValue(text: t, selection: TextSelection.collapsed(offset: t.length)));
  }

  @override
  void dispose() {
    _field.dispose();
    super.dispose();
  }

  Widget _round(BuildContext context, {required Key key, required IconData icon, required String label, required VoidCallback onTap}) {
    return Semantics(
      button: true,
      label: label,
      child: Material(
        color: G662.surface(context, accent: widget.accent),
        shape: CircleBorder(side: BorderSide(color: G662.outline(context, accent: widget.accent), width: 1.5)),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          key: key,
          onTap: onTap,
          child: SizedBox(width: 52, height: 52, child: Icon(icon, color: G662.deep(context, accent: widget.accent), size: 26)),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final Color deep = G662.deep(context, accent: widget.accent);
    final String name = widget.ownerFirst.trim();
    final double? v = _value;
    final String total = _inRange ? CurrencyHelper.format(widget.currency, ownerTotal665(v!, widget.rate, widget.currency)) : '';
    final String line = v != null && !_inRange
        ? 'price665_range'
            .tr
            .replaceAll('{min}', CurrencyHelper.formatCompact(widget.currency, widget.minNet))
            .replaceAll('{max}', CurrencyHelper.formatCompact(widget.currency, widget.maxNet))
        : (total.isEmpty
            ? ''
            : (name.isEmpty ? 'price665_owner_pays_anon' : 'price665_owner_pays')
                .tr
                .replaceAll('{name}', name)
                .replaceAll('{total}', total));
    return SingleChildScrollView(
      key: const ValueKey<String>('price665_sheet'),
      padding: EdgeInsets.fromLTRB(20, 12, 20, 12 + appBottomInset(context)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(color: G662.line(context), borderRadius: BorderRadius.circular(4)),
            ),
          ),
          const SizedBox(height: 18),
          Text('price665_title'.tr, style: T661.screenTitle(context).copyWith(fontSize: 21)),
          const SizedBox(height: 4),
          Text('price665_sub'.tr, style: G662.secondary(context)),
          const SizedBox(height: 20),
          Row(
            children: <Widget>[
              _round(context, key: const ValueKey<String>('price665_minus'), icon: Icons.remove_rounded, label: 'price665_less'.tr, onTap: () => _bump(-_step)),
              const SizedBox(width: 12),
              Expanded(
                child: TextField(
                  key: const ValueKey<String>('price665_field'),
                  controller: _field,
                  onChanged: (_) => setState(() {}),
                  textAlign: TextAlign.center,
                  keyboardType: TextInputType.numberWithOptions(decimal: !_whole),
                  inputFormatters: <TextInputFormatter>[
                    FilteringTextInputFormatter.allow(RegExp(_whole ? r'[0-9]' : r'[0-9.,]')),
                    LengthLimitingTextInputFormatter(9),
                  ],
                  cursorColor: widget.accent,
                  style: T661.amount(context, total: true).copyWith(fontSize: 32, letterSpacing: -0.5),
                  decoration: InputDecoration(
                    filled: true,
                    fillColor: G662.surface(context, accent: widget.accent),
                    suffixText: CurrencyHelper.symbol(widget.currency),
                    suffixStyle: T661.amount(context).copyWith(fontSize: 22, color: deep),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: G662.outline(context, accent: widget.accent), width: 1.5)),
                    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: G662.outline(context, accent: widget.accent), width: 1.5)),
                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(18), borderSide: BorderSide(color: widget.accent, width: 2)),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              _round(context, key: const ValueKey<String>('price665_plus'), icon: Icons.add_rounded, label: 'price665_more'.tr, onTap: () => _bump(_step)),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            line.isEmpty ? ' ' : line,
            key: const ValueKey<String>('price665_line'),
            textAlign: TextAlign.center,
            style: T661.bodyStrong(context, color: v != null && !_inRange ? U661.accentDeep(context, const Color(0xFFE63131)) : deep),
          ),
          const SizedBox(height: 18),
          Primary661(
            key: const ValueKey<String>('price665_ok'),
            label: widget.sendLabel ?? 'price665_use'.tr,
            accent: widget.accent,
            height: 54,
            onTap: (_inRange && !_same) ? () => Navigator.of(context).pop(_value) : null,
          ),
          const SizedBox(height: 4),
          Center(
            child: Link661(
              key: const ValueKey<String>('price665_cancel'),
              label: 'apply661_cancel'.tr,
              onTap: () => Navigator.of(context).pop(),
            ),
          ),
        ],
      ),
    );
  }
}
