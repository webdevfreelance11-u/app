import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/router.dart';
import 'package:social_media_seo_ios/models/config_response.dart';
import 'package:social_media_seo_ios/models/generation_input.dart';
import 'package:social_media_seo_ios/state/generation_controller.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/state/settings_controller.dart';
import 'package:social_media_seo_ios/widgets/banner_ad.dart';
import 'package:social_media_seo_ios/widgets/dropdown_field.dart';
import 'package:social_media_seo_ios/widgets/error_banner.dart';
import 'package:social_media_seo_ios/widgets/labeled_field.dart';
import 'package:social_media_seo_ios/widgets/loading_overlay.dart';
import 'package:social_media_seo_ios/widgets/platform_chip.dart';
import 'package:social_media_seo_ios/widgets/section_header.dart';

class GeneratorScreen extends ConsumerStatefulWidget {
  const GeneratorScreen({super.key});

  @override
  ConsumerState<GeneratorScreen> createState() => _GeneratorScreenState();
}

class _GeneratorScreenState extends ConsumerState<GeneratorScreen> {
  late final TextEditingController _topic;
  late final TextEditingController _description;
  late final TextEditingController _audience;
  late final TextEditingController _keyword;
  String? _localValidationError;

  @override
  void initState() {
    super.initState();
    final input = ref.read(generationControllerProvider).input;
    _topic = TextEditingController(text: input.topic);
    _description = TextEditingController(text: input.description);
    _audience = TextEditingController(text: input.audience);
    _keyword = TextEditingController(text: input.keyword);
  }

