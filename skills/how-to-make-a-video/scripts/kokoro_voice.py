"""Optional offline voice used for the English WBench videos. No downloads."""

import os
import re
import tempfile
import wave
from array import array
from functools import lru_cache
from pathlib import Path


@lru_cache(None)
def model():
    import sherpa_onnx as sh

    root = Path(os.environ.get("KOKORO_DIR", "")).resolve()
    if not (root / "model.onnx").is_file():
        raise ValueError("Set KOKORO_DIR to the extracted Kokoro directory")
    lex = {}
    for path in (
        root / "lexicon-us-en.txt",
        Path(__file__).with_name("pronunciations.txt"),
    ):
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                word, phones = line.split(maxsplit=1)
                lex[word] = phones
    with tempfile.TemporaryDirectory() as tmp:
        words = Path(tmp) / "en.txt"
        words.write_text(
            "".join(f"{k} {v}\n" for k, v in lex.items()), encoding="utf-8"
        )
        conf = sh.OfflineTtsKokoroModelConfig(
            model=str(root / "model.onnx"),
            voices=str(root / "voices.bin"),
            tokens=str(root / "tokens.txt"),
            data_dir=str(root / "espeak-ng-data"),
            lexicon=str(words),
            lang="en-us",
        )
        engine = sh.OfflineTts(
            sh.OfflineTtsConfig(
                model=sh.OfflineTtsModelConfig(
                    kokoro=conf, num_threads=4, provider="cpu"
                ),
                max_num_sentences=1,
            )
        )
    return engine, lex


def speak(text, path, voice):
    engine, lex = model()
    text = text.replace("’", "'").replace("“", "").replace("”", "")
    unknown = set(re.findall("[a-z']+|[0-9]+", text.lower())) - lex.keys()
    if unknown:
        raise ValueError(
            f"Use a phonetic 'say' override or add pronunciations for {sorted(unknown)}"
        )
    out = engine.generate(text, sid=int(voice or 0), speed=0.985)
    samples = array("h", (round(max(-1, min(1, x)) * 32767) for x in out.samples))
    with wave.open(str(path), "wb") as f:
        f.setparams((1, 2, out.sample_rate, 0, "NONE", "uncompressed"))
        f.writeframes(samples.tobytes())
