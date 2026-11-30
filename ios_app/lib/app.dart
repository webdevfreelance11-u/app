import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/logger.dart';
import 'package:social_media_seo_ios/core/router.dart';
import 'package:social_media_seo_ios/core/theme.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/state/settings_controller.dart';

class App extends ConsumerWidget {
  const App({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final themeMode = ref.watch(settingsControllerProvider).themeMode;

    return MaterialApp(
      title: AppConstants.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: themeMode,
      initialRoute: AppRoutes.generator,
      onGenerateRoute: appOnGenerateRoute,
      navigatorObservers: <NavigatorObserver>[AppRouteObserver()],
      builder: (context, child) =>
          AppErrorBoundary(child: child ?? const SizedBox.shrink()),
    );
  }
}

class AppRouteObserver extends NavigatorObserver {
  @override
  void didPush(Route<dynamic> route, Route<dynamic>? previousRoute) {
    AppLogger.debug('Route -> ${route.settings.name ?? "unnamed"}');
  }

  @override
  void didPop(Route<dynamic> route, Route<dynamic>? previousRoute) {
    AppLogger.debug('Route <- ${route.settings.name ?? "unnamed"}');
  }
}

/// Last-resort UI so a render/build exception never leaves a blank screen.
class AppErrorBoundary extends StatefulWidget {
  const AppErrorBoundary({super.key, required this.child});

  final Widget child;

  @override
  State<AppErrorBoundary> createState() => _AppErrorBoundaryState();
}

class _AppErrorBoundaryState extends State<AppErrorBoundary> {
  FlutterExceptionHandler? _previous;
  Object? _failure;

  @override
  void initState() {
    super.initState();
    _previous = FlutterError.onError;
    FlutterError.onError = (FlutterErrorDetails details) {
      if (_previous != null) {
        _previous!(details);
      } else {
        FlutterError.dumpErrorToConsole(details);
      }
      if (mounted) setState(() => _failure = details.exception);
    };
  }

  @override
  void dispose() {
    FlutterError.onError = _previous;
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final failure = _failure;
    if (failure == null) return widget.child;

    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              const Icon(Icons.error_outline, size: 48),
              const SizedBox(height: 12),
              const Text('The app hit an unexpected error.', textAlign: TextAlign.center),
              const SizedBox(height: 8),
              Text('$failure', textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodySmall),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: () => setState(() => _failure = null),
                child: const Text('Try again'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
