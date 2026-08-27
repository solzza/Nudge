# Nudge sales film v3

## Deliverables

- `nudge-sales-film-1920x1080.mp4` — final 40-second web-compatible H.264/AAC film at 1920×1080 and 30 fps.
- `nudge-sales-film-preview-1280x720.mp4` — lighter web-compatible preview for embedded players.
- `nudge-sales-narration-azure-source.wav` — user-edited Azure Ryan WAV export with the final dramatic pause.
- `nudge-sales-narration-azure.wav` — isolated 48 kHz narration aligned to the eight film scenes without time-stretching.
- `nudge-sales-final-mix.wav` — narration, licensed music bed, and restrained interface clicks.
- `nudge-sales-film-en.srt` — timed English subtitles.
- `nudge-youtube-thumbnail-1280x720.jpg` — upload-ready thumbnail.
- `music-license.md` — track source and licence record.

Version 3 uses floating, platform-neutral chat bubbles instead of a simulated messaging window. From 20–29 seconds, date, note, status, tags, and Heat accumulate as persistent cards in one continuous scene while only the matching control in the real Nudge panel changes. Every feature highlight is mapped to an exact control in `store/capture/video_v3_targets.json`. The panel imagery uses only synthetic contacts from Nudge's local development demo.

## Editable composition

- `store/capture/render_video_v3.py` — deterministic frame renderer and all visual animations.
- `store/capture/video_v3_targets.json` — exact highlight targets in the 420×800 panel coordinate space.
- `store/capture/narration_v3.ssml` — editable Azure Speech Studio source.
- `store/capture/generate_azure_voice_v3.py` — reproducible Azure Ryan voice generation; reads credentials only from environment variables.
- `store/capture/prepare_narration_v3.py` — keeps the natural Azure read intact while placing its eight paragraphs against the correct scenes.
- `store/capture/decode_music_v3.py` — creates the 48 kHz, 48-second production WAV from the licensed Audio Library MP3.
- `store/capture/mix_video_audio_v3.py` — early music entry with a 0.65-second fade-in, voice ducking, click sound design, peak limiting, and final 48 kHz mix.
- `store/capture/build_video_v3.py` — 30 fps frame render, H.264 encode, and MP4 audio mux.

## Production commands

Use the workspace Python runtime that includes Pillow. Never save Azure credentials in the repository. If the voice is exported manually from Speech Studio, save it as `store/capture/nudge-sales-film-v3-narration.wav`.

```sh
python3 -m pip install -r store/capture/requirements-video-v3.txt
python3 store/capture/prepare_narration_v3.py
python3 store/capture/decode_music_v3.py \
  'store/assets/video-v3/music/Pulsar - The Grey Room _ Density & Time.mp3' \
  'store/assets/video-v3/music/Pulsar - The Grey Room _ Density & Time-48k-48s.wav'
python3 store/capture/mix_video_audio_v3.py \
  'store/assets/video-v3/music/Pulsar - The Grey Room _ Density & Time-48k-48s.wav'
python3 store/capture/build_video_v3.py --reuse-frames
/usr/bin/avconvert \
  --source 'store/assets/video-v3/nudge-sales-film-1920x1080.mp4' \
  --preset PresetAppleM4V1080pHD \
  --output 'store/assets/video-v3/nudge-sales-film-web-compatible.m4v' \
  --replace
```

For API-based voice regeneration, set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` only in the terminal before running `generate_azure_voice_v3.py`. The music track must come from YouTube Audio Library with `Attribution not required`; its provenance is recorded in `music-license.md`.
