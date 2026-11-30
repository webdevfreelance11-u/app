import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/extensions.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/state/generation_controller.dart';
import 'package:social_media_seo_ios/state/history_controller.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/widgets/empty_state.dart';
import 'package:social_media_seo_ios/widgets/error_banner.dart';
import 'package:social_media_seo_ios/widgets/result_card.dart';
import 'package:social_media_seo_ios/widgets/section_header.dart';

class ResultsScreen extends ConsumerStatefulWidget {
  const ResultsScreen({
    super.key,
    required this.result,
    this.isFavorite = false,
  });

  final GenerationResult result;
  final bool isFavorite;

  @override
  ConsumerState<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends ConsumerState<ResultsScreen> {
  late GenerationResult _result;
  late bool _favorite;
  late final TextEditingController _titles;
  late final TextEditingController _tags;
  late final TextEditingController _hashtags;
  late final TextEditingController _description;
  late final TextEditingController _hook;
  late final TextEditingController _cta;

  @override
  void initState() {
    super.initState();
    _result = widget.result;
    _favorite = widget.isFavorite;
    _titles = TextEditingController(text: _result.output.titles.join('\n'));
    _tags = TextEditingController(text: _result.output.tags.join(', '));
    _hashtags = TextEditingController(text: _result.output.hashtags.join(' '));
    _description = TextEditingController(text: _result.output.description);
    _hook = TextEditingController(text: _result.output.hook);
    _cta = TextEditingController(text: _result.output.cta);
  }

  @override
  void didUpdateWidget(covariant ResultsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.result.id != widget.result.id && widget.result.id != _result.id) {
      _result = widget.result;
      _favorite = widget.isFavorite;
      _syncControllers();
    }
  }

  @override
  void dispose() {
    _titles.dispose();
    _tags.dispose();
    _hashtags.dispose();
    _description.dispose();
    _hook.dispose();
    _cta.dispose();
    super.dispose();
  }

  void _syncControllers() {
    _titles.text = _result.output.titles.join('\n');
    _tags.text = _result.output.tags.join(', ');
    _hashtags.text = _result.output.hashtags.join(' ');
    _description.text = _result.output.description;
    _hook.text = _result.output.hook;
    _cta.text = _result.output.cta;
  }

  List<String> _splitTags(String value) => value
      .split(RegExp(r'[,\n]+'))
      .map((e) => e.trim())
      .where((e) => e.isNotEmpty)
      .toList();

  List<String> _splitTitles(String value) => value
      .split('\n')
      .map((e) => e.trim())
      .where((e) => e.isNotEmpty)
      .toList();

  List<String> _splitHashtags(String value) => value
      .split(RegExp(r'\s+'))
      .map((e) => e.trim())
      .where((e) => e.isNotEmpty)
      .map((e) => e.startsWith('#') ? e : '#$e')
      .toList();

  GenerationResult _editedResult() => _result.withEdits(
        titles: _splitTitles(_titles.text),
        tags: _splitTags(_tags.text),
        hashtags: _splitHashtags(_hashtags.text),
        description: _description.text,
        hook: _hook.text,
        cta: _cta.text,
      );

  String _copyAllText() {
    final output = _editedResult().output;
    final buffer = StringBuffer()
      ..writeln('Titles')
      ..writeln(output.titles.join('\n'))
      ..writeln()
      ..writeln('Tags')
      ..writeln(output.tags.join(', '))
      ..writeln()
      ..writeln('Hashtags')
      ..writeln(output.hashtags.join(' '))
      ..writeln()
      ..writeln('Keywords')
      ..writeln('Primary: ${output.keywords.primary.join(', ')}')
      ..writeln('Secondary: ${output.keywords.secondary.join(', ')}')
      ..writeln('Long tail: ${output.keywords.longTail.join(', ')}')
      ..writeln()
      ..writeln('Description')
      ..writeln(output.description);
    if (output.hook.isNotEmpty) buffer..writeln()..writeln('Hook')..writeln(output.hook);
    if (output.cta.isNotEmpty) buffer..writeln()..writeln('CTA')..writeln(output.cta);
    return buffer.toString().trim();
  }

  Future<void> _copy(String text, [String label = 'Copied']) async {
    await ref.read(clipboardServiceProvider).copy(text);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$label to clipboard')));
  }

  Future<void> _toggleFavorite() async {
    final next = !_favorite;
    final repository = await ref.read(repositoryProvider.future);
    await repository.save(_editedResult(), favorite: next);
    setState(() => _favorite = next);
  }

