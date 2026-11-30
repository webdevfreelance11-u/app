# Platform Rules

This document summarizes platform rules from `shared/platform-rules.json`. The JSON file and database/admin-managed platform templates are the operational sources; this file is a human-readable reference.

## Summary table

| Platform | ID | Tag style | Title | Description | Tags count | Tags chars | Hashtags min-max | Default tags |
|---|---|---|---:|---:|---:|---:|---:|---:|
| YouTube | `youtube` | comma | 100 | 5000 | 15 | 500 | 0-5 | 15 |
| TikTok | `tiktok` | hash | 150 | 2200 | 10 | 300 | 5-10 | 8 |
| Facebook | `facebook` | inline | 100 | 500 | 5 | 120 | 1-3 | 3 |
| Instagram | `instagram` | hash | 100 | 2200 | 30 | 600 | 8-15 | 12 |
| Threads | `threads` | inline | 100 | 500 | 2 | 60 | 0-2 | 2 |
| X (Twitter) | `x` | inline | 100 | 280 | 3 | 60 | 1-3 | 2 |
| LinkedIn | `linkedin` | inline | 150 | 3000 | 5 | 160 | 3-5 | 4 |
| Other platform | `other` | hash | 120 | 1000 | 10 | 300 | 2-8 | 6 |

## Tag style behavior

From contract:

- `comma` (YouTube): `"a, b, c"`
- `hash` (Instagram/TikTok/Other): `"#a #b #c"`
- `inline` (X/Threads/Facebook/LinkedIn): hashtags inline in text/caption

## Platform details

### YouTube (`youtube`)
- **Guidance:** Search-friendly SEO title; first two description lines contain main keyword; chapter-style structure without timestamps; plain comma-separated tags; avoid keyword stuffing.
- **Best practices:** Front-load main keyword; first 150 chars visible in search; max 15 tags / 500 chars; clear subscribe CTA.
- **Banned examples:** `#subscribe`, `#like`, `buy views`, `free followers`.

### TikTok (`tiktok`)
- **Guidance:** Short scroll-stopping hook; punchy sentences; relevant trending-style hashtags; light engagement prompt.
- **Best practices:** Hook in first 2 seconds; short lines/emoji allowed; 5-10 relevant hashtags; never use banned/misleading tags.
- **Banned examples:** `#fyp`, `#foryoupage`, `#likeforlike`, `#followme`.

### Facebook (`facebook`)
- **Guidance:** Warm conversational caption; ask a question; invite comments; 1-3 natural hashtags at end.
- **Best practices:** Ask a question; conversational tone; 1-3 hashtags max; keep first line short.
- **Banned examples:** `#likeandshare`, `#sharethis`, `#giveaway`.

### Instagram (`instagram`)
- **Guidance:** Scroll-stopping first line; short caption with line breaks; mix broad/medium/niche hashtags; soft CTA.
- **Best practices:** Hook in first line; line breaks; 8-15 relevant hashtags; avoid repetitive/banned tags.
- **Banned examples:** `#like4like`, `#follow4follow`, `#instagood`, `#tagsforlikes`.

### Threads (`threads`)
- **Guidance:** Concise, authentic post under 500 chars; at most 2 hashtags woven into text.
- **Best practices:** Short and genuine; 0-2 inline hashtags; one clear idea; avoid hashtag walls.
- **Banned examples:** `#fyp`, `#viral`, `#followback`.

### X (Twitter) (`x`)
- **Guidance:** Single sharp post under 280 chars; 1-3 hashtags inside sentence; no hashtag stacks at end.
- **Best practices:** 280-char hard limit; 1-3 inline hashtags; lead with insight; include CTA if it fits.
- **Banned examples:** `#follow`, `#f4f`, `#trending`.

### LinkedIn (`linkedin`)
- **Guidance:** Professional post with clear opening insight, short paragraphs, industry keywords, 3-5 relevant professional hashtags at end.
- **Best practices:** Insight first; short paragraphs; industry keywords; 3-5 professional hashtags.
- **Banned examples:** `#jobs`, `#hiringnow`, `#likeforlike`.

### Other platform (`other`)
- **Guidance:** Balanced platform-neutral caption with clear hook, 2-8 relevant hashtags, optional CTA.
- **Best practices:** Neutral clear language; 2-8 hashtags; include CTA; avoid spammy tags.
- **Banned examples:** `#fyp`, `#followme`, `#viral`.

## Global banned hashtags

See `shared/banned-hashtags.json`. Matching is case-insensitive and ignores a leading `#`. Banned tags are removed from tags/hashtags and should not be suggested.