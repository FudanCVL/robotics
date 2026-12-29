"""Run with python -m unittest discover -s tests. No TTS service or media required."""

import json
import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from audio import timeline
from render import read_story


class TestVideo(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="test video ")
        self.addCleanup(self.tmp.cleanup)
        self.d = Path(self.tmp.name)

    def write(self, scenes):
        path = self.d / "story.json"
        path.write_text(json.dumps({"scenes": scenes}), encoding="utf-8")
        return path

    def run_video(self, scenes, name):
        output = self.d / name
        result = subprocess.run(
            [
                sys.executable,
                str(ROOT / "scripts/render.py"),
                str(self.write(scenes)),
                "--width",
                "640",
                "--fps",
                "12",
                "--tts",
                "silent",
                "-o",
                str(output),
            ],
            check=False,
            cwd=self.d,
            capture_output=True,
            text=True,
            timeout=90,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertGreater(output.stat().st_size, 1000)
        return output

    def test_recorder_and_frame_clock(self):
        path = self.d / "spoken cue.wav"
        with wave.open(str(path), "wb") as wav:
            wav.setparams((1, 2, 16000, 0, "NONE", "uncompressed"))
            wav.writeframes(bytes(16000))
        rows = read_story(
            self.write(
                [
                    {
                        "title": "Test",
                        "cues": [
                            {"text": "First", "audio": path.name},
                            {"text": "Next", "seconds": 0.61},
                        ],
                    }
                ]
            )
        )
        frames = timeline(rows, self.d, self.d, "silent", None, 24)
        self.assertEqual(rows[0]["cues"][1]["frame"], 15)
        with wave.open(str(self.d / "sound.wav"), "rb") as f:
            self.assertEqual(f.getnframes(), frames * 2000)
        self.assertIn("00:00:00,625", (self.d / "captions.srt").read_text())

    def test_source_validation(self):
        for sc in [
            {"type": "dots", "before": 123, "after": 5, "labels": ["a", "b"]},
            {"type": "bars", "rows": [["Too high", 12]], "max": 10},
            {"type": "table", "columns": ["A", "B"], "rows": [["no score"]]},
            {"type": "race", "rows": [["Zero cost", 0, 60]]},
            {"type": "clip", "files": ["missing.mp4"]},
        ]:
            with self.subTest(sc=sc), self.assertRaises(ValueError):
                read_story(self.write([dict(sc, title="Test", cues=["One"])]))

    def test_all_layouts_and_web_export(self):
        rows = json.loads((ROOT / "examples/wbench-long.json").read_text())["scenes"]
        cues = [{"text": "Frame test", "seconds": 0.4}]
        first = self.run_video(
            [dict(rows[i], cues=cues) for i in [0, 3, 6, 9, 10]], "charts.mp4"
        )
        self.assertEqual(first.with_suffix(".srt").read_text().count("-->"), 5)
        scenes = [
            {"type": "clip", "title": "Watch", "files": [first.name], "cues": cues},
            {
                "type": "compare",
                "title": "Compare",
                "labels": ["Left", "Right"],
                "files": [first.name, first.name],
                "cues": cues,
            },
        ]
        second = self.run_video(scenes, "two clips.mp4")
        web = self.d / "share.mp4"
        subprocess.run(
            [
                sys.executable,
                str(ROOT / "scripts/pack.py"),
                str(second),
                "--mb",
                "0.3",
                "-o",
                str(web),
            ],
            check=True,
            timeout=90,
        )
        self.assertLessEqual(web.stat().st_size, 300000)


if __name__ == "__main__":
    unittest.main()
