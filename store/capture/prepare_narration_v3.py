from __future__ import annotations

import shutil
import subprocess
import tempfile
import wave
from array import array
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
CAPTURE = ROOT / "store" / "capture"
OUT = ROOT / "store" / "assets" / "video-v3"
SOURCE = CAPTURE / "nudge-sales-film-v3-narration.wav"
SOURCE_COPY = OUT / "nudge-sales-narration-azure-source.wav"
DESTINATION = OUT / "nudge-sales-narration-azure.wav"
SAMPLE_RATE = 48_000
DURATION = 40.0


# The edited Azure file contains the eight paragraphs as one natural read. These
# ranges remove long inter-paragraph gaps without time-stretching the voice. The
# deliberate pause between "Nudge" and the final line is kept intact.
SEGMENTS = (
    (((0.08, 2.42),), 0.33),
    (((2.80, 6.74),), 3.88),
    (((7.16, 11.78),), 8.13),
    (((12.30, 18.75),), 13.60),
    (((19.20, 25.20),), 20.13),
    (((25.74, 26.68), (27.10, 27.90), (28.12, 30.36)), 28.10),
    (((30.80, 32.64), (33.16, 35.18)), 32.12),
    (((37.02, 40.24),), 36.87),
)


def read_stereo(path: Path) -> array:
    with wave.open(str(path), "rb") as reader:
        if reader.getframerate() != SAMPLE_RATE or reader.getsampwidth() != 2 or reader.getnchannels() != 2:
            raise RuntimeError(f"Expected 48 kHz 16-bit stereo PCM: {path}")
        samples = array("h")
        samples.frombytes(reader.readframes(reader.getnframes()))
        return samples


def write_stereo(path: Path, samples: array) -> None:
    with wave.open(str(path), "wb") as writer:
        writer.setnchannels(2)
        writer.setsampwidth(2)
        writer.setframerate(SAMPLE_RATE)
        writer.writeframes(samples.tobytes())


def slice_frames(samples: array, start: float, end: float) -> array:
    first = round(start * SAMPLE_RATE) * 2
    last = round(end * SAMPLE_RATE) * 2
    return samples[first:last]


def apply_edge_fades(samples: array, milliseconds: float = 8.0) -> None:
    frames = len(samples) // 2
    fade_frames = min(frames // 2, round(milliseconds * SAMPLE_RATE / 1000))
    for frame in range(fade_frames):
        gain_in = frame / max(1, fade_frames)
        gain_out = (fade_frames - frame) / max(1, fade_frames)
        for channel in (0, 1):
            samples[frame * 2 + channel] = round(samples[frame * 2 + channel] * gain_in)
            tail = (frames - fade_frames + frame) * 2 + channel
            samples[tail] = round(samples[tail] * gain_out)


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Missing exported Azure narration: {SOURCE}")

    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copy2(SOURCE, SOURCE_COPY)

    with tempfile.TemporaryDirectory(prefix="nudge-v3-narration-") as temporary:
        converted = Path(temporary) / "voice-48k-stereo.wav"
        subprocess.run(
            ["afconvert", "-f", "WAVE", "-d", f"LEI16@{SAMPLE_RATE}", "-c", "2", str(SOURCE), str(converted)],
            check=True,
        )
        source = read_stereo(converted)

    timeline = array("h", [0]) * (round(DURATION * SAMPLE_RATE) * 2)
    for ranges, destination_start in SEGMENTS:
        paragraph = array("h")
        for source_start, source_end in ranges:
            paragraph.extend(slice_frames(source, source_start, source_end))
        apply_edge_fades(paragraph)

        first = round(destination_start * SAMPLE_RATE) * 2
        available = len(timeline) - first
        for index, value in enumerate(paragraph[:available]):
            mixed = timeline[first + index] + value
            timeline[first + index] = max(-32768, min(32767, mixed))

    write_stereo(DESTINATION, timeline)
    print(f"Copied raw Azure voice to {SOURCE_COPY}")
    print(f"Wrote scene-aligned 40-second narration to {DESTINATION}")


if __name__ == "__main__":
    main()
