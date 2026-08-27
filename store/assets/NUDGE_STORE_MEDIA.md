# Nudge Chrome Web Store media kit

## Upload-ready files

- `v2/store-preview-functional.png` — recommended small promotional tile, 440×280.
- `v2/marquee-banner-1400x560.png` — matching optional marquee promotional image.
- `v2/screenshots/01-overview.png` — lead with the product purpose, privacy promise, and interface.
- `v2/screenshots/02-today-insights.png` — show due and overdue follow-ups in Today.
- `v2/screenshots/03-workflow.png` — show statuses, tags, and Heat.
- `v2/screenshots/04-followup-notes.png` — show follow-up dates and notes.
- `v2/screenshots/05-search-reopen.png` — show search, filters, and reopening a conversation.
- `video/nudge-demo.mp4` — 26-second, silent, H.264, 1280×720 demonstration video.
- `video-v2/nudge-sales-film-1920x1080.mp4` — 40-second narrated H.264/AAC sales film, 1920×1080.
- `video-v2/nudge-sales-film-en.srt` — English YouTube subtitles.
- `video-v2/nudge-youtube-thumbnail-1280x720.jpg` — YouTube thumbnail.

The recommended screenshots are ordered as a conversion sequence: value proposition, urgency, workflow, next action, and retrieval. Chrome Web Store accepts up to five screenshots and displays them in the order configured in the Developer Dashboard. The video must first be uploaded to YouTube; the Store listing accepts its YouTube URL rather than the MP4 file itself.

## Authenticity and privacy

The Nudge side-panel views were captured from the real local development build. Contact names, companies, titles, messages, and activity are synthetic. The v2 film uses an intentionally neutral messaging surface rather than recreating LinkedIn navigation, so no account, inbox, private message, personal profile image, or LinkedIn branding is exposed.

## Promotional artwork prompt

The promotional background was created with OpenAI ImageGen using this prompt and then composited with the exact repository logo:

> Use case: ads-marketing. Asset type: Chrome Web Store small promotional tile background, final crop 440x280 (11:7 landscape). Create a premium, energetic abstract background inspired by a helpful follow-up nudge and forward momentum. Use a deep midnight navy background with a subtle layered glass-like workflow path, luminous amber-to-orange arcs and small warm gold accents suggesting reminders moving smoothly forward. Keep generous clean dark negative space on the left for a logo and short text. Make it full bleed, crisp, modern, and readable as a tiny store tile. Background only; no logo, letters, words, UI screenshot, browser chrome, people, social-network branding, or watermark.

## Reproduction

`store/capture/render_assets.py` rebuilds the promotional tile, the five screenshots, and the video frame sequence from the captured source views. `store/capture/encode_video.swift` encodes the frame sequence to a video on macOS.

The narrated v2 film is reproduced with `store/capture/render_video_v2.py`, `build_video_audio.py`, `encode_video_v2.swift`, and `mux_video_audio.swift`. Its editable HTML/CSS/SVG timeline reference is `store/capture/video-v2.html`.
