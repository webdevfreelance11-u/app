import 'dart:async';
import 'dart:io';

import 'package:social_media_seo_ios/core/error_message.dart';

/// Uses the platform resolver directly, so no extra connectivity plugin is needed.
class ConnectivityService {
  ConnectivityService({this.lookupHost = 'one.one.one.one'});

  final String lookupHost;

  Future<bool> isOnline() async {
    try {
      final results = await InternetAddress.lookup(lookupHost)
          .timeout(const Duration(seconds: 5));
      return results.isNotEmpty && results.first.rawAddress.isNotEmpty;
    } on SocketException {
      return false;
    } on TimeoutException {
      return false;
    }
  }

  Future<void> requireOnline() async {
    if (!await isOnline()) {
      throw const AppException(code: 'NETWORK_ERROR', message: 'No internet connection.');
    }
  }
}
