"""One cue per utterance. All boundaries use integer frames and 48 kHz samples."""

import re
import shutil
import subprocess
import sys
import wave

RATE = 48000


def local_file(root, name):
    if not isinstance(name, str) or not name.strip():
        raise ValueError("Expected a local file name")
    path = (root / name).resolve()
    if not path.is_file():
        raise ValueError(f"Missing input file: {path}")
    return path


def is_cjk(text):
    return bool(re.search("[一-鿿]", text))


def tts_command(mode, voice, text, output):
    if mode == "say":
        return ["say", "-v", voice or "Samantha", "-o", str(output), "--", text]
    return [mode, "-v", voice or "en-us", "-w", str(output), "--", text]


def pcm(cue, root, tmp, mode, voice):
    text = cue["text"]
    if "audio" in cue:
        src = local_file(root, cue["audio"])
    elif mode == "silent":
        seconds = cue.get(
            "seconds",
            max(1.6, len(text.split()) / 2.65, len(text) / (5 if is_cjk(text) else 16)),
        )
        if not isinstance(seconds, (int, float)) or not 0 < seconds <= 600:
            raise ValueError("Silent cue duration must be in (0, 600] seconds")
        return bytes(2 * round(seconds * RATE))
    else:
        src = tmp / {"say": "cue.aiff", "doubao": "cue.mp3"}.get(mode, "cue.wav")
        src.unlink(missing_ok=True)
        if mode == "doubao":
            from doubao_voice import speak

            speak(cue.get("say", text), src, voice)
        elif mode == "kokoro":
            from kokoro_voice import speak

            speak(cue.get("say", text), src, voice)
        else:
            subprocess.run(
                tts_command(mode, voice, cue.get("say", text), src), check=True
            )
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-nostdin",
            "-i",
            str(src),
            "-map",
            "0:a:0",
            "-ac",
            "1",
            "-ar",
            str(RATE),
            "-f",
            "s16le",
            "-",
        ]
    )
    if not raw:
        raise ValueError(f"Empty audio for {text!r}")
    return raw


def timestamp(frame, fps):
    ms = round(frame * 1000 / fps)
    return (
        f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"
    )


def split_caption(s, limit=54):
    if is_cjk(s):
        if len(s) <= 33:
            return [s]
        stops = [
            m.end()
            for m in re.finditer("[，。！？、；]", s)
            if abs(m.end() - len(s) / 2) < 8
        ]
        mid = min(stops, key=lambda x: abs(x - len(s) / 2)) if stops else len(s) // 2
        return [s[:mid].strip(), s[mid:].strip()]
    if len(s) <= limit:
        return [s]
    breaks = [m.start() for m in re.finditer(r"\s+", s)]
    mid = min(breaks, key=lambda i: abs(i - len(s) / 2)) if breaks else len(s) // 2
    return [s[:mid].strip(), s[mid:].strip()]


def timeline(scenes, root, tmp, mode, voice, fps, language="en"):
    if mode == "auto":
        mode = next(
            (m for m in ["say", "espeak-ng", "espeak"] if shutil.which(m)), None
        )
    if language == "zh" and not voice and mode in ("say", "espeak-ng", "espeak"):
        voice = {"say": "Tingting", "espeak-ng": "cmn", "espeak": "zh"}[mode]
    per_frame = RATE // fps
    cursor = 0
    srt = []
    with wave.open(str(tmp / "sound.wav"), "wb") as audio:
        audio.setparams((1, 2, RATE, 0, "NONE", "uncompressed"))
        for sc in scenes:
            sc["start"] = cursor
            for idx, cue in enumerate(sc["cues"]):
                if not mode and "audio" not in cue:
                    sys.exit(
                        "Install espeak-ng, supply recorded cues or use --tts silent."
                    )
                raw = pcm(cue, root, tmp, mode, voice)
                pause = 0.32 if idx == len(sc["cues"]) - 1 else 0.12
                frames = (
                    len(raw) // 2 + round(RATE * pause) + per_frame - 1
                ) // per_frame
                audio.writeframes(raw + bytes(2 * frames * per_frame - len(raw)))
                cue["frame"] = cursor - sc["start"]
                a = timestamp(cursor, fps)
                cursor += frames
                b = timestamp(cursor, fps)
                srt.append(
                    f"{len(srt) + 1}\n{a} --> {b}\n"
                    + "\n".join(split_caption(cue["text"]))
                    + "\n"
                )
            sc["frames"] = cursor - sc["start"]
    (tmp / "captions.srt").write_text("\n".join(srt), encoding="utf-8")
    return cursor
