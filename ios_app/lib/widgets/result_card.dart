import 'package:flutter/material.dart';
import 'package:social_media_seo_ios/widgets/char_counter.dart';

/// Editable result card used for titles, tags, descriptions, hooks and CTAs.
class ResultCard extends StatefulWidget {
  const ResultCard({
    super.key,
    required this.title,
    required this.value,
    this.maxChars = 0,
    this.maxLines = 3,
    this.onChanged,
    this.onCopy,
  });

  final String title;
  final String value;
  final int maxChars;
  final int maxLines;
  final ValueChanged<String>? onChanged;
  final VoidCallback? onCopy;

  @override
  State<ResultCard> createState() => _ResultCardState();
}

class _ResultCardState extends State<ResultCard> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.value);
  }

  @override
  void didUpdateWidget(covariant ResultCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value && _controller.text != widget.value) {
      _controller.text = widget.value;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Row(
              children: <Widget>[
                Expanded(
                  child: Text(
                    widget.title,
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
                if (widget.onCopy != null)
                  IconButton(
                    tooltip: 'Copy',
                    icon: const Icon(Icons.copy_all_outlined, size: 20),
                    onPressed: widget.onCopy,
                  ),
              ],
            ),
            TextField(
              controller: _controller,
              maxLines: widget.maxLines,
              onChanged: (value) {
                widget.onChanged?.call(value);
                setState(() {});
              },
              decoration: const InputDecoration(
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                contentPadding: EdgeInsets.zero,
                filled: false,
              ),
            ),
            if (widget.maxChars > 0)
              CharCounter(current: _controller.text.length, max: widget.maxChars),
          ],
        ),
      ),
    );
  }
}
