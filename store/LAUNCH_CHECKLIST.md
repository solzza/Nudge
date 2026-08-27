# Nudge 1.0 Chrome Web Store launch checklist

## Release package

- [ ] Run `npm ci` in a clean checkout.
- [ ] Run `npm run package:store`.
- [ ] Upload `release/Nudge-1.0.0.zip`; do not zip the repository or the `dist` directory itself.
- [ ] Keep `release/Nudge-1.0.0.zip.sha256` with the release record.
- [ ] Load the freshly generated `dist` directory in a clean Chrome profile and complete the manual acceptance test in `README.md`.

## Publisher setup

- [ ] Register and finish the Chrome Web Store developer account.
- [ ] Use a monitored publisher email address and complete account verification.
- [ ] Add a public HTTPS homepage or support page.
- [ ] Replace the Contact placeholder in `store/PRIVACY_POLICY.md`.
- [ ] Publish the privacy policy at a stable public HTTPS URL and add that exact URL in the Developer Dashboard.

## Listing

- [ ] Paste the copy and declarations from `store/LISTING.md`.
- [ ] Paste the version notes from `store/RELEASE_NOTES.md` if the dashboard requests them.
- [ ] Confirm the package uses the descriptive title and summary from `store/LISTING.md`; manifest metadata cannot be edited in the Developer Dashboard after upload.
- [ ] Select Workflow & Planning, English, and not mature.
- [ ] Upload the 128×128 Store icon.
- [ ] Upload the five 1280×800 images from `store/assets/v2/screenshots/` in numbered order.
- [ ] Upload `store/assets/v2/store-preview-functional.png` as the 440×280 small promotional tile.
- [ ] Upload `store/assets/v2/marquee-banner-1400x560.png` as the optional marquee image.
- [ ] Add working public homepage, privacy-policy, and support URLs.
- [ ] Do not claim or imply that LinkedIn endorses Nudge.
- [ ] Make the local data handling prominent near the beginning of the description.

## Privacy tab

- [ ] Enter the single-purpose statement and every permission justification from `store/LISTING.md`.
- [ ] Declare that no remote code is used.
- [ ] Complete the conservative data-type declarations from `store/LISTING.md`.
- [ ] Certify the Chrome Web Store User Data Policy and Limited Use statements.
- [ ] Confirm the dashboard declarations, listing, in-product Settings text, and hosted privacy policy say the same thing.

## Distribution and review

- [ ] Select Public distribution and the intended regions.
- [ ] Add the test steps from `store/REVIEW_NOTES.md` for the reviewer.
- [ ] Submit for review only after every public URL works without authentication.
- [ ] Retain the exact ZIP, checksum, listing copy, screenshots, and privacy policy used for submission.

## Graphic assets

Chrome Web Store requires a 128×128 icon, at least one 1280×800 screenshot, and a 440×280 small promotional tile. The icon is `public/icons/icon-128.png`; the recommended Store images are in `store/assets/v2/`. Visually review every uploaded asset before publishing.
