import 'package:equatable/equatable.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/models/announcements.dart';
import 'package:social_media_seo_ios/models/json_helpers.dart';

/// GET /v1/config — safe for guests, no secrets.
class ConfigResponse extends Equatable {
  const ConfigResponse({
    required this.platforms,
    required this.contentTypes,
    required this.niches,
    required this.languages,
    required this.tones,
    required this.lengths,
    required this.limits,
    required this.ads,
    required this.minAppVersion,
    this.announcement,
  });

  factory ConfigResponse.fromJson(Map<String, dynamic> json) => ConfigResponse(
        platforms: _parsePlatforms(json['platforms']),
        contentTypes: jsonStringList(json['contentTypes']),
        niches: jsonStringList(json['niches']),
        languages: jsonStringList(json['languages']),
        tones: jsonStringList(json['tones']),
        lengths: jsonStringList(json['lengths']),
        limits: AppLimits.fromJson(jsonMap(json['limits'])),
        ads: AdsConfig.fromJson(jsonMap(json['ads'])),
        minAppVersion: MinAppVersion.fromJson(jsonMap(json['minAppVersion'])),
        announcement: json['announcement'] is Map<String, dynamic>
            ? Announcement.fromJson(jsonMap(json['announcement']))
            : null,
      );

  final List<PlatformRule> platforms;
  final List<String> contentTypes;
  final List<String> niches;
  final List<String> languages;
  final List<String> tones;
  final List<String> lengths;
  final AppLimits limits;
  final AdsConfig ads;
  final MinAppVersion minAppVersion;
  final Announcement? announcement;

  PlatformRule? platformById(String id) {
    for (final item in platforms) {
      if (item.id == id) return item;
    }
    return null;
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'platforms': platforms.map((e) => e.toJson()).toList(),
        'contentTypes': contentTypes,
        'niches': niches,
        'languages': languages,
        'tones': tones,
        'lengths': lengths,
        'limits': limits.toJson(),
        'ads': ads.toJson(),
        'announcement': announcement?.toJson(),
        'minAppVersion': minAppVersion.toJson(),
      };

  /// Offline-safe fallback that still allows the form to be used.
  static ConfigResponse fallback() => ConfigResponse(
        platforms: PlatformRule.fallbacks(),
        contentTypes: const <String>['video', 'reel', 'short', 'image post', 'text post', 'article', 'story'],
        niches: const <String>[
          'Education',
          'Tech',
          'Travel',
          'Food',
          'Fitness',
          'Business',
          'Entertainment',
          'Fashion',
          'Gaming',
          'Health',
          'Other',
        ],
        languages: const <String>[
          'English',
          'Spanish',
          'French',
          'German',
          'Portuguese',
          'Hindi',
          'Arabic',
          'Urdu',
          'Japanese',
          'Korean',
          'Other',
        ],
        tones: const <String>['professional', 'casual', 'funny', 'inspiring', 'persuasive'],
        lengths: const <String>['short', 'medium', 'long'],
        limits: const AppLimits(
          guestDaily: AppConstants.guestDaily,
          freeDaily: AppConstants.freeDaily,
          premiumDaily: AppConstants.premiumDaily,
        ),
        ads: AdsConfig.fallback(),
        minAppVersion: const MinAppVersion(android: 1, ios: 1),
        announcement: null,
      );

  @override
  List<Object?> get props => <Object?>[
        platforms,
        contentTypes,
        niches,
        languages,
        tones,
        lengths,
        limits,
        ads,
        minAppVersion,
        announcement,
      ];
}

List<PlatformRule> _parsePlatforms(dynamic raw) {
  if (raw is! List) return PlatformRule.fallbacks();
  final parsed = raw
      .whereType<dynamic>()
      .where((e) => e is Map<String, dynamic> || e is Map)
      .map((e) => PlatformRule.fromJson(jsonMap(e)))
      .toList();
  return parsed.isEmpty ? PlatformRule.fallbacks() : parsed;
}

class PlatformRule extends Equatable {
  const PlatformRule({
    required this.id,
    required this.name,
    required this.icon,
    required this.tagStyle,
    required this.limits,
    this.defaultTagCount = 6,
    this.promptGuidance = '',
    this.bestPractices = const <String>[],
    this.bannedExamples = const <String>[],
  });

