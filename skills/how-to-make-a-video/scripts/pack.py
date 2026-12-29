"""Two-pass H.264 web export. Reserve space for audio and MP4 metadata."""

import argparse
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from render import verify


def pack(src, dst, mb):
    if dst.exists() or dst.suffix.lower() != ".mp4":
        raise ValueError("Choose a new .mp4 path")
    duration = float(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "csv=p=0",
                str(src.resolve()),
            ]
        )
    )
    if src.stat().st_size <= mb * 1e6:
        verify(src, duration, 24)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        print(f"Already within budget. Copied {dst}")
        return
    rate = int(mb * 8000 * 0.95 / duration) - 64
    if rate < 90:
        raise ValueError("Budget too small. Shorten the clip or increase --mb.")
    dst.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=dst.parent) as tmp:
        result = Path(tmp) / "web.mp4"
        for attempt in range(3):
            for stage in (1, 2):
                tail = (
                    ["-an", "-f", "null", "-"]
                    if stage == 1
                    else [
                        "-c:a",
                        "aac",
                        "-ac",
                        "1",
                        "-ar",
                        "32000",
                        "-b:a",
                        "64k",
                        "-movflags",
                        "+faststart",
                        str(result),
                    ]
                )
                subprocess.run(
                    [
                        "ffmpeg",
                        "-v",
                        "error",
                        "-nostdin",
                        "-y",
                        "-i",
                        str(src.resolve()),
                        "-map",
                        "0:v:0",
                        "-map",
                        "0:a:0",
                        "-vf",
                        "fps=24,scale='min(1280,iw)':-2:flags=lanczos",
                        "-c:v",
                        "libx264",
                        "-b:v",
                        f"{rate}k",
                        "-passlogfile",
                        str(Path(tmp) / "pass"),
                        "-pass",
                        str(stage),
                        "-pix_fmt",
                        "yuv420p",
                        *tail,
                    ],
                    check=True,
                )
            size = result.stat().st_size
            if size <= mb * 1e6:
                verify(result, duration, 24)
                result.replace(dst)
                print(f"Verified {dst} ({size / 1e6:.2f} MB)")
                return
            rate = int(rate * 0.93 * mb * 1e6 / size)
        raise ValueError("Could not meet size limit. Increase --mb.")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("src", type=Path)
    p.add_argument("-o", "--output", type=Path, required=True)
    p.add_argument("--mb", type=float, default=10)
    args = p.parse_args()
    try:
        pack(args.src, args.output, args.mb)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(f"Export failed: {error}")
