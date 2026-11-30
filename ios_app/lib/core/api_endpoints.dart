import 'package:social_media_seo_ios/core/constants.dart';

/// Central definition of every backend path used by the app.
class ApiEndpoints {
  ApiEndpoints({String? baseUrl})
      : baseUrl = (baseUrl ?? AppConstants.apiBaseUrl).replaceAll(RegExp(r'/+$'), '');

  final String baseUrl;

  String _path(String path) => '$baseUrl${path.startsWith('/') ? path : '/$path'}';

  String get healthz => _path('/healthz');
  String get config => _path('/config');
  String get platforms => _path('/platforms');
  String get announcements => _path('/announcements');
  String get generate => _path('/generate');

  String get authSession => _path('/auth/session');
  String get me => _path('/me');
  String get billingVerify => _path('/billing/verify');
  String get billingRestore => _path('/billing/restore');

  String history({String? cursor, int limit = 20}) {
    final query = <String>[
      'limit=$limit',
      if (cursor != null && cursor.isNotEmpty) 'cursor=${Uri.encodeComponent(cursor)}',
    ];
    return _path('/history?${query.join('&')}');
  }

  String historyItem(String id) => _path('/history/${Uri.encodeComponent(id)}');
}
