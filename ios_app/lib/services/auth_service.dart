import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:social_media_seo_ios/core/api_client.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:social_media_seo_ios/core/logger.dart';
import 'package:social_media_seo_ios/models/me_response.dart';
import 'package:social_media_seo_ios/services/api_service.dart';

/// Firebase authentication plus the backend session upsert.
class AuthService {
  AuthService({
    required this.api,
    required this.apiClient,
    FirebaseAuth? auth,
    GoogleSignIn? googleSignIn,
  })  : _auth = auth ?? FirebaseAuth.instance,
        _google = googleSignIn ?? GoogleSignIn(scopes: <String>['email', 'profile']);

  final ApiService api;
  final ApiClient apiClient;
  final FirebaseAuth _auth;
  final GoogleSignIn _google;

  User? get currentUser => _auth.currentUser;
  bool get isSignedIn => currentUser != null;

  /// Keeps the Authorization header in sync with Firebase before any API call.
  Future<void> refreshApiToken() async {
    final user = _auth.currentUser;
    apiClient.setAuth(user == null ? null : await user.getIdToken(true));
  }

  Future<MeResponse> syncSession({String? displayName, String? photoURL}) async {
    await refreshApiToken();
    return api.createSession(displayName: displayName, photoURL: photoURL);
  }

  Future<MeResponse> signInEmail({
    required String email,
    required String password,
  }) async {
    try {
      await _auth.signInWithEmailAndPassword(email: email.trim(), password: password);
      return await syncSession();
    } on FirebaseAuthException catch (e) {
      throw AppException(code: 'UNAUTHORIZED', message: e.message ?? 'Sign in failed.');
    }
  }

  Future<MeResponse> signUpEmail({
    required String email,
    required String password,
    String? displayName,
  }) async {
    try {
      final credential = await _auth.createUserWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );
      if (displayName != null && displayName.trim().isNotEmpty) {
        await credential.user?.updateDisplayName(displayName.trim());
      }
      return await syncSession(
        displayName: displayName?.trim(),
        photoURL: credential.user?.photoURL,
      );
    } on FirebaseAuthException catch (e) {
      throw AppException(code: 'VALIDATION_ERROR', message: e.message ?? 'Sign up failed.');
    }
  }

  Future<MeResponse> signInGoogle() async {
    try {
      final account = await _google.signIn();
      if (account == null) {
        throw const AppException(code: 'UNAUTHORIZED', message: 'Google sign in was cancelled.');
      }
      final authentication = await account.authentication;
      final idToken = authentication.idToken;
      if (idToken == null || idToken.isEmpty) {
        throw const AppException(code: 'UNAUTHORIZED', message: 'Google token was unavailable.');
      }
      final credential = GoogleAuthProvider.credential(
        idToken: idToken,
        accessToken: authentication.accessToken,
      );
      await _auth.signInWithCredential(credential);
      return await syncSession(displayName: account.displayName, photoURL: account.photoUrl);
    } on AppException {
      rethrow;
    } on FirebaseAuthException catch (e) {
      throw AppException(code: 'UNAUTHORIZED', message: e.message ?? 'Google sign in failed.');
    }
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final user = _auth.currentUser;
    if (user == null) {
      throw const AppException(code: 'UNAUTHORIZED', message: 'Please sign in first.');
    }
    if (newPassword.length < 6) {
      throw const AppException(
        code: 'VALIDATION_ERROR',
        message: 'Password must be at least 6 characters.',
      );
    }
    try {
      final isPasswordAccount = user.providerData.any((p) => p.providerId == 'password');
      if (isPasswordAccount) {
        final credential = EmailAuthProvider.credential(
          email: user.email ?? '',
          password: currentPassword,
        );
        await user.reauthenticateWithCredential(credential);
      } else {
        final account = await _google.signInSilently() ?? await _google.signIn();
        if (account == null) {
          throw const AppException(code: 'UNAUTHORIZED', message: 'Re-authentication was cancelled.');
        }
        final authentication = await account.authentication;
        final token = authentication.idToken;
        if (token == null || token.isEmpty) {
          throw const AppException(code: 'UNAUTHORIZED', message: 'Re-authentication failed.');
        }
        await user.reauthenticateWithCredential(
          GoogleAuthProvider.credential(idToken: token, accessToken: authentication.accessToken),
        );
      }
      await user.updatePassword(newPassword);
    } on AppException {
      rethrow;
    } on FirebaseAuthException catch (e) {
      throw AppException(code: 'VALIDATION_ERROR', message: e.message ?? 'Could not change password.');
    }
  }

  Future<void> logout() async {
    try {
      await _google.signOut();
    } on Object catch (e) {
      AppLogger.warn('Google signOut failed: $e');
    }
    await _auth.signOut();
    apiClient.setAuth(null);
  }

  /// Deletes cloud data first (requires auth), then the Firebase identity.
  Future<void> deleteAccount() async {
    final user = _auth.currentUser;
    if (user == null) {
      throw const AppException(code: 'UNAUTHORIZED', message: 'Please sign in first.');
    }
    await refreshApiToken();
    await api.deleteMe();
    try {
      await user.delete();
    } on FirebaseAuthException catch (e) {
      throw AppException(
        code: e.code == 'requires-recent-login' ? 'UNAUTHORIZED' : 'SERVER_ERROR',
        message: e.message ?? 'Could not delete the account.',
      );
    }
    await logout();
  }
}
