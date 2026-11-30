import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:social_media_seo_ios/core/extensions.dart';
import 'package:social_media_seo_ios/core/router.dart';
import 'package:social_media_seo_ios/state/history_controller.dart';
import 'package:social_media_seo_ios/widgets/empty_state.dart';

class FavoritesScreen extends ConsumerWidget {
  const FavoritesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(historyControllerProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Favorites')),
      body: SafeArea(
        child: state.favorites.isEmpty
            ? const EmptyState(
                icon: Icons.favorite_border,
                title: 'No favorites',
                message: 'Tap the heart on a result to keep it here for later.',
              )
            : ListView.separated(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 24),
                itemCount: state.favorites.length,
                separatorBuilder: (_, __) => const SizedBox(height: 2),
                itemBuilder: (context, index) {
                  final item = state.favorites[index];
                  final title = item.output.titles.isNotEmpty
                      ? item.output.titles.first
                      : item.input.topic.capitalized;
                  return Card(
                    child: ListTile(
                      onTap: () => Navigator.of(context).pushNamed(
                            AppRoutes.results,
                            arguments: ResultRouteArgs(result: item, isFavorite: true),
                          ),
                      title: Text(title, maxLines: 2, overflow: TextOverflow.ellipsis),
                      subtitle: Text('${item.platform.capitalized} · ${item.createdAt.displayDate}'),
                      trailing: IconButton(
                        tooltip: 'Remove favorite',
                        icon: const Icon(Icons.favorite),
                        onPressed: () =>
                            ref.read(historyControllerProvider.notifier).toggleFavorite(item.id),
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}
