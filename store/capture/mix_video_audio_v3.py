from __future__ import annotations

import math
import shutil
import subprocess
import sys
import tempfile
import wave
from array import array
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "store" / "assets" / "video-v3"
SAMPLE_RATE = 48_000
DURATION = 40.0
MUSIC_SOURCE_OFFSET = 8.0


def convert_to_pcm(source: Path, destination: Path) -> None:
    try:
        with wave.open(str(source), "rb") as reader:
            already_ready = (
                reader.getframerate() == SAMPLE_RATE
                and reader.getsampwidth() == 2
                and reader.getnchannels() == 2
            )
        if already_ready:
            shutil.copy2(source, destination)
            return
    except (wave.Error, EOFError):
        pass
    subprocess.run(
        ["afconvert", "-f", "WAVE", "-d", f"LEI16@{SAMPLE_RATE}", str(source), str(destination)],
        check=True,
    )


def read_stereo(path: Path) -> array:
    with wave.open(str(path), "rb") as reader:
        if reader.getframerate() != SAMPLE_RATE or reader.getsampwidth() != 2 or reader.getnchannels() != 2:
            raise RuntimeError(f"Expected 48 kHz 16-bit stereo PCM: {path}")
        values = array("h")
        values.frombytes(reader.readframes(reader.getnframes()))
        return array("f", (value / 32768.0 for value in values))


def write_stereo(path: Path, samples: array) -> None:
    pcm = array("h", (max(-32768, min(32767, round(value * 32767))) for value in samples))
    with wave.open(str(path), "wb") as writer:
        writer.setnchannels(2)
        writer.setsampwidth(2)
        writer.setframerate(SAMPLE_RATE)
        writer.writeframes(pcm.tobytes())


def add_click(target: array, start: float, gain: float = 0.065) -> None:
    first = round(start * SAMPLE_RATE)
    count = round(0.16 * SAMPLE_RATE)
    for index in range(count):
        frame = first + index
        if frame >= round(DURATION * SAMPLE_RATE):
            break
        envelope = math.exp(-8 * index / count) * min(1.0, index / 90)
        value = (
            math.sin(2 * math.pi * 740 * index / SAMPLE_RATE)
            + 0.42 * math.sin(2 * math.pi * 1110 * index / SAMPLE_RATE)
        ) * envelope * gain
        target[frame * 2] += value * 0.92
        target[frame * 2 + 1] += value


def music_sample(music: array, frame: int) -> tuple[float, float]:
    music_frames = len(music) // 2
    if music_frames == 0 or frame < 0 or frame >= music_frames:
        return 0.0, 0.0
    position = frame
    left = music[position * 2]
    right = music[position * 2 + 1]
    return left, right


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: mix_video_audio_v3.py <youtube-audio-library-track.mp3-or-wav>")
    music_path = Path(sys.argv[1]).expanduser().resolve()
    narration_path = OUT / "nudge-sales-narration-azure.wav"
    if not narration_path.exists():
        raise SystemExit(f"Missing Azure narration: {narration_path}")
    if not music_path.exists():
        raise SystemExit(f"Missing music file: {music_path}")

    narration = read_stereo(narration_path)
    total_frames = round(DURATION * SAMPLE_RATE)
    if len(narration) != total_frames * 2:
        raise RuntimeError("Narration must be exactly 40 seconds")

    with tempfile.TemporaryDirectory(prefix="nudge-v3-audio-") as temporary:
        converted = Path(temporary) / "music.wav"
        convert_to_pcm(music_path, converted)
        music = read_stereo(converted)

    music_offset_frames = round(MUSIC_SOURCE_OFFSET * SAMPLE_RATE)
    required_music_frames = music_offset_frames + total_frames
    if len(music) // 2 < required_music_frames:
        raise RuntimeError("Music WAV must contain at least 48 seconds for the early-start mix")

    music_peak = max((abs(value) for value in music), default=1.0)
    music_norm = 0.19 / max(0.001, music_peak)
    mix = array("f", narration)
    duck = 1.0
    for frame in range(total_frames):
        voice_level = max(abs(narration[frame * 2]), abs(narration[frame * 2 + 1]))
        target_duck = 0.50 if voice_level > 0.018 else 1.0
        speed = 0.0045 if target_duck < duck else 0.0007
        duck += (target_duck - duck) * speed
        left, right = music_sample(music, frame + music_offset_frames)
        fade_in = min(1.0, frame / (0.65 * SAMPLE_RATE))
        fade_out = min(1.0, (total_frames - frame) / (1.4 * SAMPLE_RATE))
        music_gain = music_norm * duck * fade_in * fade_out
        mix[frame * 2] += left * music_gain
        mix[frame * 2 + 1] += right * music_gain

    for moment in (9.10, 21.05, 32.05):
        add_click(mix, moment)

    peak = max((abs(value) for value in mix), default=1.0)
    peak_gain = 0.891 / max(0.001, peak)
    for index, value in enumerate(mix):
        mix[index] = math.tanh(value * peak_gain * 1.04) / math.tanh(1.04) * 0.891

    destination = OUT / "nudge-sales-final-mix.wav"
    write_stereo(destination, mix)
    print(f"Wrote {destination}")


if __name__ == "__main__":
    main()
