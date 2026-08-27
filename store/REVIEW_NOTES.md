# Reviewer notes

## How to test the single purpose

1. Use Chrome 116 or newer and sign in to a LinkedIn test account.
2. Open `https://www.linkedin.com/`, then navigate to Messaging without reloading the page.
3. Select a conversation.
4. A small Nudge logo appears beside LinkedIn's emoji control.
5. Click the logo. The Chrome side panel opens and the selected contact is added and highlighted.
6. Set a follow-up date, status, heat, tag, or note in the side panel.
7. Confirm the saved conversation has a small Nudge marker in LinkedIn's conversation list.
8. Click the chat-bubble button on the contact card. Nudge reuses an open LinkedIn Messaging tab when possible.
9. Remove the contact from the three-dot menu and confirm the LinkedIn marker disappears.

Nudge does not have its own login or test credentials. LinkedIn authentication is controlled entirely by LinkedIn.

## Permission and frame behavior

The content script matches `https://www.linkedin.com/*` because LinkedIn uses client-side navigation. If the script matched only `/messaging`, it would not start when a user opens LinkedIn Feed first and then clicks Messaging.

`all_frames` is required because LinkedIn currently renders the Messaging application in a same-origin `/preload/` frame during that navigation path. Nudge checks the effective top-level URL and remains inactive outside Messaging.

The extension requests only `storage`, `sidePanel`, and `alarms`. It has no remote code, backend, analytics, advertising, authentication, or data sale. LinkedIn message text is neither stored nor transmitted.
