import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/extensions.dart';
import 'package:social_media_seo_ios/core/router.dart';
import 'package:social_media_seo_ios/models/generation_result.dart';
import 'package:social_media_seo_ios/state/history_controller.dart';
import 'package:social_media_seo_ios/widgets/empty_state.dart';
import 'package:social_media_seo_ios/widgets/error_banner.dart';

class HistoryScreen extends ConsumerWidget {
  const HistoryScreen({super.key});

  Future<void> _confirmClear(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Clear history?'),
        content: const Text('This removes all locally saved generations from this device.'),
        actions: <Widget>[
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Clear'),
          ),
        ],
      ),
    );
    if (confirmed == true) await ref.read(historyControllerProvider.notifier).clearLocal();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(historyControllerProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('History'),
        actions: <Widget>[
          IconButton(
            tooltip: 'Sync from account',
            icon: const Icon(Icons.cloud_sync_outlined),
            onPressed: state.busy
                ? null
                : () => ref.read(historyControllerProvider.notifier).refreshRemote(),
          ),
          IconButton(
            tooltip: 'Clear history',
            icon: const Icon(Icons.delete_sweep_outlined),
            onPressed: state.items.isEmpty ? null : () => _confirmClear(context, ref),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: <Widget>[
            if (state.error != null) ErrorBanner(message: state.error!),
            if (state.busy) const LinearProgressIndicator(),
            Expanded(
              child: state.items.isEmpty
                  ? const EmptyState(
                      icon: Icons.history_toggle_off,
                      title: 'No generations yet',
                      message: 'Your generated tags and copy will appear here.',
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(12, 8, 12, 24),
                      itemCount: state.items.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 2),
                      itemBuilder: (context, index) {
                        final item = state.items[index];
                        return _HistoryTile(
                          item: item,
                          onOpen: () => Navigator.of(context).pushNamed(
                                AppRoutes.results,
                                arguments: ResultRouteArgs(
                                  result: item,
                                  isFavorite: state.favorites.any((f) => f.id == item.id),
                                ),
                              ),
                          onDelete: () =>
                              ref.read(historyControllerProvider.notifier).delete(item.id),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _HistoryTile extends StatelessWidget {
  const _HistoryTile({required this.item, required this.onOpen, required this.onDelete});

  final GenerationResult item;
  final VoidCallback onOpen;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final title = item.output.titles.isNotEmpty
        ? item.output.titles.first
        : item.input.topic.capitalized;
    return Card(
      child: ListTile(
        onTap: onOpen,
        leading: CircleAvatar(child: Icon(_platformIcon(item.platform), size: 18)),
        title: Text(title, maxLines: 2, overflow: TextOverflow.ellipsis),
        subtitle: Text('${item.platform.capitalized} · ${item.createdAt.displayDate}'),
        trailing: IconButton(
          tooltip: 'Delete',
          icon: const Icon(Icons.delete_outline),
          onPressed: onDelete,
        ),
      ),
    );
  }
}

IconData _platformIcon(String platform) {
  switch (platform) {
    case 'youtube':
      return Icons.play_circle_outline;
    case 'instagram':
      return Icons.photo_camera_outlined;
    case 'tiktok':
      return Icons.music_note_outlined;
    case 'linkedin':
      return Icons.work_outline;
    default:
      return Icons.tag;
  }
}
