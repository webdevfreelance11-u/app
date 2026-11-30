import 'package:flutter/foundation.dart';

/// Minimal logger. Never log tokens, receipts or full user data.
class AppLogger {
  const AppLogger._();

  static const String _tag = 'SocialMediaSEO';

  static void debug(String message) {
    if (kDebugMode) debugPrint('$_tag/D $message');
  }

  static void info(String message) {
    debugPrint('$_tag/I $message');
  }

  static void warn(String message) {
    debugPrint('$_tag/W $message');
  }

  static void error(String message, [Object? error, StackTrace? stack]) {
    debugPrint('$_tag/E $message');
    if (error != null) debugPrint('$_tag/E $error');
    if (stack != null && kDebugMode) debugPrint('$_tag/E $stack');
  }
}
