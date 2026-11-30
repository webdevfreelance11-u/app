import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/theme.dart';
import 'package:social_media_seo_ios/state/providers.dart';

class SettingsController extends StateNotifier<SettingsState> {
  SettingsController(this._ref) : super(const SettingsState()) {
    unawaited(load());
  }

  final Ref _ref;

  Future<void> load() async {
    final storage = await _ref.read(storageServiceProvider.future);
    state = state.copyWith(
      themeMode: AppTheme.themeModeFrom(storage.theme),
      defaultPlatform: storage.defaultPlatform,
      defaultLanguage: storage.defaultLanguage,
      defaultTone: storage.defaultTone,
      defaultTagCount: storage.defaultTagCount,
      generationCount: storage.generationCount,
      premiumCached: storage.premiumCached,
    );
  }

  Future<void> setTheme(ThemeMode mode) async {
    final storage = await _ref.read(storageServiceProvider.future);
    await storage.setTheme(AppTheme.modeToString(mode));
    state = state.copyWith(themeMode: mode);
  }

  Future<void> setDefaults({
    String? platform,
    String? language,
    String? tone,
    int? tagCount,
  }) async {
    final storage = await _ref.read(storageServiceProvider.future);
    if (platform != null) await storage.setDefaultPlatform(platform);
    if (language != null) await storage.setDefaultLanguage(language);
    if (tone != null) await storage.setDefaultTone(tone);
    if (tagCount != null) await storage.setDefaultTagCount(tagCount);
    state = state.copyWith(
      defaultPlatform: platform ?? state.defaultPlatform,
      defaultLanguage: language ?? state.defaultLanguage,
      defaultTone: tone ?? state.defaultTone,
      defaultTagCount: tagCount ?? state.defaultTagCount,
    );
  }

  Future<void> noteGeneration(int count) async {
    state = state.copyWith(generationCount: count);
  }

  Future<void> setPremiumCached(bool value) async {
    final storage = await _ref.read(storageServiceProvider.future);
    await storage.setPremiumCached(value);
    state = state.copyWith(premiumCached: value);
  }

  Future<void> clearHistory() async {
    final repository = await _ref.read(repositoryProvider.future);
    await repository.clear();
    await setGenerationCount(0);
  }

  Future<void> setGenerationCount(int count) async {
    final storage = await _ref.read(storageServiceProvider.future);
    await storage.setGenerationCount(count);
    state = state.copyWith(generationCount: count);
  }

  Future<void> clearCache() async {
    final storage = await _ref.read(storageServiceProvider.future);
    await storage.clearCache();
    state = state.copyWith(premiumCached: false, generationCount: 0);
  }
}

final settingsControllerProvider =
    StateNotifierProvider<SettingsController, SettingsState>((ref) => SettingsController(ref));