  Future<void> _regenerate() async {
    final success = await ref.read(generationControllerProvider.notifier).regenerate();
    if (!mounted || !success) return;
    final latest = ref.read(generationControllerProvider).result;
    if (latest == null) return;
    setState(() {
      _result = latest;
      _favorite = false;
      _syncControllers();
    });
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final generationState = ref.watch(generationControllerProvider);
    final fallbackFavorite = ref.watch(historyControllerProvider);

    if (_result.id.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: const Text('Results')),
        body: const EmptyState(
          icon: Icons.auto_awesome_outlined,
          title: 'No results yet',
          message: 'Generate something first to see it here.',
        ),
      );
    }

    final output = _editedResult().output;
    final meta = _result.meta;
    final isFallback = meta.isFallback;
    final effectiveFavorite = _favorite ||
        fallbackFavorite.favorites.any((item) => item.id == _result.id);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Results'),
        actions: <Widget>[
          IconButton(
            tooltip: effectiveFavorite ? 'Remove favorite' : 'Save to favorites',
            icon: Icon(effectiveFavorite ? Icons.favorite : Icons.favorite_border),
            onPressed: _toggleFavorite,
          ),
          IconButton(
            tooltip: 'Copy all',
            icon: const Icon(Icons.copy_all_outlined),
            onPressed: () => _copy(_copyAllText(), 'Copied everything'),
          ),
          IconButton(
            tooltip: 'Share',
            icon: const Icon(Icons.share_outlined),
            onPressed: () => ref.read(shareServiceProvider).shareTags(_copyAllText()),
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              Row(
                children: <Widget>[
                  Chip(
                    avatar: const Icon(Icons.auto_awesome, size: 16),
                    label: Text(_result.platform.capitalized),
                  ),
                  const SizedBox(width: 8),
                  Chip(
                    label: Text(isFallback ? 'Template source' : 'AI source'),
                    backgroundColor: isFallback
                        ? colors.surfaceVariant
                        : colors.primaryContainer,
                  ),
                  const Spacer(),
                  Text(_result.createdAt.displayDate,
                      style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
              if (meta.truncated.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(
                    'Trimmed to fit platform limits: ${meta.truncated.join(', ')}',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ),
              if (generationState.error != null)
                ErrorBanner(message: generationState.error!),
              const SectionHeader(title: 'Title suggestions'),
              ResultCard(
                title: 'Titles (one per line)',
                value: output.titles.join('\n'),
                maxChars: meta.limits.title,
                maxLines: 3,
                onChanged: (_) => setState(() {}),
                onCopy: () => _copy(_splitTitles(_titles.text).join('\n'), 'Copied titles'),
              ),
              const SectionHeader(title: 'Tags & hashtags'),
              ResultCard(
                title: 'Tags (comma separated)',
                value: output.tags.join(', '),
                maxChars: meta.limits.tagsChars,
                maxLines: 3,
                onChanged: (_) => setState(() {}),
                onCopy: () => _copy(_splitTags(_tags.text).join(', '), 'Copied tag string'),
              ),
              ResultCard(
                title: 'Hashtags',
                value: output.hashtags.join(' '),
                maxLines: 2,
                onChanged: (_) => setState(() {}),
                onCopy: () => _copy(output.hashtags.join(' '), 'Copied hashtags'),
              ),
              const SectionHeader(title: 'Keywords'),
              _KeywordGroup(title: 'Primary', items: output.keywords.primary, onCopy: _copy),
              _KeywordGroup(title: 'Secondary', items: output.keywords.secondary, onCopy: _copy),
              _KeywordGroup(title: 'Long tail', items: output.keywords.longTail, onCopy: _copy),
              const SectionHeader(title: 'Copy'),
              ResultCard(
                title: 'Description',
                value: output.description,
                maxChars: meta.limits.description,
                maxLines: 8,
                onChanged: (_) => setState(() {}),
                onCopy: () => _copy(output.description, 'Copied description'),
              ),
              if (output.hook.isNotEmpty)
                ResultCard(
                  title: 'Hook',
                  value: output.hook,
                  maxLines: 3,
                  onChanged: (_) => setState(() {}),
                  onCopy: () => _copy(output.hook, 'Copied hook'),
                ),
              if (output.cta.isNotEmpty)
                ResultCard(
                  title: 'Call to action',
                  value: output.cta,
                  maxLines: 2,
                  onChanged: (_) => setState(() {}),
                  onCopy: () => _copy(output.cta, 'Copied CTA'),
                ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: generationState.isGenerating ? null : _regenerate,
                icon: const Icon(Icons.refresh),
                label: Text(generationState.isGenerating ? 'Generating…' : 'Regenerate a variation'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _KeywordGroup extends StatelessWidget {
  const _KeywordGroup({
    required this.title,
    required this.items,
    required this.onCopy,
  });

  final String title;
  final List<String> items;
  final Future<void> Function(String text, [String label]) onCopy;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Text(title, style: Theme.of(context).textTheme.titleSmall),
                const Spacer(),
                IconButton(
                  tooltip: 'Copy $title',
                  icon: const Icon(Icons.copy_outlined, size: 18),
                  onPressed: () => onCopy(items.join(', '), 'Copied $title'),
                ),
              ],
            ),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: items.map((item) => Chip(label: Text(item))).toList(),
            ),
          ],
        ),
      ),
    );
  }
}
