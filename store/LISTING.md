# Chrome Web Store listing copy

## Product name

Nudge: Follow-Up Tracker for LinkedIn

## Manifest summary

Track LinkedIn conversations, follow-up dates, notes and next steps privately in Chrome's side panel.

## Category and language

- Category: Workflow & Planning
- Primary language: English
- Mature content: No

## Detailed description

Never lose track of a promising LinkedIn conversation.

Nudge is a private follow-up tracker for LinkedIn Messaging that lives in Chrome's side panel. Add only the conversations you choose, decide the next action while the context is fresh, and use Today to see exactly who needs your attention.

No Nudge account. No cloud database. No advertising trackers. No LinkedIn message text stored.

HOW IT WORKS

1. Open a conversation in LinkedIn Messaging.
2. Click the small Nudge button beside the message controls.
3. Choose a follow-up date, status, tag or Heat level, and add a note if needed.
4. Open Today whenever you are ready to follow up.

KEY FEATURES

- See due and overdue conversations in one focused Today view.
- Set quick or custom follow-up dates while the context is fresh.
- Organize relationships with statuses, tags and Cold, Warm, Hot or Ghost Heat.
- Keep concise notes for the next conversation.
- Search, filter and sort by person, role, company, timing, sender, status, Heat or tag.
- Create personal workflow tabs with saved filter combinations.
- Reopen a conversation without creating unnecessary browser tabs.
- Archive contacts without losing their details.
- Export and import a local JSON backup.

PRIVATE BY DESIGN

Nudge works only with the LinkedIn Messaging interface needed for its user-facing features. When Messaging is open, it reads the selected contact's name, professional details, profile image and LinkedIn conversation/profile identifiers, plus the latest visible sender and timestamp metadata. A contact is saved only when you choose to add or update it in Nudge.

All saved Nudge data stays in your current Chrome profile. There is no Nudge account, developer backend, analytics service or advertising tracker. LinkedIn message text is never stored or sent to the developer, and contact data is not sold or shared with third parties.

Nudge requires LinkedIn site access so its button and saved-contact markers continue to work when LinkedIn moves from Feed to Messaging without reloading the page.

COMPATIBILITY

Nudge is designed for the full LinkedIn Messaging page in Chrome 116 or later. Floating chat windows and Sales Navigator are not currently supported.

Nudge is an independent product and is not affiliated with, endorsed by or sponsored by LinkedIn Corporation.

## Single purpose

Nudge provides a local follow-up list for conversations the user selects in LinkedIn Messaging.

## Privacy-practices declarations

Use the following conservative declarations in the Developer Dashboard so they remain consistent with the code and privacy policy:

- Personally identifiable information: **Yes** — contact names, profile URLs, professional titles, companies, and profile-image URLs.
- Website content: **Yes** — LinkedIn Messaging page structure needed to identify the selected conversation.
- Personal communications: **Yes** — sender and timestamp metadata are inspected; message text is not stored or transmitted.
- Web history: **Yes** — only LinkedIn Messaging and conversation URLs needed for the user-facing feature.
- User activity: **No** — Nudge does not collect clicks, mouse movement, telemetry, or product analytics.
- Authentication information: **No**.
- Financial and payment information: **No**.
- Health information: **No**.
- Location: **No**.

Data is used only for the extension's single purpose. It is not sold, used for lending or creditworthiness, used for personalized advertising, or transferred to unrelated third parties. Humans are not given access to user data.

## Permission justifications

### storage

Stores contacts, LinkedIn conversation and profile identifiers, follow-up dates, statuses, tags, heat, notes, preferences, and backup metadata locally in the user's Chrome profile. It also temporarily stores the contact selected from LinkedIn so the side panel can focus it.

### sidePanel

Provides Nudge's primary workspace in Chrome's side panel and lets the user open it directly from the Nudge button inside LinkedIn Messaging.

### alarms

Schedules a local wake-up shortly after midnight so the extension badge reflects follow-ups due on the new local calendar date. No remote requests are made.

### Host access: https://www.linkedin.com/*

Detects the selected conversation, contact identity, professional metadata, profile-image URL, latest visible sender and timestamp, injects the user-facing Nudge button, and marks saved conversations. The content script must start on LinkedIn pages outside `/messaging` because LinkedIn is a single-page application: navigating from Feed to Messaging does not reload the page. Processing activates only when the effective page is LinkedIn Messaging.

### all_frames

LinkedIn renders Messaging in a same-origin `/preload/` frame during SPA navigation. Running the same packaged content script in frames lets Nudge detect that real Messaging surface. The script remains inactive in frames whose effective page is not Messaging.

## Remote code declaration

No, Nudge does not use remote code. React and all other executable code are bundled in the uploaded extension package. Remote HTTPS URLs are used only as image sources for LinkedIn profile pictures.
