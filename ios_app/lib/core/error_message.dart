import 'dart:convert';

/// A single application-level error type produced by [ApiClient] and services.
class AppException implements Exception {
  const AppException({
    required this.code,
    required this.message,
    this.statusCode,
    this.details = const <String, dynamic>{},
  });

  final String code;
  final String message;
  final int? statusCode;
  final Map<String, dynamic> details;

  /// Message safe to display to an end user.
  String get friendlyMessage => friendlyMessageFor(code, fallback: message);

  @override
  String toString() => 'AppException($code, status=$statusCode, message=$message)';
}

String friendlyMessageFor(String code, {String? fallback}) {
  switch (code.toUpperCase()) {
    case 'VALIDATION_ERROR':
      return 'Please check your inputs and try again.';
    case 'RATE_LIMITED':
      return 'You have reached today’s generation limit. Come back tomorrow or remove ads for more.';
    case 'UNAUTHORIZED':
      return 'Please sign in to continue.';
    case 'FORBIDDEN':
      return 'You do not have access to do that.';
    case 'NOT_FOUND':
      return 'We could not find that item. It may have been removed.';
    case 'PAYMENT_REQUIRED':
      return fallback ?? 'Sign in or create an account before purchasing so your purchase is not lost.';
    case 'NETWORK_ERROR':
      return 'No internet connection. Please check your connection and retry.';
    case 'SERVER_ERROR':
      return 'Something went wrong on our side. Please try again shortly.';
    default:
      return (fallback != null && fallback.trim().isNotEmpty) ? fallback : 'Something went wrong. Please try again.';
  }
}

/// Parses the contract error envelope, tolerating plain-text error bodies.
AppException appExceptionFromResponse(int statusCode, String body) {
  Map<String, dynamic>? envelope;
  try {
    final decoded = jsonDecode(body.isEmpty ? '{}' : body);
    if (decoded is Map<String, dynamic>) envelope = decoded;
  } on FormatException {
    envelope = null;
  }

  final error = envelope?['error'];
  if (error is Map<String, dynamic>) {
    final code = (error['code'] as String?)?.trim().toUpperCase();
    final message = (error['message'] as String?)?.trim();
    final details = error['details'];
    return AppException(
      code: (code == null || code.isEmpty) ? _codeForStatus(statusCode) : code,
      message: (message == null || message.isEmpty) ? 'Request failed ($statusCode)' : message,
      statusCode: statusCode,
      details: details is Map<String, dynamic> ? details : <String, dynamic>{},
    );
  }

  final topLevelCode = (envelope?['code'] as String?)?.trim().toUpperCase();
  final topLevelMessage = (envelope?['message'] as String?)?.trim();
  return AppException(
    code: (topLevelCode == null || topLevelCode.isEmpty) ? _codeForStatus(statusCode) : topLevelCode,
    message: (topLevelMessage == null || topLevelMessage.isEmpty)
        ? (body.trim().isEmpty ? 'Request failed ($statusCode)' : body.trim())
        : topLevelMessage,
    statusCode: statusCode,
  );
}

String _codeForStatus(int statusCode) {
  if (statusCode == 400 || statusCode == 422) return 'VALIDATION_ERROR';
  if (statusCode == 401) return 'UNAUTHORIZED';
  if (statusCode == 403) return 'FORBIDDEN';
  if (statusCode == 404) return 'NOT_FOUND';
  if (statusCode == 402) return 'PAYMENT_REQUIRED';
  if (statusCode == 429) return 'RATE_LIMITED';
  return 'SERVER_ERROR';
}
