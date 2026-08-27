# Nudge sales film v2

## Final deliverables

- `nudge-sales-film-1920x1080.mp4` — final 40-second H.264/AAC YouTube film, 1920×1080 at 30 fps.
- `nudge-sales-narration.wav` — isolated 48 kHz stereo narration track using the British English voice Daniel.
- `nudge-sales-final-mix.wav` — narration, ambient bed, and restrained interface sound design.
- `nudge-sales-film-en.srt` — timed English subtitles for YouTube.
- `nudge-youtube-thumbnail-1280x720.jpg` — upload-ready YouTube thumbnail.

The Nudge panels are real local-development captures driven by synthetic demo contacts. The messaging surface is intentionally neutral and contains no LinkedIn logo or imitation navigation.

## Editable sources

- `store/capture/video-v2.html` and `video-v2.js` — editable HTML/CSS/SVG timeline reference.
- `store/capture/render_video_v2.py` — deterministic final-frame renderer and thumbnail generator.
- `store/capture/build_video_audio.py` — narration and sound-design renderer.
- `store/capture/encode_video_v2.swift` and `mux_video_audio.swift` — macOS H.264 encoder and audio muxer.
