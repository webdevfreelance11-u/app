import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/constants.dart';
import 'package:social_media_seo_ios/core/error_message.dart';
import 'package:social_media_seo_ios/core/router.dart';
import 'package:social_media_seo_ios/core/theme.dart';
import 'package:social_media_seo_ios/models/config_response.dart';
import 'package:social_media_seo_ios/state/history_controller.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/state/settings_controller.dart';
import 'package:social_media_seo_ios/widgets/dropdown_field.dart';
import 'package:social_media_seo_ios/widgets/section_header.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  void _snack(BuildContext context, String message) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _changePassword(BuildContext context, WidgetRef ref) async {
    final current = TextEditingController();
    final next = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Change password'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            TextField(
              controller: current,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Current password'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: next,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'New password'),
            ),
          ],
        ),
        actions: <Widget>[
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Update'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    final ok = await ref.read(authControllerProvider.notifier).changePassword(
          current: current.text,
          next: next.text,
        );
    if (!context.mounted) return;
    _snack(context, ok ? 'Password updated.' : 'Could not update password.');
  }

  Future<void> _confirmDelete(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Delete account?'),
        content: const Text(
          'This permanently deletes your account, purchases and cloud history. This cannot be undone.',
        ),
        actions: <Widget>[
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    final ok = await ref.read(authControllerProvider.notifier).deleteAccount();
    if (!context.mounted) return;
    _snack(context, ok ? 'Account deleted.' : 'Could not delete the account.');
  }

  Future<void> _buy(BuildContext context, WidgetRef ref, String productId, bool guest) async {
    if (guest) {
      _snack(context, 'Sign in or create an account before purchasing so your purchase is not lost.');
      await Navigator.of(context).pushNamed(AppRoutes.auth);
      return;
    }
    try {
      final purchase = await ref.read(purchaseServiceProvider.future);
      await purchase.buy(productId, isGuest: false);
    } on AppException catch (e) {
      if (!context.mounted) return;
      _snack(context, e.friendlyMessage);
    }
  }

  Future<void> _restore(BuildContext context, WidgetRef ref, bool guest) async {
    if (guest) {
      _snack(context, 'Sign in to restore your purchase.');
      await Navigator.of(context).pushNamed(AppRoutes.auth);
      return;
    }
    try {
      final purchase = await ref.read(purchaseServiceProvider.future);
      await purchase.restore();
    } on AppException catch (e) {
      if (!context.mounted) return;
      _snack(context, e.friendlyMessage);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final colors = Theme.of(context).colorScheme;
    final settings = ref.watch(settingsControllerProvider);
    final auth = ref.watch(authControllerProvider);
    final isPremium = ref.watch(isPremiumProvider);
    final config = ref.watch(configProvider).valueOrNull ?? ConfigResponse.fallback();
    final purchaseAsync = ref.watch(purchaseServiceProvider);
    final purchase = purchaseAsync.valueOrNull;
    final share = ref.read(shareServiceProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              const SectionHeader(title: 'Appearance'),
              SegmentedButton<ThemeMode>(
                segments: const <ButtonSegment<ThemeMode>>[
                  ButtonSegment<ThemeMode>(value: ThemeMode.system, label: Text('System'), icon: Icon(Icons.brightness_auto)),
                  ButtonSegment<ThemeMode>(value: ThemeMode.light, label: Text('Light'), icon: Icon(Icons.light_mode)),
                  ButtonSegment<ThemeMode>(value: ThemeMode.dark, label: Text('Dark'), icon: Icon(Icons.dark_mode)),
                ],
                selected: <ThemeMode>{settings.themeMode},
                onSelectionChanged: (values) =>
                    ref.read(settingsControllerProvider.notifier).setTheme(values.first),
              ),
              const SectionHeader(title: 'Account'),
              Card(
                child: Column(
                  children: <Widget>[
                    ListTile(
                      leading: Icon(auth.isGuest ? Icons.person_outline : Icons.verified_user_outlined),
                      title: Text(auth.isGuest
                          ? 'Guest · no signup needed'
                          : auth.me.user?.displayName.isNotEmpty == true
                              ? auth.me.user!.displayName
                              : auth.me.user?.email ?? 'Signed in'),
                      subtitle: Text(auth.isGuest
                          ? 'Guest limit: ${config.limits.guestDaily} generations/day'
                          : auth.me.user?.email ?? ''),
                      trailing: isPremium ? const Chip(label: Text('Premium')) : null,
                    ),
                    if (auth.isGuest)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                        child: Row(
                          children: <Widget>[
                            Expanded(
                              child: FilledButton(
                                onPressed: () => Navigator.of(context).pushNamed(AppRoutes.auth),
                                child: const Text('Sign in'),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: OutlinedButton(
                                onPressed: () => Navigator.of(context).pushNamed(
                                      AppRoutes.auth,
                                      arguments: const AuthRouteArgs(tab: 1),
                                    ),
                                child: const Text('Create account'),
                              ),
                            ),
                          ],
                        ),
                      )
                    else ...<Widget>[
                      ListTile(
                        leading: const Icon(Icons.lock_outline),
                        title: const Text('Change password'),
                        onTap: () => _changePassword(context, ref),
                      ),
                      ListTile(
                        leading: const Icon(Icons.logout),
                        title: const Text('Log out'),
                        onTap: () => ref.read(authControllerProvider.notifier).logout(),
                      ),
                      ListTile(
                        leading: Icon(Icons.delete_forever, color: colors.error),
                        title: Text('Delete account', style: TextStyle(color: colors.error)),
                        onTap: () => _confirmDelete(context, ref),
                      ),
                    ],
                  ],
                ),
              ),
              if (auth.error != null) Text(auth.error!, style: TextStyle(color: colors.error)),
              const SectionHeader(title: 'Remove ads'),
              Card(
                child: Column(
                  children: <Widget>[
                    if (isPremium)
                      const ListTile(
                        leading: Icon(Icons.check_circle_outline),
                        title: Text('Ads are removed'),
                        subtitle: Text('Thank you for supporting the app.'),
                      ),
                    if (purchase == null || purchase.products.value.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(16),
                        child: Text('Plans are unavailable right now. Please try again later.'),
                      )
                    else
                      ...purchase.products.value.map(
                        (product) => ListTile(
                          leading: const Icon(Icons.block_outlined),
                          title: Text(product.title),
                          subtitle: Text(product.price),
                          trailing: FilledButton.tonal(
                            onPressed: () => _buy(context, ref, product.id, auth.isGuest),
                            child: const Text('Buy'),
                          ),
                        ),
                      ),
                    ListTile(
                      leading: const Icon(Icons.restore),
                      title: const Text('Restore purchase'),
                      subtitle: Text(auth.isGuest ? 'Sign in required' : 'Restore from App Store'),
                      onTap: () => _restore(context, ref, auth.isGuest),
                    ),
                  ],
                ),
              ),
              if (purchase?.lastMessage.value != null)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text(purchase!.lastMessage.value!,
                      style: Theme.of(context).textTheme.bodySmall),
                ),
              const SectionHeader(title: 'Generator defaults'),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    children: <Widget>[
                      DropdownField(
                        label: 'Default platform',
                        value: settings.defaultPlatform,
                        items: config.platforms.map((e) => e.id).toList(),
                        onChanged: (value) =>
                            ref.read(settingsControllerProvider.notifier).setDefaults(platform: value),
                      ),
                      DropdownField(
                        label: 'Default language',
                        value: settings.defaultLanguage,
                        items: config.languages,
                        onChanged: (value) =>
                            ref.read(settingsControllerProvider.notifier).setDefaults(language: value),
                      ),
                      DropdownField(
                        label: 'Default tone',
                        value: settings.defaultTone,
                        items: config.tones,
                        onChanged: (value) =>
                            ref.read(settingsControllerProvider.notifier).setDefaults(tone: value),
                      ),
                      Row(
                        children: <Widget>[
                          const Text('Default tag count'),
                          Expanded(
                            child: Slider(
                              min: 1,
                              max: 30,
                              divisions: 29,
                              value: settings.defaultTagCount.toDouble().clamp(1, 30).toDouble(),
                              label: '${settings.defaultTagCount}',
                              onChanged: (value) => ref
                                  .read(settingsControllerProvider.notifier)
                                  .setDefaults(tagCount: value.round()),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SectionHeader(title: 'Data'),
              ListTile(
                leading: const Icon(Icons.delete_outline),
                title: const Text('Clear generation history'),
                subtitle: Text('${settings.generationCount} generations stored on this device'),
                onTap: () async {
                  await ref.read(historyControllerProvider.notifier).clearLocal();
                  if (!context.mounted) return;
                  _snack(context, 'History cleared.');
                },
              ),
              ListTile(
                leading: const Icon(Icons.cleaning_services_outlined),
                title: const Text('Clear cached data'),
                subtitle: const Text('Keeps your saved generations'),
                onTap: () async {
                  await ref.read(settingsControllerProvider.notifier).clearCache();
                  if (!context.mounted) return;
                  _snack(context, 'Cache cleared.');
                },
              ),
              const SectionHeader(title: 'About'),
              ListTile(
                leading: const Icon(Icons.privacy_tip_outlined),
                title: const Text('Privacy policy'),
                onTap: () => share.openPrivacy(),
              ),
              ListTile(
                leading: const Icon(Icons.description_outlined),
                title: const Text('Terms of use'),
                onTap: () => share.openTerms(),
              ),
              ListTile(
                leading: const Icon(Icons.mail_outline),
                title: const Text('Contact support'),
                onTap: () => share.openSupportEmail(),
              ),
              ListTile(
                leading: const Icon(Icons.star_rate_outlined),
                title: const Text('Rate the app'),
                onTap: () => share.openStoreListing(),
              ),
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Text(
                  '${AppConstants.appName} · built with Material 3',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
