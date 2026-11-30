import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:social_media_seo_ios/core/logger.dart';
import 'package:social_media_seo_ios/models/config_response.dart';
import 'package:social_media_seo_ios/models/generation_input.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/services/ads_service.dart';
import 'package:social_media_seo_ios/services/api_service.dart';
import 'package:social_media_seo_ios/services/connectivity_service.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/state/settings_controller.dart';

/// Required fields per CONTRACT.md, validated locally before any network call.
String? validateGenerationInput(GenerationInput input, ConfigResponse config) {
  if (input.platform.trim().isEmpty) return 'Please choose a platform.';
  if (input.contentType.trim().isEmpty) return 'Please choose a content type.';
  if (input.topic.trim().isEmpty) return 'Please enter a topic.';
  if (input.topic.trim().length < 3) return 'Topic is too short. Use at least 3 characters.';
  if (input.language.trim().isEmpty) return 'Please choose a language.';
  if (input.tone.trim().isEmpty) return 'Please choose a tone.';
  if (input.length.trim().isEmpty) return 'Please choose a length.';
  if (input.variation < 0 || input.variation > 5) return 'Invalid variation. Please try again.';
  if (config.platforms.isNotEmpty &&
      !config.platforms.any((p) => p.id == input.platform)) {
    return 'This platform is not available right now.';
  }
  return null;
}

class GenerationState {
  const GenerationState({
    required this.input,
    this.result,
    this.isGenerating = false,
    this.error,
    this.remainingToday = 0,
    this.generationCount = 0,
    this.variation = 0,
    this.isFavorite = false,
  });

  final GenerationInput input;
  final GenerationResult? result;
  final bool isGenerating;
  final String? error;
  final int remainingToday;
  final int generationCount;
  final int variation;
  final bool isFavorite;

  GenerationState copyWith({
    GenerationInput? input,
    GenerationResult? result,
    bool clearResult = false,
    bool? isGenerating,
    String? error,
    bool clearError = false,
    int? remainingToday,
    int? generationCount,
    int? variation,
    bool? isFavorite,
  }) =>
      GenerationState(
        input: input ?? this.input,
        result: clearResult ? null : result ?? this.result,
        isGenerating: isGenerating ?? this.isGenerating,
        error: clearError ? null : error ?? this.error,
        remainingToday: remainingToday ?? this.remainingToday,
        generationCount: generationCount ?? this.generationCount,
        variation: variation ?? this.variation,
        isFavorite: isFavorite ?? this.isFavorite,
      );
}

class GenerationController extends StateNotifier<GenerationState> {
  GenerationController(this._ref)
      : super(GenerationState(
          input: GenerationInput(
            platform: AppConstants.defaultPlatform,
            contentType: AppConstants.defaultContentType,
            topic: '',
            language: AppConstants.defaultLanguage,
            tone: AppConstants.defaultTone,
            length: AppConstants.defaultLength,
          ),
        )) {
    unawaited(applyDefaults());
  }

  final Ref _ref;

  Future<void> applyDefaults() async {
    final settings = _ref.read(settingsControllerProvider);
    state = state.copyWith(
      input: state.input.copyWith(
        platform: settings.defaultPlatform,
        language: settings.defaultLanguage,
        tone: settings.defaultTone,
      ),
    );
  }

  void updateInput({
    String? platform,
    String? contentType,
    String? topic,
    String? description,
    String? audience,
    String? niche,
    String? language,
    String? tone,
    String? keyword,
    String? length,
  }) {
    state = state.copyWith(
      input: state.input.copyWith(
        platform: platform,
        contentType: contentType,
        topic: topic,
        description: description,
        audience: audience,
        niche: niche,
        language: language,
        tone: tone,
        keyword: keyword,
        length: length,
      ),
      clearError: true,
    );
  }

  void clearError() {
    if (state.error != null) state = state.copyWith(clearError: true);
  }

  Future<bool> generate() async {
    if (state.isGenerating) return false;
    final config = _ref.read(configProvider).valueOrNull ?? ConfigResponse.fallback();
    final validationError = validateGenerationInput(state.input, config);
    if (validationError != null) {
      state = state.copyWith(error: validationError, clearError: false);
      return false;
    }

    state = state.copyWith(isGenerating: true, clearError: true);
    try {
      final connectivity = _ref.read(connectivityServiceProvider);
      await connectivity.requireOnline();
      final api = await _ref.read(apiServiceProvider.future);
      final request = state.input.copyWith(variation: state.variation);
      final result = await api.generate(request);

      final repository = await _ref.read(repositoryProvider.future);
      await repository.save(result);
      final storage = await _ref.read(storageServiceProvider.future);
      final count = await storage.incrementGenerationCount();
      await _ref.read(settingsControllerProvider.notifier).noteGeneration(count);

      final isPremium = _ref.read(isPremiumProvider);
      _ref.read(adsServiceProvider).maybeShowInterstitial(
            isPremium: isPremium,
            generationCount: count,
          );

      state = state.copyWith(
        result: result,
        remainingToday: result.remainingToday,
        generationCount: count,
        isGenerating: false,
        isFavorite: false,
      );
      return true;
    } on AppException catch (e) {
      AppLogger.warn('Generation failed: ${e.code}');
      if (e.code == 'RATE_LIMITED') {
        state = state.copyWith(isGenerating: false, remainingToday: 0, error: e.friendlyMessage);
      } else {
        state = state.copyWith(isGenerating: false, error: e.friendlyMessage);
      }
      return false;
    } on Object catch (e) {
      AppLogger.error('Unexpected generation error', e);
      state = state.copyWith(isGenerating: false, error: 'Something went wrong. Please try again.');
      return false;
    }
  }

  Future<bool> regenerate() async {
    state = state.copyWith(variation: (state.variation + 1) % 6);
    return generate();
  }

  Future<void> toggleFavorite() async {
    final result = state.result;
    if (result == null || result.id.isEmpty) return;
    final repository = await _ref.read(repositoryProvider.future);
    final next = !state.isFavorite;
    await repository.setFavorite(result.id, next);
    state = state.copyWith(isFavorite: next);
  }
}

final generationControllerProvider =
    StateNotifierProvider<GenerationController, GenerationState>((ref) {
  return GenerationController(ref);
});
