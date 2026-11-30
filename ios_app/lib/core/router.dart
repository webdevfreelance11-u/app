import 'package:flutter/material.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/screens/auth_screen.dart';
import 'package:social_media_seo_ios/screens/favorites_screen.dart';
import 'package:social_media_seo_ios/screens/generator_screen.dart';
import 'package:social_media_seo_ios/screens/history_screen.dart';
import 'package:social_media_seo_ios/screens/mixer_screen.dart';
import 'package:social_media_seo_ios/screens/results_screen.dart';
import 'package:social_media_seo_ios/screens/settings_screen.dart';

class AppRoutes {
  const AppRoutes._();

  static const String generator = '/';
  static const String results = '/results';
  static const String history = '/history';
  static const String favorites = '/favorites';
  static const String mixer = '/mixer';
  static const String settings = '/settings';
  static const String auth = '/auth';
}

class ResultRouteArgs {
  const ResultRouteArgs({required this.result, this.isFavorite = false});

  final GenerationResult result;
  final bool isFavorite;
}

class AuthRouteArgs {
  const AuthRouteArgs({this.tab = 0});

  /// 0 = sign in, 1 = create account.
  final int tab;
}

Route<dynamic>? appOnGenerateRoute(RouteSettings settings) {
  final args = settings.arguments;
  final builder = switch (settings.name) {
    AppRoutes.generator => (_) => const GeneratorScreen(),
    AppRoutes.results => (_) {
        final a = args is ResultRouteArgs ? args : ResultRouteArgs(result: _fallbackResult());
        return ResultsScreen(result: a.result, isFavorite: a.isFavorite);
      },
    AppRoutes.history => (_) => const HistoryScreen(),
    AppRoutes.favorites => (_) => const FavoritesScreen(),
    AppRoutes.mixer => (_) => const MixerScreen(),
    AppRoutes.settings => (_) => const SettingsScreen(),
    AppRoutes.auth => (_) {
        final a = args is AuthRouteArgs ? args : const AuthRouteArgs();
        return AuthScreen(initialTab: a.tab);
      },
    _ => (_) => Scaffold(
        appBar: AppBar(title: const Text('Page not found')),
        body: Center(child: Text('Unknown route: ${settings.name ?? "none"}')),
      ),
  };

  return MaterialPageRoute<dynamic>(builder: builder, settings: settings);
}

GenerationResult _fallbackResult() => GenerationResult.empty();