  @override
  void dispose() {
    _topic.dispose();
    _description.dispose();
    _audience.dispose();
    _keyword.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    FocusScope.of(context).unfocus();
    final input = GenerationInput(
      platform: ref.read(generationControllerProvider).input.platform,
      contentType: ref.read(generationControllerProvider).input.contentType,
      topic: _topic.text.trim(),
      description: _description.text.trim(),
      audience: _audience.text.trim(),
      niche: ref.read(generationControllerProvider).input.niche,
      language: ref.read(generationControllerProvider).input.language,
      tone: ref.read(generationControllerProvider).input.tone,
      keyword: _keyword.text.trim(),
      length: ref.read(generationControllerProvider).input.length,
    );

    ref.read(generationControllerProvider.notifier).updateInput(
          topic: input.topic,
          description: input.description,
          audience: input.audience,
          niche: input.niche,
          language: input.language,
          tone: input.tone,
          keyword: input.keyword,
          length: input.length,
          contentType: input.contentType,
        );

    final config = ref.read(configProvider).valueOrNull ?? ConfigResponse.fallback();
    final validation = validateGenerationInput(input, config);
    if (validation != null) {
      setState(() => _localValidationError = validation);
      return;
    }
    setState(() => _localValidationError = null);

    final success = await ref.read(generationControllerProvider.notifier).generate();
    if (!mounted || !success) return;
    final result = ref.read(generationControllerProvider).result;
    if (result == null) return;
    await Navigator.of(context).pushNamed(
      AppRoutes.results,
      arguments: ResultRouteArgs(result: result),
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final state = ref.watch(generationControllerProvider);
    final config = ref.watch(configProvider).maybeWhen(
          data: (value) => value,
          orElse: () => ConfigResponse.fallback(),
        );
    final auth = ref.watch(authControllerProvider);
    final settings = ref.watch(settingsControllerProvider);
    final isPremium = ref.watch(isPremiumProvider);
    final announcement = ref.watch(announcementsProvider).value?.items.isNotEmpty == true
        ? ref.watch(announcementsProvider).value!.items.first
        : null;

    final limit = isPremium
        ? config.limits.premiumDaily
        : auth.isGuest
            ? config.limits.guestDaily
            : config.limits.freeDaily;
    final remaining = state.remainingToday > 0
        ? state.remainingToday
        : auth.me.remainingToday > 0
            ? auth.me.remainingToday
            : limit - settings.generationCount;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Social media SEO'),
        actions: <Widget>[
          IconButton(
            tooltip: 'History',
            icon: const Icon(Icons.history),
            onPressed: () => Navigator.of(context).pushNamed(AppRoutes.history),
          ),
          IconButton(
            tooltip: 'Favorites',
            icon: const Icon(Icons.favorite_border),
            onPressed: () => Navigator.of(context).pushNamed(AppRoutes.favorites),
          ),
          IconButton(
            tooltip: 'Tag mixer',
            icon: const Icon(Icons.tune),
            onPressed: () => Navigator.of(context).pushNamed(AppRoutes.mixer),
          ),
          IconButton(
            tooltip: 'Settings',
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => Navigator.of(context).pushNamed(AppRoutes.settings),
          ),
        ],
      ),
      bottomNavigationBar: BannerAdBanner(isPremium: isPremium),
      body: LoadingOverlay(
        isLoading: state.isGenerating,
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                if (announcement != null)
                  Card(
                    color: colors.secondaryContainer,
                    child: ListTile(
                      leading: const Icon(Icons.campaign_outlined),
                      title: Text(announcement.title),
                      subtitle: Text(announcement.body),
                      onTap: announcement.hasUrl
                          ? () => ref.read(shareServiceProvider).openUrl(announcement.url)
                          : null,
                    ),
                  ),
                const SectionHeader(title: '1. Choose a platform'),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: config.platforms
                      .map(
                        (platform) => PlatformChip(
                          label: platform.name,
                          icon: platform.icon,
                          selected: state.input.platform == platform.id,
                          onTap: () => ref
                              .read(generationControllerProvider.notifier)
                              .updateInput(platform: platform.id),
                        ),
                      )
                      .toList(),
                ),
                const SizedBox(height: 12),
                const SectionHeader(title: '2. Tell us about your content'),
                LabeledField(
                  label: 'Topic *',
                  hint: 'e.g. Beginner Python course',
                  controller: _topic,
                  errorText: _localValidationError == 'Please enter a topic.' ||
                          _localValidationError == 'Topic is too short. Use at least 3 characters.'
                      ? _localValidationError
                      : null,
                ),
                DropdownField(
                  label: 'Content type *',
                  value: state.input.contentType,
                  items: config.contentTypes,
                  onChanged: (value) => ref
                      .read(generationControllerProvider.notifier)
                      .updateInput(contentType: value),
                ),
                LabeledField(
                  label: 'Description',
                  hint: 'Optional context to make the result more accurate',
                  controller: _description,
                  maxLines: 3,
                ),
                LabeledField(
                  label: 'Audience',
                  hint: 'e.g. students, beginners, parents',
                  controller: _audience,
                ),
                DropdownField(
                  label: 'Niche',
                  value: state.input.niche,
                  items: config.niches,
                  onChanged: (value) => ref
                      .read(generationControllerProvider.notifier)
                      .updateInput(niche: value),
                ),
                DropdownField(
                  label: 'Language *',
                  value: state.input.language,
                  items: config.languages,
                  onChanged: (value) => ref
                      .read(generationControllerProvider.notifier)
                      .updateInput(language: value),
                ),
                DropdownField(
                  label: 'Tone *',
                  value: state.input.tone,
                  items: config.tones,
                  onChanged: (value) => ref
                      .read(generationControllerProvider.notifier)
                      .updateInput(tone: value),
                ),
                LabeledField(
                  label: 'Focus keyword',
                  hint: 'e.g. learn python',
                  controller: _keyword,
                ),
                DropdownField(
                  label: 'Length *',
                  value: state.input.length,
                  items: config.lengths,
                  onChanged: (value) => ref
                      .read(generationControllerProvider.notifier)
                      .updateInput(length: value),
                ),
                if (_localValidationError != null &&
                    !_localValidationError!.startsWith('Topic'))
                  ErrorBanner(
                    message: _localValidationError!,
                    onDismiss: () => setState(() => _localValidationError = null),
                  ),
                if (state.error != null)
                  ErrorBanner(
                    message: state.error!,
                    onDismiss: () =>
                        ref.read(generationControllerProvider.notifier).clearError(),
                    onRetry: _submit,
                  ),
                Padding(
                  padding: const EdgeInsets.only(bottom: 12, top: 4),
                  child: Row(
                    children: <Widget>[
                      Icon(Icons.bolt_outlined, size: 16, color: colors.primary),
                      const SizedBox(width: 6),
                      Text(
                        '$remaining of $limit generations left today',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
                FilledButton.icon(
                  onPressed: state.isGenerating ? null : _submit,
                  icon: const Icon(Icons.auto_awesome),
                  label: const Text('Generate tags & SEO copy'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
