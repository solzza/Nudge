# Nudge Privacy Policy

Last updated: August 17, 2026

Nudge is a local-first Chrome extension that helps users manage follow-ups from LinkedIn Messaging. This policy explains what information Nudge handles, why it is needed, where it is stored, and how users can control it.

## Information Nudge handles

When LinkedIn Messaging is open, Nudge reads only the page information needed to identify the selected conversation and provide the follow-up feature:

- the contact's name, professional title, company, LinkedIn profile URL, profile-image URL, conversation URL, and conversation identifier;
- the latest visible message sender and timestamp metadata; and
- information entered by the user in Nudge, including follow-up dates, status, heat, tags, and notes.

Nudge does not store or transmit LinkedIn message text. It does not access LinkedIn passwords, authentication cookies, payment information, or unrelated browsing history.

## How the information is used

The information is used only to provide Nudge's single purpose: maintaining a private follow-up list for LinkedIn Messaging. It powers contact matching, conversation links, follow-up dates, filters, sorting, reminders, and the small saved-contact markers shown in LinkedIn Messaging.

## Storage and transmission

Nudge data is stored in `chrome.storage.local` inside the user's current Chrome profile. The temporarily selected contact identifier is stored in `chrome.storage.session`.

Nudge has no developer-operated backend, user account, analytics service, advertising tracker, or automatic cloud synchronization. Nudge data is not transmitted to the developer or sold or shared with third parties. Profile images continue to load from the HTTPS image URL supplied by LinkedIn.

If a user explicitly exports a JSON backup, Chrome saves that file to a location controlled by the user. If the user imports a backup, the file is processed locally and replaces the current Nudge data only after confirmation.

## Retention and user control

Data remains in the Chrome profile until the user removes individual contacts, chooses **Delete all local data** in Nudge Settings, clears the extension's Chrome storage, or uninstalls the extension. Contacts can also be archived without deleting them. Nudge provides JSON export and import so users can make and restore their own local backups.

## Permissions

- **LinkedIn site access:** detects the selected LinkedIn Messaging conversation, adds the Nudge action and saved-contact markers, and opens saved conversations. Nudge runs on LinkedIn pages so it can continue working when LinkedIn navigates from Feed to Messaging without a page reload.
- **Storage:** stores the user's Nudge workspace locally.
- **Side panel:** displays the Nudge workspace and opens it from the user-initiated Nudge button.
- **Alarms:** refreshes the Today badge after the local date changes.

## Limited Use

Nudge's use of information received from Chrome APIs and LinkedIn is limited to providing and improving Nudge's disclosed single-purpose follow-up functionality. Nudge complies with the Chrome Web Store User Data Policy, including the Limited Use requirements. Nudge does not use data for advertising, creditworthiness, data brokerage, or unrelated purposes, and the developer does not allow humans to read user data.

## Security

All executable code is packaged with the extension. Nudge does not download or execute remote code. Any profile-image request uses an HTTPS URL supplied by LinkedIn.

## Changes to this policy

Material changes to Nudge's data handling will be disclosed to users before the changed practices take effect. The effective date at the top of this policy will also be updated.

## Contact

Support and privacy requests can be sent to landstrom.f@gmail.com.

Nudge is an independent product and is not affiliated with, endorsed by, or sponsored by LinkedIn Corporation.
