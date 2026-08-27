from __future__ import annotations

import math
import subprocess
import wave
from array import array
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "store" / "assets" / "video-v2"
SOURCE = OUT / "source-audio"
SAMPLE_RATE = 48_000
DURATION = 40.0

LINES = [
    (0.35, "Great conversations create opportunities."),
    (4.10, "But without the right follow-up, momentum disappears."),
    (8.20, "Nudge turns the LinkedIn conversations you choose into a focused follow-up desk in Chrome."),
    (14.15, "Save a conversation in one click and see exactly what needs attention today."),
    (20.20, "Set the next date, add a note, and organize every relationship with statuses, tags, and heat."),
    (29.10, "Search your list and reopen the conversation when it is time to act."),
    (33.35, "Everything stays local in your browser, and message text is never stored."),
    (37.72, "Nudge. Never miss the next step."),
]


def run(*args: str) -> None:
    subprocess.run(args, check=True)


def read_mono(path: Path) -> array:
    with wave.open(str(path), "rb") as reader:
        if reader.getframerate() != SAMPLE_RATE or reader.getsampwidth() != 2 or reader.getnchannels() != 1:
            raise RuntimeError(f"unexpected audio format: {path}")
        samples = array("h")
        samples.frombytes(reader.readframes(reader.getnframes()))
        return samples


def write_stereo(path: Path, samples: array) -> None:
    pcm = array("h", (max(-32768, min(32767, round(value * 32767))) for value in samples))
    with wave.open(str(path), "wb") as writer:
        writer.setnchannels(2)
        writer.setsampwidth(2)
        writer.setframerate(SAMPLE_RATE)
        writer.writeframes(pcm.tobytes())


def add_tone(target: array, start: float, frequency: float, length: float, gain: float) -> None:
    first = int(start * SAMPLE_RATE)
    count = int(length * SAMPLE_RATE)
    for index in range(count):
        frame = first + index
        if frame >= int(DURATION * SAMPLE_RATE):
            break
        envelope = math.exp(-5.2 * index / max(1, count)) * math.sin(math.pi * min(1.0, index / 500))
        value = math.sin(2 * math.pi * frequency * index / SAMPLE_RATE) * envelope * gain
        target[frame * 2] += value
        target[frame * 2 + 1] += value


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    SOURCE.mkdir(parents=True, exist_ok=True)
    frame_count = int(DURATION * SAMPLE_RATE)
    narration = array("f", [0.0]) * (frame_count * 2)

    for index, (start, text) in enumerate(LINES, 1):
        aiff = SOURCE / f"line-{index:02d}.aiff"
        wav = SOURCE / f"line-{index:02d}.wav"
        run("say", "-v", "Daniel", "-r", "168", "-o", str(aiff), text)
        run("afconvert", "-f", "WAVE", "-d", f"LEI16@{SAMPLE_RATE}", "-c", "1", str(aiff), str(wav))
        samples = read_mono(wav)
        first = int(start * SAMPLE_RATE)
        if first + len(samples) > frame_count:
            raise RuntimeError(f"narration line {index} exceeds the {DURATION:.0f}-second timeline")
        for sample_index, sample in enumerate(samples):
            value = sample / 32768.0
            # A light soft-knee compressor keeps the system voice present without sounding harsh.
            value = math.tanh(value * 1.28) / math.tanh(1.28) * 0.90
            target = (first + sample_index) * 2
            narration[target] += value
            narration[target + 1] += value

    narration_path = OUT / "nudge-sales-narration.wav"
    write_stereo(narration_path, narration)

    mix = array("f", narration)
    # Quiet original ambient bed. It is intentionally restrained so narration remains dominant.
    for frame in range(frame_count):
        seconds = frame / SAMPLE_RATE
        movement = 0.62 + 0.38 * math.sin(2 * math.pi * seconds / 12.0)
        pad = (
            math.sin(2 * math.pi * 55.0 * seconds)
            + 0.55 * math.sin(2 * math.pi * 82.5 * seconds + 0.6)
            + 0.28 * math.sin(2 * math.pi * 110.0 * seconds + 1.1)
        ) * 0.0105 * movement
        voice_level = max(abs(narration[frame * 2]), abs(narration[frame * 2 + 1]))
        duck = 0.34 if voice_level > 0.025 else 1.0
        mix[frame * 2] += pad * duck
        mix[frame * 2 + 1] += pad * duck

    for time in (0.10, 8.05, 14.00, 20.00, 29.00, 33.25, 37.62):
        add_tone(mix, time, 523.25, 0.55, 0.035)
        add_tone(mix, time + 0.08, 659.25, 0.48, 0.025)
    for time in (10.45, 16.35, 21.05, 23.65, 26.10, 30.25):
        add_tone(mix, time, 880.0, 0.12, 0.020)

    mix_path = OUT / "nudge-sales-final-mix.wav"
    write_stereo(mix_path, mix)
    print(f"Wrote narration and final audio mix under {OUT}")


if __name__ == "__main__":
    main()
