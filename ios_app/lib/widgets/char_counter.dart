import 'package:flutter/material.dart';

class CharCounter extends StatelessWidget {
  const CharCounter({super.key, required this.current, required this.max});

  final int current;
  final int max;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final over = max > 0 && current > max;
    final near = max > 0 && current > max * 0.9;
    final color = over ? colors.error : near ? colors.tertiary : colors.onSurfaceVariant;
    final label = max > 0 ? '$current / $max' : '$current characters';

    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Text(
        label,
        textAlign: TextAlign.end,
        style: Theme.of(context).textTheme.bodySmall?.copyWith(color: color),
      ),
    );
  }
}