  factory PlatformRule.fromJson(Map<String, dynamic> json) => PlatformRule(
        id: jsonString(json['id']),
        name: jsonString(json['name'], jsonString(json['id'])),
        icon: jsonString(json['icon'], jsonString(json['id'])),
        tagStyle: jsonString(json['tagStyle'], 'comma'),
        defaultTagCount: jsonInt(json['defaultTagCount'], 6),
        limits: PlatformLimits.fromJson(jsonMap(json['limits'])),
        promptGuidance: jsonString(json['promptGuidance']),
        bestPractices: jsonStringList(json['bestPractices']),
        bannedExamples: jsonStringList(json['bannedExamples']),
      );

  final String id;
  final String name;
  final String icon;
  final String tagStyle;
  final PlatformLimits limits;
  final int defaultTagCount;
  final String promptGuidance;
  final List<String> bestPractices;
  final List<String> bannedExamples;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'name': name,
        'icon': icon,
        'tagStyle': tagStyle,
        'defaultTagCount': defaultTagCount,
        'limits': limits.toJson(),
        'promptGuidance': promptGuidance,
        'bestPractices': bestPractices,
        'bannedExamples': bannedExamples,
      };

  PlatformRule copyWithLimits(PlatformLimits newLimits) => PlatformRule(
        id: id,
        name: name,
        icon: icon,
        tagStyle: tagStyle,
        limits: newLimits,
        defaultTagCount: defaultTagCount,
        promptGuidance: promptGuidance,
        bestPractices: bestPractices,
        bannedExamples: bannedExamples,
      );

  static List<PlatformRule> fallbacks() => <PlatformRule>[
        const PlatformRule(
          id: 'youtube',
          name: 'YouTube',
          icon: 'youtube',
          tagStyle: 'comma',
          defaultTagCount: 15,
          limits: PlatformLimits(title: 100, description: 5000, tagsCount: 15, tagsChars: 500, hashtagsMin: 0, hashtagsMax: 5),
        ),
        const PlatformRule(
          id: 'tiktok',
          name: 'TikTok',
          icon: 'tiktok',
          tagStyle: 'hash',
          defaultTagCount: 8,
          limits: PlatformLimits(title: 150, description: 2200, tagsCount: 10, tagsChars: 300, hashtagsMin: 5, hashtagsMax: 10),
        ),
        const PlatformRule(
          id: 'facebook',
          name: 'Facebook',
          icon: 'facebook',
          tagStyle: 'inline',
          defaultTagCount: 3,
          limits: PlatformLimits(title: 100, description: 500, tagsCount: 5, tagsChars: 120, hashtagsMin: 1, hashtagsMax: 3),
        ),
        const PlatformRule(
          id: 'instagram',
          name: 'Instagram',
          icon: 'instagram',
          tagStyle: 'hash',
          defaultTagCount: 12,
          limits: PlatformLimits(title: 100, description: 2200, tagsCount: 30, tagsChars: 600, hashtagsMin: 8, hashtagsMax: 15),
        ),
        const PlatformRule(
          id: 'threads',
          name: 'Threads',
          icon: 'threads',
          tagStyle: 'inline',
          defaultTagCount: 2,
          limits: PlatformLimits(title: 100, description: 500, tagsCount: 2, tagsChars: 60, hashtagsMin: 0, hashtagsMax: 2),
        ),
        const PlatformRule(
          id: 'x',
          name: 'X (Twitter)',
          icon: 'x',
          tagStyle: 'inline',
          defaultTagCount: 2,
          limits: PlatformLimits(title: 100, description: 280, tagsCount: 3, tagsChars: 60, hashtagsMin: 1, hashtagsMax: 3),
        ),
        const PlatformRule(
          id: 'linkedin',
          name: 'LinkedIn',
          icon: 'linkedin',
          tagStyle: 'inline',
          defaultTagCount: 4,
          limits: PlatformLimits(title: 150, description: 3000, tagsCount: 5, tagsChars: 160, hashtagsMin: 3, hashtagsMax: 5),
        ),
        const PlatformRule(
          id: 'other',
          name: 'Other platform',
          icon: 'other',
          tagStyle: 'hash',
          defaultTagCount: 6,
          limits: PlatformLimits(title: 120, description: 1000, tagsCount: 10, tagsChars: 300, hashtagsMin: 2, hashtagsMax: 8),
        ),
      ];

  @override
  List<Object?> get props => <Object?>[
        id,
        name,
        icon,
        tagStyle,
        limits,
        defaultTagCount,
        promptGuidance,
        bestPractices,
        bannedExamples,
      ];
}

class PlatformLimits extends Equatable {
  const PlatformLimits({
    required this.title,
    required this.description,
    required this.tagsCount,
    required this.tagsChars,
    required this.hashtagsMin,
    required this.hashtagsMax,
  });

