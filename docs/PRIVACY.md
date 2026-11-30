# Privacy Policy (Draft)

*Last updated: 2026-11-30*

> **Important:** This is a plain-language draft for the Social Media SEO project. It is **not legal advice**. Review and customize with qualified counsel before publishing or using in production.

## Overview

Social Media SEO helps you generate SEO titles, tags, hashtags, keywords, and descriptions for social media content. This policy explains what data may be collected, how it is used, and the choices you have.

## Information we may collect

### Information you provide
- **Content inputs:** topic, description, audience, niche, keyword, platform, tone, language, and similar generation inputs.
- **Generated content:** titles, tags, hashtags, keywords, descriptions, hooks, and CTAs returned by the service.
- **Account information (optional):** if you sign in, we may receive your email, display name, profile photo URL, and authentication provider from Firebase.
- **Support communications:** if you contact support, we may collect your message and contact details.

### Information collected automatically
- **Device identifier for guests:** a stable `X-Device-Id` UUID stored on your device to enforce rate limits and support guest usage.
- **Usage events:** generation timestamps/counts for rate limiting, abuse prevention, and service reliability.
- **Technical logs:** IP address, user agent, timestamps, error logs, and request metadata as typically collected by servers.
- **Purchase metadata:** product ID, platform, purchase/transaction identifiers, and verification status. Receipt/token data may be processed for verification.

### Local device storage
The mobile apps may store generated results locally for history/favorites, along with settings such as theme, default platform/language/tone, device ID, and cached premium status.

## How we use information

- Provide generation, history, account, and purchase features.
- Enforce rate limits and prevent abuse.
- Verify purchases and restore entitlements.
- Operate, secure, debug, and improve the service.
- Show announcements and manage app configuration.
- Comply with legal obligations.

## AI / LLM processing

When LLM generation is enabled, your input may be sent to an AI provider (such as Anthropic) to generate content. If the LLM is unavailable, the service may use a deterministic fallback generator. Do not submit sensitive personal information in prompts.

## Ads and purchases

- The free experience may show ads (AdMob) depending on configuration and entitlement status.
- Purchases are processed by Google Play or Apple App Store. We receive purchase verification data needed to activate entitlements.
- Ad and store providers may collect data under their own privacy policies.

## Sharing

We may share data with service providers needed to operate the app, such as:
- Hosting/infrastructure providers
- Firebase (authentication)
- Anthropic (LLM generation, when used)
- Google AdMob / Google Play / Apple App Store (ads and billing)
- Analytics/error monitoring providers, if configured

We do not sell personal information in the ordinary sense. We may disclose information if required by law or to protect rights, safety, and security.

## Data retention

- Account and cloud history data are retained while your account is active or as needed to provide the service.
- Usage events may be retained for rate limiting and operational analytics.
- Purchase records may be retained for fraud prevention, accounting, and legal compliance.
- You can request account deletion; see below.

## Account deletion and choices

- Signed-in users may delete their account through `DELETE /v1/me` (app feature) or by contacting support.
- Deleting your account should remove account and cloud data as described in the product behavior, subject to legal retention requirements.
- You may use the app as a guest, but guest usage is still subject to device-based rate limiting.

## Security

We use reasonable administrative, technical, and organizational safeguards, but no system is completely secure. Protect your device and account credentials.

## Children

The service is not directed to children under 13 (or the minimum age required in your jurisdiction). Do not use the service if you are not permitted to do so.

## International users

Your data may be processed in countries where our providers operate. Use appropriate legal bases and disclosures for your target regions (GDPR, CCPA/CPRA, etc.) as advised by counsel.

## Changes

We may update this policy. Update the "Last updated" date and provide notice as required.

## Contact

See `docs/CONTACT.md` for support contact details. Replace placeholders before publishing.