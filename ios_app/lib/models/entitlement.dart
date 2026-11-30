import 'package:equatable/equatable.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';

class Entitlement extends Equatable {
  const Entitlement({
    required this.active,
    required this.plan,
    required this.source,
    this.expiresAt,
    this.productId,
  });

  factory Entitlement.fromJson(Map<String, dynamic> json) => Entitlement(
        active: jsonBool(json['active']),
        plan: jsonString(json['plan'], 'none'),
        source: jsonString(json['source'], 'none'),
        expiresAt: jsonDate(json['expiresAt']),
        productId: json['productId'] == null ? null : jsonString(json['productId']),
      );

  final bool active;
  final String plan;
  final DateTime? expiresAt;
  final String source;
  final String? productId;

  bool get isPremium => active;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'active': active,
        'plan': plan,
        'expiresAt': expiresAt?.toUtc().toIso8601String(),
        'source': source,
        'productId': productId,
      };

  Entitlement copyWith({
    bool? active,
    String? plan,
    DateTime? expiresAt,
    bool clearExpiresAt = false,
    String? source,
    String? productId,
    bool clearProductId = false,
  }) {
    return Entitlement(
      active: active ?? this.active,
      plan: plan ?? this.plan,
      source: source ?? this.source,
      expiresAt: clearExpiresAt ? null : expiresAt ?? this.expiresAt,
      productId: clearProductId ? null : productId ?? this.productId,
    );
  }

  static const Entitlement free = Entitlement(
    active: false,
    plan: 'none',
    source: 'none',
    expiresAt: null,
    productId: null,
  );

  @override
  List<Object?> get props => <Object?>[active, plan, expiresAt, source, productId];
}
