# Chrome Web Store graphic assets

- `screenshot-01-today.png` is a 1280×800 product screenshot rendered from Nudge's real side-panel UI with synthetic demo contacts. The right-hand brand panel exists only in `src/sidepanel/store-preview.html` and is not included in the extension build.
- `promo-small.png` is a 440×280 promotional tile generated with OpenAI ImageGen from the supplied Nudge logo. It contains no text, LinkedIn branding, browser UI, people, or user data.
- The 128×128 Store icon is `public/icons/icon-128.png`.

## Promotional tile generation prompt

> Use case: ads-marketing. Asset type: Chrome Web Store small promotional tile, final aspect ratio 11:7 (440×280). Input image: the supplied Nudge app icon is the exact brand reference. Create a polished, minimal promotional tile centered on the Nudge brand mark. Use a deep midnight navy background with a subtle premium radial glow and restrained amber/orange light accents. Preserve the exact rounded-square silhouette, N shape, navy, yellow, orange, and coral colors. Center the icon with generous safe margins. No text, LinkedIn logo, browser UI, extra icons, people, or watermark. Do not redesign, rotate, skew, crop, or change the icon.
