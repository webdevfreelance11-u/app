import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/state/settings_controller.dart';

class HistoryState {
  const HistoryState({
    this.items = const <GenerationResult>[],
    this.favorites = const <GenerationResult>[],
    this.busy = false,
    this.error,
    this.nextCursor,
  });

  final List<GenerationResult> items;
  final List<GenerationResult> favorites;
  final bool busy;
  final String? error;
  final String? nextCursor;

  HistoryState copyWith({
    List<GenerationResult>? items,
    List<GenerationResult>? favorites,
    bool? busy,
    String? error,
    bool clearError = false,
    String? nextCursor,
    bool clearCursor = false,
  }) =>
      HistoryState(
        items: items ?? this.items,
        favorites: favorites ?? this.favorites,
        busy: busy ?? this.busy,
        error: clearError ? null : error ?? this.error,
        nextCursor: clearCursor ? null : nextCursor ?? this.nextCursor,
      );
}

class HistoryController extends StateNotifier<HistoryState> {
  HistoryController(this._ref) : super(const HistoryState()) {
    unawaited(loadLocal());
  }

  final Ref _ref;

  Future<void> loadLocal() async {
    final repository = await _ref.read(repositoryProvider.future);
    final items = await repository.recent(limit: 200);
    final favorites = await repository.favorites(limit: 200);
    state = state.copyWith(items: items, favorites: favorites, clearError: true);
  }

  /// Pulls cloud history for signed-in users and merges it into local storage.
  Future<void> refreshRemote() async {
    final auth = _ref.read(authControllerProvider);
    if (auth.isGuest) {
      await loadLocal();
      return;
    }
    state = state.copyWith(busy: true, clearError: true);
    try {
      final api = await _ref.read(apiServiceProvider.future);
      final repository = await _ref.read(repositoryProvider.future);
      final page = await api.getHistory(limit: 50);
      for (final item in page.items) {
        await repository.save(item);
      }
      state = state.copyWith(busy: false, nextCursor: page.nextCursor);
      await loadLocal();
    } on AppException catch (e) {
      state = state.copyWith(busy: false, error: e.friendlyMessage);
    }
  }

  Future<void> toggleFavorite(String id) async {
    final repository = await _ref.read(repositoryProvider.future);
    final current = await repository.isFavorite(id);
    await repository.setFavorite(id, !current);
    await loadLocal();
  }

  Future<void> delete(String id) async {
    final repository = await _ref.read(repositoryProvider.future);
    await repository.delete(id);
    final auth = _ref.read(authControllerProvider);
    if (!auth.isGuest) {
      try {
        final api = await _ref.read(apiServiceProvider.future);
        await api.deleteHistory(id);
      } on AppException catch (e) {
        state = state.copyWith(error: e.friendlyMessage);
      }
    }
    await loadLocal();
  }

  Future<void> clearLocal() async {
    final repository = await _ref.read(repositoryProvider.future);
    await repository.clear();
    await _ref.read(settingsControllerProvider.notifier).setGenerationCount(0);
    await loadLocal();
  }
}

final historyControllerProvider =
    StateNotifierProvider<HistoryController, HistoryState>((ref) => HistoryController(ref));
