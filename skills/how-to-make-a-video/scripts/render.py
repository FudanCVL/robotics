"""Render a local JSON storyboard to H.264/AAC MP4 and UTF-8 SRT."""

import argparse
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from audio import is_cjk, local_file, timeline
from visuals import Canvas, Clip

KINDS = {"card", "bars", "dots", "race", "table", "clip", "compare"}


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def number(n):
    return type(n) in (int, float) and math.isfinite(n)


def load_story(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    scenes = data["scenes"]
    require(isinstance(scenes, list) and scenes, "Expected a non-empty scenes array")
    for i, sc in enumerate(scenes, 1):
        tag = f"Scene {i}: "
        require(isinstance(sc, dict), tag + "expected a scene object")
        kind = sc.get("type", "card")
        require(kind in KINDS, tag + "unknown scene type")
        for key in ["title", "subtitle", "tag", "unit"]:
            if key in sc:
                require(isinstance(sc[key], str), tag + key + " should be text")
        require(sc.get("title", "").strip(), tag + "missing title")
        cues = sc.get("cues")
        require(isinstance(cues, list) and cues, tag + "expected at least one cue")
        for j, raw in enumerate(cues):
            c = {"text": raw} if isinstance(raw, str) else raw
            require(
                isinstance(c, dict)
                and isinstance(c.get("text"), str)
                and c["text"].strip(),
                tag + "empty cue",
            )
            require(
                not ("\n" in c["text"] or "\r" in c["text"]),
                tag + "use separate cues for line breaks",
            )
            if "audio" in c:
                local_file(path.parent, c["audio"])
            if "say" in c:
                require(
                    isinstance(c["say"], str) and c["say"].strip(),
                    tag + "missing pronunciation",
                )
            cues[j] = c
        if kind in {"compare", "dots"}:
            require(
                isinstance(sc.get("labels"), list)
                and len(sc["labels"]) == 2
                and all(isinstance(x, str) for x in sc["labels"]),
                tag + "provide two labels",
            )
        if kind in {"compare", "clip"}:
            require(
                isinstance(sc.get("files"), list)
                and len(sc["files"]) == (2 if kind == "compare" else 1),
                tag + "wrong number of files",
            )
            for f in sc["files"]:
                local_file(path.parent, f)
        if kind == "dots":
            for k in ["before", "after"]:
                require(
                    type(sc.get(k)) is int and 0 <= sc[k] <= 100,
                    tag + "dot counts must be integers from 0 to 100",
                )
        if kind in {"bars", "race", "table"}:
            rows = sc.get("rows")
            require(
                isinstance(rows, list)
                and rows
                and all(isinstance(r, list) for r in rows),
                tag + "expected rows",
            )
            if kind == "table":
                cols = sc.get("columns")
                require(
                    isinstance(cols, list)
                    and 2 <= len(cols) <= 6
                    and all(len(r) == len(cols) for r in rows),
                    tag + "check table width",
                )
            else:
                cap = sc.get("max", 60 if kind == "race" else math.inf)
                require(
                    (number(cap) or "max" not in sc) and cap > 0,
                    tag + "invalid maximum",
                )
                for row in rows:
                    require(
                        len(row) == (3 if kind == "race" else 2)
                        and isinstance(row[0], str)
                        and all(number(x) for x in row[1:]),
                        tag + "invalid data row",
                    )
                    require(0 <= row[-1] <= cap, tag + "value outside chart range")
                    if kind == "race":
                        require(
                            row[1] > 0 and row[2] > 0,
                            tag + "cost and limit must be positive",
                        )
                require(
                    len(rows) <= (17 if kind == "race" else 10),
                    tag + "split dense charts across scenes",
                )
    chinese = any(is_cjk(c["text"]) for sc in scenes for c in sc["cues"])
    language = data.get("language", "zh" if chinese else "en")
    require(language in ("en", "zh"), "Use language en or zh")
    return scenes, language


def read_story(path):
    return load_story(path)[0]


def render_scene(canvas, sc, root, fps, pipe):
    clips = []
    try:
        if sc.get("type") in ("clip", "compare"):
            size = (
                canvas.size
                if sc["type"] == "clip"
                else (canvas.px(596), canvas.px(335))
            )
            for name in sc["files"]:
                clips.append(Clip(local_file(root, name), size, fps, sc["frames"]))
        cue = 0
        for frame in range(sc["frames"]):
            if cue + 1 < len(sc["cues"]) and frame >= sc["cues"][cue + 1]["frame"]:
                cue += 1
            image = canvas.draw(sc, frame, sc["cues"][cue]["text"], clips)
            pipe.write(image.tobytes())
    finally:
        for clip in clips:
            clip.close()


def verify(path, duration, fps):
    streams = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-of",
                "json",
                "-show_entries",
                "stream=codec_name,duration",
                str(path),
            ]
        )
    )["streams"]
    require(
        {s["codec_name"] for s in streams} == {"h264", "aac"}, "Missing video or audio"
    )
    require(
        all(abs(float(s["duration"]) - duration) < 1 / fps + 0.025 for s in streams),
        "A/V duration mismatch",
    )
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-xerror",
            "-nostdin",
            "-i",
            str(path),
            "-f",
            "null",
            "-",
        ],
        check=True,
    )


