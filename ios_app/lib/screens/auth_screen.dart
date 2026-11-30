import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/widgets/error_banner.dart';
import 'package:social_media_seo_ios/widgets/labeled_field.dart';
import 'package:social_media_seo_ios/widgets/loading_overlay.dart';

class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key, this.initialTab = 0});

  /// 0 = sign in, 1 = create account.
  final int initialTab;

  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  late int _tab;
  late final TextEditingController _email;
  late final TextEditingController _password;
  late final TextEditingController _displayName;
  String? _localError;

  @override
  void initState() {
    super.initState();
    _tab = widget.initialTab == 1 ? 1 : 0;
    _email = TextEditingController();
    _password = TextEditingController();
    _displayName = TextEditingController();
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _displayName.dispose();
    super.dispose();
  }

  Future<void> _submitEmail() async {
    final email = _email.text.trim();
    final password = _password.text;
    if (!email.contains('@') || email.isEmpty) {
      setState(() => _localError = 'Enter a valid email address.');
      return;
    }
    if (password.isEmpty) {
      setState(() => _localError = 'Enter your password.');
      return;
    }
    if (_tab == 1 && password.length < 6) {
      setState(() => _localError = 'Password must be at least 6 characters.');
      return;
    }
    setState(() => _localError = null);

    final auth = ref.read(authControllerProvider.notifier);
    final ok = _tab == 0
        ? await auth.signInEmail(email: email, password: password)
        : await auth.signUpEmail(
            email: email,
            password: password,
            displayName: _displayName.text.trim(),
          );
    if (!mounted || !ok) return;
    Navigator.of(context).pop();
  }

  Future<void> _submitGoogle() async {
    final ok = await ref.read(authControllerProvider.notifier).signInGoogle();
    if (!mounted || !ok) return;
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);

    return Scaffold(
      appBar: AppBar(title: Text(_tab == 0 ? 'Sign in' : 'Create account')),
      body: LoadingOverlay(
        isLoading: auth.busy,
        message: 'Please wait…',
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 32),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                SegmentedButton<int>(
                  segments: const <ButtonSegment<int>>[
                    ButtonSegment<int>(value: 0, label: Text('Sign in')),
                    ButtonSegment<int>(value: 1, label: Text('Create account')),
                  ],
                  selected: <int>{_tab},
                  onSelectionChanged: (values) => setState(() {
                        _tab = values.first;
                        _localError = null;
                      }),
                  multiSelectionEnabled: false,
                ),
                const SizedBox(height: 20),
                if (_tab == 1)
                  LabeledField(
                    label: 'Display name',
                    hint: 'Optional',
                    controller: _displayName,
                  ),
                LabeledField(
                  label: 'Email',
                  hint: 'you@example.com',
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                ),
                LabeledField(
                  label: 'Password',
                  hint: 'At least 6 characters',
                  controller: _password,
                  obscureText: true,
                ),
                if (_localError != null) ErrorBanner(message: _localError!),
                if (auth.error != null) ErrorBanner(message: auth.error!),
                const SizedBox(height: 6),
                FilledButton.icon(
                  onPressed: auth.busy ? null : _submitEmail,
                  icon: const Icon(Icons.login),
                  label: Text(_tab == 0 ? 'Sign in' : 'Create account'),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: auth.busy ? null : _submitGoogle,
                  icon: const Icon(Icons.g_mobiledata, size: 22),
                  label: const Text('Continue with Google'),
                ),
                const SizedBox(height: 16),
                const Text(
                  'An account keeps your purchases and cloud history. You can keep using the app as a guest.',
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
