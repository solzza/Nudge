from __future__ import annotations

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
CAPTURE = ROOT / "store" / "capture"
OUT = ROOT / "store" / "assets" / "video-v3"
FRAMES = OUT / "frames"
VIDEO_ONLY = OUT / "nudge-sales-film-video-only.mp4"
FINAL = OUT / "nudge-sales-film-1920x1080.mp4"
MIX = OUT / "nudge-sales-final-mix.wav"


def run(*args: str) -> None:
    print(" ".join(args), flush=True)
    subprocess.run(args, cwd=ROOT, check=True)


def main() -> None:
    video_only = "--video-only" in sys.argv[1:]
    reuse_frames = "--reuse-frames" in sys.argv[1:]
    if FRAMES.exists() and not reuse_frames:
        shutil.rmtree(FRAMES)
    OUT.mkdir(parents=True, exist_ok=True)
    if not reuse_frames:
        run(sys.executable, str(CAPTURE / "render_video_v3.py"), "frames", str(FRAMES))
    elif len(list(FRAMES.glob("frame-*.jpg"))) != 1200:
        raise SystemExit("--reuse-frames requires exactly 1200 rendered JPG frames")

    with tempfile.TemporaryDirectory(prefix="nudge-v3-build-") as temporary:
        encoder = Path(temporary) / "encode-video"
        muxer = Path(temporary) / "mux-video-audio"
        module_cache = Path(temporary) / "module-cache"
        module_cache.mkdir()
        run("swiftc", "-module-cache-path", str(module_cache), str(CAPTURE / "encode_video_v2.swift"), "-o", str(encoder))
        run(str(encoder), str(FRAMES), str(VIDEO_ONLY), "30", "10000000", "1920", "1080")
        if not video_only:
            if not MIX.exists():
                raise SystemExit(f"Missing final audio mix: {MIX}")
            run("swiftc", "-module-cache-path", str(module_cache), str(CAPTURE / "mux_video_audio.swift"), "-o", str(muxer))
            run(str(muxer), str(VIDEO_ONLY), str(MIX), str(FINAL))

    print(f"Wrote {'video-only render' if video_only else FINAL}")


if __name__ == "__main__":
    main()
