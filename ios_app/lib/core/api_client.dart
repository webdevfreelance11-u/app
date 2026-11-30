import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:social_media_seo_ios/core/api_endpoints.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:social_media_seo_ios/core/logger.dart';

/// Thin JSON client implementing the shared contract headers and error envelope.
class ApiClient {
  ApiClient({
    required this.deviceId,
    this.idToken,
    http.Client? client,
    ApiEndpoints? endpoints,
  })  : _client = client ?? http.Client(),
        endpoints = endpoints ?? ApiEndpoints();

  final http.Client _client;
  final ApiEndpoints endpoints;

  String deviceId;
  String? idToken;

  void setAuth(String? token) => idToken = (token == null || token.isEmpty) ? null : token;

  void setDeviceId(String value) => deviceId = value;

  Map<String, String> get headers => <String, String>{
        'Content-Type': 'application/json; charset=utf-8',
        'Accept': 'application/json',
        'X-Device-Id': deviceId,
        if (idToken != null && idToken!.isNotEmpty) 'Authorization': 'Bearer $idToken',
      };

  Future<dynamic> get(String url) => _send('GET', url);

  Future<dynamic> post(String url, Object body) => _send('POST', url, body: body);

  Future<dynamic> patch(String url, Object body) => _send('PATCH', url, body: body);

  Future<void> delete(String url) async => await _send('DELETE', url);

  Future<dynamic> _send(String method, String url, {Object? body}) async {
    final uri = Uri.parse(url);
    final encodedBody = body == null ? null : jsonEncode(body);
    AppLogger.debug('$method $url');

    late final http.Response response;
    try {
      final future = switch (method) {
        'GET' => _client.get(uri, headers: headers),
        'POST' => _client.post(uri, headers: headers, body: encodedBody),
        'PATCH' => _client.patch(uri, headers: headers, body: encodedBody),
        'DELETE' => _client.delete(uri, headers: headers),
        _ => throw AppException(code: 'SERVER_ERROR', message: 'Unsupported HTTP method: $method'),
      };
      response = await future.timeout(const Duration(milliseconds: AppConstants.receiveTimeoutMs));
    } on TimeoutException {
      throw const AppException(code: 'NETWORK_ERROR', message: 'Request timed out.');
    } on SocketException {
      throw const AppException(code: 'NETWORK_ERROR', message: 'No internet connection.');
    } on http.ClientException {
      throw const AppException(code: 'NETWORK_ERROR', message: 'Network request failed.');
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (response.body.trim().isEmpty) return null;
      try {
        return jsonDecode(response.body);
      } on FormatException {
        throw const AppException(code: 'SERVER_ERROR', message: 'Invalid response from server.');
      }
    }

    final exception = appExceptionFromResponse(response.statusCode, response.body);
    AppLogger.warn('HTTP ${response.statusCode} -> ${exception.code}');
    throw exception;
  }

  void dispose() => _client.close();
}

/// Exposed for tests that need to pass a fake [http.Client] through providers.
http.Client createHttpClient() => http.Client();