  factory PlatformLimits.fromJson(Map<String, dynamic> json) => PlatformLimits(
        title: jsonInt(json['title'], 100),
        description: jsonInt(json['description'], 1000),
        tagsCount: jsonInt(json['tagsCount'], 10),
        tagsChars: jsonInt(json['tagsChars'], 300),
        hashtagsMin: jsonInt(json['hashtagsMin']),
        hashtagsMax: jsonInt(json['hashtagsMax'], 5),
      );

  final int title;
  final int description;
  final int tagsCount;
  final int tagsChars;
  final int hashtagsMin;
  final int hashtagsMax;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'title': title,
        'description': description,
        'tagsCount': tagsCount,
        'tagsChars': tagsChars,
        'hashtagsMin': hashtagsMin,
        'hashtagsMax': hashtagsMax,
      };

  @override
  List<Object?> get props => <Object?>[title, description, tagsCount, tagsChars, hashtagsMin, hashtagsMax];
}

class AppLimits extends Equatable {
  const AppLimits({required this.guestDaily, required this.freeDaily, required this.premiumDaily});

  factory AppLimits.fromJson(Map<String, dynamic> json) => AppLimits(
        guestDaily: jsonInt(json['guestDaily'], AppConstants.guestDaily),
        freeDaily: jsonInt(json['freeDaily'], AppConstants.freeDaily),
        premiumDaily: jsonInt(json['premiumDaily'], AppConstants.premiumDaily),
      );

  final int guestDaily;
  final int freeDaily;
  final int premiumDaily;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'guestDaily': guestDaily,
        'freeDaily': freeDaily,
        'premiumDaily': premiumDaily,
      };

  @override
  List<Object?> get props => <Object?>[guestDaily, freeDaily, premiumDaily];
}

class AdsConfig extends Equatable {
  const AdsConfig({
    required this.enabled,
    required this.provider,
    required this.bannerAndroid,
    required this.bannerIos,
    required this.interstitialAndroid,
    required this.interstitialIos,
    required this.interstitialEveryNGenerations,
  });

  factory AdsConfig.fromJson(Map<String, dynamic> json) => AdsConfig(
        enabled: jsonBool(json['enabled']),
        provider: jsonString(json['provider'], 'admob'),
        bannerAndroid: jsonString(json['bannerAndroid']),
        bannerIos: jsonString(json['bannerIos']),
        interstitialAndroid: jsonString(json['interstitialAndroid']),
        interstitialIos: jsonString(json['interstitialIos']),
        interstitialEveryNGenerations: jsonInt(
          json['interstitialEveryNGenerations'],
          AppConstants.interstitialEveryNGenerations,
        ),
      );

  final bool enabled;
  final String provider;
  final String bannerAndroid;
  final String bannerIos;
  final String interstitialAndroid;
  final String interstitialIos;
  final int interstitialEveryNGenerations;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'enabled': enabled,
        'provider': provider,
        'bannerAndroid': bannerAndroid,
        'bannerIos': bannerIos,
        'interstitialAndroid': interstitialAndroid,
        'interstitialIos': interstitialIos,
        'interstitialEveryNGenerations': interstitialEveryNGenerations,
      };

  AdsConfig copyWith({bool? enabled}) => AdsConfig(
        enabled: enabled ?? this.enabled,
        provider: provider,
        bannerAndroid: bannerAndroid,
        bannerIos: bannerIos,
        interstitialAndroid: interstitialAndroid,
        interstitialIos: interstitialIos,
        interstitialEveryNGenerations: interstitialEveryNGenerations,
      );

  static AdsConfig fallback() => const AdsConfig(
        enabled: false,
        provider: 'admob',
        bannerAndroid: '',
        bannerIos: '',
        interstitialAndroid: '',
        interstitialIos: '',
        interstitialEveryNGenerations: AppConstants.interstitialEveryNGenerations,
      );

  @override
  List<Object?> get props => <Object?>[
        enabled,
        provider,
        bannerAndroid,
        bannerIos,
        interstitialAndroid,
        interstitialIos,
        interstitialEveryNGenerations,
      ];
}

class MinAppVersion extends Equatable {
  const MinAppVersion({required this.android, required this.ios});

  factory MinAppVersion.fromJson(Map<String, dynamic> json) => MinAppVersion(
        android: jsonInt(json['android'], 1),
        ios: jsonInt(json['ios'], 1),
      );

  final int android;
  final int ios;

  Map<String, dynamic> toJson() => <String, dynamic>{'android': android, 'ios': ios};

  @override
  List<Object?> get props => <Object?>[android, ios];
}
