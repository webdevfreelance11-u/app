import 'package:equatable/equatable.dart';
import 'package:social_media_seo_ios/models/entitlement.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';

/// Response shape shared by POST /v1/auth/session and GET /v1/me.
class MeResponse extends Equatable {
  const MeResponse({
    required this.user,
    required this.entitlement,
    required this.remainingToday,
    required this.dailyLimit,
    required this.isAdmin,
  });

  factory MeResponse.fromJson(Map<String, dynamic> json) => MeResponse(
        user: json['user'] is Map<String, dynamic> ? UserProfile.fromJson(jsonMap(json['user'])) : null,
        entitlement: json['entitlement'] is Map<String, dynamic>
            ? Entitlement.fromJson(jsonMap(json['entitlement']))
            : Entitlement.free,
        remainingToday: jsonInt(json['remainingToday']),
        dailyLimit: jsonInt(json['dailyLimit']),
        isAdmin: jsonBool(json['isAdmin']),
      );

  final UserProfile? user;
  final Entitlement entitlement;
  final int remainingToday;
  final int dailyLimit;
  final bool isAdmin;

  bool get isGuest => user == null;
  bool get isPremium => entitlement.isPremium;

  MeResponse copyWith({
    UserProfile? user,
    bool clearUser = false,
    Entitlement? entitlement,
    int? remainingToday,
    int? dailyLimit,
    bool? isAdmin,
  }) {
    return MeResponse(
      user: clearUser ? null : user ?? this.user,
      entitlement: entitlement ?? this.entitlement,
      remainingToday: remainingToday ?? this.remainingToday,
      dailyLimit: dailyLimit ?? this.dailyLimit,
      isAdmin: isAdmin ?? this.isAdmin,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'user': user?.toJson(),
        'entitlement': entitlement.toJson(),
        'remainingToday': remainingToday,
        'dailyLimit': dailyLimit,
        'isAdmin': isAdmin,
      };

  static const MeResponse guest = MeResponse(
    user: null,
    entitlement: Entitlement.free,
    remainingToday: 0,
    dailyLimit: 0,
    isAdmin: false,
  );

  @override
  List<Object?> get props => <Object?>[user, entitlement, remainingToday, dailyLimit, isAdmin];
}

class UserProfile extends Equatable {
  const UserProfile({
    required this.id,
    required this.email,
    required this.displayName,
    required this.photoURL,
    required this.provider,
  });

  factory UserProfile.fromJson(Map<String, dynamic> json) => UserProfile(
        id: jsonString(json['id']),
        email: jsonString(json['email']),
        displayName: jsonString(json['displayName']),
        photoURL: jsonString(json['photoURL']),
        provider: jsonString(json['provider'], 'password'),
      );

  final String id;
  final String email;
  final String displayName;
  final String photoURL;
  final String provider;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'email': email,
        'displayName': displayName,
        'photoURL': photoURL,
        'provider': provider,
      };

  @override
  List<Object?> get props => <Object?>[id, email, displayName, photoURL, provider];
}
