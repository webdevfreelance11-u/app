import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/api_client.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:social_media_seo_ios/core/logger.dart';
import 'package:social_media_seo_ios/core/theme.dart';
import 'package:social_media_seo_ios/models/announcements.dart';
import 'package:social_media_seo_ios/models/config_response.dart';
import 'package:social_media_seo_ios/models/entitlement.dart';
import 'package:social_media_seo_ios/models/me_response.dart';
import 'package:social_media_seo_ios/services/ads_service.dart';
import 'package:social_media_seo_ios/services/api_service.dart';
import 'package:social_media_seo_ios/services/auth_service.dart';
import 'package:social_media_seo_ios/services/clipboard_service.dart';
import 'package:social_media_seo_ios/services/connectivity_service.dart';
import 'package:social_media_seo_ios/services/purchase_service.dart';
import 'package:social_media_seo_ios/services/share_service.dart';
import 'package:social_media_seo_ios/services/storage_service.dart';
import 'package:social_media_seo_ios/state/settings_controller.dart';

final storageServiceProvider = FutureProvider<StorageService>((ref) async {
  final service = await StorageService.create();
  ref.onDispose(() => unawaitedDispose(service));
  return service;
});

void unawaitedDispose(StorageService service) {
  // ignore: discarded_futures
  service.dispose();
}

final repositoryProvider = FutureProvider<GenerationRepository>((ref) async {
  final storage = await ref.watch(storageServiceProvider.future);
  return GenerationRepository(storage);
});

final apiClientProvider = FutureProvider<ApiClient>((ref) async {
  final storage = await ref.watch(storageServiceProvider.future);
  return ApiClient(deviceId: storage.deviceId);
});

final apiServiceProvider = FutureProvider<ApiService>((ref) async {
  final client = await ref.watch(apiClientProvider.future);
  return ApiService(client);
});

final authServiceProvider = FutureProvider<AuthService>((ref) async {
  final api = await ref.watch(apiServiceProvider.future);
  final client = await ref.watch(apiClientProvider.future);
  return AuthService(api: api, apiClient: client);
});

final connectivityServiceProvider = Provider<ConnectivityService>((ref) => ConnectivityService());
final clipboardServiceProvider = Provider<ClipboardService>((ref) => const ClipboardService());
final shareServiceProvider = Provider<ShareService>((ref) => const ShareService());
final adsServiceProvider = Provider<AdsService>((ref) => AdsService());

final purchaseServiceProvider = FutureProvider<PurchaseService>((ref) async {
  final api = await ref.watch(apiServiceProvider.future);
  final storage = await ref.watch(storageServiceProvider.future);
  final service = PurchaseService(api: api, storage: storage);
  service.onVerified = (entitlement) async {
    await ref.read(settingsControllerProvider.notifier).load();
    await ref.read(authControllerProvider.notifier).refresh();
  };
  await service.initialize();
  ref.onDispose(service.dispose);
  return service;
});

final configProvider = FutureProvider<ConfigResponse>((ref) async {
  final ads = ref.watch(adsServiceProvider);
  final api = await ref.watch(apiServiceProvider.future);
  try {
    final config = await api.getConfig();
    await ads.initialize(config.ads);
    return config;
  } on AppException catch (e) {
    AppLogger.warn('Using fallback config: ${e.message}');
    await ads.initialize(AdsConfig.fallback());
    return ConfigResponse.fallback();
  }
});

final announcementsProvider = FutureProvider<AnnouncementList>((ref) async {
  final api = await ref.watch(apiServiceProvider.future);
  try {
    return await api.getAnnouncements();
  } on AppException catch (e) {
    AppLogger.warn('Announcements unavailable: ${e.message}');
    return const AnnouncementList(items: <Announcement>[]);
  }
});

/// Authentication/session state. Guest is a legitimate state: no signup needed.
class AuthState {
  const AuthState({
    required this.me,
    this.busy = false,
    this.error,
  });

  final MeResponse me;
  final bool busy;
  final String? error;

  bool get isGuest => me.isGuest;
  bool get isPremium => me.entitlement.isPremium;

  AuthState copyWith({MeResponse? me, bool? busy, String? error, bool clearError = false}) =>
      AuthState(
        me: me ?? this.me,
        busy: busy ?? this.busy,
        error: clearError ? null : error ?? this.error,
      );
}

class AuthController extends StateNotifier<AuthState> {
  AuthController(this._ref) : super(const AuthState(me: MeResponse.guest));

  final Ref _ref;

  Future<void> bootstrap() async {
    final auth = await _ref.read(authServiceProvider.future);
    await auth.refreshApiToken();
    try {
      final me = await auth.api.getMe();
      state = state.copyWith(me: me, clearError: true);
      final storage = await _ref.read(storageServiceProvider.future);
      await storage.setPremiumCached(me.entitlement.isPremium);
    } on AppException catch (e) {
      if (e.statusCode == 401 || e.code == 'UNAUTHORIZED') {
        state = state.copyWith(me: MeResponse.guest, clearError: true);
      } else {
        state = state.copyWith(error: e.friendlyMessage);
      }
    }
  }

