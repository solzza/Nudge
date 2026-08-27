from __future__ import annotations

import html
import os
import sys
import urllib.error
import urllib.request
import wave
from array import array
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "store" / "assets" / "video-v3"
SOURCE = OUT / "source-audio"
SAMPLE_RATE = 48_000
DURATION = 40.0

LINES = [
    (0.35, "Great conversations create opportunities."),
    (4.10, "But without the right follow-up, momentum quickly disappears."),
    (8.15, "Nudge turns the LinkedIn conversations you choose into a focused follow-up desk — right inside Chrome."),
    (14.15, "Save a conversation with one click, and see exactly what needs your attention today."),
    (20.15, "Set the next date. Add a note. Then organise every relationship with statuses, tags and heat."),
    (29.05, "When it’s time to act, search your list and jump straight back into the conversation."),
    (33.85, "Everything stays local in your browser. And message text is never stored."),
    (37.80, "Nudge. Never miss the next step."),
]


def ssml(text: str) -> str:
    return f'''<speak version="1.0"
      xmlns="http://www.w3.org/2001/10/synthesis"
      xmlns:mstts="https://www.w3.org/2001/mstts"
      xml:lang="en-GB">
      <voice name="en-GB-RyanNeural">
        <mstts:express-as style="chat" styledegree="0.7">
          <prosody rate="-2%">{html.escape(text)}</prosody>
        </mstts:express-as>
      </voice>
    </speak>'''


def request_line(region: str, key: str, text: str, destination: Path) -> None:
    endpoint = f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1"
    payload = ssml(text).encode("utf-8")
    request = urllib.request.Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "riff-48khz-16bit-mono-pcm",
            "User-Agent": "NudgeSalesFilmProduction",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            destination.write_bytes(response.read())
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")[:400]
        raise RuntimeError(f"Azure Speech returned HTTP {error.code}: {detail}") from error


def read_mono(path: Path) -> array:
    with wave.open(str(path), "rb") as reader:
        if reader.getframerate() != SAMPLE_RATE or reader.getsampwidth() != 2 or reader.getnchannels() != 1:
            raise RuntimeError(f"Unexpected Azure audio format: {path}")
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


def main() -> None:
    key = os.environ.get("AZURE_SPEECH_KEY")
    region = os.environ.get("AZURE_SPEECH_REGION")
    if not key or not region:
        raise SystemExit(
            "Azure Speech is not configured. Set AZURE_SPEECH_KEY and "
            "AZURE_SPEECH_REGION in the current terminal session; never add them to a project file."
        )

    OUT.mkdir(parents=True, exist_ok=True)
    SOURCE.mkdir(parents=True, exist_ok=True)
    total_frames = round(DURATION * SAMPLE_RATE)
    narration = array("f", [0.0]) * (total_frames * 2)

    for index, (start, text) in enumerate(LINES, 1):
        destination = SOURCE / f"azure-ryan-line-{index:02d}.wav"
        request_line(region, key, text, destination)
        samples = read_mono(destination)
        first = round(start * SAMPLE_RATE)
        if first + len(samples) > total_frames:
            raise RuntimeError(f"Narration line {index} exceeds the 40-second timeline")
        for sample_index, sample in enumerate(samples):
            value = sample / 32768.0
            value = value / (1 + 0.10 * abs(value)) * 0.96
            target = (first + sample_index) * 2
            narration[target] += value
            narration[target + 1] += value
        print(f"Generated Azure Ryan line {index} of {len(LINES)}", flush=True)

    output = OUT / "nudge-sales-narration-azure.wav"
    write_stereo(output, narration)
    print(f"Wrote {output}")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1) from error
