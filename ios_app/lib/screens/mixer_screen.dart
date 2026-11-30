import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/services/tag_mixer_service.dart';
import 'package:social_media_seo_ios/state/generation_controller.dart';
import 'package:social_media_seo_ios/state/providers.dart';
import 'package:social_media_seo_ios/widgets/empty_state.dart';
import 'package:social_media_seo_ios/widgets/labeled_field.dart';
import 'package:social_media_seo_ios/widgets/section_header.dart';

final tagMixerProvider = FutureProvider<TagMixer>((ref) => TagMixer.fromAssets());

class MixerScreen extends ConsumerStatefulWidget {
  const MixerScreen({super.key});

  @override
  ConsumerState<MixerScreen> createState() => _MixerScreenState();
}

class _MixerScreenState extends ConsumerState<MixerScreen> {
  late final TextEditingController _raw;
  int _count = 10;
  Set<TagBucket> _enabled = <TagBucket>{...TagBucket.values};

  @override
  void initState() {
    super.initState();
    _raw = TextEditingController();
  }

  @override
  void dispose() {
    _raw.dispose();
    super.dispose();
  }

  void _useLastResult() {
    final result = ref.read(generationControllerProvider).result;
    if (result == null) return;
    final tags = <String>[
      ...result.output.tags,
      ...result.output.hashtags,
      ...result.output.keywords.all,
    ];
    setState(() => _raw.text = tags.join(', '));
  }

  Future<void> _copy(String text) async {
    await ref.read(clipboardServiceProvider).copy(text);
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Copied mixed tags to clipboard')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final mixer = ref.watch(tagMixerProvider).valueOrNull;
    final generation = ref.watch(generationControllerProvider);
    final keyword = generation.input.keyword;

    if (mixer == null) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    final result = mixer.mix(
      _raw.text,
      count: _count,
      keyword: keyword,
      enabledBuckets: _enabled,
    );

    return Scaffold(
      appBar: AppBar(
        title: const Text('Tag mixer'),
        actions: <Widget>[
          IconButton(
            tooltip: 'Copy mix',
            icon: const Icon(Icons.copy_all_outlined),
            onPressed: result.selected.isEmpty ? null : () => _copy(result.joined),
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              const Text(
                'Paste tags from any source. Duplicates and banned/spammy hashtags are removed automatically.',
              ),
              const SizedBox(height: 16),
              LabeledField(
                label: 'Tags to mix',
                hint: '#education, learn python, study tips, viral',
                controller: _raw,
                maxLines: 5,
                onChanged: (_) => setState(() {}),
                suffix: IconButton(
                  tooltip: 'Use last result',
                  icon: const Icon(Icons.auto_awesome_outlined),
                  onPressed: _useLastResult,
                ),
              ),
              Row(
                children: <Widget>[
                  const Text('Focus keyword:'),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      keyword.isEmpty ? '(none set)' : keyword,
                      style: Theme.of(context).textTheme.bodyMedium,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SectionHeader(title: 'Buckets'),
              Wrap(
                spacing: 8,
                children: TagBucket.values.map((bucket) {
                  final selected = _enabled.contains(bucket);
                  return FilterChip(
                    label: Text(bucket.label),
                    selected: selected,
                    onSelected: (next) => setState(() {
                      if (next) {
                        _enabled.add(bucket);
                      } else if (_enabled.length > 1) {
                        _enabled.remove(bucket);
                      }
                    }),
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              Row(
                children: <Widget>[
                  Text('Tags to copy: $_count'),
                  Expanded(
                    child: Slider(
                      min: 1,
                      max: 30,
                      divisions: 29,
                      value: _count.toDouble(),
                      label: '$_count',
                      onChanged: (value) => setState(() => _count = value.round()),
                    ),
                  ),
                ],
              ),
              Row(
                children: <Widget>[
                  Icon(Icons.filter_alt_outlined,
                      size: 16, color: Theme.of(context).colorScheme.primary),
                  const SizedBox(width: 6),
                  Text(
                    '${result.removedBanned} banned removed · ${result.removedDuplicates} duplicates removed',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ],
              ),
              const SectionHeader(title: 'Your mix'),
              if (result.selected.isEmpty)
                const EmptyState(
                  icon: Icons.tune,
                  title: 'Nothing to mix yet',
                  message: 'Add some tags above or generate a result first.',
                )
              else
                ...TagBucket.values.where(_enabled.contains).map((bucket) {
                  final items = result.selected.where((e) => e.bucket == bucket).toList();
                  if (items.isEmpty) return const SizedBox.shrink();
                  return Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Row(
                            children: <Widget>[
                              Text(bucket.label,
                                  style: Theme.of(context).textTheme.titleSmall),
                              const SizedBox(width: 8),
                              Text(bucket.description,
                                  style: Theme.of(context).textTheme.bodySmall),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: items
                                .map(
                                  (tag) => Chip(
                                    label: Text(tag.value),
                                    onDeleted: () =>
                                        setState(() => _removeToken(tag.value)),
                                    deleteIcon: const Icon(Icons.close, size: 16),
                                  ),
                                )
                                .toList(),
                          ),
                        ],
                      ),
                    ),
                  );
                }),
              const SizedBox(height: 12),
              FilledButton.icon(
                onPressed: result.selected.isEmpty ? null : () => _copy(result.joined),
                icon: const Icon(Icons.copy),
                label: Text('Copy ${result.selected.length} tags'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _removeToken(String value) {
    final next = _raw.text.replaceFirst(RegExp(r'\b' + RegExp.escape(value) + r'\b'), '');
    _raw.text = next.replaceAll(RegExp(r'\s*,\s*(?=,|$)'), '').trim();
    setState(() {});
  }
}
