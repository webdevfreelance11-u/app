import 'package:flutter/material.dart';

IconData platformIcon(String icon) {
  switch (icon) {
    case 'youtube':
      return Icons.play_circle_fill_outlined;
    case 'tiktok':
      return Icons.music_note_outlined;
    case 'facebook':
      return Icons.public_outlined;
    case 'instagram':
      return Icons.photo_camera_outlined;
    case 'threads':
      return Icons.forum_outlined;
    case 'x':
      return Icons.alternate_email;
    case 'linkedin':
      return Icons.work_outline;
    case 'other':
      return Icons.grid_view_outlined;
    default:
      return Icons.tag;
  }
}

class PlatformChip extends StatelessWidget {
  const PlatformChip({
    super.key,
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final String icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    return ChoiceChip(
      label: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Icon(platformIcon(icon), size: 17),
          const SizedBox(width: 6),
          Text(label),
        ],
      ),
      selected: selected,
      onSelected: (_) => onTap(),
      backgroundColor: colorScheme.surfaceContainerLowest,
      selectedColor: colorScheme.primaryContainer,
      showCheckmark: false,
    );
  }
}
