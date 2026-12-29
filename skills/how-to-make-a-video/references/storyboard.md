# Storyboard reference

Save a UTF-8 JSON object with a nonempty `scenes` array. Set `language` to `en` or `zh`. When omitted, a Chinese character in the captions selects Mandarin. Use one language per render.

```json
{
  "language": "en",
  "scenes": [
    {
      "title": "Can a model remember a street?",
      "tag": "WBench-Long",
      "cues": ["Walk around the block.", "Does the street still look familiar?"]
    },
    {
      "type": "bars",
      "title": "A longer absence makes the task harder",
      "subtitle": "WorldCrafter  /  Revisit success",
      "rows": [["30 sec to 2 min", 82.5], ["Over 10 min", 19.4]],
      "unit": "%",
      "max": 100,
      "cues": [
        {"text": "Over 80% match after a short gap.", "say": "Over eighty percent match after a short gap."},
        "After ten minutes away, fewer than one in five match."
      ]
    }
  ]
}
```

## Scenes

Each scene requires a `title` and one or more `cues`. All except `clip` can have a `subtitle`. Use short labels. The renderer will shrink long text and reject text that still overflows.

| Type | Fields and behavior |
| --- | --- |
| `card` (default) | Optional `tag` for a short takeaway or project name |
| `bars` | `rows` of `[label, value]`, 1–10 rows, nonnegative values. Optional `unit` and positive `max`. Use 100 for percentages |
| `dots` | Integer `before` and `after` counts from 0 to 100. Supply two `labels` and an optional `unit`. Explain any rounding |
| `race` | `rows` of `[model, compute_seconds_per_video_second, limit_minutes]`, 1–17 rows. Positive costs and limits. `max` defaults to 60 minutes. Red marks a model that stops early |
| `table` | `columns` with 2–6 headings. Each array in `rows` must have the same number of cells. More than six rows scroll |
| `clip` | `"files": ["media/walk.mp4"]`. The title and captions overlay the footage |
| `compare` | `"files": ["media/a.mp4", "media/b.mp4"]` and `"labels": ["A", "B"]`. See the [runnable example](../examples/compare.json) |

All media paths resolve from the storyboard's directory. Both clips start at zero, preserve aspect ratio, and play without their original audio. A short clip holds its last frame. A long clip ends with the narration. Trim source clips beforehand when exact action alignment matters.

## Speech and timing

- Use a string for regular narration. A cue object requires `text` and can override the spoken form with `say`. Keep each caption on one logical line. The renderer wraps longer captions.
- Use `{"text":"We return to the start.","audio":"media/return.wav"}` for recorded speech. The recording replaces synthesis, even in silent mode. In silent mode, `{"text":"Pause here.","seconds":2.5}` sets the duration of an unrecorded cue.
- Each utterance is converted to mono 48 kHz PCM. The renderer adds 0.12 seconds between cues or 0.32 seconds at a scene boundary, rounds up to a video frame and uses that boundary for the SRT and picture. Timecodes describe whole utterances.
- `--tts auto` chooses macOS `say`, `espeak-ng` or `espeak` locally. Override a system voice with `--voice`. Use `say -v '?'` or `espeak-ng --voices` to see installed voices. For Mandarin cloud narration see [Doubao setup](../README.zh-CN.md#豆包中文配音).
- Choose `--width` from 640, 960, 1280 or 1920 at 16:9. Choose `--fps` from 12, 15, 24, 25 or 30. Default output is 1280 × 720 at 24 fps. Supply a font supporting all glyphs using `--font path/to/font.ttc`.

## Offline English

The English preview uses speaker 0 in the sherpa-onnx `kokoro-multi-lang-v1_1` package. Obtain the [model archive](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_1.tar.bz2) separately and follow its license. Set `KOKORO_DIR` to the extracted folder containing `model.onnx`, `voices.bin`, `tokens.txt`, `lexicon-us-en.txt` and `espeak-ng-data/`.

```bash
python -m pip install sherpa-onnx==2.0.3
export KOKORO_DIR="/path/to/kokoro-multi-lang-v1_1"
python scripts/render.py examples/quickstart.json --tts kokoro --voice 0 -o build/kokoro.mp4
```

The adapter checks words against the English lexicon. If it flags a number or acronym, change `say` to familiar spoken words. For recurring names, add a line in the same token format as [pronunciations.txt](../scripts/pronunciations.txt). Listen again before export.