def render(args):
    for tool in ("ffmpeg", "ffprobe"):
        require(shutil.which(tool), f"Missing {tool}. Install FFmpeg with libx264.")
    story = args.story.resolve()
    scenes, language = load_story(story)
    require(
        args.tts != "doubao" or language == "zh",
        "Use Doubao with a Chinese storyboard (language zh)",
    )
    require(
        args.tts != "kokoro" or language == "en",
        "This Kokoro adapter uses the English lexicon",
    )
    output = args.output.absolute()
    require(output.suffix.lower() == ".mp4", "Choose an .mp4 output")
    srt = output.with_suffix(".srt")
    require(
        args.force or not (output.exists() or srt.exists()),
        "Output exists. Choose a new name or use --force.",
    )
    sources = {story}
    for scene in scenes:
        for name in scene.get("files", []):
            sources.add(local_file(story.parent, name))
        for cue in scene["cues"]:
            if "audio" in cue:
                sources.add(local_file(story.parent, cue["audio"]))
    require(
        output.resolve() not in sources and srt.resolve() not in sources,
        "Output cannot overwrite a source file.",
    )
    canvas = Canvas(args.width, args.font, language)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        tmp = Path(folder)
        frames = timeline(
            scenes, story.parent, tmp, args.tts, args.voice, args.fps, language
        )
        result = tmp / "video.mp4"
        cmd = [
            "ffmpeg",
            "-v",
            "error",
            "-nostdin",
            "-f",
            "rawvideo",
            "-pixel_format",
            "rgb24",
            "-video_size",
            f"{canvas.size[0]}x{canvas.size[1]}",
            "-framerate",
            str(args.fps),
            "-i",
            "pipe:0",
            "-i",
            str(tmp / "sound.wav"),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "17",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "112k",
            "-movflags",
            "+faststart",
            str(result),
        ]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            try:
                for i, sc in enumerate(scenes):
                    print(f"{i + 1}/{len(scenes)}   {sc['title']}", flush=True)
                    render_scene(canvas, sc, story.parent, args.fps, encoder.stdin)
                encoder.stdin.close()
                require(encoder.wait() == 0, "Video encoding failed.")
            except BaseException:
                if encoder.poll() is None:
                    encoder.terminate()
                raise
        verify(result, frames / args.fps, args.fps)
        result.replace(output)
        (tmp / "captions.srt").replace(srt)
    print(
        f"Verified {frames / args.fps:.2f} s, {output.stat().st_size / 1e6:.2f} MB\n{output}\n{srt}"
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("story", type=Path)
    p.add_argument("-o", "--output", type=Path, required=True)
    p.add_argument(
        "--tts",
        choices=["auto", "silent", "say", "espeak", "espeak-ng", "kokoro", "doubao"],
        help="auto uses local voices only. doubao sends Mandarin cues to Volcengine and may incur charges.",
        default="auto",
    )
    p.add_argument(
        "--voice",
        help="System voice name, eSpeak language, Kokoro speaker ID or Doubao voice ID",
    )
    p.add_argument("--font", help="TTF, OTF or TTC file with the required glyphs")
    p.add_argument("--width", type=int, choices=[640, 960, 1280, 1920], default=1280)
    p.add_argument("--fps", type=int, choices=[12, 15, 24, 25, 30], default=24)
    p.add_argument(
        "--force", action="store_true", help="Replace the output MP4 and SRT"
    )
    try:
        render(p.parse_args())
    except (
        ValueError,
        OSError,
        KeyError,
        TypeError,
        subprocess.CalledProcessError,
        ImportError,
    ) as e:
        sys.exit(f"Render failed: {e}")
