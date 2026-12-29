"""Offline checks. Do not contact a provider or require a system voice."""

import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from audio import split_caption
from doubao_voice import decode, speak
from render import load_story


class Voices(unittest.TestCase):
    def test_stream(self):
        chunks = [
            b'{"event":"ready"}',
            b'{"event":"audio","audio":"YQ=="}',
            b'{"event":"audio","audio":"Yg=="}',
            b'{"event":"final","reason":"TTS_STREAM_FINAL_REASON_CLOSED"}',
        ]
        self.assertEqual(decode(chunks), b"ab")
        for broken in [chunks[:-1], [chunks[-1]], [b'{"event":"error"}']]:
            with self.assertRaises(ValueError):
                decode(broken)

    def test_no_key_no_request(self):
        with (
            patch.dict(os.environ, {"DOUBAO_API_KEY": ""}),
            patch("doubao_voice.build_opener") as opener,
        ):
            with self.assertRaisesRegex(ValueError, "DOUBAO_API_KEY"):
                speak("你好", None, None)
            opener.assert_not_called()

    def test_parallel_stories(self):
        for example in ["quickstart", "wbench", "wbench-long"]:
            a, lang = load_story(ROOT / f"examples/{example}.json")
            b, zh = load_story(ROOT / f"examples/{example}.zh.json")
            self.assertEqual((lang, zh), ("en", "zh"))
            self.assertEqual(len(a), len(b))
            for en, cn in zip(a, b):
                for k in ("type", "max", "before", "after"):
                    self.assertEqual(en.get(k), cn.get(k))
                if en.get("type") in ("race", "bars"):
                    self.assertEqual(
                        [r[1:] for r in en["rows"]], [r[1:] for r in cn["rows"]]
                    )
                if en.get("type") == "table" and example == "wbench-long":
                    self.assertEqual(
                        [(r[0], r[2:]) for r in en["rows"]],
                        [(r[0], r[2:]) for r in cn["rows"]],
                    )
                if example == "wbench-long":
                    self.assertNotIn("ABot", json.dumps([en["cues"], cn["cues"]]))
        self.assertEqual(
            len(
                split_caption(
                    "这个场景需要一句长一点的解说词，才能展示中文字幕怎么在标点处换行。再试一遍。"
                )
            ),
            2,
        )
