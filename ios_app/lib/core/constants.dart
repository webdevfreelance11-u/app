/// Compile-time constants shared by the whole app.
///
/// The API base URL can be replaced at build time with:
///   flutter run --dart-define=API_BASE_URL=https://my-server.example/v1
/// No secrets or real credentials live in this file.
class AppConstants {
  const AppConstants._();

  static const String appName = 'Social media SEO';
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://your-server.example/v1',
  );

  static const int connectTimeoutMs = 15000;
  static const int receiveTimeoutMs = 20000;

  static const String platformIos = 'ios';

  static const String removeAdsLifetime = 'remove_ads_lifetime';
  static const String removeAdsMonthly = 'remove_ads_monthly';
  static const String removeAdsYearly = 'remove_ads_yearly';

  static const List<String> productIds = <String>[
    removeAdsLifetime,
    removeAdsMonthly,
    removeAdsYearly,
  ];

  /// Fallbacks used only when /v1/config could not be loaded.
  static const int guestDaily = 8;
  static const int freeDaily = 25;
  static const int premiumDaily = 500;
  static const int interstitialEveryNGenerations = 3;

  static const List<String> platformIds = <String>[
    'youtube',
    'tiktok',
    'facebook',
    'instagram',
    'threads',
    'x',
    'linkedin',
    'other',
  ];

  static const String defaultPlatform = 'youtube';
  static const String defaultLanguage = 'English';
  static const String defaultTone = 'professional';
  static const String defaultContentType = 'video';
  static const String defaultLength = 'medium';
  static const int defaultTagCount = 8;

  /// Default rule file bundled with the app; server config wins when present.
  static const String platformRulesAsset = 'assets/platform-rules.json';
  static const String bannedHashtagsAsset = 'assets/banned-hashtags.json';

  static const String privacyUrl = 'https://your-server.example/privacy';
  static const String termsUrl = 'https://your-server.example/terms';
  static const String contactEmail = 'support@your-server.example';
  static const String appStoreUrl = 'https://apps.apple.com/app/your-app-id';
}

/// Exact SharedPreferences keys required by the local storage contract.
class StorageKeys {
  const StorageKeys._();

  static const String theme = 'theme';
  static const String defaultPlatform = 'default_platform';
  static const String defaultLanguage = 'default_language';
  static const String defaultTone = 'default_tone';
  static const String defaultTagCount = 'default_tag_count';
  static const String deviceId = 'device_id';
  static const String generationCount = 'generation_count';
  static const String premiumCached = 'premium_cached';
}

class DatabaseKeys {
  const DatabaseKeys._();

  static const String databaseName = 'social_media_seo.db';
  static const String table = 'generations';
  static const int schemaVersion = 1;
}
