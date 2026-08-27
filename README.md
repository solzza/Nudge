# Nudge

Nudge is a local-first Chrome extension that adds a focused follow-up layer to LinkedIn Messaging. A small Nudge button beside the chat emoji control adds the open contact, while all follow-up work happens in the Chrome side panel.

## Install locally

1. Install dependencies with `npm install`.
2. Run `npm run build`.
3. Open `chrome://extensions` in Chrome.
4. Enable **Developer mode**.
5. Choose **Load unpacked** and select this project's `dist` directory.
6. Pin Nudge from Chrome's extension menu.
7. Open `https://www.linkedin.com/messaging/` and select a conversation.

After changing source code, run `npm run build` again and click **Reload** on the Nudge card in `chrome://extensions`.

## Product behavior

- A detected conversation remains unsaved until the user clicks the Nudge button anchored beside LinkedIn's emoji control.
- Clicking Nudge opens the side panel if needed, then scrolls to and highlights that contact.
- Saved contacts receive a small Nudge marker in LinkedIn's conversation list.
- LinkedIn's same-origin `/preload/` Messaging frame is supported during SPA navigation.
- Open chat first clicks a matching loaded row in LinkedIn's conversation list for SPA navigation, then falls back to same-tab URL navigation before creating a new tab.
- Contacts, tags, notes, statuses, heat, and follow-up dates are stored only in `chrome.storage.local`.
- Message text is inspected only in the visible page structure and is never persisted or sent over the network.
- Follow-up values use local calendar dates. Activity metadata uses ISO timestamps.
- Legacy Won and Closed contacts remain in All but are excluded from active work lists.
- New, Waiting, In process, and Meeting booked are the default statuses; users can add their own statuses from the horizontal navigation.
- User-created status tabs can be deleted; affected leads return to New.
- Status tabs can be dragged into a personal order and hidden or restored from Manage tabs.
- Every tab has its own saved filter combination; new tabs open filter setup immediately and existing tabs can be edited at any time.
- Every status has a recognizable emoji in navigation, filters, and contact controls.
- Tags are available as quick filters in the main list as well as in the full filter panel.
- People can be searched by name, title, or company within the selected view.
- Missing is a fixed view for active contacts without a tag or follow-up date.
- New tags can be created and assigned directly from each contact card.
- Leads can be archived out of every active view and restored later with their data intact.
- Contacts can be permanently removed through the card's guarded three-dot menu; their LinkedIn marker is removed immediately.
- Follow-up controls use muted urgency colors while keeping text high-contrast.
- Settings lets users choose up to five quick follow-up day intervals; Today is always available.
- Heat is a compact single-select emoji control beside Status: Cold, Warm, Hot, or Ghost.
- Settings shows local quota usage and contact counts, exports/imports validated JSON backups, resets tab preferences, and provides a guarded local-data reset.

## Development commands

- `npm run typecheck` — strict TypeScript validation
- `npm run lint` — ESLint
- `npm test` — unit, parser, and component tests
- `npm run format:check` — formatting validation
- `npm run build` — clean production build in `dist`
- `npm run verify` — format, type, lint, test, build, and package validation
- `npm run package:store` — verify and create the versioned Chrome Web Store ZIP and checksum

## Chrome Web Store release

Store listing copy, privacy declarations, reviewer instructions, and the manual launch checklist live in `store/`. The generated upload archive is written to `release/` and contains `manifest.json` at its root. Production builds exclude source maps and development demo data.

## Architecture

- The LinkedIn content script owns DOM detection and renders only the small composer button inside a Shadow DOM root.
- The Manifest V3 service worker is the only writer to persistent storage and serializes every mutation.
- The Chrome side panel reads the same state through typed commands and provides pipeline views, filters, sorting, and editing.
- LinkedIn selectors live in `src/content/parser.ts`; selector changes should be covered by a synthetic fixture before release.

## Known V1 boundaries

- Only the full LinkedIn Messaging page is supported. Floating chat windows and Sales Navigator are not supported.
- LinkedIn changes its DOM periodically. If contact detection fails, update the isolated selector registry and fixtures.
- The extension is intended for one local Chrome profile. JSON backup is manual; there is no account, automatic sync, or backend.
- Chrome 116 or newer is required for opening the side panel from the in-page Nudge action.

## Manual acceptance check

1. Navigate from the LinkedIn feed to Messaging without a full page reload.
2. Open a conversation and confirm that the Nudge button appears beside the emoji control.
3. Click the button and confirm that the contact is saved and focused in the side panel with the contact's own profile image.
4. Switch quickly between conversations and verify that only one Nudge button and one record per person exist.
5. Exercise status, heat, tags, note, and custom follow-up from the side panel.
6. Verify Today, status views, All, Archived, filters, and sorting.
7. Use **Open chat** and confirm that an existing LinkedIn Messaging tab is reused.
8. Set a follow-up to Today and confirm the extension badge count changes.
9. Export a Settings backup, import it again, and verify the contact and tab preferences remain intact.