  Future<void> refresh() async {
    final auth = await _ref.read(authServiceProvider.future);
    await auth.refreshApiToken();
    if (!auth.isSignedIn) {
      state = state.copyWith(me: MeResponse.guest);
      return;
    }
    try {
      state = state.copyWith(me: await auth.api.getMe(), clearError: true);
    } on AppException catch (e) {
      state = state.copyWith(error: e.friendlyMessage);
    }
  }

  Future<bool> signInEmail({required String email, required String password}) =>
      _run(() async {
        final auth = await _ref.read(authServiceProvider.future);
        return await auth.signInEmail(email: email, password: password);
      });

  Future<bool> signUpEmail({
    required String email,
    required String password,
    String? displayName,
  }) =>
      _run(() async {
        final auth = await _ref.read(authServiceProvider.future);
        return await auth.signUpEmail(
          email: email,
          password: password,
          displayName: displayName,
        );
      });

  Future<bool> signInGoogle() => _run(() async {
        final auth = await _ref.read(authServiceProvider.future);
        return await auth.signInGoogle();
      });

  Future<bool> changePassword({required String current, required String next}) => _run(() async {
        final auth = await _ref.read(authServiceProvider.future);
        await auth.changePassword(currentPassword: current, newPassword: next);
        return null;
      });

  Future<bool> logout() => _run(() async {
        final auth = await _ref.read(authServiceProvider.future);
        await auth.logout();
        return MeResponse.guest;
      });

  Future<bool> deleteAccount() => _run(() async {
        final auth = await _ref.read(authServiceProvider.future);
        await auth.deleteAccount();
        return MeResponse.guest;
      });

  Future<bool> _run(Future<MeResponse?> Function() action) async {
    state = state.copyWith(busy: true, clearError: true);
    try {
      final me = await action();
      state = state.copyWith(
        me: me ?? state.me,
        busy: false,
        clearError: true,
      );
      return true;
    } on AppException catch (e) {
      state = state.copyWith(busy: false, error: e.friendlyMessage);
      return false;
    }
  }
}

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>((ref) {
  final controller = AuthController(ref);
  unawaitedBootstrap(controller);
  return controller;
});

void unawaitedBootstrap(AuthController controller) {
  // ignore: discarded_futures
  controller.bootstrap();
}

/// Cached premium survives an offline launch; server truth wins when online.
class SettingsState {
  const SettingsState({
    this.themeMode = ThemeMode.system,
    this.defaultPlatform = AppConstants.defaultPlatform,
    this.defaultLanguage = AppConstants.defaultLanguage,
    this.defaultTone = AppConstants.defaultTone,
    this.defaultTagCount = AppConstants.defaultTagCount,
    this.generationCount = 0,
    this.premiumCached = false,
  });

  final ThemeMode themeMode;
  final String defaultPlatform;
  final String defaultLanguage;
  final String defaultTone;
  final int defaultTagCount;
  final int generationCount;
  final bool premiumCached;

  SettingsState copyWith({
    ThemeMode? themeMode,
    String? defaultPlatform,
    String? defaultLanguage,
    String? defaultTone,
    int? defaultTagCount,
    int? generationCount,
    bool? premiumCached,
  }) =>
      SettingsState(
        themeMode: themeMode ?? this.themeMode,
        defaultPlatform: defaultPlatform ?? this.defaultPlatform,
        defaultLanguage: defaultLanguage ?? this.defaultLanguage,
        defaultTone: defaultTone ?? this.defaultTone,
        defaultTagCount: defaultTagCount ?? this.defaultTagCount,
        generationCount: generationCount ?? this.generationCount,
        premiumCached: premiumCached ?? this.premiumCached,
      );
}

final isPremiumProvider = Provider<bool>((ref) {
  final auth = ref.watch(authControllerProvider);
  final settings = ref.watch(settingsControllerProvider);
  return auth.isPremium || settings.premiumCached;
});

final effectiveEntitlementProvider = Provider<Entitlement>((ref) {
  final auth = ref.watch(authControllerProvider);
  if (auth.me.entitlement.isPremium) return auth.me.entitlement;
  if (ref.watch(isPremiumProvider)) {
    return const Entitlement(
      active: true,
      plan: 'cached',
      source: 'device',
      expiresAt: null,
      productId: null,
    );
  }
  return Entitlement.free;
});

/// Fallback used when a caller overrides only part of the provider graph.
final fallbackConfigProvider = Provider<ConfigResponse>((ref) => ConfigResponse.fallback());
