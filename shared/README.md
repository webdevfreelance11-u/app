# Shared rule data

These JSON files are the canonical, human-editable source for platform limits and safety rules.
The backend seeds its database from them; the admin panel can then override the seeded values at
runtime. Mobile apps never hard-code these limits — they read them from `GET /v1/config`.

| File | Purpose |
| --- | --- |
| `platform-rules.json` | Per-platform limits, tag style, prompt guidance, best practices, banned examples |
| `banned-hashtags.json` | Global blocklist applied by the formatter on every generation |

## Adding a platform

1. Add an entry to `platform-rules.json` with a unique `id` (lowercase, hyphenated), a `name`,
   an `icon` key, a `tagStyle` (`comma`, `hash`, or `inline`), `defaultTagCount`, `limits`, and
   prompt guidance.
2. Add the matching icon asset/drawable key in both clients (`android/` and `ios_app/`). The
   fallback `other` icon is used automatically when a specific icon is missing.
3. Re-run the backend seed (`npm run prisma:seed`) or create the row in the admin panel under
   **Platforms**. Existing rows are updated by the seed; nothing else is overwritten.
4. Add a prompt template for the new platform in the admin panel (**Prompts**). If none exists,
   the backend falls back to the global template plus this platform's guidance.
5. Run the manual checks in `docs/TESTING.md` for the new platform.

## Editing limits safely

- `limits.title`, `limits.description`, and `limits.tagsChars` are hard character limits enforced
  server-side before a result is returned. The apps' character counters read the same values.
- `hashtagsMin` / `hashtagsMax` are counts, not characters. The server clamps LLM output into this
  range and removes anything in `banned-hashtags.json`.
- `tagStyle` controls `meta.tagString`:
  - `comma` — YouTube style, e.g. `learn python, python for beginners`
  - `hash` — Instagram/TikTok style, e.g. `#Python #LearnPython #Education`
  - `inline` — Facebook/X/Threads/LinkedIn style, hashtags placed in or after the caption
- Keep `tagsCount` at or below the platform's real-world maximum to avoid spammy output.

## Banned hashtags

Matching is case-insensitive and ignores a leading `#`. Entries are removed from both `tags` and
`hashtags`, and are also injected into the LLM system prompt as examples of what not to produce.
Add community-reported spam tags here, then restart or reload the backend so the list is re-read.
