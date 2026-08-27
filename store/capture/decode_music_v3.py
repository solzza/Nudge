from __future__ import annotations

import sys
import wave
from pathlib import Path

import miniaudio


SAMPLE_RATE = 48_000
CHANNELS = 2
DURATION = 48.0


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: decode_music_v3.py <source-mp3> <destination-wav>")
    source = Path(sys.argv[1]).expanduser().resolve()
    destination = Path(sys.argv[2]).expanduser().resolve()
    if not source.exists():
        raise SystemExit(f"Missing music source: {source}")

    decoded = miniaudio.decode_file(
        str(source),
        output_format=miniaudio.SampleFormat.SIGNED16,
        nchannels=CHANNELS,
        sample_rate=SAMPLE_RATE,
    )
    required_samples = round(DURATION * SAMPLE_RATE) * CHANNELS
    if len(decoded.samples) < required_samples:
        raise RuntimeError("Music source is shorter than the required 48-second production excerpt")
    samples = decoded.samples[:required_samples]

    destination.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(destination), "wb") as writer:
        writer.setnchannels(CHANNELS)
        writer.setsampwidth(2)
        writer.setframerate(SAMPLE_RATE)
        writer.writeframes(samples.tobytes())
    print(f"Decoded first 48 seconds of music to {destination}")


if __name__ == "__main__":
    main()
